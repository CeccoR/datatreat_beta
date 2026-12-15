/* research/gc-fast: what ref.mjs, gate.mjs, bench.mjs and profile.mjs share.
   - The data: the user's 9 run files and CALS_filtrato (no other file of standards), read as the
     app reads them (gc-speed's readers) and kept in OUT/data.bin with each run file's GC table.
   - The chromatograms judged: every one (full) or the stratified subset (quick: 2 a run file,
     evenly spaced, and 4 standards: #3 an H₂ standard, #8, #14 and #17, the hard large O₂ one).
   - A candidate: an engine factory (a module exporting engine(spec, dir) → { spec, E, url,
     method, scale, methodAt? }, as gc-p2d-speed's engine.mjs, the default) and its spec. 'v626'
     is the app's gc-tcd.js as it is.
   - The integration on the app's pool (gc-tcd-pool.js integrateMany) over worker_threads, each
     chromatogram's wall and thread cpu time kept.
   - R's cost of any fit's vector (the model, the priors and the limits of the reference's own
     windowProblem), on that fit's points.
   - The runs' files: OUT/<tag>/<part>.<q|f>.bin.gz, v8-serialised and gzipped.
   OUT holds the user's data and results of them: it stays outside the repository. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { Worker } from 'node:worker_threads';
import { integrateMany } from '../../../gc-tcd-pool.js';
import { decodeText } from '../../../textdata.js';
import { readGc } from '../../../gc-model.js';
import { listFiles, readFile, planOf } from '../../gc-speed/scripts/lib.mjs';
import { finitePoints, strideOf } from '../../gc-fragile/scripts/lib.mjs';
import { methodAt } from '../../gc-p2d-speed/scripts/jobs.mjs';

const APP = new URL('../../../gc-tcd.js', import.meta.url).href;
export const DEFAULT_ENGINE = fileURLOf('../../gc-p2d-speed/scripts/engine.mjs');
// R: gc-p2d-speed's fast engine, p2d with the analytic start and τ1's soft prior (gc-final's p2d, to the bit)
export const R_SPEC = 'p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1,cache,red,reuse,jacobi';
// the files run at a split of 2:1 (instrument A); the others 1:1 (B); the standards were made as B
export const SPLIT2 = /^(2026\.03|HG)/;
export const seriesOf = f => f.std ? 'standards' : SPLIT2.test(f.name) ? 'A' : 'B';
// the perturbed twins of the free fits (gc-fragile's, less recip: a no-op on p2d, whose shape uses no emgInto)
export const TWINS = ['scale', 'nudge', 'nudgeM', 'nudge7', 'nudge7M', 'nudge5'];
export const GASES = ['h2', 'o2'];
// the quick subset's standards (0-based): #3 (H₂), #8, #14, #17 (O₂)
const STD_QUICK = [2, 7, 13, 16];

function fileURLOf(rel){ return new URL(rel, import.meta.url).href; }
export const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
export const flag = k => process.argv.includes(`--${k}`);
export const positional = ()=> process.argv.slice(2).filter(s=> !s.startsWith('--'));
export const modeOf = ()=> flag('quick') ? 'q' : 'f';

/* the files: the run files and CALS_filtrato only, each with its GC table (run files: { h2, o2 } as
   readGc gives them, for k), cached in OUT/data.bin */
export function loadFiles(DATA, OUT){
  const cache = path.join(OUT, 'data.bin');
  if (!fs.existsSync(cache)){
    fs.mkdirSync(OUT, { recursive: true });
    const files = listFiles(DATA).filter(f=> !f.std || /^CALS_filtrato$/i.test(f.name)).map(f=> ({ ...f, d: readFile(DATA, f.file), table: f.std ? null : tableOf(DATA, f.name) }));
    fs.writeFileSync(cache, v8.serialize(files));
  }
  const files = v8.deserialize(fs.readFileSync(cache)).filter(f=> !f.d.error);
  if (files.some(f=> f.std && !/^CALS_filtrato$/i.test(f.name))) throw new Error('a file of standards other than CALS_filtrato in data.bin');
  return files;
}
function tableOf(DATA, name){
  const f = fs.readdirSync(DATA).find(x=> x === `${name}.csv` || x === `${name} (1).csv`);
  if (!f) return null;
  const t = readGc(decodeText(new Uint8Array(fs.readFileSync(path.join(DATA, f)))), true);
  return !t || t.error ? null : { h2: t.gas.h2 ? Array.from(t.gas.h2) : null, o2: t.gas.o2 ? Array.from(t.gas.o2) : null };
}
// the chromatograms judged: [{ fi, j }], every one or the quick subset
export function itemsOf(files, mode){
  return files.flatMap((f, fi)=>{
    const n = f.d.cols.length, js = mode === 'f' ? [...Array(n).keys()] : f.std ? STD_QUICK.filter(j=> j < n) : [0, 1].map(i=> Math.floor((i + 0.5)*n/2));
    return js.map(j=> ({ fi, j }));
  });
}
export const itemKey = it => `${it.fi}:${it.j}`;

/* a candidate: { engine: the factory module's path (default gc-p2d-speed's engine.mjs), spec };
   'v626' the app's engine */
export async function candidate(enginePath, spec, OUT){
  if (spec === 'v626'){
    const E = await import(APP);
    return { spec, E, url: APP, method: E.DEFAULT_METHOD, scale: 1, engine: 'app' };
  }
  const url = enginePath ? pathToFileURL(path.resolve(enginePath)).href : DEFAULT_ENGINE;
  const en = await (await import(url)).engine(spec, path.join(OUT, 'engines'));
  return { ...en, engine: enginePath || 'gc-p2d-speed' };
}
// a file's method: its split ratio where the spec holds the GC method's time scale
export const methodOf = (en, f)=>{ const split = SPLIT2.test(f.name) ? 2 : 1; return en.methodAt ? en.methodAt(split) : en.method.fit.x ? methodAt(en, split) : en.method; };

/* worker_threads shaped as module Web Workers (integrateMany's makeWorker), each running
   integrateChromatogram on the engine at url; each result carries its thread's cpu time */
const SHIM = `const { parentPort, workerData } = require('node:worker_threads');
import(workerData.url).then(({ integrateChromatogram, DEFAULT_METHOD })=> parentPort.on('message', ({ id, t, y, method, plan })=>{
  try { const t0 = performance.now(), c0 = process.threadCpuUsage(), res = integrateChromatogram(t, y, method || DEFAULT_METHOD, plan || null), c = process.threadCpuUsage(c0);
    parentPort.postMessage({ id, type: 'result', res: { res, cpu: (c.user + c.system)/1000 }, ms: performance.now() - t0 }); }
  catch(err){ parentPort.postMessage({ id, type: 'error', message: String((err && err.message) || err) }); } }));`;
const workerOf = url => ()=>{
  const w = new Worker(SHIM, { eval: true, workerData: { url } }), map = new Map();
  return { postMessage: d=> w.postMessage(d),
    addEventListener(type, fn){ const g = type === 'message' ? d=> fn({ data: d }) : e=> fn({ message: e.message }); map.set(fn, [type, g]); w.on(type, g); },
    removeEventListener(type, fn){ const v = map.get(fn); if (v){ w.off(v[0], v[1]); map.delete(fn); } },
    terminate: ()=> w.terminate() };
};
/* jobs [{ t, y, method, plan }] integrated by the engine at url on W workers → { results, wall
   (ms a chromatogram, in its worker), cpu (its thread's ms), ms (the call's wall) } */
export async function integrate(url, jobs, W){
  const t0 = performance.now(), out = await integrateMany(jobs, { workers: W, makeWorker: workerOf(url) });
  return { results: out.results.map(r=> r && 'res' in r ? r.res : r), cpu: out.results.map(r=> r && 'cpu' in r ? r.cpu : NaN), wall: out.ms, ms: performance.now() - t0 };
}
/* the jobs of items: each file's noise plan (the app's planOf, every chromatogram of the file) for
   plan 'app', × mult its noise fits ('hp'), or none (the free fits alone) */
export function jobsOf(en, files, items, { plan = 'app', mult = 1 } = {}){
  const plans = new Map(), scaled = y => en.scale === 1 ? y : Array.from(y, v=> v*en.scale);
  return items.map(({ fi, j })=>{
    const f = files[fi];
    if (plan !== 'none' && !plans.has(fi)) plans.set(fi, planOf(en.E, f.d, f.std));
    const p = plan === 'none' ? null : plans.get(fi)[j];
    return { t: f.d.t, y: scaled(f.d.cols[j]), method: methodOf(en, f), plan: p && mult !== 1 && p.fits > 0 ? { ...p, fits: p.fits*mult } : p };
  });
}
// a result less the solver's intermediate vectors (fit-core's diag: robustP, firstP, startsP)
const slimWin = w =>{ if (!w || !w.diag) return w; const { robustP: _r, firstP: _f, startsP: _s, ...diag } = w.diag; return { ...w, diag }; };
export const slim = r => !r || r.error || !r.windows ? r
  : { ...r, windows: r.windows.map(slimWin), ...(r.held ? { held: r.held.map(h=> h && Object.fromEntries(Object.entries(h).map(([k, w])=> [k, slimWin(w)]))) } : {}) };

// a run's part, gzipped v8
export const partFile = (OUT, tag, part, mode)=> path.join(OUT, tag, `${part}.${mode}.bin.gz`);
export const has = (OUT, tag, part, mode)=> fs.existsSync(partFile(OUT, tag, part, mode));
export function save(OUT, tag, part, mode, obj){
  fs.mkdirSync(path.join(OUT, tag), { recursive: true });
  fs.writeFileSync(partFile(OUT, tag, part, mode), zlib.gzipSync(v8.serialize(obj)));
}
export const load = (OUT, tag, part, mode)=> v8.deserialize(zlib.gunzipSync(fs.readFileSync(partFile(OUT, tag, part, mode))));
export const loadOr = (OUT, tag, part, mode)=> has(OUT, tag, part, mode) ? load(OUT, tag, part, mode) : null;
export const metaOf = (OUT, tag)=>{ const f = path.join(OUT, tag, 'meta.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null; };
export function saveMeta(OUT, tag, meta){ fs.mkdirSync(path.join(OUT, tag), { recursive: true }); fs.writeFileSync(path.join(OUT, tag, 'meta.json'), JSON.stringify(meta, null, 1)); }

// a result's free window (the free fit: r.free where decideSeries put one, else the result's own)
export const freeWin = r => r && r.windows ? (r.free || r).windows[0] : null;
export const pointsKey = w => JSON.stringify([w.spikes, w.excluded]);

/* R's cost of a fit's vector on that fit's points: 0.5 Σ r² of the reference engine's windowProblem
   (model, priors, the time scale's prior), the window's peaks less those a refit holds at 0.
   (en: R's engine; files) → cost(item, w, held = '') → { cost, n } (n points), or null (w a window
   entry; a refit's, its held peaks back at 0 as the app keeps it, or with w.reduced its fit's own
   vector) */
export function costEval(en, files){
  const cache = new Map();
  return (it, w, held = '')=>{
    if (!w || !w.p) return null;
    const f = files[it.fi], out = held ? held.split(' ') : [], key = `${itemKey(it)}|${held}|${JSON.stringify(w.excluded)}`;
    if (!cache.has(key)){
      const m = methodOf(en, f), win = m.windows[0], { t, y } = finitePoints(f.d, it.j);
      const wh = out.length ? { ...win, peaks: win.peaks.filter(pk=> !out.includes(pk.gas)) } : win;
      cache.set(key, { P: en.E.windowProblem(t, y, wh, en.E.fitDefaults(m.fit), w.excluded), keep: win.peaks.map(pk=> !out.includes(pk.gas)) });
    }
    const { P, keep } = cache.get(key), NP = w.reduced ? 0 : strideOf({ p: w.p, steps: w.steps, peaks: keep });
    // (a refit's entry: the held peaks put back at 0, taken out again; w.reduced: its fit's own vector)
    const p = out.length && !w.reduced ? [...keep.flatMap((k, q)=> k ? w.p.slice(NP*q, NP*q + NP) : []), ...w.p.slice(NP*keep.length)] : w.p;
    if (p.length !== P.x0.length) return null;
    const r = P.residuals(Float64Array.from(p));
    let s = 0;
    for (let i = 0; i < r.length; i++) s += r[i]*r[i];
    return { cost: 0.5*s, n: P.tw.length };
  };
}

// numbers
export const fin = Number.isFinite;
export const sum = a => a.reduce((s, v)=> s + v, 0);
export const mean = a =>{ const b = a.filter(fin); return b.length ? sum(b)/b.length : NaN; };
export const sdOf = a =>{ const b = a.filter(fin), m = mean(b); return b.length > 1 ? Math.sqrt(sum(b.map(v=> (v - m)**2))/(b.length - 1)) : NaN; };
export const rms = a =>{ const b = a.filter(fin); return b.length ? Math.sqrt(sum(b.map(v=> v*v))/b.length) : NaN; };
export const quant = (a, p)=>{ const s = a.filter(fin).sort((x, y)=> x - y); if (!s.length) return NaN; const i = (s.length - 1)*p, lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo])*(i - lo); };
export const med = a => quant(a, 0.5);
export const e = (v, d = 2)=> !fin(v) ? '—' : v === 0 ? '0' : Math.abs(v) < 1e-3 || Math.abs(v) >= 1e5 ? v.toExponential(1) : v.toFixed(d);
// a seeded generator: uniform deviates in (0, 1) and normal ones (an LCG, Box–Muller)
export function rng(seed){
  let s = seed >>> 0 || 1;
  const u = ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; };
  return { u, n: ()=> Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u()) };
}
// the app's threshold (gc-tcd.js verdict): T the k-th largest of N, k = max(1, ⌊(N + 1)/20⌋), ≥ 0; U = T + 1.645·RMS
export function verdictTU(areas){
  const a = areas.filter(fin).sort((p, q)=> q - p), N = a.length;
  if (!N) return { T: NaN, U: NaN };
  const T = Math.max(0, a[Math.max(1, Math.floor((N + 1)/20)) - 1]);
  return { T, U: T + 1.645*Math.sqrt(sum(a.map(v=> v*v))/N) };
}
