/* The method's clocks in the data (README §8.2): the gas saver (25 mL/min from 2.0 min), the oven's ramp (from
   300 s) and what the baseline does until valve 3 isolates the molsieve at 480 s and after, by series; and the sign
   and size of the detector's response to a flow change, from the gas the sealed molsieve lets out when it is put
   back in line (48 s, 216 s). From run.mjs's OUT/data.bin and a free fit's run (the sample's O₂ and H₂ areas;
   f0, v626's, by default).
     node ramp.mjs OUT [--run=f0]
   - the gas saver: each series' median chromatogram (each less its median over 100–115 s) on 100–125.6 s less a
     line fitted away from 118–122 s; its largest residual within ± 1.5 s of 120 s against its sd elsewhere;
   - the reconnections: the median chromatogram less its level 14–20 s after the switch, summed over 2–12 s after
     it (after the rotor's spike): the outflow excess the sealed molsieve gives (valve3.mjs: 2.26 s of steady flow at
     5.37 mL/min, 1.77 s at 14) read as units per % of the flow;
   - the step: the trace with none of the sample (each time's level regressed on the sample's O₂ and H₂ areas over a
     series' chromatograms: the intercept), its fall from 293–298 s to 312–326 s, the times from 303 s it crosses 10,
     50 and 90 % of it (a 1 s running mean; A and B: the standards' O₂ and H₂, up to 10⁵ and 3·10⁴, leave no trace
     without them near the apexes), A / B of the fall with a two-stage bootstrap interval, and by file;
   - the climb: each chromatogram's slope between its means over 350–360 s and 460–470 s (the molsieve in line, the
     oven 49–68 °C), and over 700–710 s and 1150–1160 s (isolated, 107–183 °C); medians by series and file, A / B;
   - at 480 s: the median chromatogram's top within 486–520 s (after the rotor's spike) and its level over 650–700 s, both less
     its level over 470–478 s.
   Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { load, flat, med, quant } from '../../gc-fragile/scripts/lib.mjs';
import { seriesOf, resample, lcg, fmt } from './lib.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = process.argv[2], RUN = arg('run', 'f0'), DT = 0.2, NB = 1000, rnd = lcg(20261215), at = x => Math.round(x/DT);
const LABEL = ['A', 'B', 'standards'], END = at(1379);

const fits = new Map(flat(load(OUT, RUN)).filter(x=> x.w && x.w.p).map(x=> [`${x.file}|${x.j}`, x.w]));
const X = [];
for (const f of v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin')))) f.d.cols.forEach((y, j)=>{
  const w = fits.get(`${f.name}|${j}`);
  if (!w || !(y.length > END) || !y.slice(0, END).every(Number.isFinite)) return;
  const off = med(Array.from(y.slice(at(100), at(115))));
  X.push({ file: f.name, s: seriesOf(f.name), y: Float64Array.from(y.slice(0, END), v=> v - off), O2: w.peaks[1].area, H2: w.peaks[0].area });
});
const bySeries = [0, 1, 2].map(s=> X.filter(x=> x.s === s));
const mean = (y, a, b)=>{ let q = 0, n = 0; for (let i = at(a); i <= at(b); i++){ q += y[i]; n++; } return q/n; };
const median = bySeries.map(L=> Float64Array.from({ length: END }, (_, i)=> med(L.map(x=> x.y[i]))));
console.log(`run ${RUN}; whole chromatograms: ${bySeries.map((L, s)=> `${LABEL[s]} ${L.length}`).join(', ')}\n`);

// a least-squares line through the points of t (s) with keep set, as the residuals of y
function lineResiduals(t, y, keep){
  let n = 0, st = 0, sy = 0, stt = 0, sty = 0;
  t.forEach((v, i)=>{ if (keep[i]){ n++; st += v; sy += y[i]; stt += v*v; sty += v*y[i]; } });
  const b = (n*sty - st*sy)/(n*stt - st*st), a = (sy - b*st)/n;
  return y.map((v, i)=> v - a - b*t[i]);
}
console.log('## The gas saver at 120 s: the median chromatogram less a line, 100–125.6 s\n');
console.log('| series | residual sd away from 118–122 s | largest residual within ± 1.5 s of 120 s |\n|---|---:|---:|');
median.forEach((m, s)=>{
  const t = Array.from({ length: at(125.6) - at(100) + 1 }, (_, k)=> (at(100) + k)*DT), y = t.map(v=> m[at(v)]);
  const r = lineResiduals(t, y, t.map(v=> v < 118 || v > 122)), away = r.filter((_, i)=> t[i] < 118 || t[i] > 122);
  console.log(`| ${LABEL[s]} | ${fmt(Math.sqrt(away.reduce((q, v)=> q + v*v, 0)/away.length), 2)} | ${fmt(Math.max(...r.filter((_, i)=> Math.abs(t[i] - 120) <= 1.5).map(Math.abs)), 2)} |`);
});

console.log('\n## The reconnections: the outflow the sealed molsieve lets out, as the detector reads it\n');
console.log('| series | after 48 s: sum over 2–12 s (units·s) | after 216 s | units per % of the flow (2.26 s; 1.77 s) |\n|---|---:|---:|---:|');
median.forEach((m, s)=>{
  const sum = T =>{ const lvl = mean(m, T + 14, T + 20); let q = 0; for (let i = at(T + 2); i <= at(T + 12); i++) q += m[i] - lvl; return q*DT; };
  const a = sum(48), b = sum(216), u = (a + b)/2;
  console.log(`| ${LABEL[s]} | ${fmt(a, 0)} | ${fmt(b, 0)} | ${fmt(u/226, 2)}; ${fmt(u/177, 2)} |`);
});

// least squares by normal equations (Gaussian elimination): the coefficients of y on the columns of rows
function ols(rows, y){
  const K = rows[0].length, G = Array.from({ length: K }, ()=> new Array(K).fill(0)), r = new Array(K).fill(0);
  rows.forEach((x, n)=>{ for (let a = 0; a < K; a++){ r[a] += x[a]*y[n]; for (let b = 0; b < K; b++) G[a][b] += x[a]*x[b]; } });
  for (let c = 0; c < K; c++) for (let i = c + 1; i < K; i++){ const f = G[i][c]/G[c][c]; for (let k = c; k < K; k++) G[i][k] -= f*G[c][k]; r[i] -= f*r[c]; }
  const beta = new Array(K).fill(0);
  for (let c = K - 1; c >= 0; c--){ let q = r[c]; for (let k = c + 1; k < K; k++) q -= G[c][k]*beta[k]; beta[c] = q/G[c][c]; }
  return beta;
}
const rows = L => L.map(x=> [1, x.O2, x.H2]);
const fall = L => ols(rows(L), L.map(x=> mean(x.y, 312, 326) - mean(x.y, 293, 298)))[0];
console.log('\n## The step at the oven\'s start: the trace with none of the sample\n');
console.log('| series | fall, 293–298 → 312–326 s (units) | 10 / 50 / 90 % of it at (s) |\n|---|---:|---:|');
const falls = bySeries.map(fall);
bySeries.forEach((L, s)=>{
  const R = rows(L), tr = Array.from({ length: at(330) - at(290) + 1 }, (_, k)=> ols(R, L.map(x=> x.y[at(290) + k]))[0]);
  const sm = tr.map((_, k)=>{ const w = tr.slice(Math.max(0, k - 2), k + 3); return w.reduce((q, v)=> q + v, 0)/w.length; });
  const lv = (a, b)=>{ let q = 0, n = 0; for (let k = at(a) - at(290); k <= at(b) - at(290); k++){ q += tr[k]; n++; } return q/n; };
  const p0 = lv(293, 298), p1 = lv(312, 326), cross = f =>{ for (let k = at(303) - at(290); k < sm.length; k++) if (sm[k] <= p0 + f*(p1 - p0)) return (at(290) + k)*DT; return NaN; };
  console.log(`| ${LABEL[s]} | ${fmt(falls[s], 1)} | ${s < 2 ? [0.1, 0.5, 0.9].map(f=> fmt(cross(f), 1)).join(' / ') : '—'} |`);
});
const dr = Array.from({ length: NB }, ()=> fall(resample(bySeries[0], x=> x.file, rnd))/fall(resample(bySeries[1], x=> x.file, rnd)));
console.log(`\nA / B of the fall ${fmt(falls[0]/falls[1])} [${fmt(quant(dr, 0.025))}, ${fmt(quant(dr, 0.975))}]; by file: ${[...new Set(X.map(x=> x.file))].map(file=> fmt(fall(X.filter(x=> x.file === file)), 1)).join(', ')}.`);

const slope = (y, a, b)=> (mean(y, b - 10, b) - mean(y, a, a + 10))/(b - a - 10);
for (const x of X){ x.climb = slope(x.y, 350, 470); x.after = slope(x.y, 700, 1160); }
console.log('\n## The climb: slope (units/s), the molsieve in line (350–470 s) and isolated (700–1160 s)\n');
console.log('| series or file | n | in line | isolated | isolated / in line |\n|---|---:|---:|---:|---:|');
const row = (label, L)=>{ const a = med(L.map(x=> x.climb)), b = med(L.map(x=> x.after)); console.log(`| ${label} | ${L.length} | ${fmt(a, 3)} | ${fmt(b, 3)} | ${fmt(b/a, 2)} |`); };
bySeries.forEach((L, s)=> row(LABEL[s], L));
for (const file of new Set(X.map(x=> x.file))) row(file, X.filter(x=> x.file === file));
const cr = key => Array.from({ length: NB }, ()=> med(resample(bySeries[0], x=> x.file, rnd).map(x=> x[key]))/med(resample(bySeries[1], x=> x.file, rnd).map(x=> x[key])));
for (const key of ['climb', 'after']){ const d = cr(key); console.log(`\nA / B, ${key === 'climb' ? 'in line' : 'isolated'}: ${fmt(med(bySeries[0].map(x=> x[key]))/med(bySeries[1].map(x=> x[key])))} [${fmt(quant(d, 0.025))}, ${fmt(quant(d, 0.975))}]`); }

console.log('\n## At 480 s (valve 3 isolates the molsieve): the median chromatogram less its 470–478 s\n');
console.log('| series | top within 486–520 s | level over 650–700 s |\n|---|---:|---:|');
median.forEach((m, s)=>{ const base = mean(m, 470, 478); let top = -Infinity; for (let i = at(486); i <= at(520); i++) top = Math.max(top, m[i] - base); console.log(`| ${LABEL[s]} | ${fmt(top, 1)} | ${fmt(mean(m, 650, 700) - base, 1)} |`); });
