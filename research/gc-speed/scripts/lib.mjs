/* Shared helpers of the speed study: the user's raw chromatograms read as the app reads them,
   their noise plans made as the app makes them, the engine loaded as it is or with patches
   (variants.mjs), and a bitwise comparison of two engines' results.
   Nothing here holds a path to the user's files: the data folder is an argument, and every
   output goes to a folder outside the repository (OUT). */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { readTcd } from '../../../gc-tcd-read.js';
import { decodeText } from '../../../textdata.js';

const ENGINE = new URL('../../../gc-tcd.js', import.meta.url);

/* The raw chromatograms of a folder: every file with _TCD in its name (CALS_TCD.csv,
   CALS_TCD_filtrato.csv, <run>_TCD.csv), named without it; a file of standards when its name
   starts with CALS (the Calibration card's role: each standard its own series, v624). */
export function listFiles(dir){
  return fs.readdirSync(dir).filter(f=> /_TCD(_[^.]*)?\.csv$/i.test(f)).sort().map(f=> ({
    file: f, name: f.replace(/_TCD/i, '').replace(/\.csv$/i, ''), std: /^CALS/i.test(f) }));
}
export const readFile = (dir, file)=> readTcd(decodeText(new Uint8Array(fs.readFileSync(path.join(dir, file)))));

// A file's noise plan as gc-integ-model.js planOf makes it (E: an engine module).
export const planOf = (E, d, std)=> std ? d.cols.map(y=> ({ ...E.noisePlan(d.t, [y], E.DEFAULT_METHOD)[0], own: true })) : E.noisePlan(d.t, d.cols, E.DEFAULT_METHOD);

/* The engine with patches applied to its text (each { name, edits: [[old, new, optional]] },
   every old text found exactly once, or, optional, nowhere: then skipped), written under dir and
   imported; none: the app's own module.
   → { E: the module, url: its file URL (for workers) }. */
export async function loadEngine(patches, dir){
  if (!patches.length) return { E: await import(ENGINE.href), url: ENGINE.href };
  let src = fs.readFileSync(ENGINE, 'utf8');
  for (const p of patches) for (const [a, b, optional] of p.edits){
    const at = src.indexOf(a);
    if (at < 0 && optional) continue;
    if (at < 0 || src.indexOf(a, at + 1) >= 0) throw new Error(`${p.name}: the text to replace is found ${at < 0 ? 'nowhere' : 'twice'}: ${a.slice(0, 60)}`);
    src = src.slice(0, at) + b + src.slice(at + a.length);
  }
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `gc-tcd.${createHash('sha1').update(src).digest('hex').slice(0, 10)}.mjs`);
  fs.writeFileSync(file, src);
  const url = pathToFileURL(file).href;
  return { E: await import(url), url };
}

/* A factory of worker_threads made to look like module Web Workers (for gc-tcd-pool.js
   integrateMany's makeWorker), each running gc-tcd.worker.js's handler on the engine at url. */
const SHIM = `const { parentPort, workerData } = require('node:worker_threads');
import(workerData.url).then(({ integrateChromatogram, DEFAULT_METHOD })=> parentPort.on('message', ({ id, t, y, method, plan })=>{
  try { const t0 = performance.now(); const res = integrateChromatogram(t, y, method || DEFAULT_METHOD, plan || null);
    parentPort.postMessage({ id, type: 'result', res, ms: performance.now() - t0 }); }
  catch(err){ parentPort.postMessage({ id, type: 'error', message: String((err && err.message) || err) }); } }));`;
export const workerOf = url => ()=>{
  const w = new Worker(SHIM, { eval: true, workerData: { url } }), map = new Map();
  return { postMessage: d=> w.postMessage(d),
    addEventListener(type, fn){ const g = type === 'message' ? d=> fn({ data: d }) : e=> fn({ message: e.message }); map.set(fn, [type, g]); w.on(type, g); },
    removeEventListener(type, fn){ const v = map.get(fn); if (v){ w.off(v[0], v[1]); map.delete(fn); } },
    terminate: ()=> w.terminate() };
};

/* Two results compared bit for bit (numbers by Object.is: NaN equals NaN, 0 is not −0; typed
   arrays as arrays). → { same, diffs: how many leaves differ, first: the path of the first,
   maxRel: the largest relative difference of two finite numbers }. */
export function compare(a, b){
  const out = { same: true, diffs: 0, first: null, maxRel: 0 };
  const leaf = (p, why)=>{ out.same = false; out.diffs++; if (!out.first) out.first = `${p}: ${why}`; };
  const walk = (x, y, p)=>{
    if (typeof x === 'number' && typeof y === 'number'){
      if (Object.is(x, y)) return;
      if (Number.isFinite(x) && Number.isFinite(y)) out.maxRel = Math.max(out.maxRel, Math.abs(x - y)/Math.max(Math.abs(x), Math.abs(y), 1e-300));
      leaf(p, `${x} vs ${y}`); return;
    }
    const arr = v => Array.isArray(v) || ArrayBuffer.isView(v);
    if (arr(x) && arr(y)){
      if (x.length !== y.length){ leaf(p, `length ${x.length} vs ${y.length}`); return; }
      for (let i = 0; i < x.length; i++) walk(x[i], y[i], `${p}[${i}]`);
      return;
    }
    if (x && y && typeof x === 'object' && typeof y === 'object'){
      const ks = new Set([...Object.keys(x), ...Object.keys(y)]);
      for (const k of ks) walk(x[k], y[k], `${p}.${k}`);
      return;
    }
    if (!Object.is(x, y)) leaf(p, `${String(x)} vs ${String(y)}`);
  };
  walk(a, b, '');
  return out;
}

export const now = ()=> performance.now();
export const fmt = (v, d = 1)=> Number.isFinite(v) ? v.toFixed(d) : '—';
