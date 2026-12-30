import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { track } from '@/lib/analytics';
import { goalErrorCode } from '../api/client';
import { ErrorState } from '../components/ErrorState';
import { KilledNotice, PreviewNotice } from '../components/Notices';
import { OfflineBanner } from '../components/OfflineBanner';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import { SkeletonBlock } from '../components/SkeletonBlock';
import { IS_PREVIEW } from '../config';
import { useGoalFlag, useGoalProgress, useTiers } from '../hooks/use-goal-data';
import { useSelectTier } from '../hooks/use-goal-mutations';
import { useErrorAnalytics } from '../hooks/use-error-analytics';
import { goalHref } from '../navigation';
import { useGoalChallengeStore } from '../store/ui';
import { formatAddisDate, formatETB } from '../utils/format';
import { fill } from '../utils/text';
import { gcLayout, gcRadius, gcType, space } from '../theme';

export default function ConfirmGoalScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { t, language } = useLanguage();
  const flag = useGoalFlag();
  const tiersQuery = useTiers();
  const progressQuery = useGoalProgress();
  const selectedTierId = useGoalChallengeStore((state) => state.selectedTierId);
  const [accepted, setAccepted] = useState(false);
  const selectTier = useSelectTier();

  const tiers = tiersQuery.data?.tiers ?? [];
  const tier = tiers.find((item) => item.id === selectedTierId) ?? null;
  const cycleEndsAt = progressQuery.data?.cycle?.ends_at ?? null;

  useErrorAnalytics('confirm_goal', tiersQuery.isError, goalErrorCode(tiersQuery.error));

  useEffect(() => {
    if (!tiersQuery.isPending && !tier) router.replace(goalHref.tiers);
  }, [tier, tiersQuery.isPending, router]);

  if (!flag.enabled) return <KilledNotice />;

  return (
    <ScreenErrorBoundary>
      <View style={styles.flex}>
        {IS_PREVIEW ? <PreviewNotice /> : null}
        {tiersQuery.isOffline ? <OfflineBanner lastUpdatedAt={tiersQuery.lastUpdatedAt} /> : null}

        {tiersQuery.isPending ? (
          <View style={styles.content}>
            <SkeletonBlock height={24} width="55%" />
            <SkeletonBlock height={150} radius={gcRadius.lg} />
            <SkeletonBlock height={100} radius={gcRadius.lg} />
          </View>
        ) : tiersQuery.isError ? (
          <ErrorState onRetry={tiersQuery.refetch} />
        ) : !tier ? (
          <ErrorState onRetry={() => router.replace(goalHref.tiers)} />
        ) : (
          <>
            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
              <Text style={[styles.step, { color: theme.onSurfaceVariant }]}>
                {fill(t('gc_step_of'), { step: 2, total: 2 })}
              </Text>
              <Text style={[styles.heading, { color: theme.onSurface }]}>{t('gc_confirm_title')}</Text>
              <Text style={[styles.body, { color: theme.onSurfaceVariant }]}>{t('gc_confirm_body')}</Text>

              <View style={[styles.summary, { borderColor: theme.outlineVariant }]}>
                <SummaryRow label={t('gc_goal')} value={tier.name} />
                <SummaryRow label={t('gc_target')} value={fill(t('gc_target_line'), { target: tier.target })} />
                <SummaryRow label={t('gc_bonus')} value={formatETB(tier.reward)} emphasize />
                <SummaryRow label={t('gc_safety_net')} value={formatETB(tier.safety_net)} />
                {cycleEndsAt ? (
                  <SummaryRow label={t('gc_cycle_ends')} value={formatAddisDate(cycleEndsAt, language)} />
                ) : null}
              </View>

              <TouchableOpacity
                style={styles.acceptRow}
                onPress={() => setAccepted((value) => !value)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: accepted }}
                accessibilityLabel={t('gc_accept_rules')}
              >
                <MaterialCommunityIcons
                  name={accepted ? 'checkbox-marked' : 'checkbox-blank-outline'}
                  size={24}
                  color={accepted ? theme.primary : theme.outline}
                />
                <Text style={[styles.acceptText, { color: theme.onSurface }]}>{t('gc_accept_rules')}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => router.push(goalHref.rules)}
                accessibilityRole="link"
                accessibilityLabel={t('gc_read_rules')}
                style={styles.linkRow}
              >
                <Text style={[styles.linkText, { color: theme.primary }]}>{t('gc_read_rules')}</Text>
              </TouchableOpacity>

              {selectTier.isError ? (
                <Text style={[styles.error, { color: theme.error }]} numberOfLines={2}>
                  {t('gc_error_body')}
                </Text>
              ) : null}
            </ScrollView>

            <View style={[styles.footer, { borderTopColor: theme.outlineVariant, backgroundColor: theme.surface }]}>
              <PrimaryButton
                label={
                  selectTier.isPending
                    ? t('gc_starting')
                    : fill(t('gc_start_goal'), { name: tier.name })
                }
                disabled={!accepted || selectTier.isPending}
                loading={selectTier.isPending}
                onPress={() => {
                  selectTier.mutate(tier.id, {
                    onSuccess: () => {
                      track('goal_confirmed', { tier_id: tier.id });
                      router.replace(goalHref.progress);
                    },
                  });
                }}
              />
            </View>
          </>
        )}
      </View>
    </ScreenErrorBoundary>
  );
}

function SummaryRow({ label, value, emphasize = false }: { label: string; value: string; emphasize?: boolean }) {
  const theme = useTheme();
  return (
    <View style={styles.summaryRow}>
      <Text style={[styles.summaryLabel, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
        {label}
      </Text>
      <Text
        style={[
          emphasize ? styles.summaryValueStrong : styles.summaryValue,
          { color: emphasize ? theme.accent : theme.onSurface },
        ]}
        numberOfLines={1}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: gcLayout.gutter,
    paddingBottom: space(8),
    gap: space(3),
  },
  step: {
    ...gcType.label,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  heading: {
    ...gcType.hero,
    marginTop: -space(2),
  },
  body: {
    ...gcType.body,
  },
  summary: {
    borderWidth: 1,
    borderRadius: gcRadius.lg,
    padding: gcLayout.cardPadding,
    gap: space(3),
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space(3),
  },
  summaryLabel: {
    ...gcType.body,
    flexShrink: 1,
  },
  summaryValue: {
    ...gcType.title,
    fontSize: 15,
    textAlign: 'right',
  },
  summaryValueStrong: {
    ...gcType.reward,
    fontSize: 22,
    textAlign: 'right',
  },
  acceptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    minHeight: gcLayout.minTouch,
    paddingVertical: space(2),
  },
  acceptText: {
    ...gcType.body,
    flex: 1,
  },
  linkRow: {
    minHeight: 44,
    justifyContent: 'center',
  },
  linkText: {
    ...gcType.label,
    fontSize: 14,
    textDecorationLine: 'underline',
  },
  error: {
    ...gcType.label,
  },
  footer: {
    paddingHorizontal: gcLayout.gutter,
    paddingTop: space(3),
    paddingBottom: space(4),
    borderTopWidth: 1,
  },
});
