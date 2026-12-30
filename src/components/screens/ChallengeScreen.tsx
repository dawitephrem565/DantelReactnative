import { Shapes, Spacing, Typography } from '@/constants/theme';
import { ADDIS_SUBCITIES, ETHIOPIAN_CITIES } from '@/constants/locations';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { useNavigation } from '@/context/NavigationContext';
import { useTheme } from '@/hooks/use-theme';
import { supabase } from '@/lib/supabaseClient';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ShareBottomSheet } from '../ui/ShareBottomSheet';

const API_BASE = 'https://dantel.org/mobileapi/newproductapi?from=challenge';
const PAGE_LIMIT = 10;

const GOAL_CARDS = [
  { id: 'house_rent', icon: 'home-outline', title: 'House Rent', subtitle: 'Annual stability' },
  { id: 'food', icon: 'cart-outline', title: 'Food & Groceries', subtitle: 'Monthly sustain' },
  { id: 'school_fees', icon: 'school-outline', title: 'School Fees', subtitle: 'Future investment' },
  { id: 'transport', icon: 'car-outline', title: 'Transport', subtitle: 'Commute stability' },
];

interface CustomSliderProps {
  min: number;
  max: number;
  value: number;
  onValueChange: (val: number) => void;
  theme: any;
}

const CustomSlider = ({ min, max, value, onValueChange, theme }: CustomSliderProps) => {
  const [width, setWidth] = useState(0);

  const handleTouch = (evt: any) => {
    if (width === 0) return;
    const x = evt.nativeEvent.locationX;
    let percent = x / width;
    if (percent < 0) percent = 0;
    if (percent > 1) percent = 1;
    onValueChange(Math.round(min + percent * (max - min)));
  };

  const percentage = Math.max(0, Math.min(1, (value - min) / (max - min)));

  return (
    <View
      style={styles.sliderWrapper}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderMove={handleTouch}
      onResponderGrant={handleTouch}
    >
      <View pointerEvents="none" style={[styles.sliderTrack, { backgroundColor: theme?.surfaceContainerHighest || '#e2e2e5' }]}>
        <View style={[styles.sliderFill, { width: `${percentage * 100}%`, backgroundColor: theme?.primary || '#155EEF' }]} />
      </View>
      <View
        pointerEvents="none"
        style={[
          styles.sliderThumb,
          {
            left: width * percentage - 14,
            backgroundColor: theme?.primary || '#155EEF',
          }
        ]}
      />
    </View>
  );
};

export default function ChallengeScreen() {
  const { user } = useAuth();
  const theme = useTheme() as any;
  const { navigateTo } = useNavigation();
  const { t } = useLanguage();
  const [loading, setLoading] = useState(true);

  const scrollRef = useRef<ScrollView>(null);

  const [selectedGoal, setSelectedGoal] = useState<string | null>(null);
  const [targetAmount, setTargetAmount] = useState<number>(0);
  const [joiningLoader, setJoiningLoader] = useState(false);

  const [activeGoal, setActiveGoal] = useState<any>(null);
  const [recommendedProducts, setRecommendedProducts] = useState<any[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const isFetching = useRef(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [favorites, setFavorites] = useState<{ [key: string]: boolean }>({});

  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [purchaserName, setPurchaserName] = useState('');
  const [purchaserPhone, setPurchaserPhone] = useState('');
  const [selectedCity, setSelectedCity] = useState<any>(null);
  const [selectedSubCity, setSelectedSubCity] = useState<any>(null);
  const [specificAddress, setSpecificAddress] = useState('');
  const [dropdownType, setDropdownType] = useState<'city' | 'subcity' | null>(null);
  const [infoConfirmed, setInfoConfirmed] = useState(false);
  const [orderLoading, setOrderLoading] = useState(false);
  const [shareSheetVisible, setShareSheetVisible] = useState(false);

  const [showSuccessSheet, setShowSuccessSheet] = useState(false);
  const [lastSavedOrder, setLastSavedOrder] = useState<any>(null);

  useEffect(() => {
    if (user?.uid) {
      checkActiveGoal();
    } else {
      setLoading(false);
    }
  }, [user]);

  const checkActiveGoal = async () => {
    if (!user?.uid) return;
    try {
      setLoading(true);
      const { data: goalData } = await supabase
        .from('goals')
        .select('*')
        .eq('user_id', user.uid)
        .maybeSingle();

      if (goalData) {
        await fetchGoalProgress(user.uid);
        await fetchRecommendedProducts(0, true);
      } else {
        setActiveGoal(null);
      }
    } catch (err: any) {
      console.log('Error parsing active goal:', err.message);
      setActiveGoal(null);
    } finally {
      setLoading(false);
    }
  };

  const fetchGoalProgress = async (uid: string) => {
    try {
      const { data } = await supabase
        .from('v_user_goal_progress')
        .select('*')
        .eq('user_id', uid)
        .maybeSingle();

      if (data) {
        setActiveGoal({
          ...data,
          target_amount: Number(data.target_amount || 0),
          earned_amount: Number(data.earned_amount || 0),
          orders_sold: Number(data.orders_sold || 0),
          progress_percent: Number(data.progress_percent || 0),
        });
      } else {
        const { data: fallbackData } = await supabase
          .from('goals')
          .select('*')
          .eq('user_id', uid)
          .maybeSingle();

        if (fallbackData) {
          const targetAmt = Number(fallbackData.target_amount || 0);
          const earnedAmt = Number(fallbackData.earned_amount || 0);
          const derivedPercent = targetAmt > 0 ? (earnedAmt / targetAmt) * 100 : 0;

          setActiveGoal({
            ...fallbackData,
            target_amount: targetAmt,
            earned_amount: earnedAmt,
            orders_sold: Number(fallbackData.orders_sold || 0),
            progress_percent: Number(fallbackData.progress_percent || derivedPercent),
            status: fallbackData.status || 'active'
          });
        }
      }
    } catch (err: any) {
      console.log('Error fetching goal progress view:', err.message);
    }
  };

  const fetchRecommendedProducts = useCallback(async (pageNum: number, replace = false) => {
    if (isFetching.current) return;
    isFetching.current = true;

    try {
      const url = `${API_BASE}&page=${pageNum}&limit=${PAGE_LIMIT}&select=*&order=created_at.desc`;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 7500);

      const response = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (!response.ok) throw new Error(`HTTP error: ${response.status}`);

      const data = await response.json();
      const rawProducts: any[] = Array.isArray(data)
        ? data
        : (data.selection_search_product || []);

      const formattedProducts = rawProducts.map((item: any) => ({
        id: String(item.id || item.product_id),
        product_name: item.product_name || 'Premium Item',
        product_category: item.product_category || 'COLLECTION',
        product_price: Number(item.product_price || 0),
        commission: Number(item.affiliate?.current_markup || item.commission || 0),
        product_image: item.product_image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600',
        description: item.description || item.product_description || item.product_descr || 'No product description available.'
      }));

      if (replace) {
        setRecommendedProducts(formattedProducts);
      } else {
        setRecommendedProducts((prev) => {
          const safePrev = Array.isArray(prev) ? prev : [];
          const existingIds = new Set(safePrev.map((p) => p?.id).filter(Boolean));
          const newItems = formattedProducts.filter((p) => p.id && !existingIds.has(p.id));
          return [...safePrev, ...newItems];
        });
      }

      setHasMore(rawProducts.length === PAGE_LIMIT);
    } catch (err: any) {
      console.log('Error fetching challenge products:', err.message);
      if (replace) setRecommendedProducts([]);
    } finally {
      isFetching.current = false;
    }
  }, []);

  const handleLoadMore = () => {
    if (!isFetching.current && hasMore) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchRecommendedProducts(nextPage, false);
    }
  };

  const handleGoalSelection = (id: string) => {
    setSelectedGoal(id);
    setTimeout(() => {
      scrollRef.current?.scrollTo({ y: 340, animated: true });
    }, 60);
  };

  const handleStartChallenge = async () => {
    if (!selectedGoal || !user?.uid) {
      alert('Authentication state required.');
      return;
    }

    const goalConfig = GOAL_CARDS.find((g) => g.id === selectedGoal);
    if (!goalConfig) return;

    try {
      setJoiningLoader(true);
      const { error } = await supabase.from('goals').insert([
        {
          user_id: user.uid,
          goal_type: goalConfig.id,
          target_amount: targetAmount,
          goal_label: goalConfig.subtitle,
        }
      ]);

      if (error) {
        alert(`Database execution rejected:\n${error.message}`);
        return;
      }

      await checkActiveGoal();
    } catch (e: any) {
      console.error(e.message);
    } finally {
      setJoiningLoader(false);
    }
  };

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const generateOrderSequenceNumber = () => {
    return `DB-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  };

  const handlePlaceOrder = async () => {
    if (!purchaserName || !purchaserPhone || !selectedCity) {
      alert('Please fill in all required purchaser elements.');
      return;
    }
    if (selectedCity.hasSubCities && !selectedSubCity) {
      alert('Please select a valid sub-city configuration framework.');
      return;
    }
    if (!infoConfirmed) {
      alert('Please confirm that the validation information is accurate.');
      return;
    }

    const cleanPhone = purchaserPhone.replace(/\D/g, '');
    if (cleanPhone.length < 9) {
      alert('Please enter a valid local 9-digit mobile identifier.');
      return;
    }

    try {
      setOrderLoading(true);

      const formattedPurchaserPhone = `+251${cleanPhone}`;
      const concatenatedAddress = `${selectedCity.label}${selectedSubCity ? `, ${selectedSubCity.label}` : ''
        }${specificAddress ? ` - ${specificAddress}` : ''}`;
      const generatedOrderNo = generateOrderSequenceNumber();

      const orderTablePayload = {
        status: 'pending',
        client_id: user?.uid || '',
        shared_from: 'challenge',
        purchaser_name: purchaserName,
        purchaser_phone_number: formattedPurchaserPhone,
        shipping_address: concatenatedAddress,
        affiliate_name: user?.displayName || 'Dantel Affiliate',
        affiliate_phone_number: user?.phoneNumber || '',
        product_commission: Number(selectedProduct.commission),
        order_number: generatedOrderNo,
        subtotal: Number(selectedProduct.product_price),
        total_amount: Number(selectedProduct.product_price),
        data_source: 'supabase',
        product_id: selectedProduct.id,
        product_price: Number(selectedProduct.product_price)
      };

      const { error } = await supabase.from('orders').insert([orderTablePayload]);

      if (error) {
        alert(`Order registration failed: ${error.message}`);
        return;
      }

      setLastSavedOrder({
        commission: orderTablePayload.product_commission,
        purchaser: orderTablePayload.purchaser_name,
        phone: orderTablePayload.purchaser_phone_number
      });

      setPurchaserName('');
      setPurchaserPhone('');
      setSelectedCity(null);
      setSelectedSubCity(null);
      setSpecificAddress('');
      setInfoConfirmed(false);

      setShowSuccessSheet(true);
    } catch (e: any) {
      console.error(e.message);
      alert('An unexpected error occurred during database deployment.');
    } finally {
      setOrderLoading(false);
    }
  };

  const handleCallSupport = () => {
    Linking.openURL('tel:+251911223344').catch(() => {
      alert('Unable to automatically initialize dialer routing infrastructure.');
    });
  };

  const handleCloseSuccessPopup = () => {
    setShowSuccessSheet(false);
    setSelectedProduct(null);
  };

  const renderDropdownItem = ({ item }: { item: any }) => (
    <TouchableOpacity
      activeOpacity={0.7}
      style={[styles.dropdownItem, { borderBottomColor: theme?.outlineVariant || '#e2e2e5' }]}
      onPress={() => {
        if (dropdownType === 'city') {
          setSelectedCity(item);
          setSelectedSubCity(null);
        } else {
          setSelectedSubCity(item);
        }
        setDropdownType(null);
      }}
    >
      <Text style={[styles.dropdownItemText, { color: theme?.onSurface || '#1a1c1e' }]}>{item.label}</Text>
      <Ionicons name="chevron-forward-outline" size={16} color={theme?.outline || '#717880'} />
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={[styles.wrapper, { backgroundColor: theme?.surface || '#f9f9fc', justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={theme?.primary || '#155EEF'} />
      </View>
    );
  }

  // STATE 3: PRODUCT DETAILS
  if (selectedProduct) {
    return (
      <SafeAreaView style={[styles.wrapper, { backgroundColor: theme?.surface || '#f9f9fc' }]}>
        <View style={[styles.detailHeader, { backgroundColor: theme?.surface || '#ffffff', borderBottomColor: theme?.outlineVariant || '#e2e2e5' }]}>
          <TouchableOpacity onPress={() => setSelectedProduct(null)} hitSlop={12}>
            <Ionicons name="arrow-back" size={24} color={theme?.onSurface || '#1a1c1e'} />
          </TouchableOpacity>
          <Text style={[styles.detailHeaderTitle, { color: theme?.onSurface || '#1a1c1e' }]}>Product Details</Text>
          <TouchableOpacity hitSlop={12} onPress={() => setShareSheetVisible(true)}>
            <Ionicons name="share-outline" size={24} color={theme?.onSurface || '#1a1c1e'} />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
          <View style={styles.detailImageWrap}>
            <Image source={{ uri: selectedProduct.product_image }} style={styles.detailImage} />
            <View style={styles.detailDots}>
              <View style={[styles.detailDot, styles.detailDotActive]} />
              <View style={[styles.detailDot, { backgroundColor: theme?.outlineVariant || '#c0c7d0' }]} />
              <View style={[styles.detailDot, { backgroundColor: theme?.outlineVariant || '#c0c7d0' }]} />
              <View style={[styles.detailDot, { backgroundColor: theme?.outlineVariant || '#c0c7d0' }]} />
            </View>
          </View>

          <View style={styles.detailBody}>
            <Text style={[styles.detailCategory, { color: theme?.outline || '#717880' }]}>
              {selectedProduct.product_category || 'HERITAGE COLLECTION'}
            </Text>
            <Text style={[styles.detailName, { color: theme?.onSurface || '#1a1c1e' }]}>
              {selectedProduct.product_name}
            </Text>

            <View style={[styles.detailPricingCard, { backgroundColor: theme?.primary || '#155EEF' }]}>
              <View style={styles.detailPricingCol}>
                <Text style={styles.detailPricingLabel}>RESELL PRICE</Text>
                <Text style={styles.detailPricingValue}>{Number(selectedProduct.product_price).toLocaleString()} ETB</Text>
              </View>
              <View style={[styles.detailPricingDivider, { backgroundColor: 'rgba(255,255,255,0.2)' }]} />
              <View style={styles.detailPricingCol}>
                <Text style={styles.detailPricingLabel}>YOUR COMMISSION</Text>
                <Text style={styles.detailPricingValue}>{selectedProduct.commission} ETB</Text>
              </View>
            </View>

            <Text style={[styles.detailSectionTitle, { color: theme?.onSurface || '#1a1c1e' }]}>Product Description</Text>
            <Text style={[styles.detailDesc, { color: theme?.onSurfaceVariant || '#41474f' }]}>
              {selectedProduct.description || 'Premium meticulously engineered design curated for stability and modern layout scaling operations.'}
            </Text>

            <View style={styles.detailBadges}>
              <View style={[styles.detailBadge, { backgroundColor: theme?.surfaceContainerHigh || '#e8e8ea' }]}>
                <Feather name="check-circle" size={13} color={theme?.onSurfaceVariant || '#41474f'} />
                <Text style={[styles.detailBadgeText, { color: theme?.onSurfaceVariant || '#41474f' }]}>Authenticity Guaranteed</Text>
              </View>
              <View style={[styles.detailBadge, { backgroundColor: theme?.surfaceContainerHigh || '#e8e8ea' }]}>
                <Feather name="truck" size={13} color={theme?.onSurfaceVariant || '#41474f'} />
                <Text style={[styles.detailBadgeText, { color: theme?.onSurfaceVariant || '#41474f' }]}>Free Delivery</Text>
              </View>
            </View>

            {/* Purchaser Form */}
            <View style={[styles.formCard, { backgroundColor: theme?.surfaceContainerLow || '#f3f3f6' }]}>
              <Text style={[styles.formTitle, { color: theme?.onSurface || '#1a1c1e' }]}>Purchaser Information</Text>

              <Text style={[styles.formLabel, { color: theme?.onSurfaceVariant || '#41474f' }]}>Full Name</Text>
              <TextInput
                style={[styles.formInput, { backgroundColor: theme?.surface || '#ffffff', borderColor: theme?.outlineVariant || '#c0c7d0', color: theme?.onSurface || '#1a1c1e' }]}
                placeholder="Enter recipient's name"
                placeholderTextColor={theme?.outline || '#717880'}
                value={purchaserName}
                onChangeText={setPurchaserName}
              />

              <Text style={[styles.formLabel, { color: theme?.onSurfaceVariant || '#41474f' }]}>Phone Number</Text>
              <View style={styles.phoneRow}>
                <View style={[styles.phonePrefix, { backgroundColor: theme?.surfaceContainerHigh || '#e8e8ea' }]}>
                  <Text style={[styles.phonePrefixText, { color: theme?.onSurface || '#1a1c1e' }]}>+251</Text>
                </View>
                <TextInput
                  style={[styles.formInput, styles.phoneInput, { backgroundColor: theme?.surface || '#ffffff', borderColor: theme?.outlineVariant || '#c0c7d0', color: theme?.onSurface || '#1a1c1e' }]}
                  placeholder="912345678"
                  placeholderTextColor={theme?.outline || '#717880'}
                  keyboardType="phone-pad"
                  maxLength={9}
                  value={purchaserPhone}
                  onChangeText={(val) => setPurchaserPhone(val.replace(/[^0-9]/g, ''))}
                />
              </View>

              <Text style={[styles.formLabel, { color: theme?.onSurfaceVariant || '#41474f' }]}>City</Text>
              <TouchableOpacity
                style={[styles.formSelect, { backgroundColor: theme?.surface || '#ffffff', borderColor: theme?.outlineVariant || '#c0c7d0' }]}
                activeOpacity={0.7}
                onPress={() => setDropdownType('city')}
              >
                <Text style={[styles.formSelectText, !selectedCity && { color: theme?.outline || '#717880' }, { color: selectedCity ? (theme?.onSurface || '#1a1c1e') : (theme?.outline || '#717880') }]}>
                  {selectedCity ? selectedCity.label : 'Select delivery city'}
                </Text>
                <Ionicons name="chevron-down-outline" size={18} color={theme?.outline || '#717880'} />
              </TouchableOpacity>

              {selectedCity?.hasSubCities && (
                <>
                  <Text style={[styles.formLabel, { color: theme?.onSurfaceVariant || '#41474f' }]}>Sub-City</Text>
                  <TouchableOpacity
                    style={[styles.formSelect, { backgroundColor: theme?.surface || '#ffffff', borderColor: theme?.outlineVariant || '#c0c7d0' }]}
                    activeOpacity={0.7}
                    onPress={() => setDropdownType('subcity')}
                  >
                    <Text style={[styles.formSelectText, !selectedSubCity && { color: theme?.outline || '#717880' }, { color: selectedSubCity ? (theme?.onSurface || '#1a1c1e') : (theme?.outline || '#717880') }]}>
                      {selectedSubCity ? selectedSubCity.label : 'Select delivery sub-city'}
                    </Text>
                    <Ionicons name="chevron-down-outline" size={18} color={theme?.outline || '#717880'} />
                  </TouchableOpacity>
                </>
              )}

              <Text style={[styles.formLabel, { color: theme?.onSurfaceVariant || '#41474f' }]}>Address Details (Optional)</Text>
              <TextInput
                style={[styles.formInput, styles.formTextarea, { backgroundColor: theme?.surface || '#ffffff', borderColor: theme?.outlineVariant || '#c0c7d0', color: theme?.onSurface || '#1a1c1e' }]}
                placeholder="House number, landmarks, neighborhood..."
                placeholderTextColor={theme?.outline || '#717880'}
                multiline
                numberOfLines={2}
                textAlignVertical="top"
                value={specificAddress}
                onChangeText={setSpecificAddress}
              />

              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setInfoConfirmed(!infoConfirmed)}
                style={styles.formCheckbox}
              >
                <MaterialCommunityIcons
                  name={infoConfirmed ? "checkbox-marked" : "checkbox-blank-outline"}
                  size={20}
                  color={infoConfirmed ? (theme?.primary || '#155EEF') : (theme?.outline || '#717880')}
                />
                <Text style={[styles.formCheckboxText, { color: theme?.onSurfaceVariant || '#41474f' }]}>
                  I confirm the information above is correct
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              activeOpacity={0.9}
              onPress={handlePlaceOrder}
              disabled={orderLoading}
              style={[styles.orderBtn, { backgroundColor: theme?.primary || '#155EEF' }]}
            >
              {orderLoading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <>
                  <Ionicons name="flash" size={16} color="#ffffff" style={{ marginRight: 6 }} />
                  <Text style={styles.orderBtnText}>Order Now</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Dropdown Modal */}
        <Modal visible={dropdownType !== null} transparent animationType="fade" onRequestClose={() => setDropdownType(null)}>
          <View style={styles.modalOverlay}>
            <View style={[styles.modalCard, { backgroundColor: theme?.surface || '#ffffff' }]}>
              <View style={[styles.modalHeader, { borderBottomColor: theme?.outlineVariant || '#e2e2e5' }]}>
                <Text style={[styles.modalTitle, { color: theme?.onSurface || '#1a1c1e' }]}>
                  {dropdownType === 'city' ? 'Select City' : 'Select Sub-City'}
                </Text>
                <TouchableOpacity onPress={() => setDropdownType(null)} hitSlop={10}>
                  <Ionicons name="close" size={22} color={theme?.onSurface || '#1a1c1e'} />
                </TouchableOpacity>
              </View>
              <FlatList
                data={dropdownType === 'city' ? ETHIOPIAN_CITIES : ADDIS_SUBCITIES}
                keyExtractor={(item) => item.value}
                renderItem={renderDropdownItem}
                showsVerticalScrollIndicator={true}
                style={{ maxHeight: 320 }}
              />
            </View>
          </View>
        </Modal>

        {/* Success Sheet */}
        <Modal visible={showSuccessSheet} transparent animationType="slide" onRequestClose={handleCloseSuccessPopup}>
          <View style={styles.sheetOverlay}>
            <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: theme?.surface || '#ffffff' }]}>
              <View style={[styles.sheetHandle, { backgroundColor: theme?.outlineVariant || '#c0c7d0' }]} />
              <View style={styles.successCircle}>
                <View style={[styles.successInner, { backgroundColor: theme?.surface || '#ffffff' }]}>
                  <Ionicons name="checkmark" size={32} color="#22c55e" />
                </View>
              </View>
              <Text style={[styles.successTitle, { color: theme?.onSurface || '#1a1c1e' }]}>Order Placed Successfully</Text>
              <Text style={[styles.successSub, { color: theme?.onSurfaceVariant || '#41474f' }]}>
                Call support to confirm your order
              </Text>
              <TouchableOpacity activeOpacity={0.8} style={[styles.supportBtn, { backgroundColor: theme?.primary || '#155EEF' }]} onPress={handleCallSupport}>
                <Ionicons name="call" size={18} color="#ffffff" style={{ marginRight: 8 }} />
                <Text style={styles.supportBtnText}>Call Support</Text>
              </TouchableOpacity>
              {lastSavedOrder && (
                <View style={[styles.summaryCard, { backgroundColor: theme?.surfaceContainerLow || '#f3f3f6' }]}>
                  <View style={styles.summaryRow}>
                    <Text style={[styles.summaryLabel, { color: theme?.onSurfaceVariant || '#41474f' }]}>Your Commission</Text>
                    <Text style={[styles.summaryValue, { color: theme?.primary || '#155EEF', fontWeight: '700' }]}>
                      {lastSavedOrder.commission.toLocaleString()} ETB
                    </Text>
                  </View>
                  <View style={[styles.summaryDivider, { backgroundColor: theme?.outlineVariant || '#c0c7d0' }]} />
                  <View style={styles.summaryRow}>
                    <Text style={[styles.summaryLabel, { color: theme?.onSurfaceVariant || '#41474f' }]}>Purchaser</Text>
                    <Text style={[styles.summaryValue, { color: theme?.onSurface || '#1a1c1e' }]}>{lastSavedOrder.purchaser}</Text>
                  </View>
                  <View style={[styles.summaryRow, { marginTop: 10 }]}>
                    <Text style={[styles.summaryLabel, { color: theme?.onSurfaceVariant || '#41474f' }]}>Phone</Text>
                    <Text style={[styles.summaryValue, { color: theme?.onSurface || '#1a1c1e' }]}>{lastSavedOrder.phone}</Text>
                  </View>
                </View>
              )}
              <TouchableOpacity activeOpacity={0.7} style={[styles.sheetCloseBtn, { borderColor: theme?.outlineVariant || '#c0c7d0' }]} onPress={handleCloseSuccessPopup}>
                <Text style={[styles.sheetCloseText, { color: theme?.onSurface || '#1a1c1e' }]}>Close</Text>
              </TouchableOpacity>
            </SafeAreaView>
          </View>
        </Modal>

        <ShareBottomSheet visible={shareSheetVisible} onClose={() => setShareSheetVisible(false)} product={selectedProduct} />
      </SafeAreaView>
    );
  }

  // STATE 2: ACTIVE DASHBOARD
  if (activeGoal) {
    const target = Number(activeGoal.target_amount || 0);
    const earnedAmount = Number(activeGoal.earned_amount || 0);
    const ordersSold = Number(activeGoal.orders_sold || 0);
    const progressPercent = Math.min(1, Number(activeGoal.progress_percent || 0) / 100);

    const goalTitleFallback: { [key: string]: string } = {
      house_rent: 'House Rent',
      food: 'Food & Groceries',
      school_fees: 'School Fees',
      transport: 'Transport'
    };

    const displayGoalType = activeGoal.goal_type || 'Challenge';
    const localizedGoalName = t(displayGoalType);
    const finalizedGoalLabel = localizedGoalName !== displayGoalType
      ? localizedGoalName
      : (goalTitleFallback[displayGoalType] || displayGoalType);

    return (
      <SafeAreaView edges={['bottom']} style={[styles.wrapper, { backgroundColor: theme?.surface || '#f9f9fc' }]}>
        <FlatList
          data={recommendedProducts}
          keyExtractor={(item) => item.id}
          numColumns={2}
          columnWrapperStyle={{ paddingHorizontal: 16, gap: 12 }}
          contentContainerStyle={{ paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          ListHeaderComponent={
            <>
              {/* Progress Card */}
              <View style={[styles.progressCard, { backgroundColor: theme?.primary || '#155EEF' }]}>
                <View style={styles.progressHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.progressStatus}>{t('current_status')}</Text>
                    <Text style={styles.progressTitle}>{t('your_selling_plan')} ({finalizedGoalLabel})</Text>
                  </View>
                </View>
                <Text style={styles.progressTarget}>
                  Earn <Text style={{ fontWeight: '700' }}>{target.toLocaleString()} ETB</Text> — {ordersSold} order{ordersSold !== 1 ? 's' : ''} sold
                </Text>
                <View style={styles.progressMetric}>
                  <Text style={styles.progressMetricText}>
                    {earnedAmount.toLocaleString()} / {target.toLocaleString()} ETB
                  </Text>
                  <Text style={styles.progressMetricText}>{Number(activeGoal.progress_percent || 0).toFixed(1)}%</Text>
                </View>
                <View style={styles.progressBarTrack}>
                  <View style={[styles.progressBarFill, { width: `${progressPercent * 100}%` }]} />
                </View>
              </View>

              {/* Search */}
              <View style={[styles.searchBar, { backgroundColor: theme?.surfaceContainerHigh || '#e8e8ea' }]}>
                <Ionicons name="search-outline" size={20} color={theme?.outline || '#717880'} />
                <TextInput
                  style={[styles.searchInput, { color: theme?.onSurface || '#1a1c1e' }]}
                  placeholder="Search products..."
                  placeholderTextColor={theme?.outline || '#717880'}
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  onSubmitEditing={() => {
                    if (searchQuery.trim().length > 0) {
                      navigateTo('challenge_search', { keyword: searchQuery.trim() });
                    }
                  }}
                  returnKeyType="search"
                />
              </View>
            </>
          }
          ListFooterComponent={
            isFetching.current && hasMore
              ? <ActivityIndicator size="small" color={theme?.primary || '#155EEF'} style={{ marginVertical: 16 }} />
              : null
          }
          renderItem={({ item }) => {
            const isFav = !!favorites[item.id];
            return (
              <TouchableOpacity
                activeOpacity={0.92}
                onPress={() => setSelectedProduct(item)}
                style={[styles.productCard, { backgroundColor: theme?.surface || '#ffffff' }]}
              >
                <View style={[styles.productImageWrap, { backgroundColor: theme?.surfaceContainerLow || '#f3f3f6' }]}>
                  <Image source={{ uri: item.product_image }} style={styles.productImage} />
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => toggleFavorite(item.id)}
                    style={[styles.productFav, { backgroundColor: 'rgba(255,255,255,0.92)' }]}
                  >
                    <Ionicons
                      name={isFav ? 'heart' : 'heart-outline'}
                      size={16}
                      color={isFav ? '#e11d48' : theme?.outline || '#717880'}
                    />
                  </TouchableOpacity>
                </View>
                <View style={styles.productBody}>
                  <Text style={[styles.productName, { color: theme?.onSurface || '#1a1c1e' }]} numberOfLines={1}>
                    {item.product_name}
                  </Text>
                  <Text style={[styles.productCommission, { color: theme?.primary || '#155EEF' }]}>
                    +{item.commission} ETB commission
                  </Text>
                  <Text style={[styles.productPrice, { color: theme?.onSurface || '#1a1c1e' }]}>
                    {Number(item.product_price).toLocaleString()} ETB
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      </SafeAreaView>
    );
  }

  // STATE 1: GOAL SELECTION
  return (
    <SafeAreaView edges={['bottom']} style={[styles.wrapper, { backgroundColor: theme?.surface || '#f9f9fc' }]}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.setupScroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.setupHeader}>
          <Text style={[styles.setupTitle, { color: theme?.onSurface || '#1a1c1e' }]}>{t('select_your_bill')}</Text>
          <Text style={[styles.setupSub, { color: theme?.onSurfaceVariant || '#41474f' }]}>
            {t('choose_goal')}
          </Text>
        </View>

        <View style={styles.goalGrid}>
          {GOAL_CARDS.map((card) => {
            const isSelected = selectedGoal === card.id;
            return (
              <TouchableOpacity
                key={card.id}
                activeOpacity={0.7}
                style={[
                  styles.goalCard,
                  {
                    backgroundColor: theme?.surface || '#ffffff',
                    borderColor: isSelected ? (theme?.primary || '#155EEF') : (theme?.outlineVariant || '#c0c7d0'),
                  }
                ]}
                onPress={() => handleGoalSelection(card.id)}
              >
                <View style={[styles.goalIconWrap, { backgroundColor: isSelected ? (theme?.primary || '#155EEF') : (theme?.surfaceContainerHigh || '#e8e8ea') }]}>
                  <MaterialCommunityIcons
                    name={card.icon as any}
                    size={24}
                    color={isSelected ? '#ffffff' : (theme?.onSurfaceVariant || '#41474f')}
                  />
                </View>
                <Text style={[styles.goalTitle, { color: theme?.onSurface || '#1a1c1e' }]}>
                  {t(card.id) !== card.id ? t(card.id) : card.title}
                </Text>
                <Text style={[styles.goalSub, { color: theme?.onSurfaceVariant || '#41474f' }]}>
                  {card.id === 'house_rent' ? t('annual_stability') :
                    card.id === 'food' ? t('monthly_sustain') :
                      card.id === 'school_fees' ? t('future_investment') :
                        card.id === 'transport' ? t('commute_stability') : card.subtitle}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={[styles.sliderCard, { backgroundColor: theme?.surface || '#ffffff', borderColor: theme?.outlineVariant || '#c0c7d0' }]}>
          <View style={styles.sliderHeader}>
            <Text style={[styles.sliderLabel, { color: theme?.onSurface || '#1a1c1e' }]}>{t('TargetAmount')}</Text>
            <Text style={[styles.sliderValue, { color: theme?.primary || '#155EEF' }]}>Br {targetAmount.toLocaleString()}</Text>
          </View>
          <CustomSlider min={2000} max={30000} value={targetAmount} onValueChange={setTargetAmount} theme={theme} />
          <View style={styles.sliderFooter}>
            <Text style={[styles.sliderFooterLabel, { color: theme?.onSurfaceVariant || '#41474f' }]}>Est. Duration:</Text>
            <Text style={[styles.sliderFooterValue, { color: theme?.onSurface || '#1a1c1e' }]}>12 Months</Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.startBtn, { backgroundColor: selectedGoal ? (theme?.primary || '#155EEF') : (theme?.surfaceContainerHigh || '#e8e8ea') }]}
          activeOpacity={0.8}
          onPress={handleStartChallenge}
          disabled={!selectedGoal || joiningLoader}
        >
          {joiningLoader ? (
            <ActivityIndicator color={theme?.onPrimary || '#ffffff'} />
          ) : (
            <Text style={[styles.startBtnText, { color: selectedGoal ? (theme?.onPrimary || '#ffffff') : (theme?.onSurfaceVariant || '#41474f') }]}>
              {t('StartChallenge')}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1 },
  setupScroll: { paddingHorizontal: 16, paddingBottom: Spacing.xxl, paddingTop: Spacing.md },
  setupHeader: { marginBottom: Spacing.lg },
  setupTitle: { ...Typography.headlineLg, marginBottom: 4 },
  setupSub: { ...Typography.bodyMd, lineHeight: 20 },
  goalGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14, columnGap: 10, marginBottom: Spacing.xl },
  goalCard: {
    width: '48.5%',
    padding: Spacing.md,
    borderRadius: 16,
    borderWidth: 1.5,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  goalIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  goalTitle: { ...Typography.labelLg, marginTop: 2 },
  goalSub: { ...Typography.bodySm },
  sliderCard: {
    padding: Spacing.lg,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: Spacing.xl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  sliderHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
  sliderLabel: { ...Typography.title, fontSize: 15 },
  sliderValue: { ...Typography.title, fontSize: 22, fontWeight: '800' },
  sliderFooter: { flexDirection: 'row', justifyContent: 'space-between', marginTop: Spacing.lg },
  sliderFooterLabel: { ...Typography.bodyMd },
  sliderFooterValue: { ...Typography.labelLg },
  sliderWrapper: { height: 40, justifyContent: 'center' },
  sliderTrack: { height: 8, borderRadius: 4 },
  sliderFill: { height: '100%', borderRadius: 4 },
  sliderThumb: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 4,
    borderColor: '#ffffff',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
  },
  startBtn: { height: 54, borderRadius: 27, justifyContent: 'center', alignItems: 'center' },
  startBtnText: { ...Typography.labelLg, fontSize: 16 },

  // Active Dashboard
  progressCard: {
    marginHorizontal: 16,
    padding: 20,
    borderRadius: 16,
    marginTop: 4,
    marginBottom: 16,
  },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  progressStatus: { fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.7)', letterSpacing: 0.5, fontFamily: 'Inter_600SemiBold' },
  progressTitle: { fontSize: 20, fontWeight: '700', color: '#ffffff', marginTop: 2, fontFamily: 'Inter_700Bold' },
  progressTarget: { fontSize: 15, color: 'rgba(255,255,255,0.9)', marginBottom: 18, fontFamily: 'Inter_400Regular' },
  progressMetric: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  progressMetricText: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontFamily: 'Inter_500Medium' },
  progressBarTrack: { height: 6, backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 3, overflow: 'hidden' },
  progressBarFill: { height: '100%', backgroundColor: '#ffffff', borderRadius: 3 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 14,
    marginHorizontal: 16,
    marginBottom: 16,
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14, fontFamily: 'Inter_400Regular', paddingVertical: 0 },

  // Product Cards
  productCard: {
    marginBottom: 16,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    flex: 1,
  },
  productImageWrap: {
    width: '100%',
    height: 180,
    position: 'relative',
  },
  productImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  productFav: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
  },
  productBody: {
    padding: 10,
    gap: 2,
  },
  productName: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
  productCommission: {
    fontSize: 11,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
  productPrice: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },

  // Product Details
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    height: 56,
    borderBottomWidth: 1,
  },
  detailHeaderTitle: {
    fontSize: 17,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  detailImageWrap: {
    width: '100%',
    height: 380,
    backgroundColor: '#111111',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  detailImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'contain',
  },
  detailDots: {
    position: 'absolute',
    bottom: 16,
    flexDirection: 'row',
    gap: 6,
  },
  detailDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  detailDotActive: {
    width: 20,
    backgroundColor: '#ffffff',
  },
  detailBody: {
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  detailCategory: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 4,
    fontFamily: 'Inter_600SemiBold',
  },
  detailName: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 16,
    fontFamily: 'Inter_700Bold',
  },
  detailPricingCard: {
    borderRadius: 14,
    flexDirection: 'row',
    paddingVertical: 18,
    marginBottom: 24,
  },
  detailPricingCol: {
    flex: 1,
    alignItems: 'center',
  },
  detailPricingLabel: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 2,
    fontFamily: 'Inter_600SemiBold',
  },
  detailPricingValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#ffffff',
    fontFamily: 'Inter_700Bold',
  },
  detailPricingDivider: {
    width: 1,
    height: 32,
    alignSelf: 'center',
  },
  detailSectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 8,
    fontFamily: 'Inter_700Bold',
  },
  detailDesc: {
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 18,
    fontFamily: 'Inter_400Regular',
  },
  detailBadges: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 24,
  },
  detailBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  detailBadgeText: {
    fontSize: 12,
    fontWeight: '500',
    fontFamily: 'Inter_500Medium',
  },
  formCard: {
    padding: 18,
    borderRadius: 14,
    marginBottom: 20,
  },
  formTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 16,
    fontFamily: 'Inter_700Bold',
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
    fontFamily: 'Inter_600SemiBold',
  },
  formInput: {
    borderWidth: 1,
    borderRadius: 10,
    height: 44,
    paddingHorizontal: 12,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    marginBottom: 14,
  },
  formTextarea: {
    height: 56,
    paddingTop: 10,
    paddingBottom: 10,
    marginBottom: 0,
  },
  phoneRow: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  phonePrefix: {
    width: 60,
    borderTopLeftRadius: 10,
    borderBottomLeftRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    height: 44,
  },
  phonePrefixText: {
    fontSize: 14,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
  phoneInput: {
    flex: 1,
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
    marginBottom: 0,
  },
  formSelect: {
    borderWidth: 1,
    borderRadius: 10,
    height: 44,
    paddingHorizontal: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  formSelectText: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
  },
  formCheckbox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 16,
  },
  formCheckboxText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'Inter_400Regular',
  },
  orderBtn: {
    height: 50,
    borderRadius: 25,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 2,
    marginBottom: 16,
  },
  orderBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
    marginBottom: 8,
    borderBottomWidth: 1,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  dropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  dropdownItemText: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingBottom: 34,
    alignItems: 'center',
  },
  sheetHandle: {
    width: 40,
    height: 5,
    borderRadius: 2.5,
    marginTop: 12,
    marginBottom: 24,
  },
  successCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#f0fdf4',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  successInner: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#22c55e',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  successTitle: {
    fontSize: 19,
    fontWeight: '600',
    marginBottom: 6,
    fontFamily: 'Inter_600SemiBold',
  },
  successSub: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 22,
    fontFamily: 'Inter_400Regular',
  },
  supportBtn: {
    width: '100%',
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  supportBtnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
  summaryCard: {
    width: '100%',
    borderRadius: 14,
    padding: 18,
    marginBottom: 24,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 14,
    fontWeight: '400',
    fontFamily: 'Inter_400Regular',
  },
  summaryValue: {
    fontSize: 14,
    fontWeight: '500',
    fontFamily: 'Inter_500Medium',
  },
  summaryDivider: {
    height: 1,
    marginVertical: 14,
  },
  sheetCloseBtn: {
    width: '100%',
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetCloseText: {
    fontSize: 15,
    fontWeight: '500',
    fontFamily: 'Inter_500Medium',
  },
});
