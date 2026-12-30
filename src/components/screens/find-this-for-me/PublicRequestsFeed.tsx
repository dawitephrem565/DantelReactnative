import { useAuth } from '@/context/AuthContext';
import { useDantel } from '@/theme/useDantel';
import { setPendingRedirect } from '@/lib/authGate';
import {
  fetchActiveRequests,
  fetchMyPitchedRequestIds,
  timeRemaining,
  trackRequestView,
  type RequestRecord,
} from '@/lib/findThisForMe';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SkeletonCardList } from '@/components/find-this-for-me/SkeletonLoader';

import CreateRequestModal from './CreateRequestModal';
import ShopRequestsView from './ShopRequestsView';
import PhotoCarousel from './PhotoCarousel';
import SubmitPitchModal from './SubmitPitchModal';
import FullScreenImageViewer from '@/components/find-this-for-me/FullScreenImageViewer';

type TabKey = 'feed' | 'requests' | 'pitches' | 'saved';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'feed', label: 'People asking' },
  { key: 'requests', label: 'My requests' },
];

const FEED_CATEGORIES: { label: string; value: string; icon: string }[] = [
  { label: 'All', value: '', icon: 'view-grid-outline' },
  { label: 'Fashion', value: 'fashion', icon: 'hanger' },
  { label: 'Electronics', value: 'electronics', icon: 'cellphone' },
  { label: 'Shoes', value: 'shoes', icon: 'shoe-sneaker' },
  { label: 'Home & Garden', value: 'home', icon: 'sofa-outline' },
  { label: 'Beauty', value: 'beauty', icon: 'spray-bottle' },
  { label: 'Sports', value: 'sports', icon: 'basketball' },
  { label: 'Baby & Kids', value: 'baby', icon: 'baby-carriage' },
  { label: 'Books', value: 'books', icon: 'book-open-variant' },
  { label: 'Automotive', value: 'automotive', icon: 'car' },
  { label: 'Other', value: 'other', icon: 'package-variant' },
];

const MAX_SUGGESTIONS = 5;

export default function PublicRequestsFeed() {
  const theme = (useDantel() as any).c as any;
  const { user } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<TabKey>('feed');
  const [requests, setRequests] = useState<RequestRecord[]>([]);
  const [pitchedIds, setPitchedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('');
  const [filterOpen, setFilterOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<RequestRecord | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [viewerImages, setViewerImages] = useState<string[]>([]);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [viewerProductName, setViewerProductName] = useState<string>('');
  const loadedRef = useRef(false);

  const load = useCallback(async (showSpinner = false) => {
    try {
      if (showSpinner) setLoading(true);
      const [data, pitched] = await Promise.all([
        fetchActiveRequests(),
        user?.uid ? fetchMyPitchedRequestIds(user.uid) : Promise.resolve([] as string[]),
      ]);
      setRequests(data);
      setPitchedIds(pitched);
    } catch (err: any) {
      console.error('Fetch requests failed:', err?.message);
    } finally {
      loadedRef.current = true;
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.uid]);

  useFocusEffect(
    useCallback(() => {
      if (!loadedRef.current) load(true);
    }, [load])
  );

  const primary = theme?.primary || '#155EEF';
  const onSurface = theme?.onSurface || '#1a1c1e';
  const outline = theme?.outline || '#717880';
  const outlineVariant = theme?.outlineVariant || '#c0c7d0';
  const surface = theme?.surface || '#ffffff';
  const surfaceContainerHigh = theme?.surfaceContainerHigh || '#e8e8ea';

  const matchesQuery = useCallback((r: RequestRecord, q: string) => {
    if (!q) return true;
    const haystack = `${r.product_name} ${r.description || ''} ${r.location}`.toLowerCase();
    return q.split(/\s+/).filter(Boolean).every((token) => haystack.includes(token));
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return requests.filter((r) => matchesQuery(r, q) && (filterCategory ? r.category === filterCategory : true));
  }, [requests, query, filterCategory, matchesQuery]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return requests
      .filter((r) => matchesQuery(r, q))
      .slice(0, MAX_SUGGESTIONS);
  }, [requests, query, matchesQuery]);

  const renderRequest = ({ item }: { item: RequestRecord }) => {
    const isOwnPost = !!user?.uid && item.buyer_id === user.uid;
    const hasPitched = !!user?.uid && pitchedIds.includes(item.id);
    const remaining = timeRemaining(item.expires_at);
    const images = (item.photos && item.photos.length > 0 ? item.photos : item.product_image ? [item.product_image] : []);
    const isAccepted = item.total_orders > 0;

    return (
      <TouchableOpacity
        activeOpacity={0.94}
        style={[styles.card, { backgroundColor: theme?.surface || '#ffffff' }]}
        onPress={() => {
          trackRequestView(item.id);
          router.push({ pathname: '/find-this-for-me/request/[id]', params: { id: item.id } });
        }}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={() => {
            if (images.length > 0) {
              setViewerImages(images);
              setViewerIndex(0);
              setViewerProductName(item.product_name);
            }
          }}
        >
          <PhotoCarousel
            images={images}
            height={150}
            borderRadius={0}
          />
        </TouchableOpacity>
        {item.max_budget_etb ? (
          <View style={styles.budgetBadge}>
            <Text style={styles.budgetBadgeText}>Max: {Number(item.max_budget_etb).toLocaleString()} ETB</Text>
          </View>
        ) : (
          <View style={[styles.budgetBadge, { backgroundColor: 'rgba(255,138,52,0.95)' }]}>
            <Text style={styles.budgetBadgeText}>Best Offer</Text>
          </View>
        )}
        {!remaining.expired && (
          <View style={[styles.timeBadge, { backgroundColor: remaining.label.startsWith('Ends in 1d') ? 'rgba(255,138,52,0.95)' : 'rgba(10,13,20,0.72)' }]}>
            <MaterialCommunityIcons name="clock-outline" size={11} color="#ffffff" />
            <Text style={styles.timeBadgeText}>{remaining.label}</Text>
          </View>
        )}

        <View style={styles.cardBody}>
          <View style={styles.requesterRow}>
            <View style={[styles.avatar, { backgroundColor: surfaceContainerHigh }]}>
              <MaterialCommunityIcons name="account" size={16} color={primary} />
            </View>
            <Text style={[styles.requesterName, { color: onSurface }]} numberOfLines={1}>
              {item.requester_name || (isOwnPost ? 'You' : 'Dantel Buyer')}
            </Text>
            <Text style={[styles.location, { color: outline }]} numberOfLines={1}>{item.location}</Text>
          </View>

          <Text style={[styles.productTitle, { color: onSurface }]} numberOfLines={2}>{item.product_name}</Text>

          {isAccepted && (
            <View style={styles.acceptedBadge}>
              <MaterialCommunityIcons name="check-decagram" size={14} color="#16A34A" />
              <Text style={styles.acceptedBadgeText}>Accepted</Text>
            </View>
          )}

          <View style={styles.cardFooter}>
            <View style={styles.cardFooterLeft}>
              <Text style={[styles.pitchCount, { color: outline }]}>
                {item.pitches_count} offer{item.pitches_count !== 1 ? 's' : ''}
              </Text>
              {item.total_orders > 0 && (
                <Text style={[styles.pitchCount, { color: outline }]}> · {item.total_orders} order{item.total_orders !== 1 ? 's' : ''}</Text>
              )}
              {item.view_count > 0 && (
                <Text style={[styles.pitchCount, { color: outline }]}> · {item.view_count} view{item.view_count !== 1 ? 's' : ''}</Text>
              )}
            </View>
            {isOwnPost ? (
              <TouchableOpacity
                style={[styles.pitchBtn, { backgroundColor: surfaceContainerHigh }]}
                activeOpacity={0.85}
                onPress={(e: any) => {
                  e.stopPropagation?.();
                  router.push({ pathname: '/find-this-for-me/request/[id]', params: { id: item.id } });
                }}
              >
                <Text style={[styles.pitchBtnText, { color: onSurface }]}>View offers</Text>
              </TouchableOpacity>
            ) : hasPitched ? (
              <View style={[styles.pitchBtn, { backgroundColor: '#16A34A1A' }]}>
                <MaterialCommunityIcons name="check-circle" size={14} color="#16A34A" />
                <Text style={[styles.pitchBtnText, { color: '#16A34A' }]}>Sent</Text>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.pitchBtn, { backgroundColor: primary }]}
                activeOpacity={0.85}
                onPress={(e: any) => {
                  e.stopPropagation?.();
                  if (!user?.uid) {
                    setPendingRedirect('/find-this-for-me');
                    router.push('/(auth)/login');
                    return;
                  }
                  setSelectedRequest(item);
                }}
              >
                <Text style={styles.pitchBtnText}>Send offer</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: surface }]} edges={['top', 'left', 'right']}>
      <SafeAreaView style={[styles.flex, { backgroundColor: surface }]} edges={['bottom']}>
        {/* Search + filter bar */}
        <View style={styles.toolbar}>
          <View style={[styles.searchBar, { backgroundColor: surfaceContainerHigh }]}>
            <MaterialCommunityIcons name="magnify" size={20} color={outline} />
            <TextInput
              style={[styles.searchInput, { color: onSurface }]}
              placeholder="Search by name or description"
              placeholderTextColor={outline}
              value={query}
              onChangeText={setQuery}
              autoCorrect={false}
              autoCapitalize="none"
              returnKeyType="search"
            />
            {query.length > 0 && (
              <TouchableOpacity onPress={() => setQuery('')} hitSlop={10}>
                <MaterialCommunityIcons name="close-circle" size={18} color={outline} />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            style={[styles.filterBtn, { backgroundColor: filterCategory ? primary : surfaceContainerHigh }]}
            onPress={() => setFilterOpen(true)}
          >
            <MaterialCommunityIcons name="tune-variant" size={20} color={filterCategory ? '#ffffff' : onSurface} />
          </TouchableOpacity>
        </View>

        {/* Auto-complete suggestions */}
        {query.trim().length > 0 && suggestions.length > 0 && (
          <View style={[styles.suggestions, { backgroundColor: theme?.surface || '#ffffff', borderColor: outlineVariant }]}>
            {suggestions.map((s) => (
              <TouchableOpacity
                key={s.id}
                style={[styles.suggestionRow, { borderBottomColor: outlineVariant }]}
                onPress={() => {
                  setQuery(s.product_name);
                }}
              >
                <MaterialCommunityIcons name="file-search-outline" size={18} color={outline} />
                <View style={styles.suggestionTextWrap}>
                  <Text style={[styles.suggestionTitle, { color: onSurface }]} numberOfLines={1}>{s.product_name}</Text>
                  <Text style={[styles.suggestionMeta, { color: outline }]} numberOfLines={1}>
                    {s.location}{s.description ? ` · ${s.description}` : ''}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* Active category filter */}
        {filterCategory ? (
          <TouchableOpacity
            style={styles.activeFilterChip}
            onPress={() => setFilterCategory('')}
          >
            <Text style={styles.activeFilterText}>
              {FEED_CATEGORIES.find((c) => c.value === filterCategory)?.label} ✕
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* Segmented tabs */}
        <View style={[styles.tabsRow, { borderBottomColor: outlineVariant }]}>
          {TABS.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <TouchableOpacity key={tab.key} style={styles.tabItem} onPress={() => setActiveTab(tab.key)}>
                <Text style={[styles.tabLabel, { color: active ? primary : outline }]}>{tab.label}</Text>
                {active && <View style={[styles.tabIndicator, { backgroundColor: primary }]} />}
              </TouchableOpacity>
            );
          })}
        </View>

        {activeTab === 'feed' && (
          loading && requests.length === 0 ? (
            <SkeletonCardList count={4} surface={surface} skeletonColor={surfaceContainerHigh} />
          ) : (
            <FlatList
              data={filtered}
              keyExtractor={(item) => item.id}
              renderItem={renderRequest}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              refreshControl={
                <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(false); }} tintColor={primary} />
              }
              ListEmptyComponent={
                <View style={styles.empty}>
                  <MaterialCommunityIcons name="magnify-close" size={40} color={outline} />
                  <Text style={[styles.emptyTitle, { color: onSurface }]}>
                    {query || filterCategory ? 'No matching requests' : 'No active requests'}
                  </Text>
                  <Text style={[styles.emptySub, { color: outline }]}>
                    {query || filterCategory ? 'Try a different search or filter.' : 'Be the first to post a request using the + button.'}
                  </Text>
                </View>
              }
            />
          )
        )}

        {activeTab === 'requests' && <ShopRequestsView onNewRequest={() => setCreateOpen(true)} />}

        {/* FAB */}
        {activeTab === 'feed' && (
          <TouchableOpacity
            style={[styles.fab, { backgroundColor: primary }]}
            activeOpacity={0.9}
            onPress={() => {
              if (!user?.uid) {
                setPendingRedirect('/find-this-for-me');
                router.push('/(auth)/login');
                return;
              }
              setCreateOpen(true);
            }}
          >
            <MaterialCommunityIcons name="magnify-plus-outline" size={20} color="#ffffff" />
            <Text style={styles.fabLabel}>Find this</Text>
          </TouchableOpacity>
        )}

        {/* Modals */}
        {selectedRequest && (
          <SubmitPitchModal
            request={selectedRequest}
            onClose={() => setSelectedRequest(null)}
            onSubmitted={() => {
              setRequests((prev) =>
                prev.map((r) => (r.id === selectedRequest.id ? { ...r, pitches_count: r.pitches_count + 1 } : r))
              );
              setPitchedIds((prev) => (prev.includes(selectedRequest.id) ? prev : [...prev, selectedRequest.id]));
            }}
          />
        )}
        <CreateRequestModalVisible open={createOpen} onClose={() => setCreateOpen(false)} onCreated={(r) => {
          setRequests((prev) => [r, ...prev]);
          setActiveTab('requests');
        }} />

        {/* Category filter bottom sheet */}
        <Modal visible={filterOpen} transparent animationType="slide" onRequestClose={() => setFilterOpen(false)}>
          <View style={styles.sheetOverlay}>
            <Pressable style={styles.backdrop} onPress={() => setFilterOpen(false)} />
            <SafeAreaView style={styles.sheetWrap} edges={['bottom']}>
              <SafeAreaView style={[styles.filterSheet, { backgroundColor: theme?.surface || '#ffffff' }]} edges={['top']}>
                <View style={[styles.sheetHandle, { backgroundColor: outlineVariant }]} />
                <Text style={[styles.sheetTitle, { color: onSurface }]}>Filter by Category</Text>
                <FlatList
                  data={FEED_CATEGORIES}
                  keyExtractor={(c) => c.value}
                  style={styles.filterList}
                  showsVerticalScrollIndicator={false}
                  renderItem={({ item }) => {
                    const selected = filterCategory === item.value;
                    return (
                      <TouchableOpacity
                        style={[styles.filterRow, { borderBottomColor: outlineVariant }]}
                        onPress={() => {
                          setFilterCategory(item.value);
                          setFilterOpen(false);
                        }}
                      >
                        <MaterialCommunityIcons name={item.icon as any} size={20} color={selected ? primary : outline} />
                        <Text style={[styles.filterRowText, { color: selected ? primary : onSurface }]}>{item.label}</Text>
                        {selected && <MaterialCommunityIcons name="check" size={18} color={primary} />}
                      </TouchableOpacity>
                    );
                  }}
                />
              </SafeAreaView>
            </SafeAreaView>
          </View>
        </Modal>

        {/* Full-screen image viewer */}
        <Modal visible={viewerImages.length > 0} animationType="fade" onRequestClose={() => setViewerImages([])}>
          {viewerImages.length > 0 && (
            <FullScreenImageViewer
              images={viewerImages}
              initialIndex={viewerIndex}
              onClose={() => setViewerImages([])}
              productName={viewerProductName}
            />
          )}
        </Modal>
      </SafeAreaView>
    </SafeAreaView>
  );
}

function CreateRequestModalVisible({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (r: RequestRecord) => void;
}) {
  if (!open) return null;
  return <CreateRequestModal onClose={onClose} onCreated={onCreated} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
    gap: 10,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    borderRadius: 12,
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, fontFamily: 'Inter_400Regular', paddingVertical: 0 },
  filterBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestions: {
    marginHorizontal: 16,
    marginTop: 6,
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  suggestionTextWrap: { flex: 1 },
  suggestionTitle: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  suggestionMeta: { fontSize: 11, fontFamily: 'Inter_400Regular', marginTop: 2 },
  activeFilterChip: {
    alignSelf: 'flex-start',
    marginLeft: 16,
    marginTop: 8,
    backgroundColor: '#E0EAFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  activeFilterText: { fontSize: 12, fontWeight: '600', fontFamily: 'Inter_600SemiBold', color: '#155EEF' },
  tabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    marginTop: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  tabLabel: { fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  tabIndicator: { position: 'absolute', bottom: 0, height: 3, width: 32, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: 16, paddingBottom: 96 },
  card: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  budgetBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(10,13,20,0.72)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
  },
  budgetBadgeText: { color: '#ffffff', fontSize: 11, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  timeBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
  },
  timeBadgeText: { color: '#ffffff', fontSize: 11, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  cardBody: { padding: 14 },
  requesterRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  requesterName: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', flexShrink: 1 },
  location: { fontSize: 12, fontFamily: 'Inter_400Regular', marginLeft: 8, flexShrink: 1 },
  productTitle: { fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold', marginTop: 8 },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  cardFooterLeft: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  acceptedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    backgroundColor: '#16A34A1A',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 8,
  },
  acceptedBadgeText: { fontSize: 12, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#16A34A' },
  pitchCount: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  pitchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 20,
  },
  pitchBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '700', fontFamily: 'Inter_700Bold' },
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  fabLabel: { color: '#ffffff', fontSize: 14, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', marginTop: 12 },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 6, fontFamily: 'Inter_400Regular', lineHeight: 20 },
  sheetOverlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(10,13,20,0.5)' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', zIndex: 1 },
  filterSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
    maxHeight: '80%',
  },
  sheetHandle: { width: 40, height: 5, borderRadius: 2.5, alignSelf: 'center', marginBottom: 12 },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
    paddingHorizontal: 20,
    paddingBottom: 10,
  },
  filterList: { maxHeight: 420 },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  filterRowText: { flex: 1, fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
});