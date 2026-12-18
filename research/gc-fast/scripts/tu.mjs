/* Gate v2's criteria on the noise areas (T and U) and on the synthetic series with power (README
   "Gate v2"), shared by gate.mjs --v2 and power.mjs. A run is gate.mjs's: { tag, full (ref.mjs's
   full part), synth2 (its synth2-<k> parts, or null) }; the context: { files, items, R (the
   reference's run), hp, tight (hp2.mjs's references, by item), paths (the nulls on R's own noise
   pieces), samples (the nulls on other pieces: R-sc) }. Each criterion returns rows
   { name, ok (true, false, or null: not judged), line }, and each null's own value of its statistic
   in cal (its calibration, printed by gate.mjs --calib).
   - (dT) T and U against the high-precision reference on every run file and every standard: the RMS
     of (X − X*) / sd, X* from R's noise fits × m less the plan's own set, sd T's sampling sd at the
     plan's size (the standards': less their largest tenth, a standard's T being the largest of its 19
     noise areas, which one stuck noise fit moves by tens of sd); C's RMS no larger than R's by more
     than the nulls' largest difference beyond 1.96 of its se (the thresholds resampled: the RMS of
     a few dozen thresholds moves by several hundredths under any change of path).
   - (dS) signed and paired, threshold by threshold against R: the sign tests (two-sided) of
     ln(T_C/T_R), of the Harrell–Davis 95th percentile's ln ratio and of the top 10 %'s move over the
     run files' thresholds, and of T and HD over the standards', each p ≥ 0.01 (five tests: a
     family-wise 0.05); the mean ln(HD ratio), overall and by gas, no farther from 0 than the path
     nulls' largest |mean| beyond 1.96 of its se (the paired bootstrap, chromatograms resampled
     within their file).
   - (dF) the false-alarm rate: the share of R's high-precision noise areas (other pieces than the
     plan's) above each run-file threshold, C's mean excess over R's no larger than the path nulls'
     largest beyond 1.96 of its se (one-sided: a lower T detects more).
   - (dC) convergence: on the files with R's noise fits at ftol 1e−10 (the same pieces), the mean
     |ln(HD_X / HD_tight)| and |top 10 % move| of C no larger than R's by more than the path nulls'
     largest excess beyond 1.96 of its se.
   - (f2) the synthetic series with power (synth2.mjs): the blanks C detects and R does not against
     the other way (one-sided exact sign test, p ≥ 0.05), the smoothed false-detection rate (each
     series' T against its template's blank pool, C's own free fits) C − R no larger than the
     nulls' largest beyond 1.96 of its se, and the detections at 1–5 sd (no fewer: the one-sided
     sign test). */
import { fin, mean, sdOf, rms, verdictTU, rng, e, GASES } from './lib.mjs';
import { hdq } from '../../gc-fast-review/scripts/noise-lib.mjs';

// the sign tests' level: five of them (three on the run files' thresholds, two on the standards'), a family-wise 0.05
const GN = { h2: 'H₂', o2: 'O₂' }, NB = 200, Z95 = 1.96, ALPHA = 0.01;
// the RMS of v less its largest tenth (by |v|)
const trimmedRms = v =>{ const a = v.filter(fin).map(Math.abs).sort((x, y)=> x - y); return rms(a.slice(0, a.length - Math.floor(0.1*a.length))); };
const lnr = (a, b)=> fin(a) && fin(b) && a > 0 && b > 0 ? Math.log(a/b) : NaN;
const pct = v => fin(v) ? `${v >= 0 ? '+' : ''}${(100*v).toFixed(2)} %` : '—';
// exact binomial tail at ½: P(X ≥ k | n), and the two-sided sign test of k of n
const tail = (k, n)=>{ let p = 0; for (let i = k; i <= n; i++){ let c = 1; for (let u = 0; u < i; u++) c *= (n - u)/(u + 1); p += c/2**n; } return Math.min(1, p); };
export const sign2 = (dn, up)=> Math.min(1, 2*tail(Math.max(dn, up), dn + up));
const noise = (r, g)=> (r && r.gases && r.gases[g] && r.gases[g].noise) || [];

/* the thresholds: each run file's pooled one by gas (its chromatograms not on their own, R's plan's)
   and each standard's own by gas → [{ name, std, fi, g, qs }] */
export function thresholdsOf(files, items, R){
  const out = [];
  files.forEach((f, fi)=>{
    const qs = items.map((it, q)=> it.fi === fi ? q : -1).filter(q=> q >= 0);
    for (const g of GASES){
      if (f.std) qs.forEach(q=> out.push({ name: `std #${items[q].j + 1}`, std: true, fi, g, qs: [q] }));
      else out.push({ name: f.name.slice(0, 10), std: false, fi, g, qs: qs.filter(q=> !R.full.results[q].own) });
    }
  });
  return out;
}
// a run's pool at a threshold, by chromatogram
const poolOf = (run, th)=> th.qs.map(q=> noise(run.full.results[q], th.g));
// the reference's sets 1 … m − 1 of a chromatogram (hp: { mult, noise }), or null
const refSets = (h, g)=>{ if (!h) return null; const a = h.noise[g] || [], K = a.length/h.mult; return K > 0 ? a.slice(K) : null; };
// the top 10 % (of both runs' mean) of a pair of pools on the same pieces: the mean move of B over A in A's RMS; NaN where not paired
function topMove(A, B){
  const a = A.flat(), b = B.flat();
  if (a.length !== b.length || A.some((x, i)=> x.length !== B[i].length)) return NaN;
  const s = rms(a), ord = a.map((v, i)=> [(v + b[i])/2, i]).filter(([v])=> fin(v)).sort((x, y)=> y[0] - x[0]), n = Math.ceil(0.1*ord.length);
  return mean(ord.slice(0, n).map(([, i])=> (b[i] - a[i])/s));
}
// a paired bootstrap of chromatograms within a threshold: the picks (indices into its chromatograms), NB of them
const picksOf = (th, u)=> Array.from({ length: NB }, ()=> th.qs.map(()=> Math.floor(u()*th.qs.length)));
const pick = (P, ix)=> ix.map(i=> P[i]);

/* the runs' statistics at each threshold, against R: T, U, HD, their ln ratios, the top 10 %'s move, and the paired
   bootstrap's replicates of ln(HD ratio) and of T (for the se); hp: the reference's T*, U*, sd's and its pieces */
export function prepare(ctx, runs){
  const { R } = ctx, u = rng(20261218).u, TH = thresholdsOf(ctx.files, ctx.items, R);
  for (const th of TH){
    const PR = poolOf(R, th), aR = PR.flat();
    th.picks = picksOf(th, u);
    th.PR = PR;
    th.R = { ...verdictTU(aR), HD: hdq(aR) };
    th.bootR = th.picks.map(ix=>{ const a = pick(PR, ix).flat(); return { T: verdictTU(a).T, HD: hdq(a) }; });
    // the high-precision reference: every chromatogram of the threshold with its sets 1 … m − 1
    const sets = th.qs.map(q=> refSets(ctx.hp.get(q), th.g));
    if (sets.every(Boolean)){
      const H = sets.flat(), N = aR.length, v = verdictTU(H), z = rng(7 + th.fi);
      const sub = Array.from({ length: 400 }, ()=> verdictTU(Array.from({ length: N }, ()=> H[Math.floor(z.u()*H.length)])));
      th.hp = { H, T: v.T, U: v.U, sT: sdOf(sub.map(x=> x.T)), sU: sdOf(sub.map(x=> x.U)) };
    }
    const tight = th.qs.map(q=> ctx.tight.get(q) ? ctx.tight.get(q).noise[th.g] : null);
    if (tight.every(Boolean)) th.tight = { P: tight, HD: hdq(tight.flat()), boot: th.picks.map(ix=> hdq(pick(tight, ix).flat())) };
    th.runs = {};
    for (const run of runs){
      const P = poolOf(run, th), a = P.flat(), v = verdictTU(a), HD = hdq(a);
      th.runs[run.tag] = { P, T: v.T, U: v.U, HD, lnT: lnr(v.T, th.R.T), lnU: lnr(v.U, th.R.U), lnHD: lnr(HD, th.R.HD), top: topMove(PR, P),
        boot: th.picks.map((ix, b)=>{ const x = pick(P, ix).flat(); return { lnHD: lnr(hdq(x), th.bootR[b].HD), T: verdictTU(x).T }; }) };
    }
  }
  return TH;
}
// a run's noise pieces are R's own (a path perturbation, or a candidate) where few of them moved by more than their pool's RMS
export function pairedOf(R, run, items){
  let n = 0, m = 0;
  items.forEach((_, q)=> GASES.forEach(g=>{ const a = noise(R.full.results[q], g), b = noise(run.full.results[q], g), s = rms(a); if (a.length !== b.length || !(s > 0)) return; a.forEach((v, i)=>{ n++; m += Math.abs(b[i] - v) > s; }); }));
  return n > 0 && m/n < 0.2;
}

/* (dT): T and U against the high-precision reference, by family (run files, standards) */
export function critT(TH, C, nulls){
  const rows = [], cal = {};
  for (const [fam, std] of [['run files', false], ['standards', true]]){
    const L = TH.filter(th=> th.std === std && th.hp);
    if (!L.length){ rows.push({ name: `(dT) T and U against the hp, ${fam}`, ok: null, line: 'no reference' }); continue; }
    const err = (x, key)=> L.map(th=>{ const v = x === 'R' ? th.R : th.runs[x]; return (v[key] - th.hp[key])/th.hp[`s${key}`]; });
    const agg = v => std ? trimmedRms(v) : rms(v), st = (x, key)=>{ const v = err(x, key); return { rms: agg(v), mean: mean(v), v }; }, u = rng(std ? 41 : 43).u;
    const picks = Array.from({ length: 2*NB }, ()=> L.map(()=> Math.floor(u()*L.length)));
    const res = ['T', 'U'].map(key =>{
      const r = st('R', key), c = st(C, key), nl = nulls.map(n=> st(n, key)), se = sdOf(picks.map(ix=> agg(ix.map(i=> c.v[i])) - agg(ix.map(i=> r.v[i]))));
      nulls.forEach((n, i)=>{ (cal[n] ||= {})[`(dT) ${fam}: ${key} RMS, mean (R ${e(r.rms, 3)}, ${e(r.mean, 3)})`] = `${e(nl[i].rms, 3)}, ${e(nl[i].mean, 3)}`; });
      const tol = Math.max(0, ...nl.map(x=> Math.abs(x.rms - r.rms))), ok = c.rms - r.rms - Z95*se <= tol;
      return { ok, line: `${key}: RMS C ${e(c.rms, 3)} / R ${e(r.rms, 3)} (C − R ± se ${e(c.rms - r.rms, 3)} ± ${e(se, 3)}; tolerance ${e(tol, 3)})${ok ? '' : ' ✗'}, signed mean C ${e(c.mean, 3)} / R ${e(r.mean, 3)}` };
    });
    rows.push({ name: `(dT) T and U against the hp, ${fam}`, ok: res.every(x=> x.ok), line: `${L.length} thresholds, (X − X*) / sampling sd${std ? ', the RMS less the largest tenth' : ''}; ${res.map(x=> x.line).join('; ')}` });
  }
  return { rows, cal };
}

/* (dS): the signed paired shifts. paths: the path nulls (the tolerance of the mean); every null's own p is its calibration */
export function critS(TH, C, nulls, paths, paired){
  const rows = [], cal = {}, F = TH.filter(th=> !th.std), S = TH.filter(th=> th.std);
  const counts = (L, x, key)=>{ const v = L.map(th=> th.runs[x][key]).filter(fin); return [v.filter(d=> d < 0).length, v.filter(d=> d > 0).length]; };
  const signLine = (L, x, keys)=> keys.map(([key, label])=>{ const [dn, up] = counts(L, x, key); return { label, dn, up, p: sign2(dn, up) }; });
  // the run files: T, HD, the top 10 % (paired runs only)
  const keysF = [['lnT', 'T'], ['lnHD', 'HD'], ...(paired(C) ? [['top', 'top 10 %']] : [])];
  for (const n of nulls) (cal[n] ||= {})['(dS) run files: down/up (p) T; HD; top 10 %'] = signLine(F, n, [['lnT'], ['lnHD'], ...(paired(n) ? [['top']] : [])]).map(x=> `${x.dn}/${x.up} (${e(x.p, 2)})`).join('; ');
  const sf = signLine(F, C, keysF), [uDn, uUp] = counts(F, C, 'lnU');
  rows.push({ name: '(dS) signed shifts, run files: sign tests', ok: sf.every(x=> x.p >= ALPHA), line: `${F.length} thresholds, C against R, down / up (two-sided p ≥ ${ALPHA}): ${sf.map(x=> `${x.label} ${x.dn}/${x.up} (p ${e(x.p, 3)})${x.p >= ALPHA ? '' : ' ✗'}`).join(', ')}; U (information) ${uDn}/${uUp} (p ${e(sign2(uDn, uUp), 3)}), mean ln(U_C / U_R) ${pct(mean(F.map(th=> th.runs[C].lnU)))}` });
  // the mean ln(HD ratio), overall and by gas, with the paired bootstrap's se; the tolerance: the path nulls' largest |mean|
  const meanOf = (L, x)=>{ const m = mean(L.map(th=> th.runs[x].lnHD)), b = Array.from({ length: NB }, (_, i)=> mean(L.map(th=> th.runs[x].boot[i].lnHD))); return { m, se: sdOf(b) }; };
  const groups = [['all', F], ...GASES.map(g=> [GN[g], F.filter(th=> th.g === g)])];
  const mres = groups.map(([label, L])=>{
    const c = meanOf(L, C), tol = Math.max(0, ...paths.filter(n=> n !== C).map(n=> Math.abs(meanOf(L, n).m)));
    return { label, ...c, tol, ok: Math.abs(c.m) - Z95*c.se <= tol };
  });
  for (const n of nulls) (cal[n] ||= {})['(dS) mean ln(HD ratio): all; H₂; O₂ (± se)'] = groups.map(([, L])=>{ const v = meanOf(L, n); return `${pct(v.m)} ± ${pct(v.se).replace('+', '')}`; }).join('; ');
  rows.push({ name: '(dS) signed shifts, run files: mean HD ratio', ok: mres.every(x=> x.ok), line: `mean ln(HD_C / HD_R) ± se; PASS when |mean| − 1.96 se ≤ the path nulls' largest |mean|: ${mres.map(x=> `${x.label} ${pct(x.m)} ± ${pct(x.se).replace('+', '')} (tolerance ${pct(x.tol).replace('+', '')})${x.ok ? '' : ' ✗'}`).join(', ')}` });
  // the standards' own thresholds: T and HD
  const ss = signLine(S, C, [['lnT', 'T'], ['lnHD', 'HD']]);
  for (const n of nulls) (cal[n] ||= {})['(dS) standards: down/up (p) T; HD'] = signLine(S, n, [['lnT'], ['lnHD']]).map(x=> `${x.dn}/${x.up} (${e(x.p, 2)})`).join('; ');
  rows.push({ name: '(dS) signed shifts, standards: sign tests', ok: S.length ? ss.every(x=> x.p >= ALPHA) : null, line: `${S.length} thresholds (two-sided p ≥ ${ALPHA}): ${ss.map(x=> `${x.label} ${x.dn}/${x.up} (p ${e(x.p, 3)})${x.p >= ALPHA ? '' : ' ✗'}`).join(', ')}` });
  return { rows, cal };
}

/* (dF): the false-alarm rate of the run files' thresholds, on R's high-precision pieces */
export function critF(TH, C, nulls, paths){
  const cal = {}, L = TH.filter(th=> !th.std && th.hp), fa = (th, T)=> th.hp.H.filter(v=> v > T).length/th.hp.H.length;
  if (!L.length) return { rows: [{ name: '(dF) false-alarm rate', ok: null, line: 'no reference' }], cal };
  const exc = x =>{ const m = mean(L.map(th=> fa(th, th.runs[x].T) - fa(th, th.R.T))), b = Array.from({ length: NB }, (_, i)=> mean(L.map(th=> fa(th, th.runs[x].boot[i].T) - fa(th, th.bootR[i].T)))); return { m, se: sdOf(b) }; };
  const c = exc(C), tol = Math.max(0, ...paths.filter(n=> n !== C).map(n=> exc(n).m)), ok = c.m - Z95*c.se <= tol;
  for (const n of nulls){ const v = exc(n); (cal[n] ||= {})['(dF) false alarms: excess over R ± se (points)'] = `${e(100*v.m, 3)} ± ${e(100*v.se, 3)}`; }
  const rate = x => mean(L.map(th=> fa(th, x === 'R' ? th.R.T : th.runs[x].T)));
  return { rows: [{ name: '(dF) false-alarm rate, run files', ok, line: `${L.length} thresholds; R's high-precision pieces above T: R ${e(100*rate('R'), 3)} %, C ${e(100*rate(C), 3)} %; C's excess ${e(100*c.m, 3)} ± ${e(100*c.se, 3)} points (one-sided; tolerance ${e(100*tol, 3)}: the path nulls' largest)${ok ? '' : ' ✗'}` }], cal };
}

/* (dC): against the converged noise fits (the tight reference, the same pieces) */
export function critC(TH, C, nulls, paths, paired){
  const cal = {}, L = TH.filter(th=> th.tight);
  if (!L.length) return { rows: [{ name: '(dC) converged noise fits', ok: null, line: 'no tight reference' }], cal };
  if (!paired(C)) return { rows: [{ name: '(dC) converged noise fits', ok: null, line: 'not on R\'s pieces' }], cal };
  /* per run: D = mean |ln(HD / HD_tight)|, Q = mean |top 10 % move against the tight| (in the tight pool's RMS), each with its
     paired bootstrap's replicates (the same picks for every run and the tight reference) */
  const memo = new Map(), stat = x =>{
    if (memo.has(x)) return memo.get(x);
    const P = th => x === 'R' ? th.PR : th.runs[x].P, perHD = L.map(th=> lnr(hdq(P(th).flat()), th.tight.HD));
    const v = { D: mean(perHD.map(Math.abs)), Q: mean(L.map(th=> Math.abs(topMove(th.tight.P, P(th))))), perHD,
      bD: Array.from({ length: NB }, (_, i)=> mean(L.map(th=> Math.abs(lnr(hdq(pick(P(th), th.picks[i]).flat()), th.tight.boot[i]))))),
      bQ: Array.from({ length: NB }, (_, i)=> mean(L.map(th=> Math.abs(topMove(pick(th.tight.P, th.picks[i]), pick(P(th), th.picks[i])))))) };
    memo.set(x, v);
    return v;
  };
  const r = stat('R'), ex = x =>{ const s = stat(x); return { D: s.D - r.D, Q: s.Q - r.Q, seD: sdOf(s.bD.map((v, i)=> v - r.bD[i])), seQ: sdOf(s.bQ.map((v, i)=> v - r.bQ[i])) }; };
  const pn = paths.filter(n=> n !== C && paired(n)).map(ex), tD = Math.max(0, ...pn.map(x=> x.D)), tQ = Math.max(0, ...pn.map(x=> x.Q));
  for (const n of nulls.filter(paired)){ const v = ex(n); (cal[n] ||= {})['(dC) excess over R ± se: mean |ln HD/HD_tight|; |top 10 %|'] = `${pct(v.D)} ± ${pct(v.seD).replace('+', '')}; ${e(v.Q, 4)} ± ${e(v.seQ, 4)}`; }
  const c = stat(C), x = ex(C), okD = x.D - Z95*x.seD <= tD, okQ = x.Q - Z95*x.seQ <= tQ;
  return { rows: [{ name: '(dC) converged noise fits', ok: okD && okQ, line: `${L.length} thresholds (${[...new Set(L.map(th=> th.name))].join(', ')}); PASS when C − R − 1.96 se ≤ the path nulls' largest excess: mean |ln(HD / HD_tight)| C ${pct(c.D)} / R ${pct(r.D)} (C − R ${pct(x.D)} ± ${pct(x.seD).replace('+', '')}; tolerance ${pct(tD)})${okD ? '' : ' ✗'}, mean |top 10 % move| C ${e(c.Q, 4)} / R ${e(r.Q, 4)} (C − R ${e(x.Q, 4)} ± ${e(x.seQ, 4)}; tolerance ${e(tQ, 4)})${okQ ? '' : ' ✗'}; ln(HD / HD_tight) by threshold C / R: ${L.map((th, i)=> `${th.name} ${GN[th.g]} ${pct(c.perHD[i])} / ${pct(r.perHD[i])}`).join(', ')}` }], cal };
}

/* (f2): the synthetic series with power. runs: { tag: [synth2 parts by template] } */
export function critF2(S2, C, nulls){
  const cal = {}, rows = [], R = S2.R, X = S2[C];
  if (!R || !X || R.length !== X.length) return { rows: [{ name: '(f2) synthetic with power', ok: null, line: 'no synth2 part' }], cal };
  // each series and gas: the threshold, its rate on its template's blank pool (the run's own free fits)
  const rates = runParts => runParts.flatMap(p=> p.series.flatMap((s, si)=> GASES.map(g=>{
    const d = s.dec.find((x, i)=> x && s.test[i] === g && fin(x.T)), A = p.pool[g].filter(fin);
    return { key: `${p.k}:${si}:${g}`, g, rate: d ? A.filter(a=> a > d.T).length/A.length : NaN };
  })));
  const rR = rates(R), smooth = x =>{ const rX = rates(S2[x]), d = rX.map((v, i)=> v.rate - rR[i].rate), u = rng(31).u;
    const b = Array.from({ length: NB }, ()=> mean(d.map(()=> d[Math.floor(u()*d.length)]))); return { m: mean(d), se: sdOf(b), rR: mean(rR.map(v=> v.rate)), rX: mean(rX.map(v=> v.rate)) }; };
  // the chromatograms paired: the tested gas's decision by R and by x
  const pairs = x => R.flatMap((p, k)=> p.series.flatMap((s, si)=> s.test.map((g, i)=> ({ g, level: s.level[i], r: s.dec[i], c: S2[x][k].series[si].dec[i] })))).filter(v=> v.r && v.c);
  const disc = (P, lv)=>{ const L = P.filter(v=> lv(v.level)); return { n: L.length, b: L.filter(v=> v.c.det && !v.r.det).length, c: L.filter(v=> v.r.det && !v.c.det).length, dR: L.filter(v=> v.r.det).length, dC: L.filter(v=> v.c.det).length }; };
  for (const n of nulls.filter(n=> S2[n])){
    const P = pairs(n), s = smooth(n);
    (cal[n] ||= {})['(f2) blanks: C only / R only; rate C − R ± se; at 1–5 sd: R only / C only'] = `${disc(P, l=> l === 0).b}/${disc(P, l=> l === 0).c}; ${e(100*s.m, 3)} ± ${e(100*s.se, 3)} points; ${disc(P, l=> l > 0).c}/${disc(P, l=> l > 0).b}`;
  }
  const P = pairs(C), s = smooth(C), tol = Math.max(0, ...nulls.filter(n=> S2[n] && n !== C).map(n=> smooth(n).m));
  const bl = GASES.map(g=> ({ g, ...disc(P.filter(v=> v.g === g), l=> l === 0) })), pw = GASES.map(g=> ({ g, ...disc(P.filter(v=> v.g === g), l=> l > 0) }));
  const okB = bl.every(x=> tail(x.b, x.b + x.c) >= 0.05), okS = s.m - Z95*s.se <= tol, okP = pw.every(x=> tail(x.c, x.b + x.c) >= 0.05);
  rows.push({ name: '(f2) synthetic with power: false detections', ok: okB && okS,
    line: `${bl.map(x=> `${GN[x.g]} blanks ${x.n}: detected R ${x.dR}, C ${x.dC} (C only ${x.b}, R only ${x.c}: p ${e(tail(x.b, x.b + x.c), 3)})`).join('; ')}${okB ? '' : ' ✗'}; smoothed rate (blank pools) R ${e(100*s.rR, 3)} %, C ${e(100*s.rX, 3)} %, C − R ${e(100*s.m, 3)} ± ${e(100*s.se, 3)} points (one-sided; tolerance ${e(100*tol, 3)})${okS ? '' : ' ✗'}` });
  const lv = l => GASES.map(g=> `${GN[g]} ${disc(P.filter(v=> v.g === g), x=> x === l).dR}/${disc(P.filter(v=> v.g === g), x=> x === l).dC}`).join(', ');
  rows.push({ name: '(f2) synthetic with power: detections at 1–5 sd', ok: okP, line: `${pw.map(x=> `${GN[x.g]} ${x.n}: R only ${x.c}, C only ${x.b} (p ${e(tail(x.c, x.b + x.c), 3)})`).join('; ')}${okP ? '' : ' ✗'}; detected R/C at 1 sd ${lv(1)}; 2 sd ${lv(2)}; 3 sd ${lv(3)}; 5 sd ${lv(5)}` });
  return { rows, cal };
}
