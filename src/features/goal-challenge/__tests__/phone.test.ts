import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { maskPhone, normalizeBuyerPhone } from '../utils/phone';

describe('normalizeBuyerPhone', () => {
  it('normalizes 09 numbers to E.164', () => {
    assert.equal(normalizeBuyerPhone('0912345678'), '+251912345678');
  });

  it('normalizes 07 numbers to E.164', () => {
    assert.equal(normalizeBuyerPhone('0712345678'), '+251712345678');
  });

  it('accepts the +251 prefix unchanged', () => {
    assert.equal(normalizeBuyerPhone('+251912345678'), '+251912345678');
  });

  it('accepts the bare 251 prefix', () => {
    assert.equal(normalizeBuyerPhone('251912345678'), '+251912345678');
  });

  it('ignores spaces, dashes and parentheses', () => {
    assert.equal(normalizeBuyerPhone('+251 91 234-56(78)'), '+251912345678');
    assert.equal(normalizeBuyerPhone('091 234 5678'), '+251912345678');
  });

  it('rejects non-Ethiopian and malformed numbers', () => {
    assert.equal(normalizeBuyerPhone(''), null);
    assert.equal(normalizeBuyerPhone('0812345678'), null);
    assert.equal(normalizeBuyerPhone('091234567'), null);
    assert.equal(normalizeBuyerPhone('09123456789'), null);
    assert.equal(normalizeBuyerPhone('not a phone'), null);
    assert.equal(normalizeBuyerPhone('+15551234567'), null);
  });
});

describe('maskPhone', () => {
  it('keeps an already masked value from the server', () => {
    const masked = '+251 91 ••• ••78';
    assert.equal(maskPhone(masked), masked);
    assert.equal(maskPhone('+25191****78'), '+25191****78');
  });

  it('masks a raw number down to a short prefix and suffix', () => {
    assert.equal(maskPhone('+251912345678'), '2519 ••• ••78');
  });

  it('returns a dash for missing or too-short values', () => {
    assert.equal(maskPhone(null), '—');
    assert.equal(maskPhone(undefined), '—');
    assert.equal(maskPhone(''), '—');
    assert.equal(maskPhone('12345'), '—');
  });
});
