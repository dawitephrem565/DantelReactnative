import { supabase } from '@/lib/supabaseClient';
import { TreatProduct } from '@/lib/treatData';

/**
 * Live campus offer — student-facing projection of
 *   campus-campaign-products p
 *   JOIN campus-campaign-offer-rules r ON r.id = p.current_rule_id AND r.status = 'live'
 *   LEFT JOIN campus-campaign-stores s ON s.id = p.store_id
 *
 * Only the student-safe columns are requested. Rows are never dropped because
 * of null joined data — missing values are rendered as fallbacks instead.
 */
export interface CampusOffer {
  id: string;
  productName: string | null;
  productImage: string | null;
  originalPrice: number | null;
  campaignPrice: number | null;
  availableStock: number | null;
  maxQuantity: number | null;
  campaignStartDate: string | null;
  campaignEndDate: string | null;
  storeId: string | null;
  storeName: string | null;
  currentRuleId: string | null;
  rule: {
    id: string;
    discountEtb: number | null;
    rewardType: string | null;
    rewardCostEtb: number | null;
    ordersPerReward: number | null;
    effectiveFrom: string | null;
    effectiveTo: string | null;
  } | null;
}

const PRODUCT_COLS =
  'id, store_id, current_rule_id, product_name, product_image, original_price, ' +
  'campaign_price, available_stock, max_quantity, campaign_start_date, campaign_end_date';

const RULE_COLS =
  'id, status, discount_etb, reward_type, reward_cost_etb, orders_per_reward, ' +
  'effective_from, effective_to';

const STORE_COLS = 'id, store_name';

function notEmpty(v: unknown): boolean {
  return v !== null && v !== undefined && v !== '';
}

/** Date-window check that treats null dates as open-ended (row still shows). */
function inWindow(start: string | null, end: string | null, now = Date.now()): boolean {
  if (notEmpty(start)) {
    const t = new Date(start as string).getTime();
    if (Number.isFinite(t) && t > now) return false;
  }
  if (notEmpty(end)) {
    const t = new Date(end as string).getTime();
    if (Number.isFinite(t) && t < now) return false;
  }
  return true;
}

/**
 * Fetch live campus offers for the student shop.
 * Base student filters (published / active / stock) always apply; campaign and
 * rule windows only exclude rows whose dates are set AND out of window —
 * null dates mean "always on" and the row is still shown.
 * Only status='live' rules are ever attached (never history).
 */
export async function fetchCampusOffers(): Promise<CampusOffer[]> {
  const [{ data: products, error: pErr }, { data: rules, error: rErr }, { data: stores, error: sErr }] =
    await Promise.all([
      supabase
        .from('campus-campaign-products')
        .select(PRODUCT_COLS)
        .eq('is_published', true)
        .eq('status', 'active')
        .gt('available_stock', 0),
      supabase.from('campus-campaign-offer-rules').select(RULE_COLS).eq('status', 'live'),
      supabase.from('campus-campaign-stores').select(STORE_COLS),
    ]);

  if (pErr || rErr || sErr) throw pErr || rErr || sErr;

  const ruleById = new Map((rules ?? []).map((r: any) => [r.id as string, r]));
  const storeById = new Map((stores ?? []).map((s: any) => [s.id as string, s]));

  const offers: CampusOffer[] = [];

  for (const p of (products ?? []) as any[]) {
    if (!inWindow(p.campaign_start_date, p.campaign_end_date)) continue;

    let rule: CampusOffer['rule'] = null;
    if (notEmpty(p.current_rule_id)) {
      const r = ruleById.get(p.current_rule_id as string);
      // Attach only a live, in-window rule — students never see history.
      if (r && inWindow(r.effective_from, r.effective_to)) {
        rule = {
          id: r.id,
          discountEtb: r.discount_etb === null || r.discount_etb === undefined ? null : Number(r.discount_etb),
          rewardType: notEmpty(r.reward_type) ? String(r.reward_type) : null,
          rewardCostEtb:
            r.reward_cost_etb === null || r.reward_cost_etb === undefined ? null : Number(r.reward_cost_etb),
          ordersPerReward:
            r.orders_per_reward === null || r.orders_per_reward === undefined
              ? null
              : Number(r.orders_per_reward),
          effectiveFrom: notEmpty(r.effective_from) ? r.effective_from : null,
          effectiveTo: notEmpty(r.effective_to) ? r.effective_to : null,
        };
      }
    }

    const store = notEmpty(p.store_id) ? storeById.get(p.store_id as string) : undefined;

    offers.push({
      id: p.id,
      productName: notEmpty(p.product_name) ? String(p.product_name) : null,
      productImage: notEmpty(p.product_image) ? String(p.product_image) : null,
      originalPrice:
        p.original_price === null || p.original_price === undefined ? null : Number(p.original_price),
      campaignPrice:
        p.campaign_price === null || p.campaign_price === undefined ? null : Number(p.campaign_price),
      availableStock:
        p.available_stock === null || p.available_stock === undefined ? null : Number(p.available_stock),
      maxQuantity: p.max_quantity === null || p.max_quantity === undefined ? null : Number(p.max_quantity),
      campaignStartDate: notEmpty(p.campaign_start_date) ? p.campaign_start_date : null,
      campaignEndDate: notEmpty(p.campaign_end_date) ? p.campaign_end_date : null,
      storeId: notEmpty(p.store_id) ? p.store_id : null,
      storeName: store && notEmpty(store.store_name) ? store.store_name : null,
      currentRuleId: notEmpty(p.current_rule_id) ? p.current_rule_id : null,
      rule,
    });
  }

  return offers;
}

const REWARD_LABELS: Record<string, string> = {
  free_coffee: 'free ☕ coffee',
  free_food: 'free 🍔 food',
  free_drink: 'free 🥤 drink',
  free_meal: 'free 🍱 meal',
  coffee: 'free ☕ coffee',
  food: 'free 🍔 food',
  drink: 'free 🥤 drink',
  meal: 'free 🍱 meal',
  discount: 'a campus discount',
  cashback: 'cashback',
};

function rewardLabel(rewardType: string): string {
  const key = rewardType.toLowerCase().trim();
  return (
    REWARD_LABELS[key] ??
    key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
  );
}

/** Treat goal type — which reward the student is unlocking. */
export type TreatGoalType = 'food' | 'coffee';

/** Goal reward prices — the ETB value needed to unlock each reward type. */
export const GOAL_REWARD_ETB: Record<TreatGoalType, number> = {
  food: 110,
  coffee: 30,
};

/** Progress units for the goal card ("3 of 5 meals completed"):
 *  count × etb must equal the goal reward price above. */
export const GOAL_UNITS: Record<TreatGoalType, { count: number; etb: number; noun: string }> = {
  food: { count: 5, etb: 22, noun: 'meals' },
  coffee: { count: 3, etb: 10, noun: 'coffees' },
};

const GOAL_LABEL: Record<TreatGoalType, string> = {
  food: 'free 🍔 food',
  coffee: 'free ☕ coffee',
};

/**
 * Orders needed on THIS product to unlock the goal reward:
 *   ceil(goal price / per-order earn). Per-order earn = rule.discountEtb.
 *   null when the product earns nothing (no live rule discount).
 */
export function offerOrdersForGoal(
  o: CampusOffer,
  goalType: TreatGoalType,
): number | null {
  const earn = o.rule?.discountEtb ?? 0;
  if (earn <= 0) return null;
  const goal = GOAL_REWARD_ETB[goalType] ?? GOAL_REWARD_ETB.food;
  return Math.max(1, Math.ceil(goal / earn));
}

/** Plain-language rule line — the key line on the card:
 *  "Order 4, get a free 🍔 food" (computed from goal price ÷ per-order earn).
 *  Falls back to the rule's own count when no per-order earn is available. */
export function offerInstruction(o: CampusOffer, goalType: TreatGoalType = 'food'): string {
  const save = saveAmountEtb(o);
  const hasReward = o.rule && notEmpty(o.rule.rewardType);
  if (hasReward) {
    const label = GOAL_LABEL[goalType] ?? rewardLabel(o.rule!.rewardType as string);
    const n = offerOrdersForGoal(o, goalType);
    if (n !== null) return `Order ${n}, get a ${label}`;
    // No per-order earn — fall back to the rule's own count
    const rn = o.rule!.ordersPerReward;
    if (notEmpty(rn) && (rn as number) > 1) return `Order ${rn}, get a ${label}`;
    return `Get a ${label} with your order`;
  }
  if (save !== null && save > 0) return `Save ${save} ETB on this campus deal`;
  return 'Dantel campus special offer';
}

/** Reward emoji for thumbnails in checkout sheets. */
export function offerEmoji(o: CampusOffer): string {
  const key = (o.rule?.rewardType ?? '').toLowerCase();
  if (key.includes('coffee')) return '☕';
  if (key.includes('food') || key.includes('meal')) return '🍔';
  if (key.includes('drink')) return '🥤';
  return '🎁';
}

/** Absolute image URL. Relative /uploads paths are hosted on dantel.org;
 *  callers must still handle load errors with an emoji fallback. */
export function offerImageUrl(path: string | null): string | null {
  if (!path) return null;
  if (/^https?:\/\//i.test(path)) return path;
  return `https://dantel.org${path.startsWith('/') ? '' : '/'}${path}`;
}

/** null when either price is missing. */
export function saveAmountEtb(o: CampusOffer): number | null {
  if (o.originalPrice === null || o.campaignPrice === null) return null;
  return Math.max(0, Math.round(o.originalPrice - o.campaignPrice));
}

/** "Ends 14 Nov" — null when no campaign end date. */
export function offerEndsLabel(o: CampusOffer): string | null {
  if (!notEmpty(o.campaignEndDate)) return null;
  const d = new Date(o.campaignEndDate as string);
  if (Number.isNaN(d.getTime())) return null;
  return `Ends ${d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}`;
}

/** "Offer refreshes in 6h" — null when the rule has no effective_to. */
export function offerRefreshLabel(o: CampusOffer): string | null {
  if (!notEmpty(o.rule?.effectiveTo)) return null;
  const ms = new Date(o.rule!.effectiveTo as string).getTime() - Date.now();
  if (!Number.isFinite(ms)) return null;
  if (ms <= 0) return 'Offer refreshing soon';
  const h = Math.floor(ms / 3_600_000);
  if (h >= 1) return `Offer refreshes in ${h}h`;
  const m = Math.max(1, Math.floor(ms / 60_000));
  return `Offer refreshes in ${m}m`;
}

/** Map a campaign offer onto the treat checkout shape (keeps the existing
 *  friend sheet / checkout / 150-birr goal flow working). */
export function offerToTreatProduct(o: CampusOffer): TreatProduct {
  const store = o.storeName ?? 'Dantel';
  return {
    id: o.id,
    name: o.productName ?? 'Campus special',
    description: `${store} · campus pickup`,
    price: o.campaignPrice ?? o.originalPrice ?? 0,
    oldPrice: o.originalPrice ?? undefined,
    earn: o.rule?.discountEtb ?? 0,
    emoji: offerEmoji(o),
    imageBg: '#EEF2F7',
  };
}
