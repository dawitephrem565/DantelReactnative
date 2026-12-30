import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  formatAddisDate,
  formatAddisDateTime,
  formatETB,
  formatSignedETB,
  minutesSince,
  parseIso,
} from '../utils/format';
import { fill } from '../utils/text';

describe('formatETB', () => {
  it('renders a dash for missing or non-finite values', () => {
    assert.equal(formatETB(null), '—');
    assert.equal(formatETB(undefined), '—');
    assert.equal(formatETB(Number.NaN), '—');
    assert.equal(formatETB(Number.POSITIVE_INFINITY), '—');
  });

  it('never renders decimals and uses thousands separators', () => {
    assert.equal(formatETB(0), '0 ETB');
    assert.equal(formatETB(1234.6), '1,235 ETB');
    assert.doesNotMatch(formatETB(1234.6), /\./);
  });

  it('keeps the currency explicit with a suffix', () => {
    assert.equal(formatETB(500), '500 ETB');
    assert.match(formatETB(500), / ETB$/);
  });
});

describe('formatSignedETB', () => {
  it('prefixes a plus sign for rewards and commissions', () => {
    assert.equal(formatSignedETB(450), '+450 ETB');
    assert.equal(formatSignedETB(2400), '+2,400 ETB');
  });

  it('falls back to a dash for missing values instead of "+—"', () => {
    assert.equal(formatSignedETB(null), '—');
  });
});

describe('parseIso', () => {
  it('returns epoch milliseconds for a valid timestamp', () => {
    assert.equal(parseIso('2026-01-01T00:00:00.000Z'), Date.UTC(2026, 0, 1));
  });

  it('returns null for empty or invalid input', () => {
    assert.equal(parseIso(null), null);
    assert.equal(parseIso(undefined), null);
    assert.equal(parseIso(''), null);
    assert.equal(parseIso('not-a-date'), null);
  });
});

describe('formatAddisDate', () => {
  it('renders an Addis Ababa date for a valid timestamp', () => {
    const text = formatAddisDate('2026-03-31T21:30:00.000Z');
    assert.match(text, /2026/);
    assert.notEqual(text, '—');
  });

  it('rolls over to the next day when UTC has not yet crossed midnight', () => {
    // 2026-03-31T21:30Z is 2026-04-01 00:30 in Addis Ababa.
    const text = formatAddisDate('2026-03-31T21:30:00.000Z');
    assert.match(text, /Apr/);
  });

  it('falls back to a dash for invalid input', () => {
    assert.equal(formatAddisDate(null), '—');
    assert.equal(formatAddisDate('garbage'), '—');
  });
});

describe('formatAddisDateTime', () => {
  it('includes a zero-padded 24h time', () => {
    const text = formatAddisDateTime('2026-03-31T21:30:00.000Z');
    assert.match(text, /00:30/);
  });

  it('falls back to a dash for invalid input', () => {
    assert.equal(formatAddisDateTime(undefined), '—');
  });
});

describe('minutesSince', () => {
  const now = Date.UTC(2026, 0, 1, 12, 0, 0);

  it('counts whole minutes elapsed', () => {
    assert.equal(minutesSince('2026-01-01T11:55:00.000Z', now), 5);
  });

  it('never reports negative minutes for future timestamps', () => {
    assert.equal(minutesSince('2026-01-01T12:05:00.000Z', now), 0);
  });

  it('returns null for missing or invalid timestamps', () => {
    assert.equal(minutesSince(null, now), null);
    assert.equal(minutesSince('nope', now), null);
  });
});

describe('fill', () => {
  it('replaces every occurrence of each placeholder', () => {
    const out = fill('{name} needs {count} of {count}', { name: 'Goal', count: 3 });
    assert.equal(out, 'Goal needs 3 of 3');
  });

  it('leaves unknown placeholders untouched', () => {
    assert.equal(fill('{a} {b}', { a: 'x' }), 'x {b}');
  });
});
