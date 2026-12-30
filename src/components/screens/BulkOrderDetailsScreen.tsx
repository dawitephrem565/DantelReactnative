import ShippingBottomSheet from '@/components/ui/ShippingBottomSheet';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useNavigation } from '@/context/NavigationContext';
import { useShipping } from '@/context/ShippingContext';
import { useTheme } from '@/hooks/use-theme';
import { setPendingRedirect } from '@/lib/authGate';
import { commerceApi } from '@/lib/commerceApi';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Linking,
  Modal,
  Platform as RNPlatform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView } from 'react-native-webview';

let auth: any = null;
let firestore: any = null;
if (RNPlatform.OS !== 'web') {
  try { auth = require('@react-native-firebase/auth').default; } catch {}
  try { firestore = require('@react-native-firebase/firestore').default; } catch {}
}

const SHIPPING_FEES = { standard: 150, express: 375 };
const MOQ = 10;

export default function BulkOrderDetailsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { selectedProduct, goBack } = useNavigation();
  const { shippingInfo } = useShipping();
  const theme = useTheme() as any;
  const { t } = useLanguage();
  const { isSignedIn, loading: authLoading } = useAuth();

  const [detailedProduct, setDetailedProduct] = useState<any>(null);
  const [loadingDetails, setLoadingDetails] = useState(true);

  const [quantity, setQuantity] = useState(MOQ);
  const [standardPackaging, setStandardPackaging] = useState(true);
  const [enterpriseWarranty, setEnterpriseWarranty] = useState(false);

  const [showShippingSheet, setShowShippingSheet] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [chapaUrl, setChapaUrl] = useState<string | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [showWebView, setShowWebView] = useState(false);
  const [showAdvanceSheet, setShowAdvanceSheet] = useState(false);

  const [currentUsername, setCurrentUsername] = useState<string>('');
  const [currentAffiliatePhone, setCurrentAffiliatePhone] = useState<string>('');

  useEffect(() => {
    if (!authLoading && !isSignedIn) {
      setPendingRedirect(id ? `/bulk-order/${id}` : '/bulk-order');
      router.push('/(auth)/login');
    }
  }, [authLoading, isSignedIn, id, router]);

  useEffect(() => {
    let isMounted = true;
    const fetchUserData = async () => {
      if (RNPlatform.OS === 'web' || !auth) return;
      const uid = auth().currentUser?.uid;
      if (uid) {
        try {
          const userDoc = await firestore().collection('Users').doc(uid).get();
          if (isMounted && userDoc.exists) {
            const data = userDoc.data();
            setCurrentUsername(data?.display_name || 'Unknown');
            setCurrentAffiliatePhone(data?.phone_number || '');
          }
        } catch (error) {
          console.error("Error fetching data:", error);
        }
      }
    };
    fetchUserData();
    return () => { isMounted = false; };
  }, []);

  useEffect(() => {
    if (selectedProduct?.id) {
      fetch(`https://dantel.org/mobileapi/newproductapi?id=${selectedProduct.id}`)
        .then(res => res.json())
        .then(data => {
          if (data && data.product) {
            setDetailedProduct(data.product);
          }
        })
        .catch(err => console.error("Error fetching detailed product:", err))
        .finally(() => setLoadingDetails(false));
    }
  }, [selectedProduct?.id]);

  if (!selectedProduct) return null;

  const basePrice = detailedProduct?.direct?.total_to_pay || detailedProduct?.total_to_pay || selectedProduct.product_price || 0;

  // Calculate pricing
  const warrantyCostPerUnit = enterpriseWarranty ? 12 : 0;
  const unitPrice = basePrice + warrantyCostPerUnit;
  const subtotal = unitPrice * quantity;
  const logistics = SHIPPING_FEES.standard;
  const estimatedTotal = subtotal + logistics;

  const incrementQuantity = () => setQuantity(q => q + 1);
  const decrementQuantity = () => setQuantity(q => (q > MOQ ? q - 1 : MOQ));

  const proceedWithOrder = async () => {
    try {
      setLoading(true);

      const finalPurchaserName = (shippingInfo?.fullName || 'Dantel Customer').trim();
      const rawUserPhone = currentAffiliatePhone || shippingInfo?.phone || '';
      const finalPurchaserPhone = rawUserPhone.startsWith('0') ? `+251${rawUserPhone.slice(1)}` : rawUserPhone;
      const formattedAddressString = `${shippingInfo?.city || 'Addis Ababa'} (${shippingInfo?.areaName || ''})`.trim();

      const uid = (typeof auth !== 'undefined' && auth && auth()) ? auth().currentUser?.uid : null;
      if (!uid) {
        alert('Please sign in to continue.');
        return;
      }

      const payment = await commerceApi.post<{ id: string; checkout_url: string | null }>('payment/init', {
        kind: 'bulk',
        input: {
          product_id: selectedProduct.id,
          quantity,
          shipping: {
            name: finalPurchaserName,
            phone: finalPurchaserPhone,
            address: formattedAddressString,
            city: shippingInfo?.city || 'Addis Ababa',
            subcity: '',
          },
          delivery_method: 'standard',
          warranty: enterpriseWarranty,
        },
        idempotency_key: `bulk-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      });
      if (!payment.checkout_url) throw new Error('Payment is being prepared. Please try again in a moment.');
      setPaymentId(payment.id);
      setChapaUrl(payment.checkout_url);
      setShowWebView(true);
    } catch (err: any) {
      alert(`Order Processing Failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const finishPayment = async () => {
    if (!paymentId) {
      setShowSuccess(true);
      return;
    }
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const state = await commerceApi.post<{ status: string }>('payment/status', { id: paymentId });
        if (state.status === 'verified') {
          setShowSuccess(true);
          return;
        }
        if (state.status === 'failed' || state.status === 'refunded') {
          alert('Payment was not completed. No charge was confirmed.');
          return;
        }
      } catch {
        // keep polling: the provider may still be finalising
      }
      await new Promise((resolve) => setTimeout(resolve, 2500));
    }
    alert('We are still confirming your payment. Your order will appear once it is verified.');
  };

  const handlePayNow = () => {
    if (!shippingInfo || !shippingInfo.fullName || !shippingInfo.phone) {
      setShowShippingSheet(true);
      return;
    }
    setShowAdvanceSheet(true);
  };

  const triggerCallSupport = () => {
    Linking.openURL('tel:+251903207244').catch(err => alert("Could not open call channel application."));
  };

  return (
    <View style={[styles.wrapper, { backgroundColor: theme?.background || '#F8FAFC' }]}>
      <Modal visible={showWebView} animationType="slide">
        <SafeAreaView style={{ flex: 1 }}>
          <View style={{ height: 50, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15 }}>
            <TouchableOpacity onPress={() => { setShowWebView(false); finishPayment(); }}>
              <Text style={{ fontWeight: 'bold' }}>Close</Text>
            </TouchableOpacity>
          </View>
          {chapaUrl && (
            <WebView
              source={{ uri: chapaUrl }}
              onNavigationStateChange={(nav) => {
                if (nav.url.includes('confimedpayment') || nav.url.includes('/api/payments/return')) {
                  setShowWebView(false);
                  finishPayment();
                }
              }}
            />
          )}
        </SafeAreaView>
      </Modal>

      <SafeAreaView edges={['top']} style={{ backgroundColor: theme?.surface || '#FFFFFF' }}>
        <View style={[styles.header, { backgroundColor: theme?.surface || '#FFFFFF' }]}>
          <TouchableOpacity onPress={() => goBack()} style={styles.iconBtn}>
            <Ionicons name="arrow-back" size={24} color={theme?.onSurface || '#0F172A'} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: theme?.onSurface || '#0F172A' }]}>Order Details</Text>
          <TouchableOpacity style={styles.iconBtn}>
            <Ionicons name="cart-outline" size={24} color={theme?.onSurface || '#0F172A'} />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        <Image source={{ uri: selectedProduct.product_image }} style={[styles.productImage, { backgroundColor: theme?.surfaceContainerHigh || '#E2E2E5' }]} />

        <View style={styles.productInfo}>
          <Text style={[styles.category, { color: theme?.primary || '#0D3859' }]}>{selectedProduct.product_category || 'PROFESSIONAL ELECTRONICS'}</Text>
          <Text style={[styles.title, { color: theme?.onSurface || '#0F172A' }]}>{selectedProduct.product_name}</Text>
          <Text style={[styles.description, { color: theme?.onSurfaceVariant || '#4A5568' }]}>
            {detailedProduct?.product_descr ||
              (selectedProduct as any).product_description ||
              'Designed for high-volume enterprise creative teams. Weather-sealed magnesium alloy chassis with integrated 8K processing capabilities.'}
          </Text>
        </View>

        <View style={[styles.configureSection, { backgroundColor: theme?.surface || '#FFFFFF' }]}>
          <Text style={[styles.sectionHeading, { color: theme?.onSurface || '#0F172A' }]}>CONFIGURE ORDER</Text>
          <Text style={[styles.label, { color: theme?.outline || '#64748B' }]}>TOTAL QUANTITY (UNITS)</Text>

          <View style={styles.quantityRow}>
            <TouchableOpacity style={[styles.qtyBtn, { borderColor: theme?.outlineVariant || '#E2E8F0' }]} onPress={decrementQuantity}>
              <Text style={[styles.qtyBtnText, { color: theme?.onSurface || '#0F172A' }]}>-</Text>
            </TouchableOpacity>
            <View style={[styles.qtyValueContainer, { borderColor: theme?.outlineVariant || '#E2E8F0' }]}>
              <Text style={[styles.qtyValue, { color: theme?.onSurface || '#0F172A' }]}>{quantity}</Text>
            </View>
            <TouchableOpacity style={[styles.qtyBtn, { borderColor: theme?.outlineVariant || '#E2E8F0' }]} onPress={incrementQuantity}>
              <Text style={[styles.qtyBtnText, { color: theme?.onSurface || '#0F172A' }]}>+</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.moqInfo}>
            <Ionicons name="information-circle-outline" size={16} color={theme?.onSurfaceVariant || '#4A5568'} />
            <Text style={[styles.moqText, { color: theme?.onSurfaceVariant || '#4A5568' }]}>MOQ is {MOQ} units. Orders above 200 units qualify for 5% discount.</Text>
          </View>

          <TouchableOpacity style={styles.checkboxRow} onPress={() => setStandardPackaging(!standardPackaging)} activeOpacity={0.8}>
            <MaterialCommunityIcons name={standardPackaging ? "checkbox-marked-circle" : "circle-outline"} size={22} color={standardPackaging ? (theme?.primary || '#0D3859') : (theme?.outlineVariant || '#CBD5E1')} />
            <Text style={[styles.checkboxLabel, { color: theme?.onSurfaceVariant || '#334155' }]}>Standard Export Packaging</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.checkboxRow} onPress={() => setEnterpriseWarranty(!enterpriseWarranty)} activeOpacity={0.8}>
            <MaterialCommunityIcons name={enterpriseWarranty ? "checkbox-marked-circle" : "circle-outline"} size={22} color={enterpriseWarranty ? (theme?.primary || '#0D3859') : (theme?.outlineVariant || '#CBD5E1')} />
            <Text style={[styles.checkboxLabel, { color: theme?.onSurfaceVariant || '#334155' }]}>Enterprise Warranty (+Br 12/unit)</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.pricingSummary, { backgroundColor: theme?.surfaceContainerHigh || '#F1F5F9' }]}>
          <Text style={[styles.sectionHeading, { color: theme?.onSurface || '#0F172A' }]}>PRICING SUMMARY</Text>

          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: theme?.onSurfaceVariant || '#4A5568' }]}>Units</Text>
            <Text style={[styles.summaryValue, { color: theme?.onSurface || '#0F172A' }]}>{quantity}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: theme?.onSurfaceVariant || '#4A5568' }]}>Unit Price</Text>
            <Text style={[styles.summaryValue, { color: theme?.onSurface || '#0F172A' }]}>Br {unitPrice.toLocaleString()}</Text>
          </View>
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: theme?.onSurfaceVariant || '#4A5568' }]}>Logistics</Text>
            <Text style={[styles.summaryValue, { color: theme?.onSurface || '#0F172A' }]}>Br {logistics.toLocaleString()}</Text>
          </View>

          <View style={[styles.totalRow, { borderTopColor: theme?.outlineVariant || '#E2E8F0' }]}>
            <View>
              <Text style={[styles.totalLabel, { color: theme?.outline || '#64748B' }]}>ESTIMATED TOTAL</Text>
              <Text style={[styles.totalAmount, { color: theme?.primary || '#0D3859' }]}>Br {estimatedTotal.toLocaleString()}</Text>
            </View>
            <Text style={[styles.exclVat, { color: theme?.outline || '#64748B' }]}>EXCL. VAT</Text>
          </View>
        </View>

        <View style={styles.featuresGrid}>
          <View style={styles.featureCardWrap}>
            <View style={[styles.featureCard, { backgroundColor: theme?.surface || '#FFFFFF' }]}>
              <Ionicons name="flash-outline" size={20} color={theme?.primary || '#0D3859'} style={styles.featureIcon} />
              <Text style={[styles.featureTitle, { color: theme?.onSurface || '#0F172A' }]}>Fast Shipping</Text>
              <Text style={[styles.featureText, { color: theme?.outline || '#64748B' }]}>Global air freight within 7-10 days.</Text>
            </View>
          </View>
          <View style={styles.featureCardWrap}>
            <View style={[styles.featureCard, { backgroundColor: theme?.surface || '#FFFFFF' }]}>
              <Ionicons name="shield-checkmark-outline" size={20} color={theme?.primary || '#0D3859'} style={styles.featureIcon} />
              <Text style={[styles.featureTitle, { color: theme?.onSurface || '#0F172A' }]}>Quality Check</Text>
              <Text style={[styles.featureText, { color: theme?.outline || '#64748B' }]}>Inspection report on request.</Text>
            </View>
          </View>
          <View style={styles.featureCardWrap}>
            <View style={[styles.featureCard, { backgroundColor: theme?.surface || '#FFFFFF' }]}>
              <Ionicons name="lock-closed-outline" size={20} color={theme?.primary || '#0D3859'} style={styles.featureIcon} />
              <Text style={[styles.featureTitle, { color: theme?.onSurface || '#0F172A' }]}>Safe Escrow</Text>
              <Text style={[styles.featureText, { color: theme?.outline || '#64748B' }]}>Protected payment release.</Text>
            </View>
          </View>
          <View style={styles.featureCardWrap}>
            <View style={[styles.featureCard, { backgroundColor: theme?.surface || '#FFFFFF' }]}>
              <Ionicons name="headset-outline" size={20} color={theme?.primary || '#0D3859'} style={styles.featureIcon} />
              <Text style={[styles.featureTitle, { color: theme?.onSurface || '#0F172A' }]}>Direct Support</Text>
              <Text style={[styles.featureText, { color: theme?.outline || '#64748B' }]}>Assigned account manager.</Text>
            </View>
          </View>
        </View>

        <View style={{ height: 100 }} />
      </ScrollView>

      <SafeAreaView edges={['bottom']} style={[styles.bottomBar, { backgroundColor: theme?.surface || '#FFFFFF', borderTopColor: theme?.outlineVariant || '#E2E8F0' }]}>
        <View style={styles.bottomBarContent}>
          <TouchableOpacity style={[styles.contactBtn, { borderColor: theme?.outlineVariant || '#CBD5E1' }]} onPress={triggerCallSupport}>
            <Ionicons name="chatbubble-ellipses-outline" size={18} color={theme?.onSurface || '#0F172A'} />
            <Text style={[styles.contactBtnText, { color: theme?.onSurface || '#0F172A' }]}>Contact Seller</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.payBtn, { backgroundColor: theme?.primary || '#0D3859' }]} onPress={handlePayNow} disabled={loading}>
            {loading ? <ActivityIndicator color={theme?.onPrimary || '#FFF'} /> : (
              <>
                <Ionicons name="card-outline" size={18} color={theme?.onPrimary || '#FFFFFF'} />
                <Text style={[styles.payBtnText, { color: theme?.onPrimary || '#FFFFFF' }]}>Pay Now</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <Modal visible={showSuccess} animationType="fade" transparent={true}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.pickerModalSheet, { backgroundColor: theme?.surface || '#FFFFFF', padding: 24, alignItems: 'center', height: 'auto', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: Math.max(insets.bottom, 24) }]}>
            <Ionicons name="checkmark-circle" size={54} color="#22C55E" style={{ marginBottom: 14 }} />
            <Text style={{ fontSize: 18, fontWeight: '800', color: theme?.onSurface || '#0F172A', marginBottom: 6 }}>{t('order_successfully_delivered')}</Text>
            <Text style={{ fontSize: 14, color: theme?.outline || '#64748B', textAlign: 'center', marginBottom: 24 }}>
              Your bulk order has been successfully processed.
            </Text>

            <TouchableOpacity
              style={[styles.payBtn, { width: '100%', marginBottom: 12, backgroundColor: '#22C55E', flexDirection: 'row', gap: 8 }]}
              onPress={triggerCallSupport}
              activeOpacity={0.8}
            >
              <Ionicons name="call" size={18} color="#FFFFFF" />
              <Text style={styles.payBtnText}>{t('call_support')} (+251903207244)</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.payBtn, { width: '100%', backgroundColor: theme?.surfaceContainerHigh || '#F1F5F9', borderWidth: 1, borderColor: theme?.outlineVariant || '#E2E8F0' }]}
              onPress={() => {
                setShowSuccess(false);
                goBack();
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.payBtnText, { color: theme?.onSurface || '#0F172A' }]}>{t('close')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showAdvanceSheet} animationType="slide" transparent={true}>
        <View style={styles.modalBackdrop}>
          <SafeAreaView edges={['bottom']} style={[styles.pickerModalSheet, { backgroundColor: theme?.surface || '#FFFFFF', padding: 24, alignItems: 'center', alignSelf: 'stretch', height: 'auto', borderTopLeftRadius: 24, borderTopRightRadius: 24 }]}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: theme?.outlineVariant || '#CBD5E1', marginBottom: 24 }} />
            <Ionicons name="information-circle" size={48} color={theme?.primary || '#0D3859'} style={{ marginBottom: 16 }} />
            <Text style={{ fontSize: 20, fontWeight: '800', color: theme?.onSurface || '#0F172A', marginBottom: 12, textAlign: 'center' }}>
              Advance Payment
            </Text>
            <Text style={{ fontSize: 24, fontWeight: '700', color: theme?.primary || '#0D3859', marginBottom: 16 }}>
              {t('birr')} {(estimatedTotal * 0.25).toLocaleString()}
            </Text>
            <Text style={{ fontSize: 14, color: theme?.outline || '#64748B', textAlign: 'center', marginBottom: 32, lineHeight: 22 }}>
              You will pay this as advance and when the product arrived you will pay the rest of the payment up on delivery if the product is not like what you expected we will refund the total payment .
            </Text>
            
            <TouchableOpacity
              style={[styles.payBtn, { width: '100%', marginBottom: 16, backgroundColor: theme?.primary || '#0D3859' }]}
              onPress={() => {
                setShowAdvanceSheet(false);
                proceedWithOrder();
              }}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? <ActivityIndicator color={theme?.onPrimary || '#FFFFFF'} /> : <Text style={[styles.payBtnText, { color: theme?.onPrimary || '#FFFFFF' }]}>{t('pay_now')}</Text>}
            </TouchableOpacity>
            
            <TouchableOpacity
              onPress={() => setShowAdvanceSheet(false)}
            >
              <Text style={{ fontSize: 14, color: theme?.outline || '#64748B', fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
          </SafeAreaView>
        </View>
      </Modal>

      {showShippingSheet && (
        <ShippingBottomSheet
          onClose={() => {
            setShowShippingSheet(false);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  iconBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A' },
  container: { flex: 1 },
  productImage: { height: 250, resizeMode: 'cover', borderRadius: 16, marginHorizontal: 16, width: Dimensions.get('window').width - 32, marginTop: 16 },
  productInfo: { padding: 20 },
  category: { fontSize: 11, fontWeight: '700', color: '#0D3859', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 },
  title: { fontSize: 24, fontWeight: '800', color: '#0F172A', lineHeight: 30, marginBottom: 12 },
  description: { fontSize: 14, color: '#4A5568', lineHeight: 22 },

  configureSection: { backgroundColor: '#FFFFFF', marginHorizontal: 16, borderRadius: 16, padding: 20, marginBottom: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  sectionHeading: { fontSize: 13, fontWeight: '700', color: '#0F172A', letterSpacing: 1, marginBottom: 16 },
  label: { fontSize: 11, fontWeight: '600', color: '#64748B', marginBottom: 8 },
  quantityRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  qtyBtn: { width: 40, height: 40, borderRadius: 8, borderWidth: 1, borderColor: '#E2E8F0', justifyContent: 'center', alignItems: 'center' },
  qtyBtnText: { fontSize: 20, color: '#0F172A', fontWeight: '500' },
  qtyValueContainer: { flex: 1, height: 40, borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, marginHorizontal: 12, justifyContent: 'center', alignItems: 'center' },
  qtyValue: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  moqInfo: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 20, gap: 8 },
  moqText: { flex: 1, fontSize: 12, color: '#4A5568', lineHeight: 18 },
  checkboxRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 10 },
  checkboxLabel: { fontSize: 14, color: '#334155' },

  pricingSummary: { backgroundColor: '#F1F5F9', marginHorizontal: 16, borderRadius: 16, padding: 20, marginBottom: 16 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  summaryLabel: { fontSize: 14, color: '#4A5568' },
  summaryValue: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 16, paddingTop: 16, borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  totalLabel: { fontSize: 11, fontWeight: '700', color: '#64748B', marginBottom: 4 },
  totalAmount: { fontSize: 28, fontWeight: '800', color: '#0D3859' },
  exclVat: { fontSize: 10, color: '#64748B', marginBottom: 6 },

  featuresGrid: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12 },
  featureCardWrap: { width: '50%', padding: 4 },
  featureCard: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 },
  featureIcon: { marginBottom: 8 },
  featureTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A', marginBottom: 4 },
  featureText: { fontSize: 11, color: '#64748B', lineHeight: 16 },

  bottomBar: { backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  bottomBarContent: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12, gap: 12 },
  contactBtn: { flex: 1, height: 48, borderRadius: 8, borderWidth: 1, borderColor: '#CBD5E1', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  contactBtnText: { fontSize: 14, fontWeight: '600', color: '#0F172A' },
  payBtn: { flex: 1, height: 48, borderRadius: 8, backgroundColor: '#0D3859', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  payBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },

  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.4)', justifyContent: 'flex-end' },
  pickerModalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20 },
});
