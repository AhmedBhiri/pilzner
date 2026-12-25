// Runs the recognition models in the browser. Photos never leave the device.
import { softmax, average } from './match.js';
let ready;

async function load(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('model-missing');
  const parts = []; let got = 0;
  for (const r = res.body.getReader(); ;) {
    const { done, value } = await r.read(); if (done) break;
    parts.push(value); got += value.length; onProgress?.(got);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

export function prepare(onProgress) {
  return ready ||= (async () => {
    const base = new URL('../', import.meta.url);
    // Raise v when the format of model.json changes: an older saved service worker would still answer with its old copy.
    const meta = await fetch(new URL('model/model.json?v=3', base)).then(r => { if (!r.ok) throw new Error('model-missing'); return r.json(); });
    const ort = await import('../vendor/ort.wasm.min.mjs');
    ort.env.wasm.numThreads = 1; // more threads need special server headers
    ort.env.wasm.wasmPaths = new URL('vendor/', base).href;
    const total = meta.models.reduce((a, m) => a + m.bytes, 0), sessions = []; let before = 0;
    for (const m of meta.models) { // one after the other, so a phone never holds all files in memory at once
      const bytes = await load(new URL('model/' + m.file, base), got => onProgress?.(before + got, total));
      sessions.push(await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] })); before += m.bytes;
    }
    return { ort, meta, sessions };
  })().catch(e => { ready = null; throw e; });
}

// The models were trained on photos squeezed to a square, so do the same here.
// crop: how much of each side is kept, around the middle. A closer second look finds the mushroom more often.
function pixels(img, crop, n) {
  let src = img, w = img.width * crop, h = img.height * crop, x = (img.width - w) / 2, y = (img.height - h) / 2;
  while (w > 2 * n || h > 2 * n) { // halve step by step, otherwise large photos alias
    const W = Math.max(n, w >> 1), H = Math.max(n, h >> 1), c = Object.assign(document.createElement('canvas'), { width: W, height: H });
    c.getContext('2d').drawImage(src, x, y, w, h, 0, 0, W, H); src = c; w = W; h = H; x = y = 0;
  }
  const c = Object.assign(document.createElement('canvas'), { width: n, height: n }), ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(src, x, y, w, h, 0, 0, n, n);
  return ctx.getImageData(0, 0, n, n).data;
}
function normalise(d, n, { mean, std }) {
  const out = new Float32Array(3 * n * n);
  for (let i = 0; i < n * n; i++) for (let k = 0; k < 3; k++) out[k * n * n + i] = (d[i * 4 + k] / 255 - mean[k]) / std[k];
  return out;
}

// Returns one list of probabilities per model. "meta" holds the species names and the month table.
export async function recognise(blob, onProgress) {
  const { ort, meta, sessions } = await prepare(onProgress), n = meta.size, looks = new Map(), probs = [];
  const img = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  for (const [i, m] of meta.models.entries()) {
    const s = sessions[i], views = [];
    for (const crop of m.crops) {
      if (!looks.has(crop)) looks.set(crop, pixels(img, crop, n));
      const image = new ort.Tensor('float32', normalise(looks.get(crop), n, m), [1, 3, n, n]);
      views.push(softmax((await s.run({ [s.inputNames[0]]: image }))[s.outputNames[0]].data));
      await new Promise(r => setTimeout(r)); // let the page draw in between
    }
    probs.push(average(views));
  }
  img.close();
  return { probs, meta };
}
