// Runs the recognition model in the browser. Photos never leave the device.
import { softmax } from './match.js';
let ready;

async function load(url, onProgress) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('model-missing');
  const total = +res.headers.get('content-length') || 0, parts = []; let got = 0;
  for (const r = res.body.getReader(); ;) {
    const { done, value } = await r.read(); if (done) break;
    parts.push(value); got += value.length; onProgress?.(got, total);
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

export function prepare(onProgress) {
  return ready ||= (async () => {
    const base = new URL('../', import.meta.url);
    const meta = await fetch(new URL('model/model.json', base)).then(r => { if (!r.ok) throw new Error('model-missing'); return r.json(); });
    const ort = await import('../vendor/ort.wasm.min.mjs');
    ort.env.wasm.numThreads = 1; // more threads need special server headers
    ort.env.wasm.wasmPaths = new URL('vendor/', base).href;
    const bytes = await load(new URL('model/' + meta.file, base), (g, t) => onProgress?.(g, meta.bytes || t));
    return { ort, meta, session: await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] }) };
  })().catch(e => { ready = null; throw e; });
}

// The model was trained on whole photos squeezed to a square, so do the same here.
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

export async function recognise(blob, onProgress) {
  const { ort, meta, session } = await prepare(onProgress), n = meta.size;
  const res = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', await toTensor(blob, meta), [1, 3, n, n]) });
  return { probs: softmax(res[session.outputNames[0]].data), labels: meta.labels };
}
