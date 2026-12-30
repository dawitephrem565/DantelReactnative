import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  challengeOrderSchema,
  cycleResultSchema,
  goalTierSchema,
  leaderboardSchema,
  orderPageSchema,
  priceRequestListSchema,
  productPageSchema,
  progressSchema,
  tiersPayloadSchema,
} from '../api/schemas';

const cycle = {
  id: 'cycle_1',
  ends_at: '2026-12-01T00:00:00.000Z',
  server_now: '2026-11-12T10:00:00.000Z',
};

const tier = {
  id: 'tier_1',
  name: 'Starter',
  target: 10,
  reward: 500,
  safety_net: 100,
};

function expectOk<T>(result: { success: true; data: T } | { success: false; error: unknown }): T {
  assert.equal(result.success, true);
  if (!result.success) throw new Error('expected schema success');
  return result.data;
}

describe('progressSchema', () => {
  it('accepts a valid active progress payload', () => {
    const data = expectOk(
      progressSchema.safeParse({
        cycle,
        tier,
        counted: 6,
        waiting: 2,
        not_counted: 1,
        status: 'active',
        api_version: 1,
      })
    );
    assert.equal(data.tier?.id, 'tier_1');
    assert.equal(data.counted, 6);
  });

  it('normalizes a missing tier to null for unselected cycles', () => {
    const data = expectOk(
      progressSchema.safeParse({
        cycle,
        tier: null,
        counted: 0,
        waiting: 0,
        not_counted: 0,
        status: 'none',
      })
    );
    assert.equal(data.tier, null);
    assert.equal(data.api_version, null);
  });

  it('defaults api_version to null when absent', () => {
    const data = expectOk(
      progressSchema.safeParse({
        cycle,
        tier: null,
        counted: 0,
        waiting: 0,
        not_counted: 0,
        status: 'active',
      })
    );
    assert.equal(data.api_version, null);
  });

  it('coerces numeric strings coming from Postgres aggregates', () => {
    const data = expectOk(
      progressSchema.safeParse({
        cycle,
        tier,
        counted: '6',
        waiting: '0',
        not_counted: '3',
        status: 'active',
      })
    );
    assert.equal(data.counted, 6);
    assert.equal(data.not_counted, 3);
  });

  it('rejects an unknown status', () => {
    assert.equal(
      progressSchema.safeParse({
        cycle,
        tier,
        counted: 0,
        waiting: 0,
        not_counted: 0,
        status: 'maybe_won',
      }).success,
      false
    );
  });

  it('rejects negative or fractional counters', () => {
    for (const counted of [-1, 1.5]) {
      assert.equal(
        progressSchema.safeParse({
          cycle,
          tier,
          counted,
          waiting: 0,
          not_counted: 0,
          status: 'active',
        }).success,
        false
      );
    }
  });

  it('rejects a missing cycle', () => {
    assert.equal(
      progressSchema.safeParse({
        tier,
        counted: 0,
        waiting: 0,
        not_counted: 0,
        status: 'active',
      }).success,
      false
    );
  });
});

describe('goalTierSchema', () => {
  it('defaults locked to false and optional text to null', () => {
    const data = expectOk(goalTierSchema.safeParse(tier));
    assert.equal(data.locked, false);
    assert.equal(data.unlock_rule, null);
    assert.equal(data.badge, null);
  });

  it('coerces money fields from strings', () => {
    const data = expectOk(goalTierSchema.safeParse({ ...tier, reward: '750.5', safety_net: '150' }));
    assert.equal(data.reward, 750.5);
    assert.equal(data.safety_net, 150);
  });

  it('rejects negative rewards', () => {
    assert.equal(goalTierSchema.safeParse({ ...tier, reward: -1 }).success, false);
  });

  it('rejects a missing tier name', () => {
    assert.equal(goalTierSchema.safeParse({ ...tier, name: '' }).success, false);
  });
});

describe('tiersPayloadSchema', () => {
  it('accepts a payload with an optional monthly pool', () => {
    const data = expectOk(
      tiersPayloadSchema.safeParse({
        tiers: [tier],
        monthly_pool: { name: 'Pool', target: 50, reward: 2000 },
        preselected_tier_id: 'tier_1',
        first_tier_id: 'tier_1',
      })
    );
    assert.equal(data.monthly_pool?.reward, 2000);
    assert.equal(data.preselected_tier_id, 'tier_1');
  });

  it('defaults a missing monthly pool to null', () => {
    const data = expectOk(
      tiersPayloadSchema.safeParse({
        tiers: [],
        preselected_tier_id: null,
        first_tier_id: null,
      })
    );
    assert.equal(data.monthly_pool, null);
  });
});

describe('challengeOrderSchema', () => {
  const order = {
    id: 'order_1',
    product: { id: 'p1', name: 'Item', price: 199 },
    buyer_phone_masked: null,
    state: 'counted',
    reason: null,
    created_at: cycle.server_now,
  };

  it('defaults a missing timeline to an empty array', () => {
    const data = expectOk(challengeOrderSchema.safeParse(order));
    assert.deepEqual(data.timeline, []);
  });

  it('accepts an explicit timeline', () => {
    const data = expectOk(
      challengeOrderSchema.safeParse({
        ...order,
        timeline: [{ state: 'waiting', at: cycle.server_now, reason: null }],
      })
    );
    assert.equal(data.timeline.length, 1);
  });

  it('rejects unknown order states', () => {
    assert.equal(challengeOrderSchema.safeParse({ ...order, state: 'delivered' }).success, false);
  });

  it('rejects a missing product price', () => {
    assert.equal(
      challengeOrderSchema.safeParse({ ...order, product: { id: 'p1', name: 'Item' } }).success,
      false
    );
  });
});

describe('orderPageSchema', () => {
  it('defaults next_cursor to null on the last page', () => {
    const data = expectOk(orderPageSchema.safeParse({ orders: [] }));
    assert.equal(data.next_cursor, null);
  });
});

describe('productPageSchema', () => {
  it('defaults missing tags to an empty array and keeps optional media null', () => {
    const data = expectOk(
      productPageSchema.safeParse({
        products: [{ id: 'p1', name: 'Item', price: '99' }],
      })
    );
    assert.deepEqual(data.products[0].tags, []);
    assert.equal(data.products[0].image_url, null);
    assert.equal(data.products[0].price, 99);
  });
});

describe('priceRequestListSchema', () => {
  it('reads the waiting-request count from the owner inbox payload', () => {
    const data = expectOk(
      priceRequestListSchema.safeParse({
        requests: [],
        total: 4,
        counts: { open: '2', answered: 1, ordered: 1, all: 4 },
        has_more: false,
      })
    );
    assert.equal(data.counts.open, 2);
    assert.equal(data.counts.all, 4);
  });

  it('rejects negative request counts', () => {
    assert.equal(
      priceRequestListSchema.safeParse({
        requests: [],
        total: 0,
        counts: { open: -1, answered: 0, ordered: 0, all: 0 },
        has_more: false,
      }).success,
      false
    );
  });
});

describe('leaderboardSchema', () => {
  it('accepts paid entries only from a real payload', () => {
    const data = expectOk(
      leaderboardSchema.safeParse({
        cycle_id: 'cycle_1',
        entries: [{ rank: 1, first_name: 'Abebe', reward_paid: 5000 }],
      })
    );
    assert.equal(data.entries[0].reward_paid, 5000);
  });

  it('rejects a fractional rank', () => {
    assert.equal(
      leaderboardSchema.safeParse({
        cycle_id: 'cycle_1',
        entries: [{ rank: 1.5, first_name: 'Abebe', reward_paid: 0 }],
      }).success,
      false
    );
  });
});

describe('cycleResultSchema', () => {
  it('accepts the three settled outcomes', () => {
    for (const status of ['reached', 'safety_net', 'not_reached'] as const) {
      const data = expectOk(
        cycleResultSchema.safeParse({
          cycle_id: 'cycle_1',
          status,
          target: 10,
          counted: 8,
          reward_paid: 0,
          settled_at: null,
        })
      );
      assert.equal(data.status, status);
      assert.equal(data.settled_at, null);
    }
  });

  it('rejects an active status on a settled result', () => {
    assert.equal(
      cycleResultSchema.safeParse({
        cycle_id: 'cycle_1',
        status: 'active',
        target: 10,
        counted: 8,
        reward_paid: 0,
      }).success,
      false
    );
  });
});
