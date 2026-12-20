import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { displayName, searchCatalog } from '../src/lib/movekit-search.mjs';
const catalog = JSON.parse(readFileSync(new URL('../src/data/movekit-catalog.json', import.meta.url), 'utf8'));

test('all 697 unique records and both localized packs are present, with no excluded media', () => {
  assert.equal(catalog.count, 697);
  assert.equal(catalog.exercises.length, catalog.count);
  assert.equal(new Set(catalog.exercises.map(e => e.id)).size, catalog.count);
  assert.equal(new Set(catalog.exercises.map(e => e.slug)).size, catalog.count);
  assert.ok(catalog.exercises.every(e => e.localized.es.name && e.localized['pt-BR'].name));
  assert.doesNotMatch(JSON.stringify(catalog), /previews\.movekit\.com|\.mp4|\.webp/);
});
test('filtering combines criteria and supports accents and localized aliases', () => {
  const found = searchCatalog(catalog.exercises, { query: 'bench press', muscle: 'Chest', equipment: 'Barbell' });
  assert.ok(found.some(e => e.id === '19'));
  assert.ok(found.every(e => e.equipment.includes('Barbell')));
  const localized = searchCatalog(catalog.exercises, { query: 'caida de dos pies', locale: 'es' });
  assert.ok(localized.some(e => e.id === '589'));
  assert.notEqual(displayName(localized.find(e => e.id === '589'), 'es'), '2-to-1 Landing');
  assert.equal(searchCatalog(catalog.exercises, {query: 'zzzzqqqq'}).length, 0);
});
