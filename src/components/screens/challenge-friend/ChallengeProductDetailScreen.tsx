import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/context/AuthContext';
import ChallengeHeader from './ChallengeHeader';
import { fetchChallengeProductById, ChallengeProduct } from '@/lib/challengeFriend';
import { supabase } from '@/lib/supabaseClient';

const PRIMARY = '#155EEF';
const SUCCESS = '#006c4a';
const SUCCESS_BG = '#82f5c1';

export default function ChallengeProductDetailScreen({
  challengeId,
  productId,
}: {
  challengeId: string;
  productId: string;
}) {
  const theme = useTheme();
  const router = useRouter();
  const { user } = useAuth();

  const [product, setProduct] = useState<ChallengeProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const p = await fetchChallengeProductById(productId);
        if (!cancelled) setProduct(p);
      } catch (e) {
        console.warn('Failed to load challenge product', e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [productId]);

  const placeOrder = async () => {
    if (!product) return;
    if (!name.trim()) return Alert.alert('Missing name', 'Enter the purchaser full name.');
    if (!phone.replace(/\D/g, '')) return Alert.alert('Missing phone', 'Enter a phone number.');
    setBusy(true);
    try {
      const digits = phone.replace(/\D/g, '');
      const cleanPhone = digits.startsWith('251') ? `+${digits}` : `+251${digits}`;
      const orderNumber = `CF-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
      const { error } = await supabase.from('orders').insert({
        status: 'pending',
        client_id: user?.uid || null,
        shared_from: 'challenge_friend',
        purchaser_name: name.trim(),
        purchaser_phone_number: cleanPhone,
        shipping_address: address.trim() || null,
        affiliate_name: user?.displayName || 'Dantel Affiliate',
        product_commission: product.commission,
        order_number: orderNumber,
        subtotal: product.product_price,
        total_amount: product.product_price,
        data_source: 'supabase',
        product_id: product.id,
        product_price: product.product_price,
        product_image: product.product_image || '',
      });
      if (error) throw error;
      Alert.alert(
        'Order placed!',
        `You earned Br ${product.commission.toLocaleString()} commission. Keep racing!`,
        [{ text: 'Done', onPress: () => router.back() }]
      );
    } catch (e: any) {
      Alert.alert('Could not place order', e?.message || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ChallengeHeader title="Product Details" titleColor={PRIMARY} />
        <View style={styles.center}>
          <ActivityIndicator color={PRIMARY} size="large" />
        </View>
      </View>
    );
  }

  if (!product) {
    return (
      <View style={[styles.flex, { backgroundColor: theme.background }]}>
        <ChallengeHeader title="Product Details" titleColor={PRIMARY} />
        <View style={styles.center}>
          <Text style={[styles.errorText, { color: theme.outline }]}>This product is no longer available.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.flex, { backgroundColor: theme.background }]}>
      <ChallengeHeader title="Product Details" titleColor={PRIMARY} backColor={PRIMARY} />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Hero image ── */}
        <View style={[styles.heroImageWrap, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
          {product.product_image ? (
            <Image source={{ uri: product.product_image }} style={styles.heroImage} resizeMode="cover" />
          ) : (
            <View style={[styles.heroFallback, { backgroundColor: theme.surfaceContainerHigh }]}>
              <MaterialCommunityIcons name="package-variant" size={64} color={theme.outline} />
            </View>
          )}
          <View style={[styles.bestSellerBadge, { backgroundColor: PRIMARY }]}>
            <Text style={styles.bestSellerText}>Best Seller</Text>
          </View>
        </View>

        {/* ── Identity ── */}
        <View style={styles.identity}>
          {product.product_category ? (
            <Text style={[styles.category, { color: theme.outline }]}>{product.product_category.toUpperCase()}</Text>
          ) : null}
          <Text style={[styles.productName, { color: theme.onSurface }]}>{product.product_name}</Text>
          <View style={styles.priceRow}>
            <Text style={[styles.price, { color: PRIMARY }]}>
              Br {product.product_price.toLocaleString()}
            </Text>
            <View style={[styles.commBadge, { backgroundColor: SUCCESS_BG }]}>
              <MaterialCommunityIcons name="trophy-outline" size={14} color={SUCCESS} />
              <Text style={[styles.commBadgeText, { color: SUCCESS }]}>
                +Br {product.commission.toLocaleString()} Commission
              </Text>
            </View>
          </View>
        </View>

        {/* ── Description ── */}
        <View style={[styles.card, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
          <Text style={[styles.cardTitle, { color: theme.onSurface }]}>Product Description</Text>
          <Text style={[styles.desc, { color: theme.onSurfaceVariant }]}>
            {product.product_descr ||
              `${product.product_name} is a premium selection curated for the highest commissions on Dantel.`}
          </Text>
          <View style={styles.features}>
            <View style={styles.featureRow}>
              <MaterialCommunityIcons name="check-circle" size={16} color={PRIMARY} />
              <Text style={[styles.featureText, { color: theme.onSurfaceVariant }]}>Authenticity guaranteed</Text>
            </View>
            <View style={styles.featureRow}>
              <MaterialCommunityIcons name="check-circle" size={16} color={PRIMARY} />
              <Text style={[styles.featureText, { color: theme.onSurfaceVariant }]}>Free express delivery</Text>
            </View>
            <View style={styles.featureRow}>
              <MaterialCommunityIcons name="check-circle" size={16} color={PRIMARY} />
              <Text style={[styles.featureText, { color: theme.onSurfaceVariant }]}>
                Br {product.commission.toLocaleString()} commission per order
              </Text>
            </View>
          </View>
        </View>

        {/* ── Order for Purchaser ── */}
        <View style={[styles.formCard, { backgroundColor: theme.surfaceContainerLow, borderColor: `${PRIMARY}22` }]}>
          <View style={styles.formHead}>
            <MaterialCommunityIcons name="account-plus-outline" size={20} color={PRIMARY} />
            <Text style={[styles.formHeadText, { color: theme.onSurface }]}>Order for Purchaser</Text>
          </View>

          <Text style={[styles.label, { color: theme.outline }]}>Purchaser Full Name</Text>
          <TextInput
            style={[styles.input, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant, color: theme.onSurface }]}
            placeholder="e.g. Abebe Tesfaye"
            placeholderTextColor={theme.outline}
            value={name}
            onChangeText={setName}
          />

          <Text style={[styles.label, { color: theme.outline }]}>Delivery Address</Text>
          <View style={styles.inputWrap}>
            <MaterialCommunityIcons name="map-marker-outline" size={18} color={theme.outline} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, styles.inputWithIcon, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant, color: theme.onSurface }]}
              placeholder="e.g. Bole, Addis Ababa"
              placeholderTextColor={theme.outline}
              value={address}
              onChangeText={setAddress}
            />
          </View>

          <Text style={[styles.label, { color: theme.outline }]}>Phone Number</Text>
          <View style={styles.inputWrap}>
            <MaterialCommunityIcons name="phone" size={18} color={theme.outline} style={styles.inputIcon} />
            <TextInput
              style={[styles.input, styles.inputWithIcon, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant, color: theme.onSurface }]}
              placeholder="e.g. +251 911..."
              placeholderTextColor={theme.outline}
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
            />
          </View>
        </View>
      </ScrollView>

      {/* ── Bottom action bar ── */}
      <View style={[styles.bottomBar, { backgroundColor: theme.surfaceContainerLowest, borderTopColor: theme.outlineVariant }]}>
        <Pressable
          onPress={placeOrder}
          disabled={busy}
          style={[styles.orderBtn, { backgroundColor: PRIMARY, opacity: busy ? 0.6 : 1 }]}
        >
          {busy ? (
            <ActivityIndicator color="#ffffff" size="small" />
          ) : (
            <>
              <Text style={styles.orderBtnText}>
                Place Order & Earn Br {product.commission.toLocaleString()}
              </Text>
              <MaterialCommunityIcons name="arrow-right" size={20} color="#ffffff" />
            </>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  errorText: { fontSize: 15, fontWeight: '600' },
  content: { padding: 16, paddingBottom: 120 },

  heroImageWrap: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    aspectRatio: 1,
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 6,
  },
  heroImage: { width: '100%', height: '100%' },
  heroFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  bestSellerBadge: {
    position: 'absolute',
    top: 16,
    left: 16,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  bestSellerText: { color: '#ffffff', fontSize: 12, fontWeight: '800' },

  identity: { marginTop: 18, gap: 4 },
  category: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  productName: { fontSize: 24, fontWeight: '800', lineHeight: 32 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8, flexWrap: 'wrap' },
  price: { fontSize: 26, fontWeight: '800' },
  commBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  commBadgeText: { fontSize: 13, fontWeight: '800' },

  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginTop: 18,
  },
  cardTitle: { fontSize: 15, fontWeight: '800' },
  desc: { fontSize: 14, lineHeight: 21, marginTop: 8 },
  features: { marginTop: 12, gap: 8 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  featureText: { fontSize: 13, fontWeight: '600' },

  formCard: {
    borderRadius: 16,
    borderWidth: 2,
    padding: 16,
    marginTop: 18,
  },
  formHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  formHeadText: { fontSize: 15, fontWeight: '800' },
  label: { fontSize: 12, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  input: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  inputWrap: { position: 'relative' },
  inputIcon: { position: 'absolute', left: 12, top: 15, zIndex: 1 },
  inputWithIcon: { paddingLeft: 38 },

  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    paddingBottom: 24,
    borderTopWidth: 1,
  },
  orderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  orderBtnText: { color: '#ffffff', fontSize: 15, fontWeight: '800' },
});
