import { useAuth } from '@/context/AuthContext';
import { useDantel } from '@/theme/useDantel';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Segmented } from '@/components/ui/ds';
import { setPendingRedirect } from '@/lib/authGate';
import {
  fetchActiveRequests,
  fetchMyPitches,
  fetchRequestById,
  type RequestRecord,
  type PitchRecord,
} from '@/lib/findThisForMe';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import CreateRequestModal from './CreateRequestModal';
import SubmitPitchModal from './SubmitPitchModal';
import StoryViewer from '@/components/ui/StoryViewer';

const { width: SCREEN_W } = Dimensions.get('window');
const PAD = 16;
const GAP = 12;
const cardW = '48%';

function firstImage(r: { photos?: string[]; product_image?: string | null }): string | null {
  if (r.photos && r.photos.length) return r.photos[0];
  return r.product_image || null;
}

function photoList(r: { photos?: string[]; product_image?: string | null }): string[] {
  if (r.photos && r.photos.length) return r.photos;
  return r.product_image ? [r.product_image] : [];
}

export default function EarnRequestsView() {
  const theme = (useDantel() as any).c as any;
  const { user } = useAuth();
  const uid = (user as any)?.uid || (user as any)?.id || null;

  const [tab, setTab] = useState<'feed' | 'offers'>('feed');
  const [feed, setFeed] = useState<RequestRecord[]>([]);
  const [myPitches, setMyPitches] = useState<PitchRecord[]>([]);
  const [names, setNames] = useState<Record<string, { name: string; location: string }>>({});
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [pitchFor, setPitchFor] = useState<RequestRecord | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [story, setStory] = useState<{ photos: string[]; title?: string } | null>(null);

  const load = useCallback(async (opts: { force?: boolean } = {}) => {
    const ck = `@dantel_earn_requests_${uid || 'anon'}`;
    if (!opts.force) {
      try {
        const cached = await AsyncStorage.getItem(ck);
        if (cached) { const d = JSON.parse(cached); setFeed(d.reqs || []); setMyPitches(d.pitches || []); setNames(d.names || {}); setLoading(false); }
      } catch { /* ignore */ }
    }
    try {
      const [reqs, pitches] = await Promise.all([
        fetchActiveRequests(),
        uid ? fetchMyPitches(uid) : Promise.resolve([] as PitchRecord[]),
      ]);
      setFeed(reqs);
      setMyPitches(pitches);
      // Resolve product names for the My Offers list.
      const map: Record<string, { name: string; location: string }> = {};
      reqs.forEach((r) => { map[r.id] = { name: r.product_name, location: r.location }; });
      const missing = [...new Set(pitches.map((p) => p.request_id))].filter((id) => !map[id]);
      await Promise.all(
        missing.slice(0, 20).map(async (id) => {
          const r = await fetchRequestById(id);
          if (r) map[id] = { name: r.product_name, location: r.location };
        })
      );
      setNames(map);
      AsyncStorage.setItem(ck, JSON.stringify({ reqs, pitches, names: map })).catch(() => {});
    } catch {
      // keep cache
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filteredFeed = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return feed;
    return feed.filter((r) => `${r.product_name} ${r.location}`.toLowerCase().includes(q));
  }, [feed, query]);

  const pitchedIds = useMemo(() => new Set(myPitches.map((p) => p.request_id)), [myPitches]);

  const giveOffer = (r: RequestRecord) => {
    if (!uid) { setPendingRedirect('/find-this-for-me'); router.push('/(auth)/login'); return; }
    setPitchFor(r);
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case 'accepted': return { label: 'Accepted', bg: theme.secondaryContainer, fg: theme.secondary };
      case 'declined': return { label: 'Declined', bg: theme.errorContainer, fg: theme.onErrorContainer };
      case 'sold_out': return { label: 'Delivered', bg: theme.secondary, fg: theme.onSecondary };
      default: return { label: 'Offer', bg: theme.surfaceContainer, fg: theme.onSurfaceVariant };
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      {/* Search + segmented */}
      <View style={styles.toolbar}>
        <View style={[styles.searchBar, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
          <MaterialCommunityIcons name="magnify" size={18} color={theme.onSurfaceVariant} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search requests"
            placeholderTextColor={theme.onSurfaceVariant}
            style={[styles.searchInput, { color: theme.onSurface }]}
          />
        </View>
      </View>

      <View style={styles.segWrap}>
        <Segmented
          options={[{ key: 'feed', label: 'Feed' }, { key: 'offers', label: 'My Offer' }]}
          value={tab}
          onChange={(k) => setTab(k as 'feed' | 'offers')}
        />
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={theme.primary} /></View>
      ) : tab === 'feed' ? (
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {/* Info banner */}
          <View style={[styles.banner, { backgroundColor: theme.primaryContainer }]}>
            <MaterialCommunityIcons name="information-outline" size={18} color={theme.primary} />
            <Text style={[styles.bannerText, { color: theme.onPrimaryContainer }]}>
              <Text style={{ fontWeight: '700' }}>Find &amp; earn:</Text> Buyers post what they need. Tap Give offer to send your price.
            </Text>
          </View>

          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: theme.onSurface }]}>Find for me posts ({filteredFeed.length})</Text>
            <TouchableOpacity
              onPress={() => {
                if (!uid) { setPendingRedirect('/find-this-for-me'); router.push('/(auth)/login'); return; }
                setCreateOpen(true);
              }}
            >
              <Text style={[styles.newLink, { color: theme.primary }]}>New</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.grid}>
            {filteredFeed.map((r) => {
              const pitched = pitchedIds.has(r.id);
              return (
                <View key={r.id} style={[styles.card, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
                  <View style={[styles.imgWrap, { backgroundColor: theme.surfaceContainerLow }]}>
                    {firstImage(r) ? (
                      <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={0.9} onPress={() => { const ph = photoList(r); if (ph.length) setStory({ photos: ph, title: r.product_name }); }}>
                        <Image source={{ uri: firstImage(r)! }} style={styles.img} />
                      </TouchableOpacity>
                    ) : null}
                    <View style={[styles.offersBadge, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
                      <Text style={[styles.offersBadgeText, { color: theme.onSurface }]}>{r.pitches_count || 0} offers</Text>
                    </View>
                  </View>
                  <View style={styles.cardBody}>
                    <Text style={[styles.cardName, { color: theme.onSurface }]} numberOfLines={1}>{r.product_name}</Text>
                    <Text style={[styles.cardMeta, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
                      {r.location}{r.max_budget_etb ? ` · Budget Br ${Number(r.max_budget_etb).toLocaleString()}` : ''}
                    </Text>
                    <TouchableOpacity
                      style={[styles.giveBtn, { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLow }]}
                      onPress={() => giveOffer(r)}
                      disabled={pitched}
                    >
                      <Text style={[styles.giveBtnText, { color: pitched ? theme.onSurfaceVariant : theme.onSurface }]}>
                        {pitched ? 'Offer sent' : 'Give offer'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })}
          </View>
          {filteredFeed.length === 0 && (
            <Text style={[styles.emptyText, { color: theme.onSurfaceVariant }]}>No open requests{query ? ' match your search' : ' yet'}.</Text>
          )}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={[styles.sectionTitle, { color: theme.onSurface }]}>My offers ({myPitches.length})</Text>
          <View style={[styles.listCard, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
            {myPitches.length === 0 ? (
              <View style={{ padding: 24, alignItems: 'center' }}>
                <MaterialCommunityIcons name="send-outline" size={30} color={theme.onSurfaceVariant} />
                <Text style={[styles.emptyText, { color: theme.onSurfaceVariant }]}>You haven't sent any offers yet.</Text>
              </View>
            ) : (
              myPitches.map((p, i) => {
                const meta = names[p.request_id] || { name: 'Request', location: '' };
                const sb = statusBadge(p.status);
                return (
                  <TouchableOpacity
                    key={p.id}
                    onPress={() => router.push({ pathname: '/find-this-for-me/request/[id]' as any, params: { id: p.request_id } })}
                    style={[styles.offerRow, i < myPitches.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.outlineVariant }]}
                  >
                    <View style={[styles.thumb, { backgroundColor: theme.surfaceContainerLow, alignItems: 'center', justifyContent: 'center' }]}>
                      <MaterialCommunityIcons name="cube-outline" size={20} color={theme.onSurfaceVariant} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={styles.offerTopRow}>
                        <Text style={[styles.offerName, { color: theme.onSurface }]} numberOfLines={1}>{meta.name}</Text>
                        <View style={[styles.statusBadge, { backgroundColor: sb.bg }]}><Text style={[styles.statusText, { color: sb.fg }]}>{sb.label}</Text></View>
                      </View>
                      <Text style={[styles.offerMeta, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
                        {meta.location}{meta.location ? ' · ' : ''}Your offer Br {Number(p.offered_price_etb).toLocaleString()}
                      </Text>
                      <Text style={[styles.offerCommission, { color: theme.secondary }]}>+Br {Number(p.offered_price_etb).toLocaleString()}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        </ScrollView>
      )}

      {pitchFor && (
        <SubmitPitchModal request={pitchFor} onClose={() => setPitchFor(null)} onSubmitted={() => { setPitchFor(null); load(); }} />
      )}
      {createOpen && <CreateRequestModal onClose={() => setCreateOpen(false)} onCreated={() => { setCreateOpen(false); load({ force: true }); }} />}
      {story && <StoryViewer photos={story.photos} title={story.title} onClose={() => setStory(null)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  toolbar: { paddingHorizontal: PAD, paddingTop: 12 },
  searchBar: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12 },
  searchInput: { flex: 1, fontSize: 14, fontFamily: 'DMSans_400Regular' },
  segWrap: { paddingHorizontal: PAD, paddingTop: 10 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: PAD, gap: 12, paddingBottom: 120 },
  banner: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, borderRadius: 8, padding: 12 },
  bannerText: { flex: 1, fontSize: 12, lineHeight: 17, fontFamily: 'DMSans_400Regular' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  sectionTitle: { fontSize: 15, fontWeight: '700', fontFamily: 'DMSans_700Bold' },
  newLink: { fontSize: 13, fontWeight: '700', fontFamily: 'DMSans_700Bold' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  card: { width: cardW as any, marginBottom: GAP, borderRadius: 8, borderWidth: 1, overflow: 'hidden' },
  imgWrap: { width: '100%', aspectRatio: 1, position: 'relative' },
  img: { width: '100%', height: '100%' },
  offersBadge: { position: 'absolute', top: 8, left: 8, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, borderWidth: 1 },
  offersBadgeText: { fontSize: 11, fontWeight: '600', fontFamily: 'DMSans_600SemiBold' },
  cardBody: { padding: 10, gap: 4 },
  cardName: { fontSize: 13.5, fontWeight: '700', fontFamily: 'DMSans_700Bold' },
  cardMeta: { fontSize: 11, fontFamily: 'DMSans_400Regular' },
  giveBtn: { marginTop: 6, height: 36, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  giveBtnText: { fontSize: 12.5, fontWeight: '700', fontFamily: 'DMSans_700Bold' },
  emptyText: { fontSize: 13, marginTop: 8, textAlign: 'center', fontFamily: 'DMSans_400Regular' },
  listCard: { borderRadius: 12, borderWidth: 1, overflow: 'hidden', marginTop: 8 },
  offerRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  thumb: { width: 44, height: 44, borderRadius: 8 },
  offerTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  offerName: { fontSize: 13.5, fontWeight: '700', flex: 1, fontFamily: 'DMSans_700Bold' },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusText: { fontSize: 11, fontWeight: '700', fontFamily: 'DMSans_700Bold' },
  offerMeta: { fontSize: 11, marginTop: 2, fontFamily: 'DMSans_400Regular' },
  offerCommission: { fontSize: 12, fontWeight: '700', marginTop: 2, fontFamily: 'DMSans_700Bold' },
});
