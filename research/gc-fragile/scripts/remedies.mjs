/* The remedies against the engine, on the free fits (run.mjs --free): for each remedy R, its run
   OUT/f-R.bin and its twins OUT/f-R+T.bin (T: each perturbation), against the engine's (f0, its
   twins f0-T).
     node remedies.mjs OUT --twins=recip,scale,nudge --remedies=polish,starts,tied+bound
   (a remedy's options joined by '+'). Per remedy and set (runs, standards): the fits still
   fragile (moved > 0.1 sd, sd or χ²ᵣ under some twin); against the engine's fit, where the same
   points were fitted, the cost lower / higher (by more than 1e-6) and its total change, χ²ᵣ's
   median change; the areas moved by ≥ 0.1 and ≥ 1 sd; the evaluations and the time of a fit.
   And how far each fit's cost is above the lowest any run of the same model reached on the same
   points (every run in OUT, twins included): the best known minimum. The model: S310 free or ≥ 0
   (bound, held, rebound, softplus: the same minima), tied to O₂'s shape or not, and the limits
   and priors (dmPos, fc2, w2tight) as they are or changed. */
import fs from 'node:fs';
import { load, flat, fragility, moved, e, med } from './lib.mjs';

const arg = k =>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3).split(',').filter(Boolean) : []; };
const OUT = process.argv[2], TW = arg('twins'), REM = ['', ...arg('remedies')];
const tagOf = (r, t)=> r ? `f-${r}${t ? `+${t}` : ''}` : `f0${t ? `-${t}` : ''}`;
const base = flat(load(OUT, 'f0'));
const modelOf = tag =>{ const o = tag.replace(/^f0-?|^f-/, '').split('+'); return [o.some(v=> ['bound', 'held', 'rebound', 'softplus'].includes(v)) ? '≥0' : '', ...o.filter(v=> ['tied', 'dmPos', 'fc2', 'w2tight'].includes(v))].join(' '); };
const keyOf = w => JSON.stringify([w.spikes, w.excluded]);
const best = {};
for (const f of fs.readdirSync(OUT).filter(f=> /^f(0|-).*\.bin$/.test(f))){
  const tag = f.slice(0, -4), md = modelOf(tag);
  flat(load(OUT, tag)).forEach((x, i)=>{ if (!x.w || !x.w.p) return; const k = `${md}|${i}|${keyOf(x.w)}`; if (!(best[k] <= x.w.cost)) best[k] = x.w.cost; });
}
const gapOf = (tag, x, i)=> x.w.cost - best[`${modelOf(tag)}|${i}|${keyOf(x.w)}`];
console.log(`# Remedies on the free fits (twins: ${TW.join(', ')})\n`);
console.log('| remedy | set | fragile | of them ≥ 1 sd | cost lower / higher than the engine\'s (Σ Δcost) | χ²ᵣ median change | areas moved ≥ 0.1 sd, ≥ 1 sd (H₂ + O₂) | above the best known minimum: > 1e-3, > 1 (Σ) | S310 < 0 | evaluations, median (total ×) | cpu a fit, ms (median, total ×) |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const r of REM){
  const run = load(OUT, tagOf(r)), F = fragility(run, TW.map(t=> load(OUT, tagOf(r, t)))), R = flat(run);
  for (const [s, inS] of [['runs', x => !x.std], ['standards', x => x.std]]){
    const I = F.map((x, i)=> i).filter(i=> inS(F[i]) && F[i].w && F[i].w.p && base[i].w && base[i].w.p);
    const fr = I.filter(i=> F[i].worst > 0.1), big = fr.filter(i=> F[i].worst >= 1);
    const M = I.map(i=> moved(base[i].w, R[i].w)), same = M.filter(m=> m.same);
    const lo = same.filter(m=> m.dcost < -1e-6).length, hi = same.filter(m=> m.dcost > 1e-6).length, sum = same.reduce((q, m)=> q + m.dcost, 0);
    const dz = M.flatMap(m=> [m.dz.h2, m.dz.o2]);
    const ev = I.map(i=> R[i].w.nfevTotal/base[i].w.nfevTotal), evT = I.reduce((q, i)=> q + R[i].w.nfevTotal, 0)/I.reduce((q, i)=> q + base[i].w.nfevTotal, 0);
    const gap = I.map(i=> gapOf(tagOf(r), R[i], i));
    const ms = I.map(i=> R[i].ms), msT = I.reduce((q, i)=> q + R[i].ms, 0)/I.reduce((q, i)=> q + base[i].ms, 0);
    console.log(`| ${r || 'the engine'} | ${s} | **${fr.length}** of ${I.length} | ${big.length} | ${lo} / ${hi} (${e(sum, 1)}) | ${e(100*med(I.map(i=> R[i].w.chi2r/base[i].w.chi2r - 1)), 3)} % | ${dz.filter(v=> v >= 0.1).length}, ${dz.filter(v=> v >= 1).length} | ${gap.filter(v=> v > 1e-3).length}, ${gap.filter(v=> v > 1).length} (${e(gap.reduce((q, v)=> q + v, 0), 1)}) | ${I.filter(i=> R[i].w.peaks[2].area < 0).length} | ${e(med(I.map(i=> R[i].w.nfevTotal)), 0)} (×${e(evT)}; ${e(med(ev))}) | ${e(med(ms), 0)} (×${e(msT)}) |`);
  }
}
const names = REM.filter(Boolean);
if (process.argv.includes('--list')) for (const r of names){
  const R = flat(load(OUT, tagOf(r)));
  console.log(`\n## ${r}: the fits moved by ≥ 1 sd from the engine's\n`);
  console.log('| file | # | Δ/sd H₂, O₂ | cost remedy − engine | same points | χ²ᵣ engine → remedy | S310 engine → remedy |');
  console.log('|---|---:|---:|---:|---|---:|---:|');
  base.forEach((b, i)=>{ const m = moved(b.w, R[i].w); if (m && Math.max(m.dz.h2, m.dz.o2) >= 1) console.log(`| ${b.file.slice(0, 34)} | ${b.j + 1} | ${e(m.dz.h2)}, ${e(m.dz.o2)} | ${e(m.dcost, 2)} | ${m.same ? 'yes' : 'no'} | ${e(b.w.chi2r)} → ${e(R[i].w.chi2r)} | ${e(b.w.peaks[2].area, 1)} → ${e(R[i].w.peaks[2].area, 1)} |`); });
}
