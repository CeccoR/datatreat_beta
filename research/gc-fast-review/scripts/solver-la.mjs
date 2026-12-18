/* The normal equations' trust-region step (gc-fast-solver's cholF + eq, with fb's switch to
   svdThin where the equilibrated Cholesky's squared pivots spread over 1e12) against svdThin's,
   on synthetic matrices of the window's shape (no user data), made to find where the switch
   fails to fire while the step is wrong:
     node solver-la.mjs SCRATCH [--n=32] [--m=320] [--reps=40]
   (SCRATCH: a folder for the engine's module.) The families, each over a range of cond(J):
     svd      J = U diag(σ) Vᵀ, σ log-spaced over the condition number, U, V random orthonormal;
     pair     well-conditioned columns, then pairs of them made near-redundant (correlation 1 − δ);
     chain    a near-dependency spread over k columns with large coefficients (the case where
              Cholesky's pivots understate cond(J): the smallest is ‖Σ cᵢ aᵢ‖², σmin² that over
              1 + Σ cᵢ²);
     kahan    Kahan's matrix (its triangular factor's diagonal hides its smallest singular value);
     scaled   svd's, its columns scaled over 1e±6 (the equilibration's case).
   For each matrix: cond(J) (svdThin's σmax/σmin of the scaled, augmented J), the pivots' spread,
   cond of the equilibrated J (unit columns), whether fb fires, the Gauss–Newton step's and the boundary step's relative error (Δ a tenth of
   the Gauss–Newton step's norm) of H's step (cholF + eq, or svdThin's where fb fires) against
   svdThin's, and the predicted reduction from the Gram matrix (selectStepQ's) against the one
   from J (selectStep's); and whether a condition estimate of the equilibrated Gram matrix from its
   Cholesky factor (LAPACK's dpocon: Hager's method, O(n²)) would catch what the spread misses; and
   H′, the solver with that estimate in fb's place (gc-fast-solver's fbc: the engine's own estimate,
   from cholFactor, svdThin's way above 1e12): where it fires, and its steps silent and off by more
   than 1e−6 and 1e−3 of svdThin's (gc-fast's FINAL.md: the Kahan and svd families at cond(J)
   1e6–1e8 must have none). Prints, by family and band of cond(J): the share fb takes, the errors'
   median and largest, and the matrices whose step is off by > 1e−3 with fb silent. */
import path from 'node:path';
import { engine, R_SPEC } from '../../gc-fast-solver/scripts/engine.mjs';
import { arg, positional, rng, quant } from '../../gc-fast/scripts/lib.mjs';
import { judgeMatrix, dot } from './solver-lib.mjs';

const [SCR] = positional(), n = Number(arg('n', 32)), m = Number(arg('m', 320)), REPS = Number(arg('reps', 40));
if (!SCR){ console.error('node solver-la.mjs SCRATCH [--n=32] [--m=320] [--reps=40]'); process.exit(1); }
const { E } = await engine(`${R_SPEC},port`, path.join(SCR, 'engines')), K = E.LACHECK;
const Z = rng(20261215), e = v => Number.isFinite(v) ? v.toExponential(1) : '—';
// an m × k matrix (row-major) with orthonormal columns: Gaussian, Gram–Schmidt twice
function orth(rows, k){
  const Q = Float64Array.from({ length: rows*k }, Z.n);
  for (let pass = 0; pass < 2; pass++) for (let j = 0; j < k; j++){
    for (let c = 0; c < j; c++){ let s = 0; for (let i = 0; i < rows; i++) s += Q[i*k + j]*Q[i*k + c]; for (let i = 0; i < rows; i++) Q[i*k + j] -= s*Q[i*k + c]; }
    let s = 0; for (let i = 0; i < rows; i++) s += Q[i*k + j]**2;
    s = Math.sqrt(s); for (let i = 0; i < rows; i++) Q[i*k + j] /= s;
  }
  return Q;
}
// U diag(σ) Vᵀ (m × n, row-major)
function svdMat(sig){
  const U = orth(m, n), V = orth(n, n), J = new Float64Array(m*n);
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++){ let s = 0; for (let k = 0; k < n; k++) s += U[i*n + k]*sig[k]*V[j*n + k]; J[i*n + j] = s; }
  return J;
}
const logSpaced = kappa => Float64Array.from({ length: n }, (_, k)=> kappa**(-k/(n - 1)));
// near-redundant pairs: columns 2i + 1 = columns 2i + √δ·(a new direction), for the first `pairs` pairs
function pairMat(delta, pairs = 4){
  const J = svdMat(logSpaced(10)), Q = orth(m, pairs);
  for (let p = 0; p < pairs; p++) for (let i = 0; i < m; i++) J[i*n + 2*p + 1] = J[i*n + 2*p] + Math.sqrt(delta)*Q[i*pairs + p]*3;
  return J;
}
// a near-dependency over k columns with coefficients c: column k−1 = Σ cᵢ aᵢ (i < k − 1) + ε·(new direction)
function chainMat(eps, k = 8, c = 30){
  const J = svdMat(logSpaced(10)), q = orth(m, 1), w = Array.from({ length: k - 1 }, (_, i)=> (i % 2 ? -1 : 1)*c*(1 + 0.1*Z.u()));
  for (let i = 0; i < m; i++){ let s = eps*q[i]*10; for (let j = 0; j < k - 1; j++) s += w[j]*J[i*n + j]; J[i*n + k - 1] = s; }
  return J;
}
// Kahan's matrix R (n × n, upper: R = diag(sᵏ)·(I − c·strict upper ones)) on top of an orthonormal Q: J = Q R
function kahanMat(theta){
  const s = Math.sin(theta), c = Math.cos(theta), Q = orth(m, n), Rk = new Float64Array(n*n), J = new Float64Array(m*n);
  for (let i = 0; i < n; i++) for (let j = i; j < n; j++) Rk[i*n + j] = s**i*(i === j ? 1 : -c);
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++){ let v = 0; for (let k = 0; k <= j; k++) v += Q[i*n + k]*Rk[k*n + j]; J[i*n + j] = v; }
  return J;
}
function scaledMat(kappa){
  const J = svdMat(logSpaced(kappa));
  for (let j = 0; j < n; j++){ const f = 10**(12*Z.u() - 6); for (let i = 0; i < m; i++) J[i*n + j] *= f; }
  return J;
}
// a traced problem as lacheck.mjs's: Jh (row-major), f, diagH (≥ 0: a few bounds active), gH = Jhᵀf; its augmented J and f
function traced(Jh, bounds){
  const f = Float64Array.from({ length: m }, Z.n), diagH = new Float64Array(n), M = m + n;
  let cmax = 0;
  for (let j = 0; j < n; j++){ let s = 0; for (let i = 0; i < m; i++) s += Jh[i*n + j]**2; cmax = Math.max(cmax, s); }
  for (let j = 0; j < bounds; j++) diagH[Math.floor(Z.u()*n)] = cmax*10**(-6*Z.u());
  const gH = new Float64Array(n);
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) gH[j] += Jh[i*n + j]*f[i];
  const A = new Float64Array(M*n), b = new Float64Array(M);
  for (let i = 0; i < m; i++){ b[i] = f[i]; for (let j = 0; j < n; j++) A[j*M + i] = Jh[i*n + j]; }
  for (let j = 0; j < n; j++) A[j*M + m + j] = Math.sqrt(diagH[j]);
  return { m, n, Jh, gH, diagH, A, b };
}
// the model's predicted reduction −(½ sᵀ(JhᵀJh + diag)s + gᵀs), from Jh (selectStep's) and from G (selectStepQ's)
function preds(t, s){
  const { Jh, diagH, gH } = t;
  let qJ = 0;
  for (let i = 0; i < m; i++){ let r = 0; for (let j = 0; j < n; j++) r += Jh[i*n + j]*s[j]; qJ += r*r; }
  for (let j = 0; j < n; j++) qJ += diagH[j]*s[j]*s[j];
  const G = new Float64Array(n*n);
  for (let i = 0; i < m; i++) for (let a = 0; a < n; a++){ const v = Jh[i*n + a]; for (let c = 0; c < n; c++) G[a*n + c] += v*Jh[i*n + c]; }
  let qG = 0;
  for (let a = 0; a < n; a++){ let r = 0; for (let c = 0; c < n; c++) r += G[a*n + c]*s[c]; qG += (r + diagH[a]*s[a])*s[a]; }
  const g = dot(gH, s);
  return [-(0.5*qJ + g), -(0.5*qG + g)];
}
/* a matrix judged (solver-lib.mjs), with H's step's predicted reduction both ways and cholF's own largest error; fbc: the
   engine's condition estimate fires (H′ takes svdThin's step), eH: H′'s step's error (0 where it is svdThin's) */
function one(Jh, bounds){
  const t = traced(Jh, bounds), j = judgeMatrix(K, t), [pJ, pG] = preds(t, (j.fb ? j.svd : j.chol).solve(j.D, null)[0]);
  const eC = Math.max(Number.isFinite(j.eGN) ? j.eGN : 0, j.eTR), fbc = !(K.factor({ la: 'cholF', eq: true, fbc: true }, t, Float64Array.from(t.A), Float64Array.from(t.b)).cond <= 1e12);
  return { ...j, ePred: Math.abs(pG - pJ)/Math.abs(pJ), eC, fbc, eH: fbc ? 0 : eC };
}
const FAM = {
  svd: [1e3, 1e4, 1e5, 3e5, 1e6, 3e6, 1e7, 1e8].map(k=> [()=> svdMat(logSpaced(k)), `κ ${e(k, 0)}`]),
  pair: [1e-4, 1e-6, 1e-8, 1e-10, 1e-12, 1e-14].map(d=> [()=> pairMat(d), `1 − ρ ≈ ${e(d, 0)}`]),
  chain: [1e-2, 1e-4, 1e-5, 1e-6, 1e-7, 1e-8].map(x=> [()=> chainMat(x), `ε ${e(x, 0)}`]),
  kahan: [1.2, 1.0, 0.8, 0.6, 0.45, 0.35].map(th=> [()=> kahanMat(th), `θ ${th}`]),
  scaled: [1e3, 1e5, 1e6, 1e7].map(k=> [()=> scaledMat(k), `κ ${e(k, 0)}, columns × 1e±6`]),
};
console.log(`${m} × ${n} (+ ${n} rows of diag(diagH)), ${REPS} matrices a cell, half with 3 bounds active (diagH > 0)\n`);
console.log('| family | cell | cond(J): median [range] | equilibrated cond(J): median [max] | spread / its square, median [min] | fb fires | GN step: rel. error median [max] (fb silent) | boundary step: median [max] (fb silent) | predicted reduction, G against J: median [max] | silent and off by > 1e−3 | H′ (fbc): fires; silent and off by > 1e−6 (> 1e−3); largest error |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
const BANDS = [[0, 1e5], [1e5, 1e6], [1e6, 1e7], [1e7, Infinity]], band = {};
for (const [fam, cells] of Object.entries(FAM)) for (const [mk, label] of cells){
  const R = Array.from({ length: REPS }, (_, r)=> one(mk(), r % 2 ? 3 : 0)), silent = R.filter(x=> !x.fb);
  R.forEach(x=>{ const b = BANDS.findIndex(([lo, hi])=> x.condEq >= lo && x.condEq < hi); (band[b] ||= []).push(x); });
  const mx = a => a.length ? Math.max(...a.filter(Number.isFinite)) : NaN, md = a => quant(a, 0.5);
  const sq = R.map(x=> x.spread/x.condEq**2);
  console.log(`| ${fam} | ${label} | ${e(md(R.map(x=> x.cond)))} [${e(Math.min(...R.map(x=> x.cond)))}, ${e(mx(R.map(x=> x.cond)))}] | ${e(md(R.map(x=> x.condEq)))} [${e(mx(R.map(x=> x.condEq)))}] | ${e(md(sq))} [${e(Math.min(...sq.filter(Number.isFinite)))}] | ${R.filter(x=> x.fb).length}/${REPS} | ${e(md(silent.map(x=> x.eGN)))} [${e(mx(silent.map(x=> x.eGN)))}] | ${e(md(silent.map(x=> x.eTR)))} [${e(mx(silent.map(x=> x.eTR)))}] | ${e(md(silent.map(x=> x.ePred)))} [${e(mx(silent.map(x=> x.ePred)))}] | ${silent.filter(x=> x.eGN > 1e-3 || x.eTR > 1e-3).length} | ${R.filter(x=> x.fbc).length}/${REPS}; ${R.filter(x=> x.eH > 1e-6).length} (${R.filter(x=> x.eH > 1e-3).length}); ${e(mx(R.map(x=> x.eH)))} |`);
}
console.log('\nBy band of the equilibrated cond(J), every family together:\n\n| equilibrated cond(J) | matrices | fb fires | silent: GN step error median [max] | boundary step median [max] | silent and off by > 1e−3 (> 1e−6) |\n|---|---:|---:|---:|---:|---:|');
BANDS.forEach(([lo, hi], b)=>{
  const R = band[b] || [], s = R.filter(x=> !x.fb), mx = a => a.length ? Math.max(...a.filter(Number.isFinite)) : NaN;
  console.log(`| ${e(lo)} – ${hi === Infinity ? '∞' : e(hi)} | ${R.length} | ${R.filter(x=> x.fb).length} | ${e(quant(s.map(x=> x.eGN), 0.5))} [${e(mx(s.map(x=> x.eGN)))}] | ${e(quant(s.map(x=> x.eTR), 0.5))} [${e(mx(s.map(x=> x.eTR)))}] | ${s.filter(x=> x.eGN > 1e-3 || x.eTR > 1e-3).length} (${s.filter(x=> x.eGN > 1e-6 || x.eTR > 1e-6).length}) |`);
});
// the triggers: fb's (the pivots' spread > 1e12) against the estimated condition of the equilibrated Gram matrix
const ALL = Object.values(band).flat(), bad = ALL.filter(x=> x.eC > 1e-3), fine = ALL.filter(x=> x.eC <= 1e-6);
console.log(`\nThe triggers, every family together (${ALL.length} matrices; cholF's own step against svdThin's): wrong by > 1e−3 ${bad.length}, right to 1e−6 ${fine.length}\n`);
console.log('| trigger | fires | catches the steps wrong by > 1e−3 | fires on steps right to 1e−6 |\n|---|---:|---:|---:|');
for (const [name, fire] of [['fb: the pivots\' spread > 1e12', x=> x.fb], ['estimated cond(G) > 1e12 (dpocon)', x=> !(x.est <= 1e12)], ['estimated cond(G) > 1e10', x=> !(x.est <= 1e10)], ['fbc: the engine\'s estimate > 1e12 (H′)', x=> x.fbc]])
  console.log(`| ${name} | ${ALL.filter(fire).length} | ${bad.filter(fire).length} of ${bad.length} | ${fine.filter(fire).length} of ${fine.length} |`);
process.exit(0);
