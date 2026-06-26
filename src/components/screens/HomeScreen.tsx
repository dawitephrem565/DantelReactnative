import {
  ClockIcon,
  FilterIcon,
  SearchIcon
} from '@/components/ui/icons';
import { Spacing } from '@/constants/theme';
import { useLanguage } from '@/context/LanguageContext';
import { Product, useNavigation } from '@/context/NavigationContext';
import { useTheme } from '@/hooks/use-theme';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';

import { Platform as RNPlatform } from 'react-native';
let auth: any = null;
let firestore: any = null;
if (RNPlatform.OS !== 'web') {
  auth = require('@react-native-firebase/auth').default;
  firestore = require('@react-native-firebase/firestore').default;
}

const API_BASE = 'https://dantel.org/mobileapi/newproductapi';
const PAGE_LIMIT = 10;
const CACHE_KEY = '@dantel_products_cache';
const PHONE_CACHE_KEY = '@user_phone_number';

const CATEGORIES = [
  { id: '1', name: 'New Arrival', value: '' },
  { id: '2', name: 'Electronics', value: 'Electronics' },
  { id: '3', name: 'Fashion', value: 'Fashion' },
  { id: '4', name: 'Home & Kitchen', value: 'Home and Kitchen' },
  { id: '5', name: 'Beauty and Personal Care', value: 'Beauty and Personal Care' },
  { id: '6', name: 'Sport and outdoors', value: 'Sport and outdoors' },
  { id: '7', name: 'Health and Wellness', value: 'Health and Wellness' },
  { id: '8', name: 'Toys and Games', value: 'Toys and Games' },
  { id: '9', name: 'Automotive', value: 'Automotive' },
  { id: '10', name: 'Luxury Goods', value: 'Luxury Goods' },
  { id: '11', name: 'Baby & Kids', value: 'Baby & Kids' },
  { id: '12', name: 'Sports & Outdoors ', value: 'Sports & Outdoors ' },
  { id: '13', name: 'Jewelry & Watches', value: 'Jewelry & Watches' },


];

export default function HomeScreen() {
  const { navigateTo } = useNavigation();
  const theme = useTheme() as any;
  const { t } = useLanguage();

  const [products, setProducts] = useState<Product[]>([]);
  const [categories] = useState(CATEGORIES);

  const [activeCatId, setActiveCatId] = useState<string>('1');
  const [selectedCategoryParam, setSelectedCategoryParam] = useState<string>('');
  const [localSearchText, setLocalSearchText] = useState('');
  const [isBottomSheetVisible, setIsBottomSheetVisible] = useState(false);
  const [timeLeft, setTimeLeft] = useState({ hours: 4, minutes: 21, seconds: 51 });
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [isOffline, setIsOffline] = useState(false);

  const [isPhoneModalVisible, setIsPhoneModalVisible] = useState(false);
  const [phoneNumberInput, setPhoneNumberInput] = useState('');
  const [isSavingPhone, setIsSavingPhone] = useState(false);

  const isFetching = useRef(false);
  const shimmerAnim = useRef(new Animated.Value(0.3)).current;

  useEffect(() => {
    if (loading) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(shimmerAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
          Animated.timing(shimmerAnim, { toValue: 0.3, duration: 800, useNativeDriver: true })
        ])
      ).start();
    }
  }, [loading]);

  const RenderSkeletonGrid = () => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 12, justifyContent: 'space-between', paddingTop: 20 }}>
      {[1, 2, 3, 4].map((key) => (
        <Animated.View
          key={key}
          style={[
            styles.productCard,
            { opacity: shimmerAnim, backgroundColor: '#E2E8F0', borderColor: '#E2E8F0', height: 220, width: '48%', marginBottom: 12 }
          ]}
        />
      ))}
    </View>
  );

  const handleOpenFlashSaleRedirect = async () => {
    const targetUrl = 'https://www.dantel.org';
    try {
      const isSupported = await Linking.canOpenURL(targetUrl);
      if (isSupported) {
        await Linking.openURL(targetUrl);
      } else {
        console.warn("Target redirect address mapping unreachable: " + targetUrl);
      }
    } catch (error) {
      console.error("Failed to parse navigation routing intent context:", error);
    }
  };

  useEffect(() => {
    let isMounted = true;

    const checkUserProfilePhone = async () => {
      try {
        const cachedPhone = await AsyncStorage.getItem(PHONE_CACHE_KEY);
        if (cachedPhone || !isMounted) return;

        const currentUser = auth().currentUser;
        if (currentUser) {
          const userSnapshot = await firestore()
            .collection('users')
            .doc(currentUser.uid)
            .get();

          if (!isMounted) return;

          if (userSnapshot.exists()) {
            const userData = userSnapshot.data();
            if (userData?.phone_number) {
              await AsyncStorage.setItem(PHONE_CACHE_KEY, userData.phone_number);
              return;
            }
          }
          setIsPhoneModalVisible(true);
        }
      } catch (err) {
        console.error('Error validating profile metadata state:', err);
      }
    };

    checkUserProfilePhone();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleSavePhoneNumber = async () => {
    if (!phoneNumberInput.trim() || phoneNumberInput.length < 9) {
      return;
    }

    setIsSavingPhone(true);
    try {
      const currentUser = auth().currentUser;
      const formattedPhone = `+251${phoneNumberInput.trim().replace(/^0/, '')}`;

      if (currentUser) {
        await firestore()
          .collection('users')
          .doc(currentUser.uid)
          .set({
            phone_number: formattedPhone,
            updatedAt: firestore.FieldValue.serverTimestamp()
          }, { merge: true });
      }

      await AsyncStorage.setItem(PHONE_CACHE_KEY, formattedPhone);
      setIsPhoneModalVisible(false);
    } catch (err) {
      console.error('Failed processing data collection parameters:', err);
    } finally {
      setIsSavingPhone(false);
    }
  };

  const loadCachedProducts = async () => {
    try {
      const cachedData = await AsyncStorage.getItem(CACHE_KEY);
      if (cachedData) {
        const parsedProducts = JSON.parse(cachedData);
        if (parsedProducts && Array.isArray(parsedProducts)) {
          setProducts(parsedProducts);
        }
      }
    } catch (e) {
      console.error('Failed to parse storage cache:', e);
    }
  };

  const fetchProducts = useCallback(async (pageNum: number, categoryParam: string, replace = false) => {
    if (isFetching.current) return;
    isFetching.current = true;
    if (!replace) setLoading(true);

    try {
      const encodedCategory = categoryParam ? encodeURIComponent(categoryParam) : '';
      const url = `${API_BASE}?page=${pageNum}&limit=${PAGE_LIMIT}&category=${encodedCategory}&select=*&order=created_at.desc`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 7500);

      const res = await fetch(url, { signal: controller.signal });
      const data = await res.json();
      clearTimeout(timeoutId);

      const fetched: Product[] = data?.selection_search_product ?? [];

      let updatedProducts: Product[] = [];
      if (replace) {
        updatedProducts = fetched;
      } else {
        setProducts((prev) => {
          const safePrev = Array.isArray(prev) ? prev : [];
          const existingIds = new Set(safePrev.map((p) => p?.id).filter(Boolean));
          const newItems = fetched.filter((p) => p && p.id && !existingIds.has(p.id));
          updatedProducts = [...safePrev, ...newItems];
          return updatedProducts;
        });
      }

      if (replace) setProducts(updatedProducts);

      if (pageNum === 0 && updatedProducts.length > 0 && categoryParam === '') {
        await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(updatedProducts.slice(0, 20)));
      }

      setHasMore(fetched.length === PAGE_LIMIT);
      setIsOffline(false);
    } catch (e) {
      setIsOffline(true);
      if (categoryParam === '') {
        await loadCachedProducts();
      } else {
        setProducts([]);
      }
    } finally {
      setLoading(false);
      isFetching.current = false;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const offlineStatus = state.isConnected === false;
      setIsOffline(offlineStatus);

      if (!offlineStatus) {
        fetchProducts(0, selectedCategoryParam, true);
      } else if (selectedCategoryParam === '') {
        loadCachedProducts();
      }
    });
    return () => unsubscribe();
  }, [fetchProducts, selectedCategoryParam]);

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        let { hours, minutes, seconds } = prev;
        if (seconds > 0) seconds--;
        else {
          seconds = 59;
          if (minutes > 0) minutes--;
          else {
            minutes = 59;
            if (hours > 0) hours--;
            else { hours = 4; minutes = 21; seconds = 51; }
          }
        }
        return { hours, minutes, seconds };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatTime = (val: number) => (val < 10 ? `0${val}` : `${val}`);

  const handleLoadMore = () => {
    if (!loading && hasMore && !isFetching.current && !isOffline) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchProducts(nextPage, selectedCategoryParam, false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setPage(0);
    setHasMore(true);
    if (isOffline && selectedCategoryParam === '') {
      await loadCachedProducts();
    } else {
      await fetchProducts(0, selectedCategoryParam, true);
    }
    setRefreshing(false);
  };

  const selectCategory = async (catId: string, catValue: string) => {
    setActiveCatId(catId);
    setSelectedCategoryParam(catValue);
    setPage(0);
    setHasMore(true);

    if (isOffline) {
      if (catValue === '') {
        await loadCachedProducts();
      } else {
        setProducts([]);
      }
    } else {
      setProducts([]);
      await fetchProducts(0, catValue, true);
    }
  };

  const renderProduct = ({ item }: { item: Product }) => {
    if (!item) return null;
    return (
      <TouchableOpacity
        style={[styles.productCard, { backgroundColor: theme?.surface || '#ffffff', borderColor: theme?.outlineVariant || '#e2e8f0' }]}
        activeOpacity={0.9}
        onPress={() => navigateTo('product', item)}>
        <View style={styles.productImageWrapper}>
          {item.product_image ? (
            <Image source={{ uri: item.product_image }} style={styles.productImage} />
          ) : (
            <View style={styles.fallbackImagePlaceholder} />
          )}
          <View style={styles.imageOverlayGradient} />
        </View>
        <View style={styles.productInfo}>
          {item.product_category && (
            <Text style={[styles.productCategoryLabel, { color: theme?.outline || '#718096' }]} numberOfLines={1}>
              {item.product_category.toUpperCase()}
            </Text>
          )}
          <Text style={[styles.productName, { color: theme?.onSurface || '#1a202c' }]} numberOfLines={1}>
            {item.product_name || 'Premium Item'}
          </Text>
          <Text style={[styles.price, { color: theme?.primary || '#004c73' }]}>
            Br {(item.product_price ?? 0).toLocaleString()}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderFooter = () => {
    if (!loading) return <View style={{ height: Spacing.xl }} />;
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator color={theme?.primary || '#004c73'} size="small" />
        <Text style={[styles.loadingText, { color: theme?.outline || '#718096' }]}>Loading products...</Text>
        <View style={{ height: Spacing.xl }} />
      </View>
    );
  };

  const EmptyOfflineState = () => (
    <View style={styles.errorSectionContainer}>
      <Text style={styles.errorSectionIcon}>🌐</Text>
      <Text style={[styles.errorSectionTitle, { color: theme?.onSurface || '#1a202c' }]}>Check Your Internet Connection</Text>
      <Text style={[styles.errorSectionSubtitle, { color: theme?.outline || '#718096' }]}>
        Can't load categories while offline. Tap below to refresh your status.
      </Text>
      <TouchableOpacity
        style={[styles.errorSectionButton, { backgroundColor: theme?.primary || '#004c73' }]}
        activeOpacity={0.8}
        onPress={() => {
          setPage(0);
          fetchProducts(0, selectedCategoryParam, true);
        }}
      >
        <Text style={[styles.errorSectionButtonText, { color: theme?.onPrimary || '#ffffff' }]}>Retry Connection</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme?.background || '#f7fafc' }]} edges={['top']}>

      {loading && products.length === 0 ? (
        <RenderSkeletonGrid />
      ) : (
        <FlatList
          data={Array.isArray(products) ? products : []}
          keyExtractor={(item) => item?.id ? String(item.id) : Math.random().toString()}
          renderItem={renderProduct}
          numColumns={2}
          ListHeaderComponent={
            <View pointerEvents="box-none">
              {isOffline && (
                <View style={[styles.offlineBanner, { backgroundColor: theme?.surface || '#ffffff', borderColor: theme?.error || '#e53e3e' }]}>
                  <View style={styles.offlineTextWrapper}>
                    <Text style={[styles.offlineTitle, { color: theme?.error || '#e53e3e' }]}>No internet connection</Text>
                    <Text style={[styles.offlineSubtitle, { color: theme?.outline || '#718096' }]}>
                      {selectedCategoryParam === ''
                        ? 'Showing cached products from storage'
                        : 'Selected filters require data services'}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.retryButton, { backgroundColor: theme?.error || '#e53e3e' }]}
                    onPress={() => {
                      setPage(0);
                      fetchProducts(0, selectedCategoryParam, true);
                    }}
                  >
                    <Text style={[styles.retryButtonText, { color: theme?.onPrimary || '#ffffff' }]}>Try Again</Text>
                  </TouchableOpacity>
                </View>
              )}

              <View style={styles.searchSection} pointerEvents="box-none">
                <View style={[styles.searchBarContainer, { backgroundColor: theme?.surface || '#ffffff', borderColor: theme?.outlineVariant || '#e2e8f0' }]}>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    style={styles.searchIconButton}
                    onPress={() => {
                      if (localSearchText.trim()) {
                        navigateTo('search_results', { keyword: localSearchText.trim() });
                      }
                    }}
                  >
                    <SearchIcon color={theme?.outline || '#718096'} size={20} />
                  </TouchableOpacity>

                  <TextInput
                    style={[styles.searchInput, { color: theme?.onSurface || '#1a202c' }]}
                    placeholder={t('search_products')}
                    placeholderTextColor={theme?.outline || '#718096'}
                    value={localSearchText}
                    onChangeText={setLocalSearchText}
                    returnKeyType="search"
                    onSubmitEditing={() => {
                      if (localSearchText.trim()) {
                        navigateTo('search_results', { keyword: localSearchText.trim() });
                      }
                    }}
                    {...Platform.select({
                      web: { outlineStyle: 'none' } as any
                    })}
                  />

                  <TouchableOpacity
                    style={styles.filterBtn}
                    activeOpacity={0.7}
                    onPress={() => setIsBottomSheetVisible(true)}
                  >
                    <FilterIcon color={theme?.onSurface || '#1a202c'} size={20} />
                  </TouchableOpacity>
                </View>
              </View>

              <View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.categoriesContainer}>
                  {categories.map((cat) => {
                    const isCurrentActive = cat.id === activeCatId;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        onPress={() => selectCategory(cat.id, cat.value)}
                        style={[
                          styles.categoryPill,
                          { backgroundColor: theme?.surface || '#ffffff', borderColor: theme?.outlineVariant || '#e2e8f0' },
                          isCurrentActive && { backgroundColor: theme?.primary || '#004c73', borderColor: theme?.primary || '#004c73' }
                        ]}>
                        <Text style={[
                          styles.categoryText,
                          { color: theme?.onSurfaceVariant || '#4a5568' },
                          isCurrentActive && { color: theme?.onPrimary || '#ffffff', fontWeight: '600' }
                        ]}>
                          {cat.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* STATIC, HIGH-END BRAND SOLID BANNER WITH GEOMETRIC ACCENT LINES */}
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={handleOpenFlashSaleRedirect}
                style={styles.saleBanner}
              >
                {/* Abstract decorative layout patterns matching modern corporate apps */}
                <View style={[styles.patternCircle, styles.circleOne]} />
                <View style={[styles.patternCircle, styles.circleTwo]} />
                <View style={styles.patternLineDivider} />

                <View style={styles.saleTextCol}>
                  <Text style={styles.saleSubtitle}>EXCLUSIVES</Text>
                  <Text style={styles.saleTitle}>Flash Sale Live</Text>
                </View>

                <View style={styles.timerBadge}>
                  <ClockIcon color="#ffffff" size={14} />
                  <Text style={styles.timerText}>
                    {formatTime(timeLeft.hours)}:{formatTime(timeLeft.minutes)}:{formatTime(timeLeft.seconds)}
                  </Text>
                </View>
              </TouchableOpacity>

              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: theme?.onSurface || '#1a202c' }]}>
                  {selectedCategoryParam === '' ? t('new_arrival') : `${selectedCategoryParam}`}
                </Text>
                <TouchableOpacity activeOpacity={0.7}>
                  <Text style={[styles.seeAllText, { color: theme?.primary || '#004c73' }]}>{t('view_all')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          }
          ListFooterComponent={renderFooter}
          ListEmptyComponent={isOffline && selectedCategoryParam !== '' ? <EmptyOfflineState /> : null}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={theme?.primary || '#004c73'} />
          }
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={styles.listContent}
        />
      )}

      {/* Categories Bottom Sheet */}
      <Modal
        visible={isBottomSheetVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsBottomSheetVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setIsBottomSheetVisible(false)}>
          <View style={[styles.modalOverlay, { backgroundColor: 'rgba(17,28,45,0.4)' }]}>
            <TouchableWithoutFeedback>
              <SafeAreaView edges={['bottom']} style={[styles.bottomSheetContainer, { backgroundColor: theme?.surface || '#ffffff' }]}>
                <View style={[styles.bottomSheetHandle, { backgroundColor: theme?.outlineVariant || '#e2e8f0' }]} />

                <View style={styles.bottomSheetHeader}>
                  <Text style={[styles.bottomSheetTitle, { color: theme?.onSurface || '#1a202c' }]}>Filter by Category</Text>
                  <TouchableOpacity onPress={() => setIsBottomSheetVisible(false)}>
                    <Text style={[styles.closeModalButtonText, { color: theme?.primary || '#004c73' }]}>Done</Text>
                  </TouchableOpacity>
                </View>

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.bottomSheetScrollContent}
                >
                  <View style={styles.chipsGridContainer}>
                    {categories.map((cat) => {
                      const isCurrentActive = cat.id === activeCatId;
                      return (
                        <TouchableOpacity
                          key={`modal-${cat.id}`}
                          onPress={() => {
                            selectCategory(cat.id, cat.value);
                            setIsBottomSheetVisible(false);
                          }}
                          style={[
                            styles.modalCategoryPill,
                            { backgroundColor: theme?.background || '#f7fafc', borderColor: theme?.outlineVariant || '#e2e8f0' },
                            isCurrentActive && { backgroundColor: theme?.primary || '#004c73', borderColor: theme?.primary || '#004c73' }
                          ]}
                        >
                          <Text style={[
                            styles.categoryText,
                            { color: theme?.onSurfaceVariant || '#4a5568' },
                            isCurrentActive && { color: theme?.onPrimary || '#ffffff', fontWeight: '600' }
                          ]}>
                            {cat.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </SafeAreaView>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      <Modal
        visible={isPhoneModalVisible}
        animationType="slide"
        transparent={true}
        hardwareAccelerated
      >
        <View style={[styles.modalOverlay, { backgroundColor: 'rgba(17,28,45,0.5)' }]}>
          {/* 1. KeyboardAvoidingView on the outside */}
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={{ flex: 1, justifyContent: 'flex-end' }} // Ensures it pushes from bottom
          >
            {/* 2. SafeAreaView handles the bottom padding inside */}
            <SafeAreaView edges={['bottom']} style={[styles.phoneBottomSheetContainer, { backgroundColor: '#ffffff' }]}>
              <View style={styles.phoneBottomSheetHandle} />

              <ScrollView
                contentContainerStyle={styles.phoneContentWrapper}
                bounces={false}
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.phoneTitleText}>Phone Number</Text>
                <Text style={styles.phoneSubtitleText}>Please enter your Ethiopian phone number to continue</Text>

                <View style={styles.phoneInputRow}>
                  <View style={styles.countryCodeBadge}>
                    <Text style={styles.countryCodeText}>+251</Text>
                    <View style={styles.verticalDivider} />
                  </View>
                  <TextInput
                    style={styles.phoneNativeInput}
                    placeholder="911 234 567"
                    placeholderTextColor="#a0aec0"
                    keyboardType="phone-pad"
                    maxLength={9}
                    value={phoneNumberInput}
                    onChangeText={(text) => setPhoneNumberInput(text.replace(/[^0-9]/g, ''))}
                  />
                </View>

                <TouchableOpacity
                  style={[styles.savePhoneButton, { backgroundColor: theme?.primary || '#004c73' }]}
                  onPress={handleSavePhoneNumber}
                >
                  {isSavingPhone ? (
                    <ActivityIndicator color="#ffffff" size="small" />
                  ) : (
                    <Text style={styles.savePhoneButtonText}>Save</Text>
                  )}
                </TouchableOpacity>
              </ScrollView>
            </SafeAreaView>
          </KeyboardAvoidingView>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const { width, height } = Dimensions.get('window');
const HORIZONTAL_PADDING = 12;
const GAP = 10;
const cardWidth = (width - (HORIZONTAL_PADDING * 2) - GAP) / 2;

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: { paddingBottom: Spacing.xl },
  columnWrapper: {
    paddingHorizontal: HORIZONTAL_PADDING,
    gap: GAP,
    marginBottom: GAP,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
  },
  headerIconBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoText: {
    fontFamily: Platform.OS === 'ios' ? 'System' : 'sans-serif-medium',
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  offlineBanner: {
    marginHorizontal: Spacing.md,
    marginTop: Spacing.xs,
    marginBottom: Spacing.md,
    padding: Spacing.md,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  offlineTextWrapper: { flex: 1, paddingRight: Spacing.sm },
  offlineTitle: { fontSize: 16, fontWeight: '600' },
  offlineSubtitle: { marginTop: 2, fontSize: 13 },
  retryButton: { paddingVertical: Spacing.xs, paddingHorizontal: Spacing.md, borderRadius: 8 },
  retryButtonText: { fontWeight: '600' },
  searchSection: {
    paddingHorizontal: Spacing.md,

    marginTop: 20,    // Space above search bar
    marginBottom: 8,
    zIndex: 10
  },
  searchBarContainer: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  searchIconButton: { marginRight: 8 },
  searchInput: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    fontSize: 14,
  },
  filterBtn: { padding: Spacing.xs },
  categoriesContainer: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.xs, gap: 8 },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    paddingHorizontal: 18,
    borderRadius: 24,
    borderWidth: 1,
  },
  modalCategoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    paddingHorizontal: 18,
    borderRadius: 24,
    borderWidth: 1,
  },
  categoryText: {
    fontSize: 13
  },
  saleBanner: {
    marginHorizontal: Spacing.md,
    marginTop: Spacing.md,
    marginBottom: Spacing.lg,
    borderRadius: 12,
    paddingVertical: 20,
    paddingHorizontal: 22,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: '#7d4cbaff', // Premium Dark Purple
  },
  patternCircle: {
    position: 'absolute',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  circleOne: {
    width: 140,
    height: 140,
    top: -50,
    right: -20,
    backgroundColor: 'rgba(255, 255, 255, 0.01)',
  },
  circleTwo: {
    width: 220,
    height: 220,
    bottom: -90,
    right: -40,
  },
  patternLineDivider: {
    position: 'absolute',
    width: 1,
    height: '150%',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    transform: [{ rotate: '25deg' }],
    left: '55%',
  },
  saleTextCol: { flex: 1, zIndex: 2 },
  saleSubtitle: { fontWeight: '700', letterSpacing: 1.5, marginBottom: 3, color: '#E9D5FF', fontSize: 10, opacity: 0.85 },
  saleTitle: { fontSize: 20, fontWeight: '700', color: '#ffffff', letterSpacing: -0.2 },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    paddingVertical: 6,
    paddingHorizontal: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    backgroundColor: 'rgba(0, 0, 0, 0.15)',
    zIndex: 2
  },
  timerText: {
    fontFamily: Platform.OS === 'web' ? '"Geist Mono", monospace' : 'System',
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.3
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
  },
  sectionTitle: { fontSize: 18, fontWeight: '600' },
  seeAllText: { fontWeight: '600' },
  productCard: {
    width: cardWidth,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    ...Platform.select({
      web: { boxShadow: '0px 4px 12px rgba(17, 28, 45, 0.05)' } as any,
      ios: {
        shadowColor: '#111c2d',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: { elevation: 2 }
    })
  },
  productImageWrapper: {
    width: '100%',
    aspectRatio: 1.1,
    backgroundColor: '#eaeaea',
    position: 'relative'
  },
  productImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover'
  },
  fallbackImagePlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#cbd5e0'
  },
  imageOverlayGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 32,
    backgroundColor: 'rgba(0,0,0,0.02)'
  },
  productInfo: {
    padding: 12,
    gap: 3
  },
  productCategoryLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.5,
    marginBottom: 1
  },
  productName: { fontWeight: '600', fontSize: 14, lineHeight: 18 },
  price: { fontWeight: '700', fontSize: 15, marginTop: 1 },
  footerLoader: { alignItems: 'center', paddingVertical: Spacing.md, gap: Spacing.sm },
  loadingText: { fontSize: 13 },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  bottomSheetContainer: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: height * 0.5,
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingBottom: Platform.OS === 'ios' ? 34 : Spacing.md,
  },
  bottomSheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: Spacing.md,
    opacity: 0.4,
  },
  bottomSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  bottomSheetTitle: { fontSize: 18, fontWeight: '600' },
  closeModalButtonText: { fontWeight: '600' },
  bottomSheetScrollContent: { paddingBottom: Spacing.md },
  chipsGridContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  errorSectionContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: 64,
  },
  errorSectionIcon: { fontSize: 42, marginBottom: Spacing.md, opacity: 0.8 },
  errorSectionTitle: { fontSize: 18, textAlign: 'center', marginBottom: Spacing.xs },
  errorSectionSubtitle: { textAlign: 'center', lineHeight: 18, marginBottom: Spacing.lg },
  errorSectionButton: { paddingVertical: Spacing.sm, paddingHorizontal: Spacing.lg, borderRadius: 24 },
  errorSectionButtonText: { fontWeight: '600' },

  phoneBottomSheetContainer: {
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingTop: 12,
    paddingHorizontal: 24,
  },
  phoneBottomSheetHandle: {
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#e2e8f0',
    alignSelf: 'center'
  },
  phoneContentWrapper: { paddingBottom: 24 },
  phoneTitleText: { fontSize: 20, fontWeight: '700', color: '#1a202c', marginTop: 12 },
  phoneSubtitleText: { fontSize: 14, color: '#718096', marginTop: 4, marginBottom: 20 },
  phoneInputRow: { flexDirection: 'row', height: 50, borderWidth: 1, borderColor: '#e2e8f0', borderRadius: 8, alignItems: 'center', paddingHorizontal: 14 },
  countryCodeBadge: { flexDirection: 'row', alignItems: 'center' },
  countryCodeText: { fontSize: 16, fontWeight: '600', color: '#4a5568' },
  verticalDivider: { width: 1, height: 20, backgroundColor: '#cbd5e0', marginHorizontal: 12 },
  phoneNativeInput: { flex: 1, fontSize: 16, color: '#1a202c', padding: 0 },
  infoMessageRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 6 },
  infoIconSymbol: { fontSize: 14, color: '#718096' },
  infoBodyText: { fontSize: 13, color: '#718096' },
  savePhoneButton: { height: 48, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginTop: 24 },
  savePhoneButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '600' }
});