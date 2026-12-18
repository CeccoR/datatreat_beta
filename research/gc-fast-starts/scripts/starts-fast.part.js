/* research/gc-fast-starts: this study's functions. Not a module: engine.mjs splices this text into
   gc-p2d-speed's engine before windowProblem, and each option's edits wire in what it uses. */

/* S310's rebound as one least-squares pass (rbLS): from r, the free fit (its system peaks' areas
   negative), with fit's bound on them (s310Sign 'bound': lo 0, so windowProblem's start puts them at
   1e-9; with fit.x.rbSys they start where the cold start has them instead), r's excluded zones kept; no
   robust pass, and the χ²ᵣ restart only with fit.x.rbRestart. */
function reboundLS(t, y, win, fit, r){
  // rbSys: the system peaks from their cold start (their area off the bound), the rest from r
  const sys = new Set(win.peaks.flatMap((pk, k)=> pk.gas ? [] : Array.from({ length: NP }, (_, i)=> NP*k + i)));
  const p0 = (fit.x || {}).rbSys ? { over: Array.from(r.p, (v, i)=> [i, v]).filter(([i])=> !sys.has(i)) } : Object.assign(Float64Array.from(r.p), { warm: true });
  let b = fitOnce(t, y, win, fit, { excluded: r.excluded, p0 }), nfev = b.nfev, restarted = false, restartWon = false;
  /* rbLSr: and the χ²ᵣ > 4 restart (fitPeaksOnce's: the cold start, no robust pass), the lower cost kept; rbStep: also where a
     step lies more than fit.restart.stepSds of its sd from its prior, fitPeaksOnce's second test */
  const far = (fit.x || {}).rbStep && (win.steps || []).some((sg, k)=> sg.prior && Math.abs(b.steps[k].h - sg.prior.h) > fit.restart.stepSds*sg.prior.hSd);
  if ((fit.x || {}).rbRestart && (b.chi2r > fit.restart.chi2r || far)){
    const c = fitOnce(t, y, win, fit, { excluded: r.excluded });
    nfev += c.nfev; restarted = true;
    if (c.cost < b.cost){ b = c; restartWon = true; }
  }
  const st = statsOf(FIT_STATS.ctx);
  st.calls++; st.nfev += nfev;
  b.excluded = r.excluded; b.nfevTotal = nfev; b.restarted = restarted; b.restartWon = restartWon; b.diag = { nPar: b.nPar };
  return b;
}

/* The noise fit of peak k (the gas left out) from the chromatogram's fit p (fit.x.wNoise): every other
   peak's centre and shape ('shape': slots 1–9) or all of it with the step and the baseline ('all') put
   into the cold start; null without the option (the cold start). */
function noiseStart(fit, p, k, win){
  const W = (fit.x || {}).wNoise;
  if (!W) return null;
  const npk = win.peaks.length, i0 = W === 'all' ? 0 : 1, over = [];
  for (let q = 0; q < npk; q++) if (q !== k) for (let i = i0; i < NP; i++) over.push([NP*q + i, p[NP*q + i]]);
  if (W === 'all') for (let i = NP*npk; i < p.length; i++) over.push([i, p[i]]);
  return { over };
}
/* A refit without the gases `held` from the chromatogram's fit p (fit.x.wHeld): each peak left in, its
   centre and shape ('shape') or all of it with the step and the baseline ('all'); null without it. */
function heldStart(fit, p, peaks, held){
  const W = (fit.x || {}).wHeld;
  if (!W) return null;
  const i0 = W === 'all' ? 0 : 1, over = [], off = NP*peaks.length;
  let q = 0;
  peaks.forEach((pk, k)=>{ if (held.includes(pk.gas)) return; for (let i = i0; i < NP; i++) over.push([NP*q + i, p[NP*k + i]]); q++; });
  if (W === 'all') for (let i = off; i < p.length; i++) over.push([NP*q + i - off, p[i]]);
  return { over };
}

/* p2dTerms with the far right shared (xshare): a point more than SKIP σ to the right of the pulse's
   last knot has E = 0 at every knot (Φ = 1, Ψ₂ = x, G = 0), so each tail's density there is the pure
   exponential 2c·X, and knot k's X is knot 0's times exp((S_k − S_0)/τ): two exponentials a point in
   place of six. The other points as p2dTerms. Within an ulp or two of p2dTerms' doubles. */
function p2dTermsX(e, t, n, mu, s, S, taus){
  const is = 1/s, [t1, t2] = taus, r1 = s/t1, r2 = s/t2, c1 = 0.5/t1, c2 = 0.5/t2, { G: eG, C: eC, R: eR, f: eF } = e;
  const K1 = [1, Math.exp((S[1] - S[0])/t1), Math.exp((S[2] - S[0])/t1)], K2 = [1, Math.exp((S[1] - S[0])/t2), Math.exp((S[2] - S[0])/t2)];
  for (let i = 0; i < n; i++){
    const z = t[i] - mu;
    if ((z - S[0])*is < -SKIP) continue;
    if ((z - S[2])*is > SKIP && (z - S[2])*is > r1 && (z - S[2])*is > r2){
      const x0 = (z - S[0])*is, X1 = Math.exp(0.5*r1*r1 - x0*r1), X2 = Math.exp(0.5*r2*r2 - x0*r2);
      for (let k = 0; k < 3; k++){
        const x = (z - S[k])*is, q = 2*k*n + i, f1 = 2*c1*(X1*K1[k]), f2 = 2*c2*(X2*K2[k]), C1 = 1 - t1*f1, C2 = 1 - t2*f2;
        eG[k*n + i] = 0;
        eF[q] = f1; eC[q] = C1; eR[q] = s*x - t1*C1;
        eF[q + n] = f2; eC[q + n] = C2; eR[q + n] = s*x - t2*C2;
      }
      continue;
    }
    for (let k = 0; k < 3; k++){
      const u = z - S[k], x = u*is, E = x > SKIP || x < -SKIP ? 0 : Math.exp(-0.5*x*x), Ph = 0.5*erfcE(-x, E), Ps = x*Ph + E/SQ2PI, q = 2*k*n + i;
      eG[k*n + i] = E*is/SQ2PI;
      const X1 = x > r1 ? Math.exp(0.5*r1*r1 - x*r1) : 0, f1 = emgE(x, E, c1, r1, X1), C1 = Ph - t1*f1;
      eF[q] = f1; eC[q] = C1; eR[q] = s*Ps - t1*C1;
      const X2 = x > r2 ? Math.exp(0.5*r2*r2 - x*r2) : 0, f2 = emgE(x, E, c2, r2, X2), C2 = Ph - t2*f2;
      eF[q + n] = f2; eC[q + n] = C2; eR[q + n] = s*Ps - t2*C2;
    }
  }
}

/* The analytic start's classes by gas (fit.x.cs.pop): each gas's unit shape at the population of R's
   free fits (POP_CLASS: W/σ, u, q0 and the second tail, the medians of the peaks ≥ 20 × the noise on
   the user's 442 chromatograms) in place of p2d's one class (W/σ 3, u 0.5, q0 0.5), its relations
   (lr1, ln(W50/σ), the apex's offset, ln(H·σ/A) in a = ln(R10/L10)) calibrated on that shape as
   gc-starts' family.mjs does, once a kind, when first asked for. */
const POP_CLASS = { h2: [1.38, 0.62, 1.43, 0.1, 2], o2: [1.38, 0.63, 1.27, 0.056, 0.15], sys: [1.68, 0.6, 1.27, 0.055, 1] };
const POP_MAPS = {};
function polyfit4(x, y){
  const k = 5, A = Array.from({ length: k }, ()=> new Float64Array(k + 1));
  x.forEach((v, i)=>{ const pw = Array.from({ length: k }, (_, j)=> v**j); for (let u = 0; u < k; u++){ A[u][k] += pw[u]*y[i]; for (let w = 0; w < k; w++) A[u][w] += pw[u]*pw[w]; } });
  for (let c = 0; c < k; c++) for (let r = c + 1; r < k; r++){ const m = A[r][c]/A[c][c]; for (let w = c; w <= k; w++) A[r][w] -= m*A[c][w]; }
  const out = new Array(k);
  for (let c = k - 1; c >= 0; c--){ let s = A[c][k]; for (let w = c + 1; w < k; w++) s -= A[c][w]*out[w]; out[c] = s/A[c][c]; }
  return out;
}
export function csPop(kind){
  if (POP_MAPS[kind]) return POP_MAPS[kind];
  const fine = Float64Array.from({ length: 7201 }, (_, i)=> -12 + 0.005*i), N = fine.length, lo = Math.log(0.35), hi = Math.log(3);
  POP_MAPS[kind] = Object.fromEntries(Object.entries(POP_CLASS).map(([g, [s3, s4, lr2, w2, q0]])=>{
    const rows = [];
    for (let i = 0; i < 81; i++){
      const lr1 = lo + (hi - lo)*i/80, F = new Float64Array(N);
      SHAPES[kind](F, null, fine, N, [1, 0, 0, s3, s4, lr1, lr2, w2, q0, 0], 0, (TERMS[kind] || termsOf)(N));
      let ia = 0;
      for (let j = 1; j < N; j++) if (F[j] > F[ia]) ia = j;
      const d = csDescribe(fine, F, ia);
      rows.push({ a: Math.log(d.R10/d.L10), lr1, s: Math.log(d.L50 + d.R50), o: d.ta, h: Math.log(d.H) });
    }
    const a = rows.map(r=> r.a), fitOf = key => polyfit4(a, rows.map(r=> r[key]));
    return [g, { s3, s4, lr2, w2, q0, lo: a[0], hi: a[a.length - 1], lr1: fitOf('lr1'), s: fitOf('s'), o: fitOf('o'), h: fitOf('h') }];
  }));
  return POP_MAPS[kind];
}

/* Diagnosis (oracle): the noise fit of peak k made as the engine makes it (its result returned), then
   again from starts built from its own solution: the whole of it ('all'), all but the gas left out
   ('allButGas', the gas at the cold start), the present peaks ('present'), their centres and shapes
   ('presentShape'), the gas left out alone ('gas'); the rest at the cold start, each fit under
   FIT_STATS.ctx 'oracle:<name>'. */
function oracleNoise(tw, yn, win, fit, k){
  const a = fitPeaks(tw, yn, win, fit), g = windowProblem(tw, yn, win, fitDefaults(fit)).x0, npk = win.peaks.length, n = a.p.length;
  const slots = (qs, i0)=> qs.flatMap(q=> Array.from({ length: NP - i0 }, (_, i)=> NP*q + i0 + i)), pres = [...Array(npk).keys()].filter(q=> q !== k);
  const rest = Array.from({ length: n - NP*npk }, (_, i)=> NP*npk + i);
  const STARTS = { all: [...slots(pres, 0), ...slots([k], 0), ...rest], allButGas: [...slots(pres, 0), ...rest], present: slots(pres, 0), presentShape: slots(pres, 1), gas: slots([k], 0) };
  for (const [name, idx] of Object.entries(STARTS)){
    FIT_STATS.ctx = `oracle:${name}`;
    const q = Object.assign(Float64Array.from(g), { warm: true });
    for (const i of idx) q[i] = a.p[i];
    fitPeaks(tw, yn, win, fit, q);
  }
  FIT_STATS.ctx = 'noise';
  return a;
}
