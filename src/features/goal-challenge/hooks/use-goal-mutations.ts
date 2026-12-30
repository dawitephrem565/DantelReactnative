import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { goalApi } from '../api/client';
import { newIdempotencyKey } from '../utils/idempotency';

export function useSelectTier() {
  const queryClient = useQueryClient();
  const keyRef = useRef(newIdempotencyKey('tier'));

  return useMutation({
    mutationFn: (tierId: string) => goalApi.selectTier(tierId, keyRef.current),
    onSuccess: async () => {
      keyRef.current = newIdempotencyKey('tier');
      await queryClient.invalidateQueries({ queryKey: ['gc'] });
    },
  });
}

export interface OrderForBuyerInput {
  productId: string;
  buyerName: string;
  buyerPhone: string;
  cityHub?: string | null;
  subcity?: string | null;
  landmark?: string | null;
  priceRequestId?: string | null;
}

export function useOrderForBuyer() {
  const queryClient = useQueryClient();
  const keyRef = useRef(newIdempotencyKey('buyer'));

  return useMutation({
    mutationFn: (input: OrderForBuyerInput) =>
      goalApi.orderForBuyer({ ...input, idempotencyKey: keyRef.current }),
    onSuccess: async () => {
      keyRef.current = newIdempotencyKey('buyer');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['gc', 'progress'] }),
        queryClient.invalidateQueries({ queryKey: ['gc', 'orders'] }),
      ]);
    },
  });
}

export function useRequestPayout() {
  const queryClient = useQueryClient();
  const keyRef = useRef(newIdempotencyKey('payout'));

  return useMutation({
    mutationFn: (amount: number) => goalApi.requestPayout(amount, keyRef.current),
    onSuccess: async () => {
      keyRef.current = newIdempotencyKey('payout');
      await queryClient.invalidateQueries({ queryKey: ['gc'] });
    },
  });
}
