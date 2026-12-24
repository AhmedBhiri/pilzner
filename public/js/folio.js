// Fungus Folio: which species this phone has photographed. Pure functions, covered by tests/.
// An unlocked page means "a photo matched well", never "the species is proven" or "safe to eat".
import { SPECIES, BY_ID } from './species.js';
import { DEADLY_HINT } from './match.js';

// The first match needs at least this share: with one photo, and with the average of two or more.
// Measured on 2023 test photos with both models, counting first matches in this guide: 0.7 with one photo was
// right for 387 of 395 (98%), 0.6 with two photos for 261 of 265 (98%). Measure again when a model changes.
export const SURE = { one: 0.7, more: 0.6 };
export const needed = photos => photos > 1 ? SURE.more : SURE.one;
export const SCANNABLE = SPECIES.filter(s => !s.blind); // the others can never be named by a photo

// Decides whether a result from match() is good enough to unlock a page.
export function verdict({ matches, agree = true }, photos = 1, against = false) {
  const [top] = matches, s = top.species, min = needed(photos);
  if (!s) return { ok: false, why: 'foreign' };
  if (top.p < min) return { ok: false, why: 'low', id: s.id, p: top.p, min };
  if (!agree) return { ok: false, why: 'split', id: s.id };
  if (against) return { ok: false, why: 'sign', id: s.id }; // the user saw a feature of a dangerous lookalike
  // No page for a harmless species while a deadly one is still among the matches.
  const rival = s.status !== 'deadly' && matches.find(m => m !== top && m.species?.status === 'deadly' && m.p >= DEADLY_HINT);
  if (rival) return { ok: false, why: 'rival', id: s.id, rival: rival.species.id };
  return { ok: true, id: s.id, p: top.p };
}

export const add = (finds, id, date, pic) => {
  const old = finds[id];
  return { ...finds, [id]: { n: (old?.n || 0) + 1, first: old?.first || date, last: date, pic: pic || old?.pic || null } };
};
// Puts back what was there before: an older entry, or nothing.
export const put = (finds, id, entry) => {
  const { [id]: _, ...rest } = finds;
  return entry ? { ...rest, [id]: entry } : rest;
};

export const count = (finds, list = SCANNABLE) => list.filter(s => !s.blind && finds[s.id]).length;

// Reads saved progress. Renamed species move to their current name, broken entries are dropped.
export function parse(text) {
  const out = {};
  let raw; try { raw = JSON.parse(text)?.finds; } catch { /* start empty */ }
  for (const [id, f] of Object.entries(raw || {})) {
    const s = BY_ID.get(id);
    if (!s || !(f?.n > 0) || isNaN(Date.parse(f.first)) || isNaN(Date.parse(f.last))) continue;
    out[s.id] = { n: Math.floor(f.n), first: f.first, last: f.last, pic: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(f.pic) ? f.pic : null };
  }
  return out;
}
export const format = finds => JSON.stringify({ v: 1, finds });

// The most dangerous species this one is confused with.
export function worstLook(s) {
  const l = s.look.map(id => BY_ID.get(id));
  return l.find(x => x.status === 'deadly') || l.find(x => x.status === 'poisonous') || null;
}
