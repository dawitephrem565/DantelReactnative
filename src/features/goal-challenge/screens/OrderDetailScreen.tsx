import { useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { goalErrorCode } from '../api/client';
import { ErrorState } from '../components/ErrorState';
import { OfflineBanner } from '../components/OfflineBanner';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import { SkeletonBlock } from '../components/SkeletonBlock';
import { useErrorAnalytics } from '../hooks/use-error-analytics';
import { useOrder } from '../hooks/use-orders';
import { formatAddisDateTime, formatETB } from '../utils/format';
import { maskPhone } from '../utils/phone';
import { gcLayout, gcRadius, gcType, space } from '../theme';

export default function OrderDetailScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const theme = useTheme();
  const { t, language } = useLanguage();
  const orderId = params.id ?? null;
  const orderQuery = useOrder(orderId);

  useErrorAnalytics('order_detail', orderQuery.isError, goalErrorCode(orderQuery.error));

  const timeline = useMemo(() => orderQuery.order?.timeline ?? [], [orderQuery.order]);

  if (orderQuery.isPending) {
    return (
      <View style={styles.skeleton}>
        <SkeletonBlock height={96} radius={gcRadius.lg} />
        <SkeletonBlock height={20} width="40%" />
        <SkeletonBlock height={56} />
        <SkeletonBlock height={56} />
      </View>
    );
  }

  if (orderQuery.isError || !orderQuery.order) {
    return (
      <ScreenErrorBoundary>
        <ErrorState onRetry={orderQuery.refetch} />
      </ScreenErrorBoundary>
    );
  }

  const order = orderQuery.order;

  return (
    <ScreenErrorBoundary>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {orderQuery.isOffline ? <OfflineBanner lastUpdatedAt={orderQuery.lastUpdatedAt} /> : null}

        <View style={[styles.card, { borderColor: theme.outlineVariant }]}>
          <Text style={[styles.productName, { color: theme.onSurface }]} numberOfLines={2}>
            {order.product.name}
          </Text>
          <Text style={[styles.meta, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
            {formatETB(order.product.price)}
          </Text>
          <Text style={[styles.meta, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
            {t('gc_buyer_phone')}: {maskPhone(order.buyer_phone_masked)}
          </Text>
          <Text style={[styles.meta, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
            {t('gc_order_date')}: {formatAddisDateTime(order.created_at, language)}
          </Text>
        </View>

        {order.reason ? (
          <View style={[styles.reasonCard, { backgroundColor: theme.errorContainer }]}>
            <Text style={[styles.reasonTitle, { color: theme.onErrorContainer }]}>
              {t('gc_reason')}
            </Text>
            <Text style={[styles.reasonBody, { color: theme.onErrorContainer }]}>{order.reason}</Text>
          </View>
        ) : null}

        <Text style={[styles.sectionTitle, { color: theme.onSurface }]}>{t('gc_timeline')}</Text>

        {timeline.length === 0 ? (
          <Text style={[styles.meta, { color: theme.onSurfaceVariant }]}>{t('gc_no_timeline')}</Text>
        ) : (
          <View style={styles.timeline}>
            {timeline.map((entry, index) => (
              <View key={`${entry.state}-${index}`} style={styles.timelineRow}>
                <View style={styles.timelineRail}>
                  <View
                    style={[
                      styles.timelineDot,
                      {
                        backgroundColor: index === timeline.length - 1 ? theme.primary : theme.surfaceContainerHighest,
                      },
                    ]}
                  />
                  {index < timeline.length - 1 ? (
                    <View style={[styles.timelineLine, { backgroundColor: theme.outlineVariant }]} />
                  ) : null}
                </View>
                <View style={styles.timelineBody}>
                  <Text style={[styles.timelineState, { color: theme.onSurface }]} numberOfLines={1}>
                    {entry.state}
                  </Text>
                  <Text style={[styles.meta, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
                    {formatAddisDateTime(entry.at, language)}
                  </Text>
                  {entry.reason ? (
                    <Text style={[styles.meta, { color: theme.onSurfaceVariant }]}>{entry.reason}</Text>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: gcLayout.gutter,
    paddingBottom: space(8),
    gap: space(3),
  },
  card: {
    borderWidth: 1,
    borderRadius: gcRadius.lg,
    padding: gcLayout.cardPadding,
    gap: space(2),
  },
  productName: {
    ...gcType.title,
    fontSize: 16,
  },
  meta: {
    ...gcType.body,
  },
  reasonCard: {
    borderRadius: gcRadius.md,
    padding: space(3),
    gap: space(1),
  },
  reasonTitle: {
    ...gcType.label,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  reasonBody: {
    ...gcType.body,
  },
  sectionTitle: {
    ...gcType.title,
  },
  timeline: {
    gap: space(1),
  },
  timelineRow: {
    flexDirection: 'row',
    gap: space(3),
  },
  timelineRail: {
    alignItems: 'center',
    width: 12,
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 6,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    marginTop: 2,
  },
  timelineBody: {
    flex: 1,
    paddingBottom: space(3),
    gap: space(1),
  },
  timelineState: {
    ...gcType.body,
    fontFamily: 'Inter_600SemiBold',
  },
  skeleton: {
    flex: 1,
    padding: gcLayout.gutter,
    gap: space(3),
  },
});
