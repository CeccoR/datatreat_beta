/* The linear algebra alone, on the solver's own matrices: R runs the captured problems (capture.mjs)
   with its trace on, keeping every k-th augmented Jacobian of the trust-region loop (Jh scaled by
   Coleman–Li's d, its diagH rows, f); on each, the subproblem's factors ('svd': the engine's svdThin,
   'jac' with jtol, 'more', 'chol', 'cholF') solve the Gauss–Newton step and the step at the trust
   region's boundary (Δ a tenth of the Gauss–Newton step's norm, α from none), against svdThin's:
     node lacheck.mjs OUT [--every=10] [--max=400]
   Prints: the scaled J's condition number (σmax/σmin, svdThin's) by quantile, the rank-deficient
   ones (scipy's test), each factor's relative error of the two steps (quantiles), and its time a
   call (interleaved, the matrices copied each time); and sdChol's diagonal of pinv(JᵀJ) against
   pinvDiagSym's. Aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { engine, R_SPEC } from './engine.mjs';
import { arg } from '../../gc-p2d-speed/scripts/jobs.mjs';

const [OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const en = await engine(`${R_SPEC},port`, path.join(OUT, 'engines')), E = en.E;
const probs = v8.deserialize(fs.readFileSync(path.join(OUT, 'problems.bin')));
const fitOf = p => ({ ...p.fit, x: { ...p.fit.x, solver: {} } });
E.SOLVER_STATS.on = true;
E.SOLVER_STATS.trace = { every: Number(arg('every', 10)), max: Number(arg('max', 400)), list: [] };
for (const p of probs){ E.FIT_STATS.ctx = p.ctx; try { E.fitPeaks(p.t, p.y, p.win, fitOf(p), p.start); } catch { /* a failed fit keeps its matrices */ } }
const mats = E.SOLVER_STATS.trace.list;
E.SOLVER_STATS.on = false;
const q = (a, p)=>{ const s = a.filter(Number.isFinite).sort((x, y)=> x - y); return s.length ? s[Math.floor((s.length - 1)*p)] : NaN; };
const g = v => v.toExponential(1), K = E.LACHECK;
const cond = mats.map(t=>{ const { s } = K.svdThin(Float64Array.from(t.A), t.m + t.n, t.n, Float64Array.from(t.b)); return s[0]/s[t.n - 1]; });
console.log(`${mats.length} matrices (${mats[0].m + mats[0].n} × ${mats[0].n} and the like); the scaled J's σmax/σmin: median ${g(q(cond, 0.5))}, 90 % ${g(q(cond, 0.9))}, max ${g(q(cond, 1))}; rank-deficient by scipy's test (σmin ≤ EPS·m·σmax): ${cond.filter((c, i)=> !(1/c > 2.220446049250313e-16*mats[i].m)).length}\n`);
const LA = ['svd', 'jac', 'jtol8', 'more', 'chol', 'cholF', 'cholF+csne', 'cholF+csne2'];
const solveBy = (la, t, Delta)=>{
  const S = la === 'jtol8' ? { la: 'jac', jtol: 1e-8 } : { la: la.split('+')[0], csne: la.endsWith('csne') ? 1 : la.endsWith('csne2') ? 2 : 0 };
  const fac = K.factor(S, t, Float64Array.from(t.A), Float64Array.from(t.b));
  return fac.solve(Delta, null)[0];
};
const rel = (a, b)=>{ let d = 0, n = 0; for (let i = 0; i < a.length; i++){ d += (a[i] - b[i])**2; n += b[i]**2; } return Math.sqrt(d/n); };
console.log('| factor | Gauss–Newton step: rel. error median / 90 % / max | boundary step (Δ = ‖p_GN‖/10): median / 90 % / max | µs a call | × svdThin |\n|---|---:|---:|---:|---:|');
// the Gauss–Newton step where scipy's test finds J of full rank; Δ for the boundary step a tenth of its norm, else of the gradient's
const full = cond.map((c, i)=> 1/c > 2.220446049250313e-16*mats[i].m);
const ref = mats.map((t, i)=> ({ gn: full[i] ? solveBy('svd', t, Infinity) : null }));
mats.forEach((t, i)=>{ ref[i].D = 0.1*Math.hypot(...(ref[i].gn || t.gH)); ref[i].tr = solveBy('svd', t, ref[i].D); });
const times = LA.map(()=> 0);
for (let r = 0; r < 3; r++) mats.forEach((t, i)=>{ for (let k = 0; k < LA.length; k++){ const j = (k + r + i) % LA.length, t0 = performance.now(); solveBy(LA[j], t, ref[i].D); times[j] += performance.now() - t0; } });
LA.forEach((la, k)=>{
  const e1 = mats.map((t, i)=> full[i] ? rel(solveBy(la, t, Infinity), ref[i].gn) : NaN), e2 = mats.map((t, i)=> rel(solveBy(la, t, ref[i].D), ref[i].tr));
  console.log(`| ${la} | ${g(q(e1, 0.5))} / ${g(q(e1, 0.9))} / ${g(q(e1, 1))} | ${g(q(e2, 0.5))} / ${g(q(e2, 0.9))} / ${g(q(e2, 1))} | ${(1000*times[k]/(3*mats.length)).toFixed(0)} | ×${(times[0]/times[k]).toFixed(2)} |`);
});
// sdChol: the sd's diagonal of pinv(JᵀJ), invDiag against pinvDiagSym, on each matrix's JhᵀJh
const sdErr = mats.map(t=>{
  const { m, n, Jh } = t, G = new Float64Array(n*n);
  for (let i = 0; i < m; i++) for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) G[a*n + c] += Jh[i*n + a]*Jh[i*n + c];
  const a = K.invDiag(G, n), b = K.pinvDiagSym(G, n);
  return Math.max(...Array.from(a, (v, i)=> Math.abs(v - b[i])/Math.abs(b[i])));
});
const tm = [0, 0];
mats.forEach(t=>{ const { m, n, Jh } = t, G = new Float64Array(n*n); for (let i = 0; i < m; i++) for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) G[a*n + c] += Jh[i*n + a]*Jh[i*n + c];
  [K.invDiag, K.pinvDiagSym].forEach((f, k)=>{ const t0 = performance.now(); f(G, n); tm[k] += performance.now() - t0; }); });
console.log(`\nsdChol: diag of pinv(JᵀJ) by Cholesky against pinvDiagSym: largest relative difference median ${g(q(sdErr, 0.5))}, 90 % ${g(q(sdErr, 0.9))}, max ${g(q(sdErr, 1))}; ${(1000*tm[0]/mats.length).toFixed(0)} µs against ${(1000*tm[1]/mats.length).toFixed(0)} µs a call`);
