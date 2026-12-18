/* research/gc-fast-solver: the least-squares solver's variants (README.md). Not a module: engine.mjs
   splices this text into gc-p2d-speed's fast engine before leastSquaresTrf, which hands a pass to
   trfX when fitOnce passes method.fit.x.solver (engine.mjs's SOLVER options). With an empty
   solver, trfX is leastSquaresTrf step for step (the same doubles: replay.mjs's 'port'). The
   options (S):
     la      the trust-region subproblem's linear algebra, each outer iteration:
             'svd'   the engine's svdThin (Householder QR of the augmented J, one-sided Jacobi on R);
             'jac'   the same, by qrAug + jacobiR here (the same doubles; the base of warm and jtol);
             'more'  the QR alone: the Gauss–Newton step by back-substitution, the regularised steps
                     by Givens QR of [R; √α I] (Moré's), scipy's α iteration as it is;
             'chol'  the normal equations: JhᵀJh + diag(diagH) by Cholesky, then as 'more';
             'cholF' the same made cheaply: J by columns over their nonzero rows, the Gram matrix by
                     blocked dot products, selectStep's quadratics from it (O(n²)), no augmented J;
     eq      (chol, cholF) the Gram matrix equilibrated before Cholesky (scale-free rank test);
     fb      (cholF) svdThin's way for an iteration whose pivots spread over 1e12 (cond(J) ≳ 1e6);
     fbc     (cholF, eq) svdThin's way for an iteration whose equilibrated Gram matrix has an
             estimated condition number over 1e12 (LAPACK dpocon's estimate from its Cholesky
             factor: Hager's method), or no factor: fb's trigger made a condition estimate;
     csne    (chol, cholF) the Gauss–Newton step refined by the corrected semi-normal equations;
     warm    (la 'jac') the Jacobi sweeps started from the last iteration's right singular vectors;
     jtol    (la 'jac') a pair rotated only when |γ| > jtol·√(αβ) (the engine's: EPS);
     tr      the trust region's update: 'x4' (Δ × 4 on a very good step at the boundary), 'nielsen'
             (Δ from the ratio, smoothly);
     geo     geodesic acceleration: a second-order correction from one more residual, kept where
             it is small against the step (Transtrum–Sethna's 0.75), inside the bounds;
     lm      with no bound within 10 % of a parameter's range, the plain (x_scale) Gauss–Newton /
             Levenberg–Marquardt step in place of Coleman–Li's scaled one;
     broyden J updated by Broyden's rank-one formula between full Jacobians (every k-th iteration
             a full one), the residuals kept fresh;
     sl1     soft-L1's scaling in closed form (no pow); irls: IRLS's scaling (√ρ′) in its place;
     noLastJ a robust pass that ends after a step takes no Jacobian at its last point;
     atol    (cholF) scipy's α iteration stopped at |φ| < atol·Δ (scipy's 0.01; MINPACK's 0.1);
     vp      variable projection (Kaufman) for the least-squares passes (trfVP);
   and fitOnce's sdChol (invDiag). SOLVER_STATS counts the linear algebra's calls, sweeps and α
   iterations (stats on) and keeps sample matrices (trace: an array, every trace.every-th call). */
export const SOLVER_STATS = { on: false, nla: 0, sweeps: 0, alphaIt: 0, geoTry: 0, geoKept: 0, trace: null, calls: 0 };

/* svdThin's Householder QR of A (M × n column-major, the augmented J), in place, b transformed with
   it: R (n × n column-major, upper triangle). The same doubles as svdThin's first half. */
function qrAug(A, M, n, b){
  const m = M - n, R = new Float64Array(n*n);
  for (let k = 0; k < n; k++){
    const ck = k*M, e = m + k + 1;
    let nrm = 0;
    for (let i = k; i < e; i++) nrm += A[ck + i]*A[ck + i];
    nrm = Math.sqrt(nrm);
    if (nrm === 0){ for (let j = k; j < n; j++) R[j*n + k] = A[j*M + k]; continue; }
    const alpha = A[ck + k] > 0 ? -nrm : nrm;
    A[ck + k] -= alpha;
    let vv = 0;
    for (let i = k; i < e; i++) vv += A[ck + i]*A[ck + i];
    if (vv > 0){
      let j = k + 1;
      for (; j + 7 < n; j += 8){
        const c0 = j*M, c1 = c0 + M, c2 = c1 + M, c3 = c2 + M, c4 = c3 + M, c5 = c4 + M, c6 = c5 + M, c7 = c6 + M;
        let d0 = 0, d1 = 0, d2 = 0, d3 = 0, d4 = 0, d5 = 0, d6 = 0, d7 = 0;
        for (let i = k; i < e; i++){
          const v = A[ck + i];
          d0 += v*A[c0 + i]; d1 += v*A[c1 + i]; d2 += v*A[c2 + i]; d3 += v*A[c3 + i];
          d4 += v*A[c4 + i]; d5 += v*A[c5 + i]; d6 += v*A[c6 + i]; d7 += v*A[c7 + i];
        }
        const f0 = 2*d0/vv, f1 = 2*d1/vv, f2 = 2*d2/vv, f3 = 2*d3/vv, f4 = 2*d4/vv, f5 = 2*d5/vv, f6 = 2*d6/vv, f7 = 2*d7/vv;
        for (let i = k; i < e; i++){
          const v = A[ck + i];
          A[c0 + i] -= f0*v; A[c1 + i] -= f1*v; A[c2 + i] -= f2*v; A[c3 + i] -= f3*v;
          A[c4 + i] -= f4*v; A[c5 + i] -= f5*v; A[c6 + i] -= f6*v; A[c7 + i] -= f7*v;
        }
      }
      for (; j + 3 < n; j += 4){
        const c0 = j*M, c1 = c0 + M, c2 = c1 + M, c3 = c2 + M;
        let d0 = 0, d1 = 0, d2 = 0, d3 = 0;
        for (let i = k; i < e; i++){ const v = A[ck + i]; d0 += v*A[c0 + i]; d1 += v*A[c1 + i]; d2 += v*A[c2 + i]; d3 += v*A[c3 + i]; }
        const f0 = 2*d0/vv, f1 = 2*d1/vv, f2 = 2*d2/vv, f3 = 2*d3/vv;
        for (let i = k; i < e; i++){ const v = A[ck + i]; A[c0 + i] -= f0*v; A[c1 + i] -= f1*v; A[c2 + i] -= f2*v; A[c3 + i] -= f3*v; }
      }
      for (; j < n; j++){
        const cj = j*M; let dt = 0;
        for (let i = k; i < e; i++) dt += A[ck + i]*A[cj + i];
        const f = 2*dt/vv;
        for (let i = k; i < e; i++) A[cj + i] -= f*A[ck + i];
      }
      let dt = 0;
      for (let i = k; i < e; i++) dt += A[ck + i]*b[i];
      const f = 2*dt/vv;
      for (let i = k; i < e; i++) b[i] -= f*A[ck + i];
    }
    R[k*n + k] = alpha;
    for (let j = k + 1; j < n; j++) R[j*n + k] = A[j*M + k];
  }
  return R;
}
/* One-sided Jacobi on R's columns (svdThin's second half, with gc-p2d-speed's fused next-pair sums):
   → { s (descending), V (row-major), ub = Uᵀb }. V0 (row-major, the last iteration's V): the sweeps
   start from W = R·V0, V = V0. tol: a pair rotated when |γ| > tol·√(αβ). */
function jacobiR(R, n, b, V0, tol){
  let W = R;
  const V = new Float64Array(n*n);
  if (V0){
    W = new Float64Array(n*n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++){
      let s = 0;
      for (let k = i; k < n; k++) s += R[k*n + i]*V0[k*n + j];
      W[j*n + i] = s; V[j*n + i] = V0[i*n + j];
    }
  } else for (let i = 0; i < n; i++) V[i*n + i] = 1;
  let sweeps = 0;
  for (let sweep = 0; sweep < 80; sweep++){
    let rotated = false;
    for (let p = 0; p < n - 1; p++){
      const cp = p*n;
      let al = 0, be = 0, ga = 0, next = false;
      for (let q = p + 1; q < n; q++){
        const cq = q*n;
        if (!next){ al = 0; be = 0; ga = 0; for (let i = 0; i < n; i++){ const x = W[cp + i], y = W[cq + i]; al += x*x; be += y*y; ga += x*y; } }
        next = false;
        if (ga === 0 || Math.abs(ga) <= tol*Math.sqrt(al*be)) continue;
        rotated = true;
        const zeta = (be - al)/(2*ga);
        const t = zeta >= 0 ? 1/(zeta + Math.sqrt(1 + zeta*zeta)) : -1/(-zeta + Math.sqrt(1 + zeta*zeta));
        const c = 1/Math.sqrt(1 + t*t), s = c*t;
        if (q + 1 < n){
          const cr = cq + n;
          al = 0; be = 0; ga = 0; next = true;
          for (let i = 0; i < n; i++){
            const x = W[cp + i], y = W[cq + i], xn = c*x - s*y; W[cp + i] = xn; W[cq + i] = s*x + c*y;
            const u = V[cp + i], w = V[cq + i]; V[cp + i] = c*u - s*w; V[cq + i] = s*u + c*w;
            const z = W[cr + i]; al += xn*xn; be += z*z; ga += xn*z;
          }
          continue;
        }
        for (let i = 0; i < n; i++){
          const x = W[cp + i], y = W[cq + i]; W[cp + i] = c*x - s*y; W[cq + i] = s*x + c*y;
          const u = V[cp + i], w = V[cq + i]; V[cp + i] = c*u - s*w; V[cq + i] = s*u + c*w;
        }
      }
    }
    sweeps = sweep + 1;
    if (!rotated) break;
  }
  if (SOLVER_STATS.on) SOLVER_STATS.sweeps += sweeps;
  const sv = new Float64Array(n), u = new Float64Array(n);
  for (let j = 0; j < n; j++){
    let nn = 0, dt = 0;
    for (let i = 0; i < n; i++){ nn += W[j*n + i]*W[j*n + i]; dt += W[j*n + i]*b[i]; }
    sv[j] = Math.sqrt(nn); u[j] = sv[j] > 0 ? dt/sv[j] : 0;
  }
  const ord = Array.from({ length: n }, (_, i)=> i).sort((a, c)=> sv[c] - sv[a]);
  const s = new Float64Array(n), ub = new Float64Array(n), Vr = new Float64Array(n*n);
  ord.forEach((j, jj)=>{ s[jj] = sv[j]; ub[jj] = u[j]; for (let i = 0; i < n; i++) Vr[i*n + jj] = V[j*n + i]; });
  return { s, V: Vr, ub };
}

/* The trust-region subproblem from a triangular factor (Moré's way), scipy's α iteration as
   solveLsqTrustRegion runs it: min ‖Jp + f‖ with ‖p‖ ≤ Δ, where JᵀJ = RᵀR (R upper, column-major
   n × n) and Jᵀf = h. φ(α) = ‖p(α)‖ − Δ with (RᵀR + αI) p(α) = −h, φ′(α) = −‖L⁻¹p‖²/‖p‖ (LLᵀ =
   RᵀR + αI). regAt(α) → L (lower, row-major) of RᵀR + αI, or null. */
function backR(R, n, c){                 // R p = c, R upper column-major
  const p = Float64Array.from(c);
  for (let i = n - 1; i >= 0; i--){ let s = p[i]; for (let k = i + 1; k < n; k++) s -= R[k*n + i]*p[k]; p[i] = s/R[i*n + i]; }
  return p;
}
function forwardRt(R, n, c){             // Rᵀ y = c
  const y = Float64Array.from(c);
  for (let i = 0; i < n; i++){ let s = y[i]; for (let k = 0; k < i; k++) s -= R[i*n + k]*y[k]; y[i] = s/R[i*n + i]; }
  return y;
}
// G + α·diag(w) (w none: I) = LLᵀ, G row-major symmetric; null where not positive definite
function cholL(G, n, alpha, w = null){
  const L = new Float64Array(n*n);
  for (let j = 0; j < n; j++){
    let d = G[j*n + j] + (w ? alpha*w[j] : alpha);
    for (let k = 0; k < j; k++) d -= L[j*n + k]*L[j*n + k];
    if (!(d > 0)) return null;
    const ljj = Math.sqrt(d);
    L[j*n + j] = ljj;
    for (let i = j + 1; i < n; i++){
      let s = G[i*n + j];
      for (let k = 0; k < j; k++) s -= L[i*n + k]*L[j*n + k];
      L[i*n + j] = s/ljj;
    }
  }
  return L;
}
// Givens QR of [R; √α I] (MINPACK's qrsolv): its R as L = Rαᵀ (lower, row-major); α = 0: Rᵀ
function givensL(R, n, alpha){
  const T = new Float64Array(n*n), z = new Float64Array(n), ra = Math.sqrt(alpha);
  for (let j = 0; j < n; j++) for (let i = 0; i <= j; i++) T[i*n + j] = R[j*n + i];   // T upper, row-major
  if (ra > 0) for (let j = 0; j < n; j++){
    z.fill(0); z[j] = ra;
    for (let k = j; k < n; k++){
      if (z[k] === 0) continue;
      const a = T[k*n + k], bb = z[k], r = Math.hypot(a, bb), c = a/r, s = bb/r;
      T[k*n + k] = r;
      for (let i = k + 1; i < n; i++){ const x = T[k*n + i], y = z[i]; T[k*n + i] = c*x + s*y; z[i] = -s*x + c*y; }
    }
  }
  const L = new Float64Array(n*n);
  for (let i = 0; i < n; i++) for (let j = i; j < n; j++) L[j*n + i] = T[i*n + j];
  return L;
}
/* the 1-norm condition number of A (n × n, row-major, symmetric positive definite) estimated from its
   Cholesky factor L as LAPACK's dpocon does: ‖A‖₁ times Hager's estimate of ‖A⁻¹‖₁ (at most five
   pairs of solves with LLᵀ, O(n²) each); a lower bound of cond₁(A), within a small factor of it */
function condChol(L, A, n){
  const solve = x => solveLt(L, n, solveL(L, n, x));
  let x = new Float64Array(n).fill(1/n), est = 0;
  for (let it = 0; it < 5; it++){
    const y = solve(x);
    let ny = 0;
    for (let i = 0; i < n; i++) ny += Math.abs(y[i]);
    if (it > 0 && ny <= est) break;
    est = ny;
    const z = solve(y.map(v=> v >= 0 ? 1 : -1));
    let j = 0;
    for (let i = 1; i < n; i++) if (Math.abs(z[i]) > Math.abs(z[j])) j = i;
    if (it > 0 && Math.abs(z[j]) <= dot(z, x)) break;
    x = new Float64Array(n); x[j] = 1;
  }
  let n1 = 0;
  for (let c = 0; c < n; c++){ let q = 0; for (let a = 0; a < n; a++) q += Math.abs(A[a*n + c]); n1 = Math.max(n1, q); }
  return n1*est;
}
function solveL(L, n, b){ const y = Float64Array.from(b); for (let i = 0; i < n; i++){ let s = y[i]; for (let k = 0; k < i; k++) s -= L[i*n + k]*y[k]; y[i] = s/L[i*n + i]; } return y; }
function solveLt(L, n, b){ const y = Float64Array.from(b); for (let i = n - 1; i >= 0; i--){ let s = y[i]; for (let k = i + 1; k < n; k++) s -= L[k*n + i]*y[k]; y[i] = s/L[i*n + i]; } return y; }
// −(LLᵀ)⁻¹r: the geodesic correction's solve
function regSolve(L, n, r){ if (!L) return null; const a = solveLt(L, n, solveL(L, n, r)); for (let i = 0; i < n; i++) a[i] = -a[i]; return a; }
function trFromFactor(n, h, gn, fullRank, regAt, floor, Delta, initialAlpha, rtol = 0.01){
  // p(α); where G + αI has no factor (not positive definite: a rank-deficient J at α ≈ 0), α doubled from floor
  const pAt = alpha =>{
    let L = regAt(alpha), a = alpha;
    for (let k = 0; !L && k < 60; k++){ a = Math.max(2*a, floor); L = regAt(a); }
    if (!L) return null;
    const y = solveL(L, n, h), p = solveLt(L, n, y);
    for (let i = 0; i < n; i++) p[i] = -p[i];
    const q = solveL(L, n, p), pn = norm(p);
    return pn > 0 && Number.isFinite(pn) ? { p, pn, dphi: -dot(q, q)/pn } : null;
  };
  if (fullRank && norm(gn) <= Delta) return [Float64Array.from(gn), 0.0, 0];
  let alphaUpper = norm(h)/Delta, alphaLower = 0.0;
  if (fullRank) alphaLower = -(norm(gn) - Delta)/gn.dphi;
  let alpha;
  if (initialAlpha == null || (!fullRank && initialAlpha === 0)) alpha = Math.max(0.001*alphaUpper, Math.sqrt(alphaLower*alphaUpper));
  else alpha = initialAlpha;
  let it = 0;
  for (; it < 10; it++){
    if (alpha < alphaLower || alpha > alphaUpper) alpha = Math.max(0.001*alphaUpper, Math.sqrt(alphaLower*alphaUpper));
    const r = pAt(alpha);
    if (!r) break;
    const phi = r.pn - Delta, dphi = r.dphi;
    if (phi < 0) alphaUpper = alpha;
    const ratio = phi/dphi;
    alphaLower = Math.max(alphaLower, alpha - ratio);
    alpha -= (phi + Delta)*ratio/Delta;
    if (Math.abs(phi) < rtol*Delta) break;
  }
  if (SOLVER_STATS.on) SOLVER_STATS.alphaIt += Math.min(it + 1, 10);
  // no factor at all (a J of NaN): no step, which ends the pass where it is
  const last = pAt(alpha);
  if (!last) return [new Float64Array(n), alpha, Math.min(it + 1, 10)];
  const p = last.p, k = Delta/last.pn;
  for (let i = 0; i < n; i++) p[i] *= k;
  return [p, alpha, Math.min(it + 1, 10)];
}
// the factor of an outer iteration → solve(Δ, α) → [pH, α, iterations]
function factorOf(S, st, Jaug, fAug, Jh, gH, diagH, m, n, M){
  const la = S.la || 'svd';
  if (SOLVER_STATS.on){
    SOLVER_STATS.nla++;
    const tr = SOLVER_STATS.trace;
    if (tr && SOLVER_STATS.nla % tr.every === 0 && tr.list.length < tr.max) tr.list.push({ A: Float64Array.from(Jaug), b: Float64Array.from(fAug), Jh: Float64Array.from(Jh), gH: Float64Array.from(gH), diagH: Float64Array.from(diagH), m, n });
  }
  if (la === 'svd' || la === 'jac'){
    const { s, V, ub: uf } = la === 'svd' ? svdThin(Jaug, M, n, fAug) : jacobiR(qrAug(Jaug, M, n, fAug), n, fAug, S.warm ? st.V : null, S.jtol ?? EPS);
    if (S.warm) st.V = V;
    return { solve: (Delta, alpha)=> solveLsqTrustRegion(n, m, uf, s, V, Delta, alpha),
      // −(JᵀJ + αI)⁻¹ r = −V diag(1/(s² + α)) Vᵀ r
      accel(r, alpha){ const w = new Float64Array(n), a = new Float64Array(n); for (let j = 0; j < n; j++){ let q = 0; for (let i = 0; i < n; i++) q += V[i*n + j]*r[i]; w[j] = q/(s[j]*s[j] + alpha); } for (let i = 0; i < n; i++){ let q = 0; for (let j = 0; j < n; j++) q += V[i*n + j]*w[j]; a[i] = -q; } return a; } };
  }
  let gn = null, fullRank;
  if (la === 'more'){
    const R = qrAug(Jaug, M, n, fAug), c = fAug.subarray(0, n), h = new Float64Array(n);
    for (let j = 0; j < n; j++){ let s = 0; for (let i = 0; i <= j; i++) s += R[j*n + i]*c[i]; h[j] = s; }
    // σmax, σmin of R by three steps of power and of inverse iteration: the full-rank test only
    let dmin = Infinity;
    for (let i = 0; i < n; i++) dmin = Math.min(dmin, Math.abs(R[i*n + i]));
    fullRank = dmin > 0;
    if (fullRank){
      let v = new Float64Array(n).fill(1), w = new Float64Array(n).fill(1), smax = 0, smin = 0;
      for (let it = 0; it < 3; it++){
        const Rv = new Float64Array(n);
        for (let j = 0; j < n; j++) for (let i = 0; i <= j; i++) Rv[i] += R[j*n + i]*v[j];
        const RtRv = new Float64Array(n);
        for (let j = 0; j < n; j++){ let s = 0; for (let i = 0; i <= j; i++) s += R[j*n + i]*Rv[i]; RtRv[j] = s; }
        const nv = norm(RtRv); smax = Math.sqrt(nv/norm(v)); v = RtRv.map(x=> x/nv);
        const z = backR(R, n, forwardRt(R, n, w)), nz = norm(z); smin = Math.sqrt(norm(w)/nz); w = z.map(x=> x/nz);
      }
      fullRank = Number.isFinite(smin) && smin > EPS*m*smax;
    }
    if (fullRank){
      const p = backR(R, n, c);
      for (let i = 0; i < n; i++) p[i] = -p[i];
      const q = forwardRt(R, n, p);
      gn = Object.assign(p, { dphi: -dot(q, q)/norm(p) });
    }
    let cmax = 0;
    for (let j = 0; j < n; j++){ let q = 0; for (let i = 0; i <= j; i++) q += R[j*n + i]**2; cmax = Math.max(cmax, q); }
    const regAt = a =>{ const L = givensL(R, n, a); for (let i = 0; i < n; i++) if (!(Math.abs(L[i*n + i]) > 0)) return null; return L; };
    return { solve: (Delta, alpha)=> trFromFactor(n, h, gn, fullRank, regAt, n*EPS*cmax, Delta, alpha), accel: (r, alpha)=> regSolve(regAt(alpha), n, r) };
  }
  // 'chol': G = JhᵀJh + diag(diagH), row-major, from Jh's rows
  const G = new Float64Array(n*n);
  for (let i = 0; i < m; i++){
    const o = i*n;
    for (let a = 0; a < n; a++){ const va = Jh[o + a]; if (va === 0) continue; const ga = a*n; for (let c = a; c < n; c++) G[ga + c] += va*Jh[o + c]; }
  }
  for (let a = 0; a < n; a++){ G[a*n + a] += diagH[a]; for (let c = a + 1; c < n; c++) G[c*n + a] = G[a*n + c]; }
  return cholFactor(G, gH, n, S.csne ? { J: Jh, f: fAug, d: new Float64Array(n).fill(1), diagH, m, steps: S.csne } : null);
}

function updateTrX(S, Delta, actual, predicted, stepNorm, boundHit){
  if (!S.tr) return updateTrRadius(Delta, actual, predicted, stepNorm, boundHit);
  let ratio;
  if (predicted > 0) ratio = actual/predicted;
  else if (predicted === actual && actual === 0) ratio = 1;
  else ratio = 0;
  if (S.tr === 'x4'){
    if (ratio < 0.25) Delta = 0.25*stepNorm;
    else if (ratio > 0.75 && boundHit) Delta *= ratio > 0.95 ? 4.0 : 2.0;
  } else if (S.tr === 'nielsen'){
    // Nielsen's: Δ grown or cut smoothly by the ratio (as 1/μ in his LM rule)
    if (ratio > 0) Delta = Math.max(Delta/Math.max(1/3, 1 - (2*ratio - 1)**3), boundHit ? 0 : stepNorm);
    else Delta = 0.25*stepNorm;
  }
  return [Delta, ratio];
}

/* 'cholF': the normal equations made cheaply. J (row-major, unscaled) copied by columns with each
   column's rows from its first to its last nonzero (colsOf: a peak's columns are zero before its
   start, a prior's but on its row); JᵀJ by dot products over the rows the columns share, two
   columns against four at once (gramCols); G = D JᵀJ D + diag(diagH). ws: the pass's work arrays. */
function colsOf(J, m, n, ws){
  const Jc = ws.Jc ||= new Float64Array(m*n), lo = ws.lo ||= new Int32Array(n), hi = ws.hi ||= new Int32Array(n);
  lo.fill(m); hi.fill(-1);
  for (let i = 0; i < m; i++){ const o = i*n; for (let j = 0; j < n; j++){ const v = J[o + j]; Jc[j*m + i] = v; if (v !== 0){ if (i < lo[j]) lo[j] = i; hi[j] = i; } } }
}
// Jᵀf from the columns: each sum over its column's rows in order, the zeros left out (exact): grad's doubles
function gradCols(ws, f, m, n){
  const { Jc, lo, hi } = ws, g = new Float64Array(n);
  for (let j = 0; j < n; j++){ const o = j*m; let s = 0; for (let i = lo[j]; i <= hi[j]; i++) s += Jc[o + i]*f[i]; g[j] = s; }
  return g;
}
function gramOf(J, m, n, d, diagH, ws){
  colsOf(J, m, n, ws);
  return gramCols(ws, m, n, d, diagH);
}
function gramCols(ws, m, n, d, diagH){
  const { Jc, lo, hi } = ws, G = new Float64Array(n*n);
  // two columns (a, a + 1) against four (c … c + 3) at once: eight sums, six loads a row
  let a = 0;
  for (; a + 1 < n; a += 2){
    const ca = a*m, cb = ca + m, la = Math.min(lo[a], lo[a + 1]), ha = Math.max(hi[a], hi[a + 1]);
    let c = a;
    for (; c + 3 < n; c += 4){
      const i0 = Math.max(la, Math.min(lo[c], lo[c + 1], lo[c + 2], lo[c + 3])), i1 = Math.min(ha, Math.max(hi[c], hi[c + 1], hi[c + 2], hi[c + 3]));
      const c0 = c*m, c1 = c0 + m, c2 = c1 + m, c3 = c2 + m;
      let s0 = 0, s1 = 0, s2 = 0, s3 = 0, t0 = 0, t1 = 0, t2 = 0, t3 = 0;
      for (let i = i0; i <= i1; i++){
        const u = Jc[ca + i], v = Jc[cb + i], x0 = Jc[c0 + i], x1 = Jc[c1 + i], x2 = Jc[c2 + i], x3 = Jc[c3 + i];
        s0 += u*x0; s1 += u*x1; s2 += u*x2; s3 += u*x3; t0 += v*x0; t1 += v*x1; t2 += v*x2; t3 += v*x3;
      }
      const ga = a*n + c, gb = ga + n;
      G[ga] = s0; G[ga + 1] = s1; G[ga + 2] = s2; G[ga + 3] = s3; G[gb] = t0; G[gb + 1] = t1; G[gb + 2] = t2; G[gb + 3] = t3;
    }
    for (; c < n; c++){
      const i0 = Math.max(la, lo[c]), i1 = Math.min(ha, hi[c]), cc = c*m;
      let s0 = 0, t0 = 0;
      for (let i = i0; i <= i1; i++){ const x = Jc[cc + i]; s0 += Jc[ca + i]*x; t0 += Jc[cb + i]*x; }
      G[a*n + c] = s0; G[(a + 1)*n + c] = t0;
    }
  }
  if (a < n){
    const ca = a*m;
    let s0 = 0;
    for (let i = lo[a]; i <= hi[a]; i++) s0 += Jc[ca + i]*Jc[ca + i];
    G[a*n + a] = s0;
  }
  for (let a = 0; a < n; a++){
    for (let c = a; c < n; c++) G[a*n + c] *= d[a]*d[c];
    G[a*n + a] += diagH[a];
    for (let c = a + 1; c < n; c++) G[c*n + a] = G[a*n + c];
  }
  return G;
}
// sᵀGs, sᵀGt (G row-major symmetric)
function quadForm(G, n, s, t){ let q = 0; for (let a = 0; a < n; a++){ let r = 0; const o = a*n; for (let c = 0; c < n; c++) r += G[o + c]*t[c]; q += s[a]*r; } return q; }
/* selectStep with the model's quadratic from G = JhᵀJh + diag(diagH) (O(n²)) in place of Jh's
   products (O(mn)): evaluateQuadratic = ½sᵀGs + gᵀs; buildQuadratic1d's a, b, c the same way. */
function selectStepQ(x, G, n, gH, p, pH, d, Delta, lb, ub, theta){
  const evalQ = s => 0.5*quadForm(G, n, s, s) + dot(s, gH);
  const build = (s, s0)=> s0 ? [0.5*quadForm(G, n, s, s), dot(gH, s) + quadForm(G, n, s0, s), 0.5*quadForm(G, n, s0, s0) + dot(gH, s0)] : [0.5*quadForm(G, n, s, s), dot(gH, s), 0];
  const xp = new Float64Array(n);
  for (let i = 0; i < n; i++) xp[i] = x[i] + p[i];
  if (inBounds(xp, lb, ub)) return [p, pH, -evalQ(pH)];
  const [pStride, hits] = stepSizeToBound(x, p, lb, ub);
  const rH = Float64Array.from(pH);
  for (let i = 0; i < n; i++) if (hits[i]) rH[i] *= -1;
  const r = new Float64Array(n);
  for (let i = 0; i < n; i++) r[i] = d[i]*rH[i];
  for (let i = 0; i < n; i++){ p[i] *= pStride; pH[i] *= pStride; }
  const xOn = new Float64Array(n);
  for (let i = 0; i < n; i++) xOn[i] = x[i] + p[i];
  const toTr = intersectTrustRegion(pH, rH, Delta)[1];
  const toBound = stepSizeToBound(xOn, r, lb, ub)[0];
  let rStride = Math.min(toBound, toTr), rStrideL, rStrideU;
  if (rStride > 0){
    rStrideL = (1 - theta)*pStride/rStride;
    rStrideU = rStride === toBound ? theta*toBound : toTr;
  } else { rStrideL = 0; rStrideU = -1; }
  let rValue;
  if (rStrideL <= rStrideU){
    const [a, b, c] = build(rH, pH);
    const [rs, rv] = minimizeQuadratic1d(a, b, rStrideL, rStrideU, c);
    rStride = rs; rValue = rv;
    for (let i = 0; i < n; i++){ rH[i] = rH[i]*rStride + pH[i]; r[i] = rH[i]*d[i]; }
  } else rValue = Infinity;
  for (let i = 0; i < n; i++){ p[i] *= theta; pH[i] *= theta; }
  const pValue = evalQ(pH);
  const agH = new Float64Array(n), ag = new Float64Array(n);
  for (let i = 0; i < n; i++){ agH[i] = -gH[i]; ag[i] = d[i]*agH[i]; }
  const toTr2 = Delta/norm(agH);
  const toBound2 = stepSizeToBound(x, ag, lb, ub)[0];
  let agStride = toBound2 < toTr2 ? theta*toBound2 : toTr2;
  const [a2, b2] = build(agH, null);
  const [as, agValue] = minimizeQuadratic1d(a2, b2, 0, agStride);
  agStride = as;
  for (let i = 0; i < n; i++){ agH[i] *= agStride; ag[i] *= agStride; }
  if (pValue < rValue && pValue < agValue) return [p, pH, -pValue];
  if (rValue < pValue && rValue < agValue) return [r, rH, -rValue];
  return [ag, agH, -agValue];
}
// the normal equations' factor (G given): the Gauss–Newton step by Cholesky, the regularised ones by Cholesky of G + αI
/* ref (csne): the Gauss–Newton step refined by the corrected semi-normal equations (Björck): the
   residual of the augmented system r = Jh p + f, diag(√diagH) p from J itself, p += −G⁻¹(Jhᵀr +
   diagH·p), ref.steps times: the error then goes as cond(J), not cond(J)². ref: { J (row-major,
   unscaled), f, d, diagH, m, steps } */
function cholFactor(G, gH, n, ref = null, eq = false, rtol = 0.01, cest = false){
  /* eq: G equilibrated (unit diagonal, s = 1/√diag) before it is factored, its factor of G' + αS²
     taken back to G + αI's (rows × 1/s): the test of rank and the pivots' spread scale-free;
     cest: the factored matrix's estimated condition number (condChol: fbc's trigger) */
  const sc = new Float64Array(n).fill(1);
  let dmax = 0;
  for (let a = 0; a < n; a++) dmax = Math.max(dmax, G[a*n + a]);
  let Ge = G, w = null, unit = dmax;
  if (eq){
    for (let a = 0; a < n; a++) if (G[a*n + a] > 0) sc[a] = 1/Math.sqrt(G[a*n + a]);
    Ge = new Float64Array(n*n);
    for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) Ge[a*n + c] = G[a*n + c]*sc[a]*sc[c];
    w = sc.map(v=> v*v); unit = 1;
  }
  const back = L =>{
    if (L && eq) for (let i = 0; i < n; i++){ const k = 1/sc[i]; for (let j = 0; j <= i; j++) L[i*n + j] *= k; }
    return L;
  };
  const factorAt = a => back(cholL(Ge, n, a, w));
  // α = 0: the factored matrix's own factor first, for the condition estimate, then taken back
  const Le = cholL(Ge, n, 0, w), cond = Le ? (cest ? condChol(Le, Ge, n) : NaN) : Infinity, L0 = back(Le);
  // the pivots of the factored matrix (G's, or G′'s), against its own scale
  const piv = j => eq ? (L0[j*n + j]*sc[j])**2 : L0[j*n + j]**2;
  let fullRank = !!L0, gn = null;
  if (fullRank) for (let a = 0; a < n; a++) if (!(piv(a) > n*EPS*unit)){ fullRank = false; break; }
  if (fullRank){
    const p = solveLt(L0, n, solveL(L0, n, gH));
    for (let i = 0; i < n; i++) p[i] = -p[i];
    for (let k = 0; ref && k < ref.steps; k++){
      const { J, f, d, diagH, m } = ref, dp = new Float64Array(n), t = new Float64Array(n);
      for (let j = 0; j < n; j++) dp[j] = d[j]*p[j];
      for (let i = 0; i < m; i++){ const o = i*n; let r = f[i]; for (let j = 0; j < n; j++) r += J[o + j]*dp[j]; for (let j = 0; j < n; j++) t[j] += J[o + j]*r; }
      for (let j = 0; j < n; j++) t[j] = d[j]*t[j] + diagH[j]*p[j];
      const c = solveLt(L0, n, solveL(L0, n, t));
      for (let j = 0; j < n; j++) p[j] -= c[j];
    }
    const q = solveL(L0, n, p);
    gn = Object.assign(p, { dphi: -dot(q, q)/norm(p) });
  }
  const regAt = a => a === 0 ? L0 : factorAt(a);
  let lo = Infinity, hi = 0;
  if (L0) for (let a = 0; a < n; a++){ const v = piv(a); lo = Math.min(lo, v); hi = Math.max(hi, v); }
  return { solve: (Delta, alpha)=> trFromFactor(n, gH, gn, fullRank, regAt, n*EPS*dmax, Delta, alpha, rtol), accel: (r, alpha)=> regSolve(regAt(alpha), n, r), spread: L0 ? hi/lo : Infinity, cond };
}
/* sdChol: fitOnce's diagonal of pinv(JᵀJ) by an equilibrated Cholesky where JᵀJ is well conditioned
   (cond ≤ tr(G)·tr(G⁻¹) ≤ 1e13, so that numpy's pinv drops no eigenvalue), G⁻¹'s diagonal
   Σₖ (L⁻¹)ₖᵢ² s_i²; else pinvDiagSym (numpy's pinv), as the engine has it */
function invDiag(G, n){
  const sc = new Float64Array(n), Ge = new Float64Array(n*n);
  for (let a = 0; a < n; a++) sc[a] = G[a*n + a] > 0 ? 1/Math.sqrt(G[a*n + a]) : 0;
  if (sc.some(v=> v === 0)) return pinvDiagSym(G, n);
  for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) Ge[a*n + c] = G[a*n + c]*sc[a]*sc[c];
  const L = cholL(Ge, n, 0);
  if (!L) return pinvDiagSym(G, n);
  let lo = Infinity, hi = 0;
  for (let a = 0; a < n; a++){ const v = L[a*n + a]**2; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  if (!(hi/lo <= 1e12)) return pinvDiagSym(G, n);
  // G′⁻¹ = L⁻ᵀL⁻¹: its diagonal k the squares of L⁻¹'s column k (L x = e_k, x_i = 0 above k) summed
  const d = new Float64Array(n), x = new Float64Array(n);
  for (let k = 0; k < n; k++){
    x.fill(0);
    for (let i = k; i < n; i++){ let r = i === k ? 1 : 0; for (let j = k; j < i; j++) r -= L[i*n + j]*x[j]; x[i] = r/L[i*n + i]; d[k] += x[i]*x[i]; }
  }
  const out = d.map((v, i)=> v*sc[i]*sc[i]);
  // numpy's pinv drops the eigenvalues below 1e−15 λmax: none here when cond(G) ≤ tr(G)·tr(G⁻¹) ≤ 1e13
  let tg = 0, ti = 0;
  for (let a = 0; a < n; a++){ tg += G[a*n + a]; ti += out[a]; }
  return tg*ti <= 1e13 ? out : pinvDiagSym(G, n);
}
// lacheck.mjs's handle: svdThin, and a factor of a traced matrix (A, b: fresh copies of its augmented J and f)
export const LACHECK = { svdThin, invDiag, pinvDiagSym, factor(S, t, A, b){
  const { m, n } = t;
  const one = new Float64Array(n).fill(1), ref = S.csne ? { J: t.Jh, f: b.subarray(0, m), d: one, diagH: t.diagH, m, steps: S.csne } : null;
  if (S.la === 'cholF') return cholFactor(gramOf(t.Jh, m, n, one, t.diagH, {}), t.gH, n, ref, !!S.eq, 0.01, !!S.fbc);
  return factorOf(S, { V: null }, A, b, t.Jh, t.gH, t.diagH, m, n, m + n);
} };
/* sl1: softL1 with its powers in closed form (t = 1 + (f/C)²: ρ′ = t^−½, ρ″ = −½t^−³ᐟ²/C², so
   scipy's J scale √(ρ′ + 2ρ″f²) = t^−¾ and f's ρ′/that = t^¼): two square roots a residual, no pow.
   irls: the reweighted least squares' scaling instead (J and f × √ρ′). */
function softL1Fast(fScale, irls = false){
  const c2 = fScale**2, ic = 1/fScale;
  return {
    cost(f){
      const r0 = new Float64Array(f.length);
      for (let i = 0; i < f.length; i++){ const z = f[i]*ic; r0[i] = 2*(Math.sqrt(1 + z*z) - 1); }
      return 0.5*c2*npSum(r0);
    },
    scale(J, f, n){
      const r0 = new Float64Array(f.length);
      for (let i = 0; i < f.length; i++){
        const z = f[i]*ic, t = 1 + z*z, sq = Math.sqrt(t), q = Math.sqrt(sq);
        r0[i] = 2*(sq - 1)*c2;
        // irls: the weights ρ′ alone (J and f × t^−¼), the gradient the same, ρ″'s correction left out
        let js = irls ? 1/q : 1/(q*sq), w = irls ? js : q;
        if (!irls && js*js < EPS){ js = Math.sqrt(EPS); w = 1/(sq*js); }
        f[i] *= w;
        const o = i*n;
        for (let j = 0; j < n; j++) J[o + j] *= js;
      }
      return 0.5*npSum(r0);
    },
  };
}
/* vp: variable projection (Golub–Pereyra, Kaufman's Jacobian) for a least-squares (linear loss)
   pass, on the normal equations. The residuals are affine in the linear parameters (the peaks'
   areas, the steps' heights, the baseline: vp.lin, the unbounded ones fitOnce names), so at each
   trial point θ (the others) they are solved exactly from the current ones: f0, J at (θ, c), δ
   from JcᵀJc δ = −Jcᵀf0, the residuals f0 + Jcδ, J's data rows of each column proportional to a
   linear parameter (vp.owner: a peak's shape columns to its area, a step's t0 and width to its
   height) rescaled by the new c over the old (recomputed where the old is 0); no evaluation more than J. The trust region
   then works on θ alone: Kaufman's projected Gram matrix the Schur complement of the full one,
   the gradient Jθᵀf (Jcᵀf = 0 at the solution). */
function trfVP(fun, jac, x0, lbIn, ubIn, { xScale = null, maxNfev = null, ftol = 1e-8, xtol = 1e-8, gtol = 1e-8, solver: S, vp }){
  const N = x0.length, lin = vp.lin, nl = lin.length, isLin = new Uint8Array(N);
  for (const i of lin) isLin[i] = 1;
  const th = [...Array(N).keys()].filter(i=> !isLin[i]), n = th.length;
  const lb = Float64Array.from(th, i=> lbIn[i]), ub = Float64Array.from(th, i=> ubIn[i]);
  for (let i = 0; i < n; i++) if (!(lb[i] < ub[i])) throw new Error('Each lower bound must be strictly less than each upper bound.');
  const scale = xScale ? Float64Array.from(th, i=> xScale[i]) : new Float64Array(n).fill(1), scaleInv = scale.map(v=> 1/v);
  const xs0 = makeStrictlyFeasible(x0, lbIn, ubIn, 1e-10);
  let x = Float64Array.from(th, i=> xs0[i]), cCur = Float64Array.from(lin, i=> xs0[i]);
  const xStart = Float64Array.from(x), full = (t, c)=>{ const z = Float64Array.from(xs0); for (let k = 0; k < n; k++) z[th[k]] = t[k]; for (let q = 0; q < nl; q++) z[lin[q]] = c[q]; return z; };
  let nfev = 0, njev = 0, m = 0;
  // θ → { f, J (m × N, at the solution), c } or { bad }
  const evalAt = t =>{
    const f0 = fun(full(t, cCur)); nfev++;
    if (!allFinite(f0)) return { bad: true, f: f0 };
    m = f0.length;
    let J = Float64Array.from(jac(full(t, cCur))); njev++;
    const Gc = new Float64Array(nl*nl), b = new Float64Array(nl);
    for (let i = 0; i < m; i++){ const o = i*N; for (let a = 0; a < nl; a++){ const va = J[o + lin[a]]; if (va === 0) continue; b[a] -= va*f0[i]; for (let c = a; c < nl; c++) Gc[a*nl + c] += va*J[o + lin[c]]; } }
    let dmax = 0;
    for (let a = 0; a < nl; a++){ dmax = Math.max(dmax, Gc[a*nl + a]); for (let c = a + 1; c < nl; c++) Gc[c*nl + a] = Gc[a*nl + c]; }
    let L = cholL(Gc, nl, 0);
    for (let k = 0; !L && k < 60; k++) L = cholL(Gc, nl, nl*EPS*dmax*2**k);
    if (!L) return { bad: true, f: f0 };
    const dl = solveLt(L, nl, solveL(L, nl, b)), c = new Float64Array(nl), f = Float64Array.from(f0);
    for (let q = 0; q < nl; q++) c[q] = cCur[q] + dl[q];
    for (let i = 0; i < m; i++){ const o = i*N; let r = f[i]; for (let q = 0; q < nl; q++) r += J[o + lin[q]]*dl[q]; f[i] = r; }
    if (lin.some((_, q)=> cCur[q] === 0 && c[q] !== 0)){ fun(full(t, c)); J = Float64Array.from(jac(full(t, c))); njev++; }
    else for (let j = 0; j < N; j++){
      const q = vp.owner[j];
      if (q < 0 || c[q] === cCur[q]) continue;
      const k = c[q]/cCur[q];
      for (let i = 0; i < vp.N; i++) J[i*N + j] *= k;
    }
    return { f, J, c };
  };
  let ev = evalAt(x);
  if (ev.bad) throw new Error('Residuals are not finite in the initial point.');
  let f = ev.f, J = ev.J, cost = 0.5*dot(f, f);
  cCur = ev.c;
  if (maxNfev == null) maxNfev = N*100;
  const grad = (J, f)=>{ const g = new Float64Array(n); for (let i = 0; i < m; i++){ const fi = f[i], o = i*N; for (let k = 0; k < n; k++) g[k] += J[o + th[k]]*fi; } return g; };
  let g = grad(J, f);
  const CL = (x, g)=>{
    const v = new Float64Array(n).fill(1), dv = new Float64Array(n);
    for (let i = 0; i < n; i++){
      if (g[i] < 0 && Number.isFinite(ub[i])){ v[i] = ub[i] - x[i]; dv[i] = -1; }
      if (g[i] > 0 && Number.isFinite(lb[i])){ v[i] = x[i] - lb[i]; dv[i] = 1; }
    }
    return [v, dv];
  };
  let [v, dv] = CL(x, g);
  for (let i = 0; i < n; i++) if (dv[i] !== 0) v[i] *= scaleInv[i];
  let Delta;
  { let s = 0; for (let i = 0; i < n; i++){ const q = xStart[i]*scaleInv[i]/Math.sqrt(v[i]); s += q*q; } Delta = Math.sqrt(s); }
  if (Delta === 0) Delta = 1.0;
  let gNorm, alpha = 0.0, status = null, actualReduction, iteration = 0;
  const d = new Float64Array(n), diagH = new Float64Array(n), gH = new Float64Array(n), ws = {}, dAll = new Float64Array(N).fill(1), hAll = new Float64Array(N);
  for (;;){
    [v, dv] = CL(x, g);
    gNorm = 0;
    for (let i = 0; i < n; i++) gNorm = Math.max(gNorm, Math.abs(g[i]*v[i]));
    if (gNorm < gtol) status = 1;
    if (status !== null || nfev >= maxNfev) break;
    for (let i = 0; i < n; i++) if (dv[i] !== 0) v[i] *= scaleInv[i];
    for (let i = 0; i < n; i++){ d[i] = Math.sqrt(v[i])*scale[i]; diagH[i] = g[i]*dv[i]*scale[i]; gH[i] = d[i]*g[i]; dAll[th[i]] = d[i]; hAll[th[i]] = diagH[i]; }
    // the full Gram matrix (θ scaled, the linear columns as they are), then its Schur complement on θ
    const Gf = gramOf(J, m, N, dAll, hAll, ws), Gcc = new Float64Array(nl*nl);
    for (let a = 0; a < nl; a++) for (let c = 0; c < nl; c++) Gcc[a*nl + c] = Gf[lin[a]*N + lin[c]];
    let mx = 0;
    for (let a = 0; a < nl; a++) mx = Math.max(mx, Gcc[a*nl + a]);
    let Lc = cholL(Gcc, nl, 0);
    for (let k = 0; !Lc && k < 60; k++) Lc = cholL(Gcc, nl, nl*EPS*mx*2**k);
    const G = new Float64Array(n*n), W = th.map(j=> Lc ? solveL(Lc, nl, Float64Array.from(lin, q=> Gf[q*N + j])) : new Float64Array(nl));
    for (let a = 0; a < n; a++) for (let c = a; c < n; c++){ const v2 = Gf[th[a]*N + th[c]] - dot(W[a], W[c]); G[a*n + c] = v2; G[c*n + a] = v2; }
    if (SOLVER_STATS.on) SOLVER_STATS.nla++;
    const fac = cholFactor(G, gH, n, null, !!S.eq);
    const theta = Math.max(0.995, 1 - gNorm);
    actualReduction = -1;
    let xNew = null, evNew = null, costNew = 0, stepNorm;
    while (actualReduction <= 0 && nfev < maxNfev){
      const [pH0, al] = fac.solve(Delta, alpha);
      alpha = al;
      const p0 = new Float64Array(n);
      for (let i = 0; i < n; i++) p0[i] = d[i]*pH0[i];
      const [st1, stH, predicted] = selectStepQ(x, G, n, gH, p0, pH0, d, Delta, lb, ub, theta);
      const xs = new Float64Array(n);
      for (let i = 0; i < n; i++) xs[i] = x[i] + st1[i];
      xNew = makeStrictlyFeasible(xs, lb, ub, 0);
      evNew = evalAt(xNew);
      const stepHNorm = norm(stH);
      if (evNew.bad){ Delta = 0.25*stepHNorm; continue; }
      costNew = 0.5*dot(evNew.f, evNew.f);
      actualReduction = cost - costNew;
      const [DeltaNew, ratio] = updateTrX(S, Delta, actualReduction, predicted, stepHNorm, stepHNorm > 0.95*Delta);
      stepNorm = norm(st1);
      status = checkTermination(actualReduction, cost, stepNorm, norm(x), ratio, ftol, xtol);
      if (status !== null) break;
      alpha *= Delta/DeltaNew;
      Delta = DeltaNew;
    }
    if (actualReduction > 0){
      x = xNew; f = evNew.f; J = evNew.J; cCur = evNew.c; cost = costNew;
      g = grad(J, f);
    }
    iteration++;
  }
  if (status === null) status = 0;
  return { x: full(x, cCur), cost, fun: f, jac: J, m, n: N, grad: g, optimality: gNorm, nfev, njev, status, success: status > 0, iterations: iteration };
}
/* leastSquaresTrf with the options S (see above); with none, the same steps and doubles. */
export function trfX(fun, jac, x0, lbIn, ubIn, opts){
  if (opts.solver.vp && opts.vp && opts.vp.lin.length && (opts.loss || 'linear') === 'linear') return trfVP(fun, jac, x0, lbIn, ubIn, opts);
  return trfPlain(fun, jac, x0, lbIn, ubIn, opts);
}
function trfPlain(fun, jac, x0, lbIn, ubIn, { xScale = null, loss = 'linear', fScale = 1.0, maxNfev = null, ftol = 1e-8, xtol = 1e-8, gtol = 1e-8, solver: S }){
  const n = x0.length, lb = Float64Array.from(lbIn), ub = Float64Array.from(ubIn);
  for (let i = 0; i < n; i++) if (!(lb[i] < ub[i])) throw new Error('Each lower bound must be strictly less than each upper bound.');
  if (!inBounds(x0, lb, ub)) throw new Error('Initial guess is outside of provided bounds');
  const scale = xScale ? Float64Array.from(xScale) : new Float64Array(n).fill(1);
  const scaleInv = scale.map(v=> 1/v);
  let x = makeStrictlyFeasible(x0, lb, ub, 1e-10);
  const xStart = Float64Array.from(x);
  let f = fun(x);
  if (!allFinite(f)) throw new Error('Residuals are not finite in the initial point.');
  let J = jac(x);
  const m = f.length;
  if (maxNfev == null) maxNfev = n*100;
  const lossF = loss === 'soft_l1' ? (S.sl1 || S.irls ? softL1Fast(fScale, !!S.irls) : softL1(fScale)) : null;
  if (loss !== 'linear' && loss !== 'soft_l1') throw new Error('loss: linear or soft_l1');
  let nfev = 1, njev = 1, fTrue = Float64Array.from(f), cost;
  // Broyden: J kept unscaled (Ju) beside the loss-scaled copy the loop uses
  const broyden = S.broyden || 0;
  let Ju = broyden ? Float64Array.from(J) : null, sinceFull = 0;
  if (lossF) cost = lossF.scale(J, f, n); else cost = 0.5*dot(f, f);
  // cholF: J by columns once a Jacobian (colsOf), for its gradient and its Gram matrix
  const M = m + n, st = { V: null }, gram = S.la === 'cholF';
  const grad0 = (J, f)=>{ const g = new Float64Array(n); for (let i = 0; i < m; i++){ const fi = f[i], o = i*n; for (let j = 0; j < n; j++) g[j] += J[o + j]*fi; } return g; };
  const grad = gram ? (J, f)=>{ colsOf(J, m, n, st); return gradCols(st, f, m, n); } : grad0;
  let g = grad(J, f);
  const CL = (x, g)=>{
    const v = new Float64Array(n).fill(1), dv = new Float64Array(n);
    for (let i = 0; i < n; i++){
      if (g[i] < 0 && Number.isFinite(ub[i])){ v[i] = ub[i] - x[i]; dv[i] = -1; }
      if (g[i] > 0 && Number.isFinite(lb[i])){ v[i] = x[i] - lb[i]; dv[i] = 1; }
    }
    return [v, dv];
  };
  let [v, dv] = CL(x, g);
  for (let i = 0; i < n; i++) if (dv[i] !== 0) v[i] *= scaleInv[i];
  let Delta;
  { let s = 0; for (let i = 0; i < n; i++){ const q = xStart[i]*scaleInv[i]/Math.sqrt(v[i]); s += q*q; } Delta = Math.sqrt(s); }
  if (Delta === 0) Delta = 1.0;
  let gNorm;
  let alpha = 0.0, status = null, actualReduction, iteration = 0;
  let Jaug = null, fAug = null, Jh = null;
  const d = new Float64Array(n), diagH = new Float64Array(n), gH = new Float64Array(n);
  // lm: no bound within 10 % of its range (or infinite): the scaling plain x_scale, no Coleman–Li
  const far = x =>{ for (let i = 0; i < n; i++){ const w = ub[i] - lb[i], r = Number.isFinite(w) ? 0.1*w : scale[i]; if (x[i] - lb[i] < r || ub[i] - x[i] < r) return false; } return true; };
  for (;;){
    [v, dv] = CL(x, g);
    gNorm = 0;
    for (let i = 0; i < n; i++) gNorm = Math.max(gNorm, Math.abs(g[i]*v[i]));
    if (gNorm < gtol) status = 1;
    if (status !== null || nfev === maxNfev) break;
    const plain = S.lm && far(x);
    if (plain){ v.fill(1); dv.fill(0); }
    for (let i = 0; i < n; i++) if (dv[i] !== 0) v[i] *= scaleInv[i];
    for (let i = 0; i < n; i++){ d[i] = Math.sqrt(v[i])*scale[i]; diagH[i] = g[i]*dv[i]*scale[i]; gH[i] = d[i]*g[i]; }
    let fac, Gq = null;
    if (gram){
      Gq = gramCols(st, m, n, d, diagH);
      if (SOLVER_STATS.on) SOLVER_STATS.nla++;
      fac = cholFactor(Gq, gH, n, S.csne ? { J, f, d, diagH, m, steps: S.csne } : null, !!S.eq, S.atol || 0.01, !!S.fbc);
    }
    /* where the normal equations are ill-conditioned, svdThin's way: fb, Cholesky's squared pivots spread over 1e12 (cond(J) ≳ 1e6);
       fbc, the equilibrated Gram matrix's estimated condition number over 1e12, or no factor */
    if (gram && ((S.fb && !(fac.spread <= 1e12)) || (S.fbc && !(fac.cond <= 1e12)))){
      if (SOLVER_STATS.on) SOLVER_STATS.fallback = (SOLVER_STATS.fallback || 0) + 1;
      Gq = null; fac = null;
    }
    if (!fac){
      Jaug ||= new Float64Array(M*n); fAug ||= new Float64Array(M); Jh ||= new Float64Array(m*n);
      for (let i = 0; i < m; i++){ fAug[i] = f[i]; const o = i*n; for (let j = 0; j < n; j++){ const q = J[o + j]*d[j]; Jh[o + j] = q; Jaug[j*M + i] = q; } }
      for (let j = 0; j < n; j++){ fAug[m + j] = 0; for (let k = 0; k < n; k++) Jaug[j*M + m + k] = k === j ? Math.sqrt(diagH[j]) : 0; }
      fac = factorOf(gram ? { ...S, la: 'svd' } : S, st, Jaug, fAug, Jh, gH, diagH, m, n, M);
    }
    const theta = Math.max(0.995, 1 - gNorm);
    actualReduction = -1;
    let xNew = null, fNew = null, costNew = 0, stepNorm;
    while (actualReduction <= 0 && nfev < maxNfev){
      const [pH0, al] = fac.solve(Delta, alpha);
      alpha = al;
      const p0 = new Float64Array(n);
      for (let i = 0; i < n; i++) p0[i] = d[i]*pH0[i];
      const sel = Gq ? selectStepQ(x, Gq, n, gH, p0, pH0, d, Delta, lb, ub, theta) : selectStep(x, Jh, m, n, diagH, gH, p0, pH0, d, Delta, lb, ub, theta), st1 = sel[0], stH = sel[1];
      let predicted = sel[2];
      const xs = new Float64Array(n);
      for (let i = 0; i < n; i++) xs[i] = x[i] + st1[i];
      if (S.geo && !lossF && nfev + 1 < maxNfev){
        // geodesic acceleration (Transtrum–Sethna): r″ along the step by one more residual, a = −J⁺r″ (the step's own factor, α as it is)
        const h = 0.1, xh = new Float64Array(n);
        for (let i = 0; i < n; i++) xh[i] = x[i] + h*st1[i];
        if (inBounds(xh, lb, ub)){
          const fh = fun(xh); nfev++;
          const Jv = matVec(J, m, n, st1, new Float64Array(m)), r2 = new Float64Array(m);
          for (let i = 0; i < m; i++) r2[i] = (2/h)*((fh[i] - f[i])/h - Jv[i]);
          if (SOLVER_STATS.on) SOLVER_STATS.geoTry++;
          // a = −(JᵀJ + αI)⁻¹ Jᵀ r″, in the scaled variables: the same solve with r″ in place of f
          const gr = new Float64Array(n);
          for (let i = 0; i < m; i++){ const o = i*n; for (let j = 0; j < n; j++) gr[j] += J[o + j]*r2[i]; }
          for (let j = 0; j < n; j++) gr[j] *= d[j];
          const aH = fac.accel(gr, alpha);
          if (aH){
            let na = 0, nv = 0;
            for (let i = 0; i < n; i++){ na += aH[i]*aH[i]; nv += stH[i]*stH[i]; }
            const xg = new Float64Array(n);
            for (let i = 0; i < n; i++) xg[i] = xs[i] + 0.5*d[i]*aH[i];
            if (Math.sqrt(na) <= 0.75*Math.sqrt(nv) && inBounds(xg, lb, ub)){
              for (let i = 0; i < n; i++){ st1[i] += 0.5*d[i]*aH[i]; stH[i] += 0.5*aH[i]; xs[i] = xg[i]; }
              predicted = Gq ? -(0.5*quadForm(Gq, n, stH, stH) + dot(stH, gH)) : -evaluateQuadratic(Jh, m, n, gH, stH, diagH);
              if (SOLVER_STATS.on) SOLVER_STATS.geoKept++;
            }
          }
        }
      }
      xNew = makeStrictlyFeasible(xs, lb, ub, 0);
      fNew = fun(xNew); nfev++;
      const stepHNorm = norm(stH);
      if (!allFinite(fNew)){ Delta = 0.25*stepHNorm; continue; }
      costNew = lossF ? lossF.cost(fNew) : 0.5*dot(fNew, fNew);
      actualReduction = cost - costNew;
      const [DeltaNew, ratio] = updateTrX(S, Delta, actualReduction, predicted, stepHNorm, stepHNorm > 0.95*Delta);
      stepNorm = norm(st1);
      status = checkTermination(actualReduction, cost, stepNorm, norm(x), ratio, ftol, xtol);
      if (status !== null) break;
      alpha *= Delta/DeltaNew;
      Delta = DeltaNew;
    }
    if (actualReduction > 0){
      const xOld = x, fOld = fTrue;
      x = xNew; f = fNew; fTrue = Float64Array.from(f); cost = costNew;
      // noLastJ: a robust pass that ends here (a tolerance met, or its cap) needs no J at its last point (fitOnce reads none)
      if (S.noLastJ && lossF && (status !== null || nfev >= maxNfev)) break;
      if (broyden && ++sinceFull < broyden){
        // J ← J + (Δf − JΔx)Δxᵀ/‖Δx‖² on the unscaled J, the residuals' change taken from the true f
        const dx = new Float64Array(n);
        for (let i = 0; i < n; i++) dx[i] = x[i] - xOld[i];
        const dd = dot(dx, dx), Jdx = matVec(Ju, m, n, dx, new Float64Array(m));
        for (let i = 0; i < m; i++){ const r = (fTrue[i] - fOld[i] - Jdx[i])/dd, o = i*n; for (let j = 0; j < n; j++) Ju[o + j] += r*dx[j]; }
        J = Float64Array.from(Ju);
      } else {
        J = jac(x); njev++; sinceFull = 0;
        if (broyden) Ju = Float64Array.from(J);
      }
      if (lossF) lossF.scale(J, f, n);
      g = grad(J, f);
    }
    iteration++;
  }
  if (status === null) status = 0;
  // Broyden: the last J an update's; fitOnce's sd reads the true one
  if (broyden && sinceFull && !lossF){ J = jac(x); njev++; }
  return { x, cost, fun: fTrue, jac: J, m, n, grad: g, optimality: gNorm, nfev, njev, status, success: status > 0, iterations: iteration };
}
