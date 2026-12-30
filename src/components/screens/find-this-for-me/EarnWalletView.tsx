import { useAuth } from '@/context/AuthContext';
import { useDantel } from '@/theme/useDantel';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabaseClient';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

type OrderRow = {
  id: string;
  product_id: string | null;
  product_image: string | null;
  total_amount: number;
  product_commission: number;
  status: string;
  created_at: string;
  product_name?: string | null;
  shipping_address?: any;
};

export default function EarnWalletView() {
  const insets = useSafeAreaInsets();
  const theme = (useDantel() as any).c as any;
  const { user } = useAuth();
  const uid = (user as any)?.uid || (user as any)?.id || null;

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async (opts: { force?: boolean } = {}) => {
    if (!uid) { setLoading(false); return; }
    const ck = `@dantel_earn_orders_${uid}`;
    if (!opts.force) {
      try { const cached = await AsyncStorage.getItem(ck); if (cached) { setOrders(JSON.parse(cached)); setLoading(false); } } catch { /* ignore */ }
    }
    try {
      // Orders placed by this reseller for other recipients.
      const q = (cols: string) => supabase
        .from('orders')
        .select(cols)
        .eq('client_id', uid)
        .eq('shared_from', 'order_for_others')
        .order('created_at', { ascending: false });

      let rows: any[] = [];
      const first = await q('id, product_id, product_image, total_amount, product_commission, status, created_at, shipping_address, products(product_name)');
      if (!first.error && first.data) {
        rows = first.data as any[];
      } else {
        // products relationship may not resolve — retry without the join.
        const retry = await q('id, product_id, product_image, total_amount, product_commission, status, created_at, shipping_address');
        if (retry.data) rows = retry.data as any[];
      }
      const mapped: OrderRow[] = rows.map((r) => ({
        id: r.id,
        product_id: r.product_id ?? null,
        product_image: r.product_image ?? null,
        total_amount: Number(r.total_amount) || 0,
        product_commission: Number(r.product_commission) || 0,
        status: r.status || '',
        created_at: r.created_at,
        product_name: r.products?.product_name ?? r.product_name ?? null,
        shipping_address: r.shipping_address ?? null,
      }));
      setOrders(mapped);
      AsyncStorage.setItem(ck, JSON.stringify(mapped)).catch(() => {});
    } catch {
      setOrders((p) => p);
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  // Available to withdraw = SUM(product_commission) where status = delivered.
  const available = orders
    .filter((o) => (o.status || '').toLowerCase() === 'delivered')
    .reduce((s, o) => s + (Number(o.product_commission) || 0), 0);
  const waiting = orders
    .filter((o) => (o.status || '').toLowerCase() !== 'delivered' && (o.status || '').toLowerCase() !== 'cancelled')
    .reduce((s, o) => s + (Number(o.product_commission) || 0), 0);

  const fmt = (n: number) => `Br ${Math.round(n).toLocaleString()}`;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.background }]} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Available to withdraw */}
        <View style={[styles.withdrawCard, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
          <Text style={[styles.wcLabel, { color: theme.onSurfaceVariant }]}>Available to withdraw</Text>
          <View style={styles.wcTopRow}>
            <Text style={[styles.wcAmount, { color: theme.onSurface }]}>{fmt(available)}</Text>
            {waiting > 0 && <Text style={[styles.wcWaiting, { color: theme.secondary }]}>{fmt(waiting)} waiting</Text>}
          </View>
          <Text style={[styles.wcNote, { color: theme.onSurfaceVariant }]}>Paid when your friend's order is delivered.</Text>
          <TouchableOpacity
            style={[styles.withdrawBtn, { backgroundColor: theme.primary }]}
            onPress={() => alert('Withdrawal requests are handled by Dantel support. Contact +251 903 2072 44.')}
          >
            <Text style={[styles.withdrawBtnText, { color: theme.onPrimary }]}>Withdraw</Text>
          </TouchableOpacity>
        </View>

        {/* From your shares */}
        <Text style={[styles.sectionTitle, { color: theme.onSurface }]}>From your shares</Text>
        <View style={[styles.listCard, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
          {loading ? (
            <View style={{ padding: 24, alignItems: 'center' }}><ActivityIndicator color={theme.primary} /></View>
          ) : orders.length === 0 ? (
            <View style={{ padding: 24, alignItems: 'center' }}>
              <MaterialCommunityIcons name="share-variant" size={30} color={theme.onSurfaceVariant} />
              <Text style={[styles.emptyText, { color: theme.onSurfaceVariant }]}>No shared orders yet.</Text>
            </View>
          ) : (
            orders.map((o, i) => {
              const st = (o.status || '').toLowerCase();
              const delivered = st === 'delivered';
              const sub = o.shipping_address?.subcity || o.shipping_address?.city || '';
              return (
                <View key={o.id} style={[styles.row, i < orders.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.outlineVariant }]}>
                  {o.product_image ? (
                    <Image source={{ uri: o.product_image }} style={[styles.thumb, { backgroundColor: theme.surfaceContainerLow }]} />
                  ) : (
                    <View style={[styles.thumb, { backgroundColor: theme.surfaceContainerLow, alignItems: 'center', justifyContent: 'center' }]}>
                      <Ionicons name="cube-outline" size={20} color={theme.onSurfaceVariant} />
                    </View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowName, { color: theme.onSurface }]} numberOfLines={1}>{o.product_name || 'Product'}</Text>
                    <Text style={[styles.rowMeta, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
                      {[sub, st === 'delivered' ? 'Delivered · Earned' : st === 'cancelled' ? 'Cancelled' : 'Waiting · Out for delivery'].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                  <Text style={[styles.rowAmount, { color: delivered ? theme.secondary : theme.onSurface }]}>
                    {delivered ? '+' : '+'}{fmt(Number(o.product_commission) || 0).replace('Br ', '')}
                  </Text>
                </View>
              );
            })
          )}
        </View>

        <TouchableOpacity style={[styles.shareMore, { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLowest }]} onPress={() => router.push('/reseller-market')}>
          <Text style={[styles.shareMoreText, { color: theme.onSurface }]}>Share more products</Text>
        </TouchableOpacity>
      </ScrollView>
      <View style={{ height: insets.bottom }} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 16, gap: 14 },
  withdrawCard: { borderRadius: 12, borderWidth: 1, padding: 16, gap: 4 },
  wcLabel: { fontSize: 12, fontFamily: 'DMSans_400Regular' },
  wcTopRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 },
  wcAmount: { fontSize: 30, fontWeight: '800', letterSpacing: -0.5, fontFamily: 'DMSans_700Bold' },
  wcWaiting: { fontSize: 12, fontWeight: '600', fontFamily: 'DMSans_600SemiBold' },
  wcNote: { fontSize: 12, marginTop: 2, fontFamily: 'DMSans_400Regular' },
  withdrawBtn: { height: 48, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  withdrawBtnText: { fontSize: 14, fontWeight: '700', fontFamily: 'DMSans_700Bold' },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginTop: 4, fontFamily: 'DMSans_700Bold' },
  listCard: { borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  thumb: { width: 44, height: 44, borderRadius: 8 },
  rowName: { fontSize: 13.5, fontWeight: '600', fontFamily: 'DMSans_600SemiBold' },
  rowMeta: { fontSize: 11, marginTop: 2, fontFamily: 'DMSans_400Regular' },
  rowAmount: { fontSize: 14, fontWeight: '800', fontFamily: 'DMSans_700Bold' },
  shareMore: { height: 48, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  shareMoreText: { fontSize: 14, fontWeight: '700', fontFamily: 'DMSans_700Bold' },
  emptyText: { fontSize: 13, marginTop: 8, fontFamily: 'DMSans_400Regular' },
});
