/* Round 3, other setups, wholly synthetic (no user data): whole chromatograms of 1400 s with
   a drifting baseline, coloured noise and a dozen peaks of other gases at random places and
   widths, the H2/O2 window where a setup puts it (the standard place; 60 s later and 1.5×
   wider; 40 s earlier and 0.7× as wide), H2 at a known area. Each chromatogram alone: its
   clean stretches found, the noise sd there against the truth, how many of their points sit on
   a peak, its noise areas, H2 estimated free (the engine) and by the scans.
     node r3-setups.mjs OUT [workers] [reps]                     → OUT/r3-setups.json */
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import { integrateChromatogram, DEFAULT_METHOD, peakShape, physical, step } from '../../../gc-tcd.js';
import { rng, save } from './lib.mjs';
import { REF } from './model.mjs';
import { background, cleanOf, placements, freeNull, scanner, grid, windowIdx, threshold } from './r3-lib.mjs';
import { noiseModel } from './r3-clean.mjs';

const SETUPS = { std: { shift: 0, scale: 1 }, late: { shift: 60, scale: 1.5 }, early: { shift: -40, scale: 0.7 } };
const NOISES = { white: { phi: 0, ma: 1, sd: 1.5 }, smooth: { phi: 0, ma: 5, sd: 3 }, ar: { phi: 0.85, ma: 1, sd: 3 }, wander: { phi: 0.97, ma: 3, sd: 3 } };
const LEVELS = [0, 10, 25];
const DT = 0.2, N = 7001, TT = Array.from({ length: N }, (_, i)=> +(i*DT).toFixed(1));
const K = 19;

// A setup's method: the window and its peaks moved and widened as the setup's are.
function methodOf(su){
  const m = structuredClone(DEFAULT_METHOD), w = m.windows[0], c = 297;
  const at = t => +(c + su.shift + (t - c)*su.scale).toFixed(2);
  w.from = at(w.from); w.to = at(w.to);
  w.peaks.forEach(p=>{ p.t = at(p.t); });
  w.steps.forEach(s=>{ s.from = at(s.from); s.to = at(s.to); s.prior = { ...s.prior, t0: at(s.prior.t0), t0Sd: s.prior.t0Sd*su.scale }; });
  return m;
}
// A peak's internal shape widened by `scale` (sigma and the tails alike).
const widen = (q, scale)=> [q[0] + Math.log(scale), ...q.slice(1)];

function chromatogram(seed, su, nz, h2, o2){
  const r = rng(seed), at = t => 297 + su.shift + (t - 297)*su.scale;
  // baseline: a line and three slow waves
  const waves = [0, 1, 2].map(()=> ({ a: 2 + 10*r.u(), P: 300 + 1200*r.u(), ph: 2*Math.PI*r.u() })), b0 = -4500, sl = (r.u() - 0.5)*0.02;
  const y = TT.map(t=> b0 + sl*t + waves.reduce((s, w)=> s + w.a*Math.sin(2*Math.PI*t/w.P + w.ph), 0));
  // coloured noise: white, moving-averaged, then AR(1); scaled to the setup's sd
  const e = Array.from({ length: N + 50 }, ()=> r.n()), m = [];
  for (let i = 0; i < N + 50; i++){ let s = 0; for (let q = 0; q < nz.ma; q++) s += e[Math.max(0, i - q)]; m.push(s/Math.sqrt(nz.ma)); }
  let prev = 0; const z = m.map(v=> (prev = nz.phi*prev + Math.sqrt(1 - nz.phi*nz.phi)*v));
  for (let i = 0; i < N; i++) y[i] += nz.sd*z[i + 50];
  // other gases' peaks, kept away from the window
  const peaks = [], wa = at(262), wb = at(340);
  while (peaks.length < 12){
    const t = 15 + 1370*r.u();
    if (t > wa - 15 && t < wb + 15) continue;
    const sig = 0.3 + 5*r.u()**2, A = Math.exp(Math.log(50) + (Math.log(50000) - Math.log(50))*r.u());
    peaks.push({ t, sig, A, q: [Math.log(sig), (r.u() - 0.5), 0.3*r.u(), Math.log(0.5 + 2*r.u()), Math.log(2 + 6*r.u()), 0.1*r.u()] });
  }
  const sig = new Float64Array(N);                 // the peaks alone, no baseline, no noise
  for (const p of peaks){ const c = peakShape(TT, physical([p.A, p.t, ...p.q])); for (let i = 0; i < N; i++){ y[i] += c[i]; sig[i] += c[i]; } }
  // the H2/O2 window
  const tr = { H2: widen(REF.H2.q, su.scale), O2: widen(REF.O2.q, su.scale), S310: widen(REF.S310.q, su.scale) };
  const muH = at(REF.H2.mu) + 0.1*r.n(), muO = at(REF.O2.mu) + 0.1*r.n();
  for (const [A, mu, q] of [[h2, muH, tr.H2], [o2, muO, tr.O2], [17.5, at(REF.S310.mu), tr.S310]]){ const c = peakShape(TT, physical([A, mu, ...q])); for (let i = 0; i < N; i++){ y[i] += c[i]; sig[i] += c[i]; } }
  for (let i = 0; i < N; i++){ const s = step(TT[i], -11.7, at(305.4), 0.61*su.scale); y[i] += s; sig[i] += s - (TT[i] > at(305.4) ? -11.7 : 0); }
  return { y, tr, muH, muO, sig };
}

function one(job){
  const su = SETUPS[job.setup], nz = NOISES[job.noise], M = methodOf(su), win = M.windows[0];
  const T = TT.filter(t=> t >= win.from - 6*su.scale && t <= win.to + 6*su.scale), i0 = TT.indexOf(T[0]);
  const WI = windowIdx(T, win), TW = WI.map(i=> T[i]);
  const out = { ...job, levels: [] };
  for (const L of LEVELS){
    const { y, tr, sig } = chromatogram(job.seed, su, nz, L, job.o2);
    const c = cleanOf(TT, job.bad ? y.map((v, i)=> TT[i] > 520 && TT[i] < 1300 ? NaN : v) : y, job.bad === 'loose' ? { k: 12, lo: 0.3, hi: 3, slopeMax: 5 } : undefined);
    // the clean points where a peak (or the step) still adds more than half the noise's sd
    const sel = c.stretches.flatMap(s=> Array.from({ length: s.i1 - s.i0 }, (_, q)=> Math.round(c.t[s.i0 + q]/DT)));
    const onPeak = sel.filter(i=> Math.abs(sig[i]) > 0.5*nz.sd).length;
    const nm = noiseModel(c.t, c.y, c.stretches, 0);
    const yw = T.map((_, i)=> y[i0 + i]);
    const w = integrateChromatogram(T, yw, M).windows[0];
    const lv = { L, A: w.peaks[0].area, clean: sel.length*DT, onPeak: onPeak*DT, nStretch: c.stretches.length, sdFound: nm.sd, sdTrue: nz.sd };
    if (w.p){
      const bg = background(T, w.p, w.tc, 0), rw = WI.map(i=> yw[i] - bg[i]), all = placements(c, T.length, 400);
      const nomH = win.peaks[0].t, sh = M.fit.shiftAllowance, dOH = (REF.O2.mu - REF.H2.mu)*su.scale;
      const sc = { ...(w.peaks[1].area >= 45 ? { tied: scanner(TW, w.p.slice(10, 16), grid(nomH - sh, nomH + sh, 0.05)) } : {}),
        oracle: scanner(TW, tr.H2, grid(w.p[9] - dOH - 0.4*su.scale, w.p[9] - dOH + 0.4*su.scale, 0.05)) };
      lv.est = {};
      for (const [k, f] of Object.entries(sc)){
        const nul = all.map(n=> f(WI.map(i=> n[i])).A);
        lv.est[k] = { A: f(rw).A, T95: threshold(nul, 0.95), sd: Math.sqrt(nul.reduce((s, v)=> s + v*v, 0)/Math.max(nul.length, 1)), n: nul.length };
      }
      if (L === 0){
        const wins = placements(c, T.length, K), nul = freeNull(T, bg, wins, 0, M);
        out.free = { null: nul, T95: threshold(nul, 0.95), K: nul.length, sim: !!wins.simulated };
      }
    }
    out.levels.push(lv);
  }
  return out;
}

if (isMainThread){
  const [OUT, NW = '4', REPS = '12'] = process.argv.slice(2);
  if (!OUT){ console.error('node r3-setups.mjs OUT [workers] [reps]'); process.exit(1); }
  fs.mkdirSync(OUT, { recursive: true });
  const jobs = [];
  let seed = 1;
  for (const setup of Object.keys(SETUPS)) for (const noise of Object.keys(NOISES)) for (let r = 0; r < +REPS; r++) jobs.push({ setup, noise, o2: 200, seed: seed++ });
  for (let r = 0; r < +REPS; r++) jobs.push({ setup: 'std', noise: 'smooth', o2: 10, seed: seed++, tag: 'weak O2' });
  for (const bad of ['loose', 'short']) for (let r = 0; r < +REPS; r++) jobs.push({ setup: 'std', noise: 'smooth', o2: 200, seed: seed++, bad });
  const T0 = Date.now();
  const parts = await Promise.all(Array.from({ length: +NW }, (_, k)=> new Promise((res, rej)=>{
    const w = new Worker(new URL(import.meta.url), { workerData: { jobs: jobs.filter((_, q)=> q % +NW === k) } });
    w.on('message', res); w.on('error', rej);
  })));
  save(path.join(OUT, 'r3-setups.json'), { recs: parts.flat() });
  console.log(`${jobs.length} chromatograms × ${LEVELS.length} levels, ${((Date.now() - T0)/1000).toFixed(0)} s`);
} else parentPort.postMessage(workerData.jobs.map(one));
