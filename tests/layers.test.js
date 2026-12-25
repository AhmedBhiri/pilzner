import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPECIES, BY_ID } from '../public/js/species.js';
import { judge, lean, match } from '../public/js/match.js';
import { verdict } from '../public/js/folio.js';
import { SIGNS, MAX, ask, weigh } from '../public/js/signs.js';

const labels = ['Agaricus campestris', 'Amanita phalloides', 'Boletus edulis'], meta = { labels };
const field = [.9, .05, .05], boletus = [.05, .05, .9];

test('models that name different species make the result unsure and unlock nothing', () => {
  const r = judge([[[.98, .01, .01], [.4, .01, .59]]], meta);
  assert.equal(r.agree, false); assert.equal(r.unsure, true); assert.equal(verdict(r).ok, false);
  assert.equal(verdict(judge([[[0, 0, 1], [.35, 0, .65]]], meta)).ok, true);
  assert.equal(verdict({ ...judge([[[0, 0, 1], [0, 0, 1]]], meta), agree: false }).why, 'split');
});
test('several photos are averaged per model before the models are compared', () => {
  const r = judge([[field, boletus], [boletus, boletus], [boletus, boletus]], meta);
  assert.equal(r.agree, true); assert.equal(r.matches[0].id, 'Boletus edulis');
});
test('the month counts with one photo only and keeps shares adding up to one', () => {
  const months = Array.from({ length: 12 }, () => [100, 100, 100]); months[3] = [300, 100, 10];
  const p = [.4, .1, .5], m = { labels, months };
  assert.equal(judge([[p, p]], m, 10).matches[0].id, 'Boletus edulis');
  const april = judge([[p, p]], m, 4);
  assert.equal(april.matches[0].id, 'Agaricus campestris');
  assert.ok(Math.abs(april.matches.reduce((a, x) => a + x.p, 0) - 1) < 1e-9);
  assert.equal(judge([[p, p], [p, p]], m, 4).matches[0].id, 'Boletus edulis');
});
test('the month table fits the species names', () => {
  const read = f => JSON.parse(readFileSync(new URL(`../tools/${f}.json`, import.meta.url))), months = read('months'), n = read('labels').length;
  assert.equal(months.length, 12);
  for (const m of months) { assert.equal(m.length, n); assert.ok(m.every(x => x > 0)); }
});

test('every deadly or poisonous species has a question, in both languages', () => {
  for (const s of SPECIES) if (['deadly', 'poisonous'].includes(s.status)) assert.ok(SIGNS.some(q => q.species.includes(s.id)), s.id);
  for (const q of SIGNS) { assert.ok(q.de && q.en, q.id); for (const id of q.species) assert.ok(['deadly', 'poisonous'].includes(BY_ID.get(id)?.status), id); }
  assert.equal(new Set(SIGNS.map(q => q.id)).size, SIGNS.length);
});
test('a field mushroom leads to the death cap questions first', () => {
  const list = ask(match([.98, .01, .01], labels));
  assert.deepEqual(list.slice(0, 2).map(q => q.id), ['sack', 'white']); assert.ok(list.length <= MAX);
});
test('a yes adds a warning and locks the page, a no never clears anything', () => {
  const r = match([1, 0, 0], labels), before = r.danger.length;
  const yes = weigh(r, { sack: 'yes' });
  assert.ok(yes.hits.some(s => s.id === 'Amanita phalloides')); assert.equal(yes.against, true);
  assert.equal(verdict(r, 1, yes.against).why, 'sign');
  const no = weigh(r, Object.fromEntries(ask(r).map(q => [q.id, 'no'])));
  assert.deepEqual(no.hits, []); assert.equal(no.open, 0); assert.equal(r.danger.length, before); assert.equal(r.worst, 'deadly');
});
test('a yes that fits the first match itself does not lock its page', () => assert.equal(weigh(match([0, 1, 0], labels), { sack: 'yes' }).against, false));
test('an edible species counts as sure only when every model names it', () => {
  const rare = { labels: [...labels, 'Amanita rubescens'] }, field = [1, 0, 0, 0], death = [0, 1, 0, 0], other = [.4, 0, 0, .6];
  assert.equal(judge([[field, field, field]], meta).unsure, false);
  const r = judge([[field, field, other]], rare); assert.equal(r.matches[0].id, 'Agaricus campestris'); assert.equal(r.unsure, true);
  assert.equal(judge([[death, death, [.4, .3, .3, 0]]], rare).agree, true);
});
test('guide species count more, but never an edible one', () => {
  const names = ['Amanita phalloides', 'Agaricus campestris', 'Not in the guide'];
  const p = lean([.2, .3, .5], names);
  assert.ok(p[0] > p[1] && p[0] > p[2]); assert.ok(p[1] < .3); assert.ok(Math.abs(p[0] + p[1] + p[2] - 1) < 1e-9);
});
test('the third model fits the species names', () => {
  const read = f => JSON.parse(readFileSync(new URL(`../tools/${f}.json`, import.meta.url))), order = read('labels-dinov3'), n = read('labels').length;
  assert.equal(new Set(order).size, order.length); assert.ok(order.every(i => i >= 0 && i < n));
});
