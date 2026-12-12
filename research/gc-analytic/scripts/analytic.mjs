/* The analytic Jacobian of the peak's shape parameters, as edits to gc-tcd.js's text (applied by
   engines.mjs, after any of gc-speed's variants).

   The peak (A = 1) is F = Σ c_j E_j over its four EMG terms E_j = E(t; μ_j, σ, τ_j):
   (μ, τ1), (μ, τ2), (μ2, τ1), (μ2, τ2), μ2 = μ + dm·σ, c = (1 − fc)(1 − w2), (1 − fc)w2,
   fc(1 − w2), fc·w2. With x = (t − μ)/σ, r = σ/τ and G = exp(−x²/2)/(σ√(2π)) (the Gaussian's
   density, the same for both tails on one Gaussian):
     ∂E/∂μ = (E − G)/τ,   τ ∂E/∂τ = r²(G − E) + E(r·x − 1),   σ ∂E/∂σ + τ ∂E/∂τ = −E + (t − μ) ∂E/∂μ.
   Through physical(q) (σ = e^ls, τ1 = σe^lr1, τ2 = τ1 + σe^lr2, μ2 = μ + dm·σ), with
   D = Σ c_j ∂E_j/∂μ:
     ∂F/∂μ = D;  ∂F/∂ls = (t − μ)D − F;  ∂F/∂dm = σ(c2 ∂E2/∂μ + c3 ∂E3/∂μ);
     ∂F/∂fc = (1 − w2)(E2 − E0) + w2(E3 − E1);  ∂F/∂w2 = (1 − fc)(E1 − E0) + fc(E3 − E2);
     ∂F/∂lr1 = Σ c_j (τ1/τ_j) τ_j∂E_j/∂τ;  ∂F/∂lr2 = ((τ2 − τ1)/τ2)(c1 τ2∂E1/∂τ + c3 τ2∂E3/∂τ).
   A point costs the four terms and two exponentials, against 7 × 4 more terms for the forward
   differences (h = 1e-6·max(1, |q|), 2.9e-4 s for μ). Where exp(−x²/2) underflows, G and the
   left-hand terms are +0 and so is every derivative.

   `analytic`: the forward differences replaced, on v624's text (gc-speed's variants left out);
   `analytic625`: the same on v625's (8a0beea), which keeps the four terms the residuals were just
   worked out with, so that the Jacobian works out no EMG term at all; `analyticTerms`: the same
   on gc-speed's `terms`, v625's stand-in before it landed. The three give the same doubles. */

const PEAK_GRAD = `
/* A unit-area peak's shape (A = 1) into F and its derivatives by the internal parameters after A
   (mu, ls, dm, fc, lr1, lr2, w2) into D[0..6], analytic (research/gc-analytic). e: the four EMG
   terms at ph on t (n = t.length), each an array, or null (worked out here). */
const SQ2PI = Math.sqrt(2*Math.PI);
export function peakGrad(F, D, t, n, ph, e = null){
  const { mu, sigma: s, dmu, fc, tau1, tau2, w2 } = ph, m2 = mu + dmu;
  const [E0, E1, E2, E3] = e || [[mu, tau1], [mu, tau2], [m2, tau1], [m2, tau2]].map(([m, tau])=> emg(t, m, s, tau));
  const a1 = 1.0 - fc, cw = 1.0 - w2, c0 = a1*cw, c1 = a1*w2, c2 = fc*cw, c3 = fc*w2;
  const kg = 1/(s*SQ2PI), r1 = s/tau1, r2 = s/tau2, q1 = r1*r1, q2 = r2*r2, t12 = tau1/tau2, d12 = (tau2 - tau1)/tau2;
  const [Dmu, Dls, Ddm, Dfc, Dl1, Dl2, Dw2] = D;
  for (let i = 0; i < n; i++){
    const ti = t[i], x0 = (ti - mu)/s, x2 = (ti - m2)/s;
    const g0 = kg*Math.exp(-0.5*x0*x0), g2 = kg*Math.exp(-0.5*x2*x2);
    const e0 = E0[i], e1 = E1[i], e2 = E2[i], e3 = E3[i];
    const u0 = (e0 - g0)/tau1, u1 = (e1 - g0)/tau2, u2 = (e2 - g2)/tau1, u3 = (e3 - g2)/tau2;
    const v0 = q1*(g0 - e0) + e0*(r1*x0 - 1), v1 = q2*(g0 - e1) + e1*(r2*x0 - 1);
    const v2 = q1*(g2 - e2) + e2*(r1*x2 - 1), v3 = q2*(g2 - e3) + e3*(r2*x2 - 1);
    const f1 = cw*e0 + w2*e1, f2 = cw*e2 + w2*e3, f = a1*f1 + fc*f2, dm = c2*u2 + c3*u3, du = c0*u0 + c1*u1 + dm, l2 = c1*v1 + c3*v3;
    F[i] = f; Dmu[i] = du; Dls[i] = (ti - mu)*du - f; Ddm[i] = s*dm; Dfc[i] = f2 - f1;
    Dl1[i] = c0*v0 + c2*v2 + t12*l2; Dl2[i] = d12*l2; Dw2[i] = a1*(e1 - e0) + fc*(e3 - e2);
  }
  return F;
}
// The peak of physical parameters {A, mu, sigma, dmu, fc, tau1, tau2, w2} on t.
`;
const ANCHOR = '// The peak of physical parameters {A, mu, sigma, dmu, fc, tau1, tau2, w2} on t.\n';

const ANALYTIC = { name: 'analytic', edits: [
  [ANCHOR, PEAK_GRAD],
  [`  const forma = new Float64Array(N), f2 = new Float64Array(N);
  const jacobian = p =>{
    const J = new Float64Array(m*nPar);
    for (let k = 0; k < npk; k++){
      const q = Array.from(p.subarray(NP*k, NP*k + NP));
      const ph = physical(q);
      peakInto(forma, tw, N, 1.0, ph.mu, ph.sigma, ph.dmu, ph.fc, ph.tau1, ph.tau2, ph.w2);
      const c0 = NP*k;
      for (let i = 0; i < N; i++) J[i*nPar + c0] = -forma[i]/noise;
      const A = q[0];
      for (let i = 1; i < NP; i++){
        let h = 1e-6*Math.max(1.0, Math.abs(q[i]));
        if (q[i] + h > hi[NP*k + i]) h = -h;
        const q2 = q.slice(); q2[i] += h;
        const p2 = physical(q2);
        peakInto(f2, tw, N, 1.0, p2.mu, p2.sigma, p2.dmu, p2.fc, p2.tau1, p2.tau2, p2.w2);
        const c = c0 + i;
        for (let r = 0; r < N; r++) J[r*nPar + c] = -A*(f2[r] - forma[r])/h/noise;
      }`, `  const forma = new Float64Array(N), dq = Array.from({ length: NP - 1 }, ()=> new Float64Array(N));
  const jacobian = p =>{
    const J = new Float64Array(m*nPar);
    for (let k = 0; k < npk; k++){
      const c0 = NP*k, A = p[c0];
      peakGrad(forma, dq, tw, N, physical(p, c0));
      for (let i = 0; i < N; i++) J[i*nPar + c0] = -forma[i]/noise;
      for (let j = 1; j < NP; j++){ const d = dq[j - 1]; for (let r = 0; r < N; r++) J[r*nPar + c0 + j] = -A*d[r]/noise; }`],
] };

/* analyticTerms: the same on gc-speed's `terms` (v625's stand-in until it lands): the Jacobian takes
   the four terms where the residuals were last evaluated, so it evaluates no EMG term at all. */
const ANALYTIC_TERMS = { name: 'analyticTerms', edits: [
  [ANCHOR, PEAK_GRAD],
  ['  const forma = new Float64Array(N), f2 = new Float64Array(N);', '  const forma = new Float64Array(N), dq = Array.from({ length: NP - 1 }, ()=> new Float64Array(N));'],
  [`  const terms = Array.from({ length: npk }, ()=> [0, 1, 2, 3].map(()=> new Float64Array(N))), scratch = [0, 1, 2, 3].map(()=> new Float64Array(N));`,
    '  const terms = Array.from({ length: npk }, ()=> [0, 1, 2, 3].map(()=> new Float64Array(N)));'],
  [`    for (let k = 0; k < npk; k++){
      const q = Array.from(p.subarray(NP*k, NP*k + NP));
      const ph = physical(q);
      peakFrom(forma, N, 1.0, ph.fc, ph.w2, terms[k]);
      const c0 = NP*k;
      for (let i = 0; i < N; i++) J[i*nPar + c0] = -forma[i]/noise;
      const A = q[0];
      for (let i = 1; i < NP; i++){
        let h = 1e-6*Math.max(1.0, Math.abs(q[i]));
        if (q[i] + h > hi[NP*k + i]) h = -h;
        const q2 = q.slice(); q2[i] += h;
        const p2 = physical(q2);
        peakFrom(f2, N, 1.0, p2.fc, p2.w2, termsOf(scratch, tw, N, p2, ph, terms[k]));
        const c = c0 + i;
        for (let r = 0; r < N; r++) J[r*nPar + c] = -A*(f2[r] - forma[r])/h/noise;
      }`, `    for (let k = 0; k < npk; k++){
      const c0 = NP*k, A = p[c0];
      peakGrad(forma, dq, tw, N, physical(p, c0), terms[k]);
      for (let i = 0; i < N; i++) J[i*nPar + c0] = -forma[i]/noise;
      for (let j = 1; j < NP; j++){ const d = dq[j - 1]; for (let r = 0; r < N; r++) J[r*nPar + c0 + j] = -A*d[r]/noise; }`],
] };

/* analytic625: on v625's text, its peakJacobian's forward differences replaced (the terms the
   residuals were last worked out with taken by peakInto, which works out any it does not hold;
   the derivatives' arrays a fit's own, as its terms are). */
const ANALYTIC_625 = { name: 'analytic625', edits: [
  [ANCHOR, PEAK_GRAD],
  [`export function peakJacobian(J, nPar, c0, q, hi, noise, t, n, e = termsOf(n), moved = termsOf(n)){
  const forma = peakInto(new Float64Array(n), t, n, 1.0, physical(q), e), f2 = new Float64Array(n);
  for (let r = 0; r < n; r++) J[r*nPar + c0] = -forma[r]/noise;
  const A = q[0];
  for (let i = 1; i < NP; i++){
    let h = 1e-6*Math.max(1.0, Math.abs(q[i]));
    if (q[i] + h > hi[i]) h = -h;
    const q2 = q.slice(); q2[i] += h;
    peakInto(f2, t, n, 1.0, physical(q2), moved, e);
    const c = c0 + i;
    for (let r = 0; r < n; r++) J[r*nPar + c] = -A*(f2[r] - forma[r])/h/noise;
  }
}`, `export function peakJacobian(J, nPar, c0, q, noise, t, n, e = termsOf(n), d = Array.from({ length: NP - 1 }, ()=> new Float64Array(n))){
  const ph = physical(q), forma = peakInto(new Float64Array(n), t, n, 1.0, ph, e);
  peakGrad(forma, d, t, n, ph, e.map(x=> x.v));
  for (let r = 0; r < n; r++) J[r*nPar + c0] = -forma[r]/noise;
  const A = q[0];
  for (let j = 1; j < NP; j++){ const dj = d[j - 1]; for (let r = 0; r < n; r++) J[r*nPar + c0 + j] = -A*dj[r]/noise; }
}`],
  ['  const terms = Array.from({ length: npk }, ()=> termsOf(N)), moved = termsOf(N);',
    '  const terms = Array.from({ length: npk }, ()=> termsOf(N)), grad = Array.from({ length: NP - 1 }, ()=> new Float64Array(N));'],
  ['      peakJacobian(J, nPar, NP*k, Array.from(p.subarray(NP*k, NP*k + NP)), hi.subarray(NP*k, NP*k + NP), noise, tw, N, terms[k], moved);',
    '      peakJacobian(J, nPar, NP*k, Array.from(p.subarray(NP*k, NP*k + NP)), noise, tw, N, terms[k], grad);'],
] };

export const VARIANTS = [ANALYTIC, ANALYTIC_TERMS, ANALYTIC_625];
export const pick = names => names.map(n=>{ const v = VARIANTS.find(x=> x.name === n); if (!v) throw new Error(`no variant ${n}`); return v; });
