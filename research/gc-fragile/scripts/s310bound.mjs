/* The plain bound S310 ≥ 0 in every fit (README §4.3 (i)): do the reported run areas it moves go
   to better fits or worse? Two full integrations (run.mjs without --free), A the engine's and B
   the bound's, decided as the app decides them (decideSeries); for each run chromatogram and gas
   whose reported area moves by ≥ 0.1 of its sd, the window shown for it in each (the free fit, or
   the refit with the gases not detected held at 0):
   - its cost and χ²ᵣ in A and in B, where the same window (free or the same refit) on the same
     points is shown in both (the bound changes no cost: S310 ≥ 0 is a part of the same space);
   - how far its area is from the best known minimum's, in that fit's sd: for a free fit, the
     lowest cost of every free-fit run in OUT (constraints.mjs's best known); for a refit, of
     every full integration in OUT (their refits of the same gases on the same points);
   - the decisions it changes, with the free areas and thresholds behind them;
   - why it makes the standards more fragile: the free fits' fragility (f0 and f-bound against
     their seven twins), the standards fragile under one and not the other, S310 at their fits
     (how far the bound is), the robust pass at its cap, the twins' cost either way.
     node s310bound.mjs OUT A B
   Prints aggregates, file and injection names only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { decideSeries } from '../../../gc-tcd.js';
import { load, flat, fragility, costUnder, bestKnown, todayRuns, e, med } from './lib.mjs';
import { engine } from './engine.mjs';

const [OUT, A, B] = process.argv.slice(2);
const { E, method } = await engine('', path.join(OUT, 'engines'));
const cost = costUnder(E, method, v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin'))));
const free = todayRuns(OUT);
const BK = bestKnown(OUT, free, cost), F0 = flat(load(OUT, 'f0'));
const fulls = fs.readdirSync(OUT).filter(f=> /^(core|full-.*)\.bin$/.test(f)).map(f=> f.slice(0, -4));
const runA = load(OUT, A), runB = load(OUT, B), dA = runA.map(f=> decideSeries(f.results)), dB = runB.map(f=> decideSeries(f.results));
const pts = w => JSON.stringify([w.spikes, w.excluded]);
// the best refit of the gases `held` of chromatogram (fi, j) on w's points, over every full integration
const heldBest = {};
for (const tag of fulls) load(OUT, tag).forEach((f, fi)=> f.results.forEach((r, j)=>{
  for (const [key, w] of Object.entries((r && r.held && r.held[0]) || {})){ const k = `${fi}|${j}|${key}|${pts(w)}`; if (!heldBest[k] || w.cost < heldBest[k].cost) heldBest[k] = w; }
}));
const idx = {};
F0.forEach((x, i)=> { idx[`${x.file}|${x.j}`] = i; });
// the window shown in a decided result, and its kind: 'free', or the gases held at 0
const shown = d =>{ const w = d.windows[0]; return { w, kind: w.held ? w.held.join(' ') : 'free' }; };
const bestOf = (fi, j, s)=> s.kind === 'free' ? BK.of(idx[`${runA[fi].name}|${j}`], s.w).w : heldBest[`${fi}|${j}|${s.kind}|${pts(s.w)}`];
const K = { h2: 0, o2: 1 };
const rows = [];
runA.forEach((f, fi)=>{
  if (/^CALS/i.test(f.name)) return;
  f.results.forEach((r, j)=>{
    for (const g of ['h2', 'o2']){
      const x = dA[fi][j].gases[g], y = dB[fi][j].gases[g];
      if (!(x.sd > 0) || Math.abs(y.area - x.area)/x.sd < 0.1) continue;
      const a = shown(dA[fi][j]), b = shown(dB[fi][j]), same = a.kind === b.kind && pts(a.w) === pts(b.w);
      const off = s =>{ const bw = bestOf(fi, j, s); return bw ? Math.abs(s.w.peaks[K[g]].area - bw.peaks[K[g]].area)/bw.peaks[K[g]].sd : NaN; };
      rows.push({ file: f.name, j, g, dz: (y.area - x.area)/x.sd, a, b, same, dcost: same ? b.w.cost - a.w.cost : NaN, offA: off(a), offB: off(b),
        dec: x.det !== y.det, x, y, s310: [a.w.peaks[2].area, b.w.peaks[2].area] });
    }
  });
});
const G = { h2: 'H₂', o2: 'O₂' };
console.log(`# The bound S310 ≥ 0 (${B}) against the engine (${A}): the reported run areas moved by ≥ 0.1 sd\n`);
console.log('| gas | moved ≥ 0.1 sd (≥ 1 sd) | the same window on the same points | of them: cost lower / higher in B (Σ) | χ²ᵣ: median change | closer to the best known\'s area / farther | the best known\'s area: A within 0.1 sd, B within 0.1 sd | S310 < 0 in A |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|');
for (const g of ['h2', 'o2', 'all', 'pos']){
  const R = rows.filter(v=> g === 'all' || v.g === g || (g === 'pos' && v.s310[0] >= 0)), S = R.filter(v=> v.same);
  console.log(`| ${G[g] || (g === 'all' ? 'both' : 'both, S310 ≥ 0 in A')} | ${R.length} (${R.filter(v=> Math.abs(v.dz) >= 1).length}) | ${S.length} | ${S.filter(v=> v.dcost < -1e-6).length} / ${S.filter(v=> v.dcost > 1e-6).length} (${e(S.reduce((q, v)=> q + v.dcost, 0), 1)}) | ${e(100*med(S.map(v=> v.b.w.chi2r/v.a.w.chi2r - 1)), 3)} % | ${R.filter(v=> v.offB < v.offA).length} / ${R.filter(v=> v.offB > v.offA).length} | ${R.filter(v=> v.offA < 0.1).length}, ${R.filter(v=> v.offB < 0.1).length} | ${R.filter(v=> v.s310[0] < 0).length} |`);
}
console.log('\n## The moves of ≥ 1 sd and the decisions changed\n');
console.log('| file | # | gas | Δ/sd | window A → B | cost B − A | χ²ᵣ A → B | from the best known (sd): A → B | S310 A → B | decision: free area / T, A → B |');
console.log('|---|---:|---|---:|---|---:|---:|---:|---:|---|');
for (const v of rows.filter(v=> Math.abs(v.dz) >= 1 || v.dec).sort((p, q)=> Math.abs(q.dz) - Math.abs(p.dz)))
  console.log(`| ${v.file.slice(0, 34)} | ${v.j + 1} | ${G[v.g]} | ${e(v.dz)} | ${v.a.kind} → ${v.b.kind} | ${v.same ? e(v.dcost, 2) : 'other points'} | ${e(v.a.w.chi2r, 3)} → ${e(v.b.w.chi2r, 3)} | ${e(v.offA)} → ${e(v.offB)} | ${e(v.s310[0], 1)} → ${e(v.s310[1], 1)} | ${v.dec ? `${e(v.x.free, 1)} / ${e(v.x.T, 1)} (${v.x.det ? 'det' : 'not'}) → ${e(v.y.free, 1)} / ${e(v.y.T, 1)} (${v.y.det ? 'det' : 'not'})` : ''} |`);

// the standards' fragility, free fits: the engine's and the bound's, each against its seven twins
const TW = ['recip', 'scale', 'nudge', 'nudgeM', 'nudge7', 'nudge7M', 'nudge5'];
const F0f = fragility(load(OUT, 'f0'), TW.map(t=> load(OUT, `f0-${t}`))), FBf = fragility(load(OUT, 'f-bound'), TW.map(t=> load(OUT, `f-bound+${t}`)));
const STD = F0f.map((x, i)=> i).filter(i=> F0f[i].std && F0f[i].w && F0f[i].w.p), frag = (F, i)=> F[i].worst > 0.1, cap = (F, i)=> F[i].w.diag.robustStatus === 0;
const only = (A, Bf)=> STD.filter(i=> frag(A, i) && !frag(Bf, i));
console.log(`\n## The standards' fragility (free fits, seven twins)\n`);
console.log(`fragile: the engine ${STD.filter(i=> frag(F0f, i)).length}, the bound ${STD.filter(i=> frag(FBf, i)).length}; both ${STD.filter(i=> frag(F0f, i) && frag(FBf, i)).length}, the bound's only ${only(FBf, F0f).length}, the engine's only ${only(F0f, FBf).length}. S310 at the bound's fragile fits: ${e(Math.min(...STD.filter(i=> frag(FBf, i)).map(i=> FBf[i].w.peaks[2].area)), 1)} to ${e(Math.max(...STD.filter(i=> frag(FBf, i)).map(i=> FBf[i].w.peaks[2].area)), 0)} area (the bound never active). The robust pass at its cap: the engine ${STD.filter(i=> cap(F0f, i)).length}, the bound ${STD.filter(i=> cap(FBf, i)).length} of ${STD.length}; among the bound's own fragile ${only(FBf, F0f).filter(i=> cap(FBf, i)).length} of ${only(FBf, F0f).length}. The bound's fits against the engine's (same points): cost lower in ${STD.filter(i=> FBf[i].w.cost < F0f[i].w.cost - 1e-6).length}, higher in ${STD.filter(i=> FBf[i].w.cost > F0f[i].w.cost + 1e-6).length}.\n`);
console.log('| # | O₂ area | S310 (the bound\'s fit) | the twin that moves it most | Δ/sd H₂, O₂ | the twin\'s cost − the fit\'s | fragile in the engine |');
console.log('|---:|---:|---:|---|---:|---:|---|');
for (const i of STD.filter(i=> frag(FBf, i))){ const x = FBf[i], m = x.m[x.by]; console.log(`| ${x.j + 1} | ${e(x.w.peaks[1].area, 0)} | ${e(x.w.peaks[2].area, 1)} | ${TW[x.by]} | ${e(m.dz.h2)}, ${e(m.dz.o2)} | ${e(m.dcost, 2)} | ${frag(F0f, i) ? 'yes' : 'no'} |`); }
