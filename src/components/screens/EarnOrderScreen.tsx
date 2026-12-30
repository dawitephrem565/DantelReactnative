import { useAuth } from '@/context/AuthContext';
import { useDantel } from '@/theme/useDantel';
import { setPendingRedirect } from '@/lib/authGate';
import { commerceApi } from '@/lib/commerceApi';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

const CITIES = ['Addis Ababa', 'Adama', 'Bahir Dar', 'Hawassa', 'Dire Dawa', 'Mekelle', 'Jimma', 'Gondar'];
const COMMISSION_STEPS = [
  { key: 'base', label: 'Base', extra: 0 },
  { key: 'p50', label: '+Br 50', extra: 50 },
  { key: 'p100', label: '+Br 100', extra: 100 },
  { key: 'p150', label: '+Br 150', extra: 150 },
];

type P = { id?: string; product_name?: string; product_price?: number; product_image?: string };

export default function EarnOrderScreen() {
  const insets = useSafeAreaInsets();
  const theme = (useDantel() as any).c as any;
  const params = useLocalSearchParams<{ product?: string; commission?: string; base?: string }>();
  const { isSignedIn, loading: authLoading } = useAuth();

  const [product, setProduct] = useState<P | null>(null);
  useEffect(() => {
    try { if (params.product) setProduct(JSON.parse(params.product)); } catch { setProduct(null); }
  }, [params.product]);

  useEffect(() => {
    if (!authLoading && !isSignedIn) {
      setPendingRedirect('/earn/order');
      router.push('/(auth)/login');
    }
  }, [authLoading, isSignedIn]);

  const base = Number(params.base || product?.product_price || 0);
  const startCommission = Number(params.commission || 0);

  const [qty, setQty] = useState(1);
  const [stepKey, setStepKey] = useState('base');
  const extra = COMMISSION_STEPS.find((s) => s.key === stepKey)?.extra ?? 0;

  const commissionPerItem = startCommission + extra;
  const resellPricePerItem = base + commissionPerItem;
  const customerPays = resellPricePerItem * qty;
  const commissionTotal = commissionPerItem * qty;
  const fmt = (n: number) => `Br ${Math.round(n).toLocaleString()}`;

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState(CITIES[0]);
  const [address, setAddress] = useState('');

  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const placeOrder = async () => {
    if (!name.trim() || !phone.trim() || !address.trim()) {
      alert('Please fill the customer name, phone and delivery address.');
      return;
    }
    const digits = phone.replace(/\D/g, '');
    const fullPhone = digits.startsWith('251') ? `+${digits}` : `+251${digits.replace(/^0/, '')}`;
    try {
      setLoading(true);
      const idempotencyKey = `resell-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      await commerceApi.post('order/resell', {
        input: {
          product_id: product?.id,
          quantity: qty,
          resell_price: resellPricePerItem,
          shipping: {
            name: name.trim(),
            phone: fullPhone,
            address: address.trim(),
            city,
            subcity: '',
          },
          delivery_method: 'standard',
          channel: (product as any)?.campus_reseller === true ? 'campus_campaign' : 'order_for_others',
        },
        idempotency_key: idempotencyKey,
      });
      setDone(true);
    } catch (err: any) {
      const code = String(err?.code || err?.message || '');
      const message = code.includes('invalid_resell_price')
        ? 'Your commission must be at least the minimum markup.'
        : code.includes('product_unavailable')
          ? 'This product is no longer available.'
          : code.includes('sign_in_required')
            ? 'Please sign in to continue.'
            : err?.message || 'Please try again.';
      alert(`Order failed: ${message}`);
    } finally {
      setLoading(false);
    }
  };

  if (!product) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: theme.background }]}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: theme.onSurfaceVariant }}>Loading…</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: theme.background }]} edges={['top']}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: theme.surfaceContainerLowest, borderBottomColor: theme.outlineVariant }]}>
        <TouchableOpacity onPress={() => router.back()} style={[styles.backBtn, { borderColor: theme.outlineVariant }]}>
          <Ionicons name="chevron-back" size={20} color={theme.onSurface} />
        </TouchableOpacity>
        <View>
          <Text style={[styles.headerTitle, { color: theme.onSurface }]}>I have an order</Text>
          <Text style={[styles.headerSub, { color: theme.onSurfaceVariant }]}>Order for your customer &amp; follow</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* Product & commission */}
        <View style={[styles.card, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
          <Text style={[styles.cardTitle, { color: theme.onSurface }]}>Product &amp; commission</Text>
          <View style={styles.productRow}>
            {product.product_image ? (
              <Image source={{ uri: product.product_image }} style={[styles.thumb, { backgroundColor: theme.surfaceContainerLow }]} />
            ) : (
              <View style={[styles.thumb, { backgroundColor: theme.surfaceContainerLow }]} />
            )}
            <View style={{ flex: 1 }}>
              <View style={styles.prodTop}>
                <Text style={[styles.prodName, { color: theme.onSurface }]} numberOfLines={1}>{product.product_name}</Text>
                <Text style={[styles.prodPrice, { color: theme.onSurface }]}>{fmt(base * qty)}</Text>
              </View>
              <Text style={[styles.earnLine, { color: theme.secondary }]}>Earns {fmt(commissionPerItem)} / item · {fmt(commissionTotal)} total</Text>
            </View>
            <View style={[styles.stepper, { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLow }]}>
              <TouchableOpacity onPress={() => setQty((q) => Math.max(1, q - 1))} style={styles.stepBtn} disabled={qty <= 1}>
                <Ionicons name="remove" size={16} color={theme.onSurface} />
              </TouchableOpacity>
              <Text style={[styles.stepVal, { color: theme.onSurface }]}>{qty}</Text>
              <TouchableOpacity onPress={() => setQty((q) => Math.min(20, q + 1))} style={styles.stepBtn} disabled={qty >= 20}>
                <Ionicons name="add" size={16} color={theme.onSurface} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Upgrade commission */}
        <View style={[styles.card, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
          <View style={styles.upgradeHead}>
            <Text style={[styles.cardTitle, { color: theme.onSurface }]}>Upgrade your commission</Text>
            <Text style={[styles.baseRate, { color: theme.onSurfaceVariant }]}>Base rate</Text>
          </View>
          <View style={styles.chips}>
            {COMMISSION_STEPS.map((s) => {
              const active = s.key === stepKey;
              return (
                <TouchableOpacity
                  key={s.key}
                  onPress={() => setStepKey(s.key)}
                  style={[styles.chip, { borderColor: active ? theme.primary : theme.outlineVariant, backgroundColor: active ? theme.primary : theme.surfaceContainerLow }]}
                >
                  <Text style={{ color: active ? theme.onPrimary : theme.onSurface, fontSize: 12.5, fontWeight: '700' }}>{s.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={[styles.payRow, { backgroundColor: theme.surfaceContainerLow }]}>
            <Text style={{ color: theme.onSurfaceVariant, fontSize: 12.5 }}>Customer will pay (COD)</Text>
            <Text style={[styles.payValue, { color: theme.onSurface }]}>{fmt(customerPays)}</Text>
          </View>
        </View>

        {/* Who ordering for */}
        <View style={[styles.card, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
          <Text style={[styles.cardTitle, { color: theme.onSurface }]}>Who are you ordering for?</Text>

          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: theme.onSurface }]}>Customer name</Text>
              <TextInput value={name} onChangeText={setName} placeholder="e.g. Hanna Mekonnen" placeholderTextColor={theme.outline}
                style={[styles.input, { color: theme.onSurface, borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLowest }]} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.label, { color: theme.onSurface }]}>Phone (+251)</Text>
              <TextInput value={phone} onChangeText={setPhone} placeholder="911 441 820" keyboardType="phone-pad" placeholderTextColor={theme.outline}
                style={[styles.input, { color: theme.onSurface, borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLowest }]} />
            </View>
          </View>

          <Text style={[styles.label, { color: theme.onSurface }]}>Delivery city</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cityRow}>
            {CITIES.map((ct) => {
              const active = ct === city;
              return (
                <TouchableOpacity key={ct} onPress={() => setCity(ct)} style={[styles.cityChip, { borderColor: active ? theme.primary : theme.outlineVariant, backgroundColor: active ? theme.primaryContainer : theme.surfaceContainerLow }]}>
                  <Text style={{ color: active ? theme.primary : theme.onSurfaceVariant, fontSize: 12, fontWeight: active ? '700' : '500' }}>{ct}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={[styles.label, { color: theme.onSurface }]}>Delivery address &amp; note</Text>
          <TextInput value={address} onChangeText={setAddress} placeholder="Near Edna Mall, size 41" placeholderTextColor={theme.outline}
            style={[styles.input, { color: theme.onSurface, borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLowest }]} />
        </View>

        <View style={{ height: 96 }} />
      </ScrollView>

      {/* Sticky footer */}
      <View style={[styles.bottomBar, { backgroundColor: theme.surfaceContainerLowest, borderTopColor: theme.outlineVariant, paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={styles.summaryRow}>
          <Text style={{ color: theme.onSurfaceVariant, fontSize: 12 }}>Customer pays: <Text style={{ color: theme.onSurface, fontWeight: '700' }}>{fmt(customerPays)}</Text></Text>
          <Text style={{ color: theme.onSurfaceVariant, fontSize: 12 }}>Your commission: <Text style={{ color: theme.secondary, fontWeight: '700' }}>+{fmt(commissionTotal)}</Text></Text>
        </View>
        <TouchableOpacity style={[styles.placeBtn, { backgroundColor: theme.action }]} onPress={placeOrder} activeOpacity={0.9} disabled={loading}>
          {loading ? <ActivityIndicator color={theme.onAction} /> : <Text style={[styles.placeText, { color: theme.onAction }]}>Place COD order · Earn {fmt(commissionTotal)}</Text>}
        </TouchableOpacity>
      </View>

      {/* Success */}
      {done && (
        <View style={[styles.successOverlay, { backgroundColor: 'rgba(0,0,0,0.45)' }]}>
          <View style={[styles.successCard, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
            <View style={[styles.successCheck, { backgroundColor: theme.secondaryContainer }]}>
              <Ionicons name="checkmark" size={26} color={theme.secondary} />
            </View>
            <Text style={[styles.successTitle, { color: theme.onSurface }]}>Order placed</Text>
            <Text style={[styles.successSub, { color: theme.onSurfaceVariant }]}>
              Customer pays {fmt(customerPays)} on arrival · you earn {fmt(commissionTotal)}.
            </Text>
            <TouchableOpacity style={[styles.successBtn, { backgroundColor: theme.primary }]} onPress={() => router.push('/my-money')}>
              <Text style={[styles.successBtnText, { color: theme.onPrimary }]}>View my orders</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: 1 },
  backBtn: { width: 36, height: 36, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700' },
  headerSub: { fontSize: 12 },
  content: { padding: 16, gap: 14 },
  card: { borderRadius: 12, borderWidth: 1, padding: 14, gap: 12 },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  upgradeHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  baseRate: { fontSize: 12 },
  productRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 56, height: 56, borderRadius: 8 },
  prodTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  prodName: { fontSize: 13.5, fontWeight: '600', flex: 1 },
  prodPrice: { fontSize: 13.5, fontWeight: '700' },
  earnLine: { fontSize: 12, fontWeight: '600', marginTop: 4 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 8 },
  stepBtn: { width: 28, height: 30, alignItems: 'center', justifyContent: 'center' },
  stepVal: { minWidth: 26, textAlign: 'center', fontSize: 13, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8, borderWidth: 1 },
  payRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 12 },
  payValue: { fontSize: 15, fontWeight: '800' },
  twoCol: { flexDirection: 'row', gap: 10 },
  label: { fontSize: 12, fontWeight: '600', marginBottom: 6 },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 10, fontSize: 13, marginBottom: 4 },
  cityRow: { gap: 8, paddingVertical: 2 },
  cityChip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1 },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  placeBtn: { height: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  placeText: { fontSize: 13.5, fontWeight: '700' },
  successOverlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', padding: 24 },
  successCard: { width: '100%', maxWidth: 380, borderRadius: 12, borderWidth: 1, padding: 18, gap: 10, alignItems: 'flex-start' },
  successCheck: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  successTitle: { fontSize: 17, fontWeight: '700' },
  successSub: { fontSize: 13 },
  successBtn: { height: 46, borderRadius: 8, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  successBtnText: { fontSize: 13.5, fontWeight: '700' },
});
