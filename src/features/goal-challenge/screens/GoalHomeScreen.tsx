import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { track } from '@/lib/analytics';
import { useGoalFlag, useGoalProgress } from '../hooks/use-goal-data';
import { goalHref } from '../navigation';
import { KilledNotice } from '../components/Notices';
import { ErrorState } from '../components/ErrorState';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import { SkeletonBlock } from '../components/SkeletonBlock';
import { gcLayout, gcRadius, space } from '../theme';

export default function GoalHomeScreen() {
  const router = useRouter();
  const flag = useGoalFlag();
  const { user, isSignedIn, loading } = useAuth();
  const progress = useGoalProgress();

  useEffect(() => {
    if (!flag.enabled) return;
    track('goal_tab_opened');
  }, [flag.enabled]);

  useEffect(() => {
    if (!flag.enabled || loading) return;
    if (!isSignedIn || !user) {
      router.replace(goalHref.tiers);
      return;
    }
    if (!progress.data) return;
    const { status, tier } = progress.data;
    router.replace(status === 'none' || !tier ? goalHref.tiers : goalHref.progress);
  }, [flag.enabled, isSignedIn, user, loading, progress.data, router]);

  if (!flag.enabled) return <KilledNotice />;

  if (progress.isError && !progress.data) {
    return (
      <ScreenErrorBoundary>
        <ErrorState onRetry={() => void progress.refetch()} />
      </ScreenErrorBoundary>
    );
  }

  return (
    <ScreenErrorBoundary>
      <View style={styles.skeleton}>
        <SkeletonBlock height={120} radius={gcRadius.lg} />
        <SkeletonBlock height={22} width="60%" />
        <SkeletonBlock height={14} width="40%" />
        <SkeletonBlock height={10} />
        <SkeletonBlock height={48} radius={gcRadius.full} />
      </View>
    </ScreenErrorBoundary>
  );
}

const styles = StyleSheet.create({
  skeleton: {
    flex: 1,
    padding: gcLayout.gutter,
    gap: space(3),
  },
});
