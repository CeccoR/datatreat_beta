/* The detector's filter in A and in B (README §2.5): the noise's correlation by lag in the chromatograms' quiet stretch
   (520–1140 s: blocks of 20 s, each less its least-squares quadratic), by series and by file, with 95 % intervals from
   a two-stage bootstrap (the files, then the chromatograms in each), and the Gaussian filter's σ_h that gives the
   lag-1 correlation (ρ(k) = exp(−k²Δ²/4σ_h²), Δ = 0.2 s); the noise's sd and its first differences' (the high
   frequencies: a wider filter on the same noise lowers it, as σ_h^−1.5; noise added at low frequencies does not). The
   noise passes the data system's filter and nothing of the gas path, so a filter set otherwise in B would show here;
   the makeup would not.
     node noise.mjs OUT
   Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { med, quant } from '../../gc-fragile/scripts/lib.mjs';
import { SERIES } from '../../gc-starts/scripts/series.mjs';
import { seriesOf, resample, lcg, fmt } from './lib.mjs';

const OUT = process.argv[2], LAGS = 4, DT = 0.2, NB = 1000, rnd = lcg(20261214);
// one chromatogram's lag correlations (1 … LAGS) over the quiet blocks, each block less its quadratic, and the residuals' variance
function acf(t, y){
  const num = new Float64Array(LAGS + 1), cnt = new Float64Array(LAGS + 1);
  let ss = 0, n = 0;
  for (let t0 = 520; t0 < 1140; t0 += 20){
    const idx = [];
    for (let i = 0; i < t.length; i++) if (t[i] >= t0 && t[i] < t0 + 20 && Number.isFinite(y[i])) idx.push(i);
    if (idx.length < 90) continue;
    const x = idx.map(i=> (t[i] - t0 - 10)/10), S = [0, 1, 2, 3, 4].map(p=> x.reduce((q, v)=> q + v**p, 0)), T = [0, 1, 2].map(p=> x.reduce((q, v, k)=> q + v**p*y[idx[k]], 0));
    // the quadratic's coefficients by Cramer's rule on the 3 × 3 normal equations
    const G = [[S[0], S[1], S[2]], [S[1], S[2], S[3]], [S[2], S[3], S[4]]], det = m => m[0][0]*(m[1][1]*m[2][2] - m[1][2]*m[2][1]) - m[0][1]*(m[1][0]*m[2][2] - m[1][2]*m[2][0]) + m[0][2]*(m[1][0]*m[2][1] - m[1][1]*m[2][0]);
    const D = det(G), c = [0, 1, 2].map(j=> det(G.map((row, i)=> row.map((v, k)=> k === j ? T[i] : v)))/D), r = idx.map((i, k)=> y[i] - c[0] - c[1]*x[k] - c[2]*x[k]**2);
    for (let k = 0; k < r.length; k++){ ss += r[k]*r[k]; n++; for (let l = 1; l <= LAGS && k + l < r.length; l++){ num[l] += r[k]*r[k + l]; cnt[l]++; } }
  }
  return { rho: Array.from({ length: LAGS }, (_, l)=> num[l + 1]/cnt[l + 1]/(ss/n)), v: ss/n };
}
const sigmaH = r1 => Math.sqrt(-DT*DT/(4*Math.log(r1)));
const all = v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin'))).flatMap(f=> f.d.cols.map(y=> ({ file: f.name, s: seriesOf(f.name), ...acf(f.d.t, y) })));
// the noise's sd and its first differences' sd (√(2v(1 − ρ(1)))), medians
const sds = L => `${fmt(med(L.map(x=> Math.sqrt(x.v))), 2)} | ${fmt(med(L.map(x=> Math.sqrt(2*x.v*(1 - x.rho[0])))), 2)}`;
const row = (label, L, boot)=>{
  const m = Array.from({ length: LAGS }, (_, l)=> med(L.map(x=> x.rho[l])));
  if (!boot) return `| ${label} | ${L.length} | ${m.map(v=> fmt(v)).join(' | ')} | ${fmt(sigmaH(m[0]))} | ${sds(L)} |`;
  const draws = Array.from({ length: NB }, ()=>{ const b = resample(L, x=> x.file, rnd); return Array.from({ length: LAGS }, (_, l)=> med(b.map(x=> x.rho[l]))); });
  const ci = (l, f = v=> v)=>{ const v = draws.map(d=> f(d[l])); return `[${fmt(quant(v, 0.025))}, ${fmt(quant(v, 0.975))}]`; };
  return `| ${label} | ${L.length} | ${m.map((v, l)=> `${fmt(v)} ${ci(l)}`).join(' | ')} | ${fmt(sigmaH(m[0]))} ${ci(0, sigmaH)} | ${sds(L)} |`;
};
console.log(`| series or file | n | ${Array.from({ length: LAGS }, (_, l)=> `ρ(${l + 1})`).join(' | ')} | σ_h (s) from ρ(1) | noise sd | first differences' sd |\n|---|---:|${'---:|'.repeat(LAGS + 3)}`);
SERIES.forEach(([label], s)=> console.log(row(label, all.filter(x=> x.s === s), true)));
for (const file of [...new Set(all.map(x=> x.file))]) console.log(row(file, all.filter(x=> x.file === file), false));
