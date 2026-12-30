import { track } from '@/lib/analytics';
import { goBackOrFallback } from '@/lib/navigation';
import { Product, useNavigation } from '@/context/NavigationContext';
import SellOnSocialSheet from '@/components/ui/SellOnSocialSheet';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const API_BASE = 'https://dantel.org/mobileapi/newproductapi';
const PAGE_LIMIT = 10;

const NAVY = '#0B2C50';
const BLUE = '#155EEF';
const BG = '#F5F6FA';
const INK = '#0F172A';
const MUTED = '#6B7280';
const GREEN = '#006838';

const PRESET_TARGETS = [500, 1000, 2000];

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

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const HORIZONTAL_PADDING = 16;
const GAP = 12;
const cardWidth = (SCREEN_WIDTH - HORIZONTAL_PADDING * 2 - GAP) / 2;

function commissionOf(item: any, price: number): number {
  const c = Number(
    item?.commission ||
      item?.product_commission ||
      item?.affiliate?.current_markup ||
      0,
  );
  if (c > 0) return Math.round(c);
  return Math.round(price * 0.2);
}

export default function MakeMoneyScreen() {
  const { navigateTo } = useNavigation();

  // Daily target
  const [target, setTarget] = useState<number | null>(null);
  const [changingTarget, setChangingTarget] = useState(false);
  const [customVisible, setCustomVisible] = useState(false);
  const [customValue, setCustomValue] = useState('');

  // Catalog (same API as Home)
  const [products, setProducts] = useState<Product[]>([]);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [activeCatId, setActiveCatId] = useState('1');
  const [selectedCategoryParam, setSelectedCategoryParam] = useState('');
  const [searchText, setSearchText] = useState('');
  const isFetching = useRef(false);

  // Sell sheet
  const [sellProduct, setSellProduct] = useState<any>(null);
  const [sellGuideOpen, setSellGuideOpen] = useState(false);

  const chooseTarget = (value: number) => {
    const v = Math.max(0, Math.floor(value));
    setTarget(v);
    setChangingTarget(false);
    track('make_money_target', { target: v });
  };

  const confirmCustom = () => {
    const v = Number(customValue.replace(/[^\d]/g, ''));
    if (!v || v <= 0) {
      Alert.alert('Enter an amount', 'Type a number greater than 0.');
      return;
    }
    setCustomVisible(false);
    setCustomValue('');
    chooseTarget(v);
  };

  // ── Catalog fetch ──────────────────────────────────────────────
  const fetchProducts = useCallback(
    async (pageNum: number, categoryParam: string, replace = false) => {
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
        if (replace) {
          setProducts(fetched);
        } else {
          setProducts((prev) => {
            const safePrev = Array.isArray(prev) ? prev : [];
            const existingIds = new Set(safePrev.map((p) => p?.id).filter(Boolean));
            const newItems = fetched.filter((p) => p && p.id && !existingIds.has(p.id));
            return [...safePrev, ...newItems];
          });
        }
        setHasMore(fetched.length === PAGE_LIMIT);
      } catch {
        if (replace) setProducts([]);
      } finally {
        setLoading(false);
        isFetching.current = false;
      }
    },
    [],
  );

  useEffect(() => {
    fetchProducts(0, selectedCategoryParam, true);
  }, [fetchProducts, selectedCategoryParam]);

  const handleLoadMore = () => {
    if (!loading && hasMore && !isFetching.current) {
      const nextPage = page + 1;
      setPage(nextPage);
      fetchProducts(nextPage, selectedCategoryParam, false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setPage(0);
    setHasMore(true);
    await fetchProducts(0, selectedCategoryParam, true);
    setRefreshing(false);
  };

  const selectCategory = (catId: string, catValue: string) => {
    setActiveCatId(catId);
    setSelectedCategoryParam(catValue);
    setPage(0);
    setHasMore(true);
    setProducts([]);
    fetchProducts(0, catValue, true);
  };

  const submitSearch = () => {
    if (searchText.trim()) {
      navigateTo('search_results', { keyword: searchText.trim() });
    }
  };

  // ── Product card ───────────────────────────────────────────────
  const renderProduct = ({ item }: { item: Product }) => {
    if (!item) return null;
    const price = item.product_price ?? 0;
    const oldPrice = item.product_old_price ?? 0;
    const commission = commissionOf(item, price);
    const discountPct =
      item.product_discount_percent && item.product_discount_percent > 0
        ? Math.round(item.product_discount_percent)
        : oldPrice > price && oldPrice > 0
          ? Math.round(((oldPrice - price) / oldPrice) * 100)
          : 0;
    const hasDiscount = discountPct > 0 && price > 0;

    return (
      <View style={styles.productCard}>
        <TouchableOpacity activeOpacity={0.9} onPress={() => navigateTo('product', item)}>
          <View style={styles.productImageWrapper}>
            {item.product_image ? (
              <Image source={{ uri: item.product_image }} style={styles.productImage} />
            ) : (
              <View style={styles.fallbackImage} />
            )}
            {hasDiscount && (
              <View style={styles.discountBadge}>
                <Text style={styles.discountBadgeText}>-{discountPct}%</Text>
              </View>
            )}
            <View style={styles.priceBadge}>
              {hasDiscount && oldPrice > price && (
                <Text style={styles.oldPriceText}>Br {oldPrice.toLocaleString()}</Text>
              )}
              <Text style={[styles.priceBadgeText, hasDiscount && styles.discountPriceText]}>
                Br {price.toLocaleString()}
              </Text>
            </View>
          </View>
          <View style={styles.productInfo}>
            {item.product_category && (
              <Text style={styles.productCategory} numberOfLines={1}>
                {item.product_category}
              </Text>
            )}
            <Text style={styles.productName} numberOfLines={2}>
              {item.product_name || 'Premium Item'}
            </Text>
          </View>
        </TouchableOpacity>

        {/* Commission badge */}
        <View style={styles.badgeRow}>
          <View style={styles.commissionBadge}>
            <Ionicons name="cash-outline" size={11} color={GREEN} />
            <Text style={styles.commissionText}>Earn {commission} ETB</Text>
          </View>
        </View>

        {/* Action buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.orderOtherBtn}
            activeOpacity={0.85}
            onPress={() => {
              track('make_money_order_other', { product_id: item.id });
              navigateTo('product', { ...item, campus_reseller: true });
            }}
          >
            <Text style={styles.orderOtherText}>Order for a customer</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.sellSocialBtn}
            activeOpacity={0.85}
            onPress={() => {
              track('make_money_sell_social', { product_id: item.id });
              setSellProduct({
                id: item.id,
                name: item.product_name || 'Premium Item',
                price,
                description: (item as any).product_descr || (item as any).product_description || '',
                imageUrl: item.product_image,
                commission,
              });
            }}
          >
            <Text style={styles.sellSocialText}>Post &amp; earn</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // ── Target prompt header (shown above the grid) ────────────────
  const ListHeader = (
    <View>
      {target === null || changingTarget ? (
        /* Step 1 — daily target prompt */
        <View style={styles.stepCard}>
          <Text style={styles.stepTitle}>
            {changingTarget ? 'Change your daily target' : 'How much do you plan to make today?'}
          </Text>
          <Text style={styles.stepSub}>Pick a daily goal — sell any product below and keep the commission.</Text>
          <View style={styles.targetRow}>
            {PRESET_TARGETS.map((t) => (
              <TouchableOpacity
                key={t}
                style={styles.targetBtn}
                activeOpacity={0.85}
                onPress={() => chooseTarget(t)}
              >
                <Text style={styles.targetBtnText}>{t}</Text>
                <Text style={styles.targetBtnUnit}>ETB</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.targetBtn} activeOpacity={0.85} onPress={() => setCustomVisible(true)}>
              <Text style={styles.targetBtnText}>Other</Text>
            </TouchableOpacity>
          </View>
          {changingTarget && (
            <TouchableOpacity style={styles.cancelChangeBtn} activeOpacity={0.7} onPress={() => setChangingTarget(false)}>
              <Text style={styles.cancelChangeText}>Keep current target</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : (
        /* Compact progress bar — target amount hidden until Change */
        <View style={styles.compactProgress}>
          <View style={styles.compactProgressTop}>
            <Text style={styles.compactProgressLabel}>Daily progress</Text>
            <View style={{ flex: 1 }} />
            <TouchableOpacity onPress={() => setChangingTarget(true)} hitSlop={8}>
              <Text style={styles.changeTarget}>Change</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: '0%' }]} />
          </View>

          {/* Where to sell — collapsed row, tap to expand */}
          <TouchableOpacity
            style={styles.sellGuideToggle}
            activeOpacity={0.8}
            onPress={() => setSellGuideOpen((v) => !v)}
          >
            <Ionicons name="storefront-outline" size={15} color={GREEN} />
            <Text style={styles.sellGuideToggleText}>Where to sell</Text>
            <View style={{ flex: 1 }} />
            <Ionicons name={sellGuideOpen ? 'chevron-up' : 'chevron-down'} size={16} color={MUTED} />
          </TouchableOpacity>
          {sellGuideOpen && (
            <View style={styles.sellGuideExpanded}>
              <View style={styles.sellGuideRow}>
                <View style={styles.sellGuideIcon}>
                  <Ionicons name="logo-facebook" size={14} color="#1877F2" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sellGuideName}>Facebook Marketplace</Text>
                  <Text style={styles.sellGuideDesc}>Post on Marketplace &amp; student groups</Text>
                </View>
              </View>
              <View style={styles.sellGuideDivider} />
              <View style={styles.sellGuideRow}>
                <View style={styles.sellGuideIcon}>
                  <Ionicons name="paper-plane" size={13} color="#229ED9" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sellGuideName}>Telegram groups</Text>
                  <Text style={styles.sellGuideDesc}>Share in campus buy &amp; sell channels</Text>
                </View>
              </View>
              <View style={styles.sellGuideDivider} />
              <View style={styles.sellGuideRow}>
                <View style={styles.sellGuideIcon}>
                  <Ionicons name="globe-outline" size={14} color={GREEN} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sellGuideName}>Any website</Text>
                  <Text style={styles.sellGuideDesc}>We will handle the delivery for you</Text>
                </View>
              </View>
            </View>
          )}
        </View>
      )}

      {/* Search bar (same pattern as Home) */}
      <View style={styles.searchBarContainer}>
        <Ionicons name="search" size={18} color={MUTED} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search products to sell…"
          placeholderTextColor="#94A3B8"
          value={searchText}
          onChangeText={setSearchText}
          returnKeyType="search"
          onSubmitEditing={submitSearch}
          {...Platform.select({ web: { outlineStyle: 'none' } as any })}
        />
        {searchText.length > 0 && (
          <TouchableOpacity onPress={() => setSearchText('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={MUTED} />
          </TouchableOpacity>
        )}
      </View>

      {/* Category pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoriesContent}
      >
        {CATEGORIES.map((cat) => {
          const isActive = cat.id === activeCatId;
          return (
            <TouchableOpacity
              key={cat.id}
              onPress={() => selectCategory(cat.id, cat.value)}
              activeOpacity={0.7}
              style={[styles.categoryPill, isActive && styles.categoryPillActive]}
            >
              <Text style={styles.categoryEmoji}>{cat.emoji}</Text>
              <Text style={[styles.categoryText, isActive && { color: '#FFFFFF' }]}>{cat.name}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Section header */}
      <View style={styles.sectionHeader}>
        <View style={styles.sectionIndicator} />
        <Text style={styles.sectionTitle}>
          {selectedCategoryParam === '' ? 'Products to resell' : selectedCategoryParam}
        </Text>
        <View style={{ flex: 1 }} />
        <Text style={styles.sectionCount}>{products.length} items</Text>
      </View>
    </View>
  );

  const ListFooter = loading && products.length > 0 ? (
    <View style={styles.footerLoader}>
      <ActivityIndicator size="small" color={BLUE} />
    </View>
  ) : null;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerIconBtn} hitSlop={8} onPress={() => goBackOrFallback('/treat')}>
          <Ionicons name="chevron-back" size={22} color={INK} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Make Money</Text>
          <Text style={styles.headerSub}>Sell on campus · Keep the commission</Text>
        </View>
        {!!target && (
          <View style={styles.targetChip}>
            <Text style={styles.targetChipText}>{target} ETB/day</Text>
          </View>
        )}
      </View>

      {loading && products.length === 0 ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={BLUE} />
          <Text style={styles.loadingText}>Loading products…</Text>
        </View>
      ) : (
        <FlatList
          data={Array.isArray(products) ? products : []}
          keyExtractor={(item) => (item?.id ? String(item.id) : Math.random().toString())}
          renderItem={renderProduct}
          numColumns={2}
          ListHeaderComponent={ListHeader}
          ListFooterComponent={ListFooter}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.3}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={BLUE} />
          }
          columnWrapperStyle={styles.columnWrapper}
          contentContainerStyle={styles.listContent}
        />
      )}

      {/* Custom target modal */}
      <Modal visible={customVisible} transparent animationType="fade" statusBarTranslucent onRequestClose={() => setCustomVisible(false)}>
        <KeyboardAvoidingView style={styles.modalRoot} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setCustomVisible(false)} />
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Your daily target</Text>
            <Text style={styles.modalSub}>How much do you plan to make today? (ETB)</Text>
            <TextInput
              style={styles.modalInput}
              keyboardType="number-pad"
              placeholder="e.g. 750"
              placeholderTextColor="#94A3B8"
              value={customValue}
              onChangeText={setCustomValue}
              autoFocus
              maxLength={6}
            />
            <View style={styles.modalBtnRow}>
              <TouchableOpacity style={styles.modalCancel} onPress={() => setCustomVisible(false)}>
                <Text style={styles.modalCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirm} onPress={confirmCustom}>
                <Text style={styles.modalConfirmText}>Set target</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Sell on social media sheet */}
      <SellOnSocialSheet product={sellProduct} onClose={() => setSellProduct(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: BG },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  headerTitle: { fontSize: 17, fontWeight: '800', color: INK },
  headerSub: { fontSize: 11.5, color: MUTED, marginTop: 1 },
  targetChip: {
    backgroundColor: '#ECFDF3',
    borderWidth: 1,
    borderColor: '#A7F3C7',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  targetChipText: { fontSize: 11.5, fontWeight: '800', color: GREEN },

  loadingWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  loadingText: { fontSize: 13, color: MUTED },

  listContent: { paddingHorizontal: HORIZONTAL_PADDING, paddingBottom: 40 },
  columnWrapper: { gap: GAP, marginBottom: GAP },

  // Target step card
  stepCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 12,
    marginBottom: 12,
  },
  stepTitle: { fontSize: 16, fontWeight: '800', color: INK },
  stepSub: { fontSize: 12.5, color: MUTED, marginTop: 3, lineHeight: 17 },
  targetRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  targetBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  targetBtnActive: { borderColor: BLUE, backgroundColor: '#EFF6FF' },
  targetBtnText: { fontSize: 16, fontWeight: '900', color: INK, fontFamily: 'Inter_700Bold' },
  targetBtnUnit: { fontSize: 10, fontWeight: '700', color: MUTED },
  targetBtnTextActive: { color: BLUE },

  // Compact progress (target selected)
  compactProgress: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 10,
  },
  compactProgressTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  compactProgressLabel: { fontSize: 13, fontWeight: '800', color: INK, fontFamily: 'Inter_600SemiBold' },
  compactProgressAmount: { fontSize: 13, fontWeight: '900', color: BLUE, fontFamily: 'Inter_700Bold' },
  changeTarget: { fontSize: 12, fontWeight: '700', color: BLUE, fontFamily: 'Inter_600SemiBold' },
  cancelChangeBtn: {
    alignSelf: 'center',
    marginTop: 12,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  cancelChangeText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: MUTED,
    fontFamily: 'Inter_600SemiBold',
    textDecorationLine: 'underline',
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: BLUE,
  },
  progressHint: { fontSize: 12, color: MUTED, marginTop: 6, fontFamily: 'Inter_400Regular' },

  // Where to sell — toggle row
  sellGuideToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  sellGuideToggleText: { fontSize: 13, fontWeight: '800', color: GREEN, fontFamily: 'Inter_600SemiBold' },
  sellGuideExpanded: {
    marginTop: 6,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 2,
  },
  sellGuideRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9 },
  sellGuideIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DCFCE7',
  },
  sellGuideName: { fontSize: 12.5, fontWeight: '800', color: '#14532D', fontFamily: 'Inter_600SemiBold' },
  sellGuideDesc: { fontSize: 11, color: '#4D7C5A', marginTop: 1, fontFamily: 'Inter_400Regular' },
  sellGuideDivider: { height: 1, backgroundColor: '#DCFCE7' },

  // Search bar
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
  },
  searchInput: { flex: 1, fontSize: 14, color: INK, padding: 0 },

  // Categories
  categoriesContent: { gap: 8, paddingBottom: 10 },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  categoryPillActive: { backgroundColor: BLUE, borderColor: BLUE },
  categoryEmoji: { fontSize: 13 },
  categoryText: { fontSize: 12, fontWeight: '700', color: MUTED },

  // Section header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
    marginTop: 2,
  },
  sectionIndicator: { width: 4, height: 18, borderRadius: 2, backgroundColor: BLUE },
  sectionTitle: { fontSize: 16, fontWeight: '800', color: NAVY },
  sectionCount: { fontSize: 12, color: MUTED },

  // Product card (2-col grid, like Home)
  productCard: {
    width: cardWidth,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  productImageWrapper: { width: '100%', aspectRatio: 1, position: 'relative' },
  productImage: { width: '100%', height: '100%', resizeMode: 'cover' },
  fallbackImage: { width: '100%', height: '100%', backgroundColor: '#E2E8F0' },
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
  discountBadgeText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '800' },
  priceBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  priceBadgeText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  oldPriceText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    fontWeight: '600',
    textDecorationLine: 'line-through',
  },
  discountPriceText: { color: '#4ADE80' },
  productInfo: { padding: 10, gap: 2 },
  productCategory: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    color: MUTED,
  },
  productName: { fontWeight: '600', fontSize: 13, lineHeight: 17, color: INK },

  // Badges under card image
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  commissionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#ECFDF3',
    borderWidth: 1,
    borderColor: '#A7F3C7',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  commissionText: { fontSize: 10, fontWeight: '800', color: GREEN },

  // Action buttons
  actionRow: {
    flexDirection: 'column',
    gap: 6,
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  orderOtherBtn: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: NAVY,
    borderRadius: 10,
    paddingVertical: 10,
  },
  orderOtherText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF', fontFamily: 'Inter_700Bold' },
  sellSocialBtn: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1.5,
    borderColor: BLUE,
    borderRadius: 10,
    paddingVertical: 10,
  },
  sellSocialText: { fontSize: 12.5, fontWeight: '800', color: BLUE, fontFamily: 'Inter_700Bold' },

  footerLoader: { paddingVertical: 16, alignItems: 'center' },

  // Custom target modal
  modalRoot: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 20,
  },
  modalTitle: { fontSize: 18, fontWeight: '900', color: INK },
  modalSub: { fontSize: 13, color: MUTED, marginTop: 4 },
  modalInput: {
    marginTop: 14,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 20,
    fontWeight: '800',
    color: INK,
  },
  modalBtnRow: { flexDirection: 'row', gap: 10, marginTop: 16 },
  modalCancel: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#F1F5F9',
  },
  modalCancelText: { fontSize: 14, fontWeight: '700', color: MUTED },
  modalConfirm: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: BLUE,
  },
  modalConfirmText: { fontSize: 14, fontWeight: '800', color: '#FFFFFF' },
});
