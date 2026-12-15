/* The linearised noise fit against the real one, on the app's own pieces:
     node lin.mjs OUT [--spec=…] [--files=REGEX] [--per=2] [--pieces=20] [--split2=REGEX] [--scale=1]
   For --per chromatograms of each file (evenly spaced), the chromatogram's fit, its noise plan's
   pieces (the app's: its clean stretches, its seeded draw; --pieces of them) and, for each gas:
   - the real noise fit of each piece (the engine's, as noiseAreas makes it);
   - the noise fit of the background alone (the window as fitted less the gas's peak, no noise):
     p̂0; and at p̂0, for each piece, one Gauss–Newton step of the piece's own problem (its
     residuals, priors and reduction; the bounds ignored): the linearised area, the matched filter
     of the fit's Jacobian there; and the Fisher sd of the area there (white noise at the problem's
     noise level).
   By series and gas: the correlation of the two areas, the real one's RMS and 95th percentile over
   the linearised one's, and the real RMS over the mean Fisher sd. Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { methodAt, arg } from '../../gc-p2d-speed/scripts/jobs.mjs';
import { quant, mean, e } from '../../gc-fragile/scripts/lib.mjs';
import { SERIES } from '../../gc-starts/scripts/series.mjs';
import { engine } from './engine.mjs';

const OUT = process.argv.slice(2).find(s=> !s.startsWith('--'));
const en = await engine(`${arg('spec', 'p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1,cache,red,reuse,jacobi')},nExport`, path.join(OUT, 'engines')), E = en.E;
const re = new RegExp(arg('files', '.')), re2 = new RegExp(arg('split2', '^$')), per = Number(arg('per', 2)), K = Number(arg('pieces', 20)), amp = Number(arg('scale', 1));
const files = v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin'))).filter(f=> re.test(f.name) && !f.d.error);
const NP = 10;   // the slots a peak of the wide engines (p2d's)
// G δ = −b by Cholesky (a relative ridge of 1e−12 of the trace); and (G⁻¹)_aa
function solve(G, b, n, a){
  const L = Float64Array.from(G);
  let tr = 0;
  for (let i = 0; i < n; i++) tr += G[i*n + i];
  for (let i = 0; i < n; i++) L[i*n + i] += 1e-12*tr/n;
  for (let j = 0; j < n; j++){
    let s = L[j*n + j];
    for (let k = 0; k < j; k++) s -= L[j*n + k]**2;
    L[j*n + j] = Math.sqrt(Math.max(s, 1e-300));
    for (let i = j + 1; i < n; i++){ let v = L[i*n + j]; for (let k = 0; k < j; k++) v -= L[i*n + k]*L[j*n + k]; L[i*n + j] = v/L[j*n + j]; }
  }
  const sub = rhs =>{
    const z = Float64Array.from(rhs);
    for (let i = 0; i < n; i++){ for (let k = 0; k < i; k++) z[i] -= L[i*n + k]*z[k]; z[i] /= L[i*n + i]; }
    for (let i = n - 1; i >= 0; i--){ for (let k = i + 1; k < n; k++) z[i] -= L[k*n + i]*z[k]; z[i] /= L[i*n + i]; }
    return z;
  };
  const ea = new Float64Array(n);
  ea[a] = 1;
  return { d: sub(Float64Array.from(b, v=> -v)), var: sub(ea)[a] };
}
const rec = [];
for (const f of files){
  const method = methodAt(en, re2.test(f.name) ? 2 : 1), fit = E.fitDefaults(method.fit), win = method.windows[0], n = f.d.cols.length;
  for (let q = 0; q < Math.min(per, n); q++){
    const { t, y } = E.finitePoints(f.d.t, f.d.cols[Math.floor((q + 0.5)*n/Math.min(per, n))]);
    E.FIT_STATS.ctx = 'free';
    const r = E.fitPeaks(t, y, win, fit), idx = E.windowIdx(t, win), starts = E.noiseStarts(E.cleanStretches(t, y).stretches, idx.length, K, E.seededBy(y));
    if (!starts.length) continue;
    const tw = Float64Array.from(idx, i=> t[i]), N = tw.length, P0 = E.windowProblem(t, y, win, fit);
    const { base, comp } = E.windowModelK(Float64Array.from(r.p), tw, r.tc, P0.npk, P0.ng, P0.nb, true, undefined, P0.kinds, P0.triD);
    win.peaks.forEach((pk, k)=>{
      if (!pk.gas) return;
      E.FIT_STATS.ctx = 'noise'; E.FIT_STATS.absent = pk.gas;
      const bg = Float64Array.from(base, (v, i)=> comp.reduce((s, c, u)=> u === k ? s : s + c[i], v)), p0 = E.fitPeaks(tw, bg, win, fit).p;
      for (const a of starts){
        let mu = 0;
        for (let i = 0; i < N; i++) mu += y[a + i];
        mu /= N;
        const yn = Float64Array.from(bg, (v, i)=> v + amp*(y[a + i] - mu)), real = E.fitPeaks(tw, yn, win, fit).areas[k];
        const P = E.windowProblem(tw, yn, win, fit, [], Float64Array.from(p0)), R = E.reduction(P, win, fit.x, false), m = R.n;
        const x = new Float64Array(m);
        R.col.forEach((c, i)=>{ if (c >= 0) x[c] = p0[i]; });
        const J = R.J(x), res = R.f(x), rows = res.length, G = new Float64Array(m*m), b = new Float64Array(m);
        for (let i = 0; i < rows; i++){ const o = i*m; for (let u = 0; u < m; u++){ const v = J[o + u]; if (v === 0) continue; b[u] += v*res[i]; for (let w = 0; w < m; w++) G[u*m + w] += v*J[o + w]; } }
        const c = R.col[NP*k], s = solve(G, b, m, c);
        rec.push({ ser: SERIES.findIndex(([, inS])=> inS(f.name)), k, real, lin: x[c] + s.d[c], fisher: Math.sqrt(s.var) });
      }
    });
  }
}
const rms = a => Math.sqrt(mean(a.map(v=> v*v)));
const corr = (a, b)=>{ const ma = mean(a), mb = mean(b); let sab = 0, saa = 0, sbb = 0; a.forEach((v, i)=>{ sab += (v - ma)*(b[i] - mb); saa += (v - ma)**2; sbb += (b[i] - mb)**2; }); return sab/Math.sqrt(saa*sbb); };
console.log(`# The linearised noise fit against the real one (${per} chromatograms a file, ${K} pieces each)\n`);
console.log('| series | gas | pieces | correlation | RMS: real / linearised | 95th percentile: real / linearised | real RMS / Fisher sd |\n|---|---|---:|---:|---:|---:|---:|');
SERIES.forEach(([name], s)=> [[0, 'H₂'], [1, 'O₂']].forEach(([k, G])=>{
  const X = rec.filter(v=> v.ser === s && v.k === k && Number.isFinite(v.real) && Number.isFinite(v.lin));
  if (!X.length) return;
  const a = X.map(v=> v.real), l = X.map(v=> v.lin);
  console.log(`| ${name.split(' ')[0]} | ${G} | ${X.length} | ${e(corr(a, l), 3)} | ${e(rms(a)/rms(l), 3)} | ${e(quant(a, 0.95)/quant(l, 0.95), 3)} | ${e(rms(a)/mean(X.map(v=> v.fisher)), 3)} |`);
}));
