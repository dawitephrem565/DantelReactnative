import { useDantel } from '@/theme/useDantel';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  Dimensions,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');

type ShopProduct = {
  id?: string;
  product_name?: string;
  product_price?: number;
  product_image?: string;
  product_description?: string;
};

export default function ShopProductDetailScreen() {
  const insets = useSafeAreaInsets();
  const theme = (useDantel() as any).c as any;
  const params = useLocalSearchParams<{ product?: string; id?: string }>();

  const [product, setProduct] = useState<ShopProduct | null>(null);

  useEffect(() => {
    let parsed: ShopProduct | null = null;
    try {
      if (params.product) parsed = JSON.parse(params.product);
    } catch {
      parsed = null;
    }
    setProduct(parsed);

    const pid = parsed?.id || params.id;
    if (pid) {
      fetch(`https://dantel.org/mobileapi/newproductapi?id=${pid}`)
        .then((r) => r.json())
        .then((data) => {
          if (data?.product) setProduct((prev) => ({ ...(prev || {}), ...data.product }));
        })
        .catch(() => {});
    }
  }, [params.product, params.id]);

  if (!product) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: theme.onSurfaceVariant, fontFamily: 'DMSans_400Regular' }}>Loading…</Text>
        </View>
      </SafeAreaView>
    );
  }

  const price = Number(product.product_price || 0);
  const priceLabel = `Br ${price.toLocaleString()}`;

  const goCheckout = () => {
    // Page-2 checkout design; the Place-order button runs the same for-me
    // payment/init -> Chapa logic as the existing checkout.
    router.push({ pathname: '/shop/checkout' as any, params: { product: JSON.stringify(product) } });
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]} edges={['top']}>
      {/* Contextual header */}
      <View style={[styles.header, { backgroundColor: theme.surfaceContainerLowest, borderBottomColor: theme.outlineVariant }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[styles.backBtn, { borderColor: theme.outlineVariant }]}
          accessibilityLabel="Back to Shop">
          <Ionicons name="chevron-back" size={20} color={theme.onSurface} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: theme.onSurface }]}>Product details</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <View style={[styles.card, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
          <View style={[styles.heroImageWrap, { backgroundColor: theme.surfaceContainerLow }]}>
            {product.product_image ? (
              <Image source={{ uri: product.product_image }} style={styles.heroImage} resizeMode="cover" />
            ) : null}
          </View>
          <View style={styles.heroBody}>
            <Text style={[styles.name, { color: theme.onSurface }]}>{product.product_name || 'Product'}</Text>
            <View style={styles.priceRow}>
              <Text style={[styles.price, { color: theme.onSurface }]}>{priceLabel}</Text>
              <Text style={[styles.stock, { color: theme.secondary }]}>In stock</Text>
            </View>
            <Text style={[styles.heroNote, { color: theme.onSurfaceVariant }]}>
              Delivery included across Addis Ababa. Check before you pay.
            </Text>
          </View>
        </View>

        {/* Trust & delivery rows */}
        <View style={[styles.card, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
          <View style={styles.trustRow}>
            <Ionicons name="wallet-outline" size={22} color={theme.secondary} style={styles.trustIcon} />
            <View style={styles.trustText}>
              <Text style={[styles.trustTitle, { color: theme.onSurface }]}>Pay when it arrives</Text>
              <Text style={[styles.trustDesc, { color: theme.onSurfaceVariant }]}>Cash on delivery or Telebirr at your door</Text>
            </View>
          </View>
          <View style={[styles.divider, { backgroundColor: theme.outlineVariant }]} />
          <View style={styles.trustRow}>
            <Ionicons name="bicycle-outline" size={22} color={theme.onSurface} style={styles.trustIcon} />
            <View style={styles.trustText}>
              <Text style={[styles.trustTitle, { color: theme.onSurface }]}>Delivery across Addis</Text>
              <Text style={[styles.trustDesc, { color: theme.onSurfaceVariant }]}>1–2 days to Bole, Yeka, Kirkos, Lideta, Nifas Silk</Text>
            </View>
          </View>
          <View style={[styles.divider, { backgroundColor: theme.outlineVariant }]} />
          <TouchableOpacity
            style={styles.trustRow}
            onPress={() => router.push('/find-this-for-me')}
            activeOpacity={0.7}>
            <Ionicons name="chatbubble-ellipses-outline" size={22} color={theme.onSurface} style={styles.trustIcon} />
            <View style={styles.trustText}>
              <Text style={[styles.trustTitle, { color: theme.onSurface }]}>Chat with support</Text>
              <Text style={[styles.trustDesc, { color: theme.onSurfaceVariant }]}>Ask about sizing or delivery</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.onSurfaceVariant} />
          </TouchableOpacity>
        </View>

        {/* Single primary CTA */}
        <TouchableOpacity
          style={[styles.buyBtn, { backgroundColor: theme.primary }]}
          onPress={goCheckout}
          activeOpacity={0.9}>
          <Text style={[styles.buyText, { color: theme.onPrimary }]}>Buy</Text>
        </TouchableOpacity>
      </ScrollView>
      <View style={{ height: insets.bottom + 12 }} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2, fontFamily: 'DMSans_700Bold' },
  content: { padding: 16, gap: 16 },
  card: { borderRadius: 8, borderWidth: 1, overflow: 'hidden' },
  heroImageWrap: { width: '100%', aspectRatio: 4 / 3 },
  heroImage: { width: '100%', height: '100%' },
  heroBody: { padding: 12, gap: 6 },
  name: { fontSize: 17, fontWeight: '700', letterSpacing: -0.2, fontFamily: 'DMSans_700Bold' },
  priceRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  price: { fontSize: 20, fontWeight: '700', letterSpacing: -0.3, fontFamily: 'DMSans_700Bold' },
  stock: { fontSize: 12, fontWeight: '600', fontFamily: 'DMSans_600SemiBold' },
  heroNote: { fontSize: 12, fontFamily: 'DMSans_400Regular' },
  trustRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 },
  trustIcon: { width: 24 },
  trustText: { flex: 1 },
  trustTitle: { fontSize: 13.5, fontWeight: '600', fontFamily: 'DMSans_600SemiBold' },
  trustDesc: { fontSize: 12, marginTop: 1, fontFamily: 'DMSans_400Regular' },
  divider: { height: 1 },
  buyBtn: { height: 48, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  buyText: { fontSize: 13.5, fontWeight: '600', fontFamily: 'DMSans_600SemiBold' },
});
