import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SPECIES, BY_ID, GROUPS, SYNDROMES } from '../public/js/species.js';
import { match, softmax, average } from '../public/js/match.js';
import { draw } from '../public/js/draw.js';
import T, { LINKS } from '../public/js/i18n.js';

test('every species is complete in both languages', () => {
  for (const s of SPECIES) {
    for (const f of [s.name, s.desc, s.where, ...(s.note ? [s.note] : [])]) assert.ok(f.de && f.en, s.id);
    assert.ok(GROUPS[s.group] && ['edible', 'caution', 'poisonous', 'deadly'].includes(s.status), s.id);
    assert.ok(s.look.length, `${s.id} needs a lookalike`);
    for (const l of s.look) assert.ok(BY_ID.has(l) && l !== s.id, `${s.id} -> ${l}`);
    assert.doesNotMatch(draw(s.draw), /NaN|undefined/);
  }
  assert.equal(new Set(SPECIES.map(s => s.id)).size, SPECIES.length);
});
test('poisonous species explain the poisoning, edible ones have a warning', () => {
  for (const s of SPECIES) {
    if (s.status === 'deadly' || s.status === 'poisonous') assert.ok(SYNDROMES[s.tox], s.id);
    if (s.status === 'edible') assert.ok(s.note, s.id);
  }
});
test('field mushrooms always point to the death cap or its poisonous twin', () => {
  assert.ok(BY_ID.get('Agaricus campestris').look.includes('Amanita phalloides'));
  assert.ok(BY_ID.get('Agaricus arvensis').look.includes('Amanita phalloides'));
});
test('both languages have the same texts', () => {
  assert.deepEqual(Object.keys(T.de), Object.keys(T.en));
  for (const k of ['sos', 'aboutP', 'src', 'monthNames']) assert.equal(T.de[k].length, T.en[k].length, k);
  assert.equal(LINKS.length, T.de.src.length);
});

const labels = ['Agaricus campestris', 'Amanita phalloides', 'Inocybe erubescens', 'Mystery fungus', 'Boletus edulis'];
test('a confident field mushroom still raises the death cap alarm', () => {
  const r = match([.98, .005, 0, .005, .01], labels);
  assert.equal(r.worst, 'deadly'); assert.equal(r.unsure, false);
  assert.ok(r.danger.some(s => s.id === 'Amanita phalloides'));
});
test('a deadly species is shown even at a very small share', () => {
  assert.ok(match([.97, .012, 0, .008, .01], labels).matches.some(m => m.id === 'Amanita phalloides'));
});
test('old names count towards the current species', () => {
  assert.equal(match([0, 0, 1, 0, 0], labels).matches[0].id, 'Inosperma erubescens');
});
test('species outside the catalogue are never presented as harmless', () => {
  const r = match([0, 0, 0, 1, 0], labels);
  assert.equal(r.matches[0].species, null); assert.equal(r.worst, 'unknown');
});
test('spread-out results are marked as unsure', () => assert.equal(match([.3, .2, .1, .2, .2], labels).unsure, true));
test('softmax and average', () => {
  assert.ok(Math.abs(softmax([1000, 1001]).reduce((a, b) => a + b) - 1) < 1e-9);
  assert.deepEqual(average([[1, 0], [0, 1]]), [.5, .5]);
});
test('species the model cannot name are marked blind', {}, () => {
  const l = new Set(JSON.parse(readFileSync(new URL('../tools/labels.json', import.meta.url))).map(x => BY_ID.get(x)?.id));
  for (const s of SPECIES) assert.equal(l.has(s.id), !s.blind, s.id);
});
test('a known species without a poisonous lookalike still gets a warning', () => assert.equal(match([1], ['Leccinum scabrum']).worst, 'caution'));
