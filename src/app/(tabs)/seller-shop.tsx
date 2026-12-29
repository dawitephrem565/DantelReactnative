import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Image, Modal, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Card, Badge } from '@/components/ui/ds';
import { RoleSegmented } from '@/components/ui/RoleSegmented';
import { useAuth } from '@/context/AuthContext';
import { useDantel } from '@/theme/useDantel';
import { typography, radius, spacing } from '@/theme/dantel';
import { commerceApi } from '@/lib/commerceApi';
import { supabase } from '@/lib/supabaseClient';
import { setLens } from '@/lib/lens';

type Row = { id: string; store_id: string; product_name: string; product_price: number; stock_quantity: number | null; product_image: string | null; approval_status?: string; created_at?: string };

const cacheKey = (uid: string) => `@dantel_seller_products_${uid}`;

// "moment ago" relative time (no external dep).
function timeAgo(iso?: string | null): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.floor((Date.now() - t) / 1000);
  if (s < 45) return 'just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} minute${m === 1 ? '' : 's'} ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hour${h === 1 ? '' : 's'} ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d} day${d === 1 ? '' : 's'} ago`;
  const w = Math.floor(d / 7);
  if (w < 5) return `${w} week${w === 1 ? '' : 's'} ago`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo} month${mo === 1 ? '' : 's'} ago`;
  const y = Math.floor(d / 365);
  return `${y} year${y === 1 ? '' : 's'} ago`;
}

export default function SellerShop() {
  const { c, font } = useDantel();
  const { user } = useAuth();
  const uid = (user as any)?.uid || (user as any)?.id;
  const [rows, setRows] = useState<Row[]>([]);
  const [storeCount, setStoreCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Edit modal state
  const [editing, setEditing] = useState<Row | null>(null);
  const [eName, setEName] = useState('');
  const [ePrice, setEPrice] = useState('');
  const [eStock, setEStock] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => { setLens('sell'); }, []);

  const load = useCallback(async (opts: { force?: boolean } = {}) => {
    if (!uid) { setLoading(false); return; }
    // Show cache first for instant paint.
    if (!opts.force) {
      try {
        const cached = await AsyncStorage.getItem(cacheKey(uid));
        if (cached) { setRows(JSON.parse(cached)); setLoading(false); }
      } catch { /* ignore */ }
    }
    const { data: stores } = await supabase
      .from('stores').select('id').or(`owner_id.eq.${uid},user_id.eq.${uid}`);
    const ids = (stores || []).map((s: any) => s.id);
    setStoreCount(ids.length);
    try {
      const lists = await Promise.all(ids.map((sid: string) =>
        commerceApi.post<{ products: any[] }>('store/products', { store_id: sid }).then((r) => (r.products || []).map((p) => ({ ...p, store_id: sid })))));
      const merged = lists.flat() as Row[];
      setRows(merged);
      AsyncStorage.setItem(cacheKey(uid), JSON.stringify(merged)).catch(() => {});
    } catch { setRows((prev) => prev); } finally { setLoading(false); setRefreshing(false); }
  }, [uid]);

  useEffect(() => { load(); }, [load]);

  const openEdit = (r: Row) => {
    setEditing(r);
    setEName(r.product_name || '');
    setEPrice(String(r.product_price ?? ''));
    setEStock(r.stock_quantity == null ? '' : String(r.stock_quantity));
  };

  const saveEdit = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      const patch: any = {
        product_name: eName.trim(),
        product_price: Number(ePrice) || 0,
      };
      if (eStock.trim() !== '') patch.stock_quantity = Number(eStock);
      const { error } = await supabase.from('products').update(patch).eq('id', editing.id).eq('store_id', editing.store_id);
      if (error) throw error;
      setRows((prev) => prev.map((x) => (x.id === editing.id ? { ...x, ...patch } : x)));
      AsyncStorage.setItem(cacheKey(uid!), JSON.stringify(rows.map((x) => (x.id === editing.id ? { ...x, ...patch } : x)))).catch(() => {});
      setEditing(null);
    } catch (e: any) {
      Alert.alert('Update failed', e?.message || 'Please try again.');
    } finally { setSaving(false); }
  };

  const removeProduct = (r: Row) => {
    Alert.alert('Delete product?', `"${r.product_name}" will be removed. This cannot be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive', onPress: async () => {
          try {
            const { error } = await supabase.from('products').delete().eq('id', r.id).eq('store_id', r.store_id);
            if (error) throw error;
            const next = rows.filter((x) => x.id !== r.id);
            setRows(next);
            AsyncStorage.setItem(cacheKey(uid!), JSON.stringify(next)).catch(() => {});
          } catch (e: any) {
            Alert.alert('Delete failed', e?.message || 'Please try again.');
          }
        },
      },
    ]);
  };

  const activeCount = rows.filter((r) => r.approval_status === 'approved').length;
  const earn = (p: number) => Math.max(100, Math.round(p * 0.1));

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: c.background }]} edges={['top']}>
      <View style={styles.head}>
        <RoleSegmented />
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: c.onSurface, fontFamily: font.headline }]}>Products ({rows.length})</Text>
          <TouchableOpacity onPress={() => router.push('/seller-add-product' as never)} style={[styles.addBtn, { backgroundColor: c.action }]}>
            <Text style={{ color: c.onAction, fontFamily: font.label, fontSize: typography.labelMd.fontSize, fontWeight: '700' }}>Add product</Text>
          </TouchableOpacity>
        </View>
        <Text style={[styles.summary, { color: c.onSurfaceVariant, fontFamily: font.body }]}>{rows.length} listed · {activeCount} active</Text>
      </View>

      {loading ? (
        <View style={styles.center}><ActivityIndicator color={c.primary} /></View>
      ) : rows.length === 0 ? (
        <Card style={styles.empty}>
          <MaterialCommunityIcons name="package-variant" size={30} color={c.onSurfaceVariant} />
          <Text style={[styles.emptyTitle, { color: c.onSurface, fontFamily: font.title }]}>No products yet</Text>
          <Text style={[styles.emptySub, { color: c.onSurfaceVariant, fontFamily: font.body }]}>Add your first product so resellers can sell it for you.</Text>
        </Card>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(i) => i.id}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load({ force: true }); }} tintColor={c.primary} />}
          renderItem={({ item }) => {
            const out = item.stock_quantity === 0;
            const ago = timeAgo(item.created_at);
            return (
              <Card style={styles.row}>
                <View style={styles.cardTop}>
                  {item.product_image ? (
                    <Image source={{ uri: item.product_image }} style={[styles.thumb, { borderWidth: 1, borderColor: c.outlineVariant }]} resizeMode="cover" />
                  ) : (
                    <View style={[styles.thumb, styles.thumbFallback, { borderWidth: 1, borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow }]}>
                      <MaterialCommunityIcons name="package-variant" size={22} color={c.onSurfaceVariant} />
                    </View>
                  )}
                  <View style={styles.cardInfo}>
                    <Text numberOfLines={2} style={[styles.name, { color: c.onSurface, fontFamily: font.title }]}>{item.product_name}</Text>
                    <View style={styles.line}>
                      <Text style={[styles.price, { color: c.onSurface, fontFamily: font.body }]}>Br {Number(item.product_price || 0).toLocaleString()}</Text>
                      <Badge label={`Reseller +Br ${earn(Number(item.product_price || 0)).toLocaleString()}`} tone="earn" />
                    </View>
                  </View>
                </View>
                <View style={styles.meta}>
                  <View style={styles.metaLeft}>
                    <Text style={{ color: c.onSurfaceVariant, fontFamily: font.body, fontSize: typography.bodySm.fontSize }}>
                      {out ? 'Out of stock' : `${item.stock_quantity ?? '—'} left`}
                    </Text>
                    {ago ? (
                      <View style={styles.posted}>
                        <MaterialCommunityIcons name="clock-outline" size={13} color={c.onSurfaceVariant} />
                        <Text style={{ color: c.onSurfaceVariant, fontFamily: font.body, fontSize: typography.bodySm.fontSize }}>Posted {ago}</Text>
                      </View>
                    ) : null}
                  </View>
                  <View style={styles.actions}>
                    <TouchableOpacity onPress={() => openEdit(item)} style={[styles.edit, { borderColor: c.outlineVariant }]}>
                      <Text style={{ color: c.onSurface, fontFamily: font.label, fontSize: typography.labelMd.fontSize, fontWeight: '600' }}>Edit</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => removeProduct(item)} style={[styles.del, { borderColor: c.error }]} accessibilityLabel="Delete product">
                      <MaterialCommunityIcons name="trash-can-outline" size={16} color={c.error} />
                    </TouchableOpacity>
                  </View>
                </View>
              </Card>
            );
          }}
        />
      )}

      {/* Edit modal */}
      <Modal visible={!!editing} transparent animationType="slide" onRequestClose={() => setEditing(null)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalSheet, { backgroundColor: c.surfaceContainerLowest }]}>
            <View style={styles.modalHead}>
              <Text style={[styles.modalTitle, { color: c.onSurface, fontFamily: font.headline }]}>Edit product</Text>
              <TouchableOpacity onPress={() => setEditing(null)} hitSlop={10}>
                <MaterialCommunityIcons name="close" size={22} color={c.onSurfaceVariant} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.fieldLabel, { color: c.onSurface, fontFamily: font.title }]}>Name</Text>
            <TextInput value={eName} onChangeText={setEName} style={[styles.field, { color: c.onSurface, borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow, fontFamily: font.body }]} />
            <Text style={[styles.fieldLabel, { color: c.onSurface, fontFamily: font.title }]}>Price (Br)</Text>
            <TextInput value={ePrice} onChangeText={setEPrice} keyboardType="numeric" style={[styles.field, { color: c.onSurface, borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow, fontFamily: font.body }]} />
            <Text style={[styles.fieldLabel, { color: c.onSurface, fontFamily: font.title }]}>Stock quantity</Text>
            <TextInput value={eStock} onChangeText={setEStock} keyboardType="numeric" style={[styles.field, { color: c.onSurface, borderColor: c.outlineVariant, backgroundColor: c.surfaceContainerLow, fontFamily: font.body }]} />
            <TouchableOpacity onPress={saveEdit} disabled={saving} style={[styles.saveBtn, { backgroundColor: c.action, opacity: saving ? 0.6 : 1 }]}>
              {saving ? <ActivityIndicator color={c.onAction} /> : <Text style={{ color: c.onAction, fontFamily: font.label, fontWeight: '700', fontSize: 15 }}>Save changes</Text>}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  head: { paddingHorizontal: spacing.pageMargin, paddingTop: 8, gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: typography.headlineLg.fontSize, fontWeight: '700' },
  addBtn: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.DEFAULT },
  summary: { fontSize: typography.bodyMd.fontSize },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { margin: spacing.pageMargin, alignItems: 'center', gap: 6 },
  emptyTitle: { fontSize: typography.titleMd.fontSize },
  emptySub: { fontSize: typography.bodyMd.fontSize, textAlign: 'center' },
  list: { padding: spacing.pageMargin, paddingBottom: 120, gap: 10 },
  row: { gap: 8 },
  cardTop: { flexDirection: 'row', gap: 12 },
  thumb: { width: 64, height: 64, borderRadius: radius.DEFAULT },
  thumbFallback: { alignItems: 'center', justifyContent: 'center' },
  cardInfo: { flex: 1, gap: 6, justifyContent: 'center' },
  name: { fontSize: typography.titleMd.fontSize },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  price: { fontSize: typography.bodyLg.fontSize },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  metaLeft: { gap: 4 },
  posted: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  edit: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.DEFAULT, borderWidth: 1 },
  del: { paddingHorizontal: 9, paddingVertical: 6, borderRadius: radius.DEFAULT, borderWidth: 1 },
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  modalSheet: { borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 20, gap: 8 },
  modalHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  modalTitle: { fontSize: 18, fontWeight: '800' },
  fieldLabel: { fontSize: 12, fontWeight: '600', marginTop: 6 },
  field: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14 },
  saveBtn: { height: 50, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
});
