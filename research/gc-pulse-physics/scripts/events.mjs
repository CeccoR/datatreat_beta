/* The method's events in the data (README §6.1): valve 3's switches against the timetable, valve 2's, and what
   follows each reconnection of the molsieve, by series. From run.mjs's OUT/data.bin (the chromatograms as read) and
   a free fit's run (the sample's O₂ and H₂, S310 and the step; f0, v626's, by default).
     node events.mjs OUT [--run=f0]
   - each switch: the first point within ± 2 s of its time where the signal jumps by 8 times the step-to-step sd of
     its quiet stretch (100–120 s); the median offset by series and how many chromatograms show it;
   - valve 2 (60.6 s, 72 s): each series' median chromatogram (each less its median over 100–115 s) on 53–110 s less a
     least-squares smooth curve (the 48 s transient as exponentials of 3, 10 and 30 s, and a line) fitted away from
     ± 2.5 s of either; its largest residual within ± 1.5 s of each against its sd elsewhere;
   - after the reconnections: each peak integrated over a local line in each chromatogram; its apex in the series'
     median chromatogram (a parabola through the top three points); medians by series, A / B with a two-stage
     bootstrap interval (the files, then the chromatograms in each), Spearman ρ with the sample's O₂ (the fit's area);
   - the median chromatogram's level around the step at ≈ 305 s;
   - the feature right after the 126 s switch against the sample's H₂, within each of B's files: an H₂ band cut at
     valve 3 would send its rear through the restrictor then.
   Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { load, flat, med, quant } from '../../gc-fragile/scripts/lib.mjs';
import { seriesOf, resample, lcg, fmt } from './lib.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = process.argv[2], RUN = arg('run', 'f0'), DT = 0.2, NB = 2000, rnd = lcg(20261214), at = x => Math.round(x/DT);
const V3 = [0, 48, 126, 216, 480, 1170], V2 = [60.6, 72], LABEL = ['A', 'B', 'standards'];
// [name, peak window, the line's two stretches] (s)
const PEAKS = [['after 126 s', [127.6, 133], [123, 125.6], [136, 140]], ['P232', [230.6, 235], [226, 230], [235.6, 239]],
  ['P265', [260.6, 267.6], [256, 260], [268, 272]], ['S340', [337.6, 343], [335.6, 337.4], [343.6, 346]],
  ['P1244', [1240, 1248.4], [1236, 1239.6], [1249, 1251]]];

const fits = new Map(flat(load(OUT, RUN)).filter(x=> x.w && x.w.p).map(x=> [`${x.file}|${x.j}`, x.w]));
const files = v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin')));
// a stretch's least-squares line through the points of two windows, as [a, b] in y = a + b·t
function line(y, ...wins){
  let n = 0, st = 0, sy = 0, stt = 0, sty = 0;
  for (const [a, b] of wins) for (let i = at(a); i <= at(b); i++){ const t = i*DT; n++; st += t; sy += y[i]; stt += t*t; sty += t*y[i]; }
  const b = (n*sty - st*sy)/(n*stt - st*st);
  return [(sy - b*st)/n, b];
}
const area = (y, [, [a, b], ...base])=>{ const [c0, c1] = line(y, ...base); let s = 0; for (let i = at(a); i <= at(b); i++) s += y[i] - c0 - c1*i*DT; return s*DT; };

// every whole chromatogram: its series, file, the first jump at each switch, the peaks' areas, the fit's values
const X = [];
for (const f of files) f.d.cols.forEach((y, j)=>{
  if (!(y.length > at(1378)) || !y.slice(0, at(1378)).every(Number.isFinite)) return;
  const dif = []; for (let i = at(100); i < at(120); i++) dif.push(y[i + 1] - y[i]);
  const m = dif.reduce((q, v)=> q + v, 0)/dif.length, sd = Math.sqrt(dif.reduce((q, v)=> q + (v - m)**2, 0)/(dif.length - 1));
  const jump = T =>{ for (let i = Math.max(0, at(T - 2)); i <= at(T + 2); i++) if (Math.abs(y[i + 1] - y[i]) > 8*sd) return i*DT - T; return NaN; };
  const w = fits.get(`${f.name}|${j}`), off = med(Array.from(y.slice(at(100), at(115))));
  X.push({ file: f.name, s: seriesOf(f.name), y: Float64Array.from(y.slice(0, at(1379)), v=> v - off), jumps: [...V3, ...V2].map(jump),
    ...Object.fromEntries(PEAKS.map(p=> [p[0], area(y, p)])),
    O2: w ? w.peaks[1].area : NaN, H2: w ? w.peaks[0].area : NaN,
    S310: w && w.peaks[2].area >= 10*w.peaks[2].sd ? w.peaks[2].area : NaN, step: w && w.steps.length ? w.steps[0].h : NaN, stepT: w && w.steps.length ? w.steps[0].t0 : NaN });
});
const bySeries = [0, 1, 2].map(s=> X.filter(x=> x.s === s));

console.log(`run ${RUN}; whole chromatograms: ${bySeries.map((L, s)=> `${LABEL[s]} ${L.length}`).join(', ')}\n`);
console.log('## The switches against the timetable: the first jump\'s time less the event\'s (s), median [range]; how many show it\n');
console.log(`| event (s) | ${LABEL.join(' | ')} |\n|---|---:|---:|---:|`);
[...V3.map(T=> [`valve 3 at ${T}`, T]), ...V2.map(T=> [`valve 2 at ${T}`, T])].forEach(([label], e)=>{
  console.log(`| ${label} | ${bySeries.map(L=>{ const v = L.map(x=> x.jumps[e]).filter(Number.isFinite); return v.length ? `${fmt(med(v), 1)} [${fmt(Math.min(...v), 1)}, ${fmt(Math.max(...v), 1)}]; ${v.length}/${L.length}` : `none; 0/${L.length}`; }).join(' | ')} |`);
});

// each series' median chromatogram
const median = bySeries.map(L=> Float64Array.from({ length: at(1379) }, (_, i)=> med(L.map(x=> x.y[i]))));
// least squares on the kept points (normal equations, Gaussian elimination with partial pivoting): the coefficients
function lsq(cols, y, keep){
  const K = cols.length, G = cols.map(a=> cols.map(b=> a.reduce((q, v, i)=> q + (keep[i] ? v*b[i] : 0), 0))), r = cols.map(a=> a.reduce((q, v, i)=> q + (keep[i] ? v*y[i] : 0), 0));
  for (let c = 0; c < K; c++){
    let p = c;
    for (let i = c + 1; i < K; i++) if (Math.abs(G[i][c]) > Math.abs(G[p][c])) p = i;
    [G[c], G[p]] = [G[p], G[c]]; [r[c], r[p]] = [r[p], r[c]];
    for (let i = c + 1; i < K; i++){ const f = G[i][c]/G[c][c]; for (let k = c; k < K; k++) G[i][k] -= f*G[c][k]; r[i] -= f*r[c]; }
  }
  const beta = new Array(K).fill(0);
  for (let c = K - 1; c >= 0; c--){ let s = r[c]; for (let k = c + 1; k < K; k++) s -= G[c][k]*beta[k]; beta[c] = s/G[c][c]; }
  return beta;
}
const curve = (cols, beta)=> cols[0].map((_, i)=> cols.reduce((s, col, k)=> s + beta[k]*col[i], 0));
console.log('\n## Valve 2: the median chromatogram less a smooth curve, 53–110 s\n');
console.log('| series | residual sd away from both (units) | largest residual within ± 1.5 s of 60.6 s | of 72 s |\n|---|---:|---:|---:|');
median.forEach((m, s)=>{
  const idx = Array.from({ length: at(110) - at(53) + 1 }, (_, k)=> at(53) + k), t = idx.map(i=> i*DT), y = idx.map(i=> m[i]);
  const cols = [...[2, 5, 12, 30].map(tau=> t.map(v=> Math.exp(-(v - 48)/tau))), t.map(()=> 1), t.map(v=> (v - 80)/30)];
  const keep = t.map(v=> V2.every(T=> Math.abs(v - T) > 2.5)), fit = curve(cols, lsq(cols, y, keep)), r = y.map((v, i)=> v - fit[i]);
  const kept = r.filter((_, i)=> keep[i]), sd = Math.sqrt(kept.reduce((q, v)=> q + v*v, 0)/kept.length);
  const near = T => Math.max(...r.filter((_, i)=> Math.abs(t[i] - T) <= 1.5).map(Math.abs));
  console.log(`| ${LABEL[s]} | ${fmt(sd, 2)} | ${fmt(near(60.6), 2)} | ${fmt(near(72), 2)} |`);
});

// an apex in a median chromatogram: a parabola through the top three points of the window, over the window's line
function apex(m, a, b){
  const [c0, c1] = line(m, [a - 1, a], [b, b + 1]);
  let k = at(a);
  for (let i = at(a); i <= at(b); i++) if (m[i] - c1*i*DT > m[k] - c1*k*DT) k = i;
  const y0 = m[k - 1] - c0 - c1*(k - 1)*DT, y1 = m[k] - c0 - c1*k*DT, y2 = m[k + 1] - c0 - c1*(k + 1)*DT;
  return (k + 0.5*(y0 - y2)/(y0 - 2*y1 + y2))*DT;
}
const APEX = [['the sample\'s O₂', 299.5, 304.5], ['S310', 308.6, 311.4], ['the sample\'s N₂', 329, 335.5], ['S340', 338, 342.5],
  ['P232', 231, 234.5], ['P265', 262, 267.5]];
console.log('\n## After the reconnections: the apexes in the median chromatograms (s)\n');
console.log(`| peak | ${LABEL.join(' | ')} |\n|---|---:|---:|---:|`);
const apexes = APEX.map(([label, a, b])=> ({ label, v: median.map(m=> apex(m, a, b)) }));
for (const { label, v } of apexes) console.log(`| ${label} | ${v.map(x=> fmt(x, 2)).join(' | ')} |`);
const A = Object.fromEntries(apexes.map(({ label, v })=> [label, v]));
console.log(`\nS310 − the sample's O₂: ${A.S310.map((v, s)=> fmt(v - A['the sample\'s O₂'][s], 2)).join(', ')} s; S340 − the sample's N₂: ${A.S340.map((v, s)=> fmt(v - A['the sample\'s N₂'][s], 2)).join(', ')} s; S310 − P232: ${A.S310.map((v, s)=> fmt(v - A.P232[s], 2)).join(', ')} s; S340 − P265: ${A.S340.map((v, s)=> fmt(v - A.P265[s], 2)).join(', ')} s (A, B, standards).`);

console.log('\n## After the reconnections: the areas (medians; A / B with its 95 % interval), and ρ with the sample\'s O₂\n');
console.log(`| peak | ${LABEL.join(' | ')} | A / B | ρ with O₂'s area, A / B |\n|---|---:|---:|---:|---:|---:|`);
const rank = a =>{ const o = a.map((v, i)=> [v, i]).sort((x, y)=> x[0] - y[0]), r = new Array(a.length); o.forEach(([, i], k)=>{ r[i] = k; }); return r; };
const rho = (a, b)=>{ const x = rank(a), y = rank(b), c = (a.length - 1)/2; let sxy = 0, sxx = 0, syy = 0; x.forEach((v, i)=>{ sxy += (v - c)*(y[i] - c); sxx += (v - c)**2; syy += (y[i] - c)**2; }); return sxy/Math.sqrt(sxx*syy); };
const medOf = key => bySeries.map(L=> med(L.map(x=> x[key]).filter(Number.isFinite)));
for (const key of ['after 126 s', 'P232', 'P265', 'S310', 'S340', 'P1244', 'step']){
  const L = [0, 1].map(s=> bySeries[s].filter(x=> Number.isFinite(x[key])));
  const draws = Array.from({ length: NB }, ()=> med(resample(L[0], x=> x.file, rnd).map(x=> x[key]))/med(resample(L[1], x=> x.file, rnd).map(x=> x[key])));
  const r = L.map(l=> rho(l.map(x=> x[key]), l.map(x=> x.O2)));
  console.log(`| ${key} | ${medOf(key).map(v=> fmt(v, 1)).join(' | ')} | ${fmt(med(L[0].map(x=> x[key]))/med(L[1].map(x=> x[key])))} [${fmt(quant(draws, 0.025))}, ${fmt(quant(draws, 0.975))}] | ${r.map(v=> fmt(v, 2)).join(' / ')} |`);
}
const M = Object.fromEntries(['P232', 'P265', 'S310', 'S340', 'stepT'].map(k=> [k, medOf(k)]));
console.log(`\nThe 0–48 s isolation's pair over the 126–216 s one's: P232 / S310 ${M.P232.map((v, s)=> fmt(v/M.S310[s], 2)).join(', ')}; P265 / S340 ${M.P265.map((v, s)=> fmt(v/M.S340[s], 2)).join(', ')} (A, B, standards; the isolations' lengths 48/90 = ${fmt(48/90, 2)}). N₂ over O₂: S340 / S310 ${M.S340.map((v, s)=> fmt(v/M.S310[s], 2)).join(', ')}; P265 / P232 ${M.P265.map((v, s)=> fmt(v/M.P232[s], 2)).join(', ')}. The step's time ${M.stepT.map(v=> fmt(v, 2)).join(', ')} s.`);
/* The 690 s isolation's release after 1170 s, two close peaks on a steep baseline: in each median chromatogram two
   Gaussians of one σ (0.30–0.60 s) and a line on 1236–1251 s, their centres on a grid of 0.05 s, the coefficients by
   least squares (unit-area Gaussians: their coefficients are the areas) */
const release = median.map(m=>{
  const idx = Array.from({ length: at(1251) - at(1236) + 1 }, (_, k)=> at(1236) + k), t = idx.map(i=> i*DT), y = idx.map(i=> m[i]), keep = t.map(()=> true);
  const g = (mu, sg)=> t.map(v=> Math.exp(-0.5*((v - mu)/sg)**2)/(sg*Math.sqrt(2*Math.PI)));
  let best = { sse: Infinity };
  for (let sg = 0.3; sg <= 0.601; sg += 0.05) for (let m1 = 1242; m1 <= 1244; m1 += 0.05) for (let m2 = m1 + 0.5; m2 <= 1245.5; m2 += 0.05){
    const cols = [g(m1, sg), g(m2, sg), t.map(()=> 1), t.map(v=> v - 1243)], beta = lsq(cols, y, keep), fit = curve(cols, beta);
    const sse = y.reduce((q, v, i)=> q + (v - fit[i])**2, 0);
    if (sse < best.sse) best = { sse, m1, m2, sg, beta };
  }
  return best;
});
console.log(`The 690 s isolation's release (two Gaussians of one σ in the median chromatograms): ${release.map(r=> `${fmt(r.beta[0], 0)} at ${fmt(r.m1, 2)} s + ${fmt(r.beta[1], 0)} at ${fmt(r.m2, 2)} s, σ ${fmt(r.sg, 2)} s (second / first ${fmt(r.beta[1]/r.beta[0], 1)})`).join('; ')} (A, B, standards).`);
console.log('\n## The level around the step at ≈ 305 s: the median chromatogram (each less its 100–115 s), means (units)\n');
console.log(`| series | 240–258 and 270–282 s | 312–328 s | 345–352 s | 470–478 s |\n|---|---:|---:|---:|---:|`);
const mean = (m, ...wins)=>{ let s = 0, n = 0; for (const [a, b] of wins) for (let i = at(a); i <= at(b); i++){ s += m[i]; n++; } return s/n; };
median.forEach((m, s)=> console.log(`| ${LABEL[s]} | ${fmt(mean(m, [240, 258], [270, 282]), 1)} | ${fmt(mean(m, [312, 328]), 1)} | ${fmt(mean(m, [345, 352]), 1)} | ${fmt(mean(m, [470, 478]), 1)} |`));

console.log('\n## The feature after the 126 s switch against the sample\'s H₂, B\'s files\n');
console.log('| file | n | H₂\'s area, median [range] | the feature\'s area, median | its slope on H₂\'s area (% of it) ± se |\n|---|---:|---:|---:|---:|');
for (const file of [...new Set(bySeries[1].map(x=> x.file))]){
  const L = bySeries[1].filter(x=> x.file === file && Number.isFinite(x.H2)), h = L.map(x=> x.H2), p = L.map(x=> x['after 126 s']);
  const hm = h.reduce((q, v)=> q + v, 0)/h.length, pmn = p.reduce((q, v)=> q + v, 0)/p.length, sxx = h.reduce((q, v)=> q + (v - hm)**2, 0);
  const b = h.reduce((q, v, i)=> q + (v - hm)*(p[i] - pmn), 0)/sxx, res = p.map((v, i)=> v - pmn - b*(h[i] - hm)), se = Math.sqrt(res.reduce((q, v)=> q + v*v, 0)/(L.length - 2)/sxx);
  console.log(`| ${file} | ${L.length} | ${fmt(med(h), 0)} [${fmt(Math.min(...h), 0)}, ${fmt(Math.max(...h), 0)}] | ${fmt(med(p), 1)} | ${fmt(100*b, 2)} ± ${fmt(100*se, 2)} |`);
}
