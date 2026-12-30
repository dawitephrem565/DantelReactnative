import { Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { useNavigation } from '@/context/NavigationContext';
import { useLanguage } from '@/context/LanguageContext';
import { MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Image,
  Linking,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface APIProduct {
  id: string;
  product_name: string;
  product_price: number;
  product_image: string;
  is_bulk: boolean;
  product_category?: string;
  moq?: number;
}

const API_URL = 'https://dantel.org/mobileapi/newproductapi?select=*&order=created_at.desc&bulk=true';
const { width } = Dimensions.get('window');
const CARD_GAP = 12;
const SIDE_PADDING = 16;
const CARD_WIDTH = (width - SIDE_PADDING * 2 - CARD_GAP) / 2;

export default function ExploreScreen() {
  const theme = useTheme() as any;
  const { navigateTo } = useNavigation();
  const { t } = useLanguage();
  const [products, setProducts] = useState<APIProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showComingSoon, setShowComingSoon] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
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

  const shimmerStyle = {
    opacity: shimmerAnim,
    backgroundColor: theme?.surfaceContainerHighest || '#e2e2e5',
  };
  const shimmerImageStyle = {
    opacity: shimmerAnim,
    backgroundColor: theme?.surfaceContainerHigh || '#e8e8ea',
  };

  const fetchBulkProducts = useCallback(async () => {
    try {
      const response = await fetch(API_URL);
      const data = await response.json();
      const fetchedItems: APIProduct[] = data.selection_search_product ?? [];
      const bulkItems = fetchedItems.filter((product: any) => product.is_bulk === true);
      setProducts(bulkItems);
    } catch (error) {
      console.error('Error fetching bulk products:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchBulkProducts(); }, [fetchBulkProducts]);

  const handleOnRefresh = () => {
    setRefreshing(true);
    fetchBulkProducts();
  };

  const filteredProducts = products.filter(product =>
    product.product_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <View style={[styles.screen, { backgroundColor: theme?.surface || '#f9f9fc' }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleOnRefresh} tintColor={theme?.primary || '#155EEF'} />
        }
      >
        {/* Search */}
        <View style={styles.searchSection}>
          <View style={[styles.searchBar, { backgroundColor: theme?.surfaceContainerHigh || '#e8e8ea', borderColor: theme?.outlineVariant || '#c0c7d0' }]}>
            <MaterialIcons name="search" size={20} color={theme?.outline || '#717880'} />
            <TextInput
              style={[styles.searchInput, { color: theme?.onSurface || '#1a1c1e' }]}
              placeholder={t('search_bulk') || 'Search bulk products...'}
              placeholderTextColor={theme?.outline || '#717880'}
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              {...Platform.select({ web: { outlineStyle: 'none' } as any })}
            />
          </View>
        </View>

        {/* AI Sourcing */}
        <View style={[styles.heroCard, { backgroundColor: theme?.primaryContainer || '#155EEF' }]}>
          <View style={styles.heroContent}>
            <View style={styles.heroBadgeRow}>
              <MaterialCommunityIcons name="auto-fix" size={14} color={theme?.onPrimaryContainer || '#AFC6FF'} />
              <Text style={[styles.heroBadgeText, { color: theme?.onPrimaryContainer || '#AFC6FF' }]}>AI SOURCING</Text>
            </View>
            <Text style={[styles.heroTitle, { color: theme?.onPrimary || '#ffffff' }]}>{t('ai_hero_title') || 'Ask Dantel Assistant'}</Text>
            <Text style={[styles.heroDesc, { color: theme?.onPrimaryContainer || '#AFC6FF' }]}>
              {t('ai_hero_desc') || 'Describe any product in detail, and our AI will source the best bulk prices globally for you.'}
            </Text>
            <TouchableOpacity style={styles.heroBtn} activeOpacity={0.85} onPress={() => setShowComingSoon(true)}>
              <Text style={styles.heroBtnText}>{t('start_sourcing') || 'Start Sourcing'}</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.heroGraphic}>
            <MaterialCommunityIcons name="robot" size={100} color={theme?.onPrimary || '#ffffff'} style={{ opacity: 0.1 }} />
          </View>
        </View>

        {/* Section Header */}
        {filteredProducts.length > 0 && (
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: theme?.onSurface || '#1a1c1e' }]}>
              {t('bulk_products') || 'Bulk Products'}
            </Text>
            <Text style={[styles.sectionCount, { color: theme?.outline || '#717880' }]}>
              {filteredProducts.length} {t('items') || 'items'}
            </Text>
          </View>
        )}

        {/* Products */}
        {loading ? (
          <View style={styles.grid}>
            {[1, 2, 3, 4].map((key) => (
              <View key={key} style={[styles.card, { backgroundColor: theme?.surface || '#ffffff', overflow: 'hidden' }]}>
                <Animated.View style={[{ width: '100%', aspectRatio: 1 }, shimmerImageStyle]} />
                <View style={styles.cardBody}>
                  <Animated.View style={[{ width: '50%', height: 9, borderRadius: 3, marginBottom: 4 }, shimmerStyle]} />
                  <Animated.View style={[{ width: '85%', height: 13, borderRadius: 3, marginBottom: 6 }, shimmerStyle]} />
                  <View style={styles.cardFooter}>
                    <Animated.View style={[{ width: 60, height: 15, borderRadius: 3 }, shimmerStyle]} />
                    <Animated.View style={[{ width: 40, height: 10, borderRadius: 3 }, shimmerStyle]} />
                  </View>
                </View>
              </View>
            ))}
          </View>
        ) : filteredProducts.length === 0 ? (
          <View style={styles.centerBox}>
            <MaterialCommunityIcons name="package-variant-closed" size={48} color={theme?.outlineVariant || '#c0c7d0'} />
            <Text style={[styles.emptyText, { color: theme?.outline || '#717880' }]}>{t('no_bulk_items') || 'No bulk products found'}</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {filteredProducts.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[styles.card, { backgroundColor: theme?.surface || '#ffffff' }]}
                activeOpacity={0.92}
                onPress={() => navigateTo('bulk_order_details', item)}
              >
                {/* Image */}
                <View style={[styles.imageWrap, { backgroundColor: theme?.surfaceContainerLow || '#f3f3f6' }]}>
                  {item.product_image ? (
                    <Image source={{ uri: item.product_image }} style={styles.image} />
                  ) : (
                    <View style={[styles.imageFallback, { backgroundColor: theme?.surfaceContainerHigh || '#e8e8ea' }]}>
                      <MaterialCommunityIcons name="image-outline" size={28} color={theme?.outline || '#717880'} />
                    </View>
                  )}
                  <View style={[styles.badge, { backgroundColor: theme?.primary || '#155EEF' }]}>
                    <Text style={styles.badgeText}>በጅምላ</Text>
                  </View>
                </View>

                {/* Info */}
                <View style={styles.cardBody}>
                  <Text style={[styles.category, { color: theme?.outline || '#717880' }]} numberOfLines={1}>
                    {item.product_category ? item.product_category.toUpperCase() : 'WHOLESALE'}
                  </Text>
                  <Text style={[styles.name, { color: theme?.onSurface || '#1a1c1e' }]} numberOfLines={1}>
                    {item.product_name}
                  </Text>
                  <View style={styles.cardFooter}>
                    <Text style={[styles.price, { color: theme?.primary || '#155EEF' }]}>
                      Br {item.product_price?.toLocaleString() || '0'}
                    </Text>
                    <Text style={[styles.moq, { color: theme?.outline || '#717880' }]}>
                      MOQ {item.moq || 10}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}

        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* FAB */}
      <TouchableOpacity
        style={[styles.fab, { backgroundColor: theme?.primary || '#155EEF' }]}
        activeOpacity={0.85}
        onPress={() => setShowComingSoon(true)}
      >
        <MaterialCommunityIcons name="robot" size={22} color="#ffffff" />
      </TouchableOpacity>

      {/* Coming Soon Modal */}
      <Modal visible={showComingSoon} animationType="slide" transparent>
        <View style={styles.modalBackdrop}>
          <SafeAreaView edges={['bottom']} style={[styles.sheet, { backgroundColor: theme?.surface || '#ffffff' }]}>
            <View style={[styles.sheetHandle, { backgroundColor: theme?.outlineVariant || '#c0c7d0' }]} />
            <MaterialCommunityIcons name="robot-outline" size={56} color={theme?.primary || '#155EEF'} style={{ alignSelf: 'center', marginBottom: 16 }} />
            <Text style={[styles.sheetTitle, { color: theme?.onSurface || '#1a1c1e' }]}>Coming Soon</Text>
            <Text style={[styles.sheetDesc, { color: theme?.onSurfaceVariant || '#41474f' }]}>
              Dantel will soon help you find the best products in the market with AI sourcing. Stay tuned!
            </Text>
            <TouchableOpacity style={[styles.sheetPrimaryBtn, { backgroundColor: theme?.primary || '#155EEF' }]} onPress={() => {
              const url = Platform.OS === 'ios'
                ? 'https://apps.apple.com/us/app/dantel/id6499196586'
                : 'https://play.google.com/store/apps/details?id=com.filenber.Pulto&hl=en';
              Linking.openURL(url);
            }}>
              <Text style={styles.sheetPrimaryBtnText}>Check Update</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.sheetCloseBtn, { borderColor: theme?.outlineVariant || '#c0c7d0' }]} onPress={() => setShowComingSoon(false)}>
              <Text style={[styles.sheetCloseBtnText, { color: theme?.onSurface || '#1a1c1e' }]}>Close</Text>
            </TouchableOpacity>
          </SafeAreaView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  searchSection: {
    paddingHorizontal: SIDE_PADDING,
    paddingTop: Platform.OS === 'ios' ? 12 : 16,
    marginBottom: 16,
  },
  searchBar: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    paddingVertical: 0,
  },
  heroCard: {
    marginHorizontal: SIDE_PADDING,
    borderRadius: 16,
    padding: 20,
    position: 'relative',
    overflow: 'hidden',
    marginBottom: 24,
  },
  heroContent: {
    zIndex: 3,
    width: '72%',
    alignItems: 'flex-start',
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  heroBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  heroTitle: {
    fontSize: 20,
    fontFamily: 'Inter_700Bold',
    marginBottom: 6,
    letterSpacing: -0.3,
  },
  heroDesc: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
    fontFamily: 'Inter_400Regular',
  },
  heroBtn: {
    backgroundColor: '#ffffff',
    paddingVertical: 9,
    paddingHorizontal: 18,
    borderRadius: 999,
  },
  heroBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#155EEF',
    fontFamily: 'Inter_700Bold',
  },
  heroGraphic: {
    position: 'absolute',
    bottom: -15,
    right: -10,
    zIndex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SIDE_PADDING,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.3,
  },
  sectionCount: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: SIDE_PADDING,
    gap: CARD_GAP,
  },
  card: {
    width: CARD_WIDTH,
    marginBottom: 4,
    borderRadius: 14,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  imageWrap: {
    width: '100%',
    aspectRatio: 1,
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  imageFallback: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '700',
    color: '#ffffff',
    fontFamily: 'Inter_700Bold',
  },
  cardBody: {
    padding: 10,
    gap: 2,
  },
  category: {
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 0.5,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 1,
  },
  name: {
    fontSize: 13,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 4,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  price: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  moq: {
    fontSize: 10,
    fontWeight: '500',
    fontFamily: 'Inter_500Medium',
  },
  centerBox: {
    paddingVertical: 80,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  bottomSpacer: {
    height: 110,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 16,
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 6,
    zIndex: 99,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    alignItems: 'center',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 24,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '800',
    fontFamily: 'Inter_700Bold',
    marginBottom: 12,
  },
  sheetDesc: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 22,
    fontFamily: 'Inter_400Regular',
  },
  sheetPrimaryBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  sheetPrimaryBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    fontFamily: 'Inter_700Bold',
  },
  sheetCloseBtn: {
    width: '100%',
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
  },
  sheetCloseBtnText: {
    fontSize: 16,
    fontWeight: '600',
    fontFamily: 'Inter_600SemiBold',
  },
});
