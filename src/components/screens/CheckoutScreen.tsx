import ShippingBottomSheet from '@/components/ui/ShippingBottomSheet';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useNavigation } from '@/context/NavigationContext';
import { useShipping } from '@/context/ShippingContext';
import { useTheme } from '@/hooks/use-theme';
import { setPendingRedirect } from '@/lib/authGate';
import { commerceApi } from '@/lib/commerceApi';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform as RNPlatform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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

type DeliveryMethod = 'standard' | 'express';
const SHIPPING_FEES = { standard: 150, express: 375 };

const ETHIOPIAN_LOCATIONS = [
  'Addis Ababa (Bole)', 'Addis Ababa (Kirkos)', 'Addis Ababa (Arada)', 'Addis Ababa (Lideta)',
  'Addis Ababa (Yeka)', 'Addis Ababa (Nifas Silk-Lafto)', 'Addis Ababa (Kolfe Keranio)',
  'Addis Ababa (Gullele)', 'Addis Ababa (Akaki Kality)', 'Addis Ababa (Lemi Kura)',
  'Hawassa', 'Adama', 'Bahir Dar', 'Dire Dawa', 'Gondar', 'Mekelle', 'Dessie', 'Jimma',
  'Harar', 'Shashemene', 'Sodo', 'Arba Minch', 'Hoseana', 'Asella', 'Other'
];

export default function CheckoutScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { selectedProduct, goBack } = useNavigation();
  const { shippingInfo } = useShipping();
  const theme = useTheme() as any;
  const { t } = useLanguage();
  const { isSignedIn, loading: authLoading } = useAuth();

  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('standard');
  const [quantity] = useState(1);
  const [showShippingSheet, setShowShippingSheet] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const { mode, shared_from } = useLocalSearchParams<{ mode?: string; shared_from?: string }>();
  const campusReseller = shared_from === 'campus_campaign';
  const [checkoutMode, setCheckoutMode] = useState<'for_me' | 'resell'>(mode === 'resell' || campusReseller ? 'resell' : 'for_me');
  const [showAdvanceSheet, setShowAdvanceSheet] = useState(false);

  const basePrice = selectedProduct?.product_price || 0;
  const initialCommission = selectedProduct && 'affiliate' in selectedProduct
    ? (selectedProduct as any).affiliate?.current_markup || 200
    : 200;

  const [resellPriceStr, setResellPriceStr] = useState((basePrice + initialCommission).toString());
  const resellPriceNum = parseInt(resellPriceStr.replace(/\D/g, '') || '0', 10);
  const currentCommission = Math.max(0, resellPriceNum - basePrice);

  const [recipientName, setRecipientName] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [recipientArea, setRecipientArea] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('Addis Ababa (Bole)');
  const [customLocation, setCustomLocation] = useState('');
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [currentUsername, setCurrentUsername] = useState<string>('');
  const [currentAffiliatePhone, setCurrentAffiliatePhone] = useState<string>('');

  const [chapaUrl, setChapaUrl] = useState<string | null>(null);
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const [showWebView, setShowWebView] = useState(false);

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
    if (!authLoading && !isSignedIn) {
      const params = new URLSearchParams();
      if (mode) params.set('mode', mode);
      if (shared_from) params.set('shared_from', shared_from);
      const query = params.toString();
      setPendingRedirect(query ? `/checkout?${query}` : '/checkout');
      router.push('/(auth)/login');
    }
  }, [authLoading, isSignedIn, mode, shared_from, router]);

  useEffect(() => {
    if (!shippingInfo && checkoutMode === 'for_me') {
      const t = setTimeout(() => setShowShippingSheet(true), 400);
      return () => clearTimeout(t);
    }
  }, [shippingInfo, checkoutMode]);

  if (!selectedProduct) return null;

  const productPrice = basePrice * quantity;
  const shippingFee = SHIPPING_FEES[deliveryMethod];
  const totalForMe = productPrice;

  const normalizeToLast9Digits = (phone: string) => {
    const digitsOnly = phone.replace(/\D/g, '');
    return digitsOnly.length >= 9 ? digitsOnly.slice(-9) : digitsOnly;
  };

  const proceedWithOrder = async () => {
    try {
      setLoading(true);
      const isOrderingForSelf = checkoutMode === 'for_me';

      let finalPurchaserName = '';
      let finalPurchaserPhone = '';
      let formattedAddressString = '';

      if (isOrderingForSelf) {
        finalPurchaserName = (shippingInfo?.fullName || 'Dantel Customer').trim();
        const rawUserPhone = currentAffiliatePhone || shippingInfo?.phone || '';
        finalPurchaserPhone = rawUserPhone.startsWith('0') ? `+251${rawUserPhone.slice(1)}` : rawUserPhone;
        formattedAddressString = `${shippingInfo?.city || 'Addis Ababa'} (${shippingInfo?.areaName || ''})`.trim();
      } else {
        finalPurchaserName = recipientName.trim();
        const rawRecipientPhone = recipientPhone;
        finalPurchaserPhone = rawRecipientPhone.startsWith('0') ? `+251${rawRecipientPhone.slice(1)}` : rawRecipientPhone;
        const locationText = selectedLocation === 'Other' ? customLocation.trim() : selectedLocation;
        formattedAddressString = `${locationText}, ${recipientArea}`.trim();
      }

      const uid = (typeof auth !== 'undefined' && auth && auth()) ? auth().currentUser?.uid : null;
      if (!uid) {
        alert('Please sign in to continue.');
        return;
      }

      const idempotencyKey = `checkout-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      if (isOrderingForSelf) {
        const city = shippingInfo?.city || 'Addis Ababa';
        const payment = await commerceApi.post<{ id: string; checkout_url: string | null }>('payment/init', {
          kind: 'direct',
          input: {
            product_id: selectedProduct.id,
            quantity,
            shipping: {
              name: finalPurchaserName,
              phone: finalPurchaserPhone,
              address: formattedAddressString || `${city} (${shippingInfo?.areaName || ''})`.trim(),
              city,
              subcity: '',
            },
            delivery_method: deliveryMethod,
            warranty: false,
          },
          idempotency_key: idempotencyKey,
        });
        if (!payment.checkout_url) throw new Error('Payment is being prepared. Please try again in a moment.');
        setPaymentId(payment.id);
        setChapaUrl(payment.checkout_url);
        setShowWebView(true);
      } else {
        await commerceApi.post('order/resell', {
          input: {
            product_id: selectedProduct.id,
            quantity,
            resell_price: resellPriceNum,
            shipping: {
              name: finalPurchaserName,
              phone: finalPurchaserPhone,
              address: formattedAddressString,
              city: selectedLocation === 'Other' ? customLocation.trim() : selectedLocation.split(' (')[0],
              subcity: recipientArea,
            },
            delivery_method: deliveryMethod,
            channel: campusReseller ? 'campus_campaign' : 'order_for_others',
          },
          idempotency_key: idempotencyKey,
        });
        setShowSuccess(true);
      }
    } catch (err: any) {
      const code = String(err?.code || err?.message || '');
      const message = code.includes('insufficient_stock')
        ? 'This product is out of stock right now. Please pick another product.'
        : code.includes('invalid_resell_price')
          ? 'Your resale price must be at least the minimum affiliate markup.'
          : code.includes('product_unavailable')
            ? 'This product is no longer available.'
            : code.includes('sign_in_required')
              ? 'Please sign in to continue.'
              : err?.message || 'Please try again.';
      alert(`Order Processing Failed: ${message}`);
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

  const handlePaymentProcessing = async () => {
    if (checkoutMode === 'for_me') {
      if (!shippingInfo || !shippingInfo.fullName || !shippingInfo.phone) {
        setShowShippingSheet(true);
        return;
      }
    } else {
      if (!recipientName || !recipientPhone || !recipientArea) {
        alert("Please completely fill in the Purchaser details and Specific Area Name.");
        return;
      }
      const userOwnPhoneNormalized = shippingInfo?.phone ? normalizeToLast9Digits(shippingInfo.phone) : '';
      const enteredPurchaserPhoneNormalized = normalizeToLast9Digits(recipientPhone);
      if (userOwnPhoneNormalized && enteredPurchaserPhoneNormalized === userOwnPhoneNormalized) {
        alert("You cannot use your own number for purchaser information.");
        return;
      }
      if (selectedLocation === 'Other' && !customLocation.trim()) {
        alert("Please specify your city or region name in the custom location input.");
        return;
      }
      await proceedWithOrder();
      return;
    }
    setShowAdvanceSheet(true);
  };

  const incrementCommission = () => setResellPriceStr((resellPriceNum + 50).toString());
  const decrementCommission = () => {
    if (resellPriceNum - 50 >= basePrice) setResellPriceStr((resellPriceNum - 50).toString());
    else setResellPriceStr(basePrice.toString());
  };

  const triggerCallSupport = () => {
    Linking.openURL('tel:+251903207244').catch(err => alert("Could not open call channel application."));
  };

  return (
    <KeyboardAvoidingView
      style={[styles.wrapper, { backgroundColor: theme?.background || '#FDFDFD' }]}
      behavior={RNPlatform.OS === 'ios' ? 'padding' : undefined}
    >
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

      {/* Toolbar Container using Top Insets Safety Margins */}
      <View style={[styles.header, { paddingTop: insets.top || 16, backgroundColor: theme?.surface || '#FFFFFF', borderBottomColor: theme?.outlineVariant || '#F1F5F9' }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={22} color={theme?.onSurface || '#0F172A'} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme?.primary || '#0D3859' }]}>{t('checkout')}</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.stepperContainer}>
          <View style={styles.stepItem}>
            <View style={[styles.stepCircle, styles.stepCircleActive]}>
              <View style={styles.stepCircleInner} />
            </View>
            <Text style={[styles.stepText, styles.stepTextActive]}>{t('info')}</Text>
          </View>
          <View style={styles.stepLine} />
          <View style={styles.stepItem}>
            <View style={styles.stepCircle} />
            <Text style={styles.stepText}>{t('review')}</Text>
          </View>
          <View style={styles.stepLine} />
          <View style={styles.stepItem}>
            <View style={styles.stepCircle} />
            <Text style={styles.stepText}>{t('done')}</Text>
          </View>
        </View>

        <View style={[styles.segmentedControl, { backgroundColor: theme?.surfaceContainerHigh || '#F1F5F9' }]}>
          {!campusReseller && (
            <TouchableOpacity
              style={[styles.segmentBtn, checkoutMode === 'for_me' && [styles.segmentBtnActive, { backgroundColor: theme?.surface || '#FFFFFF' }]]}
              onPress={() => setCheckoutMode('for_me')}
              activeOpacity={0.8}
            >
              <Text style={[styles.segmentBtnText, { color: theme?.outline || '#717896' }, checkoutMode === 'for_me' && [styles.segmentBtnTextActive, { color: theme?.primary || '#0D3859' }]]}>{t('for_me')}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={[styles.segmentBtn, campusReseller && { flex: 1 }, checkoutMode === 'resell' && [styles.segmentBtnActive, { backgroundColor: theme?.surface || '#FFFFFF' }]]}
            onPress={() => setCheckoutMode('resell')}
            activeOpacity={0.8}
          >
            <Text style={[styles.segmentBtnText, { color: theme?.outline || '#717896' }, checkoutMode === 'resell' && [styles.segmentBtnTextActive, { color: theme?.primary || '#0D3859' }]]}>{t('resell')}</Text>
          </TouchableOpacity>
        </View>

        {checkoutMode === 'for_me' ? (
          <View style={styles.contentSection}>
            <View style={styles.cardHeader}>
              <Text style={[styles.sectionTitle, { color: theme?.outline || '#718096' }]}>{t('delivery_address')}</Text>
              <TouchableOpacity onPress={() => setShowShippingSheet(true)}>
                <Text style={[styles.editText, { color: theme?.primary || '#0D3859' }]}>{t('edit')}</Text>
              </TouchableOpacity>
            </View>
            <View style={[styles.card, { backgroundColor: theme?.surface || '#FFFFFF', borderColor: theme?.outlineVariant || '#EDF2F7' }]}>
              <Ionicons name="location-outline" size={20} color={theme?.primary || '#0D3859'} style={styles.cardIcon} />
              <View style={styles.cardBody}>
                <Text style={[styles.cardTitle, { color: theme?.onSurface || '#0F172A' }]}>{shippingInfo?.fullName || t('add_shipping_address')}</Text>
                {shippingInfo?.fullName ? (
                  <>
                    <Text style={[styles.cardText, { color: theme?.outline || '#718096' }]}>{shippingInfo?.areaName}</Text>
                    <Text style={[styles.cardText, { color: theme?.outline || '#718096' }]}>{shippingInfo?.city}, Ethiopia</Text>
                  </>
                ) : (
                  <Text style={[styles.cardText, { color: theme?.outline || '#718096' }]}>{t('tap_to_enter_address')}</Text>
                )}
              </View>
            </View>

            {/*  <View style={styles.cardHeader}>
              <Text style={styles.sectionTitle}>{t('payment_method')}</Text>
            </View>
            <View style={[styles.card, { alignItems: 'center' }]}>
              <View style={styles.paymentIconWrapper}>
                <View style={styles.mastercardCircleRed} />
                <View style={styles.mastercardCircleOrange} />
              </View>
              <Text style={[styles.cardTitle, { flex: 1 }]}>{t('chapa_wallet_card')}</Text>
              <Ionicons size={20} color="#0D3859" />
            </View>
        */}
            <Text style={[styles.sectionTitle, { color: theme?.outline || '#718096', marginTop: 24, marginBottom: 12 }]}>{t('order_summary')}</Text>
            <View style={[styles.summaryCard, { backgroundColor: theme?.surface || '#FFFFFF', borderColor: theme?.outlineVariant || '#EDF2F7' }]}>
              <View style={styles.productSummaryRow}>
                <Image source={{ uri: selectedProduct.product_image }} style={[styles.productThumb, { backgroundColor: theme?.outlineVariant || '#EDF2F7' }]} />
                <View style={styles.productSummaryDetails}>
                  <Text style={[styles.productSummaryName, { color: theme?.onSurface || '#0F172A' }]}>{selectedProduct.product_name}</Text>
                  <Text style={[styles.productSummaryMeta, { color: theme?.outline || '#718096' }]}>Qty: {quantity}</Text>
                </View>
                <Text style={[styles.productSummaryPrice, { color: theme?.primary || '#0D3859' }]}>{t('birr')} {basePrice.toLocaleString()}</Text>
              </View>
              <View style={[styles.divider, { backgroundColor: theme?.outlineVariant || '#EDF2F7' }]} />
              <View style={styles.summaryRow}>
                <Text style={[styles.summaryLabel, { color: theme?.onSurfaceVariant || '#334155' }]}>{t('subtotal')}</Text>
                <Text style={[styles.summaryValue, { color: theme?.onSurface || '#0F172A' }]}>{t('birr')} {productPrice.toLocaleString()}</Text>
              </View>
              <View style={[styles.divider, { backgroundColor: theme?.outlineVariant || '#EDF2F7' }]} />
              <View style={styles.summaryRow}>
                <Text style={[styles.totalLabel, { color: theme?.onSurface || '#0F172A' }]}>{t('total')}</Text>
                <Text style={[styles.totalValue, { color: theme?.primary || '#0D3859' }]}>{t('birr')} {totalForMe.toLocaleString()}</Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.contentSection}>
            <View style={[styles.summaryCard, { backgroundColor: theme?.surface || '#FFFFFF', borderColor: theme?.outlineVariant || '#EDF2F7' }]}>
              <View style={styles.productSummaryRow}>
                <Image source={{ uri: selectedProduct.product_image }} style={[styles.productThumb, { backgroundColor: theme?.outlineVariant || '#EDF2F7' }]} />
                <View style={styles.productSummaryDetails}>
                  <Text style={[styles.productSummaryName, { color: theme?.onSurface || '#0F172A' }]}>{selectedProduct.product_name}</Text>
                  <Text style={[styles.productSummaryMeta, { color: theme?.outline || '#718096' }]}>Qty: {quantity}</Text>
                </View>
                <Text style={[styles.productSummaryPrice, { color: theme?.primary || '#0D3859' }]}>{t('birr')} {basePrice.toLocaleString()}</Text>
              </View>
            </View>

            <View style={styles.cardHeader}>
              <Text style={[styles.sectionTitle, { color: theme?.primary || '#0D3859', fontSize: 14 }]}>{t('earnings_setting')}</Text>
              <Text style={[styles.basePriceText, { color: theme?.outline || '#718096' }]}>{t('base')}: {t('birr')} {basePrice.toLocaleString()}</Text>
            </View>
            <View style={[styles.earningsCard, { backgroundColor: theme?.surface || '#FFFFFF', borderColor: theme?.outlineVariant || '#EDF2F7' }]}>
              <Text style={[styles.inputLabel, { color: theme?.onSurface || '#0F172A' }]}>{t('resell_price')}</Text>
              <View style={[styles.resellInputContainer, { borderColor: theme?.outlineVariant || '#CBD5E1' }]}>
                <Text style={[styles.currencySymbol, { color: theme?.primary || '#0D3859' }]}>{t('birr')}</Text>
                <TextInput
                  style={[styles.resellInput, { color: theme?.primary || '#0D3859' }]}
                  value={resellPriceStr}
                  onChangeText={setResellPriceStr}
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.commissionRow}>
                <Text style={[styles.inputLabel, { color: theme?.onSurface || '#0F172A' }]}>{t('your_commission')}</Text>
                <View style={styles.stepperContainerWrapper}>
                  <TouchableOpacity style={[styles.stepperBtn, { borderColor: theme?.outlineVariant || '#CBD5E1', backgroundColor: theme?.surfaceContainerLow || '#F8FAFC' }]} onPress={decrementCommission}>
                    <Ionicons name="remove" size={14} color={theme?.primary || '#0D3859'} />
                  </TouchableOpacity>
                  <Text style={[styles.commissionValue, { color: theme?.primary || '#0D3859' }]}>{t('birr')} {currentCommission.toLocaleString()}</Text>
                  <TouchableOpacity style={[styles.stepperBtn, { borderColor: theme?.outlineVariant || '#CBD5E1', backgroundColor: theme?.surfaceContainerLow || '#F8FAFC' }]} onPress={incrementCommission}>
                    <Ionicons name="add" size={14} color={theme?.primary || '#0D3859'} />
                  </TouchableOpacity>
                </View>
              </View>
              <View style={[styles.divider, { backgroundColor: theme?.outlineVariant || '#EDF2F7' }]} />
              <View style={styles.totalReferralRow}>
                <Text style={[styles.summaryLabel, { color: theme?.onSurfaceVariant || '#334155' }]}>{t('total_customer_price')}</Text>
                <Text style={[styles.totalValue, { color: theme?.primary || '#0D3859' }]}>{t('birr')} {resellPriceNum.toLocaleString()}</Text>
              </View>
            </View>

            <Text style={[styles.sectionTitle, { color: theme?.primary || '#0D3859', fontSize: 14, marginTop: 12, marginBottom: 14 }]}>
              {t('purchaser_information')}
            </Text>

            <View style={styles.formGroup}>
              <Text style={[styles.formLabel, { color: theme?.onSurface || '#0F172A' }]}>{t('purchaser_name')}</Text>
              <TextInput style={[styles.textInput, { borderColor: theme?.outlineVariant || '#EDF2F7', color: theme?.onSurface || '#0F172A', backgroundColor: theme?.surface || '#FFFFFF' }]} placeholder="e.g. Almaz Ayana" placeholderTextColor={theme?.outline || '#A0AEC0'} value={recipientName} onChangeText={setRecipientName} />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.formLabel, { color: theme?.onSurface || '#0F172A' }]}>{t('purchaser_phone')}</Text>
              <TextInput style={[styles.textInput, { borderColor: theme?.outlineVariant || '#EDF2F7', color: theme?.onSurface || '#0F172A', backgroundColor: theme?.surface || '#FFFFFF' }]} placeholder="e.g. 0911234567" placeholderTextColor={theme?.outline || '#A0AEC0'} keyboardType="phone-pad" value={recipientPhone} onChangeText={setRecipientPhone} />
            </View>

            <View style={styles.formGroup}>
              <Text style={[styles.formLabel, { color: theme?.onSurface || '#0F172A' }]}>{t('city_subcity')}</Text>
              <TouchableOpacity
                style={[styles.dropdownSelectorBox, { borderColor: theme?.outlineVariant || '#EDF2F7', backgroundColor: theme?.surface || '#FFFFFF' }]}
                onPress={() => setShowLocationPicker(true)}
                activeOpacity={0.8}
              >
                <Text style={[styles.dropdownSelectorText, { color: theme?.onSurface || '#0F172A' }]}>{selectedLocation}</Text>
                <Ionicons name="chevron-down" size={18} color={theme?.onSurfaceVariant || '#4A5568'} />
              </TouchableOpacity>
            </View>

            {selectedLocation === 'Other' && (
              <View style={styles.formGroup}>
                <Text style={[styles.formLabel, { color: theme?.onSurface || '#0F172A' }]}>{t('specify_city_location_name')}</Text>
                <TextInput
                  style={[styles.textInput, { borderColor: theme?.outlineVariant || '#EDF2F7', color: theme?.onSurface || '#0F172A', backgroundColor: theme?.surface || '#FFFFFF' }]}
                  placeholder="e.g. Bishoftu, Gondar, Nekemte"
                  placeholderTextColor={theme?.outline || '#A0AEC0'}
                  value={customLocation}
                  onChangeText={setCustomLocation}
                />
              </View>
            )}

            <View style={styles.formGroup}>
              <Text style={[styles.formLabel, { color: theme?.onSurface || '#0F172A' }]}>{t('specific_area_name')}</Text>
              <TextInput
                style={[styles.textInput, { borderColor: theme?.outlineVariant || '#EDF2F7', color: theme?.onSurface || '#0F172A', backgroundColor: theme?.surface || '#FFFFFF' }]}
                placeholder="e.g. Near Edna Mall, Atlas, Building 2B"
                placeholderTextColor={theme?.outline || '#A0AEC0'}
                value={recipientArea}
                onChangeText={setRecipientArea}
              />
            </View>
          </View>
        )}
        <View style={{ height: 140 }} />
      </ScrollView>

      <Modal visible={showLocationPicker} animationType="slide" transparent={true}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.pickerModalSheet, { backgroundColor: theme?.surface || '#FFFFFF' }]}>
            <View style={[styles.pickerHeader, { borderBottomColor: theme?.outlineVariant || '#F1F5F9' }]}>
              <Text style={[styles.pickerHeaderTitle, { color: theme?.onSurface || '#0F172A' }]}>{t('select_delivery_location')}</Text>
              <TouchableOpacity onPress={() => setShowLocationPicker(false)}>
                <Ionicons name="close" size={24} color={theme?.onSurface || '#0F172A'} />
              </TouchableOpacity>
            </View>
            <FlatList
              data={ETHIOPIAN_LOCATIONS}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.pickerItem, selectedLocation === item && [styles.pickerItemActive, { backgroundColor: theme?.primaryContainer || '#E0EAFF' }], { borderBottomColor: theme?.outlineVariant || '#F8FAFC' }]}
                  onPress={() => {
                    setSelectedLocation(item);
                    setShowLocationPicker(false);
                  }}
                >
                  <Text style={[styles.pickerItemText, { color: theme?.onSurfaceVariant || '#334155' }, selectedLocation === item && [styles.pickerItemTextActive, { color: theme?.primary || '#0D3859' }]]}>
                    {item}
                  </Text>
                  {selectedLocation === item && <Ionicons name="checkmark" size={18} color={theme?.primary || '#0D3859'} />}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Action Tray Using Dynamic Bottom Screen Padding to Guard Devices with Notches */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16), backgroundColor: theme?.surface || '#FFFFFF', borderTopColor: theme?.outlineVariant || '#E2E8F0' }]}>
        <TouchableOpacity style={[styles.completeBtn, { backgroundColor: theme?.primary || '#0D3859' }]} activeOpacity={0.85} onPress={handlePaymentProcessing} disabled={loading}>
          {loading ? <ActivityIndicator color={theme?.onPrimary || '#FFFFFF'} /> : <Text style={[styles.completeBtnText, { color: theme?.onPrimary || '#FFFFFF' }]}>{checkoutMode === 'for_me' ? t('pay_now') : t('order_now')}</Text>}
        </TouchableOpacity>
      </View>

      <Modal visible={showSuccess} animationType="fade" transparent={true}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.pickerModalSheet, { backgroundColor: theme?.surface || '#FFFFFF', padding: 24, alignItems: 'center', height: 'auto', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: Math.max(insets.bottom, 24) }]}>
            <Ionicons name="checkmark-circle" size={54} color="#22C55E" style={{ marginBottom: 14 }} />
            <Text style={{ fontSize: 18, fontWeight: '800', color: theme?.onSurface || '#0F172A', marginBottom: 6 }}>{t('order_successfully_delivered')}</Text>
            <Text style={{ fontSize: 14, color: theme?.outline || '#64748B', textAlign: 'center', marginBottom: 24 }}>
              {t('security_disclaimer')}
            </Text>

            <TouchableOpacity
              style={[styles.completeBtn, { width: '100%', marginBottom: 12, backgroundColor: '#22C55E', flexDirection: 'row', gap: 8 }]}
              onPress={triggerCallSupport}
              activeOpacity={0.8}
            >
              <Ionicons name="call" size={18} color="#FFFFFF" />
              <Text style={styles.completeBtnText}>{t('call_support')} (+251903207244)</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.completeBtn, { width: '100%', backgroundColor: theme?.surfaceContainerHigh || '#F1F5F9', borderWidth: 1, borderColor: theme?.outlineVariant || '#E2E8F0' }]}
              onPress={() => {
                setShowSuccess(false);
                goBack();
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.completeBtnText, { color: theme?.onSurface || '#0F172A' }]}>{t('close')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showAdvanceSheet} animationType="slide" transparent={true}>
        <View style={styles.modalBackdrop}>
          <SafeAreaView edges={['bottom']} style={[styles.pickerModalSheet, { backgroundColor: theme?.surface || '#FFFFFF', padding: 24, alignItems: 'center', height: 'auto', borderTopLeftRadius: 24, borderTopRightRadius: 24 }]}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: theme?.outlineVariant || '#CBD5E1', marginBottom: 24 }} />
            <Ionicons name="information-circle" size={48} color={theme?.primary || '#0D3859'} style={{ marginBottom: 16 }} />
            <Text style={{ fontSize: 20, fontWeight: '800', color: theme?.onSurface || '#0F172A', marginBottom: 12, textAlign: 'center' }}>
              Advance Payment
            </Text>
            <Text style={{ fontSize: 24, fontWeight: '700', color: theme?.primary || '#0D3859', marginBottom: 16 }}>
              {t('birr')} {(totalForMe * 0.25).toLocaleString()}
            </Text>
            <Text style={{ fontSize: 14, color: theme?.outline || '#64748B', textAlign: 'center', marginBottom: 32, lineHeight: 22 }}>
              You will pay this as advance and when the product arrived you will pay the rest of the payment up on delivery if the product is not like what you expected we will refund the total payment .
            </Text>
            
            <TouchableOpacity
              style={[styles.completeBtn, { width: '100%', backgroundColor: theme?.primary || '#0D3859' }]}
              onPress={() => {
                setShowAdvanceSheet(false);
                proceedWithOrder();
              }}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? <ActivityIndicator color={theme?.onPrimary || '#FFFFFF'} /> : <Text style={[styles.completeBtnText, { color: theme?.onPrimary || '#FFFFFF' }]}>{t('pay_now')}</Text>}
            </TouchableOpacity>
            
            <TouchableOpacity
              style={{ marginTop: 16 }}
              onPress={() => setShowAdvanceSheet(false)}
            >
              <Text style={{ fontSize: 14, color: theme?.outline || '#64748B', fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
          </SafeAreaView>
        </View>
      </Modal>

      {showShippingSheet && <ShippingBottomSheet onClose={() => setShowShippingSheet(false)} />}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1, backgroundColor: '#FDFDFD' },
  container: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 16, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 20, fontWeight: '800', color: '#0D3859', letterSpacing: 1.5, textAlign: 'center' },
  stepperContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 40, marginTop: 16, marginBottom: 24 },
  stepItem: { alignItems: 'center' },
  stepCircle: { width: 16, height: 16, borderRadius: 8, backgroundColor: '#E2E8F0', justifyContent: 'center', alignItems: 'center', marginBottom: 4 },
  stepCircleActive: { backgroundColor: '#E2E8F0' },
  stepCircleInner: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#0D3859' },
  stepLine: { flex: 1, height: 2, backgroundColor: '#E2E8F0', marginHorizontal: 8, marginTop: -16 },
  stepText: { fontSize: 12, color: '#718096', fontWeight: '500' },
  stepTextActive: { color: '#0D3859', fontWeight: '700' },
  segmentedControl: { flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 12, marginHorizontal: 20, padding: 4, marginBottom: 24 },
  segmentBtn: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: 8 },
  segmentBtnActive: { backgroundColor: '#FFFFFF' },
  segmentBtnText: { fontSize: 14, fontWeight: '600', color: '#718096' },
  segmentBtnTextActive: { color: '#0D3859', fontWeight: '700' },
  contentSection: { paddingHorizontal: 20 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, marginTop: 8 },
  sectionTitle: { fontSize: 11, fontWeight: '700', color: '#718096', letterSpacing: 1.1 },
  editText: { fontSize: 14, fontWeight: '600', color: '#0D3859' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#EDF2F7', marginBottom: 20 },
  cardIcon: { marginRight: 12 },
  cardBody: { flex: 1 },
  cardTitle: { fontSize: 15, fontWeight: '600', color: '#0F172A', marginBottom: 4 },
  cardText: { fontSize: 14, color: '#718096' },
  paymentIconWrapper: { width: 36, height: 24, backgroundColor: '#F1F5F9', borderRadius: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  mastercardCircleRed: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#eb001b', marginRight: -4, zIndex: 2 },
  mastercardCircleOrange: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#FF8A34', zIndex: 1 },
  summaryCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#EDF2F7', marginBottom: 20 },
  productSummaryRow: { flexDirection: 'row', alignItems: 'center' },
  productThumb: { width: 48, height: 48, borderRadius: 8, backgroundColor: '#EDF2F7' },
  productSummaryDetails: { flex: 1, marginLeft: 12 },
  productSummaryName: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  productSummaryMeta: { fontSize: 13, color: '#718096', marginTop: 4 },
  productSummaryPrice: { fontSize: 15, fontWeight: '700', color: '#0D3859' },
  divider: { height: 1, backgroundColor: '#EDF2F7', marginVertical: 16 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  summaryLabel: { fontSize: 14, color: '#334155' },
  summaryValue: { fontSize: 14, color: '#0F172A', fontWeight: '600' },
  totalLabel: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  totalValue: { fontSize: 18, fontWeight: '800', color: '#0D3859' },
  basePriceText: { fontSize: 12, fontWeight: '600', color: '#718096' },
  earningsCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 16, borderWidth: 1, borderColor: '#EDF2F7', marginBottom: 24 },
  inputLabel: { fontSize: 13, fontWeight: '600', color: '#0F172A', marginBottom: 8 },
  resellInputContainer: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: '#CBD5E1', borderRadius: 8, paddingHorizontal: 12, height: 48, marginBottom: 20 },
  currencySymbol: { fontSize: 16, fontWeight: '700', color: '#0D3859', marginRight: 4 },
  resellInput: { flex: 1, fontSize: 16, fontWeight: '700', color: '#0D3859' },
  commissionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepperContainerWrapper: { flexDirection: 'row', alignItems: 'center' },
  stepperBtn: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: '#CBD5E1', justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC' },
  commissionValue: { fontSize: 16, fontWeight: '700', color: '#0D3859', marginHorizontal: 12 },
  totalReferralRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  formGroup: { marginBottom: 16 },
  formLabel: { fontSize: 13, fontWeight: '600', color: '#0F172A', marginBottom: 8 },
  textInput: { borderWidth: 1, borderColor: '#EDF2F7', borderRadius: 8, height: 48, paddingHorizontal: 12, fontSize: 14, color: '#0F172A', backgroundColor: '#FFFFFF' },
  dropdownSelectorBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: '#EDF2F7', borderRadius: 8, height: 48, paddingHorizontal: 12, backgroundColor: '#FFFFFF' },
  dropdownSelectorText: { fontSize: 14, color: '#0F172A', fontWeight: '500' },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.4)', justifyContent: 'flex-end' },
  pickerModalSheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '60%' },
  pickerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderColor: '#F1F5F9' },
  pickerHeaderTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
  pickerItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 20, borderBottomWidth: 1, borderBottomColor: '#F8FAFC' },
  pickerItemActive: { backgroundColor: '#E0EAFF' },
  pickerItemText: { fontSize: 14, color: '#334155' },
  pickerItemTextActive: { color: '#0D3859', fontWeight: '700' },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 20, paddingTop: 16, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderColor: '#E2E8F0' },
  completeBtn: { backgroundColor: '#0D3859', borderRadius: 24, height: 48, alignItems: 'center', justifyContent: 'center' },
  completeBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});