import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/use-theme';
import { CommerceApiError, commerceApi } from '@/lib/commerceApi';

type PriceRequest = {
  id: string;
  ref_code: string;
  product_id: string | null;
  product_name: string;
  image_url: string | null;
  buyer_name: string | null;
  buyer_phone: string;
  note: string | null;
  old_price: number | null;
  quoted_price: number | null;
  quoted_note: string | null;
  status: 'open' | 'answered' | 'ordered' | 'closed';
  order_id: string | null;
  created_at: string;
  answered_at: string | null;
};

type ListPayload = {
  requests: PriceRequest[];
  total: number;
  counts: { open: number; answered: number; ordered: number; all: number };
  has_more: boolean;
};

const FILTERS = [
  { id: 'open', label: 'Waiting' },
  { id: 'answered', label: 'Answered' },
  { id: 'ordered', label: 'Ordered' },
  { id: null, label: 'All' },
] as const;

const etb = (n: number | null | undefined) =>
  n == null ? '—' : `Br ${Number(n).toLocaleString('en-ET', { maximumFractionDigits: 0 })}`;

export default function PriceRequestsScreen() {
  const router = useRouter();
  const theme = useTheme() as any;
  const [status, setStatus] = useState<'open' | 'answered' | 'ordered' | null>('open');
  const [items, setItems] = useState<PriceRequest[]>([]);
  const [counts, setCounts] = useState<ListPayload['counts'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<PriceRequest | null>(null);

  const load = useCallback(
    async (mode: 'load' | 'refresh' = 'load') => {
      if (mode === 'load') setLoading(true);
      setError(null);
      try {
        const data = await commerceApi.post<ListPayload>('price/list', {
          status,
          limit: 60,
          offset: 0,
        });
        setItems(data?.requests || []);
        setCounts(data?.counts || null);
      } catch (e) {
        setError(e instanceof CommerceApiError ? e.code : 'network');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [status],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const call = (phone: string) => {
    void Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`);
  };

  const order = (item: PriceRequest) => {
    if (!item.product_id) return;
    router.push({
      pathname: '/goal-challenge/order-for-buyer',
      params: {
        productId: item.product_id,
        priceRequestId: item.id,
        buyerName: item.buyer_name || '',
        buyerPhone: item.buyer_phone.replace(/^\+251/, '0'),
        quotedPrice: item.quoted_price != null ? String(item.quoted_price) : '',
      },
    } as never);
  };

  const onReplied = (updated: PriceRequest) => {
    setReplyTo(null);
    setItems((prev) => prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)));
    void load('refresh');
  };

  const renderItem = ({ item }: { item: PriceRequest }) => {
    const answered = item.status === 'answered' || item.status === 'ordered';
    return (
      <View style={[styles.card, { borderColor: theme.outlineVariant, backgroundColor: theme.surface }]}>
        <View style={styles.cardTop}>
          {item.image_url ? (
            <Image source={{ uri: item.image_url }} style={styles.thumb} contentFit="cover" />
          ) : (
            <View style={[styles.thumb, styles.thumbEmpty, { backgroundColor: theme.surfaceContainerHigh }]}>
              <Ionicons name="image-outline" size={22} color={theme.outline} />
            </View>
          )}
          <View style={styles.cardBody}>
            <Text style={[styles.productName, { color: theme.onSurface }]} numberOfLines={2}>
              {item.product_name}
            </Text>
            <Text style={[styles.meta, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
              {item.ref_code} · {new Date(item.created_at).toLocaleDateString()}
            </Text>
            {item.old_price != null ? (
              <Text style={[styles.meta, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
                Old price {etb(item.old_price)}
              </Text>
            ) : null}
          </View>
          <View
            style={[
              styles.badge,
              {
                backgroundColor:
                  item.status === 'open' ? '#FEF3C7' : item.status === 'ordered' ? '#DCFCE7' : '#DBEAFE',
              },
            ]}
          >
            <Text
              style={[
                styles.badgeText,
                {
                  color:
                    item.status === 'open' ? '#92400E' : item.status === 'ordered' ? '#166534' : '#1E40AF',
                },
              ]}
            >
              {item.status === 'open' ? 'Waiting' : item.status === 'ordered' ? 'Ordered' : 'Answered'}
            </Text>
          </View>
        </View>

        {item.note ? (
          <Text style={[styles.note, { color: theme.onSurfaceVariant }]}>“{item.note}”</Text>
        ) : null}

        <View style={[styles.buyerRow, { borderTopColor: theme.outlineVariant }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.buyerName, { color: theme.onSurface }]} numberOfLines={1}>
              {item.buyer_name || 'Buyer'}
            </Text>
            <Text style={[styles.buyerPhone, { color: theme.primary }]} numberOfLines={1}>
              {item.buyer_phone}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => call(item.buyer_phone)}
            style={[styles.callBtn, { borderColor: theme.outlineVariant }]}
            accessibilityRole="button"
            accessibilityLabel={`Call ${item.buyer_phone}`}
          >
            <Ionicons name="call-outline" size={16} color={theme.primary} />
            <Text style={[styles.callText, { color: theme.primary }]}>Call</Text>
          </TouchableOpacity>
        </View>

        {answered ? (
          <View style={[styles.quoteBox, { backgroundColor: theme.surfaceContainerLow }]}>
            <Text style={[styles.quoteLabel, { color: theme.onSurfaceVariant }]}>Your price</Text>
            <Text style={[styles.quoteValue, { color: theme.onSurface }]}>{etb(item.quoted_price)}</Text>
            {item.quoted_note ? (
              <Text style={[styles.quoteNote, { color: theme.onSurfaceVariant }]} numberOfLines={2}>
                {item.quoted_note}
              </Text>
            ) : null}
            {item.status !== 'ordered' && item.product_id ? (
              <TouchableOpacity
                onPress={() => order(item)}
                style={[styles.orderBtn, { backgroundColor: theme.primary }]}
                accessibilityRole="button"
              >
                <Text style={[styles.orderText, { color: theme.onPrimary }]}>Order for this buyer</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <TouchableOpacity
            onPress={() => setReplyTo(item)}
            style={[styles.replyBtn, { backgroundColor: theme.primary }]}
            accessibilityRole="button"
          >
            <Text style={[styles.replyText, { color: theme.onPrimary }]}>Set price</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/' as never))}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="chevron-back" size={24} color={theme.onSurface} />
        </TouchableOpacity>
        <Text style={[styles.title, { color: theme.onSurface }]}>Price requests</Text>
        <TouchableOpacity onPress={() => void load('refresh')} hitSlop={10} accessibilityLabel="Refresh">
          <Ionicons name="refresh" size={20} color={theme.onSurfaceVariant} />
        </TouchableOpacity>
      </View>

      <View style={styles.filters}>
        {FILTERS.map((f) => {
          const active = status === f.id;
          const count = counts ? (f.id ? counts[f.id] : counts.all) : undefined;
          return (
            <TouchableOpacity
              key={f.label}
              onPress={() => setStatus(f.id)}
              style={[
                styles.chip,
                {
                  backgroundColor: active ? theme.primary : theme.surfaceContainerLow,
                  borderColor: active ? theme.primary : theme.outlineVariant,
                },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.chipText, { color: active ? theme.onPrimary : theme.onSurfaceVariant }]}>
                {f.label}
                {count != null ? ` · ${count}` : ''}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={theme.primary} />
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Ionicons name="cloud-offline-outline" size={36} color={theme.outline} />
          <Text style={[styles.emptyTitle, { color: theme.onSurface }]}>Could not load requests</Text>
          <TouchableOpacity onPress={() => void load()} style={[styles.retry, { backgroundColor: theme.primary }]}>
            <Text style={[styles.retryText, { color: theme.onPrimary }]}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                void load('refresh');
              }}
              tintColor={theme.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="pricetags-outline" size={36} color={theme.outline} />
              <Text style={[styles.emptyTitle, { color: theme.onSurface }]}>No requests here</Text>
              <Text style={[styles.emptyBody, { color: theme.onSurfaceVariant }]}>
                When a buyer asks for a price from your QR shop, they appear here so you can call them and set the price.
              </Text>
            </View>
          }
        />
      )}

      <ReplyModal
        request={replyTo}
        onClose={() => setReplyTo(null)}
        onSaved={onReplied}
        theme={theme}
      />
    </SafeAreaView>
  );
}

function ReplyModal({
  request,
  onClose,
  onSaved,
  theme,
}: {
  request: PriceRequest | null;
  onClose: () => void;
  onSaved: (updated: PriceRequest) => void;
  theme: any;
}) {
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setPrice(request?.quoted_price ? String(request.quoted_price) : '');
    setNote('');
    setError(null);
  }, [request]);

  const save = async () => {
    if (!request) return;
    const value = Number(price);
    if (!Number.isFinite(value) || value <= 0) {
      setError('Enter a price in Birr.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await commerceApi.post<{ id: string; status: string; quoted_price: number }>('price/reply', {
        id: request.id,
        price: value,
        note: note.trim() || null,
      });
      onSaved({
        ...request,
        status: 'answered',
        quoted_price: result?.quoted_price ?? value,
        quoted_note: note.trim() || null,
      });
    } catch (e) {
      const code = e instanceof CommerceApiError ? e.code : '';
      setError(code === 'already_ordered' ? 'This request was already ordered.' : 'Could not save the price. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={!!request} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable style={[styles.modalCard, { backgroundColor: theme.surface }]} onPress={() => undefined}>
          <Text style={[styles.modalTitle, { color: theme.onSurface }]}>Set your price</Text>
          <Text style={[styles.modalSub, { color: theme.onSurfaceVariant }]} numberOfLines={2}>
            {request?.product_name} · {request?.buyer_phone}
          </Text>
          <TextInput
            value={price}
            onChangeText={(v) => {
              setPrice(v.replace(/[^\d.]/g, ''));
              setError(null);
            }}
            placeholder="Price in Birr"
            placeholderTextColor={theme.outline}
            keyboardType="decimal-pad"
            style={[styles.input, { color: theme.onSurface, borderColor: theme.outlineVariant }]}
            autoFocus
          />
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Note to the buyer (optional)"
            placeholderTextColor={theme.outline}
            maxLength={300}
            style={[styles.input, { color: theme.onSurface, borderColor: theme.outlineVariant }]}
          />
          {error ? <Text style={[styles.error, { color: theme.error }]}>{error}</Text> : null}
          <TouchableOpacity
            onPress={() => void save()}
            disabled={busy}
            style={[styles.saveBtn, { backgroundColor: theme.primary, opacity: busy ? 0.7 : 1 }]}
          >
            {busy ? (
              <ActivityIndicator color={theme.onPrimary} />
            ) : (
              <Text style={[styles.saveText, { color: theme.onPrimary }]}>Save price</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity onPress={onClose} style={styles.cancelBtn}>
            <Text style={[styles.cancelText, { color: theme.onSurfaceVariant }]}>Cancel</Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 52,
  },
  title: { fontSize: 18, fontWeight: '700' },
  filters: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  chip: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6 },
  chipText: { fontSize: 12, fontWeight: '600' },
  list: { padding: 16, gap: 12, paddingBottom: 40 },
  card: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 10 },
  cardTop: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  thumb: { width: 56, height: 56, borderRadius: 10 },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  cardBody: { flex: 1, gap: 2 },
  productName: { fontSize: 14, fontWeight: '600' },
  meta: { fontSize: 11 },
  badge: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 10, fontWeight: '700' },
  note: { fontSize: 12, fontStyle: 'italic' },
  buyerRow: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, gap: 8 },
  buyerName: { fontSize: 13, fontWeight: '600' },
  buyerPhone: { fontSize: 13 },
  callBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 },
  callText: { fontSize: 12, fontWeight: '600' },
  quoteBox: { borderRadius: 10, padding: 10, gap: 2 },
  quoteLabel: { fontSize: 10, textTransform: 'uppercase', letterSpacing: 0.5 },
  quoteValue: { fontSize: 18, fontWeight: '700' },
  quoteNote: { fontSize: 12 },
  orderBtn: { marginTop: 8, borderRadius: 8, alignItems: 'center', paddingVertical: 10 },
  orderText: { fontSize: 13, fontWeight: '600' },
  replyBtn: { borderRadius: 8, alignItems: 'center', paddingVertical: 11 },
  replyText: { fontSize: 13, fontWeight: '600' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  emptyTitle: { fontSize: 16, fontWeight: '600' },
  emptyBody: { fontSize: 13, textAlign: 'center', lineHeight: 19 },
  retry: { borderRadius: 8, paddingHorizontal: 16, paddingVertical: 8, marginTop: 4 },
  retryText: { fontSize: 13, fontWeight: '600' },
  overlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'center', padding: 24 },
  modalCard: { borderRadius: 16, padding: 18, gap: 10 },
  modalTitle: { fontSize: 17, fontWeight: '700' },
  modalSub: { fontSize: 12 },
  input: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, height: 46, fontSize: 15 },
  error: { fontSize: 12 },
  saveBtn: { borderRadius: 10, height: 46, alignItems: 'center', justifyContent: 'center' },
  saveText: { fontSize: 15, fontWeight: '600' },
  cancelBtn: { alignItems: 'center', paddingVertical: 8 },
  cancelText: { fontSize: 13 },
});
