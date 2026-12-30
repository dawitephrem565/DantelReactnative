import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { fetchOrderByRequest, fetchPitchById, fetchRequestById, formatDateTime, sendPushNotification, type OrderRecord, type PitchRecord, type RequestRecord } from '@/lib/findThisForMe';
import { supabase } from '@/lib/supabaseClient';
import DeliveryRatingModal from './DeliveryRatingModal';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const ESCROW_STEPS = ['held_in_escrow', 'dispatched', 'delivered'];

function stepIndex(status: string) {
  const idx = ESCROW_STEPS.indexOf(status);
  return idx === -1 ? 0 : idx;
}

const STATUS_LABEL: Record<string, string> = {
  held_in_escrow: 'Held in Escrow',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  released: 'Released to Supplier',
  refunded: 'Refunded to Buyer',
  cancelled: 'Order Cancelled',
};

export default function OrderStatusScreen() {
  const theme = useTheme() as any;
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const router = useRouter();

  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [request, setRequest] = useState<RequestRecord | null>(null);
  const [pitch, setPitch] = useState<PitchRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmingDelivery, setConfirmingDelivery] = useState(false);
  const [showRatingModal, setShowRatingModal] = useState(false);

  useEffect(() => {
    let channel: any = null;

    const load = async () => {
      if (!id) return;
      try {
        const [orderData, requestData] = await Promise.all([fetchOrderByRequest(id), fetchRequestById(id)]);
        setOrder(orderData);
        setRequest(requestData);
        if (orderData?.pitch_id) {
          const pitchData = await fetchPitchById(orderData.pitch_id);
          setPitch(pitchData);
        }
      } catch (err: any) {
        console.error('Load order failed:', err?.message);
      } finally {
        setLoading(false);
      }
    };
    load();

    // Realtime subscription for order changes
    if (id) {
      channel = supabase
        .channel(`order-${id}`)
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'orders', filter: `request_id=eq.${id}` },
          (payload) => {
            if (payload.new) {
              setOrder((prev) => prev ? { ...prev, ...payload.new } as OrderRecord : prev);
            }
          },
        )
        .subscribe();
    }

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, [id]);

  const primary = theme?.primary || '#155EEF';
  const surface = theme?.surface || '#ffffff';
  const onSurface = theme?.onSurface || '#1a1c1e';
  const outline = theme?.outline || '#717880';
  const outlineVariant = theme?.outlineVariant || '#c0c7d0';
  const surfaceContainerHigh = theme?.surfaceContainerHigh || '#e8e8ea';

  if (loading) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: surface }]} edges={['top', 'left', 'right']}>
        <SafeAreaView style={[styles.flex, { backgroundColor: surface }]} edges={['bottom']}>
          <View style={styles.center}>
            <ActivityIndicator size="large" color={primary} />
          </View>
        </SafeAreaView>
      </SafeAreaView>
    );
  }

  if (!order) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: surface }]} edges={['top', 'left', 'right']}>
        <SafeAreaView style={[styles.flex, { backgroundColor: surface }]} edges={['bottom']}>
          <View style={styles.center}>
            <MaterialCommunityIcons name="receipt-text-outline" size={40} color={outline} />
            <Text style={[styles.emptyTitle, { color: onSurface }]}>No order for this request</Text>
            <TouchableOpacity style={[styles.closeBtn, { backgroundColor: surfaceContainerHigh }]} onPress={() => router.replace('/find-this-for-me')}>
              <Text style={[styles.closeText, { color: onSurface }]}>Close</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </SafeAreaView>
    );
  }

  const isDelivered = order.escrow_status === 'delivered';
  const isDispatched = order.escrow_status === 'dispatched';
  const isCancelled = order.status === 'cancelled';
  const idx = stepIndex(order.escrow_status);
  const isBuyer = !!user?.uid && order.purchaser_id === user.uid;

  const handleConfirmDelivered = async () => {
    if (!order) return;
    Alert.alert(
      'Confirm Delivery',
      'By confirming, you agree the product was delivered as expected. The escrow will be released to the supplier.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setConfirmingDelivery(true);
            try {
              const { error } = await supabase
                .from('orders')
                .update({ escrow_status: 'delivered', status: 'delivered' })
                .eq('id', order.id);
              if (error) throw error;
              setOrder({ ...order, escrow_status: 'delivered' });
              setShowRatingModal(true);

              sendPushNotification(order.supplier_id, 'Order Delivered & Funds Released!', 'The buyer confirmed delivery. Your funds have been released from escrow.', { order_id: order.id }).catch(() => {});
              sendPushNotification(order.purchaser_id, 'Order Delivered!', 'Thank you for confirming. Your funds have been released to the supplier.', { order_id: order.id }).catch(() => {});
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Failed to confirm delivery.');
            } finally {
              setConfirmingDelivery(false);
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: surface }]} edges={['top', 'left', 'right']}>
      <SafeAreaView style={[styles.flex, { backgroundColor: surface }]} edges={['bottom']}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.sheetCard}>
          {/* Header */}
          <View style={styles.iconCircle}>
            <MaterialCommunityIcons
              name={isDelivered ? 'check-circle-outline' : isCancelled ? 'close-circle-outline' : 'clock-outline'}
              size={34}
              color={isDelivered ? '#16A34A' : isCancelled ? '#DC2626' : '#EA580C'}
            />
          </View>
          <Text style={[styles.title, { color: onSurface }]}>
            {isDelivered ? 'Delivery Summary' : isCancelled ? 'Order Cancelled' : 'Order in Progress'}
          </Text>
          <Text style={[styles.subtitle, { color: outline }]}>
            {isDelivered
              ? 'The product was delivered and escrow was released to the supplier.'
              : isCancelled
              ? 'The supplier did not confirm delivery within 20 minutes. This order was automatically cancelled.'
              : 'The product hasn\'t been delivered yet. Please wait for the supplier to dispatch.'}
          </Text>
          <Text style={[styles.placedAt, { color: outline }]}>
            Order placed: {formatDateTime(order.created_at)}
          </Text>

          {/* Product */}
          {request && (
            <View style={[styles.productCard, { backgroundColor: surfaceContainerHigh }]}>
              <View style={styles.productDot}>
                <MaterialCommunityIcons name="package-variant" size={18} color={primary} />
              </View>
              <Text style={[styles.productTitle, { color: onSurface }]} numberOfLines={2}>
                {request.product_name}
              </Text>
            </View>
          )}

          {/* Escrow tracker */}
          {!isCancelled && (
          <View style={styles.tracker}>
            <Text style={[styles.trackerLabel, { color: onSurface }]}>Escrow Status</Text>
            <View style={styles.stepsRow}>
              {ESCROW_STEPS.map((step, i) => {
                const done = i <= idx;
                return (
                  <View key={step} style={styles.stepWrap}>
                    <View style={[styles.stepDot, { backgroundColor: done ? primary : outlineVariant }]}>
                      {done && i < idx && <MaterialCommunityIcons name="check" size={12} color="#ffffff" />}
                      {i === idx && <MaterialCommunityIcons name="circle" size={10} color="#ffffff" />}
                    </View>
                    {i < ESCROW_STEPS.length - 1 && (
                      <View style={[styles.stepLine, { backgroundColor: i < idx ? primary : outlineVariant }]} />
                    )}
                  </View>
                );
              })}
            </View>
            <View style={styles.stepLabels}>
              {ESCROW_STEPS.map((step) => (
                <Text key={step} style={[styles.stepLabel, { color: stepIndex(step) <= idx ? primary : outline }]}>
                  {STATUS_LABEL[step].split(' ')[0]}
                </Text>
              ))}
            </View>
            <View style={[styles.statusBanner, { backgroundColor: isDelivered ? '#16A34A1A' : isCancelled ? '#DC26261A' : '#EA580C1A' }]}>
              <MaterialCommunityIcons
                name={isDelivered ? 'bank-check' : isCancelled ? 'close-circle-outline' : 'bank-transfer-out'}
                size={16}
                color={isDelivered ? '#16A34A' : isCancelled ? '#DC2626' : '#EA580C'}
              />
              <Text style={[styles.statusBannerText, { color: isDelivered ? '#16A34A' : isCancelled ? '#DC2626' : '#EA580C' }]}>
                {isCancelled ? 'Order Cancelled' : `${STATUS_LABEL[order.escrow_status] || order.escrow_status}: ${Number(order.total_amount).toLocaleString()} ETB`}
              </Text>
            </View>
          </View>
          )}

          {/* Dual payment status badges */}
          {!isCancelled && order.dual_payment_status && (
            <View style={styles.dualPaymentSection}>
              <Text style={[styles.trackerLabel, { color: onSurface }]}>Delivery Payment Status</Text>

              <View style={[styles.dualBadge, {
                backgroundColor: order.buyer_delivery_paid ? '#F0FDF4' : '#FEF2F2',
                borderColor: order.buyer_delivery_paid ? '#BBF7D0' : '#FECACA',
              }]}>
                <MaterialCommunityIcons
                  name={order.buyer_delivery_paid ? 'check-circle-outline' : 'clock-outline'}
                  size={18}
                  color={order.buyer_delivery_paid ? '#16A34A' : '#DC2626'}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.dualBadgeTitle, { color: order.buyer_delivery_paid ? '#166534' : '#991B1B' }]}>
                    Buyer: {order.buyer_delivery_paid ? 'Paid' : 'Pending'}
                  </Text>
                  {order.buyer_delivery_paid && (
                    <Text style={[styles.dualBadgeSub, { color: '#15803D' }]}>
                      {Number(order.delivery_fee_etb).toLocaleString()} ETB paid
                    </Text>
                  )}
                </View>
              </View>

              <View style={[styles.dualBadge, {
                backgroundColor: order.seller_delivery_paid ? '#F0FDF4' : '#FEF2F2',
                borderColor: order.seller_delivery_paid ? '#BBF7D0' : '#FECACA',
              }]}>
                <MaterialCommunityIcons
                  name={order.seller_delivery_paid ? 'check-circle-outline' : 'clock-outline'}
                  size={18}
                  color={order.seller_delivery_paid ? '#16A34A' : '#DC2626'}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.dualBadgeTitle, { color: order.seller_delivery_paid ? '#166534' : '#991B1B' }]}>
                    Seller: {order.seller_delivery_paid ? 'Paid' : 'Pending'}
                  </Text>
                  {order.seller_delivery_paid && (
                    <Text style={[styles.dualBadgeSub, { color: '#15803D' }]}>
                      {Number(order.delivery_fee_etb).toLocaleString()} ETB paid
                    </Text>
                  )}
                </View>
              </View>

              {order.dual_payment_status === 'buyer_paid_only' && (
                <View style={[styles.waitingBanner, { backgroundColor: '#FFF7ED', borderColor: '#FED7AA' }]}>
                  <MaterialCommunityIcons name="clock-outline" size={16} color="#C2410C" />
                  <Text style={[styles.waitingText, { color: '#9A3412' }]}>
                    Waiting for seller to pay delivery deposit...
                  </Text>
                </View>
              )}
              {order.dual_payment_status === 'seller_paid_only' && (
                <View style={[styles.waitingBanner, { backgroundColor: '#FFF7ED', borderColor: '#FED7AA' }]}>
                  <MaterialCommunityIcons name="clock-outline" size={16} color="#C2410C" />
                  <Text style={[styles.waitingText, { color: '#9A3412' }]}>
                    Waiting for buyer to complete delivery payment...
                  </Text>
                </View>
              )}
              {order.dual_payment_status === 'both_paid_ready' && (
                <View style={[styles.waitingBanner, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
                  <MaterialCommunityIcons name="check-circle-outline" size={16} color="#16A34A" />
                  <Text style={[styles.waitingText, { color: '#166534' }]}>
                    Both payments confirmed! Order is dispatched.
                  </Text>
                </View>
              )}
            </View>
          )}

          {/* Financial summary */}
          <View style={[styles.financeCard, { borderColor: outlineVariant }]}>
            <Text style={[styles.financeTitle, { color: onSurface }]}>Price Breakdown</Text>
            <View style={[styles.financeDivider, { backgroundColor: outlineVariant }]} />

            <View style={styles.financeRow}>
              <Text style={[styles.financeLabel, { color: outline }]}>Item Price</Text>
              <Text style={[styles.financeValue, { color: onSurface }]}>
                {Number(order.total_amount - Number(order.delivery_fee_etb || 0)).toLocaleString()} ETB
              </Text>
            </View>
            <View style={[styles.financeDivider, { backgroundColor: outlineVariant }]} />

            <View style={styles.financeRow}>
              <Text style={[styles.financeLabel, { color: outline }]}>Delivery Fee Paid</Text>
              <Text style={[styles.financeValue, { color: '#16A34A' }]}>
                {Number(order.delivery_fee_etb || 0).toLocaleString()} ETB
              </Text>
            </View>
            <View style={[styles.financeDivider, { backgroundColor: outlineVariant }]} />

            <View style={styles.financeRow}>
              <Text style={[styles.financeLabel, { color: onSurface, fontWeight: '700' }]}>Total Cost</Text>
              <Text style={[styles.financeValue, { color: primary, fontWeight: '800' }]}>
                {Number(order.total_amount).toLocaleString()} ETB
              </Text>
            </View>
            <View style={[styles.financeDivider, { backgroundColor: outlineVariant }]} />

            <View style={styles.financeRow}>
              <Text style={[styles.financeLabel, { color: '#EA580C' }]}>Balance Due on Delivery</Text>
              <Text style={[styles.financeValue, { color: '#EA580C', fontWeight: '700' }]}>
                {Number(order.total_amount - Number(order.delivery_fee_etb || 0)).toLocaleString()} ETB
              </Text>
            </View>
            <View style={[styles.financeDivider, { backgroundColor: outlineVariant }]} />

            <View style={styles.financeRow}>
              <Text style={[styles.financeLabel, { color: outline }]}>Payment Method</Text>
              <Text style={[styles.financeValue, { color: onSurface }]}>Chapa Pay</Text>
            </View>
            <View style={[styles.financeDivider, { backgroundColor: outlineVariant }]} />

            <View style={styles.financeRow}>
              <Text style={[styles.financeLabel, { color: outline }]}>Account Number</Text>
              <Text style={[styles.financeValue, { color: onSurface }]}>
                {order.purchaser_id ? `${order.purchaser_id.substring(0, 8)}...` : 'N/A'}
              </Text>
            </View>
          </View>

          {/* Shipping details */}
          {(order.recipient_name || order.recipient_city || order.recipient_phone) && (
            <View style={[styles.financeCard, { borderColor: outlineVariant }]}>
              <Text style={[styles.trackerLabel, { color: onSurface }]}>Shipping Details</Text>
              {order.recipient_name ? (
                <View style={styles.financeRow}>
                  <Text style={[styles.financeLabel, { color: outline }]}>Recipient</Text>
                  <Text style={[styles.financeValue, { color: onSurface }]}>{order.recipient_name}</Text>
                </View>
              ) : null}
              {order.recipient_address ? (
                <View style={styles.financeRow}>
                  <Text style={[styles.financeLabel, { color: outline }]}>Address</Text>
                  <Text style={[styles.financeValue, { color: onSurface }]}>{order.recipient_address}</Text>
                </View>
              ) : null}
              {order.recipient_city ? (
                <View style={styles.financeRow}>
                  <Text style={[styles.financeLabel, { color: outline }]}>City / Sub-city</Text>
                  <Text style={[styles.financeValue, { color: onSurface }]}>
                    {order.recipient_city}{order.recipient_subcity ? `, ${order.recipient_subcity}` : ''}
                  </Text>
                </View>
              ) : null}
              {order.recipient_phone ? (
                <View style={styles.financeRow}>
                  <Text style={[styles.financeLabel, { color: outline }]}>Phone</Text>
                  <Text style={[styles.financeValue, { color: onSurface }]}>{order.recipient_phone}</Text>
                </View>
              ) : null}
            </View>
          )}

          <Text style={[styles.helpText, { color: outline }]}>
            Need help? Contact Dantel support about order escrow.
          </Text>
        </View>
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: outlineVariant }]}>
        {isDispatched && isBuyer ? (
          <TouchableOpacity
            style={[styles.confirmBtn, { backgroundColor: confirmingDelivery ? outline : '#16A34A' }]}
            onPress={handleConfirmDelivered}
            disabled={confirmingDelivery}
          >
            {confirmingDelivery ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <>
                <MaterialCommunityIcons name="check-circle-outline" size={18} color="#ffffff" />
                <Text style={styles.confirmBtnText}>Confirm Delivered</Text>
              </>
            )}
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={[styles.closeBtn, { backgroundColor: surfaceContainerHigh }]} onPress={() => router.replace('/find-this-for-me')}>
            <Text style={[styles.closeText, { color: onSurface }]}>Close</Text>
          </TouchableOpacity>
        )}
      </View>

      {order && (
        <DeliveryRatingModal
          visible={showRatingModal}
          orderId={order.id}
          supplierId={order.supplier_id}
          supplierName={pitch?.supplier_name || 'Supplier'}
          onClose={() => setShowRatingModal(false)}
          onSubmitted={() => {}}
        />
      )}
      </SafeAreaView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  wrapper: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  scroll: { flexGrow: 1, justifyContent: 'flex-end' },
  sheetCard: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 16,
    alignItems: 'center',
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: { fontSize: 20, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', textAlign: 'center' },
  subtitle: { fontSize: 13, fontFamily: 'Inter_400Regular', textAlign: 'center', lineHeight: 20, marginTop: 8, paddingHorizontal: 8 },
  placedAt: { fontSize: 11, fontFamily: 'Inter_400Regular', textAlign: 'center', marginTop: 6 },
  productCard: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'stretch',
    borderRadius: 12,
    padding: 14,
    marginTop: 20,
  },
  productDot: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  productTitle: { flex: 1, fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  tracker: { alignSelf: 'stretch', marginTop: 24 },
  trackerLabel: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', marginBottom: 14 },
  stepsRow: { flexDirection: 'row', alignItems: 'center' },
  stepWrap: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepLine: { flex: 1, height: 3, marginHorizontal: 2 },
  stepLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8, paddingHorizontal: 2 },
  stepLabel: { fontSize: 10, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'stretch',
    borderRadius: 10,
    padding: 12,
    marginTop: 16,
  },
  statusBannerText: { fontSize: 13, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  financeCard: {
    alignSelf: 'stretch',
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    marginTop: 24,
  },
  financeTitle: { fontSize: 14, fontWeight: '700', fontFamily: 'Inter_700Bold', marginBottom: 4 },
  financeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  financeLabel: { fontSize: 13, fontFamily: 'Inter_400Regular' },
  financeValue: { fontSize: 13, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  financeDivider: { height: 1, marginVertical: 12 },
  helpText: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 20, textAlign: 'center' },
  footer: {
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 8,
    borderTopWidth: 1,
  },
  closeBtn: {
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  closeText: { fontSize: 14, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  confirmBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  confirmBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  emptyTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', marginTop: 12, marginBottom: 16, textAlign: 'center' },
  dualPaymentSection: { alignSelf: 'stretch', marginTop: 20 },
  dualBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
  },
  dualBadgeTitle: { fontSize: 13, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  dualBadgeSub: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 2 },
  waitingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
  },
  waitingText: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', flex: 1 },
});
