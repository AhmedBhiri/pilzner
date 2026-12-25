// Turns model probabilities into cautious matches. Pure functions, covered by tests/.
import { BY_ID } from './species.js';

export const SHOW = 0.03;       // hide matches below this share
export const UNSURE = 0.5;      // below this the app says it could not recognise the mushroom
export const DEADLY_HINT = 0.01; // a deadly species is shown from this share on
// The models know 2829 species, most of them rare. A guide species is the likelier find, so its share counts this much more.
// Edible species get no such help: on 3842 separate photos that kept harmful mushrooms from being named as edible ones more often.
export const LEAN = Math.E;
const RANK = { edible: 0, caution: 1, poisonous: 2, deadly: 3 };

export function softmax(logits) {
  let max = -Infinity; for (const v of logits) if (v > max) max = v;
  const e = Array.from(logits, v => Math.exp(v - max)), sum = e.reduce((a, b) => a + b, 0);
  return e.map(v => v / sum);
}

export const average = list => list[0].map((_, i) => list.reduce((a, p) => a + p[i], 0) / list.length);

export function match(probs, labels) {
  const sum = new Map();
  labels.forEach((label, i) => { // synonyms and split species count together
    const sp = BY_ID.get(label), id = sp ? sp.id : label;
    const m = sum.get(id) || { id, species: sp || null, p: 0 };
    m.p += probs[i]; sum.set(id, m);
  });
  const all = [...sum.values()].sort((a, b) => b.p - a.p);
  const matches = all.filter((m, i) => i < 5 && (i === 0 || m.p >= SHOW));
  for (const m of all) if (m.species?.status === 'deadly' && m.p >= DEADLY_HINT && !matches.includes(m)) matches.push(m);

  // Worst thing it could be: any match, or any known lookalike of a match
  const risks = new Map();
  for (const m of matches) {
    if (!m.species) continue;
    for (const sp of [m.species, ...m.species.look.map(id => BY_ID.get(id))])
      if (sp && RANK[sp.status] >= 2) risks.set(sp.id, sp);
  }
  const danger = [...risks.values()].sort((a, b) => RANK[b.status] - RANK[a.status]);
  return { matches, danger, worst: danger[0]?.status || (matches[0].species ? 'caution' : 'unknown'), unsure: all[0].p < UNSURE };
}

export function lean(probs, labels) {
  const out = probs.map((p, i) => { const s = BY_ID.get(labels[i]); return s && s.status !== 'edible' ? p * LEAN : p; });
  const sum = out.reduce((a, b) => a + b, 0);
  return out.map(p => p / sum);
}

// Several models look at several photos of one mushroom. photos: one list of probabilities per model, for each photo.
// With a single photo the month counts too; with more photos it did not help in our test.
export function judge(photos, { labels, months }, month) {
  const each = photos[0].map((_, m) => average(photos.map(p => p[m])));
  let probs = average(each);
  if (photos.length === 1 && months && month) probs = probs.map((p, i) => p * months[month - 1][i] / 100);
  const result = match(lean(probs, labels), labels), votes = each.map(p => match(p, labels).matches[0].id);
  const top = result.matches[0], backing = votes.filter(v => v === top.id).length;
  const agree = backing >= (top.species?.status === 'edible' ? votes.length : Math.min(2, votes.length)); // an edible name needs every model
  return { ...result, agree, unsure: result.unsure || !agree };
}
