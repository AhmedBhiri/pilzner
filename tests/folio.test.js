import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SPECIES, BY_ID } from '../public/js/species.js';
import { match } from '../public/js/match.js';
import { SURE, SCANNABLE, verdict, add, put, count, parse, format, worstLook } from '../public/js/folio.js';

const labels = ['Boletus edulis', 'Amanita phalloides', 'Amanita virosa', 'Mystery fungus', 'Agaricus campestris'];
const judge = (probs, photos) => verdict(match(probs, labels), photos);

test('only a clear first match unlocks a page', () => {
  assert.deepEqual(judge([.9, 0, 0, .1, 0]), { ok: true, id: 'Boletus edulis', p: .9 });
  for (const [photos, min] of [[1, SURE.one], [2, SURE.more], [4, SURE.more]]) {
    assert.equal(judge([min, 0, 0, 1 - min, 0], photos).ok, true);
    const v = judge([min - .01, 0, 0, 1.01 - min, 0], photos);
    assert.equal(v.why, 'low'); assert.equal(v.min, min);
  }
  assert.ok(SURE.one > SURE.more);
});
test('species outside the guide unlock nothing', () => assert.deepEqual(judge([.1, 0, 0, .9, 0]), { ok: false, why: 'foreign' }));
test('a deadly species still among the matches keeps a harmless page locked', () => {
  const v = judge([0, .02, 0, 0, .98]);
  assert.equal(v.ok, false); assert.equal(v.why, 'rival'); assert.equal(v.rival, 'Amanita phalloides');
});
test('a deadly species can be unlocked, also next to another deadly one', () => assert.equal(judge([0, .8, .2, 0, 0]).id, 'Amanita phalloides'));

test('finding a species again keeps the first date and the old photo', () => {
  const one = add({}, 'Boletus edulis', '2026-10-01', 'p1'), two = add(one, 'Boletus edulis', '2026-10-09', null);
  assert.deepEqual(two['Boletus edulis'], { n: 2, first: '2026-10-01', last: '2026-10-09', pic: 'p1' });
  assert.deepEqual(put(two, 'Boletus edulis', one['Boletus edulis']), one);
  assert.deepEqual(put(one, 'Boletus edulis', undefined), {});
});
test('progress survives saving, and damaged data does not break the app', () => {
  const f = add({}, 'Boletus edulis', '2026-10-01', 'data:image/jpeg;base64,AAAA');
  assert.deepEqual(parse(format(f)), f);
  for (const bad of [null, '', '{', '[]', '{"finds":{"Nope":{"n":1}}}', '{"finds":{"Boletus edulis":{"n":1,"first":"x"}}}']) assert.deepEqual(parse(bad), {});
  const evil = parse(format(add({}, 'Boletus edulis', '2026-10-01', '"><script>')));
  assert.equal(evil['Boletus edulis'].pic, null);
});
test('old names move to the current species', () => {
  const [old, s] = [...BY_ID].find(([k, v]) => k !== v.id);
  assert.ok(parse(format(add({}, old, '2026-10-01')))[s.id]);
});
test('the folio can be completed: species a photo can never name do not count', () => {
  const all = SPECIES.reduce((f, s) => add(f, s.id, '2026-10-01'), {});
  assert.equal(count(all), SCANNABLE.length);
  assert.ok(SCANNABLE.length < SPECIES.length);
});
test('the deadliest lookalike is the one shown on the page', () => assert.equal(worstLook(BY_ID.get('Agaricus campestris')).status, 'deadly'));
test('every script is saved for offline use', () => {
  const sw = readFileSync(new URL('../public/sw.js', import.meta.url), 'utf8');
  for (const f of readdirSync(new URL('../public/js/', import.meta.url))) assert.ok(sw.includes(`'js/${f}'`), f);
});
