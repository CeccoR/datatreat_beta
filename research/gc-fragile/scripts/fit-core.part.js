/* research/gc-fragile: gc-tcd.js's windowProblem, fitOnce and fitPeaks (v626, tcd-7) copied, with
   the remedies this study measures, each chosen by an option of method.fit.x (none: the engine's
   own doubles, checked bit for bit). Not a module: engine.mjs splices this text into gc-tcd.js's
   in place of the section from "_fit's least-squares problem" to "np.arange".
   The options (fit.x):
     nudge        the generic start × (1 + nudge) (a perturbation, not a remedy);
     robustNfev   the robust pass's cap (the engine's 100);
     restart      'always' | 'never' | a χ²ᵣ threshold (the engine's 4);
     starts       the least-squares pass from each of these starts, the lowest cost kept, an earlier
                  start kept on a tie (within 1e-7 of the cost): 'robust' (the robust pass's
                  solution), 'generic', 'prior' (the generic one, each shape at its prior's mean),
                  'mirror' (the generic one, each dm its opposite), 'swap' (the best so far, each
                  peak with 0.1 ≤ fc ≤ 0.9 with its two Gaussians' labels swapped: μ + dm·σ, −dm,
                  1 − fc, the same peak), 'escapeM', 'escapeP' (the best so far, each peak whose
                  second Gaussian is gone, fc < 0.05, given one again: fc 0.15 at dm −1.5 or +1.5),
                  'gasEscM', 'gasEscP' (the same, the gases' peaks only), 'laM', 'laP' (the
                  generic one with slot 3, dm or la, at ∓0.7), 'tail' (with lr1 −1, w2 0.05);
     gate         the starts only for the peaks whose height, A/(σ√(2π)), is at least gate × the
                  noise after the robust start's fit: the mirror flips those only, the revival
                  revives those only; none such, the restart rule as it is;
     continuation the robust pass first with each shape held at its start, then free from there;
     polish       the last fit continued to ftol = xtol = gtol = 1e-12, kept where it is lower;
     dmPos        dm ≥ 0 (the second Gaussian after the first: the shape's two labellings one);
     priorSd      { parameter: sd } in place of the shape priors' sd (e.g. { fc: 0.2 });
     s310Sign     'bound' (S310's area ≥ 0 by the solver's bound) | 'held' (a negative S310
                  refitted with S310 held at 0, everything taken from that refit) | 'rebound' (a
                  negative S310 refitted with its area ≥ 0 by the bound, everything taken from that
                  refit) | 'softplus' (S310's area = log(1 + e^a), a free);
     s310Shape    'tied' (S310's six shape parameters O₂'s, its priors' rows dropped; free where
                  O₂ is not in the window, as in O₂'s refits held at 0);
   and the constraints of constraints.md, each by peak ({ all | h2 | o2 | sys: { parameter: … } },
   a peak's own entry before all's, internal units: ls, lr1, lr2 their logs):
     lim          { parameter: [lo, hi] } in place of the shape's limits;
     prior        { parameter: [mean, sd] } in place of the shape's priors;
     start        { parameter: value } in place of the generic start's shape;
     fcSoft       c: a barrier row w·c/fc for each peak's fc (its cost ½(w·c/fc)²);
     esc          { thr, dm, fc, gate, score }: after the least-squares pass, every peak with
                  fc < thr (and, with gate, a height ≥ gate × the noise) given fc (0.15) at dm (by
                  peak, −1.5), one fit more from there, the lower cost kept; with score, only the
                  peaks where the Gauss–Newton step from fc = 0 at dm −1.5 or +1.5 (or each dm of
                  sides; dm held, the rest free) predicts a cost lower by more than score
                  (reviveGains), each revived at its best dm;
     lib          { all | h2 | o2 | sys: [{ parameter: value }] }: the generic start's shape chosen
                  from the data (dataStart): each peak in turn, the others held, from the generic
                  shape and each of its kind's candidates (a value not given: START's), the one of
                  lowest cost kept (an earlier one on a tie), the areas, the step's height and the
                  baseline solved linearly at each and taken into the start;
     model        { all | h2 | o2 | sys: 'mix' | 'bg' | 'tri' }: the peak's shape (shape.md):
                  'mix' the engine's (two equal Gaussians), 'bg' the bi-Gaussian core (bgShape:
                  slot 3 la = ln(σR/σL), its prior 0 ± 0.5 and limits ±2, slot 4 fixed at 0),
                  'tri' three equal Gaussians at μ − d·σ, μ, μ + d·σ (triShape: slots 3, 4 the
                  outer two's weights f1, f2, signed, their prior 0 ± 0.3, limits −0.3 … 0.8;
                  d = fit.x.triD, 1.5), 'plug' the injection plug (plugShape: a rectangle of
                  width T ⊗ a Gaussian ⊗ the two tails; its lengths in seconds: KIND.plug),
                  'plugs' the same with the pulse's top sloped (slot 4 κ, its prior 0 ± 0.5);
     share        { slots: [parameter], gas }: these shape parameters one for all the window's
                  peaks (the gases' only, with gas), their columns tied to the first peak's and
                  the others' prior rows left out;
     fix          { all | h2 | o2 | sys: { parameter: value } }: shape parameters held at a value,
                  their columns and prior rows left out of the problem;
     revive       { thr, dm, fc, gate, score, sides }: the same revival in the robust pass's
                  solution, the score's taken on the least-squares problem, before the
                  least-squares pass starts from it (no fit more).
   A system peak is a peak of the window with no gas (S310). FIT_STATS counts the fitPeaks calls,
   their evaluations and the escapes by caller (the free fit, the noise fits, the refits). */
export const FIT_STATS = { ctx: 'free' };
const statsOf = ctx => (FIT_STATS[ctx] ||= { calls: 0, nfev: 0, esc: 0, escWon: 0, revive: 0, excl: 0 });
// a peak's setting of a by-peak option o (its own entry, else all's), undefined where none; byPeak: of
// a by-peak value (a number for every peak, or { all | h2 | o2 | sys: number }), else d
const pick = (o, pk, c)=> o && ((o[pk.gas || 'sys'] || {})[c] ?? (o.all || {})[c]);
const byPeak = (o, pk, d)=> typeof o === 'number' ? o : o ? o[pk.gas || 'sys'] ?? o.all ?? d : d;
// a peak's row of shape values: base's, with o's (through f) where o sets them
const rowOf = (o, pk, base, f = v => v)=> o ? INT.map((c, i)=>{ const v = pick(o, pk, c); return v === undefined ? base[i] : f(v); }) : base;
/* The bi-Gaussian core (shape.md): two half-Gaussians, σL before μ and σR after it, joined at
   their common apex, with the engine's two exponential tails. Internal vector from o: A, μ, ls,
   la, (slot 4 unused), lr1, lr2, w2, with σ = e^ls, σL = σ·e^(−la/2), σR = σ·e^(la/2), τ1 = σ·e^lr1,
   τ2 = τ1 + σ·e^lr2. With z = t − μ, S = σL + σR, E(t; μ, s, τ) the EMG (emgInto's) and
   X(s) = erfcx(s/(τ√2)), each tail's term is
     z ≤ 0:  B = (2σL/S)·E(t; μ, σL, τ),
     z > 0:  B = (2σR/S)·E(t; μ, σR, τ) + e^(−z/τ)·(σL·X(σL) − σR·X(σR))/(S·τ)
   (the split Gaussian convolved with the exponential, in closed form), F = (1 − w2)·B(τ1) +
   w2·B(τ2), of unit area; at la = 0, the engine's shape with fc = 0. Into F (n points of t), and
   when D is given (8 arrays of n) F's derivatives by the internal vector in peakGrad's layout,
   analytic: the EMG's from peakGrad's identities, ∂F/∂ls = −F + z·∂F/∂μ, D[4] = 0. The EMGs in e
   (termsOf(n): σL τ1, σR τ1, σL τ2, σR τ2), worked out again only when their arguments change. */
export function bgShape(F, D, t, n, p, o, e){
  const mu = p[o + 1], s = Math.exp(p[o + 2]), sL = s*Math.exp(-0.5*p[o + 3]), sR = s*Math.exp(0.5*p[o + 3]);
  const t1 = s*Math.exp(p[o + 5]), t2 = t1 + s*Math.exp(p[o + 6]), w2 = p[o + 7], S = sL + sR, S2 = S*S;
  F.fill(0);
  if (D) for (const d of D) d.fill(0);
  [[t1, 1 - w2], [t2, w2]].forEach(([tau, c], j)=>{
    const EL = term(e[2*j], t, n, mu, sL, tau), ER = term(e[2*j + 1], t, n, mu, sR, tau);
    const aL = sL/(tau*SQ2), aR = sR/(tau*SQ2), XL = erfcx(aL), XR = erfcx(aR), K = (sL*XL - sR*XR)/S;
    const dX = (a, X)=> 2*a*X - 2*SQRPI;                                  // dX/da
    const KsL = (XL + aL*dX(aL, XL) - K)/S, KsR = (-XR - aR*dX(aR, XR) - K)/S;   // ∂K/∂σL, ∂K/∂σR
    const Kt = (-sL*dX(aL, XL)*aL + sR*dX(aR, XR)*aR)/(S*tau);                 // ∂K/∂τ
    for (let i = 0; i < n; i++){
      const z = t[i] - mu, left = z <= 0, sg = left ? sL : sR, E = left ? EL[i] : ER[i], wS = 2*sg/S;
      let B = wS*E;
      if (!left) B += Math.exp(-z/tau)*K/tau;
      F[i] += c*B;
      if (!D) continue;
      const x = z/sg, r = sg/tau, G = Math.exp(-0.5*x*x)/(sg*SQ2PI);
      const Emu = (E - G)/tau, Et = (r*r*(G - E) + E*(r*x - 1))/tau, Es = (-E + z*Emu - tau*Et)/sg;
      let Bmu = wS*Emu, Bt = wS*Et, BsL, BsR;
      if (left){ BsL = 2*sR/S2*E + wS*Es; BsR = -2*sL/S2*E; }
      else {
        const ex = Math.exp(-z/tau)/tau, Q = ex*K;
        Bmu += Q/tau; Bt += Q*(z/(tau*tau) - 1/tau) + ex*Kt;
        BsR = 2*sL/S2*E + wS*Es + ex*KsR; BsL = -2*sR/S2*E + ex*KsL;
      }
      D[1][i] += c*Bmu; D[3][i] += c*0.5*(sR*BsR - sL*BsL); D[5][i] += c*t1*Bt;
      if (j) D[6][i] += c*(t2 - t1)*Bt;
      D[7][i] += j ? B : -B;
    }
  });
  if (D){ D[0].set(F); for (let i = 0; i < n; i++) D[2][i] = -F[i] + (t[i] - mu)*D[1][i]; }
  return F;
}
/* Three equal Gaussians (shape.md): the core at μ and two satellites at μ ∓ d·σ of signed weights
   f1, f2 (slots 3, 4; the core 1 − f1 − f2), each with the engine's two tails. Linear in f1, f2:
   at f1 = f2 = 0 their columns are the satellites less the core, never 0, and no position is
   lost. Into F and (D given) its derivatives in peakGrad's layout, analytic (the EMG's from
   peakGrad's identities; ∂F/∂ls = −F + (t − μ)·∂F/∂μ, every length scaling with σ). e: six EMG
   terms (positions × tails). */
export function triShape(F, D, t, n, p, o, e, d){
  const mu = p[o + 1], s = Math.exp(p[o + 2]), f1 = p[o + 3], f2 = p[o + 4], t1 = s*Math.exp(p[o + 5]), t2 = t1 + s*Math.exp(p[o + 6]), w2 = p[o + 7];
  const pos = [[mu, 1 - f1 - f2], [mu - d*s, f1], [mu + d*s, f2]], kg = 1/(s*SQ2PI);
  F.fill(0);
  if (D) for (const a of D) a.fill(0);
  pos.forEach(([m, c], q)=> [[t1, 1 - w2], [t2, w2]].forEach(([tau, cw], j)=>{
    const E = term(e[2*q + j], t, n, m, s, tau), r = s/tau;
    for (let i = 0; i < n; i++){
      const v = cw*E[i];
      F[i] += c*v;
      if (!D) continue;
      if (q) D[2 + q][i] += v; else { D[3][i] -= v; D[4][i] -= v; }
      D[7][i] += c*(j ? E[i] : -E[i]);
      const x = (t[i] - m)/s, G = kg*Math.exp(-0.5*x*x), Emu = (E[i] - G)/tau, Et = r*r*(G - E[i]) + E[i]*(r*x - 1);   // τ∂E/∂τ
      D[1][i] += c*cw*Emu;
      D[5][i] += c*cw*Et*t1/tau;
      if (j) D[6][i] += c*cw*Et*(t2 - t1)/tau;
    }
  }));
  if (D){ D[0].set(F); for (let i = 0; i < n; i++) D[2][i] = -F[i] + (t[i] - mu)*D[1][i]; }
  return F;
}
const termsTri = n => Array.from({ length: 6 }, ()=> ({ mu: null, s: null, tau: null, v: new Float64Array(n) }));
/* The injection plug (shape.md): a pulse of width T (the sample loop pushed out by the carrier),
   its top sloped by κ (the pulse (1 + 2κs/T)/T for |s| ≤ T/2, κ in −1 … 1; 0 a rectangle) ⊗ a
   Gaussian of σ (the column) ⊗ the two exponential tails (τ1, τ2, weight w2). Internal vector
   from o, its lengths in seconds: A, μ, ls = ln σ, lT = ln T, κ, lr1 = ln τ1, lr2 = ln(τ2 − τ1), w2.
   With z = t − μ, a = z + T/2, b = z − T/2, each tail's term is
     g = (C(a) − C(b))/T + (2κ/T²)·I,  I = z·(C(a) − C(b)) − (H(a) − H(b)),
   C the CDF of the EMG f (emgInto's at μ ∓ T/2), H(u) = ∫u·f = τΦ(u/σ) − σ²G(u) − τ(u + τ)·f(u) (G
   the Gaussian of the same centre), F = (1 − w2)·g(τ1) + w2·g(τ2), of unit area for every κ; T → 0
   gives the EMG, κ = 0 is a regular point (∂F/∂κ = 2I/T², odd about μ). Its derivatives,
   analytic, from ∂C/∂u = f, ∂H/∂u = u·f, σ∂C/∂σ = (σ²/τ)(G − f), τ∂C/∂τ = −(σ²/τ)(G − f) − u·f,
   σ∂H/∂σ = −σ²G + (σ²/τ)(u + τ)(G − f), τ∂H/∂τ = τΦ − (τu + τ² + u²)·f − (u + τ)(σ²/τ)(G − f).
   Φ(a/σ) − Φ(b/σ) from erfc on the side away from 1. e: four EMG terms (μ ∓ T/2 × the tails). */
export function plugShape(F, D, t, n, p, o, e){
  const mu = p[o + 1], s = Math.exp(p[o + 2]), T = Math.exp(p[o + 3]), kap = p[o + 4], t1 = Math.exp(p[o + 5]), t2 = t1 + Math.exp(p[o + 6]), w2 = p[o + 7];
  const kg = 1/(s*SQ2PI), q = 1/(s*SQ2), s2 = s*s, ks = 2*kap/(T*T), ga = new Float64Array(n), gb = new Float64Array(n), dP = new Float64Array(n);
  for (let i = 0; i < n; i++){
    const a = t[i] - mu + 0.5*T, b = t[i] - mu - 0.5*T;
    ga[i] = kg*Math.exp(-0.5*(a/s)**2); gb[i] = kg*Math.exp(-0.5*(b/s)**2);
    dP[i] = t[i] >= mu ? 0.5*(erfc(b*q) - erfc(a*q)) : 0.5*(erfc(-a*q) - erfc(-b*q));
  }
  F.fill(0);
  if (D) for (const d of D) d.fill(0);
  [[t1, 1 - w2], [t2, w2]].forEach(([tau, c], j)=>{
    const fa = term(e[2*j], t, n, mu - 0.5*T, s, tau), fb = term(e[2*j + 1], t, n, mu + 0.5*T, s, tau), k2 = s2/tau;
    for (let i = 0; i < n; i++){
      const z = t[i] - mu, a = z + 0.5*T, b = z - 0.5*T, Fa = fa[i], Fb = fb[i], ua = ga[i] - Fa, ub = gb[i] - Fb;
      const dF = dP[i] - tau*(Fa - Fb), dH = tau*dP[i] - s2*(ga[i] - gb[i]) - tau*((a + tau)*Fa - (b + tau)*Fb), I = z*dF - dH;
      const g = dF/T + ks*I;
      F[i] += c*g;
      if (!D) continue;
      const sFa = k2*ua, sFb = k2*ub, sHa = -s2*ga[i] + k2*(a + tau)*ua, sHb = -s2*gb[i] + k2*(b + tau)*ub;    // σ∂C/∂σ, σ∂H/∂σ
      const tFa = -k2*ua - a*Fa, tFb = -k2*ub - b*Fb;                                                          // τ∂C/∂τ
      const tH = tau*dP[i] - (tau*a + tau*tau + a*a)*Fa + (tau*b + tau*tau + b*b)*Fb - k2*((a + tau)*ua - (b + tau)*ub);   // τ∂(H(a) − H(b))/∂τ
      const tg = (tFa - tFb)/T + ks*(z*(tFa - tFb) - tH);                                                      // τ∂g/∂τ
      D[1][i] += c*((Fb - Fa)/T + ks*(-dF + 0.5*T*(Fa + Fb)));
      D[2][i] += c*((sFa - sFb)/T + ks*(z*(sFa - sFb) - (sHa - sHb)));
      D[3][i] += c*(0.5*(Fa + Fb) - dF/T + ks*(0.25*T*T*(Fb - Fa) - 2*I));
      D[4][i] += c*2*I/(T*T);
      D[5][i] += c*tg*t1/tau;
      if (j) D[6][i] += c*tg*(t2 - t1)/tau;
      D[7][i] += j ? g : -g;
    }
  });
  if (D) D[0].set(F);
  return F;
}
/* The sloped plug, fast (plug.md): plugShape's shape and derivatives, its terms fused in one pass.
   Each edge's Gaussian factor E(u) = exp(−u²/2σ²) serves its Gaussian, Φ and both tails' EMGs:
   erfc(x/√2) = erfcx(x/√2)·E for x ≥ 0 (2 − that for x < 0), and the EMG of z = (r − x)/√2 < 0 is
   c(2X − E·erfcx(−z)), X = exp(σ²/2τ² − u/τ), one exponential a point a tail (the two edges' X are
   e^(T/τ) apart). A Gaussian factor past 10σ is dropped (e^−50 ≈ 2e−22), and the points before
   the left edge's −10σ are 0. The κ-free values (the Gaussians, Φ's difference, the four EMGs) are
   kept in e (plugCache) with their arguments, so the derivatives at the residuals' point take no
   exponential. rel: T, τ1 and τ2 − τ1 relative to σ (lT = ln(T/σ), lr1 = ln(τ1/σ), lr2 =
   ln((τ2 − τ1)/σ), today's convention for the tails), ∂F/∂ls the stretch −F + z·∂F/∂μ; else in
   seconds (plugShape's), ∂F/∂ls the stretch less T∂F/∂T, τ1∂F/∂τ1 and τ2∂F/∂τ2. e.one (w2 held at
   0): the first tail alone; e.flat (κ held at 0): no slope terms. */
export const plugCache = n => ({ key: null, i0: 0, one: false, flat: false, ga: new Float64Array(n), gb: new Float64Array(n), dP: new Float64Array(n),
  fa: [new Float64Array(n), new Float64Array(n)], fb: [new Float64Array(n), new Float64Array(n)] });
const SKIP = 10;
// erfc(x/√2) from E = exp(−x²/2)
const erfcE = (x, E)=> x >= 0 ? (E ? erfcxPos(x/SQ2)*E : 0) : 2 - (E ? erfcxPos(-x/SQ2)*E : 0);
// the EMG of x = u/σ (E its Gaussian factor) for c = 1/(2τ), r = σ/τ, X = exp(r²/2 − x·r)
const emgE = (x, E, c, r, X)=>{ const z = (r - x)/SQ2; return z >= 0 ? (E ? c*E*erfcxPos(z) : 0) : c*(2*X - (E ? E*erfcxPos(-z) : 0)); };
function plugValues(e, t, n, mu, s, T, taus, nt){
  const is = 1/s, kg = is/SQ2PI, hT = 0.5*T, { ga, gb, dP, fa, fb } = e;
  const C = taus.map(tau=> 0.5/tau), R = taus.map(tau=> s/tau), eT = taus.map(tau=> Math.exp(-T/tau));
  let i0 = 0;
  while (i0 < n && (t[i0] - mu + hT)*is < -SKIP) i0++;
  for (let i = i0; i < n; i++){
    const z = t[i] - mu, xa = (z + hT)*is, xb = (z - hT)*is;
    const Ea = xa > SKIP ? 0 : Math.exp(-0.5*xa*xa), Eb = xb > SKIP || xb < -SKIP ? 0 : Math.exp(-0.5*xb*xb);
    ga[i] = kg*Ea; gb[i] = kg*Eb;
    dP[i] = z >= 0 ? 0.5*(erfcE(xb, Eb) - erfcE(xa, Ea)) : 0.5*(erfcE(-xa, Ea) - erfcE(-xb, Eb));
    for (let j = 0; j < nt; j++){
      const r = R[j], rr = 0.5*r*r;
      let Xa = 0, Xb = 0;
      if (xb > r){ Xb = Math.exp(rr - xb*r); Xa = Xb*eT[j]; } else if (xa > r) Xa = Math.exp(rr - xa*r);
      fa[j][i] = emgE(xa, Ea, C[j], r, Xa); fb[j][i] = emgE(xb, Eb, C[j], r, Xb);
    }
  }
  e.i0 = i0; e.key = [mu, s, T, taus[0], taus[1], nt];
}
export function plugFast(F, D, t, n, p, o, e, rel){
  const mu = p[o + 1], s = Math.exp(p[o + 2]), L = rel ? s : 1, T = L*Math.exp(p[o + 3]), kap = e.flat ? 0 : p[o + 4];
  const t1 = L*Math.exp(p[o + 5]), t2 = t1 + L*Math.exp(p[o + 6]), w2 = e.one ? 0 : p[o + 7], nt = e.one ? 1 : 2, taus = [t1, t2], k = e.key;
  if (!k || k[0] !== mu || k[1] !== s || k[2] !== T || k[3] !== t1 || k[4] !== t2 || k[5] !== nt) plugValues(e, t, n, mu, s, T, taus, nt);
  const { i0, ga, gb, dP, fa, fb } = e, hT = 0.5*T, ks = 2*kap/(T*T), s2 = s*s, slope = !e.flat;
  F.fill(0, 0, i0);
  if (D) for (const d of D) d.fill(0, 0, i0);
  for (let i = i0; i < n; i++){
    const z = t[i] - mu, a = z + hT, b = z - hT, Ga = ga[i], Gb = gb[i], P = dP[i];
    let f = 0, d1 = 0, d3 = 0, d4 = 0, d5 = 0, d6 = 0, g0 = 0, g1 = 0;
    for (let j = 0; j < nt; j++){
      const tau = taus[j], cw = j ? w2 : 1 - w2, Fa = fa[j][i], Fb = fb[j][i], dF = P - tau*(Fa - Fb);
      const I = slope ? z*dF - (tau*P - s2*(Ga - Gb) - tau*((a + tau)*Fa - (b + tau)*Fb)) : 0, g = dF/T + ks*I;
      f += cw*g;
      if (j) g1 = g; else g0 = g;
      if (!D) continue;
      const k2 = s2/tau, ua = Ga - Fa, ub = Gb - Fb, tFa = -k2*ua - a*Fa, tFb = -k2*ub - b*Fb;
      let tg = (tFa - tFb)/T;
      if (slope){
        const tH = tau*P - (tau*a + tau*tau + a*a)*Fa + (tau*b + tau*tau + b*b)*Fb - k2*((a + tau)*ua - (b + tau)*ub);
        tg += ks*(z*(tFa - tFb) - tH);
        d4 += cw*2*I/(T*T);
      }
      d1 += cw*((Fb - Fa)/T + ks*(-dF + hT*(Fa + Fb)));
      d3 += cw*(0.5*(Fa + Fb) - dF/T + ks*(0.25*T*T*(Fb - Fa) - 2*I));
      d5 += cw*tg*t1/tau;
      if (j) d6 += cw*tg*(t2 - t1)/tau;
    }
    F[i] = f;
    if (!D) continue;
    D[0][i] = f; D[1][i] = d1; D[2][i] = rel ? -f + z*d1 : -f + z*d1 - d3 - d5 - d6; D[3][i] = d3; D[4][i] = d4; D[5][i] = d5; D[6][i] = d6; D[7][i] = nt > 1 ? g1 - g0 : 0;
  }
  return F;
}
/* The piecewise-linear pulses (pulse.md), each ⊗ the Gaussian (σ) ⊗ the two tails, lengths relative
   to σ: slot 3 lW = ln(W/σ), W the pulse's width; slot 4 its shape. A pulse is a sum of ramps
   c_k·(s − s_k)₊ (its kinks), of unit area:
     'ptri'  the symmetric triangle on [−W/2, W/2] (slot 4 held);
     'psaw'  the triangle rising for ρW and falling for (1 − ρ)W (slot 4 ρ: a ramp up and a ramp
             down; ρ → 0 or 1 a sawtooth);
     'ptrap' the symmetric trapezoid, its flat top φW (slot 4 φ: 0 the triangle, → 1 the rectangle).
   A ramp ⊗ G ⊗ the tail τ is R(u) = σΨ₂(u/σ) − τC(u), Ψ₂(x) = xΦ(x) + φ(x), C(u) = Φ(u/σ) − τf(u) the
   EMG's CDF (f its density): R′ = C, C′ = f, σ∂R/∂σ = σ²f, τ∂R/∂τ = −τC + σ²(G − f) + τuf (G the
   Gaussian). Each kink's Gaussian factor E = exp(−x²/2) serves Φ (erfcx·E), φ and both tails' f
   (emgE). Into F and (D given) the derivatives in peakGrad's layout; ∂F/∂ls the stretch. */
function pwlAtoms(kind, W, p, o){
  const v = p[o + 4], z3 = [0, 0, 0];
  if (kind === 'ptri') return { s: [-0.5*W, 0, 0.5*W], c: [4/(W*W), -8/(W*W), 4/(W*W)], dp: [{ slot: 4, ds: z3, dc: z3 }] };
  if (kind === 'psaw'){
    const q = 1/(W*W);
    return { s: [-0.5*W, (v - 0.5)*W, 0.5*W], c: [2*q/v, -2*q/(v*(1 - v)), 2*q/(1 - v)], dp: [{ slot: 4, ds: [0, W, 0],
      dc: [-2*q/(v*v), 2*q*(1 - 2*v)/(v*(1 - v))**2, 2*q/((1 - v)*(1 - v))] }] };
  }
  if (kind === 'ptrap'){
    const k = 4/((1 - v*v)*W*W), dk = 8*v/((1 - v*v)**2*W*W);
    return { s: [-0.5*W, -0.5*v*W, 0.5*v*W, 0.5*W], c: [k, -k, -k, k], dp: [{ slot: 4, ds: [0, -0.5*W, 0.5*W, 0], dc: [dk, -dk, -dk, dk] }] };
  }
  /* the two-slope pulse (load.md): knots at −W/2, the joint (u − ½)W and W/2, heights q0·H, H, q2·H
     (a jump to q0·H, a line to H, a line to q2·H, a drop to 0), H = 2/(W·Dn) for unit area,
     Dn = u(1 + q0) + (1 − u)(1 + q2); slot 4 u, slots 8, 9 q0, q2 (wide engines) */
  const q0 = p[o + 8], q2 = p[o + 9], Dn = v*(1 + q0) + (1 - v)*(1 + q2), H = 2/(W*Dn), a = v*W, b = (1 - v)*W;
  const k1 = H*(1 - q0)/a, k2 = H*(q2 - 1)/b;
  // ∂H/∂u, ∂H/∂q0, ∂H/∂q2, then each knot's step and ramp coefficients' derivatives
  const Hu = -H*(q0 - q2)/Dn, H0 = -H*v/Dn, H2 = -H*(1 - v)/Dn;
  const k1u = (1 - q0)*(Hu*v - H)/(v*a), k1q0 = (H0*(1 - q0) - H)/a, k1q2 = H2*(1 - q0)/a;
  const k2u = (q2 - 1)*(Hu*(1 - v) + H)/((1 - v)*b), k2q0 = H0*(q2 - 1)/b, k2q2 = (H2*(q2 - 1) + H)/b;
  const ramp = (x1, x2)=> [x1, x2 - x1, -x2];
  return { s: [-0.5*W, (v - 0.5)*W, 0.5*W], c: ramp(k1, k2), d: [q0*H, 0, -q2*H], dp: [
    { slot: 4, ds: [0, W, 0], dc: ramp(k1u, k2u), dd: [q0*Hu, 0, -q2*Hu] },
    { slot: 8, ds: z3, dc: ramp(k1q0, k2q0), dd: [H + q0*H0, 0, -q2*H0] },
    { slot: 9, ds: z3, dc: ramp(k1q2, k2q2), dd: [q0*H2, 0, -H - q2*H2] }] };
}
export function pwlShape(F, D, t, n, p, o, kind){
  const mu = p[o + 1], s = Math.exp(p[o + 2]), W = s*Math.exp(p[o + 3]), t1 = s*Math.exp(p[o + 5]), t2 = t1 + s*Math.exp(p[o + 6]), w2 = p[o + 7];
  const at = pwlAtoms(kind, W, p, o), nk = at.s.length, taus = [t1, t2], s2 = s*s, is = 1/s, dp = at.dp, acc = new Float64Array(dp.length);
  const R0 = taus.map(tau=> s/tau), C0 = taus.map(tau=> 0.5/tau);
  for (let i = 0; i < n; i++){
    const z = t[i] - mu;
    if ((z - at.s[0])*is < -SKIP){ F[i] = 0; if (D) for (const d of D) d[i] = 0; continue; }
    let d1 = 0, d3 = 0, d5 = 0, d6 = 0, g0 = 0, g1 = 0;
    acc.fill(0);
    for (let k = 0; k < nk; k++){
      const u = z - at.s[k], x = u*is, E = x > SKIP || x < -SKIP ? 0 : Math.exp(-0.5*x*x), Ph = 0.5*erfcE(-x, E), G = E*is/SQ2PI, Ps = x*Ph + E/SQ2PI;
      const dk = at.d ? at.d[k] : 0, step = !!at.d;
      for (let j = 0; j < 2; j++){
        const tau = taus[j], r = R0[j], cw = j ? w2 : 1 - w2, X = x > r ? Math.exp(0.5*r*r - x*r) : 0, fe = emgE(x, E, C0[j], r, X);
        const C = Ph - tau*fe, R = s*Ps - tau*C, ck = at.c[k], vR = step ? ck*R + dk*C : ck*R;
        if (j) g1 += vR; else g0 += vR;
        if (!D) continue;
        d1 -= cw*ck*C;
        d3 += cw*(-ck*C*at.s[k] - 2*(ck*R));
        dp.forEach((q, m)=>{ acc[m] += cw*(-ck*C*q.ds[k] + R*q.dc[k]); });
        let tg = ck*(-tau*C + s2*(G - fe) + tau*u*fe);
        if (step){
          d1 -= cw*dk*fe;
          d3 += cw*(-dk*fe*at.s[k] - dk*C);
          dp.forEach((q, m)=>{ acc[m] += cw*(-dk*fe*q.ds[k] + C*q.dd[k]); });
          tg += dk*(-(s2/tau)*(G - fe) - u*fe);
        }
        d5 += cw*tg*t1/tau;
        if (j) d6 += cw*tg*(t2 - t1)/tau;
      }
    }
    const f = (1 - w2)*g0 + w2*g1;
    F[i] = f;
    if (!D) continue;
    D[0][i] = f; D[1][i] = d1; D[2][i] = -f + z*d1; D[3][i] = d3; D[5][i] = d5; D[6][i] = d6; D[7][i] = g1 - g0;
    dp.forEach((q, m)=>{ D[q.slot][i] = acc[m]; });
  }
  return F;
}
/* The double exponential (pulse.md, 'pdexp'): a pulse rising with τr and decaying with the tails, the
   Gaussian ⊗ Exp(τr) ⊗ ((1 − w2)Exp(τ1) + w2·Exp(τ2)), slot 3 ln(τr/σ) (slot 4 held). Each tail's
   term is (τE_τ − τr·E_τr)/(τ − τr), E the EMG density (τr nudged off τ by 1e−4 where they meet); its
   derivatives from τ∂E/∂τ = r²(G − E) + E(r·x − 1) and ∂E/∂μ = (E − G)/τ (peakGrad's). */
export function dexpShape(F, D, t, n, p, o){
  const mu = p[o + 1], s = Math.exp(p[o + 2]), t1 = s*Math.exp(p[o + 5]), t2 = t1 + s*Math.exp(p[o + 6]), w2 = p[o + 7];
  const near = (b, a)=> Math.abs(a - b) < 1e-4*a ? a*(1 - 1e-4) : b, br = s*Math.exp(p[o + 3]), is = 1/s, kg = is/SQ2PI;
  const taus = [t1, t2], bs = taus.map(a=> near(br, a));
  for (let i = 0; i < n; i++){
    const z = t[i] - mu, x = z*is;
    if (x < -SKIP){ F[i] = 0; if (D) for (const d of D) d[i] = 0; continue; }
    const E = x > SKIP ? 0 : Math.exp(-0.5*x*x), G = kg*E;
    // the EMG density, its ∂/∂μ and τ∂/∂τ at τ
    const emg3 = tau =>{ const r = s/tau, X = x > r ? Math.exp(0.5*r*r - x*r) : 0, e = emgE(x, E, 0.5/tau, r, X); return [e, (e - G)/tau, r*r*(G - e) + e*(r*x - 1)]; };
    let g0 = 0, g1 = 0, d1 = 0, d3 = 0, d5 = 0, d6 = 0;
    for (let j = 0; j < 2; j++){
      const a = taus[j], b = bs[j], cw = j ? w2 : 1 - w2, [Ea, Ma, Ta] = emg3(a), [Eb, Mb, Tb] = emg3(b), g = (a*Ea - b*Eb)/(a - b);
      if (j) g1 = g; else g0 = g;
      if (!D) continue;
      const ta = a*(Ea + Ta - g)/(a - b), tb = b*(g - Eb - Tb)/(a - b);   // a∂g/∂a, b∂g/∂b
      d1 += cw*(a*Ma - b*Mb)/(a - b);
      d3 += cw*tb;
      d5 += cw*ta*t1/a;
      if (j) d6 += cw*ta*(t2 - t1)/a;
    }
    const f = (1 - w2)*g0 + w2*g1;
    F[i] = f;
    if (!D) continue;
    D[0][i] = f; D[1][i] = d1; D[2][i] = -f + z*d1; D[3][i] = d3; D[4][i] = 0; D[5][i] = d5; D[6][i] = d6; D[7][i] = g1 - g0;
  }
  return F;
}
/* The truncated exponential pulse (load.md, 'pte'): a jump at μ decaying as e^(−s/τp), cut at W, of
   unit area ⊗ the Gaussian ⊗ the tails; slot 3 ln(τp/σ), slot 4 ln(W/σ). With q = e^(−W/τp) and, for
   a tail τ, HE(z) = (τE_τ − τp·E_τp)/(τ − τp) the Gaussian ⊗ Exp(τp) ⊗ Exp(τ) (dexpShape's term), each
   tail's term is (HE(z) − q·HE(z − W))/(1 − q). The cut belongs to the pulse's exponential alone, so
   τp and τ1 no longer commute. Derivatives from dexpShape's identities; ∂F/∂ls the stretch. */
export function teShape(F, D, t, n, p, o){
  const mu = p[o + 1], s = Math.exp(p[o + 2]), bp = s*Math.exp(p[o + 3]), W = s*Math.exp(p[o + 4]), t1 = s*Math.exp(p[o + 5]), t2 = t1 + s*Math.exp(p[o + 6]), w2 = p[o + 7];
  const near = (b, a)=> Math.abs(a - b) < 1e-4*a ? a*(1 - 1e-4) : b, is = 1/s, kg = is/SQ2PI, taus = [t1, t2], bs = taus.map(a=> near(bp, a));
  const q = Math.exp(-W/bp), c = 1/(1 - q), dqW = -q/bp, dqb = q*W/(bp*bp);
  // at z = t − μ (a point's offset), the tail a's HE, its ∂/∂μ, a∂/∂a and b∂/∂b (b the pulse's τ)
  const he = (z, a, b)=>{
    const x = z*is;
    if (x < -SKIP) return [0, 0, 0, 0];
    const E = x > SKIP ? 0 : Math.exp(-0.5*x*x), G = kg*E;
    const emg3 = tau =>{ const r = s/tau, X = x > r ? Math.exp(0.5*r*r - x*r) : 0, v = emgE(x, E, 0.5/tau, r, X); return [v, (v - G)/tau, r*r*(G - v) + v*(r*x - 1)]; };
    const [Ea, Ma, Ta] = emg3(a), [Eb, Mb, Tb] = emg3(b), g = (a*Ea - b*Eb)/(a - b);
    return [g, (a*Ma - b*Mb)/(a - b), a*(Ea + Ta - g)/(a - b), b*(g - Eb - Tb)/(a - b)];
  };
  for (let i = 0; i < n; i++){
    const z = t[i] - mu;
    if (z*is < -SKIP){ F[i] = 0; if (D) for (const d of D) d[i] = 0; continue; }
    let g0 = 0, g1 = 0, d1 = 0, d3 = 0, d4 = 0, d5 = 0, d6 = 0;
    for (let j = 0; j < 2; j++){
      const a = taus[j], b = bs[j], cw = j ? w2 : 1 - w2, [H, Hm, Ha, Hb] = he(z, a, b), [K, Km, Ka, Kb] = he(z - W, a, b), Hd = H - q*K, g = c*Hd;
      if (j) g1 = g; else g0 = g;
      if (!D) continue;
      d1 += cw*c*(Hm - q*Km);
      d3 += cw*(bp*c*c*dqb*Hd + c*(Hb - bp*dqb*K - q*Kb));
      d4 += cw*W*(c*c*dqW*Hd + c*(-dqW*K - q*Km));
      const ta = c*(Ha - q*Ka);
      d5 += cw*ta*t1/a;
      if (j) d6 += cw*ta*(t2 - t1)/a;
    }
    const f = (1 - w2)*g0 + w2*g1;
    F[i] = f;
    if (!D) continue;
    D[0][i] = f; D[1][i] = d1; D[2][i] = -f + z*d1; D[3][i] = d3; D[4][i] = d4; D[5][i] = d5; D[6][i] = d6; D[7][i] = g1 - g0;
  }
  return F;
}
/* Each kind's shape slots (internal order ls, slot 3, slot 4, lr1, lr2, w2): its start, limits and
   prior, and the slots held (fixed at their start). 'mix' the engine's. */
const L_ = Math.log, KIND = {
  mix: { start: START, lo: LIM_LO, hi: LIM_HI, pm: PRIOR_MEAN, ps: PRIOR_SD, held: [] },
  bg: { start: [START[0], 0, 0, START[3], START[4], START[5]], lo: [LIM_LO[0], -2, -1, LIM_LO[3], LIM_LO[4], LIM_LO[5]], hi: [LIM_HI[0], 2, 1, LIM_HI[3], LIM_HI[4], LIM_HI[5]],
    pm: [PRIOR_MEAN[0], 0, 0, PRIOR_MEAN[3], PRIOR_MEAN[4], PRIOR_MEAN[5]], ps: [PRIOR_SD[0], 0.5, 1, PRIOR_SD[3], PRIOR_SD[4], PRIOR_SD[5]], held: [2] },
  tri: { start: [START[0], 0, 0, START[3], START[4], START[5]], lo: [LIM_LO[0], -0.3, -0.3, LIM_LO[3], LIM_LO[4], LIM_LO[5]], hi: [LIM_HI[0], 0.8, 0.8, LIM_HI[3], LIM_HI[4], LIM_HI[5]],
    pm: [PRIOR_MEAN[0], 0, 0, PRIOR_MEAN[3], PRIOR_MEAN[4], PRIOR_MEAN[5]], ps: [PRIOR_SD[0], 0.3, 0.3, PRIOR_SD[3], PRIOR_SD[4], PRIOR_SD[5]], held: [] },
  plug: { start: [L_(0.4), L_(0.5), 0, L_(0.4), L_(1.7), 0.15], lo: [L_(0.05), L_(0.01), -1, L_(0.01), L_(0.05), 0], hi: [L_(1.5), L_(10), 1, L_(10), L_(30), 0.5],
    pm: [L_(0.4), L_(0.5), 0, L_(0.4), L_(1.7), 0.07], ps: [1, 2, 0.5, 1.5, 1.5, 0.03], held: [2] },
};
KIND.plugs = { ...KIND.plug, held: [] };       // the plug with its top's slope κ free
KIND.plugsf = KIND.plugs;                      // the same, plugFast's terms
/* the sloped plug with its lengths relative to σ (plugFast rel): today's priors for σ, τ1/σ,
   (τ2 − τ1)/σ and w2, and two of its own, T/σ 2 (×e^±1) and κ 0 ± 0.5 (plug.md) */
KIND.plugr = { start: [L_(0.4), L_(2), 0, 0, L_(4), 0.15], lo: [L_(0.05), L_(0.05), -1, L_(0.02), L_(0.1), 0], hi: [L_(1.5), L_(20), 1, L_(20), L_(60), 0.5],
  pm: [PRIOR_MEAN[0], L_(2), 0, PRIOR_MEAN[3], PRIOR_MEAN[4], PRIOR_MEAN[5]], ps: [PRIOR_SD[0], 1, 0.5, PRIOR_SD[3], PRIOR_SD[4], PRIOR_SD[5]], held: [], rel: true };
/* the pulses of pulse.md, one prior and one set of limits for every peak: σ, the tails and w2 today's;
   W/σ ln 3 ± 1 (0.05–8), ρ 0.5 ± 0.3 (0.02–0.98), φ 0.5 ± 0.3 (0–0.95), τr/σ ln 0.5 ± 1 (0.02–5) */
const TAILS = { start: [START[3], START[4], START[5]], lo: [LIM_LO[3], LIM_LO[4], LIM_LO[5]], hi: [LIM_HI[3], LIM_HI[4], LIM_HI[5]], pm: [PRIOR_MEAN[3], PRIOR_MEAN[4], PRIOR_MEAN[5]], ps: [PRIOR_SD[3], PRIOR_SD[4], PRIOR_SD[5]] };
const pulseKind = (w, v, held)=> ({ start: [L_(0.4), w[0], v[0], ...TAILS.start], lo: [L_(0.05), w[1], v[1], ...TAILS.lo], hi: [LIM_HI[0], w[2], v[2], ...TAILS.hi],
  pm: [PRIOR_MEAN[0], w[0], v[0], ...TAILS.pm], ps: [PRIOR_SD[0], w[3], v[3], ...TAILS.ps], held, rel: true });
KIND.ptri = pulseKind([L_(3), L_(0.05), L_(8), 1], [0, -1, 1, 1], [2]);
KIND.psaw = pulseKind([L_(3), L_(0.05), L_(8), 1], [0.5, 0.02, 0.98, 0.3], []);
KIND.ptrap = pulseKind([L_(3), L_(0.05), L_(8), 1], [0.5, 0, 0.95, 0.3], []);
KIND.pdexp = pulseKind([L_(0.5), L_(0.02), L_(5), 1], [0, -1, 1, 1], [2]);
/* the two-slope pulses (load.md; wide engines, 10 slots a peak: slots 8, 9 the heights q0, q2 over the
   joint's, each 0.5 ± 5, 0–100: wide): 'p2a' rising from 0 (q0 held at 0), 'p2b' a ramp and a plateau (q0 at 0,
   q2 at 1), 'p2c' all three heights, 'p2d' a jump and two slopes down to 0 (q2 held at 0) */
const P2 = pulseKind([L_(3), L_(0.05), L_(8), 1], [0.5, 0.02, 0.98, 0.3], []);
const p2Kind = (q0, q2, held)=> ({ start: [...P2.start, q0, q2], lo: [...P2.lo, 0, 0], hi: [...P2.hi, 100, 100], pm: [...P2.pm, 0.5, 0.5], ps: [...P2.ps, 5, 5], held, rel: true });
KIND.p2a = p2Kind(0, 0.5, [6]);
KIND.p2b = p2Kind(0, 1, [6, 7]);
KIND.p2c = p2Kind(0.5, 0.5, []);
KIND.p2d = p2Kind(0.5, 0, [7]);
// the truncated exponential pulse: τp/σ ln 1 ± 1 (0.02–20), W/σ ln 4 ± 1 (0.05–30)
KIND.pte = pulseKind([0, L_(0.02), L_(20), 1], [L_(4), L_(0.05), L_(30), 1], []);
const SHAPES = { bg: bgShape, tri: triShape, plug: plugShape, plugs: plugShape, plugsf: (F, D, t, n, p, o, e)=> plugFast(F, D, t, n, p, o, e, false),
  plugr: (F, D, t, n, p, o, e)=> plugFast(F, D, t, n, p, o, e, true), pdexp: dexpShape, pte: teShape,
  ...Object.fromEntries(['ptri', 'psaw', 'ptrap', 'p2a', 'p2b', 'p2c', 'p2d'].map(kd=> [kd, (F, D, t, n, p, o)=> pwlShape(F, D, t, n, p, o, kd)])) };
// each kind's cache of terms (termsOf(n): the engine's four EMGs)
const TERMS = { tri: termsTri, plugsf: plugCache, plugr: plugCache };
// each peak's shape kind (fit.x.model): 'mix' the engine's, 'bg' the bi-Gaussian core, 'tri' three Gaussians
export const kindsOf = (peaks, X)=> peaks.map(pk=> byPeak(X.model, pk, 'mix'));
/* windowModel with each peak of its kind (kinds; all 'mix': windowModel's doubles): the baseline
   and steps windowModel's, the peaks summed in its order, any other kind by its SHAPES function
   (a 'tri' peak's satellites at ∓triD·σ). */
export function windowModelK(p, tw, tc, npk, ng, nb, comp, termsIn, kinds, triD = 1.5){
  if (kinds.every(kd=> kd === 'mix')) return windowModel(p, tw, tc, npk, ng, nb, comp, termsIn);
  const terms = termsIn || kinds.map(kd=> (TERMS[kd] || termsOf)(tw.length));
  const N = tw.length, { base } = windowModel(p.slice(NP*npk), tw, tc, 0, ng, nb, false), cs = [], sum = new Float64Array(N);
  for (let k = 0; k < npk; k++){
    const c = new Float64Array(N);
    if (kinds[k] !== 'mix'){ SHAPES[kinds[k]](c, null, tw, N, p, NP*k, terms[k], triD); for (let i = 0; i < N; i++) c[i] = p[NP*k]*c[i]; }
    else { const q = physical(p, NP*k); peakInto(c, tw, N, q.A, q, terms[k]); }
    if (k === 0) sum.set(c); else for (let i = 0; i < N; i++) sum[i] = sum[i] + c[i];
    if (comp) cs.push(c);
  }
  const total = new Float64Array(N);
  for (let i = 0; i < N; i++) total[i] = base[i] + sum[i];
  return { total, base, comp: cs };
}
// A ← its Cholesky factor L (n×n row-major, the lower triangle; L Lᵀ = A), in place
function cholesky(A, n){
  for (let u = 0; u < n; u++) for (let v = 0; v <= u; v++){
    let s = A[u*n + v];
    for (let w = 0; w < v; w++) s -= A[u*n + w]*A[v*n + w];
    A[u*n + v] = u === v ? Math.sqrt(Math.max(s, 1e-300)) : s/A[v*n + v];
  }
  return A;
}
// L⁻¹ b (forward), and A⁻¹ b from A's factor L (forward, then back)
function forward(L, n, b){ const z = Float64Array.from(b); for (let u = 0; u < n; u++){ for (let w = 0; w < u; w++) z[u] -= L[u*n + w]*z[w]; z[u] /= L[u*n + u]; } return z; }
function cholSolve(L, n, b){ const z = forward(L, n, b); for (let u = n - 1; u >= 0; u--){ for (let w = u + 1; w < n; w++) z[u] -= L[w*n + u]*z[w]; z[u] /= L[u*n + u]; } return z; }
/* The start from the data (fit.x.lib): p0 the generic start, the window's points (tw, yw, tc,
   noise), its peaks, steps and nb baseline coefficients, PM, PS its shape priors by peak, kinds their
   kinds (a peak's shape from its kind's function, plug.md; lib { all: [] }: the linear parameters
   alone, for the generic shapes). Each
   peak's shape in turn, the others held: the generic shape and then each candidate of its kind,
   the cost of each with the areas, the steps' heights and the baseline solved linearly (the steps'
   priors counted, their positions and widths the generic start's), the lowest kept (a later one
   only when lower by more than 1e-7 of the cost). → the start with the shapes kept and the linear
   parameters solved for them. */
function dataStart(p0, tw, yw, tc, noise, peaks, stepsC, nb, w, X, PM, PS, kinds, triD){
  const N = tw.length, npk = peaks.length, ng = stepsC.length, nc = npk + ng + nb, iG = NP*npk, p = Array.from(p0);
  const C = Array.from({ length: nc }, ()=> new Float64Array(N)), terms = kinds.map(kd=> (TERMS[kd] || termsOf)(N));
  stepsC.forEach((sg, j)=>{ const t0 = p0[iG + 3*j + 1], wd = Math.exp(p0[iG + 3*j + 2]); for (let i = 0; i < N; i++) C[npk + j][i] = 1/(1 + Math.exp(-(tw[i] - t0)/wd)); });
  for (let k = 0; k < nb; k++) for (let i = 0; i < N; i++) C[npk + ng + k][i] = k ? Math.pow(tw[i] - tc, k) : 1;
  const shapeCol = k => kinds[k] === 'mix' ? peakInto(C[k], tw, N, 1, physical(p, NP*k), terms[k]) : SHAPES[kinds[k]](C[k], null, tw, N, p, NP*k, terms[k], triD);
  // the linear parameters for the columns as they are, and the cost there: [β, cost]
  const solve = ()=>{
    const A = new Float64Array(nc*nc), b = new Float64Array(nc);
    for (let u = 0; u < nc; u++){ for (let i = 0; i < N; i++) b[u] += C[u][i]*yw[i]; for (let v = 0; v <= u; v++){ let s = 0; for (let i = 0; i < N; i++) s += C[u][i]*C[v][i]; A[u*nc + v] = s; } }
    for (let u = 0; u < nc; u++) for (let v = 0; v < u; v++) A[v*nc + u] = A[u*nc + v];
    stepsC.forEach((sg, j)=>{ if (!sg.prior) return; const c = npk + j, q = (w*noise/sg.prior.hSd)**2; A[c*nc + c] += q; b[c] += q*sg.prior.h; });
    let mx = 0;
    for (let u = 0; u < nc; u++) mx = Math.max(mx, A[u*nc + u]);
    for (let u = 0; u < nc; u++) A[u*nc + u] += 1e-12*mx;
    const beta = cholSolve(cholesky(A, nc), nc, b);
    let cost = 0;
    for (let i = 0; i < N; i++){ let m = 0; for (let u = 0; u < nc; u++) m += beta[u]*C[u][i]; cost += ((yw[i] - m)/noise)**2; }
    stepsC.forEach((sg, j)=>{ if (sg.prior) cost += (w*(beta[npk + j] - sg.prior.h)/sg.prior.hSd)**2; });
    for (let k = 0; k < npk; k++) for (let i = 0; i < NPR; i++) cost += (w*(p[NP*k + 2 + i] - PM[k][i])/PS[k][i])**2;
    return [beta, 0.5*cost];
  };
  for (let k = 0; k < npk; k++) shapeCol(k);
  let [beta, best] = solve();
  peaks.forEach((pk, k)=>{
    const keep = p.slice(NP*k + 2, NP*k + NP);
    let won = keep;
    for (const c of X.lib[pk.gas || 'sys'] || X.lib.all || []){
      const q = INT.map((n, i)=> n in c ? c[n] : START[i]);
      for (let i = 0; i < NPR; i++) p[NP*k + 2 + i] = q[i];
      shapeCol(k);
      const [bt, cost] = solve();
      if (cost < best - 1e-7*Math.abs(best)){ best = cost; beta = bt; won = q; }
    }
    for (let i = 0; i < NPR; i++) p[NP*k + 2 + i] = won[i];
    shapeCol(k);
  });
  for (let k = 0; k < npk; k++) p[NP*k] = beta[k];
  for (let j = 0; j < ng; j++) p[iG + 3*j] = beta[npk + j];
  for (let k = 0; k < nb; k++) p[iG + 3*ng + k] = beta[npk + ng + k];
  return p;
}

/* The starts from the peaks' raw shapes (fit.x.astart, pulse.md). A peak's raw descriptors: its
   apex (the start's search), a local baseline (the median of the points 4–6 σ̂ before the apex, σ̂ the
   left half-width at half height over 1.177), its height H, and the distances from the apex to the
   crossings of 50 % and 10 % of H on each side (L50, R50, L10, R10). The kind's unit shape (σ = 1, the
   pulse's shape slot and the second tail at their priors' means, today's mixture's dm and fc at their
   start, a slot held at its value) is tabled once on a grid of its
   width slot (slot 3: ±2 prior sd, a pulse kind's only) and of lr1 (its limits), with the same
   descriptors. The node nearest in asymmetry ln(R10/L10) and flatness (L50 + R50)/(L10 + R10) gives
   slot 3 and lr1; σ = the measured L50 + R50 over the node's; μ = the apex less σ × the node's apex
   offset; A = H·σ over the node's height. A peak below fit.apexSnr × the noise (a noise fit's absent
   gas, a gas not there) or whose crossings are not found keeps the generic start: one rule for every
   fit. */
const UNIT = new Map();
// a curve's apex and its half-widths at fractions 0.5 and 0.1 of the apex over a baseline b: { ia, H, L50, R50, L10, R10 } (null: not found)
function crossings(t, y, ia, b){
  const H = y[ia] - b, at = (q, dir)=>{
    for (let i = ia; i + dir >= 0 && i + dir < t.length; i += dir){
      const lv = b + q*H;
      if (y[i + dir] < lv) return Math.abs(t[i] + (t[i + dir] - t[i])*(y[i] - lv)/(y[i] - y[i + dir]) - t[ia]);
    }
    return null;
  };
  const d = { ia, H, L50: at(0.5, -1), R50: at(0.5, 1), L10: at(0.1, -1), R10: at(0.1, 1) };
  return d.L50 && d.R50 && d.L10 && d.R10 ? d : null;
}
function unitTable(kind, K, base){
  const key = kind + JSON.stringify([K.pm, base]);
  if (UNIT.has(key)) return UNIT.get(key);
  const n = 8401, tg = Float64Array.from({ length: n }, (_, i)=> -12 + 0.005*i), F = new Float64Array(n), pulse = kind !== 'mix';
  const w = base[1] === undefined ? Array.from({ length: 9 }, (_, i)=> Math.min(Math.max(K.pm[1] + (i - 4)*K.ps[1]/2, K.lo[1]), K.hi[1])) : [base[1]];
  const lrs = base[3] === undefined ? Array.from({ length: 9 }, (_, i)=> K.lo[3] + (K.hi[3] - K.lo[3])*i/8) : [base[3]], rows = [];
  for (const s3 of w) for (const lr1 of lrs){
    const q = [1, 0, 0, s3, base[2], lr1, base[4], base[5]];
    if (pulse) SHAPES[kind](F, null, tg, n, q, 0, (TERMS[kind] || termsOf)(n)); else peakInto(F, tg, n, 1, physical(q), termsOf(n));
    let ia = 0;
    for (let j = 1; j < n; j++) if (F[j] > F[ia]) ia = j;
    const d = crossings(tg, F, ia, 0);
    if (d) rows.push({ s3, lr1, ...d, apex: tg[ia], a: Math.log(d.R10/d.L10), fl: (d.L50 + d.R50)/(d.L10 + d.R10) });
  }
  UNIT.set(key, rows);
  return rows;
}
function rawStart(p0, tw, yw, noise, peaks, kinds, K, fit, fixed){
  const p = Array.from(p0);
  peaks.forEach((pk, k)=>{
    if (kinds[k] !== 'mix' && !K[k].rel) return;
    let ia = -1;
    for (let i = 0; i < tw.length; i++) if (Math.abs(tw[i] - pk.t) < fit.apexSearch && (ia < 0 || yw[i] > yw[ia])) ia = i;
    if (ia < 0) return;
    let d = crossings(tw, yw, ia, median(yw.subarray(0, 10)));
    if (!d) return;
    const sl = d.L50/1.177, near = [];
    for (let i = 0; i < ia; i++) if (tw[ia] - tw[i] >= 4*sl && tw[ia] - tw[i] <= 6*sl) near.push(yw[i]);
    if (near.length >= 3) d = crossings(tw, yw, ia, median(Float64Array.from(near)));
    if (!d || !(d.H > fit.apexSnr*noise)) return;
    const a = Math.log(d.R10/d.L10), fl = (d.L50 + d.R50)/(d.L10 + d.R10);
    // the unit shape's slots: a held one's value; slot 3 (a pulse's width) and lr1 tabled; today's dm and fc their start; the others their priors' means
    const pulse = kinds[k] !== 'mix', base = INT.map((_, i)=> fixed[k][i] !== undefined ? fixed[k][i] : i === 3 || (i === 1 && pulse) ? undefined : i <= 2 && !pulse ? K[k].start[i] : K[k].pm[i]);
    let best = null, bc = Infinity;
    for (const r of unitTable(kinds[k], K[k], base)){ const c = (r.a - a)**2 + ((r.fl - fl)/0.1)**2; if (c < bc){ bc = c; best = r; } }
    if (!best) return;
    const sig = (d.L50 + d.R50)/(best.L50 + best.R50), o = NP*k;
    p[o] = d.H*sig/best.H; p[o + 1] = tw[ia] - sig*best.apex; p[o + 2] = Math.log(sig);
    p[o + 3] = best.s3; p[o + 4] = base[2]; p[o + 5] = best.lr1; p[o + 6] = base[4]; p[o + 7] = base[5];
  });
  return p;
}

/* _fit's least-squares problem: t, y the chromatogram (finite points), win a window of the
   method, fit its settings (fitDefaults'), excluded [[a, b]] zones left out, pStart a start vector
   (null: the generic one). Returns the points fitted (tw, yw: the window's, its spikes and the
   zones left out; tc their mean time, noise their noise, spikeT the spikes' times), the parameter
   vector's layout (npk peaks, ng steps, nb baseline coefficients: nPar; m residuals), its start
   x0 within [lo, hi], its scale sc, and the residuals and their Jacobian as functions of it,
   which share each peak's EMG terms (the Jacobian taken where the residuals were last worked
   out). */
export function windowProblem(t, y, win, fit, excluded = [], pStart = null){
  const X = fit.x || {}, LO = X.dmPos ? LIM_LO.map((v, i)=> INT[i] === 'dm' ? 0 : v) : LIM_LO;
  const PSD = X.priorSd ? INT.map((c, i)=> X.priorSd[c] || PRIOR_SD[i]) : PRIOR_SD;
  const idx = [];
  for (let i = 0; i < t.length; i++) if (t[i] >= win.from && t[i] <= win.to && Number.isFinite(y[i])) idx.push(i);
  const tAll = Float64Array.from(idx, i=> t[i]), yAll = Float64Array.from(idx, i=> y[i]);
  let noise = diffNoise(yAll);
  const sp = findSpikes(yAll, noise, { threshold: fit.spikes.threshold, fraction: fit.spikes.fraction, rounds: fit.spikes.roundsFit });
  const spikeT = [];
  for (let i = 0; i < sp.length; i++) if (sp[i]) spikeT.push(tAll[i]);
  const drop = Uint8Array.from(sp);
  for (const [a, b] of excluded) for (let i = 0; i < tAll.length; i++) if (tAll[i] >= a && tAll[i] <= b) drop[i] = 1;
  const keep = [];
  for (let i = 0; i < tAll.length; i++) if (!drop[i]) keep.push(i);
  const tw = Float64Array.from(keep, i=> tAll[i]), yw = Float64Array.from(keep, i=> yAll[i]);
  const tc = npMean(tw);
  noise = Math.max(Number(noise), 1e-6);
  const peaks = win.peaks, stepsC = win.steps || [], npk = peaks.length, ng = stepsC.length, nb = (win.baseDegree == null ? 1 : win.baseDegree) + 1;
  const N = tw.length;
  const base0 = median(yw.subarray(0, 10));
  // each peak's kind, and its shape's bases (a 'bg' peak's slot 3 la, slot 4 unused), held values
  const kinds = kindsOf(peaks, X), K = kinds.map(kd=> KIND[kd]), triD = X.triD || 1.5;
  const fixed = peaks.map((pk, k)=> INT.map((c, i)=> K[k].held.includes(i) ? K[k].start[i] : pick(X.fix, pk, c)));
  let p0 = [], lo = [], hi = [];
  for (const [k, pk] of peaks.entries()){
    const ta = pk.t;
    let any = false, ymax = -Infinity, tmax = ta;
    for (let i = 0; i < N; i++) if (Math.abs(tw[i] - ta) < fit.apexSearch){ if (!any || yw[i] > ymax){ ymax = yw[i]; tmax = tw[i]; } any = true; }
    const h = any ? ymax - base0 : 0.0;
    if (!(any && h > fit.apexSnr*noise)) tmax = ta;
    p0.push(Math.max(h, noise)*2.0, tmax - 0.3, ...rowOf(X.start, pk, K[k].start));
    lo.push(X.s310Sign === 'bound' && !pk.gas ? 0 : -Infinity, tmax - fit.shiftAllowance, ...rowOf(X.lim, pk, kinds[k] === 'mix' ? LO : K[k].lo, v=> v[0]));
    hi.push(Infinity, tmax + fit.shiftAllowance, ...rowOf(X.lim, pk, K[k].hi, v=> v[1]));
  }
  const PM = peaks.map((pk, k)=> rowOf(X.prior, pk, K[k].pm, v=> v[0])), PS = peaks.map((pk, k)=> rowOf(X.prior, pk, kinds[k] === 'mix' ? PSD : K[k].ps, v=> v[1]));
  if (X.priorScale) PS.forEach((r, k)=>{ if (kinds[k] !== 'mix') PS[k] = r.map((v, i)=> v*(typeof X.priorScale === 'number' ? X.priorScale : X.priorScale[INT[i]] ?? 1)); });
  for (const sg of stepsC){
    p0.push(0.0, 0.5*(sg.from + sg.to), Math.log(fit.step.width));
    lo.push(-Infinity, sg.from, Math.log(fit.step.widthMin)); hi.push(Infinity, sg.to, Math.log(fit.step.widthMax));
  }
  p0.push(base0); for (let k = 1; k < nb; k++) p0.push(0.0);
  for (let k = 0; k < nb; k++){ lo.push(-Infinity); hi.push(Infinity); }
  if (pStart){ const g = p0; p0 = Array.from(pStart); for (const k of pStart.fresh || []) for (let i = 0; i < NP; i++) p0[NP*k + i] = g[NP*k + i]; }
  else {
    if (X.lib) p0 = dataStart(p0, tw, yw, tc, noise, peaks, stepsC, nb, fit.priorWeight, X, PM, PS, kinds, triD);
    if (X.astart) p0 = rawStart(p0, tw, yw, noise, peaks, kinds, K, fit, fixed);
    if (X.nudge) p0 = p0.map(v=> v*(1 + X.nudge));
  }
  const nPar = p0.length;
  lo = Float64Array.from(lo); hi = Float64Array.from(hi);
  const x0 = new Float64Array(nPar);
  for (let i = 0; i < nPar; i++) x0[i] = Math.min(Math.max(p0[i], lo[i] + 1e-9), hi[i] - 1e-9);
  fixed.forEach((f, k)=> f.forEach((v, i)=>{ if (v !== undefined) x0[NP*k + 2 + i] = v; }));
  const iG = NP*npk, iB = iG + 3*ng, w = fit.priorWeight;
  const stepPriors = stepsC.map((sg, k)=> sg.prior ? { k, ...sg.prior } : null).filter(Boolean);
  // the soft coupling (fit.x.couple): a row w·(L_a − L_b)/sd for each pair of coupled peaks and slot, L the slot's length in seconds (a log; + ls where the kind's lengths are relative to σ) or its value
  const CP = X.couple, cpk = CP ? peaks.map((_, k)=> k).filter(k=> !CP.gas || peaks[k].gas) : [], LEN = [3, 5, 6], pairs = [];
  for (const [u, a] of cpk.entries()) for (const b of cpk.slice(u + 1)) for (const c of CP.slots){
    const j = 2 + INT.indexOf(c);
    if (fixed[a][j - 2] === undefined && fixed[b][j - 2] === undefined) pairs.push({ a, b, j, rel: LEN.includes(j) && K[a].rel, w: fit.priorWeight/(typeof CP.sd === 'number' ? CP.sd : CP.sd[c]) });
  }
  /* a length held in seconds inside each peak (fit.x.absLen { slot, mean, sd }: a row w·(ls + slot − mean)/sd a peak, the slot's
     length in seconds; pulse.md §4); or, for the gases only, at the injection's time scale from the GC method (fit.x.vf: gc-final:
     the loop's volume V over the flow F that sweeps it, F the column's flow × (1 + the split ratio) or the column's alone,
     × a factor, by gas or for all; vf.gas: one gas only) */
  const VF = X.vf && { slot: 'lr1', loop: 0.25, column: 14, split: 1, flow: 'total', factor: 1, sd: 1e-4, ...X.vf };
  const vfMean = pk => Math.log(60*VF.loop*byPeak(VF.factor, pk, 1)/(VF.flow === 'total' ? VF.column*(1 + VF.split) : VF.column));
  const AL = VF ? { slot: VF.slot, sd: VF.sd, gas: VF.gas || true } : X.absLen;
  const anchors = AL ? peaks.map((pk, k)=> ({ k, j: 2 + INT.indexOf(AL.slot), w: fit.priorWeight/AL.sd, gas: pk.gas, mean: VF ? vfMean(pk) : AL.mean }))
    .filter(c=> !AL.gas || (AL.gas === true ? c.gas : c.gas === AL.gas)) : [];
  // a time scale held from the method starts where it is held (the start's own length would fight the stiff row)
  if (VF) for (const c of anchors){ const i = NP*c.k + c.j; x0[i] = Math.min(Math.max(c.mean - x0[NP*c.k + 2], lo[i] + 1e-9), hi[i] - 1e-9); }
  const nSoft = X.fcSoft ? npk : 0, nPrior = npk*NPR + 3*stepPriors.length, m = N + nPrior + nSoft + pairs.length + anchors.length;
  const lenOf = (p, k, c)=> p[NP*k + c.j] + (c.rel ? p[NP*k + 2] : 0);
  const logW0 = Math.log(fit.step.width), wSd = fit.step.widthLogSd;

  // each peak's EMG terms where the residuals were last worked out, for the Jacobian there, and its derivatives' arrays (peakJacobian)
  const terms = kinds.map(kd=> (TERMS[kd] || termsOf)(N)), grad = Array.from({ length: NP }, ()=> new Float64Array(N));
  terms.forEach((e, k)=>{ if ('one' in e){ e.one = fixed[k][5] === 0; e.flat = fixed[k][2] === 0; } });
  const residuals = p =>{
    const { total } = windowModelK(p, tw, tc, npk, ng, nb, false, terms, kinds, triD);
    const r = new Float64Array(m);
    for (let i = 0; i < N; i++) r[i] = (yw[i] - total[i])/noise;
    let o = N;
    for (let k = 0; k < npk; k++) for (let i = 0; i < NPR; i++) r[o++] = w*((p[NP*k + 2 + i] - PM[k][i])/PS[k][i]);
    for (const sp of stepPriors){
      const h = p[iG + 3*sp.k], t0 = p[iG + 3*sp.k + 1], ll = p[iG + 3*sp.k + 2];
      r[o++] = w*((h - sp.h)/sp.hSd); r[o++] = w*((t0 - sp.t0)/sp.t0Sd); r[o++] = w*((ll - logW0)/wSd);
    }
    for (let k = 0; k < nSoft; k++) r[o++] = w*X.fcSoft/p[NP*k + 4];
    for (const c of pairs) r[o++] = c.w*(lenOf(p, c.a, c) - lenOf(p, c.b, c));
    for (const c of anchors) r[o++] = c.w*(p[NP*c.k + 2] + p[NP*c.k + c.j] - c.mean);
    return r;
  };
  const jacobian = p =>{
    const J = new Float64Array(m*nPar);
    for (let k = 0; k < npk; k++){
      if (kinds[k] !== 'mix'){ SHAPES[kinds[k]](grad[0], grad, tw, N, p, NP*k, terms[k], triD); for (let j = 0; j < NP; j++){ const d = grad[j], a = j ? -p[NP*k] : -1; for (let r = 0; r < N; r++) J[r*nPar + NP*k + j] = a*d[r]/noise; } }
      else peakJacobian(J, nPar, p, NP*k, noise, tw, N, terms[k], grad);
      for (let i = 0; i < NPR; i++) J[(N + k*NPR + i)*nPar + NP*k + 2 + i] = w/PS[k][i];
    }
    for (let k = 0; k < ng; k++){
      const h = p[iG + 3*k], t0 = p[iG + 3*k + 1], wd = Math.exp(p[iG + 3*k + 2]), c = iG + 3*k;
      for (let i = 0; i < N; i++){
        const e = 1.0/(1.0 + Math.exp(-(tw[i] - t0)/wd)), de = e*(1 - e);
        J[i*nPar + c] = -e/noise;
        J[i*nPar + c + 1] = h*de/wd/noise;
        J[i*nPar + c + 2] = h*de*(tw[i] - t0)/wd/noise;
      }
    }
    stepPriors.forEach((sp, j)=>{
      const r0 = N + npk*NPR + 3*j, c = iG + 3*sp.k;
      J[r0*nPar + c] = w/sp.hSd; J[(r0 + 1)*nPar + c + 1] = w/sp.t0Sd; J[(r0 + 2)*nPar + c + 2] = w/wSd;
    });
    for (let k = 0; k < nb; k++) for (let i = 0; i < N; i++) J[i*nPar + iB + k] = -(k === 0 ? 1 : Math.pow(tw[i] - tc, k))/noise;
    for (let k = 0; k < nSoft; k++) J[(N + nPrior + k)*nPar + NP*k + 4] = -w*X.fcSoft/p[NP*k + 4]**2;
    pairs.forEach((c, q)=>{
      const o = (N + nPrior + nSoft + q)*nPar;
      J[o + NP*c.a + c.j] = c.w; J[o + NP*c.b + c.j] = -c.w;
      if (c.rel){ J[o + NP*c.a + 2] += c.w; J[o + NP*c.b + 2] -= c.w; }
    });
    anchors.forEach((c, q)=>{ const o = (N + nPrior + nSoft + pairs.length + q)*nPar; J[o + NP*c.k + 2] = c.w; J[o + NP*c.k + c.j] = c.w; });
    return J;
  };
  const sc = new Float64Array(nPar);
  const SC = [Math.max(Math.abs(x0[0]), 10*noise), 0.1, 0.3, 0.3, 0.1, 0.3, 0.5, 0.03, ...Array(NP - 8).fill(0.3)];
  for (let k = 0; k < npk; k++){ const r = rowOf(X.xs, peaks[k], SC.slice(2)); for (let i = 0; i < NP; i++) sc[NP*k + i] = i < 2 ? SC[i] : r[i - 2]; }
  for (let k = 0; k < ng; k++){ sc[iG + 3*k] = 5*noise; sc[iG + 3*k + 1] = 0.3; sc[iG + 3*k + 2] = 0.3; }
  sc[iB] = 10*noise; for (let k = 1; k < nb; k++) sc[iB + k] = noise/10;
  // the shape slots shared by the peaks (fit.x.share): each peak's tied to the first sharing one's
  const sh = X.share, ties = peaks.map(pk=> sh && (!sh.gas || pk.gas) ? sh.slots.map(c=> 2 + INT.indexOf(c)) : []);
  return { tw, yw, tc, noise, spikeT, npk, ng, nb, nPar, m, x0, lo, hi, sc, residuals, jacobian, kinds, fixed, triD, ties, PS };
}

/* The problem the solver sees (research/gc-fragile): the window's (P, windowProblem's) as it is,
   or with each shape held at its start (hold), S310's shape tied to O₂'s (its prior rows dropped),
   or S310's area through a softplus. → { f, J, x0, lo, hi, sc, n, full: the window's vector from
   the solver's, col: each window parameter's column in the solver's (−1: none) }. */
const softplus = a => a > 30 ? a : Math.log1p(Math.exp(a));
const softplusInv = A => A > 30 ? A : Math.log(Math.expm1(Math.max(A, 1e-6)));
const sigmoid = a => 1/(1 + Math.exp(-a));
export function reduction(P, win, X, hold){
  const { nPar, m, x0, lo, hi, sc, residuals, jacobian, npk } = P, N = P.tw.length;
  const iO = win.peaks.findIndex(pk=> pk.gas === 'o2'), sys = k => k >= 0 && k < npk && !win.peaks[k].gas;
  const tie = X.s310Shape === 'tied' && iO >= 0, soft = X.s310Sign === 'softplus';
  const held = (k, j)=> k >= 0 && k < npk && j >= 2 && P.fixed[k][j - 2] !== undefined;
  const k0 = P.ties.findIndex(v=> v.length), shared = (k, j)=> k0 >= 0 && k > k0 && P.ties[k].includes(j);
  if (!tie && !soft && !hold && k0 < 0 && !P.fixed.some(f=> f.some(v=> v !== undefined))) return { f: residuals, J: jacobian, x0, lo, hi, sc, n: nPar, full: x => x, col: Array.from({ length: nPar }, (_, i)=> i) };
  const col = new Array(nPar).fill(-1), kind = new Uint8Array(nPar);
  let n = 0;
  for (let i = 0; i < nPar; i++){
    const k = i < NP*npk ? Math.floor(i/NP) : -1, j = k >= 0 ? i - NP*k : -1;
    if (j >= 2 && (hold || (tie && sys(k)) || held(k, j) || shared(k, j))) continue;
    col[i] = n++;
    if (soft && sys(k) && j === 0) kind[i] = 1;
  }
  if (tie && !hold) for (let k = 0; k < npk; k++) if (sys(k)) for (let j = 2; j < NP; j++) col[NP*k + j] = col[NP*iO + j];
  if (!hold) for (let k = 0; k < npk; k++) for (const j of P.ties[k]) if (shared(k, j)) col[NP*k + j] = col[NP*k0 + j];
  const rows = [];
  for (let r = 0; r < m; r++){ const k = r >= N && r < N + npk*NPR ? Math.floor((r - N)/NPR) : -1; if (!(tie && sys(k)) && !held(k, 2 + (r - N) % NPR) && !shared(k, 2 + (r - N) % NPR)) rows.push(r); }
  const first = new Int32Array(n).fill(-1);
  for (let i = 0; i < nPar; i++) if (col[i] >= 0 && first[col[i]] < 0) first[col[i]] = i;
  const xr = Float64Array.from(first, i=> kind[i] ? softplusInv(x0[i]) : x0[i]);
  const lr = Float64Array.from(first, i=> kind[i] ? -Infinity : lo[i]), hr = Float64Array.from(first, i=> kind[i] ? Infinity : hi[i]);
  const full = x => Float64Array.from(x0, (v, i)=> col[i] < 0 ? v : kind[i] ? softplus(x[col[i]]) : x[col[i]]);
  return {
    x0: xr, lo: lr, hi: hr, sc: Float64Array.from(first, i=> sc[i]), n, full, col,
    f: x =>{ const r = residuals(full(x)); return Float64Array.from(rows, q=> r[q]); },
    J: x =>{
      const Jf = jacobian(full(x)), J = new Float64Array(rows.length*n);
      rows.forEach((q, rr)=>{ for (let i = 0; i < nPar; i++) if (col[i] >= 0) J[rr*n + col[i]] += Jf[q*nPar + i]*(kind[i] ? sigmoid(x[col[i]]) : 1); });
      return J;
    },
  };
}

/* _fit: t, y the chromatogram (finite points), win a window of the method; opts:
   { loss: 'linear' | 'soft_l1', excluded: [[a, b]], p0: a start vector, hold: each shape held at
   its start, tight: tolerances 1e-12 }.
   Returns the fit with its points, its model and residuals (fitPeaks reads them;
   integrateChromatogram keeps a compact copy). */
export function fitOnce(t, y, win, fitIn, { loss = 'linear', excluded = [], p0 = null, hold = false, tight = false } = {}){
  const fit = fitDefaults(fitIn), X = fit.x || {}, robust = loss !== 'linear', peaks = win.peaks, stepsC = win.steps || [];
  const P = windowProblem(t, y, win, fit, excluded, p0);
  const { tw, yw, tc, noise, spikeT, npk, ng, nb } = P;
  const N = tw.length, iG = NP*npk, R = reduction(P, win, X, hold);
  const sol = leastSquaresTrf(R.f, R.J, R.x0, R.lo, R.hi, { xScale: R.sc, maxNfev: robust ? (X.robustNfev || fit.maxNfevRobust) : fit.maxNfev,
    loss: robust ? loss : 'linear', fScale: robust ? fit.robustFScale : 1.0, ...(tight ? { ftol: 1e-12, xtol: 1e-12, gtol: 1e-12 } : (robust ? X.tolRobust : X.tol) || {}) });
  const p = R.full(sol.x), n = R.n;
  const { total, base } = windowModelK(p, tw, tc, npk, ng, nb, false, undefined, P.kinds, P.triD);
  const res = new Float64Array(N), res2 = new Float64Array(N);
  for (let i = 0; i < N; i++){ res[i] = yw[i] - total[i]; res2[i] = res[i]**2; }
  const mse = npMean(res2);
  let sd = new Array(npk).fill(NaN);
  if (!robust){
    try {
      const Jf = sol.jac, G = new Float64Array(n*n), rows = Jf.length/n;
      for (let i = 0; i < rows; i++){ const o = i*n; for (let a = 0; a < n; a++){ const va = Jf[o + a]; if (va === 0) continue; for (let b = 0; b < n; b++) G[a*n + b] += va*Jf[o + b]; } }
      const dg = pinvDiagSym(G, n);
      sd = peaks.map((_, k)=> R.col[NP*k] >= 0 ? Math.sqrt(Math.max(dg[R.col[NP*k]], 0)) : NaN);
    } catch(e){ sd = new Array(npk).fill(NaN); }
  }
  return {
    p: Array.from(p), areas: peaks.map((_, k)=> p[NP*k]), sd, params: peaks.map((_, k)=> physical(p, NP*k)),
    steps: stepsC.map((_, k)=> ({ h: p[iG + 3*k], t0: p[iG + 3*k + 1], width: Math.exp(p[iG + 3*k + 2]) })),
    rms: Math.sqrt(mse), noise, chi2r: mse/noise**2, cost: sol.cost, spikes: spikeT,
    ok: sol.success, nfev: sol.nfev, status: sol.status, t: tw, res, mod: total, base, tc, nPar: n,
  };
}

// a peak's height (its window's fit r, peak k) in units of the noise
const heightOf = (r, k)=> Math.abs(r.p[NP*k])/(r.noise*Math.exp(r.p[NP*k + 2])*SQ2PI);
/* p (a fit's vector) with each peak k whose second Gaussian is gone (fc < thr) and that ok(pk, k)
   accepts given one again, fc at dm (by peak, or dm(pk, k)); null where there is none */
function revived(p, peaks, ok, { thr = 0.05, dm = -1.5, fc = 0.15 } = {}){
  const q = Float64Array.from(p);
  let any = false;
  peaks.forEach((pk, k)=>{ const o = NP*k; if (p[o + 4] < thr && ok(pk, k)){ any = true; q[o + 3] = typeof dm === 'function' ? dm(pk, k) : byPeak(dm, pk, -1.5); q[o + 4] = fc; } });
  return any ? q : null;
}
/* What a second Gaussian would gain each collapsed peak of a fit (vector p; P its windowProblem;
   col the peaks with fc < thr), at each dm of sides: → [[gain at each]] by col. The gain
   is what the new fc column adds to the cost decrease the Gauss–Newton step predicts, dm held and
   every other parameter free: ½·g²/S, g and S the column's gradient and square outside the other
   columns' span (none where fc would go below 0), less what moving dm there costs its prior. One
   residual and one Jacobian evaluation for all, a Cholesky factor of the other columns' JᵀJ
   (x_scale'd, a 1e-10 ridge), two EMGs a side. */
function reviveGains(P, p, col, sides){
  const { nPar: n, m, sc, tw } = P, N = tw.length, q = Float64Array.from(p);
  for (const k of col) q[NP*k + 4] = 0;
  const r = P.residuals(q), J = P.jacobian(q), out = new Set(col.flatMap(k=> [NP*k + 3, NP*k + 4]));
  const keep = Array.from({ length: n }, (_, i)=> i).filter(i=> !out.has(i)), nk = keep.length, L = new Float64Array(nk*nk);
  for (let a = 0; a < m; a++) for (let u = 0; u < nk; u++){ const ju = J[a*n + keep[u]]*sc[keep[u]]; if (ju !== 0) for (let v = 0; v <= u; v++) L[u*nk + v] += ju*J[a*n + keep[v]]*sc[keep[v]]; }
  let mx = 0;
  for (let u = 0; u < nk; u++) mx = Math.max(mx, L[u*nk + u]);
  for (let u = 0; u < nk; u++) L[u*nk + u] += 1e-10*mx;
  cholesky(L, nk);
  // L⁻¹ x for x = (J_keep, x_scale'd)ᵀ v
  const solve = v => forward(L, nk, keep.map(c=>{ let s = 0; for (let a = 0; a < m; a++) s += J[a*n + c]*sc[c]*v[a]; return s; }));
  const zr = solve(r), D = Array.from({ length: NP }, ()=> new Float64Array(N));
  return col.map(k =>{
    const o = NP*k, e = termsOf(N), rp = N + k*NPR, jfc = J[(rp + 2)*n + o + 4], jdm = J[(rp + 1)*n + o + 3];
    return sides.map(dm =>{
      peakGrad(D, tw, N, physical([q[o], q[o + 1], q[o + 2], dm, 0, q[o + 5], q[o + 6], q[o + 7]]), e);
      const b = new Float64Array(m);
      for (let i = 0; i < N; i++) b[i] = -q[o]*D[4][i]/P.noise;
      b[rp + 2] = jfc;
      let g = 0, h = 0;
      for (let a = 0; a < m; a++){ g += b[a]*r[a]; h += b[a]*b[a]; }
      const z = solve(b);
      let S = h;
      for (let u = 0; u < nk; u++){ S -= z[u]*z[u]; g -= z[u]*zr[u]; }
      const r1 = r[rp + 1] + (dm - q[o + 3])*jdm;
      return (g < 0 && S > 0 ? 0.5*g*g/S : 0) - 0.5*(r1*r1 - r[rp + 1]*r[rp + 1]);
    });
  });
}
/* p with each peak whose second Gaussian is gone (fc < E.thr) and gains more than E.score by one
   (reviveGains on the problem mkP() makes, at each dm of E.sides) given one at its best dm; null
   where there is none. */
function scoredRevival(mkP, p, peaks, E){
  const sides = E.sides || [-1.5, 1.5], col = peaks.map((_, k)=> k).filter(k=> p[NP*k + 4] < (E.thr ?? 0.05)), side = [];
  if (col.length) reviveGains(mkP(), p, col, sides).forEach((g, i)=>{ const b = g.indexOf(Math.max(...g)); if (g[b] > E.score) side[col[i]] = sides[b]; });
  return revived(p, peaks, (_, k)=> side[k] != null, { ...E, dm: (_, k)=> side[k] });
}
/* fit_picchi: the two passes. 1) robust fit (soft-L1), used only to find narrow glitches:
   groups of residuals > 25 × noise and > 25 % of the local signal, at most 1.4 s wide and
   larger than half the peaks' signal within 1 s; 2) ordinary least squares without them
   (± 0.6 s), from the robust solution. Restarted from the generic start when chi²_r > 4 or
   a step is more than 3 sd from its prior, the lower cost kept. With the options of fit.x
   (above); diag: what each stage reached. */
function fitPeaksOnce(t, y, win, fit, start = null){
  const X = fit.x || {};
  if (!fit.maskGlitches || (start && X.noRobust)){ const r = fitOnce(t, y, win, fit, { p0: start }); r.excluded = []; r.nfevTotal = r.nfev; r.restarted = false; r.restartWon = false; r.diag = { nPar: r.nPar }; statsOf(FIT_STATS.ctx).calls++; statsOf(FIT_STATS.ctx).nfev += r.nfev; return r; }
  let r0 = fitOnce(t, y, win, fit, { loss: fit.robustLoss, hold: !!X.continuation, p0: start }), nfev0 = r0.nfev;
  if (X.continuation){ const rc = fitOnce(t, y, win, fit, { loss: fit.robustLoss, p0: r0.p }); nfev0 += rc.nfev; r0 = rc; }
  const G = fit.glitch, N0 = r0.t.length;
  const sig = new Float64Array(N0);
  for (let i = 0; i < N0; i++) sig[i] = r0.mod[i] - r0.base[i];
  const bad = [];
  for (let i = 0; i < N0; i++) if (Math.abs(r0.res[i]) > G.noiseTimes*r0.noise && Math.abs(r0.res[i]) > G.localFraction*Math.abs(sig[i])) bad.push(i);
  const excluded = [];
  if (bad.length){
    const groups = [[bad[0]]];
    for (let j = 1; j < bad.length; j++){ if (bad[j] - bad[j - 1] > G.groupGap) groups.push([]); groups[groups.length - 1].push(bad[j]); }
    for (const g of groups){
      const t1 = r0.t[g[0]], t2 = r0.t[g[g.length - 1]];
      let resMax = 0, sigMax = 0;
      for (const i of g) resMax = Math.max(resMax, Math.abs(r0.res[i]));
      for (let i = 0; i < N0; i++) if (r0.t[i] >= t1 - G.near && r0.t[i] <= t2 + G.near) sigMax = Math.max(sigMax, Math.abs(sig[i]));
      if (t2 - t1 <= G.maxWidth && resMax > G.nearFraction*sigMax) excluded.push([t1 - G.pad, t2 + G.pad]);
    }
  }
  const RV = X.revive, p1 = RV && (RV.score != null ? scoredRevival(()=> windowProblem(t, y, win, fit, excluded, r0.p), r0.p, win.peaks, RV)
    : revived(r0.p, win.peaks, (_, k)=> !RV.gate || heightOf(r0, k) >= RV.gate, RV));
  if (p1) statsOf(FIT_STATS.ctx).revive++;
  let r = fitOnce(t, y, win, fit, { excluded, p0: p1 || r0.p });
  let nfevTotal = nfev0 + r.nfev, restarted = false, restartWon = false, won = 'robust';
  const diag = { robustNfev: nfev0, robustStatus: r0.status, robustP: r0.p, firstCost: r.cost, firstChi2r: r.chi2r, firstP: r.p, firstNfev: r.nfev, firstStatus: r.status };
  const big = win.peaks.map((_, k)=> !X.gate || heightOf(r, k) >= X.gate);
  if (X.starts && big.some(Boolean)){
    const generic = windowProblem(t, y, win, fit, excluded).x0, prior = Float64Array.from(generic), mirror = Float64Array.from(generic);
    win.peaks.forEach((_, k)=>{ for (let i = 0; i < NPR; i++) prior[NP*k + 2 + i] = PRIOR_MEAN[i]; if (big[k]) mirror[NP*k + 3] = -generic[NP*k + 3]; });
    const swapped = p =>{
      const q = Float64Array.from(p);
      let any = false;
      win.peaks.forEach((_, k)=>{ const o = NP*k, fc = p[o + 4]; if (fc >= 0.1 && fc <= 0.9){ any = true; q[o + 1] = p[o + 1] + p[o + 3]*Math.exp(p[o + 2]); q[o + 3] = -p[o + 3]; q[o + 4] = 1 - fc; } });
      return any ? q : null;
    };
    const escaped = (p, dm, gas)=> revived(p, win.peaks, (pk, k)=> big[k] && (pk.gas || !gas), { dm });
    // varied starts (shape.md's uniqueness test): the generic one with slot 3 (dm, la) at ∓0.7, or another tail (lr1 −1, w2 0.05)
    const varied = (j, v)=>{ const q = Float64Array.from(generic); win.peaks.forEach((_, k)=> j.forEach((jj, i)=>{ q[NP*k + jj] = v[i]; })); return q; };
    const VAR = { laM: [[3], [-0.7]], laP: [[3], [0.7]], tail: [[5, 7], [-1, 0.05]] };
    const startOf = s => s === 'generic' ? null : VAR[s] ? varied(...VAR[s]) : s === 'prior' ? prior : s === 'mirror' ? mirror : s === 'swap' ? swapped(r.p)
      : escaped(r.p, s.endsWith('M') ? -1.5 : 1.5, s.startsWith('gas'));
    diag.starts = {};
    for (const s of X.starts){
      if (s === 'robust') continue;
      const p0 = startOf(s);
      if (s !== 'generic' && !p0) continue;
      const c = fitOnce(t, y, win, fit, { excluded, p0 });
      nfevTotal += c.nfev; diag.starts[s] = c.cost; (diag.startsP ||= {})[s] = c.p;
      if (c.cost < r.cost - 1e-7*Math.abs(r.cost)){ r = c; won = s; }
    }
    restarted = true; restartWon = won !== 'robust';
  } else {
    const far = (win.steps || []).some((sg, k)=> sg.prior && Math.abs(r.steps[k].h - sg.prior.h) > fit.restart.stepSds*sg.prior.hSd);
    const limit = typeof X.restart === 'number' ? X.restart : fit.restart.chi2r;
    if (X.restart === 'always' || (X.restart !== 'never' && (r.chi2r > limit || far))){
      restarted = true;
      const r2 = fitOnce(t, y, win, fit, { excluded });
      nfevTotal += r2.nfev; diag.restartCost = r2.cost; diag.restartChi2r = r2.chi2r;
      if (r2.cost < r.cost){ r = r2; restartWon = true; won = 'generic'; }
    }
  }
  if (X.esc){
    const E = X.esc, st = statsOf(FIT_STATS.ctx);
    const q = E.score != null ? scoredRevival(()=> windowProblem(t, y, win, fit, excluded, r.p), r.p, win.peaks, E)
      : revived(r.p, win.peaks, (_, k)=> !E.gate || heightOf(r, k) >= E.gate, E);
    if (q){
      const c = fitOnce(t, y, win, fit, { excluded, p0: q });
      nfevTotal += c.nfev; diag.escCost = c.cost; st.esc++;
      if (c.cost < r.cost - 1e-7*Math.abs(r.cost)){ r = c; won = 'esc'; st.escWon++; }
    }
  }
  if (X.polish){
    const rp = fitOnce(t, y, win, fit, { excluded, p0: r.p, tight: true });
    nfevTotal += rp.nfev; diag.polishGain = r.cost - rp.cost; diag.polishNfev = rp.nfev;
    if (rp.cost <= r.cost) r = rp;
  }
  diag.won = won; diag.nPar = r.nPar;
  const st = statsOf(FIT_STATS.ctx);
  st.calls++; st.nfev += nfevTotal; st.excl += excluded.length > 0;
  r.excluded = excluded; r.nfevTotal = nfevTotal; r.restarted = restarted; r.restartWon = restartWon; r.diag = diag;
  return r;
}
/* The warm starts (fit.x.warm, plug.md): a noise fit of peak k from the chromatogram's fit p, that
   peak (its area, centre and shape) from the generic start; a refit with the gases `held` left out
   from p less their peaks. null without the option: the generic start. */
export const warmNoise = (fit, p, k)=> fit.x && fit.x.warm ? Object.assign(Float64Array.from(p), { fresh: [k] }) : null;
export const warmHeld = (fit, p, peaks, held)=> fit.x && fit.x.warm
  ? Float64Array.from([...peaks.flatMap((pk, k)=> held.includes(pk.gas) ? [] : Array.from(p.slice(NP*k, NP*k + NP))), ...p.slice(NP*peaks.length)]) : null;
/* The two passes, and with fit.x.s310Sign 'held' a window whose system peaks come out negative
   fitted again without them, put back at area 0 (their shape the free fit's), everything else
   that refit's; with 'rebound', fitted again with their areas ≥ 0 by the bound. */
export function fitPeaks(t, y, win, fitIn, start = null){
  const fit0 = fitDefaults(fitIn), X0 = fit0.x || {}, cx = X0.ctx && X0.ctx[FIT_STATS.ctx], fit = cx ? { ...fit0, x: { ...X0, ...cx } } : fit0;
  const r = fitPeaksOnce(t, y, win, fit, start), sign = (fit.x || {}).s310Sign;
  const neg = win.peaks.map((pk, k)=> !pk.gas && r.areas[k] < 0);
  if ((sign !== 'held' && sign !== 'rebound') || !neg.some(Boolean)) return r;
  if (sign === 'rebound'){
    const b = fitPeaksOnce(t, y, win, { ...fit, x: { ...fit.x, s310Sign: 'bound' } }, start);
    return { ...b, nfevTotal: r.nfevTotal + b.nfevTotal, diag: { ...b.diag, s310Rebound: true, freeS310: r.areas.filter((_, k)=> neg[k]) } };
  }
  const h = fitPeaksOnce(t, y, { ...win, peaks: win.peaks.filter((_, k)=> !neg[k]) }, fit);
  const p = [], areas = [], sd = [], params = [];
  let q = 0;
  win.peaks.forEach((_, k)=>{
    if (neg[k]){ const v = [0, ...r.p.slice(NP*k + 1, NP*k + NP)]; p.push(...v); areas.push(0); sd.push(NaN); params.push(physical(v)); return; }
    p.push(...h.p.slice(NP*q, NP*q + NP)); areas.push(h.areas[q]); sd.push(h.sd[q]); params.push(h.params[q]); q++;
  });
  p.push(...h.p.slice(NP*q));
  return { ...h, p, areas, sd, params, nfevTotal: r.nfevTotal + h.nfevTotal, diag: { ...h.diag, s310Held: true, freeS310: r.areas.filter((_, k)=> neg[k]) } };
}

