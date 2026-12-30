import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import SellOnSocialSheet from '@/components/ui/SellOnSocialSheet';
import { useLanguage } from '@/context/LanguageContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useTheme } from '@/hooks/use-theme';
import { track } from '@/lib/analytics';
import { goalErrorCode } from '../api/client';
import { CuratedProductCard } from '../components/CuratedProductCard';
import { EmptyState, ErrorState } from '../components/ErrorState';
import { HowItWorksSheet } from '../components/HowItWorksSheet';
import { KilledNotice, PreviewNotice } from '../components/Notices';
import { OfflineBanner } from '../components/OfflineBanner';
import { ProgressBar } from '../components/ProgressBar';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import { SkeletonBlock } from '../components/SkeletonBlock';
import { StateChip } from '../components/StateChip';
import { IS_PREVIEW } from '../config';
import {
  useCountdown,
  useGoalFlag,
  useGoalProgress,
  usePriceRequestCount,
} from '../hooks/use-goal-data';
import { useErrorAnalytics } from '../hooks/use-error-analytics';
import { useLiveUpdates, useForegroundRefresh } from '../hooks/use-live-updates';
import { useCuratedProducts } from '../hooks/use-orders';
import { goalHref as routes } from '../navigation';
import { useGoalChallengeStore } from '../store/ui';
import type { ChallengeProduct, OrderState } from '../types';
import { isHiddenCategory } from '../utils/category';
import { pad2 } from '../utils/countdown';
import { formatETB } from '../utils/format';
import { fill } from '../utils/text';
import {
  gcAmber,
  gcLayout,
  gcRadius,
  gcType,
  softTint,
  space,
} from '../theme';

const SEARCH_DEBOUNCE_MS = 300;

export default function ProgressScreen() {
  const router = useRouter();
  const theme = useTheme();
  const scheme = useColorScheme();
  const { t } = useLanguage();
  const flag = useGoalFlag();
  const progress = useGoalProgress();
  const priceRequestCount = usePriceRequestCount();
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [filterId, setFilterId] = useState<string | null>(null);
  const [shareProduct, setShareProduct] = useState<ChallengeProduct | null>(null);
  const curated = useCuratedProducts({ q: debouncedQuery, filterId });
  const visibleFilters = useMemo(
    () => curated.filters.filter((f) => !isHiddenCategory(f.label || f.id)),
    [curated.filters]
  );
  const [expanded, setExpanded] = useState(false);
  const howItWorksVisible = useGoalChallengeStore((state) => state.howItWorksVisible);
  const setHowItWorksVisible = useGoalChallengeStore((state) => state.setHowItWorksVisible);
  const { live } = useLiveUpdates();
  useForegroundRefresh();
  useErrorAnalytics('progress', progress.isError, goalErrorCode(progress.error));

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const status = progress.data?.status;
  const tier = progress.data?.tier ?? null;
  const remaining = useCountdown(progress.data?.cycle.ends_at);

  useEffect(() => {
    if (!progress.data) return;
    if (progress.data.status === 'none' || !progress.data.tier) {
      router.replace(routes.tiers);
    }
  }, [progress.data, router]);

  const timeLeftLabel = remaining.finished
    ? t('gc_cycle_ended')
    : remaining.days > 0
      ? `${remaining.days}${t('gc_unit_d')} ${remaining.hours}${t('gc_unit_h')}`
      : `${remaining.hours}${t('gc_unit_h')} ${pad2(remaining.minutes)}${t('gc_unit_m')}`;

  const openOrders = useCallback(
    (state: OrderState) => {
      track('chip_tapped', { state });
      router.push(routes.orderState(state));
    },
    [router]
  );

  const openProduct = useCallback(
    (productId: string) => {
      router.push(routes.orderForBuyerWith(productId));
    },
    [router]
  );

  const openPriceRequests = useCallback(() => {
    track('price_requests_opened', { from: 'progress' });
    router.push(routes.priceRequests);
  }, [router]);

  const onShareProduct = useCallback((product: ChallengeProduct) => {
    setShareProduct(product);
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: ChallengeProduct }) => (
      <CuratedProductCard product={item} onOrder={openProduct} onShare={onShareProduct} />
    ),
    [onShareProduct, openProduct]
  );

  const keyExtractor = useCallback((item: ChallengeProduct) => item.id, []);

  const onEndReached = useCallback(() => {
    if (curated.hasNextPage && !curated.isFetchingNextPage) curated.fetchNextPage();
  }, [curated]);

  const header = useMemo(() => {
    if (!progress.data || !tier) return null;

    const showResult = status === 'reached' || status === 'safety_net' || status === 'settled';
    const remainingOrders = Math.max(0, tier.target - progress.data.counted);
    const searchActive = debouncedQuery.length > 0 || filterId !== null;

    return (
      <View style={styles.header}>
        {IS_PREVIEW ? <PreviewNotice /> : null}
        {progress.isOffline ? <OfflineBanner lastUpdatedAt={progress.lastUpdatedAt} /> : null}

        {showResult ? (
          <TouchableOpacity
            style={[styles.resultLink, { backgroundColor: theme.secondaryContainer }]}
            onPress={() => router.push(routes.result(progress.data!.cycle.id))}
            accessibilityRole="button"
            accessibilityLabel={t('gc_view_result')}
          >
            <MaterialCommunityIcons
              name="party-popper"
              size={20}
              color={theme.onSecondaryContainer}
            />
            <Text
              style={[styles.resultLinkText, { color: theme.onSecondaryContainer }]}
              numberOfLines={1}
            >
              {t('gc_view_result')}
            </Text>
            <MaterialCommunityIcons
              name="chevron-right"
              size={20}
              color={theme.onSecondaryContainer}
            />
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          style={[styles.qrCard, { borderColor: theme.outlineVariant, backgroundColor: theme.surface }]}
          onPress={() => {
            track('qr_opened', { from: 'progress' });
            router.push(routes.qr);
          }}
          accessibilityRole="button"
          accessibilityLabel={t('gc_qr_cta')}
        >
          <View style={[styles.qrTile, { backgroundColor: theme.primaryContainer }]}>
            <MaterialCommunityIcons name="qrcode" size={22} color={theme.primary} />
          </View>
          <View style={styles.qrBody}>
            <Text style={[styles.qrTitle, { color: theme.onSurface }]} numberOfLines={1}>
              {t('gc_qr_cta')}
            </Text>
            <Text style={[styles.qrSub, { color: theme.onSurfaceVariant }]} numberOfLines={2}>
              {t('gc_qr_sub')}
            </Text>
          </View>
          <MaterialCommunityIcons name="chevron-right" size={20} color={theme.onSurfaceVariant} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.priceRequestCard, { borderColor: theme.outlineVariant, backgroundColor: theme.surface }]}
          onPress={openPriceRequests}
          accessibilityRole="button"
          accessibilityLabel={`${t('gc_price_requests')}, ${fill(t('gc_price_requests_count'), { count: priceRequestCount })}`}
        >
          <View style={[styles.priceRequestTile, { backgroundColor: theme.secondaryContainer }]}>
            <MaterialCommunityIcons name="tag-multiple-outline" size={22} color={theme.onSecondaryContainer} />
          </View>
          <View style={styles.qrBody}>
            <Text style={[styles.qrTitle, { color: theme.onSurface }]} numberOfLines={1}>
              {t('gc_price_requests')}
            </Text>
            <Text style={[styles.qrSub, { color: theme.onSurfaceVariant }]} numberOfLines={2}>
              {t('gc_price_requests_sub')}
            </Text>
          </View>
          {priceRequestCount > 0 ? (
            <View style={[styles.priceRequestBadge, { backgroundColor: theme.error }]}>
              <Text style={[styles.priceRequestBadgeText, { color: theme.onError }]}>
                {priceRequestCount > 99 ? '99+' : priceRequestCount}
              </Text>
            </View>
          ) : null}
          <MaterialCommunityIcons name="chevron-right" size={20} color={theme.onSurfaceVariant} />
        </TouchableOpacity>

        <View
          style={[styles.heroCard, { backgroundColor: theme.surfaceContainerLow, borderColor: theme.outlineVariant }]}
        >
          <View style={styles.heroTop}>
            <View style={[styles.goalPill, { backgroundColor: theme.primaryContainer }]}>
              <View style={[styles.goalDot, { backgroundColor: theme.primary }]} />
              <Text style={[styles.goalPillText, { color: theme.onPrimaryContainer }]} numberOfLines={1}>
                {`${tier.name} ${t('gc_goal')}`.toUpperCase()}
              </Text>
            </View>
            <View style={[styles.countdownPill, { backgroundColor: theme.surfaceContainerHigh }]}>
              <MaterialCommunityIcons name="clock-outline" size={13} color={theme.onSurfaceVariant} />
              <Text style={[styles.countdownText, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
                {fill(t('gc_time_left_short'), { time: timeLeftLabel })}
              </Text>
            </View>
          </View>

          <View style={styles.rewardRow}>
            <View style={styles.rewardBlock}>
              <Text style={[styles.rewardLabel, { color: theme.onSurfaceVariant }]}>
                {t('gc_bonus_reward')}
              </Text>
              <Text style={[styles.reward, { color: theme.accent }]} numberOfLines={1}>
                +{formatETB(tier.reward)}
              </Text>
              <Text style={[styles.unlock, { color: theme.onSurfaceVariant }]} numberOfLines={2}>
                {fill(t('gc_unlocked_at'), { target: tier.target })}
              </Text>
            </View>
            <View style={[styles.trophyTile, { backgroundColor: softTint(gcAmber, scheme).background }]}>
              <MaterialCommunityIcons name="trophy-outline" size={26} color={theme.accent} />
            </View>
          </View>

          <ProgressBar
            counted={progress.data.counted}
            target={tier.target}
            live={live}
            lastUpdatedAt={progress.lastUpdatedAt}
          />
        </View>

        <View style={styles.chipRow}>
          <StateChip
            label={t('gc_state_counted')}
            count={progress.data.counted}
            onPress={() => openOrders('counted')}
          />
          <StateChip
            label={t('gc_state_waiting')}
            count={progress.data.waiting}
            onPress={() => openOrders('waiting')}
          />
          <StateChip
            label={t('gc_state_not_counted')}
            count={progress.data.not_counted}
            onPress={() => openOrders('not_counted')}
          />
        </View>

        <TouchableOpacity
          style={[styles.howCard, { borderColor: theme.outlineVariant }]}
          onPress={() => {
            if (!expanded) track('how_it_works_opened', { from: 'progress_card' });
            setExpanded((value) => !value);
          }}
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          accessibilityLabel={t('gc_how_it_works')}
        >
          <View style={styles.howHeader}>
            <MaterialCommunityIcons name="help-circle-outline" size={20} color={theme.primary} />
            <Text style={[styles.howTitle, { color: theme.onSurface }]} numberOfLines={1}>
              {t('gc_how_it_works')}
            </Text>
            <MaterialCommunityIcons
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={20}
              color={theme.onSurfaceVariant}
            />
          </View>
          {expanded ? (
            <View style={styles.howBody}>
              <Text style={[styles.howText, { color: theme.onSurfaceVariant }]}>
                {t('gc_hiw_counts_body')}
              </Text>
              <Text style={[styles.howText, { color: theme.onSurfaceVariant }]}>
                {t('gc_hiw_waiting_body')}
              </Text>
              <Text style={[styles.howText, { color: theme.onSurfaceVariant }]}>
                {t('gc_hiw_returns_body')}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  track('how_it_works_opened', { from: 'progress_more' });
                  setHowItWorksVisible(true);
                }}
                style={styles.howMore}
                accessibilityRole="link"
              >
                <Text style={[styles.howMoreText, { color: theme.primary }]}>
                  {t('gc_read_more')}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}
        </TouchableOpacity>

        <View style={styles.quickLinks}>
          <TouchableOpacity
            style={styles.quickLink}
            onPress={() => router.push(routes.leaderboard)}
            accessibilityRole="link"
            accessibilityLabel={t('gc_leaderboard')}
          >
            <MaterialCommunityIcons name="trophy-outline" size={18} color={theme.primary} />
            <Text style={[styles.quickLinkText, { color: theme.primary }]}>
              {t('gc_leaderboard')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickLink}
            onPress={() => router.push(routes.rules)}
            accessibilityRole="link"
            accessibilityLabel={t('gc_rules')}
          >
            <MaterialCommunityIcons
              name="file-document-outline"
              size={18}
              color={theme.primary}
            />
            <Text style={[styles.quickLinkText, { color: theme.primary }]}>{t('gc_rules')}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quickLink}
            onPress={() => {
              track('order_for_buyer_opened', { from: 'progress_links' });
              router.push(routes.orderForBuyer);
            }}
            accessibilityRole="link"
            accessibilityLabel={t('gc_order_for_buyer')}
          >
            <MaterialCommunityIcons name="account-plus-outline" size={18} color={theme.primary} />
            <Text style={[styles.quickLinkText, { color: theme.primary }]}>
              {t('gc_order_for_buyer')}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.onSurface }]}>
            {t('gc_curated_title')}
          </Text>
          <Text style={[styles.sectionSub, { color: theme.onSurfaceVariant }]}>
            {remainingOrders > 0
              ? fill(t('gc_curated_sub'), { count: remainingOrders })
              : t('gc_curated_sub_done')}
          </Text>
        </View>

        <View
          style={[
            styles.searchBar,
            { borderColor: theme.outlineVariant, backgroundColor: theme.surfaceContainerLow },
          ]}
        >
          <MaterialCommunityIcons name="magnify" size={20} color={theme.onSurfaceVariant} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('gc_search_products')}
            placeholderTextColor={theme.onSurfaceVariant}
            style={[styles.searchInput, { color: theme.onSurface }]}
            returnKeyType="search"
            autoCorrect={false}
            accessibilityLabel={t('gc_search_products')}
          />
          {query.length > 0 ? (
            <TouchableOpacity
              onPress={() => setQuery('')}
              accessibilityRole="button"
              accessibilityLabel={t('gc_clear_search')}
              style={styles.searchClear}
            >
              <MaterialCommunityIcons name="close-circle" size={18} color={theme.onSurfaceVariant} />
            </TouchableOpacity>
          ) : null}
        </View>

        {visibleFilters.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            <TouchableOpacity
              onPress={() => setFilterId(null)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: filterId === null ? theme.primary : theme.surfaceContainerLow,
                  borderColor: filterId === null ? theme.primary : theme.outlineVariant,
                },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: filterId === null }}
            >
              <Text
                style={[
                  styles.filterText,
                  { color: filterId === null ? theme.onPrimary : theme.onSurfaceVariant },
                ]}
                numberOfLines={1}
              >
                {t('gc_filter_all')}
              </Text>
            </TouchableOpacity>
            {visibleFilters.map((filter) => {
              const active = filterId === filter.id;
              return (
                <TouchableOpacity
                  key={filter.id}
                  onPress={() => setFilterId(active ? null : filter.id)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? theme.primary : theme.surfaceContainerLow,
                      borderColor: active ? theme.primary : theme.outlineVariant,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text
                    style={[
                      styles.filterText,
                      { color: active ? theme.onPrimary : theme.onSurfaceVariant },
                    ]}
                    numberOfLines={1}
                  >
                    {filter.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : null}

        {searchActive && !curated.isPending ? (
          <Text style={[styles.resultCount, { color: theme.onSurfaceVariant }]}>
            {fill(t('gc_results_count'), { count: curated.products.length })}
          </Text>
        ) : null}
      </View>
    );
  }, [
    curated.filters,
    curated.isPending,
    curated.products.length,
    debouncedQuery,
    expanded,
    filterId,
    live,
    openOrders,
    openPriceRequests,
    priceRequestCount,
    progress.data,
    progress.isOffline,
    progress.lastUpdatedAt,
    query,
    router,
    scheme,
    setHowItWorksVisible,
    status,
    t,
    theme,
    tier,
    timeLeftLabel,
    visibleFilters,
  ]);

  if (!flag.enabled) return <KilledNotice />;

  if (progress.isPending) return <ProgressSkeleton />;

  if (progress.isError) {
    return (
      <ScreenErrorBoundary>
        {goalErrorCode(progress.error) === 'unsupported_version' ? (
          <KilledNotice updateRequired />
        ) : (
          <ErrorState onRetry={progress.refetch} />
        )}
      </ScreenErrorBoundary>
    );
  }

  if (!progress.data || !tier) return <ProgressSkeleton />;

  const listFooter = curated.isFetchingNextPage ? (
    <View style={styles.footerLoader}>
      <SkeletonBlock height={72} />
    </View>
  ) : null;

  const listEmpty = curated.isPending ? (
    <View style={styles.emptyProducts}>
      <SkeletonBlock height={120} radius={gcRadius.lg} />
      <SkeletonBlock height={120} radius={gcRadius.lg} />
    </View>
  ) : curated.isError ? (
    <ErrorState onRetry={curated.refetch} />
  ) : (
    <EmptyState title={t('gc_curated_empty')} message={t('gc_curated_empty_body')} />
  );

  return (
    <ScreenErrorBoundary>
      <View style={styles.flex}>
        <FlatList
          data={curated.products}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          ListHeaderComponent={header}
          ListFooterComponent={listFooter}
          ListEmptyComponent={listEmpty}
          onEndReached={onEndReached}
          onEndReachedThreshold={0.4}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={7}
          removeClippedSubviews
          keyboardShouldPersistTaps="handled"
          accessibilityLabel={t('gc_progress_screen_a11y')}
        />

        <HowItWorksSheet visible={howItWorksVisible} onClose={() => setHowItWorksVisible(false)} />
        <SellOnSocialSheet
          product={
            shareProduct
              ? {
                  id: shareProduct.id,
                  name: shareProduct.name,
                  price: shareProduct.price,
                  imageUrl: shareProduct.image_url ?? undefined,
                  commission: shareProduct.commission ?? undefined,
                }
              : null
          }
          onClose={() => setShareProduct(null)}
        />
      </View>
    </ScreenErrorBoundary>
  );
}

function ProgressSkeleton() {
  return (
    <View style={styles.skeleton}>
      <SkeletonBlock height={210} radius={gcRadius.lg} />
      <SkeletonBlock height={48} radius={gcRadius.full} />
      <SkeletonBlock height={120} radius={gcRadius.lg} />
      <SkeletonBlock height={24} width="50%" />
      <SkeletonBlock height={48} radius={gcRadius.md} />
      <SkeletonBlock height={120} radius={gcRadius.lg} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  listContent: {
    paddingBottom: space(4),
  },
  header: {
    paddingHorizontal: gcLayout.gutter,
    paddingTop: space(2),
    paddingBottom: space(3),
    gap: space(3),
  },
  resultLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    minHeight: gcLayout.minTouch,
    paddingHorizontal: space(3),
    borderRadius: gcRadius.md,
  },
  resultLinkText: {
    ...gcType.label,
    flex: 1,
    fontSize: 13,
  },
  heroCard: {
    borderWidth: 1,
    borderRadius: gcRadius.lg,
    padding: gcLayout.cardPadding,
    gap: space(3),
  },
  qrCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2.5),
    borderWidth: 1,
    borderRadius: gcRadius.md,
    padding: space(2.5),
  },
  qrTile: {
    width: 40,
    height: 40,
    borderRadius: gcRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qrBody: { flex: 1, gap: space(0.5) },
  qrTitle: { ...gcType.title, fontSize: 14 },
  qrSub: { ...gcType.label, fontSize: 11 },
  priceRequestCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2.5),
    borderWidth: 1,
    borderRadius: gcRadius.md,
    padding: space(2.5),
  },
  priceRequestTile: {
    width: 40,
    height: 40,
    borderRadius: gcRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceRequestBadge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: space(1),
    borderRadius: gcRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priceRequestBadgeText: {
    fontSize: 11,
    fontWeight: '800',
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space(2),
  },
  goalPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1.5),
    paddingHorizontal: space(2.5),
    paddingVertical: space(1),
    borderRadius: gcRadius.full,
    flexShrink: 1,
  },
  goalDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  goalPillText: {
    ...gcType.label,
    fontSize: 10,
    letterSpacing: 0.5,
    flexShrink: 1,
  },
  countdownPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(1),
    paddingHorizontal: space(2),
    paddingVertical: space(1),
    borderRadius: gcRadius.full,
    flexShrink: 0,
  },
  countdownText: {
    ...gcType.label,
    fontSize: 11,
  },
  rewardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: space(3),
  },
  rewardBlock: {
    flex: 1,
    gap: space(1),
  },
  rewardLabel: {
    ...gcType.label,
    fontSize: 10,
    letterSpacing: 0.6,
  },
  reward: {
    ...gcType.hero,
    fontSize: 34,
    lineHeight: 40,
  },
  unlock: {
    ...gcType.label,
    fontSize: 12,
  },
  trophyTile: {
    width: 54,
    height: 54,
    borderRadius: gcRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space(2),
  },
  howCard: {
    borderWidth: 1,
    borderRadius: gcRadius.md,
    padding: space(3),
    gap: space(2),
  },
  howHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
  },
  howTitle: {
    ...gcType.title,
    fontSize: 15,
    flex: 1,
  },
  howBody: {
    gap: space(2),
  },
  howText: {
    ...gcType.body,
  },
  howMore: {
    minHeight: 44,
    justifyContent: 'center',
  },
  howMoreText: {
    ...gcType.label,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  quickLinks: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: space(4),
    rowGap: space(1),
  },
  quickLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    minHeight: 44,
  },
  quickLinkText: {
    ...gcType.label,
    fontSize: 13,
  },
  sectionHeader: {
    gap: space(1),
    marginTop: space(1),
  },
  sectionTitle: {
    ...gcType.hero,
    fontSize: 22,
    lineHeight: 28,
  },
  sectionSub: {
    ...gcType.body,
    fontSize: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(2),
    minHeight: gcLayout.minTouch,
    paddingHorizontal: space(3),
    borderRadius: gcRadius.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontFamily: 'Inter_400Regular',
    fontSize: 14,
    paddingVertical: space(2),
  },
  searchClear: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterRow: {
    flexDirection: 'row',
    gap: space(2),
    paddingRight: space(2),
  },
  filterChip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: space(3),
    borderRadius: gcRadius.full,
    borderWidth: 1,
  },
  filterText: {
    ...gcType.label,
    fontSize: 12,
  },
  resultCount: {
    ...gcType.label,
    fontSize: 11,
  },
  emptyProducts: {
    gap: space(2),
    paddingHorizontal: gcLayout.gutter,
  },
  footerLoader: {
    paddingHorizontal: gcLayout.gutter,
    paddingTop: space(2),
  },
  skeleton: {
    flex: 1,
    padding: gcLayout.gutter,
    gap: space(3),
  },
});
