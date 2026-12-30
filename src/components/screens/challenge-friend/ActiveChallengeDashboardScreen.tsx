import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRouter } from 'expo-router';
import { useTheme } from '@/hooks/use-theme';
import { useAuth } from '@/context/AuthContext';
import {
  ChallengeFriend,
  ChallengeProgress,
  ChallengeProduct,
  daysLeft,
  fetchProductsForChallenge,
} from '@/lib/challengeFriend';

const PRIMARY = '#155EEF';
const PRIMARY_CONTAINER = '#E0EAFF';
const SUCCESS = '#006c4a';
const SUCCESS_BG = '#82f5c1';

function segFillOf(percent: number): number {
  return Math.max(1, Math.min(10, Math.round((percent || 0) / 10)));
}

function segFillThem(percent: number): number {
  return Math.max(1, Math.min(10, Math.round((percent || 0) / 10)));
}

function isFaintBase(_i: number, theme: any) {
  return theme.surfaceVariant || 'rgba(0,0,0,0.06)';
}

function StatusCard({
  me,
  them,
  theme,
}: {
  me: ChallengeProgress;
  them: ChallengeProgress;
  theme: any;
}) {
  const diff = me.amount - them.amount;
  let text: string;
  if (diff === 0) {
    text = `It's neck and neck! Keep selling to pull ahead of ${them.name}.`;
  } else if (diff > 0) {
    text = `Keep pushing! You're Br ${diff.toLocaleString()} ahead of ${them.name}.`;
  } else {
    text = `You're trailing by Br ${Math.abs(diff).toLocaleString()}. A quick win changes everything!`;
  }
  return (
    <View style={[styles.statusCard, { backgroundColor: 'rgba(130,245,193,0.2)', borderColor: 'rgba(0,108,74,0.25)' }]}>
      <MaterialCommunityIcons name="star" size={22} color={SUCCESS} />
      <Text style={[styles.statusText, { color: SUCCESS }]}>{text}</Text>
    </View>
  );
}

function ProductCard({
  product,
  onPress,
  theme,
}: {
  product: ChallengeProduct;
  onPress: () => void;
  theme: any;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.productCard,
        { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={[styles.productImageWrap, { backgroundColor: theme.surfaceContainer }]}>
        {product.product_image ? (
          <Image source={{ uri: product.product_image }} style={styles.productImage} />
        ) : (
          <View style={[styles.productImageFallback, { backgroundColor: theme.surfaceContainerHigh }]}>
            <MaterialCommunityIcons name="package-variant" size={32} color={theme.outline} />
          </View>
        )}
        <View style={styles.commBadge}>
          <Text style={styles.commBadgeText}>+Br {product.commission.toLocaleString()}</Text>
        </View>
      </View>
      <View style={styles.productInfo}>
        <Text style={[styles.productName, { color: theme.onSurface }]} numberOfLines={1}>
          {product.product_name || 'Dantel product'}
        </Text>
        <View style={styles.productPriceRow}>
          <View>
            <Text style={[styles.productPriceLabel, { color: theme.onSurfaceVariant }]}>Selling Price</Text>
            <Text style={[styles.productPrice, { color: PRIMARY }]}>
              Br {product.product_price.toLocaleString()}
            </Text>
          </View>
          <View style={[styles.productAddBtn, { backgroundColor: PRIMARY_CONTAINER }]}>
            <MaterialCommunityIcons name="cart-plus" size={18} color="#ffffff" />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

export default function ActiveChallengeDashboardScreen({
  challenge,
  host,
  opponent,
}: {
  challenge: ChallengeFriend;
  host: ChallengeProgress;
  opponent: ChallengeProgress;
}) {
  const theme = useTheme();
  const { user } = useAuth();
  const router = useRouter();
  const [products, setProducts] = useState<ChallengeProduct[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);

  const isHost = challenge.host_id === user?.uid;
  const me = isHost ? host : opponent;
  const them = isHost ? opponent : host;
  const left = daysLeft(challenge.end_date);
  const reached = me.percent >= 100;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoadingProducts(true);
      try {
        const res = await fetchProductsForChallenge(0, 20);
        if (!cancelled) {
          setProducts(res.products);
          setHasMore(res.hasMore);
        }
      } catch (e) {
        console.warn('Failed to load challenge products', e);
      } finally {
        if (!cancelled) setLoadingProducts(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadMore = async () => {
    if (loadingMore || !hasMore || loadingProducts) return;
    setLoadingMore(true);
    try {
      const next = page + 1;
      const res = await fetchProductsForChallenge(next, 20);
      setProducts((prev) => {
        const existingIds = new Set(prev.map((p) => p.id));
        const fresh = res.products.filter((p) => !existingIds.has(p.id));
        return [...prev, ...fresh];
      });
      setPage(next);
      setHasMore(res.hasMore);
    } catch (e) {
      console.warn('Failed to load more challenge products', e);
    } finally {
      setLoadingMore(false);
    }
  };

  const handleScroll = ({ nativeEvent }: any) => {
    const { layoutMeasurement, contentOffset, contentSize } = nativeEvent;
    const paddingToBottom = 240;
    if (
      layoutMeasurement.height + contentOffset.y >= contentSize.height - paddingToBottom &&
      !loadingMore &&
      hasMore
    ) {
      loadMore();
    }
  };

  const goalText = `Goal: Br ${Number(challenge.target_amount).toLocaleString()}`;

  const openProduct = (product: ChallengeProduct) =>
    router.push({
      pathname: '/challenge-friend/[id]/product/[productId]',
      params: { id: challenge.id, productId: product.id },
    });

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      onScroll={handleScroll}
      scrollEventThrottle={16}
    >
      {/* ── Hero race card ── */}
      <View style={[styles.heroCard, { backgroundColor: theme.surfaceContainerLowest, borderColor: theme.outlineVariant }]}>
        {/* VS header */}
        <View style={styles.vsHeader}>
          <View style={styles.party}>
            <View style={[styles.partyAvatar, { borderColor: PRIMARY }]}>
              <Text style={[styles.partyInitials, { color: PRIMARY }]}>
                {(me.name || 'You').charAt(0).toUpperCase()}
              </Text>
            </View>
            <Text style={[styles.partyTag, { color: theme.onSurfaceVariant }]}>
              {(me.name || 'You') === (host.name || 'You') ? 'Host' : 'Opponent'}
            </Text>
            <Text style={[styles.partyName, { color: PRIMARY }]} numberOfLines={1}>
              {me.name || 'You'}
            </Text>
          </View>

          <View style={styles.vsPill}>
            <View style={[styles.vsPillBg, { backgroundColor: theme.surfaceContainerHigh }]}>
              <Text style={styles.vsPillText}>VS</Text>
            </View>
          </View>

          <View style={styles.party}>
            <View style={[styles.partyAvatar, { borderColor: SUCCESS }]}>
              <Text style={[styles.partyInitials, { color: SUCCESS }]}>
                {(them.name || 'Friend').charAt(0).toUpperCase()}
              </Text>
            </View>
            <Text style={[styles.partyTag, { color: theme.onSurfaceVariant }]}>
              {(them.name || 'Friend') === (host.name || 'You') ? 'Host' : 'Opponent'}
            </Text>
            <Text style={[styles.partyName, { color: SUCCESS }]} numberOfLines={1}>
              {them.name || 'Friend'}
            </Text>
          </View>
        </View>

        {/* goal + days */}
        <View style={styles.metaRow}>
          <View style={[styles.goalPill, { borderColor: `${PRIMARY}33`, backgroundColor: `${PRIMARY}0d` }]}>
            <Text style={[styles.goalPillText, { color: PRIMARY }]}>{goalText}</Text>
          </View>
          <View style={[styles.daysChip, { backgroundColor: theme.surfaceContainerHigh }]}>
            <MaterialCommunityIcons name="clock-outline" size={13} color={theme.onSurfaceVariant} />
            <Text style={[styles.daysText, { color: theme.onSurfaceVariant }]}>
              {left} days left
            </Text>
          </View>
        </View>

        {/* Segmented race track */}
        <View style={styles.segTrack}>
          <View style={styles.segRail}>{Array.from({ length: 10 }).map((_, i) => (
            <View
              key={`m${i}`}
              style={[
                styles.seg,
                { backgroundColor: i < segFillOf(me.percent) ? PRIMARY : 'rgba(0,68,107,0.08)' },
              ]}
            />
          ))}</View>
          <View style={styles.segDivider}>
            <MaterialCommunityIcons name="flag" size={20} color={theme.outline} />
          </View>
          <View style={[styles.segRail, styles.segRailOpponent]}>{Array.from({ length: 10 }).map((_, i) => (
            <View
              key={`t${i}`}
              style={[
                styles.seg,
                { backgroundColor: i >= 10 - segFillThem(them.percent) ? SUCCESS : isFaintBase(i, theme) },
              ]}
            />
          ))}</View>
        </View>

        {/* stats row */}
        <View style={styles.statsRow}>
          <Text style={[styles.statsMe, { color: PRIMARY }]}>
            Br {me.amount.toLocaleString()}
          </Text>
          <Text style={[styles.statsThem, { color: SUCCESS }]}>
            Br {them.amount.toLocaleString()}
          </Text>
        </View>

        <StatusCard me={me} them={them} theme={theme} />
      </View>

      {reached ? (
        <View style={[styles.winBanner, { backgroundColor: SUCCESS }]}>
          <MaterialCommunityIcons name="trophy" size={18} color="#ffffff" />
          <Text style={styles.winBannerText}>You hit the target! Enkwan!</Text>
        </View>
      ) : null}

      {/* ── Products divider ── */}
      <View style={styles.dividerWrap}>
        <Text style={[styles.dividerTitle, { color: theme.onSurface }]}>Recommended Products</Text>
        <View style={[styles.dividerLine, { backgroundColor: theme.outlineVariant }]} />
      </View>
      <Text style={[styles.dividerSub, { color: theme.onSurfaceVariant }]}>
        Picked for the highest commissions
      </Text>

      {/* ── Product grid ── */}
      <View style={styles.grid}>
        {loadingProducts ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={theme.primary} size="small" />
            <Text style={[styles.loadingText, { color: theme.outline }]}>Loading products...</Text>
          </View>
        ) : products.length === 0 ? (
          <View style={styles.emptyWrap}>
            <MaterialCommunityIcons name="package-variant-closed" size={28} color={theme.outline} />
            <Text style={[styles.emptyText, { color: theme.outline }]}>
              No products available right now.
            </Text>
          </View>
        ) : (
          products.map((p) => (
            <ProductCard key={p.id} product={p} onPress={() => openProduct(p)} theme={theme} />
          ))
        )}
      </View>

      {/* ── Pagination footer ── */}
      {loadingMore ? (
        <View style={styles.footerWrap}>
          <ActivityIndicator color={theme.primary} size="small" />
          <Text style={[styles.footerText, { color: theme.outline }]}>Loading more products...</Text>
        </View>
      ) : !hasMore && products.length > 0 ? (
        <View style={styles.footerWrap}>
          <MaterialCommunityIcons name="check-circle-outline" size={16} color={theme.outline} />
          <Text style={[styles.footerText, { color: theme.outline }]}>You're all caught up</Text>
        </View>
      ) : null}

      {/* ── Informational tip ── */}
      <View style={[styles.tipCard, { backgroundColor: theme.surfaceContainerLow }]}>
        <View style={[styles.tipIconWrap, { backgroundColor: `${PRIMARY}14` }]}>
          <MaterialCommunityIcons name="lightbulb" size={22} color={PRIMARY} />
        </View>
        <Text style={[styles.tipText, { color: theme.onSurfaceVariant }]}>
          We've selected products with the highest commissions to help you reach your {goalText} goal faster
          than {them.name || 'your friend'}!
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#f9f9fc' },
  content: { paddingBottom: 32 },
  heroCard: {
    borderRadius: 24,
    borderWidth: 1,
    padding: 16,
    margin: 16,
    marginBottom: 4,
  },
  vsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  party: { alignItems: 'center', flex: 1 },
  partyAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  partyInitials: { fontSize: 18, fontWeight: '800' },
  partyTag: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 6,
    textTransform: 'uppercase',
  },
  partyName: { fontSize: 14, fontWeight: '700', marginTop: 1, maxWidth: 120 },
  vsPill: {
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#E0EAFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
    marginHorizontal: -12,
  },
  vsPillBg: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vsPillText: { fontSize: 10, fontWeight: '900', color: PRIMARY, fontStyle: 'italic' },

  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  goalPill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  goalPillText: { fontSize: 13, fontWeight: '700' },
  daysChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  daysText: { fontSize: 12, fontWeight: '700' },

  segTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
  },
  segRail: {
    flex: 1,
    flexDirection: 'row',
    gap: 3,
    height: 32,
  },
  segRailOpponent: { flexDirection: 'row-reverse' },
  seg: {
    flex: 1,
    borderRadius: 4,
  },
  segDivider: {
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },

  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  statsMe: { fontSize: 14, fontWeight: '700' },
  statsThem: { fontSize: 14, fontWeight: '700' },

  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 14,
  },
  statusText: { flex: 1, fontSize: 14, fontWeight: '600', lineHeight: 20 },

  winBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 12,
    padding: 14,
    marginHorizontal: 16,
    marginTop: 12,
  },
  winBannerText: { color: '#ffffff', fontSize: 14, fontWeight: '800' },

  dividerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 22,
    marginHorizontal: 16,
  },
  dividerTitle: { fontSize: 20, fontWeight: '800', flexShrink: 0 },
  dividerLine: { flex: 1, height: 1 },
  dividerSub: { fontSize: 13, marginHorizontal: 16, marginTop: 4 },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
    marginHorizontal: 16,
    marginTop: 14,
  },
  productCard: {
    width: '48.5%',
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  productImageWrap: { width: '100%', aspectRatio: 1, position: 'relative' },
  productImage: { width: '100%', height: '100%' },
  productImageFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: SUCCESS_BG,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 2,
  },
  commBadgeText: { color: '#00714e', fontSize: 11, fontWeight: '800' },
  productInfo: { padding: 10 },
  productName: { fontSize: 14, fontWeight: '700', marginBottom: 8 },
  productPriceRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  productPriceLabel: { fontSize: 10, fontWeight: '500', marginBottom: 1 },
  productPrice: { fontSize: 14, fontWeight: '800' },
  productAddBtn: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },

  loadingWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 24,
  },
  loadingText: { fontSize: 13, fontWeight: '600' },
  emptyWrap: {
    width: '100%',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 24,
  },
  emptyText: { fontSize: 13, fontWeight: '600' },

  footerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 18,
  },
  footerText: { fontSize: 13, fontWeight: '600' },

  tipCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 20,
    marginBottom: 32,
  },
  tipIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipText: { flex: 1, fontSize: 13, fontWeight: '600', lineHeight: 20 },
});
