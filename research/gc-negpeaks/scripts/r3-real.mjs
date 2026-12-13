/* Round 3 on the user's chromatograms, each alone: its clean stretches, the free fit, its noise
   areas for H2 (19 brute-force fits; for O2 too where O2 is weak), the local noise ratio, the
   scans (H2 shaped as its own O2; as the standards' H2).
     node r3-real.mjs DATA OUT [workers] [calPrefix]      → OUT/r3-real.json (container only) */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { integrateChromatogram, windowCurves, DEFAULT_METHOD } from '../../../gc-tcd.js';
import { loadPairs, med, save } from './lib.mjs';
import { background, cleanOf, placements, freeNull, scanner, grid, windowIdx, threshold } from './r3-lib.mjs';

const K = 19, M = DEFAULT_METHOD, W = M.windows[0], NOM = W.peaks[0].t, SH = M.fit.shiftAllowance;
const dn = a =>{ const d = []; for (let i = 1; i < a.length; i++) d.push(a[i] - a[i - 1]); const m = med(d); return 1.4826*med(d.map(v=> Math.abs(v - m))); };

function calShape(pairs){
  const c = pairs.find(p=> p.cal);
  if (!c) return null;
  const fits = c.d.cols.map(y=> integrateChromatogram(c.d.t, y).windows[0]).filter(w=> w.p && w.peaks[0].area > 3000);
  const m = a =>{ const s = a.slice().sort((x, y)=> x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h])/2; };
  return fits.length ? { q: [0, 1, 2, 3, 4, 5].map(i=> m(fits.map(w=> w.p[2 + i]))), delta: m(fits.map(w=> w.p[9] - w.p[1])), n: fits.length } : null;
}

function one(t0, y0, cal){
  const c = cleanOf(t0, y0), t = c.t, y = c.y;
  const t1 = performance.now();
  const w = integrateChromatogram(t, y).windows[0];
  const msFit = performance.now() - t1;
  if (!w.p) return { beyond: true };
  // the window's grid: the chromatogram's own points from 6 s before to 6 s after the window
  const idx = t.map((v, i)=> v >= W.from - 6 && v <= W.to + 6 ? i : -1).filter(i=> i >= 0), T = idx.map(i=> t[i]);
  const wi = windowIdx(T), TW = wi.map(i=> T[i]), wins = placements(c, T.length, K), all = placements(c, T.length, 400);
  const yT = idx.map(i=> y[i]);
  const cv = windowCurves(T, yT, M, w), res = cv.residual.filter((_, i)=> Math.abs(cv.model[i] - cv.base[i]) < 2*w.noise);
  const out = { free: [0, 1].map(k=> ({ A: w.peaks[k].area, sd: w.peaks[k].sd })), chi2r: w.chi2r, clean: c.stretches.reduce((s, q)=> s + q.i1 - q.i0, 0)*0.2,
    nWin: all.length, ratio: dn(res)/c.dn, msFit };
  const t2 = performance.now();
  out.null = [0, 1].map(k=> k === 0 || w.peaks[1].area < 60 ? freeNull(T, background(T, w.p, w.tc, k), wins, k) : null);
  out.sim = !!wins.simulated;
  out.msNull = performance.now() - t2;
  const bg = background(T, w.p, w.tc, 0), rw = wi.map(i=> yT[i] - bg[i]), muO = w.p[9];
  const sc = { tied: scanner(TW, w.p.slice(10, 16), grid(NOM - SH, NOM + SH, 0.05)), ...(cal ? { cal: scanner(TW, cal.q, grid(muO - cal.delta - 0.4, muO - cal.delta + 0.4, 0.05)) } : {}) };
  out.scan = {};
  for (const [k, f] of Object.entries(sc)){
    const nul = all.map(n=> f(wi.map(i=> n[i])).A);
    out.scan[k] = { A: f(rw).A, T95: threshold(nul, 0.95), sd: Math.sqrt(nul.reduce((s, v)=> s + v*v, 0)/Math.max(1, nul.length)), n: nul.length };
  }
  return out;
}

if (isMainThread){
  const [DATA, OUT, NW = '4', calPrefix = 'CALS'] = process.argv.slice(2);
  if (!DATA || !OUT){ console.error('node r3-real.mjs DATA OUT [workers] [calPrefix]'); process.exit(1); }
  fs.mkdirSync(OUT, { recursive: true });
  const pairs = loadPairs(DATA, { calPrefix }), cal = calShape(pairs);
  const jobs = []; pairs.forEach((p, fi)=> !p.d.error && p.d.cols.forEach((_, j)=> jobs.push([fi, j])));
  const T0 = Date.now();
  const parts = await Promise.all(Array.from({ length: +NW }, (_, k)=> new Promise((res, rej)=>{
    const w = new Worker(new URL(import.meta.url), { workerData: { DATA, calPrefix, cal, jobs: jobs.filter((_, q)=> q % +NW === k) } });
    w.on('message', res); w.on('error', rej);
  })));
  save(path.join(OUT, 'r3-real.json'), { cal, recs: parts.flat().sort((a, b)=> a.fi - b.fi || a.j - b.j), files: pairs.map(p=> ({ name: p.name, cal: p.cal, n: p.d.cols ? p.d.cols.length : 0,
    table: p.t ? { injDates: p.t.injDates.map(Number), h2: p.t.gas.h2 ? Array.from(p.t.gas.h2) : null, o2: p.t.gas.o2 ? Array.from(p.t.gas.o2) : null, names: p.t.names } : null })) });
  console.log(`${jobs.length} chromatograms, ${((Date.now() - T0)/1000).toFixed(0)} s`);
} else {
  const pairs = loadPairs(workerData.DATA, { calPrefix: workerData.calPrefix });
  parentPort.postMessage(workerData.jobs.map(([fi, j])=> ({ fi, j, ...one(pairs[fi].d.t, pairs[fi].d.cols[j], workerData.cal) })));
}
