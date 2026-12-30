import { useCallback } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/hooks/use-theme';
import { goalErrorCode } from '../api/client';
import { EmptyState, ErrorState } from '../components/ErrorState';
import { OfflineBanner } from '../components/OfflineBanner';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import { SkeletonBlock } from '../components/SkeletonBlock';
import { useErrorAnalytics } from '../hooks/use-error-analytics';
import { useLeaderboard } from '../hooks/use-goal-data';
import type { LeaderboardEntry } from '../types';
import { formatETB } from '../utils/format';
import { gcLayout, gcRadius, gcType, space } from '../theme';

export default function LeaderboardScreen() {
  const theme = useTheme();
  const { t } = useLanguage();
  const leaderboard = useLeaderboard(null);

  useErrorAnalytics('leaderboard', leaderboard.isError, goalErrorCode(leaderboard.error));

  const renderItem = useCallback(
    ({ item }: { item: LeaderboardEntry }) => (
      <View style={[styles.row, { borderColor: theme.outlineVariant }]}>
        <Text style={[styles.rank, { color: theme.onSurfaceVariant }]}>{item.rank}</Text>
        <Text style={[styles.name, { color: theme.onSurface }]} numberOfLines={1}>
          {item.first_name}
        </Text>
        <Text style={[styles.reward, { color: theme.accent }]} numberOfLines={1}>
          {formatETB(item.reward_paid)}
        </Text>
      </View>
    ),
    [theme.accent, theme.onSurface, theme.onSurfaceVariant, theme.outlineVariant]
  );

  if (leaderboard.isPending) {
    return (
      <View style={styles.skeleton}>
        <SkeletonBlock height={56} />
        <SkeletonBlock height={56} />
        <SkeletonBlock height={56} />
        <SkeletonBlock height={56} />
      </View>
    );
  }

  if (leaderboard.isError) {
    return (
      <ScreenErrorBoundary>
        <ErrorState onRetry={leaderboard.refetch} />
      </ScreenErrorBoundary>
    );
  }

  const entries = leaderboard.data?.entries ?? [];

  return (
    <ScreenErrorBoundary>
      <View style={styles.flex}>
        {leaderboard.isOffline ? <OfflineBanner lastUpdatedAt={leaderboard.lastUpdatedAt} /> : null}
        <FlatList
          data={entries}
          renderItem={renderItem}
          keyExtractor={(item) => `${item.rank}-${item.first_name}`}
          ListHeaderComponent={
            <Text style={[styles.caption, { color: theme.onSurfaceVariant }]}>{t('gc_leaderboard_caption')}</Text>
          }
          ListEmptyComponent={<EmptyState title={t('gc_leaderboard_empty')} message={t('gc_leaderboard_empty_body')} />}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    padding: gcLayout.gutter,
    paddingBottom: space(8),
    gap: space(2),
    flexGrow: 1,
  },
  caption: {
    ...gcType.label,
    marginBottom: space(2),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    minHeight: 56,
    borderWidth: 1,
    borderRadius: gcRadius.md,
    paddingHorizontal: space(3),
  },
  rank: {
    ...gcType.title,
    width: 28,
    fontVariant: ['tabular-nums'],
  },
  name: {
    ...gcType.body,
    flex: 1,
    fontFamily: 'Inter_600SemiBold',
  },
  reward: {
    fontFamily: 'Inter_700Bold',
    fontSize: 15,
  },
  skeleton: {
    flex: 1,
    padding: gcLayout.gutter,
    gap: space(2),
  },
});
