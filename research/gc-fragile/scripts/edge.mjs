/* The neighbours of the window: does S264 (262–267.5 s, outside the window) reach into it, and
   does the step need a rule on its sign?
     node edge.mjs DATA OUT FREE FROM270 FROM272
   FREE: the engine's free fits; FROM270, FROM272: the same with the window from 270 and 272 s
   (run.mjs --free --spec=from270). S264's height: the largest value over 262–267.5 s above the
   median over 254–260 s, in units of the window's noise. The fit's residuals over 268–270 s: their
   mean in units of its standard error (the noise's correlation taken as 3.56 times white's
   variance, s310.mjs). Prints aggregates, file and injection names only. */
import { DEFAULT_METHOD, windowCurves } from '../../../gc-tcd.js';
import { listFiles, readFile } from '../../gc-speed/scripts/lib.mjs';
import { load, flat, fin, e, med, quant, mean } from './lib.mjs';

const [DATA, OUT, FREE, F270, F272] = process.argv.slice(2);
const data = Object.fromEntries(listFiles(DATA).map(f=> [f.name, readFile(DATA, f.file)]));
const F = flat(load(OUT, FREE)), A = flat(load(OUT, F270)), B = flat(load(OUT, F272));
const rank = a =>{ const o = a.map((v, i)=> [v, i]).sort((x, y)=> x[0] - y[0]), r = new Array(a.length); o.forEach(([, i], k)=> { r[i] = k; }); return r; };
const pearson = (a, b)=>{ const ma = mean(a), mb = mean(b); let s = 0, sa = 0, sb = 0; a.forEach((v, i)=>{ s += (v - ma)*(b[i] - mb); sa += (v - ma)**2; sb += (b[i] - mb)**2; }); return s/Math.sqrt(sa*sb); };
const spear = (a, b)=> pearson(rank(a), rank(b));

const rows = F.map((x, i)=>{
  if (!x.w || !x.w.p || !A[i].w || !A[i].w.p || !B[i].w || !B[i].w.p) return null;
  const d = data[x.file], y = d.cols[x.j], over = (a, b)=> d.t.map((t, k)=> t >= a && t <= b && fin(y[k]) ? y[k] : NaN).filter(fin);
  const h = (Math.max(...over(262, 267.5)) - med(over(254, 260)))/x.w.noise;
  const c = windowCurves(d.t, y, DEFAULT_METHOD, x.w), r = c.residual.filter((_, k)=> c.t[k] <= 270);
  const z = mean(r)/(x.w.noise*Math.sqrt(3.56*x.w.chi2r/r.length));
  const dz = (W, k)=> (W.w.peaks[k].area - x.w.peaks[k].area)/x.w.peaks[k].sd;
  return { std: x.std, h, z, d270: [dz(A[i], 0), dz(A[i], 1)], d272: [dz(B[i], 0), dz(B[i], 1)], step: x.w.steps[0] };
}).filter(Boolean);
console.log(`# The window's neighbours (${rows.length} free fits)\n\n## S264\n`);
console.log('| set | n | S264 height / noise: median [5 %, 95 %] | residuals 268–270 s, z: median [5 %, 95 %], \\|z\\| > 2 | ρ(height, z) | window from 270 s: Δ/sd H₂, O₂, median \\|·\\| [max] | from 272 s | ρ(height, Δ H₂ at 272) |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|');
for (const [s, f] of [['runs', r=> !r.std], ['standards', r=> r.std]]){
  const R = rows.filter(f), q = (a, d = 1)=> `${e(med(a), d)} [${e(quant(a, 0.05), d)}, ${e(quant(a, 0.95), d)}]`;
  const ab = (k, g)=> R.map(r=> Math.abs(r[k][g]));
  console.log(`| ${s} | ${R.length} | ${q(R.map(r=> r.h))} | ${q(R.map(r=> r.z), 2)}, ${R.filter(r=> Math.abs(r.z) > 2).length} | ${e(spear(R.map(r=> r.h), R.map(r=> r.z)))} | ${e(med(ab('d270', 0)))}, ${e(med(ab('d270', 1)))} [${e(Math.max(...ab('d270', 0)), 1)}, ${e(Math.max(...ab('d270', 1)), 1)}] | ${e(med(ab('d272', 0)))}, ${e(med(ab('d272', 1)))} [${e(Math.max(...ab('d272', 0)), 1)}, ${e(Math.max(...ab('d272', 1)), 1)}] | ${e(spear(R.map(r=> r.h), R.map(r=> r.d272[0])))} |`);
}
console.log('\n## The step\n');
console.log('| set | n | h: median [min, max] | h > 0 | h within 3 sd of its prior (−13 ± 3) | t0 median | width median |');
console.log('|---|---:|---:|---:|---:|---:|---:|');
for (const [s, f] of [['runs', r=> !r.std], ['standards', r=> r.std]]){
  const R = rows.filter(f), h = R.map(r=> r.step.h);
  console.log(`| ${s} | ${R.length} | ${e(med(h), 1)} [${e(Math.min(...h), 1)}, ${e(Math.max(...h), 1)}] | ${h.filter(v=> v > 0).length} | ${h.filter(v=> Math.abs(v + 13) <= 9).length} | ${e(med(R.map(r=> r.step.t0)), 2)} | ${e(med(R.map(r=> r.step.width)), 2)} |`);
}
