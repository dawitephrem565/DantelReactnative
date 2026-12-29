import { Shapes, Spacing, Typography } from '@/constants/theme';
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

const ETHIOPIAN_CITIES = [
  { label: 'Addis Ababa', value: 'addis_ababa', hasSubCities: true },
  { label: 'Adama (Nazret)', value: 'adama', hasSubCities: false },
  { label: 'Hawassa', value: 'hawassa', hasSubCities: false },
  { label: 'Bahir Dar', value: 'bahir_dar', hasSubCities: false },
  { label: 'Dire Dawa', value: 'dire_dawa', hasSubCities: false },
  { label: 'Mekelle', value: 'mekelle', hasSubCities: false },
  { label: 'Gondar', value: 'gondar', hasSubCities: false },
  { label: 'Dessie', value: 'dessie', hasSubCities: false },
  { label: 'Jimma', value: 'jimma', hasSubCities: false },
  { label: 'Sodo', value: 'sodo', hasSubCities: false },
  { label: 'Arba Minch', value: 'arba_minch', hasSubCities: false }
];

const API_BASE = 'https://dantel.org/mobileapi/newproductapi?from=challenge';
const PAGE_LIMIT = 10;

const ADDIS_SUBCITIES = [
  { label: 'Bole', value: 'bole' },
  { label: 'Kirkos', value: 'kirkos' },
  { label: 'Yeka', value: 'yeka' },
  { label: 'Nifas Silk-Lafto', value: 'nifas_silk_lafto' },
  { label: 'Arada', value: 'arada' },
  { label: 'Lideta', value: 'lideta' },
  { label: 'Addis Ketema', value: 'addis_ketema' },
  { label: 'Gullele', value: 'gullele' },
  { label: 'Kolfe Keraniyo', value: 'kolfe_keraniyo' },
  { label: 'Akaki Kality', value: 'akaki_kality' },
  { label: 'Lemi Kura', value: 'lemi_kura' }
];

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
      <View pointerEvents="none" style={[styles.sliderTrack, { backgroundColor: theme?.surfaceContainerHighest }]}>
        <View style={[styles.sliderFill, { width: `${percentage * 100}%`, backgroundColor: theme?.primary }]} />
      </View>
      <View
        pointerEvents="none"
        style={[
          styles.sliderThumb,
          {
            left: width * percentage - 12,
            backgroundColor: theme?.primary,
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
        // Map real view columns: earned_amount, orders_sold, progress_percent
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
      style={styles.dropdownModalItem}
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
      <Text style={styles.dropdownModalItemText}>{item.label}</Text>
      <Ionicons name="chevron-forward-outline" size={16} color="#7e7e7e" />
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={[styles.mainWrapper, { backgroundColor: theme?.surface, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={theme?.primary} />
      </View>
    );
  }

  // STATE 3: PRODUCT DETAILS PAGE VIEW
  if (selectedProduct) {
    return (
      <SafeAreaView style={[styles.mainWrapper, { backgroundColor: '#fcfcfc' }]}>
        <View style={styles.detailsHeader}>
          <TouchableOpacity onPress={() => setSelectedProduct(null)} hitSlop={12}>
            <Ionicons name="arrow-back" size={24} color="#002f4c" />
          </TouchableOpacity>
          <Text style={styles.detailsHeaderTitle}>Product Details</Text>
          <TouchableOpacity hitSlop={12} onPress={() => setShareSheetVisible(true)}>
            <Ionicons name="share-outline" size={24} color="#002f4c" />
          </TouchableOpacity>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
          <View style={styles.detailsImageFrame}>
            <Image source={{ uri: selectedProduct.product_image }} style={styles.detailsHeroImage} />
            <View style={styles.carouselDotsContainer}>
              <View style={[styles.carouselDot, styles.carouselDotActive]} />
              <View style={styles.carouselDot} />
              <View style={styles.carouselDot} />
              <View style={styles.carouselDot} />
            </View>
          </View>

          <View style={styles.detailsMetadataBlock}>
            <Text style={styles.detailsCategoryText}>
              {selectedProduct.product_category || 'HERITAGE COLLECTION'}
            </Text>
            <Text style={styles.detailsProductNameText}>
              {selectedProduct.product_name}
            </Text>

            <View style={styles.luxeSplitInfoBox}>
              <View style={styles.splitBoxSection}>
                <Text style={styles.splitBoxLabel}>RESELL PRICE</Text>
                <Text style={styles.splitBoxValue}>{Number(selectedProduct.product_price).toLocaleString()} ETB</Text>
              </View>
              <View style={[styles.splitBoxSection, { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.2)' }]}>
                <Text style={styles.splitBoxLabel}>YOUR COMMISSION</Text>
                <Text style={styles.splitBoxValue}>{selectedProduct.commission} ETB</Text>
              </View>
            </View>

            <Text style={styles.productDescHeader}>Product Description</Text>
            <Text style={styles.productDescBody}>
              {selectedProduct.description || 'Premium meticulously engineered design curated for stability and modern layout scaling operations.'}
            </Text>

            <View style={styles.badgeRowElement}>
              <Feather name="check-circle" size={14} color="#4a4a4a" />
              <Text style={styles.badgeText}>Authenticity Guaranteed</Text>
            </View>
            <View style={styles.badgeRowElement}>
              <Feather name="truck" size={14} color="#4a4a4a" />
              <Text style={styles.badgeText}>Free Delivery</Text>
            </View>

            <View style={styles.purchaserFormCard}>
              <Text style={styles.formCardHeader}>Purchaser Information</Text>

              <Text style={styles.formInputLabel}>Purchaser Full Name</Text>
              <TextInput
                style={styles.formTextInput}
                placeholder="Enter recipient's name"
                placeholderTextColor="#9e9e9e"
                value={purchaserName}
                onChangeText={setPurchaserName}
              />

              <Text style={styles.formInputLabel}>Purchaser Phone Number</Text>
              <View style={styles.phoneInputRow}>
                <View style={styles.phonePrefixBox}>
                  <Text style={styles.phonePrefixText}>+251</Text>
                </View>
                <TextInput
                  style={[styles.formTextInput, styles.phoneInputControl]}
                  placeholder="912345678"
                  placeholderTextColor="#9e9e9e"
                  keyboardType="phone-pad"
                  maxLength={9}
                  value={purchaserPhone}
                  onChangeText={(val) => setPurchaserPhone(val.replace(/[^0-9]/g, ''))}
                />
              </View>

              <Text style={styles.formInputLabel}>Purchaser Address (City)</Text>
              <TouchableOpacity
                style={styles.dropdownSelectorTrigger}
                activeOpacity={0.8}
                onPress={() => setDropdownType('city')}
              >
                <Text style={[styles.dropdownTriggerText, !selectedCity && { color: '#9e9e9e' }]}>
                  {selectedCity ? selectedCity.label : 'Select delivery city'}
                </Text>
                <Ionicons name="chevron-down-outline" size={18} color="#555555" />
              </TouchableOpacity>

              {selectedCity?.hasSubCities && (
                <>
                  <Text style={styles.formInputLabel}>Purchaser Address (Sub-City)</Text>
                  <TouchableOpacity
                    style={styles.dropdownSelectorTrigger}
                    activeOpacity={0.8}
                    onPress={() => setDropdownType('subcity')}
                  >
                    <Text style={[styles.dropdownTriggerText, !selectedSubCity && { color: '#9e9e9e' }]}>
                      {selectedSubCity ? selectedSubCity.label : 'Select delivery sub-city'}
                    </Text>
                    <Ionicons name="chevron-down-outline" size={18} color="#555555" />
                  </TouchableOpacity>
                </>
              )}

              <Text style={styles.formInputLabel}>Specific Address Details (Optional)</Text>
              <TextInput
                style={[styles.formTextInput, styles.formTextArea]}
                placeholder="House number, unique area landmarks, neighborhood details..."
                placeholderTextColor="#9e9e9e"
                multiline
                numberOfLines={2}
                textAlignVertical="top"
                value={specificAddress}
                onChangeText={setSpecificAddress}
              />

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setInfoConfirmed(!infoConfirmed)}
                style={styles.checkboxContainerRow}
              >
                <MaterialCommunityIcons
                  name={infoConfirmed ? "checkbox-marked" : "checkbox-blank-outline"}
                  size={20}
                  color={infoConfirmed ? "#004c73" : "#7e7e7e"}
                />
                <Text style={styles.checkboxLabelText}>
                  I confirm that the information provided is correct for shipping and billing purposes.
                </Text>
              </TouchableOpacity>
            </View>

            <SafeAreaView edges={['bottom']} style={{ width: '100%' }}>
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={handlePlaceOrder}
                disabled={orderLoading}
                style={[styles.orderNowButton, { backgroundColor: '#004c73' }]}
              >
                {orderLoading ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <>
                    <Ionicons name="flash" size={16} color="#ffffff" style={{ marginRight: 6 }} />
                    <Text style={styles.orderNowButtonText}>Order Now</Text>
                  </>
                )}
              </TouchableOpacity>
            </SafeAreaView>
          </View>
        </ScrollView>

        <Modal
          visible={dropdownType !== null}
          transparent={true}
          animationType="fade"
          onRequestClose={() => setDropdownType(null)}
        >
          <View style={styles.modalOverlayWrapper}>
            <View style={styles.dropdownModalCardContainer}>
              <View style={styles.dropdownModalHeader}>
                <Text style={styles.dropdownModalTitleText}>
                  {dropdownType === 'city' ? 'Select Destination City' : 'Select Target Sub-City'}
                </Text>
                <TouchableOpacity onPress={() => setDropdownType(null)} hitSlop={10}>
                  <Ionicons name="close" size={22} color="#111111" />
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

        <Modal
          visible={showSuccessSheet}
          transparent={true}
          animationType="slide"
          onRequestClose={handleCloseSuccessPopup}
        >
          <View style={styles.bottomSheetBackdrop}>
            <SafeAreaView edges={['bottom']} style={styles.bottomSheetContainer}>
              <View style={styles.bottomSheetDragHandle} />

              <View style={styles.successBadgeOuterCircle}>
                <View style={styles.successBadgeInnerCircle}>
                  <Ionicons name="checkmark" size={32} color="#24B25B" />
                </View>
              </View>

              <Text style={styles.successSheetHeading}>Order Successfully Sent</Text>
              <Text style={styles.successSheetSubheading}>
                Call now to support to confirm your order
              </Text>

              <TouchableOpacity
                activeOpacity={0.8}
                style={styles.callSupportActionBtn}
                onPress={handleCallSupport}
              >
                <Ionicons name="call" size={18} color="#ffffff" style={{ marginRight: 8 }} />
                <Text style={styles.callSupportActionText}>Call Support</Text>
              </TouchableOpacity>

              {lastSavedOrder && (
                <View style={styles.sheetSummaryCard}>
                  <View style={styles.sheetSummaryRow}>
                    <Text style={styles.sheetSummaryLabel}>Your Commission</Text>
                    <Text style={styles.sheetSummaryCommissionValue}>
                      {lastSavedOrder.commission.toLocaleString()} ETB
                    </Text>
                  </View>

                  <View style={styles.sheetCardDivider} />

                  <View style={styles.sheetSummaryRow}>
                    <Text style={styles.sheetSummaryLabel}>Purchaser</Text>
                    <Text style={styles.sheetSummaryValue}>{lastSavedOrder.purchaser}</Text>
                  </View>

                  <View style={[styles.sheetSummaryRow, { marginTop: 12 }]}>
                    <Text style={styles.sheetSummaryLabel}>Purchaser Phone</Text>
                    <Text style={styles.sheetSummaryValue}>{lastSavedOrder.phone}</Text>
                  </View>
                </View>
              )}

              <TouchableOpacity
                activeOpacity={0.7}
                style={styles.closeSheetActionBtn}
                onPress={handleCloseSuccessPopup}
              >
                <Text style={styles.closeSheetActionText}>Close</Text>
              </TouchableOpacity>
            </SafeAreaView>
          </View>
        </Modal>

        <ShareBottomSheet
          visible={shareSheetVisible}
          onClose={() => setShareSheetVisible(false)}
          product={selectedProduct}
        />
      </SafeAreaView>
    );
  }

  // STATE 2: ACTIVE PROGRESS DASHBOARD MAIN UI
  if (activeGoal) {
    const target = Number(activeGoal.target_amount || 0);
    const earnedAmount = Number(activeGoal.earned_amount || 0);
    const ordersSold = Number(activeGoal.orders_sold || 0);
    // progress_percent comes from the DB (e.g. 12.40). Convert to 0-1 range for bar width.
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
      <SafeAreaView edges={['bottom']} style={[styles.mainWrapper, { backgroundColor: '#f9f9f9' }]}>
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
              {/* PROGRESS CARD */}
              <View style={[styles.luxeCard, { backgroundColor: '#004c73' }]}>
                <View style={styles.luxeCardHeader}>
                  <View>
                    <Text style={styles.luxeStatusText}>{t('current_status')}</Text>
                    <Text style={styles.luxePlanTitle}>{t('your_selling_plan')} ({finalizedGoalLabel})</Text>
                  </View>
                </View>

                <Text style={styles.luxeTargetDescription}>
                  Earn <Text style={{ fontWeight: 'bold' }}>{target.toLocaleString()} ETB</Text> — {ordersSold} order{ordersSold !== 1 ? 's' : ''} sold so far
                </Text>

                <View style={styles.luxeProgressMetricsRow}>
                  <Text style={styles.luxeProgressMetricsText}>
                    {earnedAmount.toLocaleString()} / {target.toLocaleString()} ETB
                  </Text>
                  <Text style={styles.luxeProgressMetricsText}>{Number(activeGoal.progress_percent || 0).toFixed(1)}%</Text>
                </View>

                <View style={styles.luxeBarTrack}>
                  <View style={[styles.luxeBarFill, { width: `${progressPercent * 100}%` }]} />
                </View>
              </View>

              {/* SEARCH BAR */}
              <View style={styles.searchContainer}>
                <Ionicons name="search-outline" size={20} color="#7e7e7e" style={styles.searchIcon} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search premium products..."
                  placeholderTextColor="#9e9e9e"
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
              ? <ActivityIndicator size="small" color="#004c73" style={{ marginVertical: 16 }} />
              : null
          }
          renderItem={({ item }) => {
            const isFav = !!favorites[item.id];
            return (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => setSelectedProduct(item)}
                style={[styles.luxeProductCard, { flex: 1 }]}
              >
                <View style={styles.imageWrapper}>
                  <Image source={{ uri: item.product_image }} style={styles.luxeProductImage} />
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => toggleFavorite(item.id)}
                    style={styles.favoriteCircleButton}
                  >
                    <Ionicons
                      name={isFav ? 'heart' : 'heart-outline'}
                      size={18}
                      color={isFav ? '#e11d48' : '#4a4a4a'}
                    />
                  </TouchableOpacity>
                </View>
                <View style={styles.luxeProductInfo}>
                  <Text style={styles.luxeProductName} numberOfLines={1}>{item.product_name}</Text>
                  <Text style={styles.luxeProductCommission}>Commission: {item.commission} ETB</Text>
                  <Text style={styles.luxeProductPrice}>{Number(item.product_price).toLocaleString()} ETB</Text>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      </SafeAreaView>
    );
  }

  // STATE 1: SELECTION SETUP ENTRY VIEW
  return (
    <SafeAreaView edges={['bottom']} style={[styles.mainWrapper, { backgroundColor: theme?.surfaceContainerLowest }]}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContainer}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerBlock}>
          <Text style={[styles.mainTitle, { color: theme?.onSurface }]}>{t('select_your_bill')}</Text>
          <Text style={[styles.mainSubtitle, { color: theme?.onSurfaceVariant }]}>
            {t('choose_goal')}
          </Text>
        </View>

        <View style={styles.cardsGrid}>
          {GOAL_CARDS.map((card) => {
            const isSelected = selectedGoal === card.id;
            return (
              <TouchableOpacity
                key={card.id}
                activeOpacity={0.7}
                style={[
                  styles.goalCard,
                  {
                    backgroundColor: theme?.surface,
                    borderColor: isSelected ? theme?.primary : theme?.outlineVariant
                  }
                ]}
                onPress={() => handleGoalSelection(card.id)}
              >
                <MaterialCommunityIcons
                  name={card.icon as any}
                  size={28}
                  color={isSelected ? theme?.primary : theme?.onSurface}
                />

                <Text style={[styles.goalCardTitle, { color: theme?.onSurface }]}>
                  {t(card.id) !== card.id ? t(card.id) : card.title}
                </Text>

                <Text style={[styles.goalCardSubtitle, { color: theme?.onSurfaceVariant }]}>
                  {card.id === 'house_rent' ? t('annual_stability') :
                    card.id === 'food' ? t('monthly_sustain') :
                      card.id === 'school_fees' ? t('future_investment') :
                        card.id === 'transport' ? t('commute_stability') : card.subtitle}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={[styles.sliderSection, { backgroundColor: theme?.surface, borderColor: theme?.outlineVariant }]}>
          <View style={styles.sliderHeaderRow}>
            <Text style={[styles.sliderLabel, { color: theme?.onSurface }]}>{t('TargetAmount')}</Text>
            <Text style={[styles.sliderValueText, { color: theme?.primary }]}>{t('Birr')} {targetAmount.toLocaleString()}</Text>
          </View>
          <CustomSlider
            min={2000}
            max={30000}
            value={targetAmount}
            onValueChange={setTargetAmount}
            theme={theme}
          />
          <View style={styles.durationRow}>
            <Text style={[styles.durationLabel, { color: theme?.onSurfaceVariant }]}>Est. Duration:</Text>
            <Text style={[styles.durationValue, { color: theme?.onSurface }]}>12 Months</Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.startButton, { backgroundColor: selectedGoal ? theme?.primary : theme?.surfaceContainerHigh }]}
          activeOpacity={0.8}
          onPress={handleStartChallenge}
          disabled={!selectedGoal || joiningLoader}
        >
          {joiningLoader ? (
            <ActivityIndicator color={theme?.onPrimary} />
          ) : (
            <Text style={[styles.startButtonText, { color: selectedGoal ? theme?.onPrimary : theme?.onSurfaceVariant }]}>
              {t('StartChallenge')}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  mainWrapper: { flex: 1 },
  scrollContainer: { paddingHorizontal: 16, paddingBottom: Spacing.xxl, paddingTop: Spacing.md },
  headerBlock: { marginBottom: Spacing.lg },
  mainTitle: { ...Typography.headlineLg, marginBottom: 4 },
  mainSubtitle: { ...Typography.bodyMd, lineHeight: 20 },
  cardsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14, columnGap: 10, marginBottom: Spacing.xl },
  goalCard: { width: '48.5%', padding: Spacing.md, borderRadius: Shapes.lg, borderWidth: 1.5, gap: Spacing.xs },
  goalCardTitle: { ...Typography.labelLg, marginTop: Spacing.xs },
  goalCardSubtitle: { ...Typography.bodySm },
  sliderSection: { padding: Spacing.lg, borderRadius: Shapes.lg, borderWidth: 1, marginBottom: Spacing.xl },
  sliderHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.lg },
  sliderLabel: { ...Typography.title, fontSize: 16 },
  sliderValueText: { ...Typography.title, fontSize: 22, fontWeight: '800' },
  durationRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: Spacing.lg },
  durationLabel: { ...Typography.bodyMd },
  durationValue: { ...Typography.labelLg },
  sliderWrapper: { height: 40, justifyContent: 'center' },
  sliderTrack: { height: 8, borderRadius: 4 },
  sliderFill: { height: '100%', borderRadius: 4 },
  sliderThumb: { position: 'absolute', width: 24, height: 24, borderRadius: 12, borderWidth: 3, borderColor: '#ffffff', elevation: 4 },
  startButton: { height: 54, borderRadius: Shapes.full, justifyContent: 'center', alignItems: 'center' },
  startButtonText: { ...Typography.labelLg },
  luxeCard: { padding: 20, borderRadius: 16, marginTop: 4, marginBottom: 18, marginHorizontal: 16 },
  luxeCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  luxeStatusText: { fontSize: 11, fontWeight: '600', color: '#a3c7de', letterSpacing: 0.5 },
  luxePlanTitle: { fontSize: 20, fontWeight: '700', color: '#ffffff', marginTop: 2 },
  challengePill: { backgroundColor: 'rgba(255, 255, 255, 0.15)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  challengePillText: { color: '#ffffff', fontSize: 12, fontWeight: '500' },
  luxeTargetDescription: { fontSize: 16, color: '#ffffff', marginBottom: 20 },
  luxeProgressMetricsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  luxeProgressMetricsText: { color: '#ffffff', fontSize: 12, opacity: 0.9 },
  luxeBarTrack: { height: 6, backgroundColor: 'rgba(255,255,255,0.25)', borderRadius: 3, overflow: 'hidden' },
  luxeBarFill: { height: '100%', backgroundColor: '#ffffff', borderRadius: 3 },
  searchContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#f0f0f0', height: 46, borderRadius: 12, paddingHorizontal: 14, marginBottom: 16, marginHorizontal: 16 },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 14, color: '#1a1a1a' },
  categoriesScroll: { marginBottom: 20, flexDirection: 'row' },
  categoryPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  categoryPillText: { fontSize: 13 },
  gridContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  luxeProductCard: { width: '48%', marginBottom: 20 },
  imageWrapper: { position: 'relative', width: '100%', height: 190, borderRadius: 12, overflow: 'hidden', backgroundColor: '#eaeaea' },
  luxeProductImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  favoriteCircleButton: { position: 'absolute', top: 12, right: 12, width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.9)', justifyContent: 'center', alignItems: 'center', elevation: 2 },
  luxeProductInfo: { paddingTop: 8, paddingHorizontal: 2 },
  luxeProductName: { fontSize: 14, color: '#2d2d2d', fontWeight: '400', marginBottom: 2 },
  luxeProductCommission: { fontSize: 11, color: '#992e2e', fontWeight: '500', marginBottom: 2 },
  luxeProductPrice: { fontSize: 15, color: '#002f4c', fontWeight: '700' },
  detailsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, height: 56, borderBottomWidth: 1, borderBottomColor: '#f0f0f0', backgroundColor: '#ffffff' },
  detailsHeaderTitle: { fontSize: 18, fontWeight: '700', color: '#002f4c' },
  detailsImageFrame: { width: '100%', height: 380, backgroundColor: '#111111', position: 'relative', justifyContent: 'center', alignItems: 'center' },
  detailsHeroImage: { width: '100%', height: '100%', resizeMode: 'contain' },
  carouselDotsContainer: { position: 'absolute', bottom: 16, flexDirection: 'row', gap: 6 },
  carouselDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.4)' },
  carouselDotActive: { width: 20, backgroundColor: '#004c73' },
  detailsMetadataBlock: { paddingHorizontal: 20, paddingTop: 24 },
  detailsCategoryText: { fontSize: 12, color: '#5c768d', fontWeight: '600', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 4 },
  detailsProductNameText: { fontSize: 22, fontWeight: '700', color: '#111111', marginBottom: 16 },
  luxeSplitInfoBox: { backgroundColor: '#004c73', borderRadius: 12, flexDirection: 'row', paddingVertical: 16, marginBottom: 24 },
  splitBoxSection: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  splitBoxLabel: { fontSize: 11, color: '#a3c7de', fontWeight: '500', letterSpacing: 0.5, marginBottom: 2 },
  splitBoxValue: { fontSize: 20, fontWeight: '700', color: '#ffffff' },
  productDescHeader: { fontSize: 15, fontWeight: '700', color: '#2c2c2c', marginBottom: 10 },
  productDescBody: { fontSize: 14, color: '#555555', lineHeight: 22, marginBottom: 18 },
  badgeRowElement: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8, backgroundColor: '#f2f4f5', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, alignSelf: 'flex-start' },
  badgeText: { fontSize: 12, color: '#2c2c2c', fontWeight: '500' },
  purchaserFormCard: { backgroundColor: '#f4f4f4', padding: 18, borderRadius: 12, marginTop: 24, marginBottom: 24 },
  formCardHeader: { fontSize: 15, fontWeight: '700', color: '#1a1a1a', marginBottom: 16 },
  formInputLabel: { fontSize: 12, color: '#555555', fontWeight: '600', marginBottom: 6 },
  formTextInput: { backgroundColor: '#fcfcfc', borderWidth: 1, borderColor: '#dbdbdb', borderRadius: 8, height: 44, paddingHorizontal: 12, fontSize: 14, color: '#111111', marginBottom: 16 },
  formTextArea: { height: 56, paddingTop: 10, paddingBottom: 10, marginBottom: 0 },
  phoneInputRow: { flexDirection: 'row', width: '100%', marginBottom: 16 },
  phonePrefixBox: { width: 60, backgroundColor: '#eaeaea', borderWidth: 1, borderColor: '#dbdbdb', borderRightWidth: 0, borderTopLeftRadius: 8, borderBottomLeftRadius: 8, justifyContent: 'center', alignItems: 'center', height: 44 },
  phonePrefixText: { fontSize: 14, color: '#4a4a4a', fontWeight: '600' },
  phoneInputControl: { flex: 1, borderTopLeftRadius: 0, borderBottomLeftRadius: 0, marginBottom: 0 },
  dropdownSelectorTrigger: { backgroundColor: '#fcfcfc', borderWidth: 1, borderColor: '#dbdbdb', borderRadius: 8, height: 44, paddingHorizontal: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  dropdownTriggerText: { fontSize: 14, color: '#111111' },
  checkboxContainerRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 18 },
  checkboxLabelText: { flex: 1, fontSize: 12, color: '#555555', lineHeight: 16 },
  orderNowButton: { height: 50, borderRadius: 25, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', elevation: 2, marginTop: 8 },
  orderNowButtonText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  modalOverlayWrapper: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  dropdownModalCardContainer: { backgroundColor: '#ffffff', width: '100%', borderRadius: 16, padding: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12, elevation: 6 },
  dropdownModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 14, marginBottom: 8, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  dropdownModalTitleText: { fontSize: 16, fontWeight: '700', color: '#002f4c' },
  dropdownModalItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' },
  dropdownModalItemText: { fontSize: 14, color: '#2d2d2d' },
  bottomSheetBackdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'flex-end' },
  bottomSheetContainer: { backgroundColor: '#ffffff', borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 24, paddingBottom: 34, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.1, shadowRadius: 10, elevation: 16 },
  bottomSheetDragHandle: { width: 48, height: 5, backgroundColor: '#EAEAEA', borderRadius: 2.5, marginTop: 12, marginBottom: 24 },
  successBadgeOuterCircle: { width: 76, height: 76, borderRadius: 38, backgroundColor: '#EBF9F1', justifyContent: 'center', alignItems: 'center', marginBottom: 16 },
  successBadgeInnerCircle: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#FFFFFF', justifyContent: 'center', alignItems: 'center', shadowColor: '#24B25B', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 },
  successSheetHeading: { fontSize: 19, fontWeight: '600', color: '#111111', marginBottom: 8, textAlign: 'center' },
  successSheetSubheading: { fontSize: 14, color: '#4A4A4A', textAlign: 'center', paddingHorizontal: 16, lineHeight: 20, marginBottom: 22 },
  callSupportActionBtn: { backgroundColor: '#005C8A', width: '100%', height: 48, borderRadius: 10, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginBottom: 24 },
  callSupportActionText: { color: '#ffffff', fontSize: 15, fontWeight: '600' },
  sheetSummaryCard: { backgroundColor: '#F5F7FA', width: '100%', borderRadius: 14, padding: 18, marginBottom: 24 },
  sheetSummaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sheetSummaryLabel: { fontSize: 14, color: '#4A4A4A', fontWeight: '400' },
  sheetSummaryCommissionValue: { fontSize: 16, fontWeight: '700', color: '#003A5C' },
  sheetSummaryValue: { fontSize: 14, fontWeight: '500', color: '#111111' },
  sheetCardDivider: { height: 1, backgroundColor: '#EAEAEA', marginVertical: 14 },
  closeSheetActionBtn: { width: '100%', height: 48, borderRadius: 10, borderWidth: 1, borderColor: '#C7D0D9', justifyContent: 'center', alignItems: 'center' },
  closeSheetActionText: { color: '#4A4A4A', fontSize: 15, fontWeight: '500' }
});