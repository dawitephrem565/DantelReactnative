import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { track } from '@/lib/analytics';
import { goalErrorCode } from '../api/client';
import { ErrorState } from '../components/ErrorState';
import { OfflineBanner } from '../components/OfflineBanner';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import { SkeletonBlock } from '../components/SkeletonBlock';
import { useErrorAnalytics } from '../hooks/use-error-analytics';
import { useCycleResult } from '../hooks/use-goal-data';
import { useRequestPayout } from '../hooks/use-goal-mutations';
import { formatAddisDateTime, formatETB } from '../utils/format';
import { fill } from '../utils/text';
import { gcLayout, gcRadius, gcType, space } from '../theme';

const COPY = {
  reached: {
    icon: 'trophy-outline',
    titleKey: 'gc_result_reached',
    bodyKey: 'gc_result_body_reached',
    tone: 'secondary',
  },
  safety_net: {
    icon: 'shield-check-outline',
    titleKey: 'gc_result_safety_net',
    bodyKey: 'gc_result_body_safety',
    tone: 'primary',
  },
  not_reached: {
    icon: 'information-outline',
    titleKey: 'gc_result_not_reached',
    bodyKey: 'gc_result_body_missed',
    tone: 'neutral',
  },
} as const;

export default function CycleResultScreen() {
  const params = useLocalSearchParams<{ cycleId?: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { t, language } = useLanguage();
  const cycleId = params.cycleId ?? null;
  const result = useCycleResult(cycleId);
  const payout = useRequestPayout();

  useErrorAnalytics('cycle_result', result.isError, goalErrorCode(result.error));

  useEffect(() => {
    if (result.data) track('cycle_result_viewed', { cycle_id: result.data.cycle_id });
  }, [result.data]);

  if (result.isPending) {
    return (
      <View style={styles.skeleton}>
        <SkeletonBlock height={140} radius={gcRadius.lg} />
        <SkeletonBlock height={64} />
        <SkeletonBlock height={64} />
      </View>
    );
  }

  if (result.isError || !result.data) {
    return (
      <ScreenErrorBoundary>
        <ErrorState onRetry={result.refetch} />
      </ScreenErrorBoundary>
    );
  }

  const data = result.data;
  const copy = COPY[data.status];
  const toneColor =
    copy.tone === 'secondary' ? theme.secondary : copy.tone === 'primary' ? theme.primary : theme.outline;
  const toneSurface =
    copy.tone === 'secondary'
      ? theme.secondaryContainer
      : copy.tone === 'primary'
        ? theme.primaryContainer
        : theme.surfaceContainerLow;

  return (
    <ScreenErrorBoundary>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {result.isOffline ? <OfflineBanner lastUpdatedAt={result.lastUpdatedAt} /> : null}

        <View style={[styles.hero, { backgroundColor: toneSurface }]}>
          <MaterialCommunityIcons name={copy.icon} size={40} color={toneColor} />
          <Text style={[styles.heroTitle, { color: theme.onSurface }]}>{t(copy.titleKey)}</Text>
          <Text style={[styles.heroBody, { color: theme.onSurfaceVariant }]}>{t(copy.bodyKey)}</Text>
        </View>

        <View style={[styles.card, { borderColor: theme.outlineVariant }]}>
          <Row label={t('gc_target')} value={String(data.target)} />
          <Row label={t('gc_counted')} value={String(data.counted)} />
          <Row label={t('gc_reward_paid')} value={formatETB(data.reward_paid)} emphasize />
          {data.settled_at ? (
            <Row label={t('gc_settled_at')} value={formatAddisDateTime(data.settled_at, language)} />
          ) : null}
        </View>

        {payout.isSuccess ? (
          <Text style={[styles.notice, { color: theme.secondary }]} numberOfLines={2}>
            {t('gc_payout_requested')}
          </Text>
        ) : null}

        {data.reward_paid > 0 ? (
          <PrimaryButton
            label={t('gc_request_payout')}
            loading={payout.isPending}
            disabled={payout.isPending || payout.isSuccess}
            onPress={() =>
              payout.mutate(data.reward_paid, {
                onSuccess: () => track('payout_requested', { cycle_id: data.cycle_id }),
              })
            }
          />
        ) : null}

        <View style={[styles.card, { borderColor: theme.outlineVariant }]}>
          <Text style={[styles.footnote, { color: theme.onSurfaceVariant }]}>
            {fill(t('gc_result_earnings_hint'), { amount: formatETB(data.reward_paid) })}
          </Text>
          <PrimaryButton
            label={t('gc_view_earnings')}
            onPress={() => router.push('/transactions')}
          />
        </View>
      </ScrollView>
    </ScreenErrorBoundary>
  );
}

function Row({ label, value, emphasize = false }: { label: string; value: string; emphasize?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
        {label}
      </Text>
      <Text
        style={[emphasize ? styles.rowValueStrong : styles.rowValue, { color: emphasize ? theme.accent : theme.onSurface }]}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: gcLayout.gutter,
    paddingBottom: space(8),
    gap: space(3),
  },
  hero: {
    borderRadius: gcRadius.lg,
    padding: space(5),
    alignItems: 'center',
    gap: space(2),
  },
  heroTitle: {
    ...gcType.hero,
    fontSize: 22,
    textAlign: 'center',
  },
  heroBody: {
    ...gcType.body,
    textAlign: 'center',
  },
  card: {
    borderWidth: 1,
    borderRadius: gcRadius.lg,
    padding: gcLayout.cardPadding,
    gap: space(3),
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space(3),
  },
  rowLabel: {
    ...gcType.body,
    flexShrink: 1,
  },
  rowValue: {
    ...gcType.title,
    fontSize: 15,
  },
  rowValueStrong: {
    ...gcType.reward,
    fontSize: 22,
  },
  notice: {
    ...gcType.label,
  },
  footnote: {
    ...gcType.label,
  },
  skeleton: {
    flex: 1,
    padding: gcLayout.gutter,
    gap: space(3),
  },
});
