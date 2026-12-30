import { useQuery } from '@tanstack/react-query';
import type { z } from 'zod';
import { useOfflineCache } from './use-offline-cache';
import { writeCache } from './use-offline-cache';

interface CachedQueryOptions {
  cacheKey: string;
  queryKey: readonly unknown[];
  staleTime?: number;
  enabled?: boolean;
}

export interface CachedQueryResult<T> {
  data: T | undefined;
  isPending: boolean;
  isError: boolean;
  isOffline: boolean;
  error: unknown;
  lastUpdatedAt: number | null;
  refetch: () => void;
}

export function useCachedQuery<T>(
  queryFn: () => Promise<T>,
  schema: z.ZodType<T>,
  { cacheKey, queryKey, staleTime = 30_000, enabled = true }: CachedQueryOptions
): CachedQueryResult<T> {
  const { cached, hydrated } = useOfflineCache(cacheKey, schema);

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const value = await queryFn();
      void writeCache(cacheKey, value);
      return value;
    },
    enabled: hydrated && enabled,
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.at,
    staleTime,
    retry: 3,
    retryDelay: (attempt) => Math.min(20_000, 600 * 2 ** attempt),
  });

  return {
    data: query.data,
    isPending: query.isPending && !query.data,
    isError: query.isError && !query.data,
    isOffline: query.isError && !!cached,
    error: query.error,
    lastUpdatedAt: query.dataUpdatedAt || cached?.at || null,
    refetch: () => {
      void query.refetch();
    },
  };
}
