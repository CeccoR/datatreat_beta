/* What the engine's fit misses: every fit whose cost is more than 1 above the lowest any run of
   the same model (S310 free, not tied) reached on the same points (every run in OUT, twins
   included), classified by how the lower minimum differs:
   - a gas's (or S310's) second Gaussian: absent in the engine's fit (fc < 0.05), present in the
     lower one (fc ≥ 0.05), its smaller one on the left of the larger or on the right;
   - S310 negative in the engine's fit, positive in the lower one;
   - a peak's two Gaussians swapped (dm's sign changed, both fits with fc ≥ 0.05);
   - other.
     node causes.mjs OUT [BASE]       (BASE: the engine's run, f0)
   Prints counts and file and injection names only. */
import fs from 'node:fs';
import { load, flat, e, med, quant } from './lib.mjs';

const [OUT, BASE = 'f0'] = process.argv.slice(2);
const tags = fs.readdirSync(OUT).filter(f=> /^f(0|-).*\.bin$/.test(f) && !/tied|bound|held|softplus|dmPos|fc2|w2tight/.test(f)).map(f=> f.slice(0, -4));
const R = Object.fromEntries(tags.map(t=> [t, flat(load(OUT, t))]));
const key = w => JSON.stringify([w.spikes, w.excluded]), PK = ['H₂', 'O₂', 'S310'];
const kinds = {}, list = [];
R[BASE].forEach((x, i)=>{
  if (!x.w || !x.w.p) return;
  let best = null;
  for (const t of tags){ const w = R[t][i].w; if (w && w.p && key(w) === key(x.w) && (!best || w.cost < best.cost)) best = w; }
  const gap = x.w.cost - best.cost;
  if (gap <= 1) return;
  const why = [];
  if (x.w.peaks[2].area < 0 && best.peaks[2].area > 0) why.push('S310 negative → positive');
  [0, 1, 2].forEach(k=>{
    const fa = x.w.p[8*k + 4], fb = best.p[8*k + 4], da = x.w.p[8*k + 3], db = best.p[8*k + 3];
    if (fa < 0.05 && fb >= 0.05) why.push(`${PK[k]}: a second Gaussian on the ${(db < 0) !== (fb > 0.5) ? 'left' : 'right'}`);
    else if (fa >= 0.05 && fb >= 0.05 && Math.sign(da) !== Math.sign(db) && Math.abs(da - db) > 0.5) why.push(`${PK[k]}: the Gaussians swapped`);
    else if (fa >= 0.05 && fb < 0.05) why.push(`${PK[k]}: its second Gaussian gone`);
  });
  if (!why.length) why.push('other');
  const v = { x, gap, why, dO: Math.abs(best.peaks[1].area - x.w.peaks[1].area)/x.w.peaks[1].sd, rO: Math.abs(best.peaks[1].area/x.w.peaks[1].area - 1), dH: Math.abs(best.peaks[0].area - x.w.peaks[0].area)/x.w.peaks[0].sd };
  for (const w of why) (kinds[w] ||= []).push(v);
  list.push(v);
});
console.log(`# ${BASE}: the fits more than 1 above the best known minimum (${tags.length} runs searched)\n`);
console.log(`runs ${list.filter(v=> !v.x.std).length} of ${R[BASE].filter(x=> !x.std && x.w && x.w.p).length}, standards ${list.filter(v=> v.x.std).length} of ${R[BASE].filter(x=> x.std && x.w && x.w.p).length}; the gap's median ${e(med(list.map(v=> v.gap)), 1)}, its total ${e(list.reduce((s, v)=> s + v.gap, 0), 0)}\n`);
const count = f =>{ const L = list.filter(f); return `${L.filter(v=> !v.x.std).length} runs, ${L.filter(v=> v.x.std).length} standards`; };
console.log(`a second Gaussian revived (any peak): ${count(v=> v.why.some(w=> w.includes('a second Gaussian on')))}; S310 involved: ${count(v=> v.why.some(w=> w.startsWith('S310')))}; O₂'s area off by: median ${e(100*med(list.map(v=> v.rO)))} %, 90 % ${e(100*quant(list.map(v=> v.rO), 0.9))} %\n`);
console.log('| how the lower minimum differs | runs | standards | gap, median | \\|ΔO₂\\| / sd, median [max] | \\|ΔH₂\\| / sd, median [max] |');
console.log('|---|---:|---:|---:|---:|---:|');
for (const [k, v] of Object.entries(kinds).sort((a, b)=> b[1].length - a[1].length))
  console.log(`| ${k} | ${v.filter(q=> !q.x.std).length} | ${v.filter(q=> q.x.std).length} | ${e(med(v.map(q=> q.gap)), 1)} | ${e(med(v.map(q=> q.dO)))} [${e(Math.max(...v.map(q=> q.dO)), 1)}] | ${e(med(v.map(q=> q.dH)))} [${e(Math.max(...v.map(q=> q.dH)), 1)}] |`);
