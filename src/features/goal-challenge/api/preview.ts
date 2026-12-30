/**
 * DEV-ONLY layout fixtures. Enabled exclusively through GOAL_CHALLENGE_MODE
 * 'preview' (a dev build with no EXPO_PUBLIC_GOAL_CHALLENGE=on). Production
 * builds never reach this module: the client calls Supabase RPCs instead.
 */
import { IS_PREVIEW } from '../config';
import type {
  ChallengeOrder,
  ChallengeProduct,
  ChallengeProgress,
  CycleResultPayload,
  GoalTier,
  LeaderboardPayload,
  OrderPage,
  ProductPage,
  TierSummary,
  TiersPayload,
} from '../types';

const HOUR = 3600000;
const DAY = 24 * HOUR;

function iso(offsetMs: number): string {
  return new Date(Date.now() + offsetMs).toISOString();
}

function baseCycle() {
  const now = Date.now();
  return {
    id: 'preview-cycle',
    ends_at: new Date(now + 3 * DAY + 4 * HOUR).toISOString(),
    server_now: new Date(now).toISOString(),
  };
}

const TIERS: GoalTier[] = [
  {
    id: 'tier-starter',
    name: 'Starter',
    target: 5,
    reward: 500,
    safety_net: 100,
    projected_total: 1400,
    safety_net_at: 3,
    period: 'week',
    locked: false,
    unlock_rule: null,
    badge: 'Kickstarter',
  },
  {
    id: 'tier-steady',
    name: 'Steady',
    target: 10,
    reward: 1200,
    safety_net: 250,
    projected_total: 2400,
    safety_net_at: 6,
    period: 'week',
    locked: false,
    unlock_rule: null,
    badge: 'Popular',
  },
  {
    id: 'tier-climber',
    name: 'Climber',
    target: 18,
    reward: 2600,
    safety_net: 500,
    projected_total: 5200,
    safety_net_at: 12,
    period: 'week',
    locked: true,
    unlock_rule: 'Unlocks after a cycle with 10 counted orders',
    badge: null,
  },
];

const PRODUCTS: ChallengeProduct[] = [
  {
    id: 'p1',
    name: 'Wireless Earbuds Pro',
    price: 2450,
    image_url: null,
    blurhash: null,
    tags: ['Fast mover'],
    category: 'Audio',
    commission: 450,
  },
  {
    id: 'p2',
    name: 'Smart Fitness Band',
    price: 1890,
    image_url: null,
    blurhash: null,
    tags: ['High demand'],
    category: 'Electronics',
    commission: 320,
  },
  {
    id: 'p3',
    name: 'Portable Blender 500ml',
    price: 1290,
    image_url: null,
    blurhash: null,
    tags: [],
    category: 'Home',
    commission: 210,
  },
  {
    id: 'p4',
    name: 'USB-C Fast Charger 30W',
    price: 780,
    image_url: null,
    blurhash: null,
    tags: ['Fast mover'],
    category: 'Electronics',
    commission: 160,
  },
];

const FILTERS = [
  { id: 'fast', label: 'Fast movers', count: 2 },
  { id: 'high_commission', label: 'High commission', count: 2 },
  { id: 'electronics', label: 'Electronics', count: 2 },
];

function matchesFilter(product: ChallengeProduct, filterId: string): boolean {
  if (filterId === 'fast') return product.tags.some((tag) => /fast/i.test(tag));
  if (filterId === 'high_commission') return (product.commission ?? 0) >= 300;
  return (product.category ?? '').toLowerCase().includes(filterId);
}

const ORDERS: ChallengeOrder[] = [
  {
    id: 'o1',
    product: { id: 'p1', name: 'Wireless Earbuds Pro', price: 2450, image_url: null, blurhash: null },
    buyer_phone_masked: '+251 9•• ••• •67',
    state: 'counted',
    reason: null,
    created_at: iso(-2 * DAY),
    timeline: [
      { state: 'Placed', at: iso(-2 * DAY), reason: null },
      { state: 'Delivered', at: iso(-1 * DAY), reason: null },
    ],
  },
  {
    id: 'o2',
    product: { id: 'p2', name: 'Smart Fitness Band', price: 1890, image_url: null, blurhash: null },
    buyer_phone_masked: '+251 9•• ••• •12',
    state: 'waiting',
    reason: 'Out for delivery',
    created_at: iso(-1 * DAY),
    timeline: [
      { state: 'Placed', at: iso(-1 * DAY), reason: null },
      { state: 'Out for delivery', at: iso(-6 * HOUR), reason: null },
    ],
  },
  {
    id: 'o3',
    product: { id: 'p3', name: 'Portable Blender 500ml', price: 1290, image_url: null, blurhash: null },
    buyer_phone_masked: '+251 9•• ••• •88',
    state: 'not_counted',
    reason: 'Returned inside the return window',
    created_at: iso(-4 * DAY),
    timeline: [
      { state: 'Placed', at: iso(-4 * DAY), reason: null },
      { state: 'Delivered', at: iso(-3 * DAY), reason: null },
      { state: 'Returned', at: iso(-2 * DAY), reason: 'Returned inside the return window' },
    ],
  },
  {
    id: 'o4',
    product: { id: 'p4', name: 'USB-C Fast Charger 30W', price: 780, image_url: null, blurhash: null },
    buyer_phone_masked: '+251 9•• ••• •34',
    state: 'counted',
    reason: null,
    created_at: iso(-5 * DAY),
    timeline: [{ state: 'Delivered', at: iso(-4 * DAY), reason: null }],
  },
];

/**
 * Session-only goal state so the dev preview can demonstrate the first-time
 * flow: no active goal until select_tier is called. Reloading the app resets
 * back to the tier-selection state.
 */
let activeTierId: string | null = null;

function progress(): ChallengeProgress {
  if (!activeTierId) {
    return {
      cycle: baseCycle(),
      tier: null,
      counted: 0,
      waiting: 0,
      not_counted: 0,
      status: 'none',
      api_version: 1,
    };
  }
  const tier = TIERS.find((item) => item.id === activeTierId) ?? TIERS[1];
  return {
    cycle: baseCycle(),
    tier: summary(tier),
    counted: 6,
    waiting: 2,
    not_counted: 1,
    status: 'active',
    api_version: 1,
  };
}

function summary(tier: GoalTier): TierSummary {
  return {
    id: tier.id,
    name: tier.name,
    target: tier.target,
    reward: tier.reward,
    safety_net: tier.safety_net,
    projected_total: tier.projected_total,
    safety_net_at: tier.safety_net_at,
    period: tier.period,
  };
}

export function previewCall(name: string, args: Record<string, unknown>): unknown {
  if (!IS_PREVIEW) throw new Error('Preview source is disabled');

  switch (name) {
    case 'list_tiers': {
      const payload: TiersPayload = {
        tiers: TIERS,
        monthly_pool: { name: 'Monthly pool', target: 40, reward: 5000, period: 'month' },
        cycle_label: 'Week 42',
        preselected_tier_id: 'tier-starter',
        first_tier_id: 'tier-starter',
      };
      return payload;
    }
    case 'get_challenge_progress':
      return progress();
    case 'select_tier': {
      const tier = TIERS.find((item) => item.id === args.tier_id) ?? TIERS[0];
      activeTierId = tier.id;
      return {
        status: 'active',
        cycle: baseCycle(),
        tier: summary(tier),
      };
    }
    case 'list_orders': {
      const state = args.state as string | undefined;
      const filtered = state ? ORDERS.filter((order) => order.state === state) : ORDERS;
      const page: OrderPage = { orders: filtered, next_cursor: null };
      return page;
    }
    case 'get_order': {
      const order = ORDERS.find((item) => item.id === args.order_id);
      if (!order) throw new Error('not_found');
      return order;
    }
    case 'list_curated_products': {
      const q = typeof args.q === 'string' ? args.q.trim().toLowerCase() : '';
      const filter = typeof args.filter === 'string' ? args.filter : '';
      let products = PRODUCTS.filter(
        (product) =>
          !q ||
          product.name.toLowerCase().includes(q) ||
          (product.category ?? '').toLowerCase().includes(q)
      );
      if (filter) products = products.filter((product) => matchesFilter(product, filter));
      const page: ProductPage = {
        products,
        filters: FILTERS,
        total_count: PRODUCTS.length,
        next_cursor: null,
      };
      return page;
    }
    case 'order_for_buyer':
      return { order_id: 'preview-new-order' };
    case 'get_leaderboard': {
      const payload: LeaderboardPayload = {
        cycle_id: (args.cycle_id as string | null) ?? 'preview-cycle',
        entries: [
          { rank: 1, first_name: 'Selam', reward_paid: 2600 },
          { rank: 2, first_name: 'Dawit', reward_paid: 1200 },
          { rank: 3, first_name: 'Hana', reward_paid: 1200 },
          { rank: 4, first_name: 'Abel', reward_paid: 500 },
        ],
      };
      return payload;
    }
    case 'get_cycle_result': {
      const payload: CycleResultPayload = {
        cycle_id: (args.cycle_id as string | null) ?? 'preview-cycle',
        status: 'reached',
        target: 10,
        counted: 11,
        reward_paid: 1200,
        settled_at: iso(-1 * DAY),
      };
      return payload;
    }
    case 'request_payout':
      return { payout_id: 'preview-payout', status: 'requested' };
    default:
      throw new Error(`Preview has no fixture for ${name}`);
  }
}
