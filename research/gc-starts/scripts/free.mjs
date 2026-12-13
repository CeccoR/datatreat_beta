/* The start rules on the free fits (run.mjs --free), each against a reference's (the engine's):
     node free.mjs OUT [--base=RULE] RULE...   (RULE: a tag's name after f-, e.g. cs, cs+csNoSide;
                                               the reference: the engine, f0, or --base)
   For a rule R: its run OUT/f-R.bin, its seven twins OUT/f-R+T.bin (gc-fragile's recip, scale and
   the nudges) and its varied starts OUT/f-R+startsVar.bin (the robust pass's solution, the start,
   the start with dm ∓0.7, with another tail: the least-squares pass from each). Per series (the two
   instruments' runs and the standards, series.mjs):
   - fragile: a fit that some twin moves by > 0.1 of an area's sd, an sd or χ²ᵣ's own sd (≥ 1 sd);
   - against the reference's fit on the same points: the cost lower / higher by more than 1, its total;
     the areas moved by ≥ 1 sd (H₂ + O₂);
   - above the best known minimum by more than 1: the lowest cost any free-fit run in OUT of the same
     model (today's shape, or gc-fragile's psaw, p2a–p2d, pte, plugr by its tag, with the same time scale held, if any)
     reached on the same points (every rule,
     twin and varied start);
   - the varied starts: all within 1 of each other (the starts agree);
   - the restarts (χ²ᵣ > 4 or the step 3 sd off its prior): made, won;
   - the evaluations: median, and the total against the reference's;
   - the analytic starts made in the free fits by peak (H₂, O₂, S310), and of them with the second
     Gaussian on the left (fit-core's FIT_STATS in the diag).
   Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import { load, flat, fragility, moved, e, med } from '../../gc-fragile/scripts/lib.mjs';
import { SERIES } from './series.mjs';

const [OUT, ...RULES] = process.argv.slice(2).filter(s=> !s.startsWith('--')), BASE = (process.argv.find(s=> s.startsWith('--base=')) || '').slice(7);
const TW = ['recip', 'scale', 'nudge', 'nudgeM', 'nudge7', 'nudge7M', 'nudge5'];
const tagOf = (r, t)=> r ? `f-${r}${t ? `+${t}` : ''}` : `f0${t ? `-${t}` : ''}`;
const has = tag => fs.existsSync(path.join(OUT, `${tag}.bin`));
const keyOf = w => JSON.stringify([w.spikes, w.excluded]);
// a run's model: its peak shape and any time scale it holds (gc-fragile's vf options), the classes of the best known
const base = flat(load(OUT, tagOf(BASE))), shapeOf = tag =>{ const t = tag.replace(/\.bin$/, ''); return (t.match(/psaw|p2[a-d]|pte|plugr/) || ['mix'])[0] + (t.match(/(?:[-+]vf[^+]*)+/) || [''])[0].replace(/^-/, '+'); };
// the best known: the lowest cost of any free-fit run of the same shape on each chromatogram's points
const best = new Map();
for (const f of fs.readdirSync(OUT).filter(f=> /^f(0|-).*\.bin$/.test(f))) flat(load(OUT, f.slice(0, -4))).forEach((x, i)=>{
  if (!x.w || !x.w.p) return;
  const k = `${shapeOf(f)}|${i}|${keyOf(x.w)}`;
  if (!(best.get(k) <= x.w.cost)) best.set(k, x.w.cost);
});
const gap = (r, x, i)=> x.w.cost - best.get(`${shapeOf(r)}|${i}|${keyOf(x.w)}`);
console.log(`# The start rules on the free fits, against ${BASE || 'the engine'}'s\n`);
console.log('| rule | set | fragile (≥ 1 sd) | cost lower / higher than the reference\'s by > 1 (Σ Δcost) | areas moved ≥ 1 sd (H₂ + O₂) | > 1 above the best known | > 1 above its own best | varied starts all within 1 | restarted (won) | evaluations: median (total ×) | analytic starts: H₂, O₂, S310 (on the left) |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const r of [BASE, ...RULES]){
  const run = load(OUT, tagOf(r)), R = flat(run), twins = TW.filter(t=> has(tagOf(r, t))), T = twins.map(t=> load(OUT, tagOf(r, t)));
  const F = fragility(run, T), V = has(tagOf(r, 'startsVar')) ? flat(load(OUT, tagOf(r, 'startsVar'))) : null, others = [...T.map(flat), ...(V ? [V] : [])];
  const own = R.map((x, i)=> !x.w || !x.w.p ? NaN : Math.min(x.w.cost, ...others.map(o=> o[i].w).filter(w=> w && w.p && keyOf(w) === keyOf(x.w)).map(w=> w.cost)));
  for (const [s, inS] of SERIES){
    const I = R.map((_, i)=> i).filter(i=> inS(R[i].file) && R[i].w && R[i].w.p && base[i].w && base[i].w.p);
    const fr = I.filter(i=> F[i].worst > 0.1), M = I.map(i=> moved(base[i].w, R[i].w)).filter(m=> m.same);
    const spread = V ? I.map(i=>{ const d = V[i].w && V[i].w.diag; if (!d || !d.starts) return NaN; const c = [d.firstCost, ...Object.values(d.starts)]; return Math.max(...c) - Math.min(...c); }) : [];
    const count = (key, k)=> I.reduce((q, i)=> q + ((((R[i].r.diag || {}).free || {})[key] || [])[k] || 0), 0), cs = k => count('cs', k), left = k => count('csLeft', k);
    const ev = I.reduce((q, i)=> q + R[i].w.nfevTotal, 0)/I.reduce((q, i)=> q + base[i].w.nfevTotal, 0);
    console.log(`| ${r || 'the engine'} | ${s} | ${twins.length ? `${fr.length} (${fr.filter(i=> F[i].worst >= 1).length}) of ${I.length}` : '—'} | ${M.filter(m=> m.dcost < -1).length} / ${M.filter(m=> m.dcost > 1).length} (${e(M.reduce((q, m)=> q + m.dcost, 0), 1)}) | ${M.flatMap(m=> [m.dz.h2, m.dz.o2]).filter(v=> v >= 1).length} | ${I.filter(i=> gap(r, R[i], i) > 1).length} | ${I.filter(i=> R[i].w.cost - own[i] > 1).length} | ${V ? spread.filter(v=> v <= 1).length : '—'} | ${I.filter(i=> R[i].w.restarted).length} (${I.filter(i=> R[i].w.restartWon).length}) | ${e(med(I.map(i=> R[i].w.nfevTotal)), 0)} (×${e(ev)}) | ${[0, 1, 2].map(cs).join(', ')} (${[0, 1, 2].map(left).join(', ')}) |`);
  }
}
