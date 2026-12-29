import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, FlatList, Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Card, Badge } from '@/components/ui/ds';
import { RoleSegmented } from '@/components/ui/RoleSegmented';
import { useNavigation } from '@/context/NavigationContext';
import { useDantel } from '@/theme/useDantel';
import { typography, radius, spacing } from '@/theme/dantel';
import { commerceApi, commerceOrigin } from '@/lib/commerceApi';
import { supabase } from '@/lib/supabaseClient';
import { useAuth } from '@/context/AuthContext';
import { setLens } from '@/lib/lens';
import { loadOnboardingPrefs, type OnboardingPrefs } from '@/lib/onboardingPrefs';
import { fetchActiveRequests } from '@/lib/findThisForMe';

const CHIPS: { label: string; value: string; icon: string }[] = [
  { label: 'All', value: '', icon: '🛍️' },
  { label: 'Electronics', value: 'Electronics', icon: '📱' },
  { label: 'Fashion', value: 'Fashion', icon: '👕' },
  { label: 'Home & Kitchen', value: 'Home and Kitchen', icon: '🏠' },
  { label: 'Beauty & Care', value: 'Beauty and Personal Care', icon: '💄' },
  { label: 'Sports', value: 'Sport and outdoors', icon: '⚽' },
  { label: 'Health', value: 'Health and Wellness', icon: '💊' },
  { label: 'Toys & Games', value: 'Toys and Games', icon: '🎮' },
  { label: 'Automotive', value: 'Automotive', icon: '🚗' },
  { label: 'Luxury', value: 'Luxury Goods', icon: '💎' },
  { label: 'Baby & Kids', value: 'Baby & Kids', icon: '👶' },
  { label: 'Jewelry', value: 'Jewelry & Watches', icon: '⌚' },
];

type P = {
  id: string;
  product_name: string;
  product_price: number;
  product_image: string | null;
  earn: number;
};

export default function ResellerMarket() {
  const { c, font } = useDantel();
  const { navigateTo } = useNavigation();
  const { user, isSignedIn } = useAuth();
  const uid = (user as any)?.uid || (user as any)?.id || null;
  const [products, setProducts] = useState<P[]>([]);
  const [chip, setChip] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [prefs, setPrefs] = useState<OnboardingPrefs | null>(null);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [earned, setEarned] = useState(0);
  const [askCount, setAskCount] = useState(0);
  const PAGE = 20;
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // Live count of open requests (people asking).
  useEffect(() => {
    fetchActiveRequests().then((r) => setAskCount(r.length)).catch(() => {});
  }, []);

  const fetchPage = useCallback(async (p: number): Promise<P[]> => {
    // Public catalog (no auth) — same source the onboarding uses.
    const url = `${commerceOrigin}/mobileapi/newproductapi?page=${p}&limit=${PAGE}&select=*&order=created_at.desc` + (chip ? `&category=${encodeURIComponent(chip)}` : '');
    const res = await fetch(url);
    const data = await res.json();
    return (data?.selection_search_product || []).map((x: any) => ({
      id: String(x.id),
      product_name: x.product_name || 'Product',
      product_price: Number(x.product_price || 0),
      product_image: x.product_image || null,
      earn: Math.max(Number(x.affiliate?.affiliate_earns ?? 0), 100),
    }));
  }, [chip]);

  const load = useCallback(async (opts: { force?: boolean } = {}) => {
    const ck = `@dantel_reseller_products_${chip || 'all'}`;
    if (!opts.force) {
      try { const cached = await AsyncStorage.getItem(ck); if (cached) { setProducts(JSON.parse(cached)); setPage(0); setHasMore(true); setLoading(false); } } catch { /* ignore */ }
    }
    try {
      const rows = await fetchPage(0);
      setProducts(rows);
      setPage(0);
      setHasMore(rows.length >= PAGE);
      AsyncStorage.setItem(ck, JSON.stringify(rows)).catch(() => {});
    } catch {
      setProducts((p) => p);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [chip, fetchPage]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore || loading) return;
    setLoadingMore(true);
    const ck = `@dantel_reseller_products_${chip || 'all'}`;
    try {
      const next = page + 1;
      const rows = await fetchPage(next);
      if (rows.length === 0) {
        setHasMore(false);
      } else {
        setProducts((prev) => {
          const seen = new Set(prev.map((x) => x.id));
          const merged = [...prev, ...rows.filter((r) => !seen.has(r.id))];
          AsyncStorage.setItem(ck, JSON.stringify(merged)).catch(() => {});
          return merged;
        });
        setPage(next);
        setHasMore(rows.length >= PAGE);
      }
    } catch {
      /* keep existing list */
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore, loading, page, fetchPage, chip]);

  // Goal card: saved selection + earned from delivered reseller orders (only when signed in).
  useEffect(() => {
    if (!isSignedIn) { setPrefs(null); setPrefsLoaded(true); return; }
    loadOnboardingPrefs().then((p) => { setPrefs(p); setPrefsLoaded(true); });
  }, [isSignedIn]);
  useEffect(() => {
    if (!uid) { setEarned(0); return; }
    (async () => {
      const { data } = await supabase
        .from('orders')
        .select('product_commission, status')
        .eq('client_id', uid)
        .eq('shared_from', 'order_for_others')
        .eq('status', 'delivered');
      const total = (data || []).reduce((s: number, r: any) => s + (Number(r.product_commission) || 0), 0);
      setEarned(total);
    })().catch(() => {});
  }, [uid]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setLens('earn'); }, []);

  const goalTarget = prefs?.monthlyTarget || 0;
  const goalPct = goalTarget > 0 ? Math.min(1, earned / goalTarget) : 0;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.background }]} edges={['top']}>
      <View style={styles.head}>
        <RoleSegmented />
      </View>

      <FlatList
        data={products}
        keyExtractor={(i) => i.id}
        numColumns={2}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.content}
        onEndReached={loadMore}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load({ force: true }); }} tintColor={c.primary} />}
        ListHeaderComponent={
          <View>
            {/* Setup card when no goal chosen yet, otherwise the goal card */}
            {(!isSignedIn || (prefsLoaded && !prefs)) ? (
              <Card style={styles.goalCard}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={[styles.setupIcon, { backgroundColor: c.primaryContainer }]}>
                    <MaterialCommunityIcons name="target" size={18} color={c.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.goalValue, { color: c.onSurface, fontFamily: font.title }]}>Set what you want to cover</Text>
                    <Text style={[styles.goalNext, { color: c.onSurfaceVariant, fontFamily: font.body }]}>House rent, groceries, or a monthly goal</Text>
                  </View>
                  <TouchableOpacity onPress={() => router.push('/reseller-setup')} style={[styles.setUpBtn, { backgroundColor: c.action }]}>
                    <Text style={{ color: c.onAction, fontFamily: font.label, fontWeight: '700', fontSize: 13 }}>Set up</Text>
                  </TouchableOpacity>
                </View>
              </Card>
            ) : (
              <Card style={styles.goalCard}>
                <View style={styles.goalTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.goalLabel, { color: c.onSurfaceVariant, fontFamily: font.label }]}>{prefs?.reasonLabel || 'Your goal'}</Text>
                    <Text style={[styles.goalValue, { color: c.onSurface, fontFamily: font.headline }]}>Br {earned.toLocaleString()} <Text style={{ color: c.onSurfaceVariant, fontFamily: font.body }}>of Br {goalTarget.toLocaleString()}</Text></Text>
                  </View>
                  <TouchableOpacity onPress={() => router.push('/reseller-setup')}>
                    <Text style={[styles.seePlan, { color: c.primary, fontFamily: font.label }]}>See plan</Text>
                  </TouchableOpacity>
                </View>
                <View style={[styles.barTrack, { backgroundColor: c.surfaceContainerHigh }]}>
                  <View style={[styles.barFill, { backgroundColor: c.secondary, width: `${goalPct * 100}%` as any }]} />
                </View>
                {goalTarget > 0 ? (
                  earned >= goalTarget ? (
                    <Text style={[styles.goalNext, { color: c.secondary, fontFamily: font.body }]}>🎉 Goal reached — Br {earned.toLocaleString()} earned!</Text>
                  ) : (
                    <Text style={[styles.goalNext, { color: c.onSurfaceVariant, fontFamily: font.body }]}>Br {(goalTarget - earned).toLocaleString()} to go · delivered orders count toward it</Text>
                  )
                ) : (
                  <Text style={[styles.goalNext, { color: c.onSurfaceVariant, fontFamily: font.body }]}>Set your goal to track progress</Text>
                )}
              </Card>
            )}

            {/* Category chips — horizontal scroll */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {CHIPS.map((k) => {
                const active = k.value === chip;
                return (
                  <TouchableOpacity key={k.value || 'all'} onPress={() => setChip(k.value)} style={[styles.chip, { backgroundColor: active ? c.primary : c.surfaceContainer, borderColor: active ? c.primary : c.outlineVariant }]}>
                    <Text style={{ fontSize: typography.labelMd.fontSize }}>{k.icon}</Text>
                    <Text style={{ color: active ? c.onPrimary : c.onSurfaceVariant, fontFamily: font.label, fontSize: typography.labelMd.fontSize }}>{k.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* People asking callout */}
            <TouchableOpacity onPress={() => router.push('/find-this-for-me')}>
              <View style={[styles.askCallout, { backgroundColor: c.primaryContainer, borderColor: c.outlineVariant }]}>
                <View style={[styles.askIcon, { backgroundColor: c.surfaceContainerLowest }]}><MaterialCommunityIcons name="account-group-outline" size={18} color={c.primary} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.askTitle, { color: c.onPrimaryContainer, fontFamily: font.title }]}>{askCount} {askCount === 1 ? 'buyer is' : 'buyers are'} asking for products</Text>
                  <Text style={[styles.askSub, { color: c.onSurfaceVariant, fontFamily: font.body }]}>Open Requests · reply with an offer</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={20} color={c.primary} />
              </View>
            </TouchableOpacity>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity style={[styles.card, { backgroundColor: c.surfaceContainerLowest, borderColor: c.outlineVariant }]} onPress={() => navigateTo('product', item as any)}>
            <View style={[styles.imgWrap, { backgroundColor: c.surfaceContainerLow }]}>
              {item.product_image ? <Image source={{ uri: item.product_image }} style={styles.img} /> : null}
            </View>
            <View style={styles.cardBody}>
              <Text numberOfLines={2} style={[styles.name, { color: c.onSurface, fontFamily: font.title }]}>{item.product_name}</Text>
              <Text style={[styles.price, { color: c.onSurface, fontFamily: font.body }]}>Br {item.product_price.toLocaleString()}</Text>
              <View style={styles.earnRow}>
                <Badge label={`Earn Br ${item.earn.toLocaleString()}`} tone="earn" />
                <TouchableOpacity
                  style={[styles.shareBtn, { backgroundColor: c.action }]}
                  activeOpacity={0.85}
                  onPress={(e: any) => { e.stopPropagation?.(); navigateTo('product', item as any); }}
                  accessibilityLabel="Share to Telegram"
                >
                  <MaterialCommunityIcons name="send" size={16} color={c.onAction} />
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        )}
        ListFooterComponent={loadingMore ? <ActivityIndicator size="small" color={c.primary} style={{ marginVertical: 16 }} /> : (!hasMore && products.length > 0 ? <Text style={{ color: c.onSurfaceVariant, textAlign: 'center', marginVertical: 16, fontFamily: font.body }}>You've reached the end.</Text> : null)}
        ListEmptyComponent={!loading ? <Text style={{ color: c.onSurfaceVariant, textAlign: 'center', marginTop: 40, fontFamily: font.body }}>No products yet.</Text> : null}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { paddingHorizontal: spacing.pageMargin, paddingTop: 8, paddingBottom: 4 },
  content: { padding: spacing.pageMargin, paddingBottom: 120 },
  row: { gap: 12 },
  goalCard: { marginBottom: 12 },
  goalTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  goalLabel: { fontSize: typography.labelSm.fontSize, textTransform: 'uppercase', letterSpacing: 0.4 },
  goalValue: { fontSize: typography.headlineLg.fontSize, marginTop: 2 },
  seePlan: { fontSize: typography.labelMd.fontSize },
  barTrack: { height: 8, borderRadius: 4, marginTop: 10, overflow: 'hidden' },
  barFill: { height: 8, borderRadius: 4 },
  goalNext: { marginTop: 8, fontSize: typography.bodyMd.fontSize },
  setupIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  setUpBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8 },
  chips: { gap: 8, marginBottom: 12, paddingRight: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.full, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  askCallout: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: radius.DEFAULT, borderWidth: 1, padding: 12, marginBottom: 14 },
  askIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  askTitle: { fontSize: typography.titleMd.fontSize },
  askSub: { fontSize: typography.bodySm.fontSize, marginTop: 1 },
  card: { flex: 1, borderRadius: radius.DEFAULT, borderWidth: 1, overflow: 'hidden', marginBottom: 12 },
  imgWrap: { width: '100%', aspectRatio: 1, backgroundColor: '#F1F3F6' },
  img: { width: '100%', height: '100%' },
  cardBody: { padding: 10, gap: 4 },
  earnRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  shareBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: typography.titleMd.fontSize },
  price: { fontSize: typography.bodyLg.fontSize },
});
