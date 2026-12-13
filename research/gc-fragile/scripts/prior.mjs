/* Is a prior on S310's area from its series worth it? At each free fit, the covariance of the
   areas (pinv of JᵀJ at the solution, as the engine takes the sd), then a prior on S310's area of
   sd τ added (Sherman–Morrison): τ the series' own scatter of S310's areas (1.4826·MAD over its
   free fits), or 0 (S310 known exactly: the most a prior could give). Prints, per set, the
   correlation of O₂'s and H₂'s areas with S310's, their sd with the prior against without, and
   how far the prior would pull S310 (its weight against the fit's).
     node prior.mjs DATA OUT FREE
   Prints aggregates only. */
import path from 'node:path';
import { listFiles, readFile } from '../../gc-speed/scripts/lib.mjs';
import { engine } from './engine.mjs';
import { load, flat, finitePoints, eig, e, med, quant } from './lib.mjs';

const [DATA, OUT, FREE] = process.argv.slice(2);
const { E, method } = await engine('', path.join(OUT, 'engines'));
const fit = E.fitDefaults(method.fit), win = method.windows[0];
const data = Object.fromEntries(listFiles(DATA).map(f=> [f.name, readFile(DATA, f.file)]));
const F = flat(load(OUT, FREE)).filter(x=> x.w && x.w.p);
const mad = a =>{ const m = med(a); return 1.4826*med(a.map(v=> Math.abs(v - m))); };
const tau = Object.fromEntries([...new Set(F.map(x=> x.file))].map(f=> [f, mad(F.filter(x=> x.file === f).map(x=> x.w.peaks[2].area))]));
const out = F.map(x=>{
  const { t, y } = finitePoints(data[x.file], x.j), P = E.windowProblem(t, y, win, fit, x.w.excluded, x.w.p), n = P.nPar, p = Float64Array.from(x.w.p);
  P.residuals(p);
  const J = P.jacobian(p), G = new Float64Array(n*n);
  for (let r = 0; r < P.m; r++) for (let a = 0; a < n; a++){ const v = J[r*n + a]*P.sc[a]; if (v) for (let b = 0; b < n; b++) G[a*n + b] += v*J[r*n + b]*P.sc[b]; }
  // C = D (DGD)⁺ D, the pseudo-inverse cut at 1e-13 of the largest eigenvalue
  const { val, vec } = eig(G, n), top = Math.max(...val), C = (a, b)=>{ let s = 0; for (let k = 0; k < n; k++) if (val[k] > 1e-13*top) s += vec[a*n + k]*vec[b*n + k]/val[k]; return s*P.sc[a]*P.sc[b]; };
  const S = 16, vS = C(S, S), T2 = tau[x.file]**2;
  const gas = a =>{ const v = C(a, a), c = C(a, S), rho = c/Math.sqrt(v*vS); return { rho, prior: Math.sqrt(1 - c*c/(v*(T2 + vS))), known: Math.sqrt(1 - rho*rho) }; };
  return { std: x.std, H: gas(0), O: gas(8), pull: vS/(vS + T2), sdS: Math.sqrt(vS), tau: tau[x.file] };
});
console.log(`# A series prior on S310's area (${out.length} free fits)\n`);
console.log('| set | S310: fit sd, series scatter τ (median) | the prior\'s pull on S310 (median [90 %]) | ρ(O₂, S310) median [5 %, 95 %] | O₂ sd with the prior / without: median [10 %] | S310 known: O₂ sd ratio, median [10 %] | ρ(H₂, S310) median | H₂ sd ratio with the prior, median [10 %] |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|');
for (const [s, f] of [['runs', x=> !x.std], ['standards', x=> x.std]]){
  const R = out.filter(f);
  console.log(`| ${s} | ${e(med(R.map(r=> r.sdS)))}, ${e(med(R.map(r=> r.tau)))} | ${e(med(R.map(r=> r.pull)), 3)} [${e(quant(R.map(r=> r.pull), 0.9), 3)}] | ${e(med(R.map(r=> r.O.rho)))} [${e(quant(R.map(r=> r.O.rho), 0.05))}, ${e(quant(R.map(r=> r.O.rho), 0.95))}] | ${e(med(R.map(r=> r.O.prior)), 3)} [${e(quant(R.map(r=> r.O.prior), 0.1), 3)}] | ${e(med(R.map(r=> r.O.known)), 3)} [${e(quant(R.map(r=> r.O.known), 0.1), 3)}] | ${e(med(R.map(r=> r.H.rho)))} | ${e(med(R.map(r=> r.H.prior)), 3)} [${e(quant(R.map(r=> r.H.prior), 0.1), 3)}] |`);
}
