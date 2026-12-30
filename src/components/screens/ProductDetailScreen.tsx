import { useLanguage } from '@/context/LanguageContext';
import { useNavigation } from '@/context/NavigationContext';
import { useDantel } from '@/theme/useDantel';
import { Feather, Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Image,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShareBottomSheet } from '../ui/ShareBottomSheet';
import { joinTelegram, resellerBotStatus, resellerPostProduct, type TelegramStatus } from '@/lib/commerceApi';

const { width } = Dimensions.get('window');

const BRAND_PRIMARY = '#155EEF';

function serverCommission(...values: unknown[]): number | null {
  for (const value of values) {
    if (typeof value !== 'number' && typeof value !== 'string') continue;
    if (value === '') continue;
    const amount = Number(value);
    if (Number.isFinite(amount) && amount >= 0) return amount;
  }
  return null;
}

export default function ProductDetailScreen() {
  // Add this hook call right at the top of your functional component definition:
  const insets = useSafeAreaInsets();
  const { selectedProduct, navigateTo } = useNavigation();
  const theme = (useDantel() as any).c as any;
  const { t } = useLanguage();

  const [quantity, setQuantity] = useState(1);
  const [isLiked, setIsLiked] = useState(false);
  const [detailedProduct, setDetailedProduct] = useState<any>(null);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [shareSheetVisible, setShareSheetVisible] = useState(false);
  const [descOpen, setDescOpen] = useState(true);
  const [escrowOpen, setEscrowOpen] = useState(false);
  const [tgStatus, setTgStatus] = useState<TelegramStatus | null>(null);
  const [posting, setPosting] = useState(false);

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const resellPulseAnim = useRef(new Animated.Value(1)).current;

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

  useEffect(() => {
    let cancelled = false;
    resellerBotStatus()
      .then((s) => { if (!cancelled) setTgStatus(s); })
      .catch(() => { if (!cancelled) setTgStatus({ ok: true, linked: false, channels: [], verified: [] }); });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(resellPulseAnim, { toValue: 0.2, duration: 700, useNativeDriver: true }),
        Animated.timing(resellPulseAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [resellPulseAnim]);

  if (!selectedProduct) return null;

  const basePrice = detailedProduct?.direct?.total_to_pay || detailedProduct?.total_to_pay || selectedProduct.product_price;

  // Real-time calculation reflecting both quantity updates instantly
  const totalPrice = basePrice * quantity;
  const originalTotalPrice = (basePrice * 1.25) * quantity;
  const discountPercent = Math.round((1 - 1 / 1.25) * 100);

  const commission = serverCommission(
    detailedProduct?.commission_amount,
    detailedProduct?.affiliate?.affiliate_earns,
    detailedProduct?.commission,
    detailedProduct?.product_commission,
    (selectedProduct as any).commission_amount,
    (selectedProduct as any).affiliate?.affiliate_earns,
    (selectedProduct as any).commission,
    (selectedProduct as any).product_commission
  );
  const commissionTitle = commission == null
    ? loadingDetails ? 'Loading commission…' : 'Resell this product'
    : `${t('resell_earn')} Br ${commission.toLocaleString()} ${t('profit')}`;

  // Price shown on the Telegram post + share = product_price + commission + delivery (Br 150 Addis).
  // Prefer the server's authoritative value; fall back to a client estimate.
  const postPrice = Number(
    (detailedProduct as any)?.telegram_post_price
    ?? (Number((selectedProduct as any).product_price || 0) + (commission || 0) + 150),
  );

  const doTgPost = async (channelId: number, channelName: string) => {
    setPosting(true);
    try {
      const res = await resellerPostProduct(String(selectedProduct.id), channelId);
      if (res.ok && res.already_posted) Alert.alert('Already posted', `“${selectedProduct.product_name}” is already on ${channelName}.`);
      else if (res.ok) Alert.alert('Posted ✅', `${selectedProduct.product_name} is now on ${channelName}.`);
      else Alert.alert('Could not post', 'Please try again.');
    } catch (e: any) {
      const code = e?.code || e?.message;
      if (code === 'channel_not_verified') Alert.alert('Channel not connected', 'Add @OfficialDantelresellerbot as an admin to your channel, then try again.');
      else if (code === 'sign_in_required') Alert.alert('Sign in required', 'Please sign in to post.');
      else Alert.alert('Could not post', 'Please try again.');
    } finally {
      setPosting(false);
    }
  };

  const handlePostToTelegram = async () => {
    if (posting) return;
    const verified = tgStatus?.verified || [];
    if (!tgStatus?.linked || verified.length === 0) {
      Alert.alert('Connect Telegram first', 'Link your account and add @OfficialDantelresellerbot as an admin to your channel.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Connect', onPress: async () => {
          try { const { link } = await joinTelegram(); await Linking.openURL(link); }
          catch { Alert.alert('Telegram', 'Could not open Telegram. Try again.'); }
        } },
      ]);
      return;
    }
    if (verified.length === 1) { doTgPost(verified[0].channel_id, verified[0].name); return; }
    Alert.alert('Post to which channel?', selectedProduct.product_name || '', [
      ...verified.map((c) => ({ text: c.name, onPress: () => doTgPost(c.channel_id, c.name) })),
      { text: 'Cancel', style: 'cancel' as const },
    ]);
  };

  const animatePulse = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 1.12, duration: 90, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1, duration: 90, useNativeDriver: true }),
    ]).start();
  };

  const incrementQuantity = () => {
    if (quantity >= 15) return;
    animatePulse();
    setQuantity((q) => q + 1);
  };

  const decrementQuantity = () => {
    if (quantity > 1) {
      animatePulse();
      setQuantity((q) => q - 1);
    }
  };

  const handleBuyMyself = () => {
    // "Buy for yourself" opens the SHOP (buyer) product detail, not the reseller flow.
    router.push({
      pathname: '/shop/product/[id]' as any,
      params: { id: String(selectedProduct.id), product: JSON.stringify(selectedProduct) },
    });
  };

  const handleResell = () => {
    // Earn "I have an order" → dedicated image-3 screen. Same order/resell model:
    // customer pays = base + commission; chips raise commission (and price).
    router.push({
      pathname: '/earn/order' as any,
      params: {
        product: JSON.stringify(selectedProduct),
        commission: String(commission ?? 0),
        base: String(basePrice ?? (selectedProduct as any).product_price ?? 0),
      },
    });
  };

  const descriptionText =
    detailedProduct?.product_descr ||
    (selectedProduct as any).product_description ||
    (selectedProduct as any).description ||
    `${selectedProduct.product_name || 'This premium selection'} is fully authenticated through Dantel networks.`;

  return (
    <View style={[styles.wrapper, { flex: 1, backgroundColor: theme?.background || '#FDFDFD' }]}>

      {/* Clean header */}
      <SafeAreaView edges={['top']} style={{ backgroundColor: theme?.surface || '#FFFFFF' }}>
        <View style={[styles.detailHeader, { backgroundColor: theme?.surface || '#FFFFFF', borderBottomColor: theme?.outlineVariant || '#E1E3E5' }]}>
          <TouchableOpacity onPress={() => router.back()} style={[styles.detailBackBtn, { borderColor: theme?.outlineVariant || '#E1E3E5' }]} accessibilityLabel="Back">
            <Ionicons name="chevron-back" size={20} color={theme?.onSurface || '#14233B'} />
          </TouchableOpacity>
          <Text style={[styles.detailTitle, { color: theme?.onSurface || '#14233B' }]}>Product details</Text>
        </View>
      </SafeAreaView>

      {/* ALL PAGE DESIGN WRAPPED IN SAFEAREAVIEW */}
      <SafeAreaView edges={['left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: theme?.background || '#FDFDFD' }}>
        <ScrollView style={styles.container} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 20 }}>

          {/* Hero Visual Showcase */}
          {/* Hero + name/price + description + earning callout — one bordered card */}
          <View style={[styles.heroCard, { backgroundColor: theme?.surfaceContainerLowest || '#FFFFFF', borderColor: theme?.outlineVariant || '#E1E3E5' }]}>
            <View style={[styles.heroImageWrap, { backgroundColor: theme?.surfaceContainerLow || '#F7F9FC' }]}>
              <Image source={{ uri: selectedProduct.product_image }} style={styles.heroImage} />
              <TouchableOpacity
                style={[styles.downloadBtn, { backgroundColor: theme?.surfaceContainerLowest || '#FFFFFF' }]}
                onPress={() => setShareSheetVisible(true)}
                accessibilityLabel="Save or share image">
                <Ionicons name="download-outline" size={20} color={theme?.onSurface || '#14233B'} />
              </TouchableOpacity>
            </View>
            <View style={styles.heroBody}>
              <View style={styles.namePriceRow}>
                <Text style={[styles.productNameText, { color: theme?.onSurface || '#14233B' }]}>{selectedProduct.product_name}</Text>
                <Text style={[styles.mainPriceText, { color: theme?.onSurface || '#14233B' }]}>Br {basePrice.toLocaleString()}</Text>
              </View>
              <Text style={[styles.descLine, { color: theme?.onSurfaceVariant || '#5A6577' }]}>{descriptionText}</Text>
              {/* Green earning callout */}
              <View style={[styles.earnCallout, { backgroundColor: theme?.secondaryContainer || '#E3F4EC' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: theme?.secondary || '#137A55', fontSize: 11, fontWeight: '600' }}>Your earning per sale</Text>
                  <Text style={{ color: theme?.secondary || '#137A55', fontSize: 12, marginTop: 2 }}>Paid when your friend receives it</Text>
                </View>
                <Text style={{ color: theme?.secondary || '#137A55', fontSize: 17, fontWeight: '700' }}>+Br {commission == null ? '—' : commission.toLocaleString()}</Text>
              </View>
            </View>
          </View>

          {/* Key answers */}
          <View style={{ marginTop: 12, borderRadius: 8, borderWidth: 1, borderColor: theme?.outlineVariant || '#E1E3E5', backgroundColor: theme?.surfaceContainerLowest || '#FFFFFF', overflow: 'hidden' }}>
            {[
              { l: 'In stock', v: `${(detailedProduct?.stock_quantity ?? (selectedProduct as any)?.stock_quantity ?? '—')} ready to ship`, vc: theme?.secondary || '#137A55' },
              { l: 'Delivery time', v: '1–2 days', vc: theme?.onSurface || '#14233B' },
              { l: 'Sub-city delivery', v: 'All Addis sub-cities', vc: theme?.onSurface || '#14233B' },
              { l: 'Payment', v: 'Pay when it arrives (COD)', vc: theme?.onSurface || '#14233B' },
            ].map((r, i) => (
              <View key={r.l} style={{ padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: theme?.outlineVariant || '#E1E3E5' }}>
                <Text style={{ color: theme?.onSurfaceVariant || '#5A6577', fontSize: 13 }}>{r.l}</Text>
                <Text style={{ color: r.vc, fontSize: 13.5, fontWeight: '600', flexShrink: 1, textAlign: 'right' }}>{r.v}</Text>
              </View>
            ))}
          </View>

          {/* Support */}
          <View style={{ marginTop: 12, borderRadius: 8, borderWidth: 1, borderColor: theme?.outlineVariant || '#E1E3E5', backgroundColor: theme?.surfaceContainerLowest || '#FFFFFF', padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: theme?.onSurface || '#14233B', fontSize: 13.5, fontWeight: '600' }}>Need quick info?</Text>
              <Text style={{ color: theme?.onSurfaceVariant || '#5A6577', fontSize: 12, marginTop: 2 }}>Ask about colors, sizes, or stock</Text>
            </View>
            <TouchableOpacity onPress={() => setShareSheetVisible(true)} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: theme?.outlineVariant || '#E1E3E5' }}>
              <Text style={{ color: theme?.onSurface || '#14233B', fontSize: 12, fontWeight: '600' }}>Chat</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => { Linking.openURL('tel:+251903207244'); }} style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: theme?.outlineVariant || '#E1E3E5' }}>
              <Text style={{ color: theme?.onSurface || '#14233B', fontSize: 12, fontWeight: '600' }}>Call</Text>
            </TouchableOpacity>
          </View>

        </ScrollView>

        {/* Sticky Bottom Dock: Dual Action System */}
        <View style={[styles.bottomDock, { backgroundColor: theme?.surfaceContainerLowest || '#FFFFFF', borderTopColor: theme?.outlineVariant || '#E2E8F0' }]}>
          {/* Actions: Post to Telegram (outline) + I have an order (orange) */}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              style={{ flex: 1, borderWidth: 1, borderColor: theme?.outlineVariant || '#E1E3E5', backgroundColor: theme?.surfaceContainerLowest || '#FFFFFF', paddingVertical: 13, borderRadius: 8, alignItems: 'center', opacity: posting ? 0.6 : 1 }}
              onPress={handlePostToTelegram}
              disabled={posting}
              accessibilityRole="button"
              accessibilityLabel="Post to Telegram">
              <Text style={{ color: theme?.onSurface || '#14233B', fontSize: 13.5, fontWeight: '700' }}>{posting ? 'Posting…' : 'Post to Telegram'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{ flex: 1, backgroundColor: theme?.action || '#FF8A3D', paddingVertical: 13, borderRadius: 8, alignItems: 'center' }}
              onPress={handleResell}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="I have an order">
              <Text style={{ color: theme?.onAction || '#14233B', fontSize: 13.5, fontWeight: '700' }}>I have an order</Text>
            </TouchableOpacity>
          </View>
          {(selectedProduct as any)?.campus_reseller !== true && (
            <TouchableOpacity onPress={handleBuyMyself} style={{ alignSelf: 'center', paddingVertical: 8, marginTop: 2 }}>
              <Text style={{ color: theme?.primary || '#0843A2', fontSize: 12.5, fontWeight: '600' }}>{t('buy_myself')}</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>

      <ShareBottomSheet
        visible={shareSheetVisible}
        onClose={() => setShareSheetVisible(false)}
        imageUrl={detailedProduct?.product_image || selectedProduct.product_image}
        productName={selectedProduct.product_name}
        productDescription={descriptionText}
        price={postPrice}
        product={selectedProduct}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1 },
  container: { flex: 1 },

  detailHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, height: 56, borderBottomWidth: 1 },
  detailBackBtn: { width: 36, height: 36, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  detailTitle: { fontSize: 17, fontWeight: '700' },
  namePriceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  descLine: { fontSize: 13, marginTop: 2 },
  downloadBtn: { position: 'absolute', bottom: 12, right: 12, width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },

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
  navbarActionsRow: { flexDirection: 'row', alignItems: 'center' },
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

  /* CONTEXT HEADER BAR */
  contextBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    gap: 12,
  },
  contextBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  verifiedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  verifiedPillText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  skuText: {
    fontSize: 11,
    fontWeight: '600',
  },
  contextBarActions: {
    flexDirection: 'row',
    gap: 8,
  },
  contextIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },

  /* HERO IMAGE */
  heroSection: {
    paddingTop: 8,
  },
  heroCard: { borderRadius: 12, borderWidth: 1, overflow: 'hidden' },
  heroBody: { padding: 14, gap: 6 },
  earnCallout: { marginTop: 10, borderRadius: 8, padding: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  heroImageWrap: {
    width: '100%',
    aspectRatio: 4 / 3,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  heroBadges: {
    position: 'absolute',
    top: 16,
    left: 16,
    gap: 6,
    alignItems: 'flex-start',
  },
  flashBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#BA1A1A',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  flashBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  expressBadge: {
    backgroundColor: BRAND_PRIMARY,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  expressBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  stockPill: {
    position: 'absolute',
    bottom: 16,
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  stockPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  greenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#38A169',
  },

  /* TITLE, PRICE & RESELL SECTION */
  titleSection: {
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 4,
  },
  categoryText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  productNameText: {
    fontSize: 19,
    fontWeight: '700',
    lineHeight: 26,
    letterSpacing: -0.2,
    marginTop: 2,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 6,
    flexWrap: 'wrap',
  },
  mainPriceText: {
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  strikePrice: {
    fontSize: 14,
    textDecorationLine: 'line-through',
    fontWeight: '500',
  },
  discountChip: {
    backgroundColor: '#FFDAD6',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  discountChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#93000A',
  },

  /* RESELL BANNER */
  resellBanner: {
    marginTop: 14,
    borderRadius: 16,
    padding: 16,
    backgroundColor: BRAND_PRIMARY,
    overflow: 'hidden',
    shadowColor: BRAND_PRIMARY,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 5,
  },
  resellBannerGlow: {
    position: 'absolute',
    right: -50,
    top: -50,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  resellBannerRow: {
    flexDirection: 'row',
    gap: 12,
  },
  resellBannerIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  resellBannerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },
  resellBannerTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  resellBannerSub: {
    fontSize: 12,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.92)',
    marginTop: 4,
  },
  bannerChevron: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    alignSelf: 'center',
  },

  stockSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  stockSummaryText: {
    fontSize: 13,
    fontWeight: '500',
  },

  /* ACCORDIONS */
  accordionSection: {
    paddingHorizontal: 20,
    marginTop: 18,
    gap: 10,
  },
  accordionCard: {
    borderRadius: 14,
    padding: 14,
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  accordionTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  accordionTitle: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  accordionBody: {
    fontSize: 13,
    lineHeight: 20,
    marginTop: 10,
  },
  codRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  codText: {
    fontSize: 12.5,
    fontWeight: '700',
    flex: 1,
  },

  /* TUTORIAL BANNER */
  tutorialCard: {
    marginHorizontal: 20,
    marginTop: 14,
    borderRadius: 14,
    padding: 14,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  tutorialIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tutorialTitle: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  tutorialBody: {
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },

  /* STICKY BOTTOM DOCK */
  bottomDock: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    borderTopWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.07,
    shadowRadius: 16,
    elevation: 14,
  },
  dockTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 10,
  },
  dockTotalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
  },
  dockTotalLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  dockTotalPrice: {
    fontSize: 18,
    fontWeight: '800',
  },
  qtyStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    padding: 3,
    gap: 2,
  },
  qtyBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  qtyBtnText: {
    fontSize: 16,
    fontWeight: '700',
  },
  qtyValue: {
    fontSize: 14,
    fontWeight: '800',
    minWidth: 24,
    textAlign: 'center',
  },
  dockButtonRow: {
    flexDirection: 'row',
    gap: 8,
  },
  dockBtn: {
    height: 52,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  buyMyselfBtn: {
    flex: 1,
  },
  buyMyselfBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  resellBtn: {
    flex: 1.25,
    height: 52,
    borderRadius: 14,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    backgroundColor: BRAND_PRIMARY,
    shadowColor: BRAND_PRIMARY,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
    overflow: 'hidden',
  },
  resellBtnLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  resellBtnText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  resellBtnAmount: {
    fontSize: 11,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.9)',
  },
  pulseDot: {
    position: 'absolute',
    top: 8,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#93CCFF',
  },
});
