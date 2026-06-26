import { useLanguage } from '@/context/LanguageContext';
import { useNavigation } from '@/context/NavigationContext';
import { useTheme } from '@/hooks/use-theme';
import { Feather, Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShareBottomSheet } from '../ui/ShareBottomSheet';

const { width, height } = Dimensions.get('window');

const PremiumTrophyIcon = () => (
  <View style={styles.trophyWrapper}>
    <Text style={{ fontSize: 16, opacity: 0.95 }}>🏆</Text>
  </View>
);

export default function ProductDetailScreen() {
  // Add this hook call right at the top of your functional component definition:
  const insets = useSafeAreaInsets();
  const { selectedProduct, navigateTo } = useNavigation();
  const theme = useTheme();
  const { t } = useLanguage();

  const [quantity, setQuantity] = useState(1);
  const [isLiked, setIsLiked] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [detailedProduct, setDetailedProduct] = useState<any>(null);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [shareSheetVisible, setShareSheetVisible] = useState(false);

  const scaleAnim = useRef(new Animated.Value(1)).current;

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

  const basePrice = detailedProduct?.direct?.total_to_pay || detailedProduct?.total_to_pay || selectedProduct.product_price;

  // Real-time calculation reflecting both quantity updates instantly
  const totalPrice = basePrice * quantity;
  const originalTotalPrice = (basePrice * 1.25) * quantity;

  const animatePulse = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 1.12, duration: 90, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1, duration: 90, useNativeDriver: true }),
    ]).start();
  };

  const incrementQuantity = () => {
    animatePulse();
    setQuantity((q) => q + 1);
  };

  const decrementQuantity = () => {
    if (quantity > 1) {
      animatePulse();
      setQuantity((q) => q - 1);
    }
  };

  return (

    // 1. Change the main wrapper to a simple <View> to prevent double-clipping padding bugs
    <View style={[styles.wrapper, { flex: 1, backgroundColor: '#FDFDFD' }]}>

      {/* PREMIUM BRANDED HEADER SEGMENT */}
      <SafeAreaView edges={['top']} style={{ backgroundColor: '#FFFFFF' }}>
        <View style={styles.brandedNavbarHeader}>
          <TouchableOpacity onPress={() => router.back()} style={styles.navbarActionTouch}>
            <Ionicons name="arrow-back" size={22} color="#0F172A" />
          </TouchableOpacity>
          <Text style={styles.navbarBrandLogoHeadline} numberOfLines={1}>
            {selectedProduct.product_name || 'DANTEL'}
          </Text>
          <TouchableOpacity style={styles.navbarActionTouch} onPress={() => setShareSheetVisible(true)}>
            <Ionicons name="share-outline" size={24} color="#0F172A" />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Main Product Frame Studio Canvas */}
        <View style={[styles.imageContainer, { backgroundColor: '#E2E2E5' }]}>
          <Image source={{ uri: selectedProduct.product_image }} style={styles.mainImage} />
          <View style={styles.flashSaleAbsoluteCapsule}>
            <Text style={styles.flashSaleLabelText}>FLASH SALE</Text>
          </View>
        </View>

        {/* Informational Product Core Details Segment */}
        <View style={styles.detailsContent}>
          <Text style={styles.categoryBadge}>{selectedProduct.product_category || 'EQUESTRIAN SERIES'}</Text>
          <Text style={styles.productNameText}>{selectedProduct.product_name}</Text>

          <View style={styles.priceRowContainerStack}>
            <Text style={styles.mainPriceText}>Br {totalPrice.toLocaleString()}</Text>
            <Text style={styles.strikeThroughOriginalPriceText}>Br {originalTotalPrice.toLocaleString()}</Text>
          </View>

          <View style={styles.stockAvailabilityRowSummary}>
            <View style={styles.greenStatusDotNode} />
            <Text style={styles.stockStatusLabelStringText}>{t('in_stock')}, Ships within 24 hours</Text>
          </View>

          <View style={styles.horizontalHairlineDividerSplitter} />

          <Text style={styles.descriptionHeader}>{t('description')}</Text>
          <Text style={styles.descriptionBody}>
            {detailedProduct?.product_descr ||
              (selectedProduct as any).product_description ||
              (selectedProduct as any).description ||
              `${selectedProduct.product_name || 'This premium selection'} is fully authenticated through Dantel networks.`}
          </Text>

          <View style={styles.complimentaryShippingBannerCardBox}>
            <Feather name="truck" size={20} color="#1E3A8A" style={{ marginTop: 2 }} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.shippingCardBoldTitleHeader}>Complimentary Shipping</Text>
              <Text style={styles.shippingCardBodySubtextDescription}>
                Enjoy free express shipping and returns on all standard catalog orders.
              </Text>
            </View>
          </View>
        </View>
        {/* Keeps scroll clearance comfortable above the bottom menu actions layer */}
        <View style={{ height: 160 }} />
      </ScrollView>

      {/* 2. Purchase Dashboard in SafeAreaView */}
      <SafeAreaView edges={['bottom']} style={styles.bottomPurchaseDashboard}>
        <View style={styles.bottomPriceBlock}>
          <Text style={styles.bottomPriceLabel}>TOTAL AMOUNT</Text>
          <Text style={styles.bottomPrice}>Br {totalPrice.toLocaleString()}</Text>
        </View>

        <View style={styles.counterRow}>
          <TouchableOpacity onPress={decrementQuantity} style={styles.counterBtn}>
            <Text style={styles.counterBtnText}>−</Text>
          </TouchableOpacity>
          <Animated.Text style={[styles.counterValue, { transform: [{ scale: scaleAnim }] }]}>
            {quantity}
          </Animated.Text>
          <TouchableOpacity onPress={incrementQuantity} style={styles.counterBtn}>
            <Text style={styles.counterBtnText}>+</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.primaryBuyBtn} onPress={() => navigateTo('checkout', { quantity, total_price: totalPrice })}>
          <Text style={styles.primaryBuyBtnText}>{t('order_now')}</Text>
        </TouchableOpacity>
      </SafeAreaView>
      <ShareBottomSheet
        visible={shareSheetVisible}
        onClose={() => setShareSheetVisible(false)}
        imageUrl={selectedProduct.product_image}
        productName={selectedProduct.product_name}
        productDescription={
          detailedProduct?.product_descr ||
          (selectedProduct as any).product_description ||
          (selectedProduct as any).description ||
          ''
        }
        product={selectedProduct}
      />
    </View>

  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1 },
  container: { flex: 1 },

  /* BRAND NAVBAR CONTAINER */
  brandedNavbarHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9'
  },
  navbarActionTouch: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center'
  },
  navbarBrandLogoHeadline: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0D3859',
    letterSpacing: 0.5,
    textAlign: 'center',
    flex: 1,
    paddingHorizontal: 8,
  },
  badgeIconWrapper: {
    position: 'relative'
  },
  microNotificationDotCircle: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#E53E3E'
  },

  imageContainer: { width: width, height: height * 0.44, position: 'relative' },
  mainImage: { width: '100%', height: '100%', resizeMode: 'cover' },

  flashSaleAbsoluteCapsule: {
    position: 'absolute',
    top: 16,
    left: 16,
    backgroundColor: '#7A0000',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14
  },
  flashSaleLabelText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.6
  },

  detailsContent: { paddingHorizontal: 20, paddingTop: 24 },
  categoryBadge: {
    fontSize: 11,
    fontWeight: '600',
    color: '#718096',
    textTransform: 'uppercase',
    letterSpacing: 1.1
  },
  productNameText: {
    fontSize: 26,
    fontWeight: '800',
    color: '#1A202C',
    marginTop: 6,
    lineHeight: 32,
    letterSpacing: -0.4
  },
  priceRowContainerStack: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    marginTop: 8
  },
  mainPriceText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#0D3859'
  },
  strikeThroughOriginalPriceText: {
    fontSize: 14,
    color: '#A0AEC0',
    textDecorationLine: 'line-through',
    fontWeight: '500'
  },
  stockAvailabilityRowSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12
  },
  greenStatusDotNode: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#38A169'
  },
  stockStatusLabelStringText: {
    fontSize: 13,
    color: '#4A5568',
    fontWeight: '500'
  },
  horizontalHairlineDividerSplitter: {
    height: 1,
    backgroundColor: '#EDF2F7',
    marginVertical: 20
  },

  descriptionHeader: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A202C',
    marginBottom: 10
  },
  descriptionBody: {
    fontSize: 14,
    color: '#4A5568',
    lineHeight: 22,
    fontWeight: '400'
  },

  complimentaryShippingBannerCardBox: {
    flexDirection: 'row',
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 16,
    gap: 14,
    marginTop: 24
  },
  shippingCardBoldTitleHeader: {
    fontSize: 14,
    fontWeight: '700',
    color: '#111827'
  },
  shippingCardBodySubtextDescription: {
    fontSize: 12,
    color: '#4B5563',
    lineHeight: 16,
    fontWeight: '400'
  },

  bottomPurchaseDashboard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    paddingBottom: Platform.OS === 'ios' ? 34 : 14,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  bottomPriceBlock: { flex: 1 },
  bottomPriceLabel: { fontSize: 10, fontWeight: '700', color: '#718096', letterSpacing: 0.8 },
  bottomPrice: { fontSize: 18, fontWeight: '700', color: '#0D3859', marginTop: 1 },
  counterRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 20, paddingHorizontal: 4, paddingVertical: 4, gap: 2, backgroundColor: '#F1F5F9' },
  counterBtn: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  counterBtnText: { fontSize: 16, fontWeight: '600', color: '#1A202C' },
  counterValue: { fontSize: 15, fontWeight: '700', minWidth: 22, textAlign: 'center', color: '#1A202C' },
  primaryBuyBtn: { flex: 1.3, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0D3859' },
  primaryBuyBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },

  commissionShowcaseCard: {
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  commissionTextContainer: { flex: 1 },
  commissionLabelTitleText: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  commissionPayoutMainValueText: { fontSize: 16, fontWeight: '700', marginTop: 1 },
  trophyWrapper: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' }
});