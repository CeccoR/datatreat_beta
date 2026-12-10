/* Non-negative estimators of a peak's area from an unconstrained estimate A of standard
   deviation s (Gaussian), each with the interval it would report. Run-level ones take a run's
   injections in time order. */
import { erfc } from '../../../gc-tcd.js';

const fin = Number.isFinite;

export const Phi = z => 0.5*erfc(-z/Math.SQRT2);
export const phi = z => Math.exp(-0.5*z*z)/Math.sqrt(2*Math.PI);
// Φ⁻¹ (Acklam), refined by one Newton step.
export function PhiInv(p){
  if (p <= 0) return -Infinity;
  if (p >= 1) return Infinity;
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425;
  let x;
  if (p < pl){ const q = Math.sqrt(-2*Math.log(p)); x = (((((c[0]*q + c[1])*q + c[2])*q + c[3])*q + c[4])*q + c[5])/((((d[0]*q + d[1])*q + d[2])*q + d[3])*q + 1); }
  else if (p <= 1 - pl){ const q = p - 0.5, r = q*q; x = (((((a[0]*r + a[1])*r + a[2])*r + a[3])*r + a[4])*r + a[5])*q/(((((b[0]*r + b[1])*r + b[2])*r + b[3])*r + b[4])*r + 1); }
  else { const q = Math.sqrt(-2*Math.log(1 - p)); x = -(((((c[0]*q + c[1])*q + c[2])*q + c[3])*q + c[4])*q + c[5])/((((d[0]*q + d[1])*q + d[2])*q + d[3])*q + 1); }
  return x - (Phi(x) - p)/phi(x);
}

/* Each estimator: (A, s) → { v (≥ 0), lo, hi } (a 95 % interval or limit). */
export const EST = {
  // 1. non-negative least squares on a linear area: max(0, A)
  clip: (A, s)=> ({ v: Math.max(0, A), lo: Math.max(0, A - 1.96*s), hi: Math.max(0, A + 1.96*s) }),
  // 2. detection first: below k·s, 0 with a one-sided 95 % upper limit
  thresh: k => (A, s)=> A > k*s ? { v: A, lo: Math.max(0, A - 1.96*s), hi: A + 1.96*s } : { v: 0, lo: 0, hi: Math.max(A, 0) + 1.645*s },
  // a ramp from 0 at a·s to the identity at b·s (a = b: the threshold; 0, 0: the clip)
  ramp: (a, b)=> (A, s)=>{ const x = A/s, v = x <= a ? 0 : x >= b ? x : b*(x - a)/(b - a); return { v: v*s, lo: Math.max(0, A - 1.96*s), hi: Math.max(A, 0) + 1.96*s }; },
  // 3. Bayes, flat prior on [0, ∞) (Jeffreys' for a location): a truncated normal posterior
  bayesMean: (A, s)=>{ const z = A/s, P = Phi(z); return { v: P > 1e-300 ? A + s*phi(z)/P : s/Math.max(-z, 1e-9), ...cred(A, s) }; },
  bayesMedian: (A, s)=> ({ v: Math.max(0, A + s*PhiInv(1 - Phi(A/s)/2)), ...cred(A, s) }),
};
// The posterior's 95 % interval: central, or [0, q95] when the central one would reach 0.
function cred(A, s){
  const P0 = Phi(-A/s), q = p => Math.max(0, A + s*PhiInv(P0 + p*(1 - P0)));
  const lo = q(0.025);
  return lo > 0.05*s ? { lo, hi: q(0.975) } : { lo: 0, hi: q(0.95) };
}

/* Gaussian bias and RMSE of an estimator at true mu (σ = 1), by quadrature over ±8. */
export function theory(f, mu){
  let b = 0, m = 0, cov = 0;
  const h = 0.01;
  for (let x = mu - 8; x <= mu + 8; x += h){
    const w = phi(x - mu)*h, r = f(x, 1);
    b += (r.v - mu)*w; m += (r.v - mu)**2*w; if (mu >= r.lo && mu <= r.hi) cov += w;
  }
  return { bias: b, rmse: Math.sqrt(m), cov };
}

/* 4. Run level, the run's injections in time order (A[], s[], t[] hours).
   isoCum: the cumulative production (trapezoids of the unconstrained series) made
   non-decreasing and ≥ 0 (pool adjacent violators): the run's total is its last value, each
   injection's value the slope of it about the injection (≥ 0). */
export function isoCum(A, t){
  const n = A.length, C = new Float64Array(n);
  for (let i = 1; i < n; i++) C[i] = C[i - 1] + 0.5*(A[i] + A[i - 1])*(t[i] - t[i - 1]);
  const blocks = [];
  for (let i = 0; i < n; i++){
    blocks.push({ v: C[i], n: 1 });
    while (blocks.length > 1 && blocks[blocks.length - 2].v > blocks[blocks.length - 1].v){
      const b = blocks.pop(), a = blocks.pop();
      blocks.push({ v: (a.v*a.n + b.v*b.n)/(a.n + b.n), n: a.n + b.n });
    }
  }
  const F = []; blocks.forEach(b=>{ for (let k = 0; k < b.n; k++) F.push(Math.max(b.v, 0)); });
  const c = F.map((_, i)=>{ const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); return (F[b] - F[a])/(t[b] - t[a]); });
  return { c, total: F[n - 1] };
}
// Pooled below-detection stretches: consecutive injections below k·s replaced by the clip of
// their mean; the others kept.
export function pooled(A, s, k = 1.645){
  const out = A.slice();
  for (let i = 0; i < A.length;){
    if (A[i] > k*s[i]){ i++; continue; }
    let j = i; while (j < A.length && !(A[j] > k*s[j])) j++;
    let m = 0; for (let q = i; q < j; q++) m += A[q];
    m = Math.max(0, m/(j - i));
    for (let q = i; q < j; q++) out[q] = m;
    i = j;
  }
  return out;
}
/* Empirical Bayes: the run's distribution of true areas estimated on [0, ∞) (NPMLE on a grid,
   EM), each injection's posterior mean and 95 % interval under it. */
export function npmle(A, s, { iters = 500 } = {}){
  const top = Math.max(...A.map((a, i)=> a + 4*s[i]), 1);
  const g = []; for (let v = 0; v <= Math.min(top, 60); v += 0.5) g.push(v);
  for (let v = 60*1.05; v < top*1.05; v *= 1.05) g.push(v);
  const K = g.length, n = A.length, L = A.map((a, i)=> g.map(th=> phi((a - th)/s[i])/s[i]));
  let w = new Float64Array(K).fill(1/K);
  for (let it = 0; it < iters; it++){
    const nw = new Float64Array(K);
    for (let i = 0; i < n; i++){ let z = 0; for (let k = 0; k < K; k++) z += w[k]*L[i][k]; if (z > 0) for (let k = 0; k < K; k++) nw[k] += w[k]*L[i][k]/z; }
    w = nw.map(v=> v/n);
  }
  return A.map((_, i)=>{
    let z = 0, m = 0; const post = new Float64Array(K);
    for (let k = 0; k < K; k++){ post[k] = w[k]*L[i][k]; z += post[k]; }
    for (let k = 0; k < K; k++){ post[k] /= z; m += post[k]*g[k]; }
    let c = 0, lo = NaN, hi = g[K - 1];
    for (let k = 0; k < K; k++){ c += post[k]; if (c >= 0.025 && !fin(lo)) lo = g[k]; if (c >= 0.975){ hi = g[k]; break; } }
    return { v: m, lo, hi };
  });
}
