import { Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { MaterialCommunityIcons, MaterialIcons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

interface APIProduct {
  id: string;
  product_name: string;
  product_price: number;
  product_image: string;
  is_bulk: boolean;
  product_category?: string;
}

const API_URL = 'https://dantel.org/mobileapi/newproductapi?select=*&order=created_at.desc&bulk=true';

const { width } = Dimensions.get('window');
const HORIZONTAL_PADDING = 16;
const GRID_GAP = 12;
const cardWidth = (width - (HORIZONTAL_PADDING * 2) - GRID_GAP) / 2;

export default function ExploreScreen() {
  // Cast context safely to bypass TypeScript object mapping validation errors
  const theme = useTheme() as any;
  const [products, setProducts] = useState<APIProduct[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const fetchBulkProducts = useCallback(async () => {
    try {
      const response = await fetch(API_URL);
      const data = await response.json();
      const fetchedItems: APIProduct[] = data.selection_search_product ?? [];

      // Ensure state updates strictly track bulk entries from response arrays
      const bulkItems = fetchedItems.filter((product: any) => product.is_bulk === true);
      setProducts(bulkItems);
    } catch (error) {
      console.error('Error handling catalog synchronization operations:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchBulkProducts();
  }, [fetchBulkProducts]);

  const handleOnRefresh = () => {
    setRefreshing(true);
    fetchBulkProducts();
  };

  // Safe search match parsing routine
  const filteredProducts = products.filter(product =>
    product.product_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <View style={[styles.mainShell, { backgroundColor: '#F8F9FA' }]}>
      <ScrollView
        style={styles.scrollCanvas}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleOnRefresh}
            tintColor={theme?.primary || '#0B6694'}
          />
        }
      >
        {/* Search Layout Box Header Module */}
        <View style={styles.searchSectionArea}>
          <View style={[styles.searchPillContainer, { backgroundColor: '#F1F3F5', borderColor: '#E4E7EB' }]}>
            <MaterialIcons name="search" color="#7A869A" size={20} style={styles.searchIconSpacing} />
            <TextInput
              style={[styles.searchFieldInput, { color: '#172B4D' }]}
              placeholder="Search bulk products..."
              placeholderTextColor="#7A869A"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              {...Platform.select({ web: { outlineStyle: 'none' } as any })}
            />
          </View>
        </View>

        {/* AI SOURCING HERO PANEL - Matches image_6d299b.jpg styling parameters exactly */}
        <View style={[styles.aiSourcingHeroCard, { backgroundColor: '#005C8A' }]}>
          <View style={styles.aiSourcingTextContentBlock}>
            <View style={styles.aiTagLabelRow}>
              <MaterialCommunityIcons name="auto-fix" color="#A3D7FC" size={14} />
              <Text style={styles.aiTagLabelTextString}>AI SOURCING</Text>
            </View>

            <Text style={styles.aiHeroHeadlineTitle}>Ask Dantel Assistant</Text>
            <Text style={styles.aiHeroBodyDescriptionParagraph}>
              Describe any product in detail, and our AI will source the best bulk prices globally for you.
            </Text>

            <TouchableOpacity style={styles.aiActionButtonWhitePill} activeOpacity={0.9}>
              <Text style={styles.aiActionButtonLabelStringText}>Start Sourcing</Text>
            </TouchableOpacity>
          </View>

          {/* Decorative Bottom Layer Robot Watermark Matrix Icon Background */}
          <View style={styles.absoluteWatermarkIconFrameContainer}>
            <MaterialCommunityIcons name="robot" size={110} color="rgba(255, 255, 255, 0.12)" />
          </View>
        </View>

        {/* Main Products Grid Structure Rendering Entry point */}
        {loading ? (
          <View style={styles.loaderFallbackPlaceholderViewBox}>
            <ActivityIndicator size="small" color={theme?.primary || '#005C8A'} />
          </View>
        ) : filteredProducts.length === 0 ? (
          <View style={styles.loaderFallbackPlaceholderViewBox}>
            <Text style={{ color: '#7A869A', ...Typography.bodyMd }}>No items found match selection parameters.</Text>
          </View>
        ) : (
          <View style={styles.masonryDoubleColumnProductGrid}>
            {filteredProducts.map((item) => (
              <View key={item.id} style={styles.wholesaleProductItemCardElement}>

                {/* Visual Thumbnail Rendering Canvas Wrapper Area */}
                <View style={[styles.cardMediaCanvasAssetFrame, { backgroundColor: '#FFFFFF' }]}>
                  {item.product_image ? (
                    <Image source={{ uri: item.product_image }} style={styles.actualProductThumbnailGraphic} />
                  ) : (
                    <View style={styles.fallbackAssetGraphicPlaceholderSquare} />
                  )}

                  {/* Amharic Localized High Contrast Wholesale Badge Flag - matches reference image[cite: 5] */}
                  <View style={[styles.amharicWholesaleFlagBadgeLabel, { backgroundColor: '#004C73' }]}>
                    <Text style={styles.amharicWholesaleStringTextBody}>በጅምላ</Text>
                  </View>

                  {/* Absolute Floating Quick Action Add-to-Cart Circle shortcut */}
                  <TouchableOpacity
                    style={styles.floatingQuickAddToCartOverlayButtonCircle}
                    activeOpacity={0.85}
                    onPress={() => alert(`${item.product_name} selected for batch allocation setup.`)}
                  >
                    <MaterialCommunityIcons name="cart-outline" color="#005C8A" size={16} />
                  </TouchableOpacity>
                </View>

                {/* Informative Text Profile Metrics block */}
                <View style={styles.cardProductDescriptionMetadataLabelsBlock}>
                  <Text numberOfLines={1} style={styles.uppercaseCardCategoryClassificationHeaderLabel}>
                    {item.product_category ? item.product_category.toUpperCase() : 'WHOLESALE'}
                  </Text>

                  <Text numberOfLines={1} style={styles.productTruncatedNameHeaderLabelStringText}>
                    {item.product_name}
                  </Text>

                  <Text style={styles.productWholesaleFinancialPriceStringLabelValuation}>
                    Br {item.product_price ? item.product_price.toLocaleString() : '0'}
                  </Text>
                </View>

              </View>
            ))}
          </View>
        )}

        <View style={styles.bottomVerticalScrollPaddingSpacerBlock} />
      </ScrollView>

      {/* Persistent Lower Layer Floating Assistant Shortcut Navigation Anchor Utility Button */}
      <TouchableOpacity
        style={[styles.stickyAssistantFloatingActionButtonFAB, { backgroundColor: '#003350' }]}
        activeOpacity={0.9}
      >
        <MaterialCommunityIcons name="robot" color="#FFFFFF" size={24} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  mainShell: {
    flex: 1,
  },
  scrollCanvas: {
    flex: 1,
  },
  searchSectionArea: {
    paddingHorizontal: HORIZONTAL_PADDING,
    paddingTop: Platform.OS === 'ios' ? 12 : 16,
    marginBottom: 16,
  },
  searchPillContainer: {
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  searchIconSpacing: {
    marginRight: 8,
  },
  searchFieldInput: {
    flex: 1,
    height: '100%',
    ...Typography.bodyMd,
    fontSize: 14,
    paddingVertical: 0,
  },
  aiSourcingHeroCard: {
    marginHorizontal: HORIZONTAL_PADDING,
    borderRadius: 12,
    padding: 20,
    position: 'relative',
    overflow: 'hidden',
    marginBottom: 20,
  },
  aiSourcingTextContentBlock: {
    zIndex: 3,
    width: '75%',
    alignItems: 'flex-start',
  },
  aiTagLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 8,
  },
  aiTagLabelTextString: {
    fontSize: 11,
    fontWeight: '700',
    color: '#A3D7FC',
    letterSpacing: 0.5,
  },
  aiHeroHeadlineTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  aiHeroBodyDescriptionParagraph: {
    fontSize: 13,
    lineHeight: 18,
    color: '#E1F0FA',
    marginBottom: 16,
  },
  aiActionButtonWhitePill: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
  },
  aiActionButtonLabelStringText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#005C8A',
  },
  absoluteWatermarkIconFrameContainer: {
    position: 'absolute',
    bottom: -15,
    right: -10,
    zIndex: 1,
  },
  masonryDoubleColumnProductGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: HORIZONTAL_PADDING,
    gap: GRID_GAP,
  },
  wholesaleProductItemCardElement: {
    width: cardWidth,
    marginBottom: 16,
  },
  cardMediaCanvasAssetFrame: {
    width: '100%',
    aspectRatio: 0.95,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#E4E7EB',
  },
  actualProductThumbnailGraphic: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  fallbackAssetGraphicPlaceholderSquare: {
    width: '100%',
    height: '100%',
    backgroundColor: '#E4E7EB',
  },
  amharicWholesaleFlagBadgeLabel: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingVertical: 3,
    paddingHorizontal: 6,
    borderRadius: 4,
  },
  amharicWholesaleStringTextBody: {
    fontSize: 9,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  floatingQuickAddToCartOverlayButtonCircle: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  cardProductDescriptionMetadataLabelsBlock: {
    paddingVertical: 6,
    paddingHorizontal: 2,
  },
  uppercaseCardCategoryClassificationHeaderLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: '#7A869A',
    letterSpacing: 0.3,
    marginBottom: 2,
  },
  productTruncatedNameHeaderLabelStringText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#172B4D',
    marginBottom: 3,
  },
  productWholesaleFinancialPriceStringLabelValuation: {
    fontSize: 15,
    fontWeight: '700',
    color: '#003350',
  },
  loaderFallbackPlaceholderViewBox: {
    paddingVertical: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  bottomVerticalScrollPaddingSpacerBlock: {
    height: 110,
  },
  stickyAssistantFloatingActionButtonFAB: {
    position: 'absolute',
    bottom: 24,
    right: 16,
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 6,
    zIndex: 99,
  },
});