import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { commerceApi } from '@/lib/commerceApi';
import {
  fetchOrderByPitchId,
  fetchPitchById,
  fetchRequestById,
  sendPushNotification,
  type OrderRecord,
  type PitchRecord,
  type RequestRecord,
} from '@/lib/findThisForMe';
import { SUPPORT_CONTACT } from '@/lib/deliveryCalculator';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

export default function SellerDeliveryPaymentScreen() {
  const theme = useTheme() as any;
  const { id: pitchId } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const router = useRouter();

  const [pitch, setPitch] = useState<PitchRecord | null>(null);
  const [request, setRequest] = useState<RequestRecord | null>(null);
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [chapaUrl, setChapaUrl] = useState<string | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [showPickupSheet, setShowPickupSheet] = useState(false);
  const [pickupPhone, setPickupPhone] = useState('');
  const [accountNumber, setAccountNumber] = useState('');

  const primary = theme?.primary || '#155EEF';
  const surface = theme?.surface || '#ffffff';
  const onSurface = theme?.onSurface || '#0F172A';
  const outline = theme?.outline || '#64748B';
  const outlineVariant = theme?.outlineVariant || '#E2E8F0';
  const surfaceContainerHigh = theme?.surfaceContainerHigh || '#F1F5F9';

  useEffect(() => {
    const load = async () => {
      if (!pitchId) return;
      try {
        const pit = await fetchPitchById(pitchId);
        setPitch(pit);
        if (pit) {
          const [ord, req] = await Promise.all([
            fetchOrderByPitchId(pit.id),
            fetchRequestById(pit.request_id),
          ]);
          setOrder(ord);
          setRequest(req);
        }
      } catch (err: any) {
        console.error('Load seller payment failed:', err?.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [pitchId]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: surface }]} edges={['top', 'left', 'right']}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (!pitch || !order || !request) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: surface }]} edges={['top', 'left', 'right']}>
        <View style={styles.center}>
          <MaterialCommunityIcons name="file-alert-outline" size={40} color={outline} />
          <Text style={[styles.emptyTitle, { color: onSurface }]}>Could not load this order</Text>
        </View>
      </SafeAreaView>
    );
  }

  const deliveryFee = Number(order.delivery_fee_etb) || 0;

  const handlePayDelivery = async () => {
    if (!user?.uid || deliveryFee <= 0) return;
    setPaying(true);
    setShowPickupSheet(false);
    try {
      const payment = await commerceApi.post<{ id: string; checkout_url: string | null }>('payment/init', {
        kind: 'findit_seller',
        input: { order_id: order.id },
        idempotency_key: `findit-seller-${order.id}-${Date.now()}`,
      });
      if (!payment.checkout_url) throw new Error('Payment is being prepared. Please try again in a moment.');
      setPaymentId(payment.id);
      setChapaUrl(payment.checkout_url);
    } catch (err: any) {
      const msg = err?.message || 'Could not start payment.';
      console.error('Chapa init failed:', msg);
      Alert.alert('Payment failed', msg);
      setPaying(false);
    }
  };

  const handleChapaNavChange = async (navState: any) => {
    const url = navState.url || '';
    if (!url.includes('confimedpayment') && !url.includes('confirmedpayment') && !url.includes('/api/payments/return')) return;
    setChapaUrl(null);
    setPaying(false);
    if (!paymentId) return;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const state = await commerceApi.post<{ status: string }>('payment/status', { id: paymentId });
        if (state.status === 'verified') {
          sendPushNotification(
            order.purchaser_id,
            'Seller Paid Delivery!',
            `The seller has paid the delivery fee for "${request.product_name}". Your order is now confirmed and dispatching.`,
            { order_id: order.id },
          ).catch(() => { });
          Alert.alert('Payment successful', 'Your delivery fee has been paid. The order is now confirmed.');
          router.replace({ pathname: '/find-this-for-me/order/[id]', params: { id: request.id } });
          return;
        }
        if (state.status === 'failed' || state.status === 'refunded') {
          Alert.alert('Payment not completed', 'No charge was confirmed.');
          return;
        }
      } catch {
        // keep polling
      }
      await new Promise((resolve) => setTimeout(resolve, 2500));
    }
    Alert.alert('Payment confirming', 'Your payment is still being verified. This screen will update once confirmed.');
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: surface }]} edges={['top', 'left', 'right']}>
      <View style={[styles.header, { borderBottomColor: outlineVariant }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={12}>
          <MaterialCommunityIcons name="arrow-left" size={24} color={onSurface} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: onSurface }]}>Pay Delivery Fee</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.body}>
        {/* Pitch Accepted card */}
        <View style={[styles.acceptedCard, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
          <View style={styles.acceptedIcon}>
            <MaterialCommunityIcons name="check-circle-outline" size={28} color="#16A34A" />
          </View>
          <Text style={[styles.acceptedTitle, { color: '#166534' }]}>Offer Accepted!</Text>
          <Text style={[styles.acceptedBody, { color: '#15803D' }]}>
            A buyer has accepted your offer for "{request.product_name}". Pay the delivery fee to confirm your stock.
          </Text>
        </View>

        {/* Product info */}
        <View style={[styles.card, { borderColor: outlineVariant, backgroundColor: surface }]}>
          <View style={styles.productRow}>
            {request.photos?.[0] ? (
              <Image source={{ uri: request.photos[0] }} style={styles.productImage} />
            ) : (
              <View style={[styles.productImage, styles.productPlaceholder, { backgroundColor: surfaceContainerHigh }]}>
                <MaterialCommunityIcons name="image-outline" size={24} color={outline} />
              </View>
            )}
            <View style={styles.productInfo}>
              <Text style={[styles.productTitle, { color: onSurface }]} numberOfLines={2}>{request.product_name}</Text>
              <Text style={[styles.productMeta, { color: outline }]}>{request.location}</Text>
            </View>
          </View>
        </View>

        {/* Fee breakdown */}
        <View style={[styles.card, { borderColor: outlineVariant, backgroundColor: surface }]}>
          <Text style={[styles.feeTitle, { color: onSurface }]}>Delivery Fee Breakdown</Text>
          <View style={[styles.feeDivider, { backgroundColor: outlineVariant }]} />
          <View style={styles.feeRow}>
            <Text style={[styles.feeLabel, { color: outline }]}>Your Delivery Fee</Text>
            <Text style={[styles.feeValue, { color: primary, fontWeight: '800' }]}>{deliveryFee.toLocaleString()} ETB</Text>
          </View>
          <View style={[styles.feeDivider, { backgroundColor: outlineVariant }]} />
          <View style={styles.feeRow}>
            <Text style={[styles.feeLabel, { color: outline }]}>Buyer also paid</Text>
            <Text style={[styles.feeValue, { color: '#16A34A' }]}>{deliveryFee.toLocaleString()} ETB</Text>
          </View>
        </View>

        {/* Escrow notice */}
        <View style={[styles.noticeCard, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
          <MaterialCommunityIcons name="shield-lock-outline" size={18} color="#1D4ED8" />
          <Text style={[styles.noticeText, { color: '#1E3A8A' }]}>
            Your delivery fee is held in escrow. It will be released to you after the buyer confirms delivery.
          </Text>
        </View>

        {/* Support contact */}
        <View style={[styles.noticeCard, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
          <MaterialCommunityIcons name="phone-outline" size={18} color="#166534" />
          <Text style={[styles.noticeText, { color: '#166534' }]}>
            Need help? Contact support: {SUPPORT_CONTACT}
          </Text>
        </View>
      </View>

      <SafeAreaView style={[styles.footer, { borderTopColor: outlineVariant, backgroundColor: surface }]} edges={['bottom']}>
        <TouchableOpacity
          style={[styles.payBtn, { backgroundColor: paying ? outline : primary }]}
          activeOpacity={0.9}
          disabled={paying}
          onPress={() => setShowPickupSheet(true)}
        >
          {paying ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text style={styles.payText}>Pay Delivery Fee {deliveryFee.toLocaleString()} ETB</Text>
          )}
        </TouchableOpacity>
      </SafeAreaView>

      {/* Pickup Info Bottom Sheet */}
      <Modal visible={showPickupSheet} transparent animationType="slide" onRequestClose={() => { setShowPickupSheet(false); setPaying(false); }}>
        <View style={styles.overlay}>
          <TouchableOpacity activeOpacity={1} style={styles.backdrop} onPress={() => { setShowPickupSheet(false); setPaying(false); }} />
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.sheetWrap}
          >
            <SafeAreaView edges={['top']} style={{ flex: 1, justifyContent: 'flex-end' }}>
              <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: surface }]}>
                <View style={[styles.sheetHandle, { backgroundColor: outlineVariant }]} />
                <View style={styles.sheetHeader}>
                  <Text style={[styles.sheetTitle, { color: onSurface }]}>Pickup & Payment Details</Text>
                  <TouchableOpacity onPress={() => { setShowPickupSheet(false); setPaying(false); }} hitSlop={12}>
                    <MaterialCommunityIcons name="close" size={24} color={onSurface} />
                  </TouchableOpacity>
                </View>

                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled">
                  <View style={[styles.infoCard, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
                    <MaterialCommunityIcons name="information-outline" size={18} color="#1D4ED8" />
                    <Text style={[styles.infoText, { color: '#1E3A8A' }]}>
                      Please provide the phone number where the buyer can pick up the item and the account number where your payment will be deposited after delivery.
                    </Text>
                  </View>

                  <Text style={[styles.sheetLabel, { color: onSurface }]}>Pickup Phone Number</Text>
                  <TextInput
                    style={[styles.sheetInput, { borderColor: outlineVariant, color: onSurface, backgroundColor: surface }]}
                    placeholder="e.g. 0911234567"
                    placeholderTextColor={outline}
                    keyboardType="phone-pad"
                    value={pickupPhone}
                    onChangeText={setPickupPhone}
                  />

                  <Text style={[styles.sheetLabel, { color: onSurface }]}>Account Number (for payment deposit)</Text>
                  <TextInput
                    style={[styles.sheetInput, { borderColor: outlineVariant, color: onSurface, backgroundColor: surface }]}
                    placeholder="e.g. 1000123456789"
                    placeholderTextColor={outline}
                    keyboardType="numeric"
                    value={accountNumber}
                    onChangeText={setAccountNumber}
                  />

                  <View style={[styles.feeConfirmCard, { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' }]}>
                    <MaterialCommunityIcons name="cash-check" size={20} color="#16A34A" />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.feeConfirmTitle, { color: '#166534' }]}>Delivery Fee: {deliveryFee.toLocaleString()} ETB</Text>
                      <Text style={[styles.feeConfirmSub, { color: '#15803D' }]}>Funds held in escrow until buyer confirms delivery</Text>
                    </View>
                  </View>
                </ScrollView>

                <View style={[styles.sheetFooter, { borderTopColor: outlineVariant }]}>
                  <TouchableOpacity
                    style={[styles.sheetPayBtn, { backgroundColor: (!pickupPhone.trim() || !accountNumber.trim()) ? outline : primary }]}
                    activeOpacity={0.9}
                    disabled={!pickupPhone.trim() || !accountNumber.trim() || paying}
                    onPress={handlePayDelivery}
                  >
                    {paying ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <Text style={styles.sheetPayText}>Pay {deliveryFee.toLocaleString()} ETB</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </SafeAreaView>
            </SafeAreaView>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Chapa WebView */}
      <Modal visible={!!chapaUrl} animationType="slide" onRequestClose={() => { setChapaUrl(null); setPaying(false); }}>
        <SafeAreaView style={{ flex: 1, backgroundColor: surface }} edges={['top', 'left', 'right']}>
          <View style={[styles.chapaHeader, { borderBottomColor: outlineVariant }]}>
            <TouchableOpacity onPress={() => { setChapaUrl(null); setPaying(false); }} hitSlop={12}>
              <MaterialCommunityIcons name="close" size={24} color={onSurface} />
            </TouchableOpacity>
            <Text style={[styles.chapaHeaderText, { color: onSurface }]}>Chapa Payment</Text>
            <View style={{ width: 24 }} />
          </View>
          {chapaUrl ? (
            <WebView
              source={{ uri: chapaUrl }}
              style={{ flex: 1 }}
              onNavigationStateChange={handleChapaNavChange}
              javaScriptEnabled
              domStorageEnabled
              startInLoadingState
              renderLoading={() => (
                <View style={[styles.chapaLoading, { backgroundColor: surface }]}>
                  <ActivityIndicator size="large" color={primary} />
                  <Text style={[styles.chapaLoadingText, { color: outline }]}>Loading payment page...</Text>
                </View>
              )}
            />
          ) : null}
        </SafeAreaView>
        <SafeAreaView style={{ backgroundColor: surface }} edges={['bottom']} />
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold', marginTop: 12 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 54,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 17, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  body: { flex: 1, padding: 16 },
  acceptedCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 20,
    alignItems: 'center',
    marginBottom: 20,
  },
  acceptedIcon: { marginBottom: 8 },
  acceptedTitle: { fontSize: 18, fontWeight: '800', fontFamily: 'Inter_800ExtraBold', textAlign: 'center' },
  acceptedBody: { fontSize: 14, fontFamily: 'Inter_400Regular', textAlign: 'center', marginTop: 8, lineHeight: 20 },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 16,
  },
  productRow: { flexDirection: 'row' },
  productImage: { width: 64, height: 64, borderRadius: 8 },
  productPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  productInfo: { flex: 1, marginLeft: 12, justifyContent: 'center' },
  productTitle: { fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  productMeta: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 4 },
  feeTitle: { fontSize: 14, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  feeDivider: { height: 1, marginVertical: 10 },
  feeRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  feeLabel: { fontSize: 13, fontFamily: 'Inter_400Regular' },
  feeValue: { fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  noticeCard: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    gap: 10,
    alignItems: 'flex-start',
  },
  noticeText: { flex: 1, fontSize: 13, fontFamily: 'Inter_400Regular', lineHeight: 19 },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  payBtn: {
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  payText: { color: '#ffffff', fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(10,13,20,0.5)' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end', zIndex: 1 },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
    maxHeight: '85%',
  },
  sheetHandle: { width: 40, height: 5, borderRadius: 2.5, alignSelf: 'center', marginBottom: 12 },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  sheetTitle: { fontSize: 18, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  sheetContent: { padding: 20, paddingBottom: 12 },
  sheetLabel: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', marginBottom: 8, marginTop: 12 },
  sheetInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 48,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    marginBottom: 4,
  },
  infoCard: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 12,
    gap: 10,
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  infoText: { flex: 1, fontSize: 13, fontFamily: 'Inter_400Regular', lineHeight: 19 },
  feeConfirmCard: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    alignItems: 'center',
    marginTop: 16,
  },
  feeConfirmTitle: { fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  feeConfirmSub: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 2 },
  sheetFooter: {
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  sheetPayBtn: {
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetPayText: { color: '#ffffff', fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  chapaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 54,
    borderBottomWidth: 1,
  },
  chapaHeaderText: { fontSize: 17, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  chapaLoading: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'center', alignItems: 'center' },
  chapaLoadingText: { marginTop: 12, fontSize: 14, fontFamily: 'Inter_400Regular' },
});
