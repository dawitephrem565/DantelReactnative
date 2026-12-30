import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/hooks/use-theme';
import { commerceApi } from '@/lib/commerceApi';
import { getDeliveryFee, SUPPORT_CONTACT } from '@/lib/deliveryCalculator';
import {
  fetchPitchById,
  fetchRequestById,
  sendPushNotification,
  type PitchRecord,
  type RequestRecord,
} from '@/lib/findThisForMe';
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

export default function PitchPaymentScreen() {
  const theme = useTheme() as any;
  const { id, pitchId } = useLocalSearchParams<{ id: string; pitchId: string }>();
  const { user } = useAuth();
  const router = useRouter();

  const [request, setRequest] = useState<RequestRecord | null>(null);
  const [pitch, setPitch] = useState<PitchRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [tableDeliveryFee, setTableDeliveryFee] = useState<number>(0);
  const [chapaUrl, setChapaUrl] = useState<string | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [subcity, setSubcity] = useState('');
  const [phone, setPhone] = useState('');

  const primary = theme?.primary || '#155EEF';
  const surface = theme?.surface || '#ffffff';
  const onSurface = theme?.onSurface || '#0F172A';
  const outline = theme?.outline || '#64748B';
  const outlineVariant = theme?.outlineVariant || '#E2E8F0';
  const surfaceContainerHigh = theme?.surfaceContainerHigh || '#E2E8F0';

  useEffect(() => {
    const load = async () => {
      if (!id || !pitchId) return;
      try {
        const [req, pit] = await Promise.all([fetchRequestById(id), fetchPitchById(pitchId)]);
        setRequest(req);
        setPitch(pit);
        if (req?.location) {
          try {
            const fee = await getDeliveryFee(req.location);
            setTableDeliveryFee(fee);
          } catch { }
        }
      } catch (err: any) {
        console.error('Load payment page failed:', err?.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, pitchId]);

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

  if (!request || !pitch) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: surface }]} edges={['top', 'left', 'right']}>
        <SafeAreaView style={[styles.flex, { backgroundColor: surface }]} edges={['bottom']}>
          <View style={styles.center}>
            <MaterialCommunityIcons name="file-alert-outline" size={40} color={outline} />
            <Text style={[styles.emptyTitle, { color: onSurface }]}>Could not load this offer</Text>
          </View>
        </SafeAreaView>
      </SafeAreaView>
    );
  }

  const itemPrice = Number(pitch.offered_price_etb);
  const deliveryFee = Number(tableDeliveryFee) || Number(pitch.delivery_fee_etb) || 0;

  const handleAcceptAndPay = async () => {
    if (!user?.uid) {
      Alert.alert('Sign in required', 'Please sign in to accept this offer.');
      return;
    }
    if (!name.trim() || !address.trim() || !city.trim() || !subcity.trim() || !phone.trim()) {
      Alert.alert('Missing information', 'Please fill in all shipping details before paying.');
      return;
    }
    if (deliveryFee <= 0) {
      Alert.alert('No delivery fee', 'Delivery fee could not be determined. Please try again.');
      return;
    }
    setSubmitting(true);


    try {
      const payment = await commerceApi.post<{ id: string; checkout_url: string | null }>('payment/init', {
        kind: 'findit_buyer',
        input: {
          pitch_id: pitch.id,
          shipping: {
            name: name.trim(),
            phone,
            address: address.trim(),
            city: city.trim(),
            subcity: subcity.trim(),
          },
        },
        idempotency_key: `findit-buyer-${pitch.id}-${Date.now()}`,
      });
      if (!payment.checkout_url) throw new Error('Payment is being prepared. Please try again in a moment.');
      setPaymentId(payment.id);
      setChapaUrl(payment.checkout_url);
      setPaying(true);
    } catch (err: any) {
      const msg = err?.message || 'Could not start Chapa payment.';
      console.error('Chapa init failed:', msg);
      Alert.alert('Payment gateway error', msg);
      setSubmitting(false);
    }
  };

  const handleChapaNavChange = async (navState: any) => {
    const url = navState.url || '';
    if (!url.includes('confimedpayment') && !url.includes('confirmedpayment') && !url.includes('/api/payments/return')) return;
    setChapaUrl(null);
    setPaying(false);
    if (!paymentId) return;

    let orderId: string | null = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const state = await commerceApi.post<{ status: string; order_ids: string[] }>('payment/status', { id: paymentId });
        if (state.status === 'verified') {
          orderId = state.order_ids?.[0] || null;
          break;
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

    if (!orderId) {
      Alert.alert('Payment confirming', 'Your payment is still being verified. The order will show once confirmed.');
      return;
    }

    sendPushNotification(
      pitch.supplier_id,
      'Buyer Paid Delivery!',
      `A buyer has paid the delivery fee for "${request.product_name}". Pay your delivery deposit to confirm dispatch.`,
      { order_id: orderId },
    ).catch(() => {});
    router.replace({ pathname: '/find-this-for-me/order/[id]', params: { id: request.id } });
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: surface }]} edges={['top', 'left', 'right']}>
      <SafeAreaView style={[styles.flex, { backgroundColor: surface }]} edges={['bottom']}>
        <View style={[styles.header, { borderBottomColor: outlineVariant }]}>
          <TouchableOpacity onPress={() => router.replace('/find-this-for-me')} hitSlop={12}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={onSurface} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: onSurface }]}>Confirm & Pay</Text>
          <View style={styles.headerSpacer} />
        </View>

        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}>
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Escrow protection */}
            <View style={[styles.noticeCard, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
              <View style={styles.noticeIcon}>
                <MaterialCommunityIcons name="shield-lock-outline" size={20} color="#1D4ED8" />
              </View>
              <View style={styles.noticeTextWrap}>
                <Text style={[styles.noticeTitle, { color: '#1E40AF' }]}>Escrow Protection</Text>
                <Text style={[styles.noticeBody, { color: '#1E3A8A' }]}>
                  Both buyer and seller pay delivery fees upfront. 100% refundable if the product is not delivered within 24-48 hours.
                </Text>
              </View>
            </View>

            {/* Product info */}
            <Text style={[styles.sectionLabel, { color: onSurface }]}>Product Requested</Text>
            <View style={[styles.card, { borderColor: outlineVariant }]}>
              <View style={styles.productTop}>
                {request.photos?.[0] ? (
                  <Image source={{ uri: request.photos[0] }} style={styles.productImage} />
                ) : request.product_image ? (
                  <Image source={{ uri: request.product_image }} style={styles.productImage} />
                ) : (
                  <View style={[styles.productImage, styles.productPlaceholder, { backgroundColor: surfaceContainerHigh }]}>
                    <MaterialCommunityIcons name="image-outline" size={24} color={outline} />
                  </View>
                )}
                <View style={styles.productInfo}>
                  <Text style={[styles.productTitle, { color: onSurface }]} numberOfLines={2}>{request.product_name}</Text>
                  <Text style={[styles.productMeta, { color: outline }]} numberOfLines={1}>{request.location}</Text>
                </View>
              </View>
            </View>

            {/* Accepted pitch info */}
            <Text style={[styles.sectionLabel, { color: onSurface }]}>Accepted Offer</Text>
            <View style={[styles.card, { borderColor: outlineVariant }]}>
              <View style={styles.pitchRow}>
                <View style={[styles.supplierAvatar, { backgroundColor: '#E0EAFF' }]}>
                  <MaterialCommunityIcons name="account" size={18} color={primary} />
                </View>
                <View style={styles.pitchInfo}>
                  <Text style={[styles.supplierName, { color: onSurface }]}>{pitch.supplier_name || 'Supplier'}</Text>
                  <Text style={[styles.pitchMeta, { color: outline }]}>
                    <MaterialCommunityIcons name="map-marker-outline" size={13} color={outline} /> {pitch.stock_location}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[styles.price, { color: primary }]}>{itemPrice.toLocaleString()} ETB</Text>
                </View>
              </View>
            </View>

            {/* Payment summary */}
            <Text style={[styles.sectionLabel, { color: onSurface }]}>Payment Summary</Text>
            <View style={[styles.card, { borderColor: outlineVariant }]}>
              <View style={styles.sumRow}>
                <Text style={[styles.sumLabel, { color: onSurface, fontWeight: '700' }]}>Total (Item + Delivery)</Text>
                <Text style={[styles.sumValue, { color: primary, fontWeight: '800' }]}>{itemPrice.toLocaleString()} ETB</Text>
              </View>
              <View style={[styles.sumDivider, { backgroundColor: outlineVariant }]} />
              <View style={styles.sumRow}>
                <Text style={[styles.sumLabel, { color: outline }]}>Delivery fee included</Text>
                <Text style={[styles.sumValue, { color: '#16A34A' }]}>{deliveryFee > 0 ? `${deliveryFee.toLocaleString()} ETB` : 'Free'}</Text>
              </View>
            </View>

            {/* Support contact */}
            <View style={[styles.noticeCard, { backgroundColor: '#EFF6FF', borderColor: '#BFDBFE' }]}>
              <View style={styles.noticeIcon}>
                <MaterialCommunityIcons name="phone-outline" size={20} color="#1E40AF" />
              </View>
              <View style={styles.noticeTextWrap}>
                <Text style={[styles.noticeBody, { color: '#1E40AF' }]}>
                  Need help? Contact support: {SUPPORT_CONTACT}
                </Text>
              </View>
            </View>

            {/* Quality notice */}
            <View style={[styles.noticeCard, { backgroundColor: '#FFF7ED', borderColor: '#FED7AA' }]}>
              <View style={styles.noticeIcon}>
                <MaterialCommunityIcons name="information-outline" size={20} color="#C2410C" />
              </View>
              <View style={styles.noticeTextWrap}>
                <Text style={[styles.noticeTitle, { color: '#9A3412' }]}>Quality Guarantee</Text>
                <Text style={[styles.noticeBody, { color: '#9A3412' }]}>
                  If the delivered product does not match the photos shown, it will be returned and you will only be charged 50% of the delivery fee.
                </Text>
              </View>
            </View>

            {/* Shipping details */}
            <Text style={[styles.sectionLabel, { color: onSurface }]}>Shipping Details</Text>
            <View style={[styles.card, { borderColor: outlineVariant }]}>
              <View style={styles.fieldWrap}>
                <Text style={[styles.fieldLabel, { color: outline }]}>Recipient Name</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: surface, borderColor: outlineVariant, color: onSurface }]}
                  value={name}
                  onChangeText={setName}
                  placeholder="Full name"
                  placeholderTextColor={outline}
                />
              </View>
              <View style={styles.fieldWrap}>
                <Text style={[styles.fieldLabel, { color: outline }]}>Recipient Address</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: surface, borderColor: outlineVariant, color: onSurface }]}
                  value={address}
                  onChangeText={setAddress}
                  placeholder="Street / house number"
                  placeholderTextColor={outline}
                />
              </View>
              <View style={styles.row}>
                <View style={[styles.fieldWrap, styles.rowField]}>
                  <Text style={[styles.fieldLabel, { color: outline }]}>City</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: surface, borderColor: outlineVariant, color: onSurface }]}
                    value={city}
                    onChangeText={setCity}
                    placeholder="e.g. Addis Ababa"
                    placeholderTextColor={outline}
                  />
                </View>
                <View style={[styles.fieldWrap, styles.rowField]}>
                  <Text style={[styles.fieldLabel, { color: outline }]}>Sub-city</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: surface, borderColor: outlineVariant, color: onSurface }]}
                    value={subcity}
                    onChangeText={setSubcity}
                    placeholder="e.g. Bole"
                    placeholderTextColor={outline}
                  />
                </View>
              </View>
              <View style={styles.fieldWrap}>
                <Text style={[styles.fieldLabel, { color: outline }]}>Recipient Phone</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: surface, borderColor: outlineVariant, color: onSurface }]}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="09xxxxxxxx"
                  placeholderTextColor={outline}
                  keyboardType="phone-pad"
                />
              </View>
            </View>

            <Text style={[styles.helpText, { color: outline }]}>
              Your delivery fee is held in escrow. Fully refunded if the product is not as expected or not delivered within 24-48 hours.
            </Text>
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: outlineVariant }]}>
            <TouchableOpacity
              style={[styles.payBtn, { backgroundColor: submitting ? outline : primary }]}
              activeOpacity={0.9}
              disabled={submitting}
              onPress={handleAcceptAndPay}
            >
              {submitting ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.payText}>Pay {deliveryFee.toLocaleString()} ETB Delivery</Text>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>

      {/* Chapa WebView */}
      <Modal visible={!!chapaUrl && paying} animationType="slide" onRequestClose={() => {
        setChapaUrl(null);
        setPaying(false);
      }}>
        <SafeAreaView style={{ flex: 1, backgroundColor: surface }} edges={['top', 'left', 'right']}>
          <View style={[styles.chapaHeader, { borderBottomColor: outlineVariant }]}>
            <TouchableOpacity onPress={() => {
              setChapaUrl(null);
              setPaying(false);
            }} hitSlop={12}>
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
  flex: { flex: 1 },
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
  headerSpacer: { width: 24 },
  scroll: { padding: 16, paddingBottom: 24 },
  noticeCard: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 20,
  },
  noticeIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  noticeTextWrap: { flex: 1 },
  noticeTitle: { fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold', color: '#9A3412' },
  noticeBody: { fontSize: 13, fontFamily: 'Inter_400Regular', color: '#7C2D12', marginTop: 4, lineHeight: 19 },
  sectionLabel: { fontSize: 13, fontWeight: '600', fontFamily: 'Inter_600SemiBold', marginBottom: 8, marginTop: 4 },
  card: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    marginBottom: 18,
  },
  productTop: { flexDirection: 'row' },
  productImage: { width: 72, height: 72, borderRadius: 8 },
  productPlaceholder: { alignItems: 'center', justifyContent: 'center' },
  productInfo: { flex: 1, marginLeft: 12 },
  productTitle: { fontSize: 15, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  productMeta: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 3 },
  productDesc: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 4, lineHeight: 17 },
  pitchRow: { flexDirection: 'row', alignItems: 'center' },
  supplierAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  pitchInfo: { flex: 1 },
  supplierName: { fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  pitchMeta: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 2 },
  price: { fontSize: 16, fontWeight: '700', fontFamily: 'Inter_700Bold' },
  pitchNote: { fontSize: 13, fontFamily: 'Inter_400Regular', marginTop: 10, lineHeight: 19 },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sumLabel: { fontSize: 13, fontFamily: 'Inter_400Regular' },
  sumValue: { fontSize: 14, fontWeight: '600', fontFamily: 'Inter_600SemiBold' },
  sumDivider: { height: 1, marginVertical: 10 },
  fieldWrap: { marginBottom: 14 },
  fieldLabel: { fontSize: 12, fontWeight: '500', fontFamily: 'Inter_500Medium', marginBottom: 6 },
  input: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
  },
  row: { flexDirection: 'row', gap: 10 },
  rowField: { flex: 1 },
  helpText: { fontSize: 12, fontFamily: 'Inter_400Regular', textAlign: 'center', lineHeight: 18 },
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
