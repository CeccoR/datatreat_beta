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
                  'gasEscM', 'gasEscP' (the same, the gases' peaks only);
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
                  O₂ is not in the window, as in O₂'s refits held at 0).
   A system peak is a peak of the window with no gas (S310). */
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
  let p0 = [], lo = [], hi = [];
  for (const pk of peaks){
    const ta = pk.t;
    let any = false, ymax = -Infinity, tmax = ta;
    for (let i = 0; i < N; i++) if (Math.abs(tw[i] - ta) < fit.apexSearch){ if (!any || yw[i] > ymax){ ymax = yw[i]; tmax = tw[i]; } any = true; }
    const h = any ? ymax - base0 : 0.0;
    if (!(any && h > fit.apexSnr*noise)) tmax = ta;
    p0.push(Math.max(h, noise)*2.0, tmax - 0.3, ...START);
    lo.push(X.s310Sign === 'bound' && !pk.gas ? 0 : -Infinity, tmax - fit.shiftAllowance, ...LO);
    hi.push(Infinity, tmax + fit.shiftAllowance, ...LIM_HI);
  }
  for (const sg of stepsC){
    p0.push(0.0, 0.5*(sg.from + sg.to), Math.log(fit.step.width));
    lo.push(-Infinity, sg.from, Math.log(fit.step.widthMin)); hi.push(Infinity, sg.to, Math.log(fit.step.widthMax));
  }
  p0.push(base0); for (let k = 1; k < nb; k++) p0.push(0.0);
  for (let k = 0; k < nb; k++){ lo.push(-Infinity); hi.push(Infinity); }
  if (pStart) p0 = Array.from(pStart);
  else if (X.nudge) p0 = p0.map(v=> v*(1 + X.nudge));
  const nPar = p0.length;
  lo = Float64Array.from(lo); hi = Float64Array.from(hi);
  const x0 = new Float64Array(nPar);
  for (let i = 0; i < nPar; i++) x0[i] = Math.min(Math.max(p0[i], lo[i] + 1e-9), hi[i] - 1e-9);
  const iG = NP*npk, iB = iG + 3*ng, w = fit.priorWeight;
  const stepPriors = stepsC.map((sg, k)=> sg.prior ? { k, ...sg.prior } : null).filter(Boolean);
  const nPrior = npk*NPR + 3*stepPriors.length, m = N + nPrior;
  const logW0 = Math.log(fit.step.width), wSd = fit.step.widthLogSd;

  // each peak's EMG terms where the residuals were last worked out, for the Jacobian there, and its derivatives' arrays (peakJacobian)
  const terms = Array.from({ length: npk }, ()=> termsOf(N)), grad = Array.from({ length: NP }, ()=> new Float64Array(N));
  const residuals = p =>{
    const { total } = windowModel(p, tw, tc, npk, ng, nb, false, terms);
    const r = new Float64Array(m);
    for (let i = 0; i < N; i++) r[i] = (yw[i] - total[i])/noise;
    let o = N;
    for (let k = 0; k < npk; k++) for (let i = 0; i < NPR; i++) r[o++] = w*((p[NP*k + 2 + i] - PRIOR_MEAN[i])/PSD[i]);
    for (const sp of stepPriors){
      const h = p[iG + 3*sp.k], t0 = p[iG + 3*sp.k + 1], ll = p[iG + 3*sp.k + 2];
      r[o++] = w*((h - sp.h)/sp.hSd); r[o++] = w*((t0 - sp.t0)/sp.t0Sd); r[o++] = w*((ll - logW0)/wSd);
    }
    return r;
  };
  const jacobian = p =>{
    const J = new Float64Array(m*nPar);
    for (let k = 0; k < npk; k++){
      peakJacobian(J, nPar, p, NP*k, noise, tw, N, terms[k], grad);
      for (let i = 0; i < NPR; i++) J[(N + k*NPR + i)*nPar + NP*k + 2 + i] = w/PSD[i];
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
    return J;
  };
  const sc = new Float64Array(nPar);
  const SC = [Math.max(Math.abs(x0[0]), 10*noise), 0.1, 0.3, 0.3, 0.1, 0.3, 0.5, 0.03];
  for (let k = 0; k < npk; k++) for (let i = 0; i < NP; i++) sc[NP*k + i] = SC[i];
  for (let k = 0; k < ng; k++){ sc[iG + 3*k] = 5*noise; sc[iG + 3*k + 1] = 0.3; sc[iG + 3*k + 2] = 0.3; }
  sc[iB] = 10*noise; for (let k = 1; k < nb; k++) sc[iB + k] = noise/10;
  return { tw, yw, tc, noise, spikeT, npk, ng, nb, nPar, m, x0, lo, hi, sc, residuals, jacobian };
}

/* The problem the solver sees (research/gc-fragile): the window's (P, windowProblem's) as it is,
   or with each shape held at its start (hold), S310's shape tied to O₂'s (its prior rows dropped),
   or S310's area through a softplus. → { f, J, x0, lo, hi, sc, n, full: the window's vector from
   the solver's, col: each window parameter's column in the solver's (−1: none) }. */
const softplus = a => a > 30 ? a : Math.log1p(Math.exp(a));
const softplusInv = A => A > 30 ? A : Math.log(Math.expm1(Math.max(A, 1e-6)));
const sigmoid = a => 1/(1 + Math.exp(-a));
function reduction(P, win, X, hold){
  const { nPar, m, x0, lo, hi, sc, residuals, jacobian, npk } = P, N = P.tw.length;
  const iO = win.peaks.findIndex(pk=> pk.gas === 'o2'), sys = k => k >= 0 && k < npk && !win.peaks[k].gas;
  const tie = X.s310Shape === 'tied' && iO >= 0, soft = X.s310Sign === 'softplus';
  if (!tie && !soft && !hold) return { f: residuals, J: jacobian, x0, lo, hi, sc, n: nPar, full: x => x, col: Array.from({ length: nPar }, (_, i)=> i) };
  const col = new Array(nPar).fill(-1), kind = new Uint8Array(nPar);
  let n = 0;
  for (let i = 0; i < nPar; i++){
    const k = i < NP*npk ? Math.floor(i/NP) : -1, j = k >= 0 ? i - NP*k : -1;
    if (j >= 2 && (hold || (tie && sys(k)))) continue;
    col[i] = n++;
    if (soft && sys(k) && j === 0) kind[i] = 1;
  }
  if (tie && !hold) for (let k = 0; k < npk; k++) if (sys(k)) for (let j = 2; j < NP; j++) col[NP*k + j] = col[NP*iO + j];
  const rows = [];
  for (let r = 0; r < m; r++){ const k = r >= N && r < N + npk*NPR ? Math.floor((r - N)/NPR) : -1; if (!(tie && sys(k))) rows.push(r); }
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
    loss: robust ? loss : 'linear', fScale: robust ? fit.robustFScale : 1.0, ...(tight ? { ftol: 1e-12, xtol: 1e-12, gtol: 1e-12 } : {}) });
  const p = R.full(sol.x), n = R.n;
  const { total, base } = windowModel(p, tw, tc, npk, ng, nb, false);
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
    ok: sol.success, nfev: sol.nfev, status: sol.status, t: tw, res, mod: total, base, tc,
  };
}

/* fit_picchi: the two passes. 1) robust fit (soft-L1), used only to find narrow glitches:
   groups of residuals > 25 × noise and > 25 % of the local signal, at most 1.4 s wide and
   larger than half the peaks' signal within 1 s; 2) ordinary least squares without them
   (± 0.6 s), from the robust solution. Restarted from the generic start when chi²_r > 4 or
   a step is more than 3 sd from its prior, the lower cost kept. With the options of fit.x
   (above); diag: what each stage reached. */
function fitPeaksOnce(t, y, win, fit){
  const X = fit.x || {};
  if (!fit.maskGlitches){ const r = fitOnce(t, y, win, fit); r.excluded = []; r.nfevTotal = r.nfev; r.restarted = false; r.restartWon = false; return r; }
  let r0 = fitOnce(t, y, win, fit, { loss: fit.robustLoss, hold: !!X.continuation }), nfev0 = r0.nfev;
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
  let r = fitOnce(t, y, win, fit, { excluded, p0: r0.p });
  let nfevTotal = nfev0 + r.nfev, restarted = false, restartWon = false, won = 'robust';
  const diag = { robustNfev: nfev0, robustStatus: r0.status, robustP: r0.p, firstCost: r.cost, firstChi2r: r.chi2r, firstP: r.p, firstNfev: r.nfev, firstStatus: r.status };
  const big = win.peaks.map((_, k)=> !X.gate || Math.abs(r.p[NP*k])/(r.noise*Math.exp(r.p[NP*k + 2])*SQ2PI) >= X.gate);
  if (X.starts && big.some(Boolean)){
    const generic = windowProblem(t, y, win, fit, excluded).x0, prior = Float64Array.from(generic), mirror = Float64Array.from(generic);
    win.peaks.forEach((_, k)=>{ for (let i = 0; i < NPR; i++) prior[NP*k + 2 + i] = PRIOR_MEAN[i]; if (big[k]) mirror[NP*k + 3] = -generic[NP*k + 3]; });
    const swapped = p =>{
      const q = Float64Array.from(p);
      let any = false;
      win.peaks.forEach((_, k)=>{ const o = NP*k, fc = p[o + 4]; if (fc >= 0.1 && fc <= 0.9){ any = true; q[o + 1] = p[o + 1] + p[o + 3]*Math.exp(p[o + 2]); q[o + 3] = -p[o + 3]; q[o + 4] = 1 - fc; } });
      return any ? q : null;
    };
    const escaped = (p, dm, gas)=>{
      const q = Float64Array.from(p);
      let any = false;
      win.peaks.forEach((pk, k)=>{ const o = NP*k; if (p[o + 4] < 0.05 && big[k] && (pk.gas || !gas)){ any = true; q[o + 3] = dm; q[o + 4] = 0.15; } });
      return any ? q : null;
    };
    const startOf = s => s === 'generic' ? null : s === 'prior' ? prior : s === 'mirror' ? mirror : s === 'swap' ? swapped(r.p)
      : escaped(r.p, s.endsWith('M') ? -1.5 : 1.5, s.startsWith('gas'));
    diag.starts = {};
    for (const s of X.starts){
      if (s === 'robust') continue;
      const p0 = startOf(s);
      if (s !== 'generic' && !p0) continue;
      const c = fitOnce(t, y, win, fit, { excluded, p0 });
      nfevTotal += c.nfev; diag.starts[s] = c.cost;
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
  if (X.polish){
    const rp = fitOnce(t, y, win, fit, { excluded, p0: r.p, tight: true });
    nfevTotal += rp.nfev; diag.polishGain = r.cost - rp.cost; diag.polishNfev = rp.nfev;
    if (rp.cost <= r.cost) r = rp;
  }
  diag.won = won;
  r.excluded = excluded; r.nfevTotal = nfevTotal; r.restarted = restarted; r.restartWon = restartWon; r.diag = diag;
  return r;
}
/* The two passes, and with fit.x.s310Sign 'held' a window whose system peaks come out negative
   fitted again without them, put back at area 0 (their shape the free fit's), everything else
   that refit's; with 'rebound', fitted again with their areas ≥ 0 by the bound. */
export function fitPeaks(t, y, win, fitIn){
  const fit = fitDefaults(fitIn), r = fitPeaksOnce(t, y, win, fit), sign = (fit.x || {}).s310Sign;
  const neg = win.peaks.map((pk, k)=> !pk.gas && r.areas[k] < 0);
  if ((sign !== 'held' && sign !== 'rebound') || !neg.some(Boolean)) return r;
  if (sign === 'rebound'){
    const b = fitPeaksOnce(t, y, win, { ...fit, x: { ...fit.x, s310Sign: 'bound' } });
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

