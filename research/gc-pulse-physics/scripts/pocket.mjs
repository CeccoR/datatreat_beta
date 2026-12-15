/* The O₂ standards' far tail (README §8.5): what a diffusive pocket shared with H₂ predicts for O₂ (a quarter of
   H₂'s slow weight, four times its time: D(H₂)/D(O₂) = 4.1 in argon), against the standards. From run.mjs's
   OUT/data.bin and a free fit's run (the areas; f0, v626's, by default).
     node pocket.mjs OUT [--run=f0]
   Each O₂ standard (each less its level over 292–296 s) less the median of the small ones (O₂ 1 000–5 000: the same
   step, S310 and baseline, a tail below the noise): by load group, the median excess at 312, 316, 320 and 324 s,
   and the exponential from O₂'s apex (302 s) that fits it best over 311.6–326 s (no offset; its time on a grid of
   0.5 s): its time and its weight, the area under it over O₂'s. Beside it, the pocket's prediction from H₂'s slow
   tail in B (that run's medians of τ2 and w = w2(1 − τ1/τ2)). Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { load, flat, med } from '../../gc-fragile/scripts/lib.mjs';
import { seriesOf, fmt } from './lib.mjs';
import { fuller } from './gas.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = process.argv[2], RUN = arg('run', 'f0'), DT = 0.2, at = x => Math.round(x/DT), APEX = 302;
const F = flat(load(OUT, RUN)).filter(x=> x.w && x.w.p), fits = new Map(F.map(x=> [`${x.file}|${x.j}`, x.w]));
const std = v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin'))).find(f=> seriesOf(f.name) === 2);
const C = std.d.cols.map((y, j)=>{
  const w = fits.get(`${std.name}|${j}`), off = med(Array.from(y.slice(at(292), at(296))));
  return w && { O2: w.peaks[1].area, H2: w.peaks[0].area, y: Float64Array.from(y.slice(0, at(330)), v=> v - off) };
}).filter(Boolean);
const small = C.filter(c=> c.O2 > 1000 && c.O2 < 5000 && Math.abs(c.H2) < 100);
const ref = Float64Array.from({ length: at(330) }, (_, i)=> med(small.map(c=> c.y[i])));
const T = Array.from({ length: at(326) - at(311.6) + 1 }, (_, k)=> (at(311.6) + k)*DT);

// H₂'s slow tail in B: τ2 and w = w2(1 − τ1/τ2), medians; the pocket's O₂: w/ratio, τ2·ratio
const h2 = F.filter(x=> seriesOf(x.file) === 1).map(x=> x.w.peaks[0].params);
const tau2 = med(h2.map(p=> p.tau2)), wH = med(h2.map(p=> p.w2*(1 - p.tau1/p.tau2))), ratio = fuller('H2', 'Ar', 523.15, 1)/fuller('O2', 'Ar', 523.15, 1);
console.log(`run ${RUN}; the small O₂ standards: ${small.length}; H₂ in B: τ2 ${fmt(tau2)} s, w ${fmt(wH, 3)}; a shared pocket gives O₂ w ${fmt(wH/ratio, 3)}, τ ${fmt(tau2*ratio, 1)} s (D ratio ${fmt(ratio)})\n`);
console.log('| O₂ area (median) | n | excess at 312 / 316 / 320 / 324 s (units) | best exponential from 302 s: τ (s); w |\n|---:|---:|---:|---:|');
for (const [lo, hi] of [[9000, 10000], [19000, 20000], [48000, 49000], [95000, 99000]]){
  const L = C.filter(c=> c.O2 >= lo && c.O2 <= hi);
  if (!L.length) continue;
  const A = med(L.map(c=> c.O2)), ex = T.map(t=> med(L.map(c=> c.y[at(t)] - ref[at(t)])));
  let best = null;
  for (let tau = 3; tau <= 40; tau += 0.5){
    const e = T.map(t=> Math.exp(-(t - APEX)/tau)), a = e.reduce((q, v, k)=> q + v*ex[k], 0)/e.reduce((q, v)=> q + v*v, 0);
    const sse = ex.reduce((q, v, k)=> q + (v - a*e[k])**2, 0);
    if (!best || sse < best.sse) best = { tau, w: a*tau/A, sse };
  }
  console.log(`| ${fmt(A, 0)} | ${L.length} | ${[312, 316, 320, 324].map(t=> fmt(ex[at(t) - at(311.6)], 1)).join(' / ')} | ${fmt(best.tau, 1)}; ${fmt(best.w, 4)} |`);
}
