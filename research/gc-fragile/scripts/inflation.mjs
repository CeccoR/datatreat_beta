/* The noise's correlation and the likelihood ratios: how much more variance than white noise the
   smoothed noise gives the directions of S310's six shape parameters (each Jacobian column with
   the fit's other columns projected out: a'Ra / a'a, R the correlation by lag), with R from the
   free fits' own residuals (lags 1–4, median over the fits) and from the user's clean stretches.
     node inflation.mjs DATA OUT FREE
   Prints aggregates only. */
import path from 'node:path';
import { DEFAULT_METHOD, windowCurves } from '../../../gc-tcd.js';
import { listFiles, readFile } from '../../gc-speed/scripts/lib.mjs';
import { engine } from './engine.mjs';
import { load, flat, finitePoints, e, med, quant } from './lib.mjs';

const [DATA, OUT, FREE] = process.argv.slice(2);
const { E, method } = await engine('', path.join(OUT, 'engines'));
const fit = E.fitDefaults(method.fit), win = method.windows[0];
const data = Object.fromEntries(listFiles(DATA).map(f=> [f.name, readFile(DATA, f.file)]));
const F = flat(load(OUT, FREE)).filter(x=> x.w && x.w.p);
const pts = x => finitePoints(data[x.file], x.j);
// the residuals' correlation by lag 1–4
const acf = F.map(x=>{ const d = data[x.file], c = windowCurves(d.t, d.cols[x.j], DEFAULT_METHOD, x.w), r = c.residual, n = r.length, v = r.reduce((s, q)=> s + q*q, 0)/n;
  return [1, 2, 3, 4].map(k=>{ let s = 0; for (let i = k; i < n; i++) s += r[i]*r[i - k]; return s/(n - k)/v; }); });
const rho = [0, 1, 2, 3].map(k=> med(acf.map(a=> a[k])));
const ratio = (a, R)=>{ let num = 0, den = 0; for (let i = 0; i < a.length; i++){ den += a[i]*a[i]; let s = a[i]; for (let k = 1; k <= R.length; k++){ if (i - k >= 0) s += R[k - 1]*a[i - k]; if (i + k < a.length) s += R[k - 1]*a[i + k]; } num += a[i]*s; } return num/den; };
const out = { own: [], user: [] }, USER = [0.80, 0.40, 0.08];
for (const x of F.filter((_, i)=> i % 4 === 0)){
  const { t, y } = pts(x), P = E.windowProblem(t, y, win, fit, x.w.excluded, x.w.p), n = P.nPar, N = P.tw.length;
  P.residuals(Float64Array.from(x.w.p));
  const J = P.jacobian(Float64Array.from(x.w.p)), col = c => Float64Array.from({ length: N }, (_, r)=> J[r*n + c]);
  const S = [18, 19, 20, 21, 22, 23], others = [...Array(n).keys()].filter(c=> !S.includes(c));
  // an orthonormal basis of the other columns (modified Gram–Schmidt), then each S310 column less its projection
  const Q = [];
  for (const c of others){ const v = col(c); for (const q of Q){ let d = 0; for (let i = 0; i < N; i++) d += q[i]*v[i]; for (let i = 0; i < N; i++) v[i] -= d*q[i]; } const nv = Math.hypot(...v); if (nv > 1e-12) Q.push(v.map(z=> z/nv)); }
  for (const c of S){ const v = col(c); for (const q of Q){ let d = 0; for (let i = 0; i < N; i++) d += q[i]*v[i]; for (let i = 0; i < N; i++) v[i] -= d*q[i]; } if (Math.hypot(...v) < 1e-9) continue; out.own.push(ratio(v, rho)); out.user.push(ratio(v, USER)); }
}
console.log(`residuals' correlation by lag 1–4 (median over ${F.length} fits): ${rho.map(v=> e(v)).join(', ')}; 1 + 2Σρ = ${e(1 + 2*rho.reduce((s, v)=> s + v, 0))}`);
for (const k of ['own', 'user']) console.log(`S310's shape directions, a'Ra/a'a with ${k === 'own' ? 'the fits\' residuals\'' : 'the clean stretches\''} R: median ${e(med(out[k]))} [10 %, 90 %: ${e(quant(out[k], 0.1))}, ${e(quant(out[k], 0.9))}] over ${out[k].length} columns`);
