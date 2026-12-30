import { useCallback, useEffect, useMemo } from 'react';
import { useFocusEffect } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import {
  cycleResultSchema,
  leaderboardSchema,
  priceRequestListSchema,
  progressSchema,
  tiersPayloadSchema,
} from '../api/schemas';
import { goalApi } from '../api/client';
import { GOAL_CHALLENGE_MODE, IS_ENABLED, IS_PREVIEW } from '../config';
import { useAuth } from '@/context/AuthContext';
import { commerceApi } from '@/lib/commerceApi';
import { useGoalChallengeStore } from '../store/ui';
import { computeCountdown, serverOffsetMs as computeServerOffset } from '../utils/countdown';
import { parseIso } from '../utils/format';
import { useCachedQuery } from './use-cached-query';
import { useNowSeconds } from './use-now';

export function useGoalFlag() {
  return {
    mode: GOAL_CHALLENGE_MODE,
    enabled: IS_ENABLED,
    preview: IS_PREVIEW,
  };
}

export function useGoalProgress() {
  const { user } = useAuth();
  const setServerOffsetMs = useGoalChallengeStore((state) => state.setServerOffsetMs);

  const result = useCachedQuery(goalApi.getProgress, progressSchema, {
    cacheKey: 'progress',
    queryKey: ['gc', 'progress', user?.id ?? 'anon'],
    staleTime: 20_000,
    enabled: !!user,
  });

  const serverNow = result.data?.cycle?.server_now;

  useEffect(() => {
    if (!serverNow) return;
    setServerOffsetMs(computeServerOffset(serverNow, Date.now()));
  }, [serverNow, setServerOffsetMs]);

  return result;
}

export function useTiers() {
  const { user } = useAuth();
  return useCachedQuery(goalApi.listTiers, tiersPayloadSchema, {
    cacheKey: 'tiers',
    queryKey: ['gc', 'tiers', user?.id ?? 'anon'],
    staleTime: 5 * 60_000,
  });
}

export function usePriceRequestCount() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['gc', 'price-request-count', user?.id ?? 'anon'],
    queryFn: async () => {
      if (IS_PREVIEW) {
        return { open: 0, answered: 0, ordered: 0, all: 0 };
      }
      const data = priceRequestListSchema.parse(
        await commerceApi.post('price/list', { status: null, limit: 1, offset: 0 }),
      );
      return data.counts;
    },
    enabled: !!user && !IS_PREVIEW,
    staleTime: 30_000,
    refetchOnWindowFocus: true,
    retry: false,
  });

  useFocusEffect(
    useCallback(() => {
      if (user?.id && !IS_PREVIEW) void query.refetch();
    }, [IS_PREVIEW, query.refetch, user?.id]),
  );

  return query.data?.open ?? 0;
}

export function useCountdown(endsAt: string | null | undefined) {
  const offset = useGoalChallengeStore((state) => state.serverOffsetMs);
  const now = useNowSeconds();
  const endsAtMs = parseIso(endsAt);

  return useMemo(
    () => computeCountdown(endsAtMs ?? 0, now + offset),
    [endsAtMs, now, offset]
  );
}

export function useLeaderboard(cycleId: string | null) {
  const { user } = useAuth();
  return useCachedQuery(() => goalApi.getLeaderboard(cycleId), leaderboardSchema, {
    cacheKey: `leaderboard:${cycleId ?? 'last'}`,
    queryKey: ['gc', 'leaderboard', cycleId ?? 'last', user?.id ?? 'anon'],
    staleTime: 60_000,
    enabled: !!user,
  });
}

export function useCycleResult(cycleId: string | null) {
  const { user } = useAuth();
  return useCachedQuery(
    () => (cycleId ? goalApi.getCycleResult(cycleId) : Promise.reject(new Error('missing_cycle'))),
    cycleResultSchema,
    {
      cacheKey: `result:${cycleId ?? 'none'}`,
      queryKey: ['gc', 'result', cycleId ?? 'none', user?.id ?? 'anon'],
      staleTime: 5 * 60_000,
    }
  );
}
