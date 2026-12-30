import type { z } from 'zod';
import { track } from '@/lib/analytics';
import { commerceApi, commerceOrigin, CommerceApiError } from '@/lib/commerceApi';
import { GOAL_CHALLENGE_API_VERSION, IS_PREVIEW } from '../config';
import type {
  ChallengeOrder,
  ChallengeProgress,
  CycleResultPayload,
  LeaderboardPayload,
  OrderPage,
  OrderState,
  PayoutPayload,
  ProductPage,
  SelectTierPayload,
  TiersPayload,
  OrderForBuyerPayload,
} from '../types';
import { previewCall } from './preview';
import {
  challengeOrderSchema,
  cycleResultSchema,
  leaderboardSchema,
  orderForBuyerResultSchema,
  orderPageSchema,
  payoutResultSchema,
  productPageSchema,
  progressSchema,
  selectTierResultSchema,
  tiersPayloadSchema,
} from './schemas';

export type GoalApiErrorCode =
  | 'schema_mismatch'
  | 'unsupported_version'
  | 'rpc_error'
  | 'not_found'
  | 'network';

export class GoalApiError extends Error {
  readonly code: GoalApiErrorCode;

  constructor(code: GoalApiErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'GoalApiError';
    this.code = code;
  }
}

function mapRpcCode(error: CommerceApiError): GoalApiErrorCode {
  if (error.status === 404) return 'not_found';
  if (error.code === 'network') return 'network';
  return 'rpc_error';
}

function assertSupportedVersion(raw: unknown): void {
  const version = (raw as { api_version?: unknown } | null)?.api_version;
  if (typeof version === 'number' && version > GOAL_CHALLENGE_API_VERSION) {
    throw new GoalApiError('unsupported_version');
  }
}

const PREVIEW_NAME: Record<string, string> = {
  'goal/list_tiers': 'list_tiers',
  'goal/progress': 'get_challenge_progress',
  'goal/select_tier': 'select_tier',
  'goal/orders': 'list_orders',
  'goal/order': 'get_order',
  'goal/products': 'list_curated_products',
  'goal/order_for_buyer': 'order_for_buyer',
  'goal/leaderboard': 'get_leaderboard',
  'goal/cycle_result': 'get_cycle_result',
  'goal/request_payout': 'request_payout',
};

async function call<T>(action: string, args: Record<string, unknown>, schema: z.ZodType<T>): Promise<T> {
  let raw: unknown;

  if (IS_PREVIEW) {
    raw = previewCall(PREVIEW_NAME[action] ?? action, args);
  } else {
    try {
      raw = await commerceApi.post(action, args);
    } catch (e) {
      if (e instanceof CommerceApiError) throw new GoalApiError(mapRpcCode(e), e.code);
      throw new GoalApiError('network');
    }
  }

  assertSupportedVersion(raw);

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    track('gc_response_invalid', { fn: action });
    throw new GoalApiError('schema_mismatch', `Unexpected response from ${action}`);
  }
  return parsed.data;
}

export function goalErrorCode(error: unknown): string {
  if (error instanceof GoalApiError) return error.code;
  return 'unknown';
}

export const goalApi = {
  listTiers: async (): Promise<TiersPayload> => {
    try {
      return await call('goal/list_tiers', {}, tiersPayloadSchema);
    } catch (e) {
      // Guests cannot call authenticated RPCs; fall back to the public tier list.
      if (!(e instanceof GoalApiError) || (e.code !== 'rpc_error' && e.code !== 'not_found')) throw e;
    }
    let raw: unknown;
    try {
      const response = await fetch(`${commerceOrigin}/api/public/goal-tiers`, {
        headers: { Accept: 'application/json' },
      });
      raw = await response.json().catch(() => null);
      if (!response.ok) throw new GoalApiError('rpc_error', 'tiers_unavailable');
    } catch (e) {
      if (e instanceof GoalApiError) throw e;
      throw new GoalApiError('network');
    }
    assertSupportedVersion(raw);
    const parsed = tiersPayloadSchema.safeParse(raw);
    if (!parsed.success) {
      track('gc_response_invalid', { fn: 'goal/public_tiers' });
      throw new GoalApiError('schema_mismatch', 'Unexpected response from public tiers');
    }
    return parsed.data;
  },

  getProgress: (): Promise<ChallengeProgress> => call('goal/progress', {}, progressSchema),

  selectTier: (tierId: string, idempotencyKey: string): Promise<SelectTierPayload> =>
    call(
      'goal/select_tier',
      { tier_id: tierId, idempotency_key: idempotencyKey },
      selectTierResultSchema
    ),

  listOrders: (state: OrderState, cursor: string | null): Promise<OrderPage> =>
    call('goal/orders', { state, cursor }, orderPageSchema),

  getOrder: (orderId: string): Promise<ChallengeOrder> =>
    call('goal/order', { order_id: orderId }, challengeOrderSchema),

  listCuratedProducts: (input: {
    cursor: string | null;
    q?: string | null;
    filter?: string | null;
  }): Promise<ProductPage> =>
    call(
      'goal/products',
      { cursor: input.cursor, q: input.q ?? null, filter: input.filter ?? null },
      productPageSchema
    ),

  orderForBuyer: (input: {
    productId: string;
    buyerName: string;
    buyerPhone: string;
    cityHub?: string | null;
    subcity?: string | null;
    landmark?: string | null;
    priceRequestId?: string | null;
    idempotencyKey: string;
  }): Promise<OrderForBuyerPayload> =>
    call(
      'goal/order_for_buyer',
      {
        product_id: input.productId,
        buyer_name: input.buyerName,
        buyer_phone: input.buyerPhone,
        city_hub: input.cityHub ?? null,
        subcity: input.subcity ?? null,
        landmark: input.landmark ?? null,
        price_request_id: input.priceRequestId ?? null,
        idempotency_key: input.idempotencyKey,
      },
      orderForBuyerResultSchema
    ),

  getLeaderboard: (cycleId: string | null): Promise<LeaderboardPayload> =>
    call('goal/leaderboard', { cycle_id: cycleId }, leaderboardSchema),

  getCycleResult: (cycleId: string): Promise<CycleResultPayload> =>
    call('goal/cycle_result', { cycle_id: cycleId }, cycleResultSchema),

  requestPayout: (amount: number, idempotencyKey: string): Promise<PayoutPayload> =>
    call('goal/request_payout', { amount, idempotency_key: idempotencyKey }, payoutResultSchema),
};
