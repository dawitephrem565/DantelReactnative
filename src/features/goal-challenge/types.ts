export const ORDER_STATES = ['counted', 'waiting', 'not_counted'] as const;
export type OrderState = (typeof ORDER_STATES)[number];

export type ChallengeStatus =
  | 'none'
  | 'active'
  | 'reached'
  | 'safety_net'
  | 'not_reached'
  | 'settled';

export interface CycleInfo {
  id: string;
  ends_at: string;
  server_now: string;
}

export type CyclePeriod = 'week' | 'month';

export interface TierSummary {
  id: string;
  name: string;
  target: number;
  reward: number;
  safety_net: number;
  /** Server-calculated total for the tier; the client never estimates it. */
  projected_total: number | null;
  /** Order count that releases the safety net, when the server publishes one. */
  safety_net_at: number | null;
  period: CyclePeriod | null;
}

export interface GoalTier extends TierSummary {
  locked: boolean;
  unlock_rule: string | null;
  badge: string | null;
}

export interface TiersPayload {
  tiers: GoalTier[];
  monthly_pool: {
    name: string;
    target: number;
    reward: number;
    period: CyclePeriod | null;
  } | null;
  /** Display label for the active cycle, e.g. "Week 42". */
  cycle_label: string | null;
  preselected_tier_id: string | null;
  first_tier_id: string | null;
}

export interface ChallengeProgress {
  cycle: CycleInfo;
  tier: TierSummary | null;
  counted: number;
  waiting: number;
  not_counted: number;
  status: ChallengeStatus;
  api_version: number | null;
}

export interface ChallengeProduct {
  id: string;
  name: string;
  price: number;
  image_url: string | null;
  blurhash: string | null;
  tags: string[];
  category: string | null;
  /** Server-reported reseller commission for one unit. */
  commission: number | null;
}

export interface ProductFilter {
  id: string;
  label: string;
  count: number;
}

export interface ProductPage {
  products: ChallengeProduct[];
  filters: ProductFilter[];
  total_count: number | null;
  next_cursor: string | null;
}

export interface OrderProduct {
  id: string;
  name: string;
  price: number;
  image_url: string | null;
  blurhash: string | null;
}

export interface TimelineEntry {
  state: string;
  at: string | null;
  reason: string | null;
}

export interface ChallengeOrder {
  id: string;
  product: OrderProduct;
  buyer_phone_masked: string | null;
  state: OrderState;
  reason: string | null;
  created_at: string;
  timeline: TimelineEntry[];
}

export interface OrderPage {
  orders: ChallengeOrder[];
  next_cursor: string | null;
}

export interface LeaderboardEntry {
  rank: number;
  first_name: string;
  reward_paid: number;
}

export interface LeaderboardPayload {
  cycle_id: string;
  entries: LeaderboardEntry[];
}

export interface CycleResultPayload {
  cycle_id: string;
  status: Extract<ChallengeStatus, 'reached' | 'safety_net' | 'not_reached'>;
  target: number;
  counted: number;
  reward_paid: number;
  settled_at: string | null;
}

export interface SelectTierPayload {
  status: 'active';
  cycle: CycleInfo;
  tier: TierSummary;
}

export interface OrderForBuyerPayload {
  order_id: string;
}

export interface PayoutPayload {
  payout_id: string;
  status: string;
}
