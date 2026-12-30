import { useAuth } from '@/context/AuthContext';
import { useDantel } from '@/theme/useDantel';
import {
  fetchMyPitches,
  fetchOrderByPitchId,
  fetchSupplierStats,
  markOrderDispatched,
  sendPushNotification,
  type OrderRecord,
  type PitchRecord,
} from '@/lib/findThisForMe';
import { supabase } from '@/lib/supabaseClient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SkeletonCardList } from '@/components/find-this-for-me/SkeletonLoader';

const ACCEPTANCE_WINDOW_MS = 20 * 60 * 1000;

const PITCH_STATUS_META: Record<string, { label: string; color: string; icon: string }> = {
  submitted: { label: 'Submitted', color: '#EA580C', icon: 'clock-outline' },
  accepted: { label: 'Accepted', color: '#16A34A', icon: 'check-circle-outline' },
  declined: { label: 'Declined', color: '#DC2626', icon: 'close-circle-outline' },
  sold_out: { label: 'Sold Out', color: '#717880', icon: 'tag-remove-outline' },
};

interface PitchWithOrder extends PitchRecord {
  order?: OrderRecord | null;
  stats?: { rating: number; completed_orders: number; cancellation_rate: number };
}

function getRemainingMs(orderCreatedAt: string): number {
  const created = new Date(orderCreatedAt).getTime();
  return Math.max(0, created + ACCEPTANCE_WINDOW_MS - Date.now());
}

function formatCountdown(ms: number): string {
  if (ms <= 0) return '00:00';
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export default function MyPitchesDashboard() {
  const theme = (useDantel() as any).c as any;
  const { user } = useAuth();
  const router = useRouter();

  const [pitches, setPitches] = useState<PitchWithOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dispatching, setDispatching] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const load = useCallback(async (showSpinner = false) => {
    if (!user?.uid) return;
    try {
      if (showSpinner) setLoading(true);
      const data = await fetchMyPitches(user.uid);

      const enriched = await Promise.all(
        data.map(async (pitch) => {
          const result: PitchWithOrder = { ...pitch };
          try {
            result.order = await fetchOrderByPitchId(pitch.id);
          } catch {}
          try {
            result.stats = await fetchSupplierStats(user.uid);
          } catch {}
          return result;
        })
      );
      setPitches(enriched);
    } catch (err: any) {
      console.error('Fetch my pitches failed:', err?.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.uid]);

  useEffect(() => {
    load(true);
  }, [load]);

  const autoDeclinePitch = useCallback(async (pitch: PitchWithOrder) => {
    if (!pitch.order) return;
    try {
      await supabase
        .from('pitches')
        .update({ status: 'declined', is_available: false })
        .eq('id', pitch.id);
      await supabase
        .from('orders')
        .update({ status: 'cancelled', escrow_status: 'cancelled' })
        .eq('id', pitch.order.id);
      await supabase
        .from('product_requests')
        .update({ status: 'active', accepted_pitch_id: null })
        .eq('id', pitch.request_id);

      sendPushNotification(
        pitch.order.purchaser_id,
        'Order Auto-Declined',
        'The supplier did not confirm delivery within 20 minutes. Your request is active again — you can accept another offer.',
        { request_id: pitch.request_id },
      ).catch(() => {});
      sendPushNotification(
        pitch.supplier_id,
        'Offer Auto-Declined',
        'You did not confirm delivery within 20 minutes. The order has been cancelled.',
        { pitch_id: pitch.id },
      ).catch(() => {});

      load(false);
    } catch (err: any) {
      console.error('Auto-decline failed:', err?.message);
    }
  }, [load]);

  useEffect(() => {
    pitches.forEach((pitch) => {
      if (!pitch.order) return;
      const ds = pitch.order.dual_payment_status;
      if (ds !== 'buyer_paid_only' && ds !== 'pending_payments') return;
      const remaining = getRemainingMs(pitch.order.created_at);
      if (remaining <= 0) {
        autoDeclinePitch(pitch);
      }
    });
  }, [now, pitches, autoDeclinePitch]);

  const handleDispatch = async (pitch: PitchWithOrder) => {
    if (!pitch.order || !user?.uid) return;
    Alert.alert(
      'Ready for Pickup',
      'Mark this item as ready. The buyer will be notified that dispatch is in progress.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setDispatching(pitch.id);
            try {
              await markOrderDispatched(pitch.order!.id);
              await sendPushNotification(
                pitch.order!.purchaser_id,
                'Delivery Dispatched!',
                'Your item is on the way. Track your order for real-time updates.',
                { order_id: pitch.order!.id },
              );
              load(false);
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Failed to dispatch.');
            } finally {
              setDispatching(null);
            }
          },
        },
      ],
    );
  };

  const renderItem = ({ item }: { item: PitchWithOrder }) => {
    const meta = item.order
      ? PITCH_STATUS_META.accepted
      : (PITCH_STATUS_META[item.status] || PITCH_STATUS_META.submitted);
    const surface = theme?.surface || '#ffffff';
    const onSurface = theme?.onSurface || '#1a1c1e';
    const outline = theme?.outline || '#717880';
    const primary = theme?.primary || '#155EEF';
    const surfaceContainerHigh = theme?.surfaceContainerHigh || '#e8e8ea';
    const orderStatus = item.order?.escrow_status;
    const isDispatched = orderStatus === 'dispatched';
    const isDelivered = orderStatus === 'delivered';
    const isHeld = orderStatus === 'held_in_escrow';
    const stats = item.stats;
    const deliveryFee = Number(item.delivery_fee_etb) || 0;

    const isWaitingBuyer = !!item.order &&
      (item.order.dual_payment_status === 'buyer_paid_only' || item.order.dual_payment_status === 'pending_payments' ||
       (!item.order.seller_delivery_paid && item.order.buyer_delivery_paid));

    const remainingMs = (item.order && isWaitingBuyer) ? getRemainingMs(item.order.created_at) : 0;
    const isExpired = remainingMs <= 0;

    return (
      <TouchableOpacity
        activeOpacity={0.7}
        style={[styles.card, { backgroundColor: surface }]}
        onPress={() => router.push({ pathname: '/find-this-for-me/request/[id]', params: { id: item.request_id } })}
      >
        <View style={styles.cardHeader}>
          <View style={styles.cardImageWrap}>
            {item.photos?.[0] ? (
              <Image source={{ uri: item.photos[0] }} style={styles.cardImage} />
            ) : (
              <MaterialCommunityIcons name="image-outline" size={24} color={outline} />
            )}
          </View>
          <View style={styles.cardHeaderInfo}>
            <View style={[styles.statusPill, { backgroundColor: meta.color + '1A' }]}>
              <MaterialCommunityIcons name={(meta.icon || 'circle-outline') as any} size={13} color={meta.color} />
              <Text style={[styles.statusText, { color: meta.color }]}>{meta.label}</Text>
            </View>
            <Text style={[styles.cardPrice, { color: onSurface }]}>
              {Number(item.offered_price_etb).toLocaleString()} ETB
              {deliveryFee > 0 ? <Text style={[styles.cardMeta, { color: outline }]}> + {deliveryFee.toLocaleString()} delivery</Text> : null}
            </Text>
            <Text style={[styles.cardMeta, { color: outline }]}>{item.stock_location}</Text>

            {stats && (
              <View style={styles.statsRow}>
                <Text style={styles.starIcon}>⭐</Text>
                <Text style={[styles.statText, { color: onSurface }]}>{stats.rating || 0}</Text>
                <Text style={[styles.statText, { color: outline }]}>• {stats.completed_orders || 0} orders</Text>
                <Text style={[styles.statText, { color: outline }]}>• {stats.cancellation_rate || 0}% cancel</Text>
              </View>
            )}
          </View>
        </View>

        {item.order && (
          <View style={[styles.orderInfoBar, {
            backgroundColor: isWaitingBuyer && !isExpired ? '#FFF7ED' : isDelivered ? '#F0FDF4' : surfaceContainerHigh,
            borderColor: isWaitingBuyer && !isExpired ? '#FED7AA' : 'transparent',
            borderWidth: isWaitingBuyer && !isExpired ? 1 : 0,
          }]}>
            <MaterialCommunityIcons
              name={isDelivered ? 'check-circle-outline' : isDispatched ? 'truck-delivery-outline' : 'timer-outline'}
              size={16}
              color={isDelivered ? '#16A34A' : isDispatched ? primary : '#EA580C'}
            />
            <Text style={[styles.orderInfoText, { color: isWaitingBuyer && !isExpired ? '#9A3412' : onSurface }]}>
              {isDelivered ? 'Delivered - Funds Released' : isDispatched ? 'Out for Delivery' :
                item.order.dual_payment_status === 'both_paid_ready' ? 'Both Paid - Ready for Dispatch' :
                item.order.dual_payment_status === 'seller_paid_only' ? 'You Paid - Waiting for Buyer' :
                isWaitingBuyer && !isExpired ? `Buyer is waiting for you  ${formatCountdown(remainingMs)}` :
                isExpired ? 'Timed out - Auto-declined' :
                'Order Placed'}
            </Text>
            {isWaitingBuyer && !isExpired && (
              <MaterialCommunityIcons name="timer-outline" size={16} color="#EA580C" />
            )}
          </View>
        )}

        <View style={styles.footerRow}>
          {item.status === 'accepted' && item.order && isHeld && item.order.dual_payment_status === 'both_paid_ready' && (
            <TouchableOpacity
              style={[styles.footerBtn, { backgroundColor: '#EA580C' }]}
              onPress={() => handleDispatch(item)}
              disabled={dispatching === item.id}
            >
              {dispatching === item.id ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <Text style={styles.footerBtnText}>Ready for Pickup</Text>
              )}
            </TouchableOpacity>
          )}

          {isWaitingBuyer && !isExpired && (
            <TouchableOpacity
              style={[styles.footerBtn, { backgroundColor: primary }]}
              onPress={() => router.push({ pathname: '/find-this-for-me/seller-pay/[id]', params: { id: item.id } })}
            >
              <Text style={styles.footerBtnText}>Confirm & Pay Delivery</Text>
            </TouchableOpacity>
          )}

          {item.status === 'accepted' && item.order && isDispatched && (
            <TouchableOpacity
              style={[styles.footerBtn, { backgroundColor: primary }]}
              onPress={() => router.push({ pathname: '/find-this-for-me/order/[id]', params: { id: item.request_id } })}
            >
              <Text style={styles.footerBtnText}>Track Order</Text>
            </TouchableOpacity>
          )}

          {item.status === 'accepted' && item.order && isDelivered && (
            <TouchableOpacity
              style={[styles.footerBtn, { backgroundColor: '#16A34A' }]}
              onPress={() => router.push({ pathname: '/find-this-for-me/order/[id]', params: { id: item.request_id } })}
            >
              <Text style={styles.footerBtnText}>View Summary</Text>
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const primary = theme?.primary || '#155EEF';
  const surface = theme?.surface || '#f9f9fc';

  if (loading) {
    return (
      <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>
        <SkeletonCardList count={4} surface={surface} skeletonColor={theme?.surfaceContainerHigh || '#e8e8ea'} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1 }} edges={['bottom']}>
      <FlatList
        data={pitches}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(false); }} tintColor={primary} />
        }
        ListEmptyComponent={
          <View style={[styles.empty, { backgroundColor: surface }]}>
            <MaterialCommunityIcons name="send-outline" size={40} color={theme?.outline || '#717880'} />
            <Text style={[styles.emptyTitle, { color: theme?.onSurface || '#1a1c1e' }]}>No offers yet</Text>
            <Text style={[styles.emptySub, { color: theme?.outline || '#717880' }]}>
              Offer on requests from the Feed tab to start earning.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: 16, paddingBottom: 32 },
  card: {
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center' },
  cardImageWrap: {
    width: 56,
    height: 56,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cardImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  cardHeaderInfo: { flex: 1, marginLeft: 12 },
  statusPill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  statusText: { fontSize: 12, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  cardPrice: { fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold', marginTop: 6 },
  cardMeta: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 2 },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  starIcon: { fontSize: 12 },
  statText: { fontSize: 11, fontFamily: 'Inter_500Medium' },
  orderInfoBar: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 8, marginTop: 10 },
  orderInfoText: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', flex: 1 },
  footerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  footerBtn: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, flexShrink: 1 },
  footerBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  empty: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', marginTop: 12 },
  emptySub: { fontSize: 13, textAlign: 'center', marginTop: 6, fontFamily: 'Inter_400Regular', lineHeight: 20 },
});
