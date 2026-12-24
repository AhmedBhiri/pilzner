// Runs the recognition models in the browser. Photos never leave the device.
import { softmax } from './match.js';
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
    const meta = await fetch(new URL('model/model.json?v=2', base)).then(r => { if (!r.ok) throw new Error('model-missing'); return r.json(); });
    const ort = await import('../vendor/ort.wasm.min.mjs');
    ort.env.wasm.numThreads = 1; // more threads need special server headers
    ort.env.wasm.wasmPaths = new URL('vendor/', base).href;
    const total = meta.models.reduce((a, m) => a + m.bytes, 0), sessions = []; let before = 0;
    for (const m of meta.models) { // one after the other, so a phone never holds both files in memory at once
      const bytes = await load(new URL('model/' + m.file, base), got => onProgress?.(before + got, total));
      sessions.push(await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] })); before += m.bytes;
    }
    return { ort, meta, sessions };
  })().catch(e => { ready = null; throw e; });
}

// Both models were trained on whole photos squeezed to a square, so do the same here.
export async function toTensor(blob, meta) {
  const img = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  let src = img, w = img.width, h = img.height; const n = meta.size;
  while (w > 2 * n || h > 2 * n) { // halve step by step, otherwise large photos alias
    w = Math.max(n, w >> 1); h = Math.max(n, h >> 1);
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    c.getContext('2d').drawImage(src, 0, 0, w, h); src = c;
  }
  const c = Object.assign(document.createElement('canvas'), { width: n, height: n }), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(src, 0, 0, n, n);
  const d = x.getImageData(0, 0, n, n).data, out = new Float32Array(3 * n * n);
  for (let i = 0; i < n * n; i++) for (let k = 0; k < 3; k++) out[k * n * n + i] = (d[i * 4 + k] / 255 - meta.mean[k]) / meta.std[k];
  return out;
}

// Returns one list of probabilities per model. "meta" holds the species names and the month table.
export async function recognise(blob, onProgress) {
  const { ort, meta, sessions } = await prepare(onProgress), n = meta.size;
  const image = new ort.Tensor('float32', await toTensor(blob, meta), [1, 3, n, n]), probs = [];
  for (const s of sessions) probs.push(softmax((await s.run({ [s.inputNames[0]]: image }))[s.outputNames[0]].data));
  return { probs, meta };
}
