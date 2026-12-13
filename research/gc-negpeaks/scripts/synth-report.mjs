/* Tables of the synthetic study (synth-run.mjs's OUT/synth.json): every candidate's negatives,
   bias, RMSE and interval coverage by true area; the linear estimator's robustness; the runs'
   production.   node synth-report.mjs OUT */
import path from 'node:path';
import { load, fin, mean, sd, rms, fmt } from './lib.mjs';
import { EST, isoCum, pooled, npmle } from './estimators.mjs';

const OUT = process.argv[2];
const { recs, stretches } = load(path.join(OUT, 'synth.json'));
const STRONG = 60;                 // above it (free fit), the free fit is kept as it is
const K = 1.2;                     // sdAcf → σ: the held-shape estimate's scatter over the σ it reports (this study)
const gi = r => r.gas === 'O2' ? 1 : 0;
const truthOf = r => r.gas === 'O2' ? r.o2 : r.h2;
const free = r => r.w.peaks[gi(r)].area;
// A candidate: r → { v, lo, hi } or null (not applicable). Weak peaks only through `weak`.
const hybrid = (f, which = 'run')=> r =>{
  const l = r.lin && r.lin[which];
  if (!l) return null;
  if (free(r) >= STRONG) return { v: free(r), lo: free(r) - 1.96*r.w.peaks[gi(r)].sd, hi: free(r) + 1.96*r.w.peaks[gi(r)].sd };
  return f(l.A, K*l.sdAcf);
};
const CAND = [
  ['today: free fit, unconstrained', r=> ({ v: free(r), lo: free(r) - 1.96*r.w.peaks[gi(r)].sd, hi: free(r) + 1.96*r.w.peaks[gi(r)].sd })],
  ['B: free fit, clipped', r=> ({ v: Math.max(0, free(r)), lo: Math.max(0, free(r) - 1.96*r.w.peaks[gi(r)].sd), hi: Math.max(0, free(r) + 1.96*r.w.peaks[gi(r)].sd) })],
  ['E: held shape, unconstrained', hybrid((A, s)=> ({ v: A, lo: A - 1.96*s, hi: A + 1.96*s }))],
  ['1: held shape + NNLS', hybrid(EST.clip)],
  ['2: held shape + detection 1.645σ', hybrid(EST.thresh(1.645))],
  ['2: held shape + detection 3.29σ', hybrid(EST.thresh(3.29))],
  ['1+2: held shape, minimax (ramp 1.05σ→1.35σ)', hybrid(EST.ramp(1.05, 1.35))],
  ['3: held shape + Bayes flat, median', hybrid(EST.bayesMedian)],
  ['3: held shape + Bayes flat, mean', hybrid(EST.bayesMean)],
];
function row(R, f){
  const X = R.map(r=> [r, f(r)]).filter(([, v])=> v && fin(v.v));
  const e = X.map(([r, v])=> v.v - truthOf(r));
  return { n: X.length, neg: X.filter(([, v])=> v.v < 0).length/X.length, bias: mean(e), rmse: rms(e),
    cov: X.filter(([r, v])=> truthOf(r) >= v.lo - 1e-9 && truthOf(r) <= v.hi + 1e-9).length/X.length };
}
const pct = v => fin(v) ? (100*v).toFixed(0) + ' %' : '—';
const by = (sc, extra = ()=> true)=> recs.filter(r=> r.sc === sc && !r.strong && extra(r));
const levels = R => [...new Set(R.map(truthOf))].sort((a, b)=> a - b);

console.log(`# Synthetic study (${recs.length} fits; ${stretches} real noise stretches)\n`);
function table(title, R, cands = CAND){
  const L = levels(R);
  console.log(`## ${title}\n\nBias (mean − truth) / RMSE, area units; negatives; 95 % coverage of the interval it reports.\n`);
  console.log(`| candidate | ${L.map(l=> `true ${l}`).join(' | ')} | negatives | coverage @0 | coverage @${L[Math.min(2, L.length - 1)]} |`);
  console.log(`|---|${L.map(()=> '---:').join('|')}|---:|---:|---:|`);
  for (const [name, f] of cands){
    const rs = L.map(l=> row(R.filter(r=> truthOf(r) === l), f));
    if (!rs[0].n) continue;
    const all = row(R, f);
    console.log(`| ${name} | ${rs.map(x=> `${fmt(x.bias, 2)} / ${fmt(x.rmse, 1)}`).join(' | ')} | ${pct(all.neg)} | ${pct(rs[0].cov)} | ${pct(rs[Math.min(2, rs.length - 1)].cov)} |`);
  }
  console.log('');
}
table('H₂ beside O₂ 200, real noise (scenario H)', by('H'));
table('H₂, real noise × 2 (N2)', by('N2'));
table('H₂, white noise σ 1.55 (W)', by('W'));
table('H₂ beside O₂ 50 000 (BO)', by('BO'));
table('O₂ beside H₂ 0 (O)', by('O'));
table('O₂ beside H₂ 20 000 (OH)', by('OH'));
table('H₂, μ drifting 0.3 s from injection to injection (D)', by('D'));

// The linear estimator itself: its scatter against the σ it reports, by where shape and mu come from.
console.log('## The held-shape estimate, unconstrained: bias, its scatter and the σ it reports (sdAcf; sdWhite the engine\'s white-noise σ)\n');
console.log('| scenario | held from | true | bias | scatter (sd) | mean sdAcf | mean sdWhite | scatter / sdAcf | |A−truth| ≤ 1.96·1.2·sdAcf |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|');
for (const sc of ['H', 'D', 'N2', 'W', 'BO', 'O', 'OH']) for (const which of ['oracle', 'run', 'runMed', 'ref']){
  const R = by(sc, r=> r.lin && r.lin[which]);
  for (const l of levels(R)){
    if (![0, 10, 25].includes(l)) continue;
    const X = R.filter(r=> truthOf(r) === l), A = X.map(r=> r.lin[which].A), s = X.map(r=> r.lin[which].sdAcf);
    const cov = X.filter(r=> Math.abs(r.lin[which].A - l) <= 1.96*K*r.lin[which].sdAcf).length/X.length;
    console.log(`| ${sc} | ${which} | ${l} | ${fmt(mean(A) - l, 2)} | ${fmt(sd(A), 2)} | ${fmt(mean(s), 2)} | ${fmt(mean(X.map(r=> r.lin[which].sdWhite)), 2)} | ${fmt(sd(A)/mean(s), 2)} | ${pct(cov)} |`);
  }
}
console.log('');

// 5. At the source: the free fit with mu held closer to its start.
console.log('## 5. The free fit with μ held within ±1.5 s (today), ±0.6 s, ±0.3 s: H₂, real noise\n');
console.log('| μ range | true | negatives | bias | RMSE | clipped: bias | fits restarted | mean evaluations |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|');
for (const [sc, lab] of [['H', '±1.5 s'], ['M6', '±0.6 s'], ['M3', '±0.3 s']]){
  const R = by(sc, r=> sc !== 'H' || r.si % 2 === 0);
  for (const l of [0, 5, 10, 25]){
    const X = R.filter(r=> r.h2 === l), A = X.map(free);
    console.log(`| ${lab} | ${l} | ${pct(A.filter(a=> a < 0).length/A.length)} | ${fmt(mean(A) - l, 2)} | ${fmt(rms(A.map(a=> a - l)), 2)} | ${fmt(mean(A.map(a=> Math.max(0, a))) - l, 2)} | ${pct(X.filter(r=> r.w.restarted).length/X.length)} | ${fmt(mean(X.map(r=> r.w.nfev)), 0)} |`);
  }
}
console.log('');

/* 4. Runs: each noise file's injections in order (one stretch start: a run), a true profile
   drawn from the levels, an injection every 0.5 h; the production (trapezoids) against the
   truth's. */
const H = by('H');
const PROFILES = {
  blank: n => Array(n).fill(0),
  low: n => Array.from({ length: n }, (_, i)=> i < 4 ? 0 : [2.5, 5, 10][Math.min(i - 4, 2)]),
  mid: n => Array.from({ length: n }, (_, i)=> i < 4 ? 0 : [5, 10, 15, 25][Math.min(i - 4, 3)]),
  decay: n => Array.from({ length: n }, (_, i)=> [50, 25, 15, 10, 5, 2.5][i] ?? 0),
};
const trap = (v, t)=>{ let s = 0; for (let i = 1; i < v.length; i++) s += 0.5*(v[i] + v[i - 1])*(t[i] - t[i - 1]); return s; };
const heldA = r => free(r) >= STRONG ? free(r) : r.lin.run.A;
const sOf = r => free(r) >= STRONG ? r.w.peaks[0].sd : K*r.lin.run.sdAcf;
// Run-level candidates: (injections, hours) → { v: per injection (≥ 0) or null, lo, hi, total }
const each = f => X =>{ const r = X.map(q=> hybrid(f)(q)); return { v: r.map(x=> x.v), lo: r.map(x=> x.lo), hi: r.map(x=> x.hi) }; };
const RUNC = [
  ['today: free fit, unconstrained', X=> ({ v: X.map(free) })],
  ['B: free fit, clipped', X=> ({ v: X.map(r=> Math.max(0, free(r))) })],
  ['E: held shape, unconstrained', X=> ({ v: X.map(heldA) })],
  ['1: held shape + NNLS', each(EST.clip)],
  ['2: held shape + detection 1.645σ', each(EST.thresh(1.645))],
  ['1+2: held shape, minimax ramp', each(EST.ramp(1.05, 1.35))],
  ['3: held shape + Bayes flat, median', each(EST.bayesMedian)],
  ['4: isotonic cumulative production (of E): a total only', (X, t)=> ({ v: null, total: isoCum(X.map(heldA), t).total })],
  ['4: pooled below-detection stretches (of E)', X=> ({ v: pooled(X.map(heldA), X.map(sOf)) })],
  ['1+4: empirical Bayes over the run (of E), weak ones', X=>{
    const eb = npmle(X.map(heldA), X.map(sOf));
    return { v: X.map((r, i)=> free(r) >= STRONG ? free(r) : eb[i].v), lo: X.map((r, i)=> free(r) >= STRONG ? free(r) - 1.96*sOf(r) : eb[i].lo), hi: X.map((r, i)=> free(r) >= STRONG ? free(r) + 1.96*sOf(r) : eb[i].hi) };
  }],
];
const runs = [];
for (const half of [0, 1]) for (const fi of [...new Set(H.map(r=> r.fi))]){
  const sis = [...new Set(H.filter(r=> r.fi === fi).map(r=> r.si))].sort((a, b)=> a - b);
  runs.push({ fi, sis: sis.filter((_, q)=> q % 2 === half) });
}
const bySi = new Map(H.map(r=> [`${r.si}|${r.h2}`, r]));
const nInj = runs.map(r=> r.sis.length);
console.log('## 4. Runs: the production over a run (trapezoids, an injection every 0.5 h), bias against the truth\n');
console.log(`${runs.length} runs (each noise file's stretches in order, alternate ones: two runs a file; ${Math.min(...nInj)}–${Math.max(...nInj)} injections). Profiles: blank (all 0), low (4 at 0, then 2.5, 5, then 10), mid (4 at 0, then 5, 10, 15, then 25), decay (50, 25, 15, 10, 5, 2.5, then 0). Bias of the production in area·h (in brackets, % of the true production; RMSE over the runs); then, per injection inside the runs, at true 0 and at true 10: bias / RMSE and the interval's coverage.\n`);
console.log(`| candidate | ${Object.keys(PROFILES).map(p=> `${p}`).join(' | ')} | per injection @0 | @10 | coverage @0 / @10 | negatives |`);
console.log(`|---|${Object.keys(PROFILES).map(()=> '---:').join('|')}|---:|---:|---:|---:|`);
for (const [name, f] of RUNC){
  let negs = 0, tot = 0;
  const inj = { 0: [], 10: [] };
  const cells = Object.values(PROFILES).map(prof=>{
    const e = [], truths = [];
    for (const run of runs){
      const tv = prof(run.sis.length), t = tv.map((_, i)=> 0.5*i);
      const X = run.sis.map((si, i)=> bySi.get(`${si}|${tv[i]}`));
      if (X.some(r=> !r || !r.lin || !r.lin.run)) continue;
      const o = f(X, t), total = o.v ? trap(o.v, t) : o.total;
      if (o.v){
        negs += o.v.filter(x=> x < 0).length; tot += o.v.length;
        o.v.forEach((v, i)=>{ if (tv[i] in inj) inj[tv[i]].push({ e: v - tv[i], c: o.lo ? (tv[i] >= o.lo[i] - 1e-9 && tv[i] <= o.hi[i] + 1e-9) : null }); });
      }
      const truth = trap(tv, t);
      e.push(total - truth); truths.push(truth);
    }
    const m = mean(truths);
    return `${fmt(mean(e), 1)}${m > 0 ? ` (${fmt(100*mean(e)/m, 1)} %)` : ''}; ${fmt(rms(e), 1)}`;
  });
  const pi = l => inj[l].length ? `${fmt(mean(inj[l].map(x=> x.e)), 2)} / ${fmt(rms(inj[l].map(x=> x.e)), 1)}` : '—';
  const cv = l => inj[l].length && inj[l][0].c != null ? pct(inj[l].filter(x=> x.c).length/inj[l].length) : '—';
  console.log(`| ${name} | ${cells.join(' | ')} | ${pi(0)} | ${pi(10)} | ${cv(0)} / ${cv(10)} | ${tot ? pct(negs/tot) : '—'} |`);
}
console.log('');
// cost
console.log('## Cost of the free fits (the held-shape step is one linear solve: no evaluation)\n');
for (const sc of ['H', 'M6', 'M3']){
  const R = by(sc);
  console.log(`- ${sc}: ${R.length} fits, mean evaluations ${fmt(mean(R.map(r=> r.w.nfev)), 1)}, restarted ${pct(R.filter(r=> r.w.restarted).length/R.length)}, not converged ${R.filter(r=> !r.w.ok).length}, mean ${fmt(mean(R.map(r=> r.ms)), 0)} ms a fit`);
}
