/* The solver's numerical robustness on synthetic least-squares problems (no user data): each
   factor of solver.part.js ('svd' the engine's, 'more', 'chol', 'cholF', with csne, fb and fbc) runs
   leastSquaresTrf (trfX) from the same start on problems made to break it:
     rank     two areas on the same Gaussian (a rank-deficient J at every point);
     zero     a parameter the model does not use (a zero column);
     near     two Gaussians 0.002 σ apart (columns correlated beyond 0.9999);
     bound    the minimum outside a bound (k ≥ 0 where the data decay with k < 0): active at the end;
     nan      residuals NaN beyond a line the steps cross (scipy: the trust region shrunk);
     nanJ     a column of J NaN beyond a line the steps cross (the residuals finite);
     scale    parameters of scales 1e−6 and 1e6 with x_scale left at 1;
     soft     a glitch in the data, the soft-L1 loss (the robust pass's);
   and prints each one's final cost against svd's, its status, evaluations, the largest
   |x − x_svd| relative to the parameter's own scale, and whether every value is finite:
     node robust.mjs OUT */
import path from 'node:path';
import { engine, R_SPEC } from './engine.mjs';

const [OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const { E } = await engine(`${R_SPEC},port`, path.join(OUT, 'engines'));
let seed = 11;
const rnd = ()=>{ seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed + 0.5)/4294967296; };
const gauss = ()=> Math.sqrt(-2*Math.log(rnd()))*Math.cos(2*Math.PI*rnd());
const T = Float64Array.from({ length: 200 }, (_, i)=> i*0.05);
const G = (t, mu, s)=> Math.exp(-0.5*((t - mu)/s)**2);
// a problem: model(x, t), its columns by central differences, start, bounds, data
function problem(name, model, x0, lo, hi, truth, { glitch = false, loss = 'linear', xScale = null, nanIf = null, nanJ = null } = {}){
  const y = T.map(t=> model(truth, t) + 0.01*gauss());
  if (glitch) for (let i = 90; i < 94; i++) y[i] += 5;
  const n = x0.length, m = T.length;
  const fun = x =>{ const r = new Float64Array(m); for (let i = 0; i < m; i++) r[i] = nanIf && nanIf(x) ? NaN : (model(x, T[i]) - y[i])/0.01; return r; };
  const jac = x =>{
    const J = new Float64Array(m*n);
    for (let j = 0; j < n; j++){
      const h = 1e-6*Math.max(1, Math.abs(x[j])), a = Float64Array.from(x), b = Float64Array.from(x);
      a[j] += h; b[j] -= h;
      for (let i = 0; i < m; i++) J[i*n + j] = nanJ && nanJ(x) && j === 2 ? NaN : (model(a, T[i]) - model(b, T[i]))/(2*h*0.01);
    }
    return J;
  };
  return { name, fun, jac, x0: Float64Array.from(x0), lo: Float64Array.from(lo), hi: Float64Array.from(hi), loss, xScale };
}
const I = Infinity;
const P = [
  problem('rank', (x, t)=> (x[0] + x[1])*G(t, x[2], x[3]) + x[4], [1, 1, 4, 1, 0], [-I, -I, 0, 0.1, -I], [I, I, 10, 5, I], [1.5, 0.5, 5, 0.8, 0.2]),
  problem('zero', (x, t)=> x[0]*G(t, x[1], x[2]) + x[3], [1, 4, 1, 0, 3], [-I, 0, 0.1, -I, -I], [I, 10, 5, I, I], [2, 5, 0.8, 0.2, 0]),
  problem('near', (x, t)=> x[0]*G(t, x[2], x[4]) + x[1]*G(t, x[3], x[4]) + x[5], [1, 1, 4.9, 5.1, 1, 0], [-I, -I, 0, 0, 0.1, -I], [I, I, 10, 10, 5, I], [1, 1, 5, 5.002, 0.8, 0.2]),
  problem('bound', (x, t)=> x[0]*Math.exp(-x[1]*t) + x[2], [1, 0.5, 0], [-I, 0, -I], [I, 5, I], [1, -0.05, 0]),
  problem('nan', (x, t)=> x[0]*G(t, x[1], x[2]) + x[3], [1, 2, 1, 0], [-I, 0, 0.1, -I], [I, 10, 5, I], [2, 5, 0.8, 0.2], { nanIf: x => x[1] > 4.5 && x[2] > 1.2 }),
  problem('nanJ', (x, t)=> x[0]*G(t, x[1], x[2]) + x[3], [1, 2, 1, 0], [-I, 0, 0.1, -I], [I, 10, 5, I], [2, 5, 0.8, 0.2], { nanJ: x => x[1] > 4 }),
  problem('scale', (x, t)=> 1e6*x[0]*G(t, x[1], x[2]) + 1e-6*x[3], [1e-6, 4, 1, 1e6], [-I, 0, 0.1, -I], [I, 10, 5, I], [2e-6, 5, 0.8, 2e5]),
  problem('soft', (x, t)=> x[0]*G(t, x[1], x[2]) + x[3], [1, 4, 1, 0], [-I, 0, 0.1, -I], [I, 10, 5, I], [2, 5, 0.8, 0.2], { glitch: true, loss: 'soft_l1' }),
];
const LA = [['svd', {}], ['more', { la: 'more' }], ['chol', { la: 'chol' }], ['cholF', { la: 'cholF' }], ['cholF+eq', { la: 'cholF', eq: true }], ['cholF+fb', { la: 'cholF', fb: true }], ['cholF+eq+fb', { la: 'cholF', eq: true, fb: true }], ['cholF+eq+fbc', { la: 'cholF', eq: true, fbc: true }]];
console.log('| problem | factor | cost (svd\'s) | Δcost | status | evaluations | max |Δx| / scale | finite |\n|---|---|---:|---:|---:|---:|---:|---|');
for (const p of P){
  let ref = null;
  for (const [name, S] of LA){
    let r;
    try { r = E.leastSquaresTrf(p.fun, p.jac, p.x0, p.lo, p.hi, { solver: S, loss: p.loss, fScale: 3, xScale: p.xScale, maxNfev: 2000, ftol: 1e-8 }); }
    catch(err){ console.log(`| ${p.name} | ${name} | threw: ${err.message} | | | | | |`); continue; }
    ref ||= r;
    const dx = Math.max(...Array.from(r.x, (v, i)=> Math.abs(v - ref.x[i])/Math.max(1e-300, Math.abs(ref.x[i]), p.name === 'scale' ? 0 : 1)));
    console.log(`| ${p.name} | ${name} | ${ref.cost.toFixed(4)} | ${(r.cost - ref.cost).toExponential(1)} | ${r.status} | ${r.nfev} | ${dx.toExponential(1)} | ${Array.from(r.x).every(Number.isFinite) && Number.isFinite(r.cost) ? 'yes' : 'NO'} |`);
  }
}
