/* Round 3, synthetic data of known truth inside the user's whole chromatograms: in each run
   chromatogram the H2/O2 window (262–332 s) is replaced by the engine's model (H2 at a known
   area, O2 200, S310, the step) on that chromatogram's own noise from 346–416 s, and that
   stretch is blanked so that nothing downstream sees it. Each chromatogram is then treated
   alone: its clean stretches found, its noise areas computed, H2 estimated four ways.
     node r3-transplant.mjs DATA OUT [workers]
   OUT gets r3-transplant.json (per chromatogram and level; results of the user's noise:
   aggregates only leave the container). */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { integrateChromatogram, DEFAULT_METHOD } from '../../../gc-tcd.js';
import { loadPairs, rng, save } from './lib.mjs';
import { T, DELTA, draw, stretches, runTruth } from './model.mjs';
import { background, cleanOf, placements, freeNull, scanner, grid, windowIdx, threshold } from './r3-lib.mjs';

const LEVELS = [0, 2.5, 5, 10, 15, 20, 30, 50];
const K = 19;                                    // free-fit noise areas a chromatogram (the conformal 5 %)
const WI = windowIdx(T), TW = WI.map(i=> T[i]);
const NOM = DEFAULT_METHOD.windows[0].peaks[0].t, SHIFT = DEFAULT_METHOD.fit.shiftAllowance;

// The standards' H2 shape (the Calibration window's): medians over its strong H2 standards.
function calShape(pairs){
  const c = pairs.find(p=> p.cal);
  if (!c) return null;
  const fits = c.d.cols.map(y=> integrateChromatogram(c.d.t, y).windows[0]).filter(w=> w.p && w.peaks[0].area > 3000);
  if (!fits.length) return null;
  const med = a =>{ const s = a.slice().sort((x, y)=> x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h])/2; };
  return { q: [0, 1, 2, 3, 4, 5].map(i=> med(fits.map(w=> w.p[2 + i]))), delta: med(fits.map(w=> w.p[9] - w.p[1])), n: fits.length,
    spread: [0, 1, 2, 3, 4, 5].map(i=> Math.max(...fits.map(w=> w.p[2 + i])) - Math.min(...fits.map(w=> w.p[2 + i]))) };
}

function one(p, fi, j, seg, cal){
  const { t: t0, cols } = p.d, dt = t0[1] - t0[0], tr = runTruth(1000 + fi), r = rng(7919*(1000*fi + j + 1));
  const muH2 = tr.mu + 0.1*r.n(), s310 = 8 + 22*r.u(), stepH = -11.7 + 2.5*r.n(), dMuO2 = 0.07*r.n();
  const iw = Math.round((T[0] - t0[0])/dt);
  const out = { fi, j, levels: [] };
  let nullWins = null, bg0 = null;
  for (const L of LEVELS){
    const yw = draw({ h2: L, o2: 200, s310, stepH, muH2, dMuO2, truth: tr, base: seg });
    const y = Array.from(cols[j]);
    for (let i = 0; i < T.length; i++) y[iw + i] = yw[i];
    for (let i = 0; i < y.length; i++) if (t0[i] >= 340 && t0[i] <= 420) y[i] = NaN;       // the window's noise, hidden
    const c = cleanOf(t0, y);
    const w = integrateChromatogram(T, yw).windows[0];
    const bg = background(T, w.p, w.tc, 0), rw = WI.map(i=> yw[i] - bg[i]);
    const all = placements(c, T.length, 400);
    if (L === 0){ nullWins = placements(c, T.length, K); bg0 = bg; }
    // the scan estimators: H2 shaped as this chromatogram's O2 (tied), as the standards' H2
    // (cal), as the truth (oracle, a bound); each with its noise areas from many windows
    const muO = w.p[9];
    const sc = {
      tied: scanner(TW, w.p.slice(10, 16), grid(NOM - SHIFT, NOM + SHIFT, 0.05)),
      ...(cal ? { cal: scanner(TW, cal.q, grid(muO - cal.delta - 0.4, muO - cal.delta + 0.4, 0.05)) } : {}),
      oracle: scanner(TW, tr.H2, grid(muO - DELTA - 0.4, muO - DELTA + 0.4, 0.05)),
    };
    const est = {};
    for (const [k, f] of Object.entries(sc)){
      const nul = all.map(n=> f(WI.map(i=> n[i])).A);
      est[k] = { A: f(rw).A, T95: threshold(nul, 0.95), q005: threshold(nul, 0.005), sd: Math.sqrt(nul.reduce((s, v)=> s + v*v, 0)/nul.length), n: nul.length };
    }
    out.levels.push({ L, A: w.peaks[0].area, sdFormal: w.peaks[0].sd, chi2r: w.chi2r, nfev: w.nfevTotal, est, clean: c.stretches.reduce((s, q)=> s + q.i1 - q.i0, 0)*dt, nWin: all.length });
  }
  const nul = freeNull(T, bg0, nullWins, 0);
  out.free = { null: nul, T95: threshold(nul, 0.95), K: nul.length, sim: !!nullWins.simulated };
  return out;
}

if (isMainThread){
  const [DATA, OUT, NW = '4'] = process.argv.slice(2);
  if (!DATA || !OUT){ console.error('node r3-transplant.mjs DATA OUT [workers]'); process.exit(1); }
  fs.mkdirSync(OUT, { recursive: true });
  const pairs = loadPairs(DATA), cal = calShape(pairs);
  const st = stretches(pairs, { starts: [346] }), jobs = st.map(s=> [s.fi, s.j]);
  const T0 = Date.now();
  const parts = await Promise.all(Array.from({ length: +NW }, (_, k)=> new Promise((res, rej)=>{
    const w = new Worker(new URL(import.meta.url), { workerData: { DATA, cal, jobs: jobs.filter((_, q)=> q % +NW === k) } });
    w.on('message', res); w.on('error', rej);
  })));
  save(path.join(OUT, 'r3-transplant.json'), { cal, recs: parts.flat() });
  console.log(`${jobs.length} chromatograms × ${LEVELS.length} levels, ${((Date.now() - T0)/1000).toFixed(0)} s; standards' H2 shape from ${cal ? cal.n : 0} peaks`);
} else {
  const pairs = loadPairs(workerData.DATA), st = stretches(pairs, { starts: [346] });
  const out = [];
  for (const [fi, j] of workerData.jobs){
    const s = st.find(q=> q.fi === fi && q.j === j);
    out.push(one(pairs[fi], fi, j, s.seg, workerData.cal));
  }
  parentPort.postMessage(out);
}
