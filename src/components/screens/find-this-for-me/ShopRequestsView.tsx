import { useDantel } from '@/theme/useDantel';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { fetchActiveRequests, fetchMyRequests, type RequestRecord } from '@/lib/findThisForMe';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  Dimensions,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { setPendingRedirect } from '@/lib/authGate';
import OffersBottomSheet from './OffersBottomSheet';
import StoryViewer from '@/components/ui/StoryViewer';

const { width: SCREEN_W } = Dimensions.get('window');
const COL_GAP = 12;
const PAD = 16;
const cardW = (SCREEN_W - PAD * 2 - COL_GAP) / 2;

function firstImage(r: RequestRecord): string | null {
  if (r.photos && r.photos.length) return r.photos[0];
  return r.product_image || null;
}

function photoList(r: RequestRecord): string[] {
  if (r.photos && r.photos.length) return r.photos;
  return r.product_image ? [r.product_image] : [];
}

export default function ShopRequestsView({ onNewRequest }: { onNewRequest: () => void }) {
  const theme = (useDantel() as any).c as any;
  const { user } = useAuth();
  const router = useRouter();

  const [mine, setMine] = useState<RequestRecord[]>([]);
  const [others, setOthers] = useState<RequestRecord[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [sheetRequestId, setSheetRequestId] = useState<string | null>(null);
  const [story, setStory] = useState<{ photos: string[]; title?: string } | null>(null);

  const load = useCallback(async (opts: { force?: boolean } = {}) => {
    const ck = `@dantel_shop_requests_${user?.uid || 'anon'}`;
    if (!opts.force) {
      try {
        const cached = await AsyncStorage.getItem(ck);
        if (cached) { const d = JSON.parse(cached); setOthers(d.others || []); setMine(d.mine || []); }
      } catch { /* ignore */ }
    }
    try {
      // Others' feed loads regardless of auth; "your requests" only when signed in.
      const all = await fetchActiveRequests();
      const othersNext = all.filter((r) => !user?.uid || r.buyer_id !== user.uid);
      setOthers(othersNext);
      let mineNext: RequestRecord[] = [];
      if (user?.uid) { mineNext = await fetchMyRequests(user.uid); setMine(mineNext); } else { setMine([]); }
      AsyncStorage.setItem(ck, JSON.stringify({ others: othersNext, mine: mineNext })).catch(() => {});
    } catch {
      // keep whatever we had (cache)
    } finally {
      setRefreshing(false);
    }
  }, [user?.uid]);

  const offersWaiting = useMemo(() => mine.reduce((s, r) => s + (r.pitches_count || 0), 0), [mine]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const openRequest = (r: RequestRecord) => setSheetRequestId(r.id);
  const openStory = (r: RequestRecord) => {
    const photos = photoList(r);
    if (photos.length) setStory({ photos, title: r.product_name });
  };

  const handleNew = () => {
    if (!user?.uid) {
      setPendingRedirect('/find-this-for-me');
      router.push('/(auth)/login');
      return;
    }
    onNewRequest();
  };

  return (
    <>
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={theme.primary} />}
    >
      {/* Your requests */}
      <View style={styles.sectionHead}>
        <Text style={[styles.sectionTitle, { color: theme.onSurface }]}>Your requests</Text>
        {offersWaiting > 0 && (
          <Text style={[styles.offersWaiting, { color: theme.secondary }]}>{offersWaiting} offers waiting</Text>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.circlesRow}>
        {/* New request */}
        <TouchableOpacity style={styles.circleItem} onPress={handleNew} activeOpacity={0.85}>
          <View style={[styles.circle, { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLowest }]}>
            <MaterialCommunityIcons name="camera-outline" size={24} color={theme.onSurface} />
          </View>
          <Text style={[styles.circleLabel, { color: theme.onSurface }]} numberOfLines={2}>New request</Text>
        </TouchableOpacity>

        {mine.map((r) => (
          <TouchableOpacity key={r.id} style={styles.circleItem} onPress={() => openRequest(r)} activeOpacity={0.85}>
            <View style={[styles.circle, { borderColor: theme.primary, backgroundColor: theme.surfaceContainerLowest }]}>
              {firstImage(r) ? (
                <TouchableOpacity style={styles.circleImg} activeOpacity={0.85} onPress={() => openStory(r)}>
                  <Image source={{ uri: firstImage(r)! }} style={styles.circleImg} />
                </TouchableOpacity>
              ) : (
                <MaterialCommunityIcons name="image-outline" size={22} color={theme.onSurfaceVariant} />
              )}
            </View>
            <Text style={[styles.circleLabel, { color: theme.onSurface }]} numberOfLines={2}>
              {(r.product_name || 'Request').split(' ').slice(0, 2).join(' ')} · {r.pitches_count || 0} offer{(r.pitches_count || 0) !== 1 ? 's' : ''}
            </Text>
          </TouchableOpacity>
        ))}

        {mine.length === 0 && (
          <Text style={[styles.emptyHint, { color: theme.onSurfaceVariant }]}>No requests yet — tap “New request” to post one.</Text>
        )}
      </ScrollView>

      {/* Other buyers' requests & offers */}
      <Text style={[styles.sectionTitle, { color: theme.onSurface, marginTop: 20, marginBottom: 4 }]}>People are looking</Text>
      <View style={styles.grid}>
        {others.map((r) => (
          <TouchableOpacity key={r.id} style={[styles.card, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]} onPress={() => openRequest(r)} activeOpacity={0.92}>
            <View style={[styles.cardImgWrap, { backgroundColor: theme.surfaceContainerLow }]}>
              {firstImage(r) ? (
                <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={0.9} onPress={() => openStory(r)}>
                  <Image source={{ uri: firstImage(r)! }} style={styles.cardImg} />
                </TouchableOpacity>
              ) : null}
              <View style={[styles.offersBadge, { backgroundColor: theme.surfaceContainerLowest }]}>
                <Text style={[styles.offersBadgeText, { color: theme.onSurface }]}>{r.pitches_count || 0} offers</Text>
              </View>
            </View>
            <View style={styles.cardBody}>
              <Text style={[styles.cardName, { color: theme.onSurface }]} numberOfLines={1}>{r.product_name}</Text>
              <Text style={[styles.cardMeta, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
                {r.location}{r.max_budget_etb ? ` · From Br ${Number(r.max_budget_etb).toLocaleString()}` : ' · Best offer'}
              </Text>
              <View style={[styles.codBadge, { backgroundColor: theme.secondaryContainer }]}>
                <Text style={[styles.codBadgeText, { color: theme.secondary }]}>Pay on arrival</Text>
              </View>
              <TouchableOpacity style={[styles.viewBtn, { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLow }]} onPress={() => openRequest(r)} activeOpacity={0.85}>
                <Text style={[styles.viewBtnText, { color: theme.onSurface }]}>View offers</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {others.length === 0 && (
        <Text style={[styles.emptyHint, { color: theme.onSurfaceVariant, marginTop: 12 }]}>No other active requests right now.</Text>
      )}
    </ScrollView>
    {/* Find-for-me FAB (shop role) */}
    <TouchableOpacity style={[styles.fab, { backgroundColor: theme.primary }]} onPress={handleNew} activeOpacity={0.9}>
      <MaterialCommunityIcons name="magnify-plus-outline" size={20} color={theme.onPrimary} />
      <Text style={[styles.fabLabel, { color: theme.onPrimary }]}>Find for me</Text>
    </TouchableOpacity>
    {sheetRequestId && (
      <OffersBottomSheet requestId={sheetRequestId} onClose={() => setSheetRequestId(null)} />
    )}
    {story && (
      <StoryViewer photos={story.photos} title={story.title} onClose={() => setStory(null)} />
    )}
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: PAD, paddingBottom: 120 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  sectionTitle: { fontSize: 15, fontWeight: '700', fontFamily: 'DMSans_700Bold' },
  offersWaiting: { fontSize: 12, fontWeight: '600', fontFamily: 'DMSans_600SemiBold' },
  circlesRow: { gap: 14, paddingVertical: 4 },
  circleItem: { width: 72, alignItems: 'center', gap: 6 },
  circle: { width: 64, height: 64, borderRadius: 32, borderWidth: 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  circleImg: { width: '100%', height: '100%' },
  circleLabel: { fontSize: 11, fontWeight: '600', textAlign: 'center', fontFamily: 'DMSans_600SemiBold' },
  emptyHint: { fontSize: 12, marginTop: 8, maxWidth: 260, fontFamily: 'DMSans_400Regular' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  card: { width: '48%', marginBottom: COL_GAP, borderRadius: 8, borderWidth: 1, overflow: 'hidden' },
  cardImgWrap: { width: '100%', aspectRatio: 1, position: 'relative' },
  cardImg: { width: '100%', height: '100%' },
  offersBadge: { position: 'absolute', top: 8, left: 8, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: '#E1E3E5' },
  offersBadgeText: { fontSize: 11, fontWeight: '600', fontFamily: 'DMSans_600SemiBold' },
  cardBody: { padding: 10, gap: 4 },
  cardName: { fontSize: 13.5, fontWeight: '700', fontFamily: 'DMSans_700Bold' },
  cardMeta: { fontSize: 11, fontFamily: 'DMSans_400Regular' },
  codBadge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, marginTop: 2 },
  codBadgeText: { fontSize: 11, fontWeight: '600', fontFamily: 'DMSans_600SemiBold' },
  viewBtn: { marginTop: 8, height: 38, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  viewBtnText: { fontSize: 13, fontWeight: '600', fontFamily: 'DMSans_600SemiBold' },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 28,
    height: 52,
    paddingHorizontal: 20,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    elevation: 4,
  },
  fabLabel: { fontSize: 14, fontWeight: '700', fontFamily: 'DMSans_700Bold' },
});
