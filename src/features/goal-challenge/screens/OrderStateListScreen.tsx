import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { track } from '@/lib/analytics';
import { EmptyState, ErrorState } from '../components/ErrorState';
import { OfflineBanner } from '../components/OfflineBanner';
import { OrderRow } from '../components/OrderRow';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import { SkeletonBlock } from '../components/SkeletonBlock';
import { StateChip } from '../components/StateChip';
import { goalErrorCode } from '../api/client';
import { useErrorAnalytics } from '../hooks/use-error-analytics';
import { useOrders } from '../hooks/use-orders';
import { goalHref } from '../navigation';
import { ORDER_STATES, type ChallengeOrder, type OrderState } from '../types';
import { gcLayout, gcRadius, space } from '../theme';

const LABEL_KEY: Record<OrderState, string> = {
  counted: 'gc_state_counted',
  waiting: 'gc_state_waiting',
  not_counted: 'gc_state_not_counted',
};

function parseState(value: string | undefined): OrderState {
  return ORDER_STATES.includes(value as OrderState) ? (value as OrderState) : 'counted';
}

export default function OrderStateListScreen() {
  const params = useLocalSearchParams<{ state?: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { t } = useLanguage();
  const state = parseState(params.state);
  const ordersQuery = useOrders(state);

  useErrorAnalytics('order_state_list', ordersQuery.isError, goalErrorCode(ordersQuery.error));

  const changeState = useCallback(
    (next: OrderState) => {
      track('chip_tapped', { state: next, from: 'order_list' });
      router.setParams({ state: next });
    },
    [router]
  );

  const renderItem = useCallback(
    ({ item }: { item: ChallengeOrder }) => (
      <OrderRow order={item} onPress={(orderId) => router.push(goalHref.order(orderId))} />
    ),
    [router]
  );

  const keyExtractor = useCallback((item: ChallengeOrder) => item.id, []);
  const onEndReached = useCallback(() => {
    if (ordersQuery.hasNextPage && !ordersQuery.isFetchingNextPage) ordersQuery.fetchNextPage();
  }, [ordersQuery]);

  const header = useMemo(
    () => (
      <View style={styles.header}>
        {ordersQuery.isOffline ? <OfflineBanner lastUpdatedAt={ordersQuery.lastUpdatedAt} /> : null}
        <View style={styles.filterRow}>
          {ORDER_STATES.map((item) => (
            <StateChip
              key={item}
              label={t(LABEL_KEY[item])}
              count={item === state ? ordersQuery.orders.length : 0}
              active={item === state}
              onPress={() => changeState(item)}
            />
          ))}
        </View>
      </View>
    ),
    [changeState, ordersQuery.isOffline, ordersQuery.lastUpdatedAt, ordersQuery.orders.length, state, t]
  );

  if (ordersQuery.isPending) {
    return (
      <View style={styles.skeleton}>
        <SkeletonBlock height={48} radius={gcRadius.full} />
        <SkeletonBlock height={72} radius={gcRadius.md} />
        <SkeletonBlock height={72} radius={gcRadius.md} />
        <SkeletonBlock height={72} radius={gcRadius.md} />
      </View>
    );
  }

  if (ordersQuery.isError) {
    return (
      <ScreenErrorBoundary>
        <ErrorState onRetry={ordersQuery.refetch} />
      </ScreenErrorBoundary>
    );
  }

  return (
    <ScreenErrorBoundary>
      <FlatList
        data={ordersQuery.orders}
        renderItem={renderItem}
        keyExtractor={keyExtractor}
        ListHeaderComponent={header}
        ListEmptyComponent={<EmptyState title={t('gc_orders_empty')} message={t('gc_orders_empty_body')} />}
        ListFooterComponent={
          ordersQuery.isFetchingNextPage ? (
            <View style={styles.footer}>
              <SkeletonBlock height={72} />
            </View>
          ) : null
        }
        onEndReached={onEndReached}
        onEndReachedThreshold={0.4}
        contentContainerStyle={[styles.content, { backgroundColor: theme.background }]}
        showsVerticalScrollIndicator={false}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={7}
        removeClippedSubviews
      />
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: gcLayout.gutter,
    paddingBottom: space(8),
    gap: space(2),
    flexGrow: 1,
  },
  header: {
    gap: space(2),
    paddingTop: space(2),
    paddingBottom: space(2),
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space(2),
  },
  skeleton: {
    flex: 1,
    padding: gcLayout.gutter,
    gap: space(3),
  },
  footer: {
    paddingTop: space(2),
  },
});
