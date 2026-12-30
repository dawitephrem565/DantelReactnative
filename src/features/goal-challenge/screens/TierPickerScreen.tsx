import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { track } from '@/lib/analytics';
import { setPendingRedirect } from '@/lib/authGate';
import { EmptyState, ErrorState } from '../components/ErrorState';
import { HowItWorksSheet } from '../components/HowItWorksSheet';
import { KilledNotice, PreviewNotice } from '../components/Notices';
import { OfflineBanner } from '../components/OfflineBanner';
import { PrimaryButton } from '../components/PrimaryButton';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import { SkeletonBlock } from '../components/SkeletonBlock';
import { TierCard } from '../components/TierCard';
import { IS_PREVIEW } from '../config';
import { useGoalFlag, useTiers } from '../hooks/use-goal-data';
import { goalHref } from '../navigation';
import { useGoalChallengeStore } from '../store/ui';
import { formatSignedETB } from '../utils/format';
import { fill } from '../utils/text';
import { gcAmber, gcLayout, gcRadius, gcType, softTint, space } from '../theme';

export default function TierPickerScreen() {
  const router = useRouter();
  const theme = useTheme();
  const scheme = useColorScheme();
  const { t } = useLanguage();
  const { isSignedIn } = useAuth();
  const flag = useGoalFlag();
  const tiersQuery = useTiers();
  const selectedTierId = useGoalChallengeStore((state) => state.selectedTierId);
  const setSelectedTierId = useGoalChallengeStore((state) => state.setSelectedTierId);
  const howItWorksVisible = useGoalChallengeStore((state) => state.howItWorksVisible);
  const setHowItWorksVisible = useGoalChallengeStore((state) => state.setHowItWorksVisible);
  const poolTint = softTint(gcAmber, scheme);

  const payload = tiersQuery.data;
  const tiers = payload?.tiers ?? [];
  const selectedTier = tiers.find((tier) => tier.id === selectedTierId) ?? null;
  const pool = payload?.monthly_pool ?? null;

  useEffect(() => {
    track('tier_viewed');
  }, []);

  useEffect(() => {
    if (selectedTierId || tiers.length === 0) return;
    const fallback =
      payload?.preselected_tier_id ??
      payload?.first_tier_id ??
      tiers.find((tier) => !tier.locked)?.id ??
      null;
    setSelectedTierId(fallback);
  }, [payload?.first_tier_id, payload?.preselected_tier_id, selectedTierId, setSelectedTierId, tiers]);

  if (!flag.enabled) return <KilledNotice />;

  const ctaLabel = selectedTier
    ? fill(t('gc_continue_cta'), { name: selectedTier.name, target: selectedTier.target })
    : t('gc_choose_goal');

  return (
    <ScreenErrorBoundary>
      <View style={styles.flex}>
        {IS_PREVIEW ? <PreviewNotice /> : null}
        {tiersQuery.isOffline ? <OfflineBanner lastUpdatedAt={tiersQuery.lastUpdatedAt} /> : null}

        {tiersQuery.isPending ? (
          <View style={styles.skeletonList}>
            <SkeletonBlock height={20} width="55%" />
            <SkeletonBlock height={6} />
            <SkeletonBlock height={26} width="70%" />
            <SkeletonBlock height={112} radius={gcRadius.lg} />
            <SkeletonBlock height={112} radius={gcRadius.lg} />
            <SkeletonBlock height={112} radius={gcRadius.lg} />
          </View>
        ) : tiersQuery.isError ? (
          <ErrorState onRetry={tiersQuery.refetch} />
        ) : (
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            <View style={styles.stepHeader}>
              <Text style={[styles.step, { color: theme.onSurfaceVariant }]}>
                {fill(t('gc_step_of'), { step: 1, total: 2 }).toUpperCase()}
              </Text>
              {payload?.cycle_label ? (
                <View style={[styles.cyclePill, { backgroundColor: theme.primaryContainer }]}>
                  <Text style={[styles.cycleText, { color: theme.onPrimaryContainer }]}>
                    {payload.cycle_label}
                  </Text>
                </View>
              ) : null}
            </View>

            <View style={[styles.stepTrack, { backgroundColor: theme.surfaceContainerHigh }]}>
              <View style={[styles.stepFill, { backgroundColor: theme.primary }]} />
              <View style={styles.stepRest} />
            </View>

            <Text style={[styles.heading, { color: theme.onSurface }]}>
              {t('gc_milestones_title')}
            </Text>
            <Text style={[styles.subtitle, { color: theme.onSurfaceVariant }]}>
              {t('gc_milestones_subtitle')}
            </Text>

            {tiers.length === 0 ? (
              <EmptyState title={t('gc_no_tiers')} message={t('gc_no_tiers_body')} />
            ) : (
              <View style={styles.tierList} accessibilityRole="radiogroup">
                {tiers.map((tier, index) => (
                  <TierCard
                    key={tier.id}
                    tier={tier}
                    index={index}
                    selected={tier.id === selectedTierId}
                    onSelect={setSelectedTierId}
                  />
                ))}
              </View>
            )}

            {pool ? (
              <View
                style={[
                  styles.poolCard,
                  { borderColor: theme.outlineVariant, backgroundColor: theme.surface },
                ]}
              >
                <View style={[styles.poolTile, { backgroundColor: poolTint.background }]}>
                  <MaterialCommunityIcons name="trophy-outline" size={26} color={poolTint.text} />
                </View>
                <View style={styles.poolBody}>
                  <Text style={[styles.poolName, { color: theme.onSurface }]} numberOfLines={2}>
                    {pool.name}
                  </Text>
                  <Text style={[styles.poolMeta, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
                    {pool.period === 'week'
                      ? fill(t('gc_target_per_week'), { target: pool.target })
                      : pool.period === 'month'
                        ? fill(t('gc_target_per_month'), { target: pool.target })
                        : fill(t('gc_target_line'), { target: pool.target })}
                  </Text>
                </View>
                <View style={[styles.poolRewardPill, { backgroundColor: poolTint.background }]}>
                  <Text style={[styles.poolReward, { color: poolTint.text }]} numberOfLines={1}>
                    {formatSignedETB(pool.reward)}
                  </Text>
                </View>
              </View>
            ) : null}

            <View style={styles.footnote}>
              <MaterialCommunityIcons
                name="shield-check-outline"
                size={18}
                color={theme.onSurfaceVariant}
              />
              <Text style={[styles.footnoteText, { color: theme.onSurfaceVariant }]}>
                {t('gc_keep_commission')}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.linkRow}
              onPress={() => {
                track('how_it_works_opened', { from: 'tier_picker' });
                setHowItWorksVisible(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={t('gc_how_counting_works')}
            >
              <MaterialCommunityIcons name="help-circle-outline" size={20} color={theme.primary} />
              <Text style={[styles.linkText, { color: theme.primary }]}>
                {t('gc_how_counting_works')}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        )}

        {!tiersQuery.isPending && !tiersQuery.isError && tiers.length > 0 ? (
          <View
            style={[
              styles.footer,
              { borderTopColor: theme.outlineVariant, backgroundColor: theme.surface },
            ]}
          >
            <PrimaryButton
              label={ctaLabel}
              disabled={!selectedTier}
              onPress={() => {
                if (!isSignedIn) {
                  setPendingRedirect(goalHref.confirm as string);
                  router.push('/(auth)/login');
                  return;
                }
                router.push(goalHref.confirm);
              }}
              accessibilityLabel={ctaLabel}
            />
          </View>
        ) : null}

        <HowItWorksSheet visible={howItWorksVisible} onClose={() => setHowItWorksVisible(false)} />
      </View>
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: gcLayout.gutter,
    paddingBottom: space(8),
    gap: space(3),
  },
  skeletonList: {
    padding: gcLayout.gutter,
    gap: space(3),
  },
  stepHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space(2),
  },
  step: {
    ...gcType.label,
    letterSpacing: 0.6,
    flexShrink: 1,
  },
  cyclePill: {
    paddingHorizontal: space(2.5),
    paddingVertical: space(1),
    borderRadius: gcRadius.full,
  },
  cycleText: {
    ...gcType.label,
    fontSize: 12,
  },
  stepTrack: {
    flexDirection: 'row',
    height: 6,
    borderRadius: gcRadius.full,
    overflow: 'hidden',
  },
  stepFill: {
    flex: 1,
  },
  stepRest: {
    flex: 1,
  },
  heading: {
    ...gcType.hero,
    marginTop: space(1),
  },
  subtitle: {
    ...gcType.body,
    marginTop: -space(2),
  },
  tierList: {
    gap: space(3),
    marginTop: space(1),
  },
  poolCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    borderWidth: 1,
    borderRadius: gcRadius.lg,
    padding: space(3),
  },
  poolTile: {
    width: 54,
    height: 54,
    borderRadius: gcRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  poolBody: {
    flex: 1,
    gap: space(1),
  },
  poolName: {
    ...gcType.title,
    fontSize: 16,
  },
  poolMeta: {
    ...gcType.label,
    fontSize: 12,
  },
  poolRewardPill: {
    paddingHorizontal: space(2.5),
    paddingVertical: space(1),
    borderRadius: gcRadius.md,
  },
  poolReward: {
    ...gcType.label,
    fontSize: 15,
  },
  footnote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(2),
    paddingHorizontal: space(2),
  },
  footnoteText: {
    ...gcType.label,
    fontSize: 12,
    flexShrink: 1,
    textAlign: 'center',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space(2),
    minHeight: gcLayout.minTouch,
  },
  linkText: {
    ...gcType.label,
    fontSize: 14,
  },
  footer: {
    paddingHorizontal: gcLayout.gutter,
    paddingTop: space(3),
    paddingBottom: space(4),
    borderTopWidth: 1,
  },
});
