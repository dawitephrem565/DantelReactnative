import { z } from 'zod';
import { ORDER_STATES } from '../types';

const nullableText = z
  .string()
  .nullish()
  .transform((value) => value ?? null);

const money = z.coerce.number().finite().nonnegative();
const count = z.coerce.number().int().nonnegative();
const periodSchema = z
  .enum(['week', 'month'])
  .nullish()
  .transform((value) => value ?? null);

export const cycleSchema = z.object({
  id: z.string().min(1),
  ends_at: z.string().min(1),
  server_now: z.string().min(1),
});

export const tierSummarySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  target: count,
  reward: money,
  safety_net: money,
  projected_total: money
    .nullish()
    .transform((value) => value ?? null),
  safety_net_at: count
    .nullish()
    .transform((value) => value ?? null),
  period: periodSchema,
});

export const goalTierSchema = tierSummarySchema.extend({
  locked: z.boolean().nullish().transform((value) => value ?? false),
  unlock_rule: nullableText,
  badge: nullableText,
});

export const tiersPayloadSchema = z.object({
  tiers: z.array(goalTierSchema),
  monthly_pool: z
    .object({
      name: z.string().min(1),
      target: count,
      reward: money,
      period: periodSchema,
    })
    .nullish()
    .transform((value) => value ?? null),
  cycle_label: nullableText,
  preselected_tier_id: nullableText,
  first_tier_id: nullableText,
});

export const apiVersionSchema = count.nullish().transform((value) => value ?? null);

export const progressSchema = z.object({
  cycle: cycleSchema,
  tier: tierSummarySchema
    .nullish()
    .transform((value) => value ?? null),
  counted: count,
  waiting: count,
  not_counted: count,
  status: z.enum(['none', 'active', 'reached', 'safety_net', 'not_reached', 'settled']),
  api_version: apiVersionSchema,
});

export const challengeProductSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  price: money,
  image_url: nullableText,
  blurhash: nullableText,
  tags: z
    .array(z.string())
    .nullish()
    .transform((value) => value ?? []),
  category: nullableText,
  commission: money
    .nullish()
    .transform((value) => value ?? null),
});

export const productPageSchema = z.object({
  products: z.array(challengeProductSchema),
  filters: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1),
        count: count,
      })
    )
    .nullish()
    .transform((value) => value ?? []),
  total_count: count
    .nullish()
    .transform((value) => value ?? null),
  next_cursor: nullableText,
});

export const orderProductSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  price: money,
  image_url: nullableText,
  blurhash: nullableText,
});

export const timelineEntrySchema = z.object({
  state: z.string().min(1),
  at: nullableText,
  reason: nullableText,
});

export const challengeOrderSchema = z.object({
  id: z.string().min(1),
  product: orderProductSchema,
  buyer_phone_masked: nullableText,
  state: z.enum(ORDER_STATES),
  reason: nullableText,
  created_at: z.string().min(1),
  timeline: z
    .array(timelineEntrySchema)
    .nullish()
    .transform((value) => value ?? []),
});

export const orderPageSchema = z.object({
  orders: z.array(challengeOrderSchema),
  next_cursor: nullableText,
});

export const leaderboardSchema = z.object({
  cycle_id: z.string().min(1),
  entries: z.array(
    z.object({
      rank: count,
      first_name: z.string().min(1),
      reward_paid: money,
    })
  ),
});

export const cycleResultSchema = z.object({
  cycle_id: z.string().min(1),
  status: z.enum(['reached', 'safety_net', 'not_reached']),
  target: count,
  counted: count,
  reward_paid: money,
  settled_at: nullableText,
});

export const selectTierResultSchema = z.object({
  status: z.literal('active'),
  cycle: cycleSchema,
  tier: tierSummarySchema,
});

export const priceRequestListSchema = z.object({
  requests: z.array(z.unknown()),
  total: count,
  counts: z.object({
    open: count,
    answered: count,
    ordered: count,
    all: count,
  }),
  has_more: z.boolean(),
});

export const orderForBuyerResultSchema = z.object({
  order_id: z.string().min(1),
});

export const payoutResultSchema = z.object({
  payout_id: z.string().min(1),
  status: z.string().min(1),
});
