/* The constraints on the peak's shape (constraints.md) against the engine, on the free fits
   (run.mjs --free): each candidate C's run OUT/f-C.bin and its twins OUT/f-C+T.bin, against the
   engine's (f0, f0-T), as remedies.mjs, with the cost always the engine's own (costUnder: a
   constraint changes the model, the engine's cost at its fit does not) and the areas set against
   the best known minimum's.
     node constraints.mjs OUT --twins=recip,scale,nudge --cands=fcMin05,startO,fcMin05+esc05
   Per candidate and set (runs, standards):
   - fragile: moved by > 0.1 sd (sd, χ²ᵣ) under some twin, and of them ≥ 1 sd;
   - the engine's cost against the engine's fit (same points): lower / higher by > 1e-6 (Σ);
   - above the best known minimum by > 1 (Σ): the lowest engine's cost any run in OUT reached on the
     same points, every model's fits counted (their vectors are the engine's points too);
   - away from the best known's areas: fits with H₂ or O₂ ≥ 1 sd (the best fit's sd) from them;
   - moved from the engine's areas by ≥ 0.1, ≥ 1 sd (H₂ + O₂), χ²ᵣ's median change, S310 < 0;
   - evaluations and cpu (total ×), and the escapes the free fits fired (won).
   Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { load, flat, fragility, moved, costUnder, bestKnown, todayRuns, e, med } from './lib.mjs';
import { engine } from './engine.mjs';

const arg = k =>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3).split(',').filter(Boolean) : []; };
const OUT = process.argv[2], TW = arg('twins'), CANDS = ['', ...arg('cands')];
const tagOf = (c, t)=> c ? `f-${c}${t ? `+${t}` : ''}` : `f0${t ? `-${t}` : ''}`;
const { E, method } = await engine('', path.join(OUT, 'engines'));
const cost = costUnder(E, method, v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin'))));
const tags = todayRuns(OUT);
const B = bestKnown(OUT, tags, cost), base = flat(load(OUT, 'f0'));
const GAS = [['h2', 0], ['o2', 1]];
// how far fit w's areas are from the best known's on its points, in the best fit's sd: the larger of H₂'s and O₂'s
const offBest = (i, w)=>{ const b = B.of(i, w).w; return Math.max(...GAS.map(([, k])=> Math.abs(w.peaks[k].area - b.peaks[k].area)/b.peaks[k].sd)); };

console.log(`# Constraints on the free fits (twins: ${TW.join(', ')}; the best known from ${tags.length} runs)\n`);
console.log('| candidate | set | fragile (≥ 1 sd) | engine\'s cost lower / higher than the engine\'s fit (Σ) | > 1 above the best known (Σ) | a gas ≥ 1 sd from the best known\'s area (median of the larger) | areas moved ≥ 0.1, ≥ 1 sd (H₂ + O₂) | χ²ᵣ median change | S310 < 0 | evaluations × | cpu × | escapes fired (won) |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const c of CANDS){
  const tag = tagOf(c), run = load(OUT, tag), R = flat(run), F = TW.length ? fragility(run, TW.map(t=> load(OUT, tagOf(c, t)))) : null;
  for (const [s, inS] of [['runs', x => !x.std], ['standards', x => x.std]]){
    const I = R.map((x, i)=> i).filter(i=> inS(R[i]) && R[i].w && R[i].w.p && base[i].w && base[i].w.p);
    const fr = F ? I.filter(i=> F[i].worst > 0.1) : [], big = fr.filter(i=> F[i].worst >= 1);
    const M = I.map(i=> moved(base[i].w, R[i].w)), same = I.filter((i, q)=> M[q].same);
    const d = same.map(i=> B.cost0(tag, i) - B.cost0('f0', i)), lo = d.filter(v=> v < -1e-6).length, hi = d.filter(v=> v > 1e-6).length;
    const gap = I.map(i=> B.cost0(tag, i) - B.of(i, R[i].w).cost), off = I.map(i=> offBest(i, R[i].w));
    const dz = M.flatMap(m=> [m.dz.h2, m.dz.o2]);
    const sum = f => I.reduce((q, i)=> q + f(i), 0);
    const st = I.map(i=> R[i].r.diag && R[i].r.diag.free).filter(Boolean), esc = st.reduce((q, v)=> q + v.esc, 0), won = st.reduce((q, v)=> q + v.escWon, 0);
    console.log(`| ${c || 'the engine'} | ${s} | **${F ? fr.length : '—'}** (${F ? big.length : '—'}) | ${lo} / ${hi} (${e(d.reduce((q, v)=> q + v, 0), 1)}) | **${gap.filter(v=> v > 1).length}** (${e(gap.filter(v=> v > 1).reduce((q, v)=> q + v, 0), 0)}) | ${off.filter(v=> v >= 1).length} (${e(med(off))}) | ${dz.filter(v=> v >= 0.1).length}, ${dz.filter(v=> v >= 1).length} | ${e(100*med(I.map(i=> R[i].w.chi2r/base[i].w.chi2r - 1)), 3)} % | ${I.filter(i=> R[i].w.peaks[2].area < 0).length} | ×${e(sum(i=> R[i].w.nfevTotal)/sum(i=> base[i].w.nfevTotal))} | ×${e(sum(i=> R[i].ms)/sum(i=> base[i].ms))} | ${esc} (${won}) |`);
  }
}
