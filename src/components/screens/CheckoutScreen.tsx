import ShippingBottomSheet from '@/components/ui/ShippingBottomSheet';
import { useLanguage } from '@/context/LanguageContext';
import { useNavigation } from '@/context/NavigationContext';
import { useShipping } from '@/context/ShippingContext';
import { supabase } from '@/lib/supabaseClient';
import { Ionicons } from '@expo/vector-icons';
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
  auth = require('@react-native-firebase/auth').default;
  firestore = require('@react-native-firebase/firestore').default;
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
  const { selectedProduct, goBack } = useNavigation();
  const { shippingInfo } = useShipping();
  const { t } = useLanguage();

  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('standard');
  const [quantity] = useState(1);
  const [showShippingSheet, setShowShippingSheet] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checkoutMode, setCheckoutMode] = useState<'for_me' | 'resell'>('for_me');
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
  const [showWebView, setShowWebView] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const fetchUserData = async () => {
      if (RNPlatform.OS === 'web' || !auth) return;
      const uid = auth().currentUser?.uid;
      if (uid) {
        try {
          const userDoc = await firestore().collection('users').doc(uid).get();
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

      const shippingAddressObject = {
        address: formattedAddressString
      };

      const productCommissionValue = isOrderingForSelf ? null : currentCommission.toFixed(2);
      const affiliateNameValue = isOrderingForSelf ? null : (currentUsername || 'Unknown');
      const affiliatePhoneValue = isOrderingForSelf ? null : (currentAffiliatePhone || 'N/A');
      const sharedFromTag = isOrderingForSelf ? 'in_app_order' : 'order_for_others';

      const calculatedSubtotal = basePrice * quantity;
      const parsedTotalAmount = isOrderingForSelf ? (basePrice * quantity) : (resellPriceNum * quantity + SHIPPING_FEES.standard);
      const advancePaymentAmount = parsedTotalAmount * 0.25;

      const timestamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const randomSeed = Math.floor(1000 + Math.random() * 9000);
      const generatedOrderNumber = `ORD-${timestamp}-${randomSeed}`;
      const generatedTxRef = `TX-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;

      const uid = (typeof auth !== 'undefined' && auth && auth()) ? auth().currentUser?.uid : null;

      const { error: dbError } = await supabase
        .from('orders')
        .insert([
          {
            order_number: generatedOrderNumber,
            client_id: uid || null,
            status: 'pending',
            subtotal: calculatedSubtotal.toFixed(2),
            tax_amount: '0.00',
            shipping_amount: SHIPPING_FEES.standard.toFixed(2),
            discount_amount: '0.00',
            total_amount: parsedTotalAmount.toFixed(2),
            shipping_address: shippingAddressObject,
            purchaser_address: shippingAddressObject,
            shared_from: sharedFromTag,
            tx_ref: generatedTxRef,
            dantel_profit: '0.00',
            product_commission: productCommissionValue,
            product_price: basePrice.toFixed(2),
            affiliate_name: affiliateNameValue,
            affiliate_phone_number: affiliatePhoneValue,
            product_id: selectedProduct.id,
            product_image: selectedProduct.product_image || '',
            quantity: quantity.toString(),
            purchaser_name: finalPurchaserName,
            purchaser_phone_number: finalPurchaserPhone,
            data_source: 'supabase'
          }
        ]);

      if (dbError) {
        console.error("Database schema alignment exception details:", dbError);
        throw dbError;
      }

      if (isOrderingForSelf) {
        const nameParts = finalPurchaserName.split(/\s+/);
        const firstNamePayload = nameParts[0] || 'Dantel';
        const lastNamePayload = nameParts.slice(1).join(' ') || 'Customer';
        const userEmail = (typeof auth !== 'undefined' && auth && auth()) ? auth().currentUser?.email : 'customer@dantel.org';

        const response = await fetch('https://api.chapa.co/v1/transaction/initialize', {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer CHASECK-37vDeE44xN4ArCAy4Ugsdzp3TP8EdO9q',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: advancePaymentAmount.toFixed(2),
            currency: 'ETB',
            email: userEmail || 'customer@dantel.org',
            first_name: firstNamePayload,
            last_name: lastNamePayload,
            tx_ref: generatedTxRef,
            return_url: 'https://dantel.org/confimedpayment',
            customization: {
              title: selectedProduct.product_name.substring(0, 16),
              description: 'Dantel App Direct Checkout'
            }
          }),
        });

        const resData = await response.json();
        if (resData.status === 'success' && resData.data?.checkout_url) {
          setChapaUrl(resData.data.checkout_url);
          setShowWebView(true);
        } else {
          alert('Gateway Error: ' + (resData.message || 'Payment initialization failure'));
        }
      } else {
        setShowSuccess(true);
      }
    } catch (err: any) {
      alert(`Order Processing Failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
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
      style={styles.wrapper}
      behavior={RNPlatform.OS === 'ios' ? 'padding' : undefined}
    >
      <Modal visible={showWebView} animationType="slide">
        <SafeAreaView style={{ flex: 1 }}>
          <View style={{ height: 50, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 15 }}>
            <TouchableOpacity onPress={() => setShowWebView(false)}>
              <Text style={{ fontWeight: 'bold' }}>Close</Text>
            </TouchableOpacity>
          </View>
          {chapaUrl && (
            <WebView
              source={{ uri: chapaUrl }}
              onNavigationStateChange={(nav) => {
                if (nav.url.includes('confimedpayment')) {
                  setShowWebView(false);
                  setShowSuccess(true);
                }
              }}
            />
          )}
        </SafeAreaView>
      </Modal>

      {/* Toolbar Container using Top Insets Safety Margins */}
      <View style={[styles.header, { paddingTop: insets.top || 16 }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => goBack()} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={22} color="#0F172A" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('checkout')}</Text>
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

        <View style={styles.segmentedControl}>
          <TouchableOpacity
            style={[styles.segmentBtn, checkoutMode === 'for_me' && styles.segmentBtnActive]}
            onPress={() => setCheckoutMode('for_me')}
            activeOpacity={0.8}
          >
            <Text style={[styles.segmentBtnText, checkoutMode === 'for_me' && styles.segmentBtnTextActive]}>{t('for_me')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.segmentBtn, checkoutMode === 'resell' && styles.segmentBtnActive]}
            onPress={() => setCheckoutMode('resell')}
            activeOpacity={0.8}
          >
            <Text style={[styles.segmentBtnText, checkoutMode === 'resell' && styles.segmentBtnTextActive]}>{t('resell')}</Text>
          </TouchableOpacity>
        </View>

        {checkoutMode === 'for_me' ? (
          <View style={styles.contentSection}>
            <View style={styles.cardHeader}>
              <Text style={styles.sectionTitle}>{t('delivery_address')}</Text>
              <TouchableOpacity onPress={() => setShowShippingSheet(true)}>
                <Text style={styles.editText}>{t('edit')}</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.card}>
              <Ionicons name="location-outline" size={20} color="#0D3859" style={styles.cardIcon} />
              <View style={styles.cardBody}>
                <Text style={styles.cardTitle}>{shippingInfo?.fullName || t('add_shipping_address')}</Text>
                {shippingInfo?.fullName ? (
                  <>
                    <Text style={styles.cardText}>{shippingInfo?.areaName}</Text>
                    <Text style={styles.cardText}>{shippingInfo?.city}, Ethiopia</Text>
                  </>
                ) : (
                  <Text style={styles.cardText}>{t('tap_to_enter_address')}</Text>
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
            <Text style={[styles.sectionTitle, { marginTop: 24, marginBottom: 12 }]}>{t('order_summary')}</Text>
            <View style={styles.summaryCard}>
              <View style={styles.productSummaryRow}>
                <Image source={{ uri: selectedProduct.product_image }} style={styles.productThumb} />
                <View style={styles.productSummaryDetails}>
                  <Text style={styles.productSummaryName}>{selectedProduct.product_name}</Text>
                  <Text style={styles.productSummaryMeta}>Qty: {quantity}</Text>
                </View>
                <Text style={styles.productSummaryPrice}>{t('birr')} {basePrice.toLocaleString()}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>{t('subtotal')}</Text>
                <Text style={styles.summaryValue}>{t('birr')} {productPrice.toLocaleString()}</Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.summaryRow}>
                <Text style={styles.totalLabel}>{t('total')}</Text>
                <Text style={styles.totalValue}>{t('birr')} {totalForMe.toLocaleString()}</Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.contentSection}>
            <View style={styles.summaryCard}>
              <View style={styles.productSummaryRow}>
                <Image source={{ uri: selectedProduct.product_image }} style={styles.productThumb} />
                <View style={styles.productSummaryDetails}>
                  <Text style={styles.productSummaryName}>{selectedProduct.product_name}</Text>
                  <Text style={styles.productSummaryMeta}>Qty: {quantity}</Text>
                </View>
                <Text style={styles.productSummaryPrice}>{t('birr')} {basePrice.toLocaleString()}</Text>
              </View>
            </View>

            <View style={styles.cardHeader}>
              <Text style={[styles.sectionTitle, { color: '#0D3859', fontSize: 14 }]}>{t('earnings_setting')}</Text>
              <Text style={styles.basePriceText}>{t('base')}: {t('birr')} {basePrice.toLocaleString()}</Text>
            </View>
            <View style={styles.earningsCard}>
              <Text style={styles.inputLabel}>{t('resell_price')}</Text>
              <View style={styles.resellInputContainer}>
                <Text style={styles.currencySymbol}>{t('birr')}</Text>
                <TextInput
                  style={styles.resellInput}
                  value={resellPriceStr}
                  onChangeText={setResellPriceStr}
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.commissionRow}>
                <Text style={styles.inputLabel}>{t('your_commission')}</Text>
                <View style={styles.stepperContainerWrapper}>
                  <TouchableOpacity style={styles.stepperBtn} onPress={decrementCommission}>
                    <Ionicons name="remove" size={14} color="#0D3859" />
                  </TouchableOpacity>
                  <Text style={styles.commissionValue}>{t('birr')} {currentCommission.toLocaleString()}</Text>
                  <TouchableOpacity style={styles.stepperBtn} onPress={incrementCommission}>
                    <Ionicons name="add" size={14} color="#0D3859" />
                  </TouchableOpacity>
                </View>
              </View>
              <View style={styles.divider} />
              <View style={styles.totalReferralRow}>
                <Text style={styles.summaryLabel}>{t('total_customer_price')}</Text>
                <Text style={styles.totalValue}>{t('birr')} {resellPriceNum.toLocaleString()}</Text>
              </View>
            </View>

            <Text style={[styles.sectionTitle, { color: '#0D3859', fontSize: 14, marginTop: 12, marginBottom: 14 }]}>
              {t('purchaser_information')}
            </Text>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>{t('purchaser_name')}</Text>
              <TextInput style={styles.textInput} placeholder="e.g. Almaz Ayana" placeholderTextColor="#A0AEC0" value={recipientName} onChangeText={setRecipientName} />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>{t('purchaser_phone')}</Text>
              <TextInput style={styles.textInput} placeholder="e.g. 0911234567" placeholderTextColor="#A0AEC0" keyboardType="phone-pad" value={recipientPhone} onChangeText={setRecipientPhone} />
            </View>

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>{t('city_subcity')}</Text>
              <TouchableOpacity
                style={styles.dropdownSelectorBox}
                onPress={() => setShowLocationPicker(true)}
                activeOpacity={0.8}
              >
                <Text style={styles.dropdownSelectorText}>{selectedLocation}</Text>
                <Ionicons name="chevron-down" size={18} color="#4A5568" />
              </TouchableOpacity>
            </View>

            {selectedLocation === 'Other' && (
              <View style={styles.formGroup}>
                <Text style={styles.formLabel}>{t('specify_city_location_name')}</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="e.g. Bishoftu, Gondar, Nekemte"
                  placeholderTextColor="#A0AEC0"
                  value={customLocation}
                  onChangeText={setCustomLocation}
                />
              </View>
            )}

            <View style={styles.formGroup}>
              <Text style={styles.formLabel}>{t('specific_area_name')}</Text>
              <TextInput
                style={styles.textInput}
                placeholder="e.g. Near Edna Mall, Atlas, Building 2B"
                placeholderTextColor="#A0AEC0"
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
          <View style={styles.pickerModalSheet}>
            <View style={styles.pickerHeader}>
              <Text style={styles.pickerHeaderTitle}>{t('select_delivery_location')}</Text>
              <TouchableOpacity onPress={() => setShowLocationPicker(false)}>
                <Ionicons name="close" size={24} color="#0F172A" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={ETHIOPIAN_LOCATIONS}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.pickerItem, selectedLocation === item && styles.pickerItemActive]}
                  onPress={() => {
                    setSelectedLocation(item);
                    setShowLocationPicker(false);
                  }}
                >
                  <Text style={[styles.pickerItemText, selectedLocation === item && styles.pickerItemTextActive]}>
                    {item}
                  </Text>
                  {selectedLocation === item && <Ionicons name="checkmark" size={18} color="#0D3859" />}
                </TouchableOpacity>
              )}
            />
          </View>
        </View>
      </Modal>

      {/* Action Tray Using Dynamic Bottom Screen Padding to Guard Devices with Notches */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16) }]}>
        <TouchableOpacity style={styles.completeBtn} activeOpacity={0.85} onPress={handlePaymentProcessing} disabled={loading}>
          {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.completeBtnText}>{checkoutMode === 'for_me' ? t('pay_now') : t('order_now')}</Text>}
        </TouchableOpacity>
      </View>

      <Modal visible={showSuccess} animationType="fade" transparent={true}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.pickerModalSheet, { padding: 24, alignItems: 'center', height: 'auto', borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: Math.max(insets.bottom, 24) }]}>
            <Ionicons name="checkmark-circle" size={54} color="#22C55E" style={{ marginBottom: 14 }} />
            <Text style={{ fontSize: 18, fontWeight: '800', color: '#0F172A', marginBottom: 6 }}>{t('order_successfully_delivered')}</Text>
            <Text style={{ fontSize: 14, color: '#64748B', textAlign: 'center', marginBottom: 24 }}>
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
              style={[styles.completeBtn, { width: '100%', backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' }]}
              onPress={() => {
                setShowSuccess(false);
                goBack();
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.completeBtnText, { color: '#0F172A' }]}>{t('close')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showAdvanceSheet} animationType="slide" transparent={true}>
        <View style={styles.modalBackdrop}>
          <SafeAreaView edges={['bottom']} style={[styles.pickerModalSheet, { padding: 24, alignItems: 'center', height: 'auto', borderTopLeftRadius: 24, borderTopRightRadius: 24 }]}>
            <View style={{ width: 40, height: 4, borderRadius: 2, backgroundColor: '#CBD5E1', marginBottom: 24 }} />
            <Ionicons name="information-circle" size={48} color="#0D3859" style={{ marginBottom: 16 }} />
            <Text style={{ fontSize: 20, fontWeight: '800', color: '#0F172A', marginBottom: 12, textAlign: 'center' }}>
              Advance Payment
            </Text>
            <Text style={{ fontSize: 24, fontWeight: '700', color: '#0D3859', marginBottom: 16 }}>
              {t('birr')} {(totalForMe * 0.25).toLocaleString()}
            </Text>
            <Text style={{ fontSize: 14, color: '#64748B', textAlign: 'center', marginBottom: 32, lineHeight: 22 }}>
              You will pay this as advance and when the product arrived you will pay the rest of the payment up on delivery if the product is not like what you expected we will refund the total payment .
            </Text>
            
            <TouchableOpacity
              style={[styles.completeBtn, { width: '100%' }]}
              onPress={() => {
                setShowAdvanceSheet(false);
                proceedWithOrder();
              }}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.completeBtnText}>{t('pay_now')}</Text>}
            </TouchableOpacity>
            
            <TouchableOpacity
              style={{ marginTop: 16 }}
              onPress={() => setShowAdvanceSheet(false)}
            >
              <Text style={{ fontSize: 14, color: '#64748B', fontWeight: '600' }}>Cancel</Text>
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
  mastercardCircleOrange: { width: 12, height: 12, borderRadius: 6, backgroundColor: '#f79e1b', zIndex: 1 },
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
  pickerItemActive: { backgroundColor: '#F0F7FF' },
  pickerItemText: { fontSize: 14, color: '#334155' },
  pickerItemTextActive: { color: '#0D3859', fontWeight: '700' },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 20, paddingTop: 16, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderColor: '#E2E8F0' },
  completeBtn: { backgroundColor: '#0D3859', borderRadius: 24, height: 48, alignItems: 'center', justifyContent: 'center' },
  completeBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});