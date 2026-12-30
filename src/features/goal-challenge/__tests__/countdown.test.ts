import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { computeCountdown, pad2, serverOffsetMs } from '../utils/countdown';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('computeCountdown', () => {
  it('splits the remaining time into days, hours, minutes and seconds', () => {
    const now = 0;
    const parts = computeCountdown(1 * DAY + 2 * HOUR + 3 * MINUTE + 4 * SECOND, now);
    assert.deepEqual(parts, {
      days: 1,
      hours: 2,
      minutes: 3,
      seconds: 4,
      totalMs: DAY + 2 * HOUR + 3 * MINUTE + 4 * SECOND,
      finished: false,
    });
  });

  it('clamps a past deadline to zero and marks it finished', () => {
    const parts = computeCountdown(1000, 5000);
    assert.equal(parts.totalMs, 0);
    assert.equal(parts.days, 0);
    assert.equal(parts.finished, true);
  });

  it('marks the exact deadline as finished', () => {
    assert.equal(computeCountdown(7000, 7000).finished, true);
  });

  it('treats a non-finite deadline as finished rather than rendering NaN', () => {
    const parts = computeCountdown(Number.NaN, 7000);
    assert.equal(parts.totalMs, 0);
    assert.equal(parts.finished, true);
    assert.ok(Object.values(parts).every((value) => typeof value === 'boolean' || Number.isFinite(value)));
  });

  it('handles durations longer than a week', () => {
    const parts = computeCountdown(10 * DAY, 0);
    assert.equal(parts.days, 10);
    assert.equal(parts.hours, 0);
  });
});

describe('serverOffsetMs', () => {
  it('returns the difference between server and local clocks', () => {
    const localNow = Date.UTC(2026, 0, 1, 12, 0, 0);
    const serverNow = new Date(localNow + 4000).toISOString();
    assert.equal(serverOffsetMs(serverNow, localNow), 4000);
  });

  it('returns zero when the server timestamp is missing or invalid', () => {
    assert.equal(serverOffsetMs(null, 1000), 0);
    assert.equal(serverOffsetMs(undefined, 1000), 0);
    assert.equal(serverOffsetMs('nope', 1000), 0);
  });
});

describe('pad2', () => {
  it('pads single digits and leaves larger values intact', () => {
    assert.equal(pad2(0), '00');
    assert.equal(pad2(9), '09');
    assert.equal(pad2(10), '10');
    assert.equal(pad2(59), '59');
  });
});
