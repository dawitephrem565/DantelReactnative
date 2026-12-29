import OnboardingModal from '@/components/ui/OnboardingModal';
import CreateRequestModal from '@/components/screens/find-this-for-me/CreateRequestModal';
import { RoleSegmented } from '@/components/ui/RoleSegmented';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import {
  FilterIcon,
  SearchIcon
} from '@/components/ui/icons';
import { generateLeaderboard, getActiveResellerCount, getDateString, LeaderboardEntry } from '@/utils/leaderboard';
import { Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { Product, useNavigation } from '@/context/NavigationContext';
import { useTheme } from '@/hooks/use-theme';
import { useDantel } from '@/theme/useDantel';
import { commerceApi } from '@/lib/commerceApi';
import { PHONE_CACHE_KEY, phonePromptSeenKey } from '@/lib/authGate';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  Image,
  Keyboard,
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
import LottieView from 'lottie-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';

import { Platform as RNPlatform } from 'react-native';
let auth: any = null;
let firestore: any = null;
let messaging: any = null;
let crashlytics: any = null;
if (RNPlatform.OS !== 'web') {
  try { auth = require('@react-native-firebase/auth').default; } catch {}
  try { firestore = require('@react-native-firebase/firestore').default; } catch {}
  try {
    messaging = require('@react-native-firebase/messaging').default;
  } catch (e) {}
  try { crashlytics = require('@react-native-firebase/crashlytics').default; } catch {}
}

const API_BASE = 'https://dantel.org/mobileapi/newproductapi';
const PAGE_LIMIT = 10;
const CACHE_KEY = '@dantel_products_cache';
const ONBOARDING_KEY = '@dantel_has_seen_onboarding';

const CATEGORIES = [
  { id: '1', name: 'New Arrival', value: '', emoji: '✨' },
  { id: '2', name: 'Electronics', value: 'Electronics', emoji: '📱' },
  { id: '3', name: 'Fashion', value: 'Fashion', emoji: '👕' },
  { id: '4', name: 'Home & Kitchen', value: 'Home and Kitchen', emoji: '🏠' },
  { id: '5', name: 'Beauty & Care', value: 'Beauty and Personal Care', emoji: '💄' },
  { id: '6', name: 'Sports', value: 'Sport and outdoors', emoji: '⚽' },
  { id: '7', name: 'Health', value: 'Health and Wellness', emoji: '💊' },
  { id: '8', name: 'Toys & Games', value: 'Toys and Games', emoji: '🎮' },
  { id: '9', name: 'Automotive', value: 'Automotive', emoji: '🚗' },
  { id: '10', name: 'Luxury', value: 'Luxury Goods', emoji: '💎' },
  { id: '11', name: 'Baby & Kids', value: 'Baby & Kids', emoji: '👶' },
  { id: '12', name: 'Jewelry', value: 'Jewelry & Watches', emoji: '⌚' },
];

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const HORIZONTAL_PADDING = 16;
const GAP = 12;
const cardWidth = (SCREEN_WIDTH - (HORIZONTAL_PADDING * 2) - GAP) / 2;

export default function HomeScreen() {
  const { navigateTo } = useNavigation();
  const theme = (useDantel() as any).c as any;
  const { t } = useLanguage();
  const { user, isSignedIn } = useAuth();
  const userId: string | undefined = user?.uid || user?.id;

  const [products, setProducts] = useState<Product[]>([]);
  const [categories] = useState(CATEGORIES);
  const [activeCatId, setActiveCatId] = useState<string>('1');
  const [selectedCategoryParam, setSelectedCategoryParam] = useState<string>('');
  const [localSearchText, setLocalSearchText] = useState('');
  const [isBottomSheetVisible, setIsBottomSheetVisible] = useState(false);
  const [isRequestModalVisible, setIsRequestModalVisible] = useState(false);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [isOffline, setIsOffline] = useState(false);

  const [isPhoneModalVisible, setIsPhoneModalVisible] = useState(false);
  const [phoneNumberInput, setPhoneNumberInput] = useState('');
  const [isSavingPhone, setIsSavingPhone] = useState(false);
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [isLeaderboardVisible, setIsLeaderboardVisible] = useState(false);
  const [displayedPhoneIndex, setDisplayedPhoneIndex] = useState(0);
  const [displayedCount, setDisplayedCount] = useState(0);
  const [isOnboardingVisible, setIsOnboardingVisible] = useState(false);
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardEntry[]>([]);
  const [todayDate, setTodayDate] = useState('');

  const isFetching = useRef(false);
  const shimmerAnim = useRef(new Animated.Value(0.3)).current;
  const countAnim = useRef(new Animated.Value(0)).current;
  const phoneFadeAnim = useRef(new Animated.Value(1)).current;
  const phoneSlideAnim = useRef(new Animated.Value(0)).current;
  const lbRefreshInterval = useRef<any>(null);

  const refreshLeaderboard = useCallback(() => {
    const entries = generateLeaderboard();
    setLeaderboardData(entries);
    setTodayDate(getDateString());
    const target = getActiveResellerCount();
    countAnim.setValue(0);
    Animated.timing(countAnim, {
      toValue: target,
      duration: 2000,
      useNativeDriver: false,
    }).start();
    const listener = countAnim.addListener(({ value }) => {
      setDisplayedCount(Math.floor(value));
    });
    return () => countAnim.removeListener(listener);
  }, [countAnim]);

  useEffect(() => {
    const cleanup = refreshLeaderboard();
    lbRefreshInterval.current = setInterval(refreshLeaderboard, 30000);
    return () => {
      if (typeof cleanup === 'function') cleanup();
      clearInterval(lbRefreshInterval.current);
    };
  }, [refreshLeaderboard]);

  useEffect(() => {
    if (leaderboardData.length === 0) return;
    const interval = setInterval(() => {
      Animated.sequence([
        Animated.timing(phoneFadeAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
        Animated.timing(phoneSlideAnim, { toValue: -10, duration: 200, useNativeDriver: true }),
      ]).start(() => {
        setDisplayedPhoneIndex((prev) => (prev + 1) % leaderboardData.length);
        phoneSlideAnim.setValue(10);
        Animated.parallel([
          Animated.timing(phoneFadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(phoneSlideAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
        ]).start();
      });
    }, 3000);
    return () => clearInterval(interval);
  }, [leaderboardData.length]);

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

  const shimmerStyle = {
    opacity: shimmerAnim,
    backgroundColor: theme?.surfaceContainerHighest || '#e2e2e5',
  };

  const shimmerImageStyle = {
    opacity: shimmerAnim,
    backgroundColor: theme?.surfaceContainerHigh || '#e8e8ea',
  };

  const RenderSkeletonGrid = () => (
    <View style={{ paddingTop: 12, paddingHorizontal: HORIZONTAL_PADDING }}>
      {/* Search bar skeleton */}
      <Animated.View style={[styles.skeletonCard, { width: '100%', height: 48, borderRadius: 14, marginBottom: 16 }, shimmerStyle]} />
      {/* Category pills skeleton */}
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
        {[1, 2, 3, 4].map((key) => (
          <Animated.View key={key} style={[{ height: 38, borderRadius: 20, width: 80 }, shimmerStyle]} />
        ))}
      </View>
      {/* Banner skeleton */}
      <Animated.View style={[styles.skeletonCard, { width: '100%', height: 100, borderRadius: 16, marginBottom: 16 }, shimmerStyle]} />
      {/* Section header skeleton */}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <Animated.View style={[{ width: 3, height: 20, borderRadius: 2 }, shimmerStyle]} />
        <Animated.View style={[{ width: 120, height: 18, borderRadius: 4 }, shimmerStyle]} />
      </View>
      {/* Product grid skeleton - row 1 */}
      <View style={{ flexDirection: 'row', gap: GAP, marginBottom: GAP }}>
        {[1, 2].map((key) => (
          <View key={key} style={[styles.skeletonCard, { overflow: 'hidden' }]}>
            <Animated.View style={[{ width: '100%', height: 140, borderRadius: 0 }, shimmerImageStyle]} />
            <View style={{ padding: 10 }}>
              <Animated.View style={[{ width: '40%', height: 10, borderRadius: 3, marginBottom: 6 }, shimmerStyle]} />
              <Animated.View style={[{ width: '80%', height: 12, borderRadius: 3, marginBottom: 6 }, shimmerStyle]} />
              <Animated.View style={[{ width: '30%', height: 14, borderRadius: 3 }, shimmerStyle]} />
            </View>
          </View>
        ))}
      </View>
      {/* Product grid skeleton - row 2 */}
      <View style={{ flexDirection: 'row', gap: GAP }}>
        {[3, 4].map((key) => (
          <View key={key} style={[styles.skeletonCard, { overflow: 'hidden' }]}>
            <Animated.View style={[{ width: '100%', height: 140, borderRadius: 0 }, shimmerImageStyle]} />
            <View style={{ padding: 10 }}>
              <Animated.View style={[{ width: '40%', height: 10, borderRadius: 3, marginBottom: 6 }, shimmerStyle]} />
              <Animated.View style={[{ width: '80%', height: 12, borderRadius: 3, marginBottom: 6 }, shimmerStyle]} />
              <Animated.View style={[{ width: '30%', height: 14, borderRadius: 3 }, shimmerStyle]} />
            </View>
          </View>
        ))}
      </View>
    </View>
  );

  const handleOpenFlashSaleRedirect = async () => {
    console.log('[FlashSale] Card clicked — sending to Crashlytics before redirect');
    console.log('[FlashSale] Timestamp:', new Date().toISOString());
    console.log('[FlashSale] Screen: home | Action: flash_sale');

    if (crashlytics) {
      try {
        crashlytics().log('Flash Sale clicked from home screen');
        crashlytics().setAttributes({ screen: 'home', action: 'flash_sale', timestamp: new Date().toISOString() });
        crashlytics().recordError(new Error('TEST CRASH: Flash Sale button pressed'));
        await crashlytics().sendUnsentReports();
        console.log('[FlashSale] Crash report sent to Crashlytics');
      } catch (e: any) {
        console.error('[FlashSale] Crashlytics error:', e?.message);
      }
    } else {
      console.log('[FlashSale] Crashlytics not available (web mode) — skipped');
    }

    const targetUrl = 'https://www.dantel.org/flashsales';
    console.log('[FlashSale] Redirecting to:', targetUrl);
    try {
      const isSupported = await Linking.canOpenURL(targetUrl);
      if (isSupported) {
        await Linking.openURL(targetUrl);
      } else {
        console.warn("[FlashSale] Cannot open URL:", targetUrl);
      }
    } catch (error) {
      console.error("[FlashSale] Redirect failed:", error);
    }
  };

  useEffect(() => {
    let isMounted = true;

    const initializeMessaging = async () => {
      if (!messaging || !auth || !auth().currentUser) return;
      try {
        const hasPermission = await messaging().hasPermission();
        if (hasPermission !== messaging.AuthorizationStatus.AUTHORIZED && hasPermission !== messaging.AuthorizationStatus.PROVISIONAL) {
            await messaging().requestPermission();
        }
        const token = await messaging().getToken();
        if (token && isMounted) {
           await firestore().collection('Users').doc(auth().currentUser.uid).set({
               fcm_token: token,
           }, { merge: true });
        }
        await messaging().subscribeToTopic('all_users');
      } catch (err) {
         console.error('FCM Error:', err);
      }
    };

    initializeMessaging();
    return () => { isMounted = false; };
  }, []);

  // The server profile is the source of truth for the phone number. A local
  // cache only suppresses the prompt once we know the server has it.
  useEffect(() => {
    let isMounted = true;
    if (!isSignedIn || !userId) {
      setIsPhoneModalVisible(false);
      return;
    }

    const checkProfilePhone = async () => {
      try {
        const cachedPhone = await AsyncStorage.getItem(PHONE_CACHE_KEY);
        if (cachedPhone || !isMounted) return;
        const promptSeenKey = phonePromptSeenKey(userId);
        if (await AsyncStorage.getItem(promptSeenKey)) return;
        const me = await commerceApi.post<{ phone?: string | null }>('profile/me', {});
        if (!isMounted) return;
        if (me?.phone) {
          await AsyncStorage.setItem(PHONE_CACHE_KEY, me.phone);
          return;
        }
        setIsPhoneModalVisible(true);
      } catch (err) {
        console.error('Error checking profile phone:', err);
      }
    };

    checkProfilePhone();
    return () => { isMounted = false; };
  }, [isSignedIn, userId]);

  useEffect(() => {
    AsyncStorage.getItem(ONBOARDING_KEY).then((val) => {
      if (!val) setIsOnboardingVisible(true);
    });
  }, []);

  const handleOnboardingComplete = async () => {
    await AsyncStorage.setItem(ONBOARDING_KEY, 'true');
    setIsOnboardingVisible(false);
  };

  const dismissPhonePrompt = async () => {
    setIsPhoneModalVisible(false);
    setPhoneError(null);
    try {
      if (userId) await AsyncStorage.setItem(phonePromptSeenKey(userId), 'true');
    } catch {}
  };

  const handleSavePhoneNumber = async () => {
    const digits = phoneNumberInput.trim();
    if (digits.length < 9) return;
    setIsSavingPhone(true);
    setPhoneError(null);
    try {
      const result = await commerceApi.post<{ phone?: string }>('profile/set_phone', { phone: digits });
      const saved = result?.phone || `+251${digits.replace(/^0/, '')}`;
      await AsyncStorage.setItem(PHONE_CACHE_KEY, saved);
      setPhoneNumberInput('');
      setIsPhoneModalVisible(false);
    } catch (err: any) {
      const code = err?.code || '';
      setPhoneError(
        code === 'phone_in_use'
          ? 'This phone number is already linked to another account.'
          : code === 'invalid_phone'
            ? 'Enter a valid Ethiopian phone number, e.g. 0912345678.'
            : code === 'sign_in_required'
              ? 'Your session expired. Please sign out and sign in again.'
              : code === 'profile_unavailable' || code === 'server_error' || code === 'rate_limited'
                ? 'Our profile service is busy right now. Please try again in a moment.'
                : 'Could not save your phone number. Check your connection and try again.',
      );
    } finally {
      setIsSavingPhone(false);
    }
  };

  const loadCachedProducts = async () => {
    try {
      const cachedData = await AsyncStorage.getItem(CACHE_KEY);
      if (cachedData) {
        const parsedProducts = JSON.parse(cachedData);
        if (parsedProducts && Array.isArray(parsedProducts)) setProducts(parsedProducts);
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
      if (categoryParam === '') await loadCachedProducts();
      else setProducts([]);
    } finally {
      setLoading(false);
      isFetching.current = false;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const offlineStatus = state.isConnected === false;
      setIsOffline(offlineStatus);
      if (!offlineStatus) fetchProducts(0, selectedCategoryParam, true);
      else if (selectedCategoryParam === '') loadCachedProducts();
    });
    return () => unsubscribe();
  }, [fetchProducts, selectedCategoryParam]);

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
    if (isOffline && selectedCategoryParam === '') await loadCachedProducts();
    else await fetchProducts(0, selectedCategoryParam, true);
    setRefreshing(false);
  };

  const selectCategory = async (catId: string, catValue: string) => {
    setActiveCatId(catId);
    setSelectedCategoryParam(catValue);
    setPage(0);
    setHasMore(true);
    if (isOffline) {
      if (catValue === '') await loadCachedProducts();
      else setProducts([]);
    } else {
      setProducts([]);
      await fetchProducts(0, catValue, true);
    }
  };

  const renderProduct = ({ item }: { item: Product }) => {
    if (!item) return null;
    const price = item.product_price ?? 0;
    const oldPrice = item.product_old_price ?? 0;
    const discountPct =
      item.product_discount_percent && item.product_discount_percent > 0
        ? Math.round(item.product_discount_percent)
        : oldPrice > price && oldPrice > 0
          ? Math.round(((oldPrice - price) / oldPrice) * 100)
          : 0;
    const hasDiscount = discountPct > 0 && price > 0;
    return (
      <TouchableOpacity
        style={[styles.productCard, { backgroundColor: theme?.surfaceContainerLowest || '#ffffff', borderColor: theme?.outlineVariant || '#E1E3E5' }]}
        activeOpacity={0.9}
        onPress={() => navigateTo('shop_product', item)}>
        <View style={styles.productImageWrapper}>
          {item.product_image ? (
            <Image source={{ uri: item.product_image }} style={styles.productImage} />
          ) : (
            <View style={[styles.fallbackImagePlaceholder, { backgroundColor: theme?.surfaceContainer || '#eef0f3' }]} />
          )}
          {hasDiscount && (
            <View style={styles.discountBadge}>
              <Text style={styles.discountBadgeText}>-{discountPct}%</Text>
            </View>
          )}
        </View>
        <View style={styles.productInfo}>
          <Text style={[styles.productName, { color: theme?.onSurface || '#14233B' }]} numberOfLines={2}>
            {item.product_name || 'Premium Item'}
          </Text>
          <Text style={{ color: theme?.onSurface || '#14233B', fontSize: 15, fontWeight: '700', marginTop: 4 }}>
            Br {price.toLocaleString()}
          </Text>
          <Text style={{ color: theme?.onSurfaceVariant || '#5A6577', fontSize: 12, marginTop: 2 }}>
            1–2 days · COD
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderFooter = () => {
    if (!loading) return <View style={{ height: Spacing.xl }} />;
    return (
      <View style={styles.footerLoader}>
        <ActivityIndicator color={theme?.primary || '#155EEF'} size="small" />
        <Text style={[styles.loadingText, { color: theme?.outline || '#717880' }]}>Loading products...</Text>
        <View style={{ height: Spacing.xl }} />
      </View>
    );
  };

  const EmptyOfflineState = () => (
    <View style={styles.errorSectionContainer}>
      <View style={[styles.errorIconCircle, { backgroundColor: theme?.surfaceContainerHighest || '#e2e2e5' }]}>
        <Text style={{ fontSize: 28 }}>🌐</Text>
      </View>
      <Text style={[styles.errorSectionTitle, { color: theme?.onSurface || '#1a1c1e' }]}>No Internet Connection</Text>
      <Text style={[styles.errorSectionSubtitle, { color: theme?.outline || '#717880' }]}>
        Can't load content while offline. Tap to retry.
      </Text>
      <TouchableOpacity
        style={[styles.errorSectionButton, { backgroundColor: theme?.primary || '#155EEF' }]}
        activeOpacity={0.8}
        onPress={() => { setPage(0); fetchProducts(0, selectedCategoryParam, true); }}>
        <Text style={[styles.errorSectionButtonText, { color: theme?.onPrimary || '#ffffff' }]}>Retry</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme?.background || '#f9f9fc' }]} edges={['top']}>

      <OnboardingModal visible={isOnboardingVisible} onComplete={handleOnboardingComplete} />

      {/* Earn | Shop | Sell lens switch — always visible */}
      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 4 }}>
        <RoleSegmented />
      </View>

      {loading && products.length === 0 ? (
        <RenderSkeletonGrid />
      ) : (
        <FlatList
          data={Array.isArray(products) ? products : []}
          keyExtractor={(item) => item?.id ? String(item.id) : Math.random().toString()}
          renderItem={renderProduct}
          numColumns={2}
          ListHeaderComponent={
            <View>
              {/* Offline Banner */}
              {isOffline && (
                <View style={[styles.offlineBanner, { backgroundColor: theme?.surfaceContainer || '#eeeef0' }]}>
                  <View style={styles.offlineIndicator} />
                  <Text style={[styles.offlineTitle, { color: theme?.error || '#ba1a1a' }]}>No internet connection</Text>
                  <TouchableOpacity
                    style={[styles.offlineRetryBtn, { backgroundColor: theme?.error || '#ba1a1a' }]}
                    onPress={() => { setPage(0); fetchProducts(0, selectedCategoryParam, true); }}>
                    <Text style={styles.offlineRetryText}>Retry</Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Search Bar + Camera snap */}
              <View style={styles.searchSection}>
                <View style={[styles.searchBarContainer, { backgroundColor: theme?.surface || '#ffffff', borderColor: theme?.outlineVariant || '#c0c7d0' }]}>
                  <SearchIcon color={theme?.outline || '#717880'} size={18} />
                  <TextInput
                    style={[styles.searchInput, { color: theme?.onSurface || '#1a1c1e' }]}
                    placeholder={t('search_products')}
                    placeholderTextColor={theme?.outline || '#717880'}
                    value={localSearchText}
                    onChangeText={setLocalSearchText}
                    returnKeyType="search"
                    onSubmitEditing={() => {
                      if (localSearchText.trim()) navigateTo('search_results', { keyword: localSearchText.trim() });
                    }}
                    {...Platform.select({ web: { outlineStyle: 'none' } as any })}
                  />
                  <TouchableOpacity
                    style={styles.filterBtn}
                    activeOpacity={0.7}
                    onPress={() => setIsBottomSheetVisible(true)}>
                    <FilterIcon color={theme?.onSurface || '#1a1c1e'} size={18} />
                  </TouchableOpacity>
                </View>
                <TouchableOpacity
                  style={[styles.cameraBtn, { backgroundColor: theme?.surfaceContainerLowest || '#ffffff', borderColor: theme?.outlineVariant || '#E1E3E5' }]}
                  activeOpacity={0.7}
                  onPress={() => setIsRequestModalVisible(true)}
                  accessibilityLabel="Post any product you are looking for">
                  <MaterialCommunityIcons name="camera-plus-outline" size={20} color={theme?.onSurface || '#14233B'} />
                </TouchableOpacity>
              </View>

              {/* Category tiles */}
              <View style={styles.categoriesWrapper}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoriesContent}>
                  {categories.map((cat) => {
                    const isActive = cat.id === activeCatId;
                    return (
                      <TouchableOpacity
                        key={cat.id}
                        onPress={() => selectCategory(cat.id, cat.value)}
                        activeOpacity={0.85}
                        style={styles.catTile}>
                        <View
                          style={[
                            styles.catThumb,
                            {
                              backgroundColor: isActive ? (theme?.primaryContainer || '#EAF2FF') : (theme?.surfaceContainerLow || '#F7F9FC'),
                              borderColor: isActive ? (theme?.primary || '#0843A2') : (theme?.outlineVariant || '#E1E3E5'),
                              borderWidth: isActive ? 2 : 1,
                            },
                          ]}>
                          <Text style={styles.catThumbEmoji}>{cat.emoji}</Text>
                        </View>
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.catTileLabel,
                            { color: isActive ? (theme?.onSurface || '#14233B') : (theme?.onSurfaceVariant || '#5A6577') },
                            isActive && { fontWeight: '700' },
                          ]}>
                          {cat.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Section Header */}
              <View style={styles.sectionHeader}>
                <View style={styles.sectionHeaderLeft}>
                  <View style={[styles.sectionIndicator, { backgroundColor: theme?.primary || '#155EEF' }]} />
                  <Text style={[styles.sectionTitle, { color: theme?.onSurface || '#1a1c1e' }]}>
                    {selectedCategoryParam === '' ? t('new_arrival') : selectedCategoryParam}
                  </Text>
                </View>
                <TouchableOpacity activeOpacity={0.7} style={styles.seeAllBtn}>
                  <Text style={[styles.seeAllText, { color: theme?.primary || '#155EEF' }]}>{t('view_all')}</Text>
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
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={theme?.primary || '#155EEF'} />
          }
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={styles.listContent}
        />
      )}

      {/* New request (find-it) bottom sheet — opened by the camera icon */}
      {isRequestModalVisible && (
        <CreateRequestModal
          onClose={() => setIsRequestModalVisible(false)}
          onCreated={() => setIsRequestModalVisible(false)}
        />
      )}

      {/* Categories Bottom Sheet */}
      <Modal visible={isBottomSheetVisible} animationType="slide" transparent={true} onRequestClose={() => setIsBottomSheetVisible(false)}>
        <TouchableWithoutFeedback onPress={() => setIsBottomSheetVisible(false)}>
          <View style={[styles.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.35)' }]}>
            <TouchableWithoutFeedback>
              <SafeAreaView edges={['bottom']} style={[styles.bottomSheetContainer, { backgroundColor: theme?.surface || '#ffffff' }]}>
                <View style={[styles.bottomSheetHandle, { backgroundColor: theme?.outlineVariant || '#c0c7d0' }]} />
                <View style={styles.bottomSheetHeader}>
                  <Text style={[styles.bottomSheetTitle, { color: theme?.onSurface || '#1a1c1e' }]}>Filter by Category</Text>
                  <TouchableOpacity onPress={() => setIsBottomSheetVisible(false)}>
                    <Text style={[styles.closeModalButtonText, { color: theme?.primary || '#155EEF' }]}>Done</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.bottomSheetScrollContent}>
                  <View style={styles.chipsGridContainer}>
                    {categories.map((cat) => {
                      const isActive = cat.id === activeCatId;
                      return (
                        <TouchableOpacity
                          key={`modal-${cat.id}`}
                          onPress={() => { selectCategory(cat.id, cat.value); setIsBottomSheetVisible(false); }}
                          style={[
                            styles.modalCategoryPill,
                            { backgroundColor: theme?.surfaceContainerHigh || '#e8e8ea' },
                            isActive && { backgroundColor: theme?.primary || '#155EEF' },
                          ]}>
                          <Text style={styles.categoryEmoji}>{cat.emoji}</Text>
                          <Text style={[
                            styles.categoryText,
                            { color: theme?.onSurfaceVariant || '#41474f' },
                            isActive && { color: '#ffffff' },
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

      {/* Phone Number Modal */}
      <Modal visible={isPhoneModalVisible} animationType="slide" transparent={true} hardwareAccelerated onRequestClose={() => void dismissPhonePrompt()}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={[styles.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.4)' }]}>
            <KeyboardAvoidingView
              behavior="padding"
              style={{ flex: 1, justifyContent: 'flex-end' }}
            >
              <TouchableWithoutFeedback>
                <SafeAreaView edges={['bottom']} style={[styles.phoneBottomSheetContainer, { backgroundColor: theme?.surface || '#ffffff' }]}>
                  <View style={[styles.phoneBottomSheetHandle, { backgroundColor: theme?.outlineVariant || '#c0c7d0' }]} />
                  <ScrollView contentContainerStyle={styles.phoneContentWrapper} bounces={false} showsVerticalScrollIndicator={false}>
                    <View style={[styles.phoneIconCircle, { backgroundColor: theme?.primary || '#155EEF' }]}>
                      <Text style={{ fontSize: 24, color: '#ffffff' }}>📞</Text>
                    </View>
                    <Text style={[styles.phoneTitleText, { color: theme?.onSurface || '#1a1c1e' }]}>Phone Number</Text>
                    <Text style={[styles.phoneSubtitleText, { color: theme?.outline || '#717880' }]}>
                      Please enter your Ethiopian phone number to continue
                    </Text>
                    <View style={[styles.phoneInputRow, { borderColor: theme?.outlineVariant || '#c0c7d0', backgroundColor: theme?.surfaceContainerLow || '#f3f3f6' }]}>
                      <View style={styles.countryCodeBadge}>
                        <Text style={[styles.countryCodeText, { color: theme?.onSurface || '#1a1c1e' }]}>+251</Text>
                        <View style={[styles.verticalDivider, { backgroundColor: theme?.outlineVariant || '#c0c7d0' }]} />
                      </View>
                      <TextInput
                        style={[styles.phoneNativeInput, { color: theme?.onSurface || '#1a1c1e' }]}
                        placeholder="911 234 567"
                        placeholderTextColor={theme?.outline || '#717880'}
                        keyboardType="phone-pad"
                        maxLength={9}
                        value={phoneNumberInput}
                        onChangeText={(text) => {
                          setPhoneNumberInput(text.replace(/[^0-9]/g, ''));
                          if (phoneError) setPhoneError(null);
                        }}
                      />
                    </View>
                    {phoneError ? (
                      <Text style={{ color: '#B91C1C', fontSize: 13, marginTop: 8 }}>{phoneError}</Text>
                    ) : null}
                    <TouchableOpacity
                      style={[styles.savePhoneButton, { backgroundColor: theme?.primary || '#155EEF' }]}
                      onPress={handleSavePhoneNumber}
                      activeOpacity={0.8}>
                      {isSavingPhone ? (
                        <ActivityIndicator color="#ffffff" size="small" />
                      ) : (
                        <Text style={styles.savePhoneButtonText}>Save</Text>
                      )}
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => void dismissPhonePrompt()} activeOpacity={0.7} style={{ alignSelf: 'center', paddingVertical: 12 }}>
                      <Text style={{ color: theme?.outline || '#717880', fontSize: 14 }}>Not now</Text>
                    </TouchableOpacity>
                  </ScrollView>
                </SafeAreaView>
              </TouchableWithoutFeedback>
            </KeyboardAvoidingView>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Leaderboard Modal */}
      <Modal visible={isLeaderboardVisible} animationType="slide" transparent={true} onRequestClose={() => setIsLeaderboardVisible(false)}>
        <TouchableWithoutFeedback onPress={() => setIsLeaderboardVisible(false)}>
          <View style={[styles.modalOverlay, { backgroundColor: 'rgba(0,0,0,0.4)' }]}>
            <TouchableWithoutFeedback>
              <SafeAreaView edges={['bottom']} style={[styles.leaderboardContainer, { backgroundColor: theme?.surface || '#ffffff' }]}>
                <View style={[styles.leaderboardHandle, { backgroundColor: theme?.outlineVariant || '#c0c7d0' }]} />
                <View style={styles.leaderboardHeader}>
                  <View>
                    <Text style={[styles.leaderboardTitle, { color: theme?.onSurface || '#1a1c1e' }]}>{t('reseller_leaderboard')}</Text>
                    <Text style={[styles.leaderboardSubtitle, { color: theme?.outline || '#717880' }]}>{todayDate || t('top_earners')}</Text>
                  </View>
                  <TouchableOpacity onPress={() => setIsLeaderboardVisible(false)} style={[styles.leaderboardCloseBtn, { backgroundColor: theme?.surfaceContainerHigh || '#e8e8ea' }]}>
                    <Text style={{ fontSize: 18, color: theme?.onSurface || '#1a1c1e' }}>✕</Text>
                  </TouchableOpacity>
                </View>
                <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.leaderboardScroll}>
                  {leaderboardData.map((entry, index) => (
                    <View key={entry.rank} style={[styles.leaderboardRow, index < leaderboardData.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme?.outlineVariant || '#c0c7d0' }]}>
                      <View style={[styles.leaderboardRank, entry.rank <= 3 && { backgroundColor: theme?.primary || '#155EEF' }]}>
                        <Text style={[styles.leaderboardRankText, entry.rank <= 3 ? { color: '#ffffff' } : { color: theme?.onSurface || '#1a1c1e' }]}>
                          {entry.rank}
                        </Text>
                      </View>
                      <View style={styles.leaderboardAvatar}>
                        <Text style={styles.leaderboardAvatarEmoji}>{entry.emoji}</Text>
                      </View>
                      <View style={styles.leaderboardInfo}>
                        <Text style={[styles.leaderboardPhone, { color: theme?.onSurface || '#1a1c1e' }]} numberOfLines={1} ellipsizeMode="tail">{entry.phone}</Text>
                        <Text style={[styles.leaderboardLabel, { color: theme?.primary || '#155EEF' }]}>{entry.label}</Text>
                      </View>
                      <View style={styles.leaderboardStats}>
                        <Text style={[styles.leaderboardEarnings, { color: theme?.onSurface || '#1a1c1e' }]}>
                          Br {entry.earnings.toLocaleString()}
                        </Text>
                        <Text style={[styles.leaderboardReferrals, { color: theme?.outline || '#717880' }]}>
                          {entry.referrals}
                        </Text>
                      </View>
                    </View>
                  ))}
                </ScrollView>
                <View style={[styles.leaderboardFooter, { borderTopColor: theme?.outlineVariant || '#c0c7d0' }]}>
                  <Text style={[styles.leaderboardFooterText, { color: theme?.outline || '#717880' }]}>
                    {t('not_ranked')}
                  </Text>
                </View>
              </SafeAreaView>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  listContent: { paddingBottom: Spacing.xl },
  columnWrapper: {
    paddingHorizontal: HORIZONTAL_PADDING,
    gap: GAP,
    marginBottom: GAP,
  },

  // (header removed - clean minimal top)

  // Offline Banner
  offlineBanner: {
    marginHorizontal: Spacing.md,
    marginBottom: 8,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  offlineIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
  },
  offlineTitle: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
  },
  offlineRetryBtn: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  offlineRetryText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },

  // Search
  searchSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Spacing.md,
    paddingTop: 12,
    marginBottom: 12,
  },
  searchBarContainer: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
  },
  cameraBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInput: {
    flex: 1,
    height: '100%',
    paddingVertical: 0,
    fontSize: 15,
    fontFamily: 'DMSans_400Regular',
  },
  filterBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Categories
  categoriesWrapper: {
    marginBottom: 12,
    marginTop: 12,
  },
  categoriesContent: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    gap: 10,
  },
  catTile: {
    width: 64,
    alignItems: 'center',
    gap: 6,
  },
  catThumb: {
    width: 64,
    height: 64,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catThumbEmoji: {
    fontSize: 26,
  },
  catTileLabel: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 20,
    gap: 6,
  },
  categoryEmoji: {
    fontSize: 14,
  },
  categoryText: {
    fontSize: 13,
    fontWeight: '500',
    fontFamily: 'Inter_500Medium',
  },
  modalCategoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 20,
    gap: 6,
  },

  // Flash Sale + Social Proof Banner
  saleBanner: {
    marginHorizontal: Spacing.md,
    marginTop: 8,
    marginBottom: Spacing.md,
    borderRadius: 16,
    overflow: 'hidden',
  },
  saleBannerBg: {
    position: 'relative',
    overflow: 'hidden',
  },
  saleBannerDecor: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
  },
  saleCircle: {
    position: 'absolute',
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  saleBannerContent: {
    flexDirection: 'row',
    paddingVertical: 16,
    paddingHorizontal: 20,
    alignItems: 'center',
    minHeight: 100,
  },
  saleBannerTextCol: {
    flex: 1,
    gap: 3,
    paddingRight: 12,
  },
  saleBannerTag: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  saleBannerTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.3,
  },
  saleBannerDesc: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
  },
  saleBannerLottieWrap: {
    width: 90,
    height: 90,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  saleBannerLottie: {
    width: '100%',
    height: '100%',
  },

  // Social Bar (attached to flash sale)
  socialBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  socialBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  socialBarBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  socialBarBadgeText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  socialBarLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  socialBarLive: {
    fontSize: 10,
    marginTop: 1,
  },
  socialBarRotating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    justifyContent: 'center',
  },
  socialBarRotatingCol: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 1,
  },
  socialBarEmoji: {
    fontSize: 18,
  },
  socialBarPhone: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Platform.OS === 'web' ? '"Geist Mono", monospace' : 'System',
  },
  socialBarEarnings: {
    fontSize: 13,
    fontWeight: '700',
  },
  socialBarArrowWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  socialBarArrow: {
    fontSize: 22,
    fontWeight: '300',
  },

  // Leaderboard Modal
  leaderboardContainer: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: SCREEN_HEIGHT * 0.75,
    paddingTop: 12,
  },
  leaderboardHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 8,
    opacity: 0.5,
  },
  leaderboardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  leaderboardTitle: {
    fontSize: 20,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.3,
  },
  leaderboardSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  leaderboardCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  leaderboardScroll: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  leaderboardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 8,
  },
  leaderboardRank: {
    width: 26,
    height: 26,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  leaderboardRankText: {
    fontSize: 12,
    fontWeight: '700',
  },
  leaderboardAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  leaderboardAvatarEmoji: {
    fontSize: 18,
  },
  leaderboardInfo: {
    flex: 1,
    gap: 2,
    flexShrink: 1,
    minWidth: 0,
  },
  leaderboardPhone: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Platform.OS === 'web' ? '"Geist Mono", monospace' : 'System',
  },
  leaderboardLabel: {
    fontSize: 10,
    fontWeight: '600',
  },
  leaderboardStats: {
    alignItems: 'flex-end',
    gap: 2,
    flexShrink: 0,
    minWidth: 80,
  },
  leaderboardEarnings: {
    fontSize: 13,
    fontWeight: '700',
  },
  leaderboardReferrals: {
    fontSize: 10,
  },
  leaderboardFooter: {
    paddingVertical: 14,
    paddingHorizontal: Spacing.md,
    borderTopWidth: 1,
    alignItems: 'center',
  },
  leaderboardFooterText: {
    fontSize: 12,
  },

  // Section Header
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    marginBottom: 8,
  },
  sectionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionIndicator: {
    width: 3,
    height: 20,
    borderRadius: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: -0.2,
  },
  seeAllBtn: {
    paddingVertical: 4,
    paddingHorizontal: 12,
  },
  seeAllText: {
    fontWeight: '600',
    fontSize: 13,
  },

  // Product Cards
  productCard: {
    width: cardWidth,
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
  },
  productImageWrapper: {
    width: '100%',
    aspectRatio: 4 / 3,
    position: 'relative',
  },
  productImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  fallbackImagePlaceholder: {
    width: '100%',
    height: '100%',
  },
  priceBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  priceBadgeText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  discountBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    backgroundColor: '#E53935',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    zIndex: 2,
  },
  discountBadgeText: {
    color: '#ffffff',
    fontSize: 11.5,
    fontWeight: '800',
  },
  oldPriceText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    fontWeight: '600',
    textDecorationLine: 'line-through',
    marginBottom: 1,
  },
  discountPriceText: {
    color: '#4ADE80',
    fontSize: 14,
    fontWeight: '800',
  },
  productInfo: {
    padding: 12,
    gap: 4,
  },
  productCategoryLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  productName: {
    fontWeight: '600',
    fontSize: 14,
    fontFamily: 'DMSans_600SemiBold',
    lineHeight: 18,
  },
  productMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  ratingBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  ratingText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  // Skeleton
  skeletonCard: {
    width: cardWidth,
    height: 220,
    borderRadius: 16,
    marginBottom: 0,
  },

  // Footer
  footerLoader: {
    alignItems: 'center',
    paddingVertical: Spacing.md,
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
  },

  // Bottom Sheet
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  bottomSheetContainer: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: SCREEN_HEIGHT * 0.5,
    paddingTop: 12,
    paddingHorizontal: Spacing.md,
    paddingBottom: Platform.OS === 'ios' ? 34 : Spacing.md,
  },
  bottomSheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: Spacing.md,
    opacity: 0.5,
  },
  bottomSheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  bottomSheetTitle: {
    fontSize: 18,
    fontFamily: 'Inter_600SemiBold',
  },
  closeModalButtonText: {
    fontWeight: '600',
  },
  bottomSheetScrollContent: {
    paddingBottom: Spacing.md,
  },
  chipsGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  // Error
  errorSectionContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: 64,
  },
  errorIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  errorSectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter_600SemiBold',
    textAlign: 'center',
    marginBottom: 4,
  },
  errorSectionSubtitle: {
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: Spacing.md,
  },
  errorSectionButton: {
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: 24,
  },
  errorSectionButtonText: {
    fontWeight: '600',
    color: '#ffffff',
  },

  // Phone Modal
  phoneBottomSheetContainer: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 12,
    paddingHorizontal: 24,
  },
  phoneBottomSheetHandle: {
    width: 40,
    height: 5,
    borderRadius: 3,
    alignSelf: 'center',
    marginBottom: 8,
  },
  phoneContentWrapper: {
    paddingBottom: 24,
    alignItems: 'center',
  },
  phoneIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 16,
  },
  phoneTitleText: {
    fontSize: 20,
    fontFamily: 'Inter_700Bold',
    marginBottom: 4,
  },
  phoneSubtitleText: {
    fontSize: 14,
    marginBottom: 24,
    textAlign: 'center',
  },
  phoneInputRow: {
    flexDirection: 'row',
    height: 52,
    borderWidth: 1,
    borderRadius: 14,
    alignItems: 'center',
    paddingHorizontal: 16,
    width: '100%',
  },
  countryCodeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  countryCodeText: {
    fontSize: 16,
    fontWeight: '600',
  },
  verticalDivider: {
    width: 1,
    height: 24,
    marginHorizontal: 12,
  },
  phoneNativeInput: {
    flex: 1,
    fontSize: 16,
    padding: 0,
  },
  savePhoneButton: {
    height: 50,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
    width: '100%',
  },
  savePhoneButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});
