/* H's solver against R's on synthetic free fits made to strain the normal equations (no user
   data: chromatograms drawn from the app's own peak shape and step, as tests/gctcd-engine.test.mjs
   draws them, with white noise of a seeded generator):
     node solver-stress.mjs SCRATCH [--seeds=12] [--cands=SPEC;…]
   (SCRATCH: a folder for the engines' modules.) Each scenario's chromatograms are integrated by R
   (gc-p2d-speed's engine, R's spec), by three of R's twins (the start × (1 + 1e−9, 1e−7, 1e−5), as
   gate.mjs's: R's own scatter, the yardstick) and by each candidate (gc-fast-solver's engine: H,
   F = H + robF6, G = H + robF5 by default), the free fit alone, as the app makes it. On each: R's cost of each fit on its own points (the same windowProblem: H
   changes the solver only), the areas against R's in units of R's sd, the passes' evaluations,
   failures; for H, how often fb hands an iteration to svdThin; and, on a sample of R's own
   trust-region matrices (its trace), the equilibrated cond(J), the pivots' spread and H's step's
   error against svdThin's where fb stays silent. Prints aggregates only. */
import path from 'node:path';
import * as G from '../../../gc-tcd.js';
import { engine as solver } from '../../gc-fast-solver/scripts/engine.mjs';
import { engine as p2dSpeed } from '../../gc-p2d-speed/scripts/engine.mjs';
import { methodAt } from '../../gc-p2d-speed/scripts/jobs.mjs';
import { arg, positional, rng, quant, R_SPEC } from '../../gc-fast/scripts/lib.mjs';
import { judgeMatrix } from './solver-lib.mjs';

const [SCR] = positional(), SEEDS = Number(arg('seeds', 12)), dir = path.join(SCR || '.', 'engines');
if (!SCR){ console.error('node solver-stress.mjs SCRATCH [--seeds=12] [--cands=SPEC;…]'); process.exit(1); }
const CANDS = arg('cands', 'cholF,eq,fb,noLastJ,sdChol;cholF,eq,fb,robF6,noLastJ,sdChol;cholF,eq,fb,robF5,noLastJ,sdChol').split(';').filter(Boolean);
const g = v => Number.isFinite(v) ? (v === 0 ? '0' : Math.abs(v) < 0.01 || Math.abs(v) >= 1e4 ? v.toExponential(1) : v.toFixed(2)) : '—';
// the app's shape (v626) and step: a peak { A, mu, sigma, dmu, fc, tau1, tau2, w2 }
const shape = (A, mu, o = {})=> ({ A, mu, sigma: 0.5, dmu: 0.35, fc: 0.25, tau1: 0.7, tau2: 4.0, w2: 0.06, ...o });
function chrom({ h2 = 2000, o2 = 800, s310 = 300, stepH = -12, noise = 1, muH = 287.0, muO = 302.0, sh = {}, spikes = [], glitch = null, slope = 0.8 }, seed){
  const t = [], y = [], z = rng(seed);
  for (let i = 250*5; i <= 340*5; i++) t.push(i*2/10);
  const P = [shape(h2, muH, sh), shape(o2, muO, sh), shape(s310, 310.1)].map(p=> G.peakShape(t, p));
  t.forEach((ti, i)=> y.push(-5000 + slope*(ti - 297) + G.step(ti, stepH, 305.6, 0.8) + P[0][i] + P[1][i] + P[2][i] + noise*z.n()));
  for (const s of spikes) y[t.indexOf(s)] += 150*noise;
  if (glitch) t.forEach((ti, i)=>{ if (Math.abs(ti - glitch) < 0.4) y[i] += 40*noise; });
  return { t, y };
}
const SCEN = [
  ['base: H₂ 2000, O₂ 800', {}],
  ['low SNR: H₂ 10, O₂ 5', { h2: 10, o2: 5 }],
  ['near the threshold: H₂ 3, O₂ 2', { h2: 3, o2: 2 }],
  ['blank: H₂ 0, O₂ 0', { h2: 0, o2: 0 }],
  ['range 1e5: H₂ 2e5, O₂ 2', { h2: 2e5, o2: 2 }],
  ['range 1e5: H₂ 2, O₂ 2e5', { h2: 2, o2: 2e5 }],
  ['overlap: wide peaks (σ 2, τ₂ 12) 12 s apart', { sh: { sigma: 2, tau2: 12 }, muH: 288.6, muO: 300.9 }],
  ['bounds: S310 −300, H₂ beyond its allowance', { s310: -300, muH: 289.3 }],
  ['collapsed shape: no tail, no second Gaussian', { sh: { fc: 0, tau1: 0.05, tau2: 0.2, w2: 0 } }],
  ['glitches: three spikes and a broad one', { spikes: [285, 299, 315], glitch: 292 }],
  ['big step: −200', { stepH: -200 }],
];
// R, its twins (gate.mjs's nudge, nudge7, nudge5: the start × (1 + 1e−9, 1e−7, 1e−5)), the candidates
const R = await p2dSpeed(R_SPEC, dir), TWS = [], Cs = [], NAMES = { 'cholF,eq,fb,noLastJ,sdChol': 'H', 'cholF,eq,fb,robF6,noLastJ,sdChol': 'F = H + robF6', 'cholF,eq,fb,robF5,noLastJ,sdChol': 'G = H + robF5' };
for (const [t, k] of [['nudge', 9], ['nudge7', 7], ['nudge5', 5]]) TWS.push({ name: `R, start × (1 + 1e−${k})`, en: await p2dSpeed(`${R_SPEC},${t}`, dir), twin: true });
for (const s of CANDS) Cs.push({ name: NAMES[s] || s, en: await solver(`${R_SPEC},${s}`, dir) });
const ENG = [{ name: 'R', en: R }, ...TWS, ...Cs];
const mOf = en => methodAt(en, 1);
// R's cost of a fit's vector on its own points (R's windowProblem)
function costR(t, y, w){
  const m = mOf(R), P = R.E.windowProblem(t, y, m.windows[0], R.E.fitDefaults(m.fit), w.excluded);
  if (P.x0.length !== w.p.length) return NaN;
  const r = P.residuals(Float64Array.from(w.p));
  let s = 0;
  for (let i = 0; i < r.length; i++) s += r[i]*r[i];
  return 0.5*s;
}
const fitBy = (en, c)=>{ try { const w = en.E.integrateChromatogram(c.t, c.y, mOf(en), null).windows[0]; return w && w.p ? w : null; } catch { return null; } };
// R's trust-region matrices (every 4th), for the linear algebra on them
const SV = await solver(`${R_SPEC},port`, dir), K = SV.E.LACHECK, ST = SV.E.SOLVER_STATS;
const HS = Cs[0].en.E.SOLVER_STATS;
console.log(`${SCEN.length} scenarios × ${SEEDS} seeds; each fit against R's on the same points: Δcost (R's cost), |ΔA| / R's sd\n`);
console.log(`| scenario | engine | fits (failed) | better / worse by > 1e−6 of the cost | worse / better by > 1 | largest Δcost | worse beyond R's twins' scatter (\\|ΔA\\| beyond it, H₂, O₂) | H₂: \\|ΔA\\|/sd median [max] | O₂ | evaluations × R's |`);
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|');
const LA = [];
for (const [label, o] of SCEN){
  const cs = Array.from({ length: SEEDS }, (_, k)=> chrom(o, 1000 + 37*k)), base = cs.map(c=> fitBy(R, c));
  const ref = base.map((w, k)=> w ? { w, cost: costR(cs[k].t, cs[k].y, w) } : null);
  HS.on = true; HS.fallback = 0; HS.nla = 0;
  // R's twins' scatter on each chromatogram: their largest |Δcost| and |ΔA| (by gas) against R
  const sc = cs.map(()=> ({ cost: 0, A: [0, 0] }));
  for (const { name, en, twin } of ENG.slice(1)){
    let n = 0, fail = 0, better = 0, worse = 0, big = 0, bigB = 0, maxD = -Infinity, ev = 0, ev0 = 0;
    const dA = [[], []], beyond = [0, 0, 0];
    cs.forEach((c, k)=>{
      const w = fitBy(en, c);
      if (!w){ fail++; return; }
      if (!ref[k] || JSON.stringify([w.spikes, w.excluded]) !== JSON.stringify([ref[k].w.spikes, ref[k].w.excluded])) return;
      n++;
      const d = costR(c.t, c.y, w) - ref[k].cost, a = [0, 1].map(q=> Math.abs(w.peaks[q].area - ref[k].w.peaks[q].area));
      if (twin){ sc[k].cost = Math.max(sc[k].cost, Math.abs(d)); a.forEach((v, q)=>{ sc[k].A[q] = Math.max(sc[k].A[q], v); }); }
      else { beyond[0] += d > Math.max(sc[k].cost, 1e-6*ref[k].cost); a.forEach((v, q)=>{ beyond[q + 1] += v > Math.max(sc[k].A[q], 1e-6*Math.abs(ref[k].w.peaks[q].area)); }); }
      better += d < -1e-6*ref[k].cost; worse += d > 1e-6*ref[k].cost; big += d > 1; bigB += d < -1; maxD = Math.max(maxD, d);
      [0, 1].forEach(q=>{ const s = ref[k].w.peaks[q].sd; if (s > 0) dA[q].push(Math.abs(w.peaks[q].area - ref[k].w.peaks[q].area)/s); });
      ev += w.nfevTotal; ev0 += ref[k].w.nfevTotal;
    });
    console.log(`| ${label} | ${name} | ${n} (${fail}) | ${better} / ${worse} | ${big} / ${bigB} | ${g(maxD)} | ${twin ? '—' : `${beyond[0]} (${beyond[1]}, ${beyond[2]})`} | ${g(quant(dA[0], 0.5))} [${g(Math.max(0, ...dA[0]))}] | ${g(quant(dA[1], 0.5))} [${g(Math.max(0, ...dA[1]))}] | ×${g(ev/ev0)} |`);
  }
  const fbShare = HS.nla ? HS.fallback/HS.nla : NaN;
  HS.on = false;
  // R's own matrices on this scenario: every 4th of the trust-region loop's
  ST.on = true; ST.nla = 0; ST.trace = { every: 4, max: 400, list: [] };
  for (const c of cs) fitBy({ E: SV.E, method: SV.method }, c);
  ST.on = false;
  const mats = ST.trace.list.map(t=> judgeMatrix(K, t));
  LA.push({ label, fbShare, mats });
}
console.log(`\nR's trust-region matrices (every 4th iteration) by scenario: the equilibrated cond(J), how often fb fires on them, H's Gauss–Newton step and boundary step (Δ a tenth of the former's norm) against svdThin's where it is silent (the larger error); and the share of H's own iterations fb handed to svdThin\n`);
console.log('| scenario | matrices | cond: median [90 %, max] | in 1e5–1e7 | fb fires | silent: step error median [max] | silent and off by > 1e−6 | H\'s iterations to svdThin |\n|---|---:|---:|---:|---:|---:|---:|---:|');
for (const { label, fbShare, mats } of LA){
  const c = mats.map(x=> x.condEq), s = mats.filter(x=> !x.fb), err = s.map(x=> Math.max(Number.isFinite(x.eGN) ? x.eGN : 0, x.eTR));
  console.log(`| ${label} | ${mats.length} | ${g(quant(c, 0.5))} [${g(quant(c, 0.9))}, ${g(Math.max(...c))}] | ${c.filter(v=> v >= 1e5 && v < 1e7).length} | ${mats.length - s.length} | ${g(quant(err, 0.5))} [${g(Math.max(0, ...err))}] | ${err.filter(v=> v > 1e-6).length} | ${g(100*fbShare)} % |`);
}
process.exit(0);
