import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import {
  fetchPitchesForRequest,
  fetchRequestById,
  fetchSavedPitchIds,
  fetchSupplierStats,
  fetchOrderIdsByPitchIds,
  timeAgo,
  timeRemaining,
  toggleSavedPitch,
  trackAcceptClick,
  trackPitchListView,
  type PitchRecord,
  type RequestRecord,
} from '@/lib/findThisForMe';
import { SUPPORT_CONTACT } from '@/lib/deliveryCalculator';
import { setPendingRedirect } from '@/lib/authGate';
import { goBackOrFallback } from '@/lib/navigation';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ZoomImageViewer from '@/components/find-this-for-me/ZoomImageViewer';

export default function PitchReviewFeed() {
  const theme = useTheme() as any;
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const router = useRouter();
  const { t } = useLanguage();

  const [request, setRequest] = useState<RequestRecord | null>(null);
  const [pitches, setPitches] = useState<PitchRecord[]>([]);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [myAcceptedPitchIds, setMyAcceptedPitchIds] = useState<string[]>([]);
  const [supplierStats, setSupplierStats] = useState<Record<string, { rating: number; completed_orders: number; cancellation_rate: number }>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [viewerImages, setViewerImages] = useState<string[]>([]);
  const [viewerIndex, setViewerIndex] = useState(0);

  const load = useCallback(async (showSpinner = false) => {
    if (!id) return;
    try {
      if (showSpinner) setLoading(true);
      const [req, pitchData, saved, orderMap] = await Promise.all([
        fetchRequestById(id),
        fetchPitchesForRequest(id),
        user?.uid ? fetchSavedPitchIds(user.uid) : Promise.resolve([] as string[]),
        user?.uid ? fetchOrderIdsByPitchIds([]) : Promise.resolve({} as Record<string, string>),
      ]);
      setRequest(req);
      setPitches(pitchData);
      setSavedIds(saved);

      const statsMap: Record<string, any> = {};
      const uniqueSupplierIds = [...new Set(pitchData.map((p) => p.supplier_id))];
      await Promise.all(
        uniqueSupplierIds.map(async (sid) => {
          statsMap[sid] = await fetchSupplierStats(sid);
        })
      );
      setSupplierStats(statsMap);

      if (user?.uid && pitchData.length > 0) {
        const pitchIds = pitchData.map((p) => p.id);
        const myOrderMap = await fetchOrderIdsByPitchIds(pitchIds);
        const myAccepted = pitchData
          .filter((p) => myOrderMap[p.id])
          .map((p) => p.id);
        setMyAcceptedPitchIds(myAccepted);
      }
    } catch (err: any) {
      console.error('Load pitch review failed:', err?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [id, user?.uid]);

  useEffect(() => {
    load(true);
    if (id) trackPitchListView(id);
  }, [load, id]);

  const toggleSave = async (pitch: PitchRecord) => {
    if (!user?.uid) {
      Alert.alert(t('sign_in_required'), t('sign_in_to_save_pitches'));
      return;
    }
    const isSaved = savedIds.includes(pitch.id);
    setSavedIds((prev) => (isSaved ? prev.filter((p) => p !== pitch.id) : [...prev, pitch.id]));
    try {
      await toggleSavedPitch(user.uid, pitch.id, !isSaved);
    } catch (err: any) {
      console.error('Save toggle failed:', err?.message);
      setSavedIds((prev) => (isSaved ? [...prev, pitch.id] : prev.filter((p) => p !== pitch.id)));
    }
  };

  const handleAccept = (pitch: PitchRecord) => {
    if (!request) return;
    if (!user?.uid) {
      setPendingRedirect(
        `/find-this-for-me/pay/${request.id}?pitchId=${encodeURIComponent(pitch.id)}`
      );
      router.push('/(auth)/login');
      return;
    }
    trackAcceptClick(request.id);
    router.push({ pathname: '/find-this-for-me/pay/[id]', params: { id: request.id, pitchId: pitch.id } });
  };

  const primary = theme?.primary || '#155EEF';
  const onSurface = theme?.onSurface || '#1a1c1e';
  const outline = theme?.outline || '#717880';
  const outlineVariant = theme?.outlineVariant || '#c0c7d0';
  const surface = theme?.surface || '#ffffff';
  const surfaceContainerHigh = theme?.surfaceContainerHigh || '#e8e8ea';

  const isRequestBuyer = !!user?.uid && !!request && request.buyer_id === user.uid;

  if (loading) {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <SafeAreaView style={styles.flex} edges={['bottom']}>
          <View style={styles.center}>
            <ActivityIndicator size="large" color={primary} />
          </View>
        </SafeAreaView>
      </SafeAreaView>
    );
  }

  if (!request) {
    return (
      <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
        <SafeAreaView style={styles.flex} edges={['bottom']}>
          <View style={styles.center}>
            <MaterialCommunityIcons name="file-alert-outline" size={40} color={outline} />
            <Text style={[styles.emptyTitle, { color: onSurface }]}>{t('request_not_found')}</Text>
          </View>
        </SafeAreaView>
      </SafeAreaView>
    );
  }

  const remaining = timeRemaining(request.expires_at);
  const topMatchId = pitches.filter((p) => p.status === 'submitted').sort(
    (a, b) => Number(a.offered_price_etb) - Number(b.offered_price_etb)
  )[0]?.id;

  const renderPitch = ({ item }: { item: PitchRecord }) => {
    const isSaved = savedIds.includes(item.id);
    const isTopMatch = item.id === topMatchId;
    const isPending = item.status === 'submitted';
    const isMyAccepted = myAcceptedPitchIds.includes(item.id);
    const isOwnPitch = !!user?.uid && item.supplier_id === user.uid;
    const stats = supplierStats[item.supplier_id];

    return (
      <View style={[styles.pitchCard, { backgroundColor: surface }]}>
        <View style={styles.pitchTop}>
          <View style={styles.supplierBlock}>
            <View style={[styles.supplierAvatar, { backgroundColor: surfaceContainerHigh }]}>
              <MaterialCommunityIcons name="account" size={18} color={primary} />
            </View>
            <Text style={[styles.supplierLabel, { color: onSurface }]}>
              {item.supplier_name || t('supplier')}
            </Text>
          </View>
          {isTopMatch ? (
            <View style={styles.topMatchBadge}>
              <MaterialCommunityIcons name="crown" size={13} color="#C2410C" />
              <Text style={styles.topMatchText}>{t('top_match')}</Text>
            </View>
          ) : null}
          <Text style={[styles.timeAgo, { color: outline }]}>{timeAgo(item.created_at)}</Text>
        </View>

        {stats ? (
          <View style={styles.statsRow}>
            <View style={styles.statChip}>
              <Text style={styles.starIcon}>⭐</Text>
              <Text style={[styles.statText, { color: onSurface }]}>{stats.rating || 0}</Text>
            </View>
            <View style={styles.statChip}>
              <MaterialCommunityIcons name="shopping-outline" size={13} color={outline} />
              <Text style={[styles.statText, { color: outline }]}>{stats.completed_orders || 0} {t('orders')}</Text>
            </View>
            <View style={styles.statChip}>
              <Text style={[styles.statText, { color: stats.cancellation_rate > 0 ? '#DC2626' : outline }]}>{stats.cancellation_rate || 0}% {t('cancellation')}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.statsRow}>
            <View style={styles.statChip}>
              <Text style={styles.starIcon}>⭐</Text>
              <Text style={[styles.statText, { color: onSurface }]}>0</Text>
            </View>
            <View style={styles.statChip}>
              <MaterialCommunityIcons name="shopping-outline" size={13} color={outline} />
              <Text style={[styles.statText, { color: outline }]}>0 {t('orders')}</Text>
            </View>
            <View style={styles.statChip}>
              <Text style={[styles.statText, { color: outline }]}>0% {t('cancellation')}</Text>
            </View>
          </View>
        )}

        <View style={styles.photoStrip}>
          {(item.photos && item.photos.length > 0 ? item.photos : ['']).map((uri, idx) => (
            <TouchableOpacity
              key={`${item.id}-${idx}`}
              style={[styles.photoTile, { borderColor: outlineVariant }]}
              activeOpacity={0.85}
              onPress={() => {
                const allPhotos = item.photos && item.photos.length > 0 ? item.photos : [];
                if (allPhotos.length > 0) {
                  setViewerImages(allPhotos);
                  setViewerIndex(idx);
                }
              }}
            >
              {uri ? (
                <Image source={{ uri }} style={styles.photoImage} />
              ) : (
                <View style={styles.photoPlaceholder}>
                  <MaterialCommunityIcons name="image-outline" size={20} color={outline} />
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.pitchBody}>
          <Text style={[styles.price, { color: onSurface }]}>
            {Number(item.offered_price_etb).toLocaleString()} <Text style={styles.priceUnit}>ETB</Text>
          </Text>
          <View style={styles.stockRow}>
            <MaterialCommunityIcons name="map-marker-outline" size={14} color={outline} />
            <Text style={[styles.stockText, { color: outline }]}>{item.stock_location}</Text>
          </View>
          {item.note_to_buyer ? (
            <Text style={[styles.note, { color: onSurface }]}>{item.note_to_buyer}</Text>
          ) : null}
        </View>

        {/* Action row logic:
            - Accepted pitch: only show "Accepted" to the buyer who accepted it; hide from others
            - Pending pitch: always show accept button for any non-supplier user
            - Other statuses: don't show anything */}
        {isMyAccepted ? (
          <View style={[styles.resolvedTag, { backgroundColor: '#16A34A1A' }]}>
            <MaterialCommunityIcons name="check-circle-outline" size={14} color="#16A34A" />
            <Text style={[styles.resolvedText, { color: '#16A34A' }]}>{t('accepted_by_you')}</Text>
          </View>
        ) : (isPending || item.status === 'accepted') ? (
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.saveBtn, { borderColor: outlineVariant }]}
              activeOpacity={0.8}
              onPress={() => toggleSave(item)}
            >
              <MaterialCommunityIcons
                name={isSaved ? 'bookmark' : 'bookmark-outline'}
                size={18}
                color={isSaved ? primary : outline}
              />
              <Text style={[styles.saveText, { color: isSaved ? primary : onSurface }]}>
                {isSaved ? t('saved') : t('save')}
              </Text>
            </TouchableOpacity>
            {isOwnPitch ? (
              <View style={[styles.yourPitchTag, { backgroundColor: '#E0EAFF' }]}>
                <MaterialCommunityIcons name="account-check-outline" size={14} color={primary} />
                <Text style={[styles.yourPitchText, { color: primary }]}>{t('your_pitch')}</Text>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.acceptBtn, { backgroundColor: primary }]}
                onPress={() => handleAccept(item)}
              >
                <Text style={styles.acceptText}>{t('accept_pitch')}</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : null}
      </View>
    );
  };

    return (
      <SafeAreaView style={[styles.root, { backgroundColor: surface }]} edges={['top', 'left', 'right']}>
        <SafeAreaView style={[styles.flex, { backgroundColor: surface }]} edges={['bottom']}>
        <View style={[styles.header, { borderBottomColor: outlineVariant }]}>
          <TouchableOpacity onPress={() => router.replace('/find-this-for-me')} hitSlop={12}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={onSurface} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: onSurface }]}>{t('review_pitches')}</Text>
          <View style={styles.headerSpacer} />
        </View>

        <FlatList
          data={pitches}
          keyExtractor={(item) => item.id}
          renderItem={renderPitch}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(false); }} tintColor={primary} />
          }
          ListHeaderComponent={
            <View style={[styles.requestHeader, { borderColor: outlineVariant }]}>
              <View style={styles.requestImageWrap}>
                {request.photos?.[0] ? (
                  <Image source={{ uri: request.photos[0] }} style={styles.requestImage} />
                ) : request.product_image ? (
                  <Image source={{ uri: request.product_image }} style={styles.requestImage} />
                ) : (
                  <MaterialCommunityIcons name="image-outline" size={28} color={outline} />
                )}
              </View>
              <View style={styles.requestInfo}>
                <Text style={[styles.requestTitle, { color: onSurface }]} numberOfLines={2}>{request.product_name}</Text>
                <Text style={[styles.requestLocation, { color: outline }]}>{request.location}</Text>
                <Text style={[styles.requestBudget, { color: primary }]}>
                  {request.max_budget_etb
                    ? `${t('max_budget')}: ${Number(request.max_budget_etb).toLocaleString()} ETB`
                    : `${t('target_budget')}: ${t('best_offer')}`}
                </Text>
                <View style={styles.requestMetaRow}>
                  <Text style={[styles.requestPitches, { color: outline }]}>
                    {request.pitches_count} {t('pitches')} · {timeAgo(request.created_at)}
                  </Text>
                </View>
                {/* Timer only visible to the buyer who owns this request */}
                {isRequestBuyer && (
                  <View style={[styles.remainingPill, { backgroundColor: remaining.expired ? '#DC26261A' : '#E0EAFF' }]}>
                    <MaterialCommunityIcons
                      name={remaining.expired ? 'timer-off-outline' : 'timer-outline'}
                      size={14}
                      color={remaining.expired ? '#DC2626' : primary}
                    />
                    <Text style={[styles.remainingText, { color: remaining.expired ? '#DC2626' : primary }]}>
                      {remaining.label}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <MaterialCommunityIcons name="send-outline" size={40} color={outline} />
              <Text style={[styles.emptyTitle, { color: onSurface }]}>{t('no_pitches_yet')}</Text>
              <Text style={[styles.emptySub, { color: outline }]}>
                {t('be_first_to_pitch')}
              </Text>
              <View style={[styles.supportBanner, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
                <MaterialCommunityIcons name="phone-outline" size={14} color="#1E40AF" />
                <Text style={[styles.supportBannerText, { color: '#1E40AF' }]}>
                  Need help? Contact support: {SUPPORT_CONTACT}
                </Text>
              </View>
            </View>
          }
        />
      </SafeAreaView>

      {/* Zoom image viewer */}
      <Modal visible={viewerImages.length > 0} animationType="fade" onRequestClose={() => setViewerImages([])}>
        {viewerImages.length > 0 && (
          <ZoomImageViewer
            images={viewerImages}
            initialIndex={viewerIndex}
            onClose={() => setViewerImages([])}
          />
        )}
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  wrapper: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 54,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 17, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  headerSpacer: { width: 24 },
  listContent: { padding: 16, paddingBottom: 32 },
  requestHeader: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 18,
  },
  requestImageWrap: {
    width: 84,
    height: 84,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  requestImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  requestInfo: { flex: 1, marginLeft: 14 },
  requestTitle: { fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  requestLocation: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 4 },
  requestBudget: { fontSize: 14, fontWeight: '700', fontFamily: 'Inter_700Bold', marginTop: 6 },
  requestMetaRow: { flexDirection: 'row', alignItems: 'center', marginTop: 6 },
  requestPitches: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  remainingPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
  },
  remainingText: { fontSize: 12, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  pitchCard: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  pitchTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  supplierBlock: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  supplierAvatar: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', marginRight: 8 },
  supplierLabel: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', flexShrink: 1 },
  topMatchBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFEDD5',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    marginLeft: 8,
  },
  topMatchText: { fontSize: 12, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#C2410C' },
  timeAgo: { fontSize: 11, fontFamily: 'Inter_400Regular', marginLeft: 8 },
  photoStrip: { flexDirection: 'row', gap: 8, marginTop: 12 },
  photoTile: {
    width: 76,
    height: 76,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
  },
  photoImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  photoPlaceholder: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pitchBody: { marginTop: 12 },
  price: { fontSize: 20, fontWeight: '800', fontFamily: 'Inter_800ExtraBold' },
  priceUnit: { fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  stockRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 },
  stockText: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  note: { fontSize: 13, fontFamily: 'Inter_400Regular', marginTop: 8, lineHeight: 19 },
  statsRow: { flexDirection: 'row', gap: 12, marginTop: 10, paddingHorizontal: 16 },
  statChip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  starIcon: { fontSize: 13 },
  statText: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  deliveryRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  deliveryText: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 46,
    paddingHorizontal: 18,
    borderRadius: 23,
    borderWidth: 1,
  },
  saveText: { fontSize: 14, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  acceptBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptText: { color: '#ffffff', fontSize: 14, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  yourPitchTag: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 46,
    flex: 1,
    borderRadius: 23,
  },
  yourPitchText: { fontSize: 14, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  resolvedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    marginTop: 14,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  resolvedText: { fontSize: 12, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  empty: { alignItems: 'center', paddingVertical: 48 },
  emptyTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', marginTop: 12 },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 6, fontFamily: 'Inter_400Regular' },
  supportBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 10,
    padding: 12,
    marginTop: 16,
    borderWidth: 1,
  },
  supportBannerText: { flex: 1, fontSize: 12, fontFamily: 'Inter_500Medium', lineHeight: 18 },
});
