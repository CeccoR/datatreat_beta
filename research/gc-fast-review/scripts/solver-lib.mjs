/* What solver-la.mjs, solver-trace.mjs and solver-stress.mjs share: one trust-region matrix (as
   gc-fast-solver's SOLVER_STATS.trace keeps it: { A the scaled augmented J, column-major, b, Jh the
   scaled J, row-major, gH, diagH, m, n }) judged against svdThin's (K: the solver module's LACHECK):
   its condition numbers, the pivots' spread of cholF + eq, whether fb fires, cholF's own steps'
   errors, and a condition estimate fb could use in place of the spread. */
export const EPS = 2.220446049250313e-16;
export const relErr = (a, b)=>{ let d = 0, q = 0; for (let i = 0; i < b.length; i++){ d += (a[i] - b[i])**2; q += b[i]**2; } return Math.sqrt(d/q); };
export const dot = (a, b)=>{ let s = 0; for (let i = 0; i < a.length; i++) s += a[i]*b[i]; return s; };
/* the equilibrated Gram matrix's 1-norm condition number, estimated from its Cholesky factor as
   LAPACK's dpocon does (Hager's estimate of ‖G⁻¹‖₁: a few pairs of triangular solves, O(n²) each) */
export function condEst({ Jh, diagH, m, n }){
  const G = new Float64Array(n*n);
  for (let i = 0; i < m; i++) for (let a = 0; a < n; a++){ const v = Jh[i*n + a]; if (v !== 0) for (let c = 0; c < n; c++) G[a*n + c] += v*Jh[i*n + c]; }
  for (let a = 0; a < n; a++) G[a*n + a] += diagH[a];
  const sc = Array.from({ length: n }, (_, a)=> G[a*n + a] > 0 ? 1/Math.sqrt(G[a*n + a]) : 1);
  for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) G[a*n + c] *= sc[a]*sc[c];
  const L = new Float64Array(n*n);
  for (let j = 0; j < n; j++){
    let d = G[j*n + j];
    for (let k = 0; k < j; k++) d -= L[j*n + k]**2;
    if (!(d > 0)) return Infinity;
    L[j*n + j] = Math.sqrt(d);
    for (let i = j + 1; i < n; i++){ let q = G[i*n + j]; for (let k = 0; k < j; k++) q -= L[i*n + k]*L[j*n + k]; L[i*n + j] = q/L[j*n + j]; }
  }
  const solve = x =>{
    const y = Float64Array.from(x);
    for (let i = 0; i < n; i++){ for (let k = 0; k < i; k++) y[i] -= L[i*n + k]*y[k]; y[i] /= L[i*n + i]; }
    for (let i = n - 1; i >= 0; i--){ for (let k = i + 1; k < n; k++) y[i] -= L[k*n + i]*y[k]; y[i] /= L[i*n + i]; }
    return y;
  };
  let x = new Float64Array(n).fill(1/n), est = 0;
  for (let it = 0; it < 5; it++){
    const y = solve(x), ny = y.reduce((q, v)=> q + Math.abs(v), 0);
    if (it > 0 && ny <= est) break;
    est = ny;
    const z = solve(y.map(v=> v >= 0 ? 1 : -1));
    let j = 0;
    for (let i = 1; i < n; i++) if (Math.abs(z[i]) > Math.abs(z[j])) j = i;
    if (it > 0 && Math.abs(z[j]) <= dot(z, x)) break;
    x = new Float64Array(n); x[j] = 1;
  }
  let n1 = 0;
  for (let c = 0; c < n; c++){ let q = 0; for (let a = 0; a < n; a++) q += Math.abs(G[a*n + c]); n1 = Math.max(n1, q); }
  return n1*est;
}
/* a traced matrix judged: cond (σmax/σmin of the scaled augmented J, svdThin's), condEq (of it with
   unit columns), full (scipy's rank test), spread and fb (cholF + eq's, fb's 1e12), est (condEst),
   and cholF's own Gauss–Newton step's and boundary step's (Δ a tenth of the former's norm, or of
   ‖g‖) relative errors against svdThin's: eGN, eTR; svd, chol: the two factors */
export function judgeMatrix(K, t){
  const { m, n } = t, M = m + n, Ae = Float64Array.from(t.A);
  const s0 = K.svdThin(Float64Array.from(t.A), M, n, Float64Array.from(t.b)).s, cond = s0[0]/s0[n - 1], full = 1/cond > EPS*m;
  for (let j = 0; j < n; j++){ let q = 0; for (let i = 0; i < M; i++) q += Ae[j*M + i]**2; q = Math.sqrt(q); if (q > 0) for (let i = 0; i < M; i++) Ae[j*M + i] /= q; }
  const se = K.svdThin(Ae, M, n, Float64Array.from(t.b)).s, condEq = se[0]/se[n - 1];
  const svd = K.factor({ la: 'svd' }, t, Float64Array.from(t.A), Float64Array.from(t.b)), chol = K.factor({ la: 'cholF', eq: true }, t, Float64Array.from(t.A), Float64Array.from(t.b));
  const gn = full ? svd.solve(Infinity, null)[0] : null, D = 0.1*Math.hypot(...(gn || t.gH));
  return { cond, condEq, full, spread: chol.spread, fb: !(chol.spread <= 1e12), est: condEst(t), D, gn, svd, chol,
    eGN: gn ? relErr(chol.solve(Infinity, null)[0], gn) : NaN, eTR: relErr(chol.solve(D, null)[0], svd.solve(D, null)[0]) };
}
