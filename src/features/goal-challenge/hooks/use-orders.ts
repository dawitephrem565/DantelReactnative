import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { challengeOrderSchema, orderPageSchema, productPageSchema } from '../api/schemas';
import { goalApi } from '../api/client';
import type { OrderState } from '../types';
import { useOfflineCache, writeCache } from './use-offline-cache';

const retryDelay = (attempt: number) => Math.min(20_000, 600 * 2 ** attempt);

export function useOrders(state: OrderState) {
  const cacheKey = `orders:${state}`;
  const { cached, hydrated } = useOfflineCache(cacheKey, orderPageSchema);

  const query = useInfiniteQuery({
    queryKey: ['gc', 'orders', state],
    queryFn: async ({ pageParam }) => {
      const page = await goalApi.listOrders(state, pageParam);
      if (!pageParam) void writeCache(cacheKey, page);
      return page;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.next_cursor ?? undefined,
    enabled: hydrated,
    initialData: cached ? { pages: [cached.data], pageParams: [null] } : undefined,
    initialDataUpdatedAt: cached?.at,
    staleTime: 20_000,
    retry: 3,
    retryDelay,
  });

  const orders = useMemo(
    () => query.data?.pages.flatMap((page) => page.orders) ?? [],
    [query.data]
  );

  return {
    orders,
    isPending: query.isPending && !cached,
    isError: query.isError && !cached,
    isOffline: query.isError && !!cached,
    error: query.error,
    lastUpdatedAt: query.dataUpdatedAt || cached?.at || null,
    refetch: () => void query.refetch(),
    fetchNextPage: () => void query.fetchNextPage(),
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
  };
}

export function useOrder(orderId: string | null) {
  const { cached, hydrated } = useOfflineCache(`order:${orderId ?? 'none'}`, challengeOrderSchema);

  const query = useQuery({
    queryKey: ['gc', 'order', orderId ?? 'none'],
    queryFn: async () => {
      const order = await goalApi.getOrder(orderId as string);
      void writeCache(`order:${orderId}`, order);
      return order;
    },
    enabled: hydrated && !!orderId,
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.at,
    staleTime: 20_000,
    retry: 3,
    retryDelay,
  });

  return {
    order: query.data,
    isPending: query.isPending && !cached,
    isError: query.isError && !cached,
    isOffline: query.isError && !!cached,
    error: query.error,
    lastUpdatedAt: query.dataUpdatedAt || cached?.at || null,
    refetch: () => void query.refetch(),
  };
}

interface CuratedOptions {
  q?: string | null;
  filterId?: string | null;
}

export function useCuratedProducts(options: CuratedOptions = {}) {
  const q = options.q?.trim() ? options.q.trim() : null;
  const filterId = options.filterId ?? null;
  const isDefault = !q && !filterId;
  const { cached, hydrated } = useOfflineCache('curated', productPageSchema);

  const query = useInfiniteQuery({
    queryKey: ['gc', 'curated', q ?? '', filterId ?? ''],
    queryFn: async ({ pageParam }) => {
      const page = await goalApi.listCuratedProducts({ cursor: pageParam, q, filter: filterId });
      if (!pageParam && isDefault) void writeCache('curated', page);
      return page;
    },
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.next_cursor ?? undefined,
    enabled: hydrated,
    initialData:
      isDefault && cached ? { pages: [cached.data], pageParams: [null] } : undefined,
    initialDataUpdatedAt: isDefault ? cached?.at : undefined,
    staleTime: 5 * 60_000,
    retry: 3,
    retryDelay,
  });

  const products = useMemo(
    () => query.data?.pages.flatMap((page) => page.products) ?? [],
    [query.data]
  );
  const firstPage = query.data?.pages[0];

  return {
    products,
    filters: firstPage?.filters ?? [],
    isPending: query.isPending && !(isDefault && cached),
    isError: query.isError,
    isOffline: query.isError && !!cached && isDefault,
    lastUpdatedAt: query.dataUpdatedAt || (isDefault ? cached?.at : null) || null,
    refetch: () => void query.refetch(),
    fetchNextPage: () => void query.fetchNextPage(),
    hasNextPage: query.hasNextPage,
    isFetchingNextPage: query.isFetchingNextPage,
  };
}
