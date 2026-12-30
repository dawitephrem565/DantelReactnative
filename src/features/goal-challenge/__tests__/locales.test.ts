import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import amha from '../../../locales/amha';
import eng from '../../../locales/eng';
import oromifa from '../../../locales/oromifa';

type Dictionary = Record<string, string>;

const dictionaries: Array<[string, Dictionary]> = [
  ['eng', eng as Dictionary],
  ['amha', amha as Dictionary],
  ['oromifa', oromifa as Dictionary],
];

const goalKeys = Object.keys(eng as Dictionary).filter((key) => key.startsWith('gc_'));

const FEATURE_DIR = join(process.cwd(), 'src', 'features', 'goal-challenge');
const TEST_DIR = join(FEATURE_DIR, '__tests__');

function collectSourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (full !== TEST_DIR) files.push(...collectSourceFiles(full));
      continue;
    }
    if (entry.endsWith('.ts') || entry.endsWith('.tsx')) files.push(full);
  }
  return files;
}

function placeholders(value: string): string[] {
  return [...value.matchAll(/\{([a-z0-9_]+)\}/gi)].map((match) => match[1]).sort();
}

describe('goal challenge locale keys', () => {
  it('ships every goal challenge string in English', () => {
    assert.ok(goalKeys.length > 0);
    for (const key of goalKeys) {
      const value = (eng as Dictionary)[key];
      assert.equal(typeof value, 'string', `${key} must be a string in eng`);
      assert.ok(value.trim().length > 0, `${key} must not be empty in eng`);
    }
  });

  it('keeps identical key sets across all three languages', () => {
    const reference = Object.keys(eng as Dictionary).sort();
    for (const [name, dict] of dictionaries.slice(1)) {
      const keys = Object.keys(dict).sort();
      const missing = reference.filter((key) => !keys.includes(key));
      const extra = keys.filter((key) => !reference.includes(key));
      assert.deepEqual(missing, [], `${name} is missing keys`);
      assert.deepEqual(extra, [], `${name} has keys not present in eng`);
    }
  });

  it('has no empty or whitespace-only goal strings in any language', () => {
    for (const [name, dict] of dictionaries) {
      for (const key of goalKeys) {
        const value = dict[key];
        assert.equal(typeof value, 'string', `${key} must exist in ${name}`);
        assert.ok(value.trim().length > 0, `${key} must not be empty in ${name}`);
      }
    }
  });

  it('never promises guaranteed or instant rewards', () => {
    const banned = /guaranteed|instant/i;
    for (const [name, dict] of dictionaries) {
      for (const key of goalKeys) {
        assert.doesNotMatch(dict[key], banned, `${key} in ${name} uses a banned word`);
      }
    }
  });

  it('uses the same placeholders as English in every language', () => {
    for (const [name, dict] of dictionaries.slice(1)) {
      for (const key of goalKeys) {
        assert.deepEqual(
          placeholders(dict[key]),
          placeholders((eng as Dictionary)[key]),
          `${key} in ${name} has different placeholders`
        );
      }
    }
  });

  it('defines every gc_ key referenced by the feature source', () => {
    const used = new Set<string>();
    for (const file of collectSourceFiles(FEATURE_DIR)) {
      const source = readFileSync(file, 'utf8');
      for (const match of source.matchAll(/t\('(gc_[a-z0-9_]+)'\)/gi)) {
        used.add(match[1]);
      }
    }

    assert.ok(used.size > 0, 'expected the feature source to reference gc_ keys');
    const missing = [...used].filter((key) => !(key in (eng as Dictionary))).sort();
    assert.deepEqual(missing, [], 'source references gc_ keys missing from eng');
  });
});
