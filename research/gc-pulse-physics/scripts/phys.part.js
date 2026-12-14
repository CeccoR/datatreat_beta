/* research/gc-pulse-physics: the physical peak shape (README §3). Not a module: engine.mjs splices this
   text into gc-starts' engine (gc-tcd.js v626 with gc-fragile's fit-core.part.js and gc-starts'
   starts.part.js) before its SHAPES table.

   The injection's washout, the column and the detector, and the column's slow fraction, in that chain:
     the washout  a jump decaying as e^(−s/τ) (the loop's content leaving as from a stirred volume, τ the
                  method's V/F), cut at W (the pulse's end): q(s) = e^(−s/τ)/(τ(1 − Q)) on [0, W], Q = e^(−W/τ);
     the column and the detector  a Gaussian σ;
     the slow fraction  a fraction w of the molecules held once more, for an exponential time c:
                  (1 − w)·δ + w·Exp(c).
   F = q ⊗ G ⊗ ((1 − w)δ + w·Exp(c)) = ((1 − w)·U + w·V)/(1 − Q), with U = E_τ(z) − Q·E_τ(z − W) and
   V = H(z) − Q·H(z − W), E_τ the EMG of decay τ, H = (τE_τ − cE_c)/(τ − c) the Gaussian ⊗ Exp(τ) ⊗ Exp(c)
   (gc-fragile's teShape with its first tail a δ). W → ∞ gives the EMG of τ with the slow fraction.
   Slots (internal, every length relative to σ): ls = ln σ; slot 3 ln(W/σ); slot 4 unused (held at 0);
   lr1 = ln(τ/σ), the slot the method's V/F prior holds (gc-fragile's vf); lr2 = ln(c/σ); w2 = w.
   Derivatives analytic (dexpShape's identities: ∂E/∂μ = (E − G)/τ, τ∂E/∂τ = r²(G − E) + E(r·x − 1));
   ∂F/∂ls the stretch. c is nudged off τ by 1e−4 where they meet. */
export function chainShape(F, D, t, n, p, o){
  const mu = p[o + 1], s = Math.exp(p[o + 2]), W = s*Math.exp(p[o + 3]), tau = s*Math.exp(p[o + 5]), c0 = s*Math.exp(p[o + 6]), w = p[o + 7];
  const c = Math.abs(c0 - tau) < 1e-4*tau ? tau*(1 + 1e-4) : c0, is = 1/s, kg = is/SQ2PI, Q = Math.exp(-W/tau), iq = 1/(1 - Q), tQ = Q*W/tau;   // τ∂Q/∂τ = QW/τ = −W∂Q/∂W
  // at an offset z: E_τ, ∂E_τ/∂μ, τ∂E_τ/∂τ; H, ∂H/∂μ, τ∂H/∂τ, c∂H/∂c
  const at = z =>{
    const x = z*is;
    if (x < -SKIP) return [0, 0, 0, 0, 0, 0, 0];
    const E = x > SKIP ? 0 : Math.exp(-0.5*x*x), G = kg*E;
    const emg3 = T =>{ const r = s/T, X = x > r ? Math.exp(0.5*r*r - x*r) : 0, v = emgE(x, E, 0.5/T, r, X); return [v, (v - G)/T, r*r*(G - v) + v*(r*x - 1)]; };
    const [Ea, Ma, Ta] = emg3(tau), [Ec, Mc, Tc] = emg3(c), H = (tau*Ea - c*Ec)/(tau - c);
    return [Ea, Ma, Ta, H, (tau*Ma - c*Mc)/(tau - c), tau*(Ea + Ta - H)/(tau - c), c*(H - Ec - Tc)/(tau - c)];
  };
  for (let i = 0; i < n; i++){
    const z = t[i] - mu;
    if (z*is < -SKIP){ F[i] = 0; if (D) for (const d of D) d[i] = 0; continue; }
    const [E0, M0, T0, H0, HM0, HT0, HC0] = at(z), [E1, M1, T1, H1, HM1, HT1, HC1] = at(z - W);
    const U = E0 - Q*E1, V = H0 - Q*H1, N = (1 - w)*U + w*V, f = N*iq;
    F[i] = f;
    if (!D) continue;
    const d1 = ((1 - w)*(M0 - Q*M1) + w*(HM0 - Q*HM1))*iq;
    const dT = ((1 - w)*(T0 - Q*T1 - tQ*E1) + w*(HT0 - Q*HT1 - tQ*H1))*iq + N*tQ*iq*iq;           // τ∂F/∂τ
    const dW = ((1 - w)*(tQ*E1 - Q*W*M1) + w*(tQ*H1 - Q*W*HM1))*iq - N*tQ*iq*iq;                  // W∂F/∂W
    D[0][i] = f; D[1][i] = d1; D[2][i] = -f + z*d1; D[3][i] = dW; D[4][i] = 0; D[5][i] = dT; D[6][i] = w*(HC0 - Q*HC1)*iq; D[7][i] = (V - U)*iq;
  }
  return F;
}
/* Two stirred volumes in series (README §3.3): the Gaussian σ ⊗ Exp(a) ⊗ Exp(b) ⊗ ((1 − w)δ + w·Exp(c)), no cut:
   F = Σ_k A_k·E_k over the EMGs of decays a, b, c, the coefficients from the hypoexponential's partial
   fractions, γ_i = x_i^(n−1)/Π_(j≠i)(x_i − x_j) over {a, b} (the (1 − w) part) and {a, b, c} (the w part), their
   log-derivatives x_i∂γ_i/∂x_i = γ_i((n − 1) − Σ_(j≠i) x_i/(x_i − x_j)), x_k∂γ_i/∂x_k = γ_i·x_k/(x_i − x_k). Slots:
   ls; slot 3 ln(b/σ); slot 4 unused; lr1 = ln(a/σ) (the method's V/F prior); lr2 = ln(c/σ); w2 = w. Decays that
   meet are nudged apart by 1e−4. */
function hypo(x){
  const n = x.length, g = x.map((xi, i)=> x.reduce((q, xj, j)=> j === i ? q : q/(xi - xj), xi**(n - 1)));
  return { g, L: x.map((xi, i)=> x.map((xk, k)=> k === i ? g[i]*(n - 1 - x.reduce((q, xj, j)=> j === i ? q : q + xi/(xi - xj), 0)) : g[i]*xk/(xi - xk))) };
}
export function chain2Shape(F, D, t, n, p, o){
  const mu = p[o + 1], s = Math.exp(p[o + 2]), a = s*Math.exp(p[o + 5]), w = p[o + 7], is = 1/s, kg = is/SQ2PI;
  const apart = (v, ...others)=> others.some(u=> Math.abs(v - u) < 1e-4*u) ? v*(1 + 2e-4) : v;
  const b = apart(s*Math.exp(p[o + 3]), a), c = apart(s*Math.exp(p[o + 6]), a, b), x = [a, b, c];
  const h2 = hypo([a, b]), h3 = hypo(x), A = x.map((_, k)=> (k < 2 ? (1 - w)*h2.g[k] : 0) + w*h3.g[k]);
  // AL[k][m]: x_m ∂A_k/∂x_m; Aw[k]: ∂A_k/∂w
  const AL = x.map((_, k)=> x.map((_, m)=> (k < 2 && m < 2 ? (1 - w)*h2.L[k][m] : 0) + w*h3.L[k][m])), Aw = x.map((_, k)=> h3.g[k] - (k < 2 ? h2.g[k] : 0));
  const SLOT = [5, 3, 6];
  for (let i = 0; i < n; i++){
    const z = t[i] - mu, xx = z*is;
    if (xx < -SKIP){ F[i] = 0; if (D) for (const d of D) d[i] = 0; continue; }
    const E0 = xx > SKIP ? 0 : Math.exp(-0.5*xx*xx), G = kg*E0;
    const e = x.map(T =>{ const r = s/T, X = xx > r ? Math.exp(0.5*r*r - xx*r) : 0, v = emgE(xx, E0, 0.5/T, r, X); return [v, (v - G)/T, r*r*(G - v) + v*(r*xx - 1)]; });
    let f = 0, d1 = 0;
    for (let k = 0; k < 3; k++){ f += A[k]*e[k][0]; d1 += A[k]*e[k][1]; }
    F[i] = f;
    if (!D) continue;
    D[0][i] = f; D[1][i] = d1; D[2][i] = -f + z*d1; D[4][i] = 0;
    for (let m = 0; m < 3; m++){ let v = A[m]*e[m][2]; for (let k = 0; k < 3; k++) v += AL[k][m]*e[k][0]; D[SLOT[m]][i] = v; }
    D[7][i] = Aw[0]*e[0][0] + Aw[1]*e[1][0] + Aw[2]*e[2][0];
  }
  return F;
}
/* Its slots' start, limits and priors: σ today's; W/σ the truncated exponential's (ln 4 ± 1, 0.05–30); τ/σ
   today's τ1/σ (ln 1 ± 0.7) within 0.05–20; c/σ ln 5 ± 0.5 within 0.5–30 (today's τ2 − τ1 ≈ 4σ past τ1 ≈ σ);
   w today's w2 (0.07 ± 0.03, 0–0.5). 'chainE': the cut held far away (W/σ = e^8: the EMG with the slow fraction). */
KIND.chain = { start: [L_(0.4), L_(4), 0, 0, L_(5), START[5]], lo: [L_(0.05), L_(0.05), -1, L_(0.05), L_(0.5), LIM_LO[5]], hi: [LIM_HI[0], L_(30), 1, L_(20), L_(30), LIM_HI[5]],
  pm: [PRIOR_MEAN[0], L_(4), 0, PRIOR_MEAN[3], L_(5), PRIOR_MEAN[5]], ps: [PRIOR_SD[0], 1, 1, PRIOR_SD[3], 0.5, PRIOR_SD[5]], held: [2], rel: true };
KIND.chainE = { ...KIND.chain, start: [L_(0.4), 8, 0, 0, L_(5), START[5]], held: [1, 2] };
// 'chain2': b/σ as τ/σ (ln 1 ± 0.7, 0.05–20), the rest as 'chain'
KIND.chain2 = { ...KIND.chain, start: [L_(0.4), L_(0.7), 0, 0, L_(5), START[5]], lo: [...KIND.chain.lo.slice(0, 1), L_(0.05), ...KIND.chain.lo.slice(2)], hi: [...KIND.chain.hi.slice(0, 1), L_(20), ...KIND.chain.hi.slice(2)],
  pm: [PRIOR_MEAN[0], 0, 0, PRIOR_MEAN[3], L_(5), PRIOR_MEAN[5]], ps: [PRIOR_SD[0], 0.7, 1, PRIOR_SD[3], 0.5, PRIOR_SD[5]] };
// gc-starts' analytic start, these kinds' classes (family.mjs: 'chain' at W/σ 8, 'chainE' without the cut, 'chain2' at b/σ 1; c/σ and w at their priors' means)
const csMapsChain = {chain: {s3: 2.0794415, s4: 0, lr2: 1.6094379, w2: 0.07, lo: 0.087374066, hi: 0.90977892, lr1: [-1.5927453,7.9292354,-13.61203,11.460111,-2.843732], s: [0.89176842,0.19441762,1.9809471,-4.1117829,2.7034567], o: [0.17545551,2.1272188,-2.0042481,0.16550671,0.93143575], h: [-0.98805187,-0.3845399,-1.5102216,3.1553024,-2.0522883]}, chainE: {s3: 8, s4: 0, lr2: 1.6094379, w2: 0.07, lo: 0.087374066, hi: 1.0900114, lr1: [-1.5981537,8.0929042,-14.866551,14.612657,-5.2521613], s: [0.85389287,0.77784275,-0.78303839,0.86525942,-0.28450057], o: [0.15252692,2.4980097,-3.8665498,3.718236,-1.3183439], h: [-0.95829861,-0.844578,0.67762811,-0.78283753,0.26859993]}, chain2: {s3: 0, s4: 0, lr2: 1.6094379, w2: 0.07, lo: 0.38051811, hi: 1.0201923, lr1: [-16.80803,89.229307,-177.75216,159.20285,-52.822106], s: [-0.2500553,6.9689301,-12.492607,11.028373,-3.5956394], o: [-4.4380286,29.951795,-57.526162,50.976411,-16.780414], h: [-0.052934028,-5.9578652,10.395444,-9.2353739,3.0197687]}};
