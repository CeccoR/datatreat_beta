/* research/gc-starts: the analytic start (fit.x.cs). Not a module: engine.mjs splices this text into
   gc-fragile's engine (gc-tcd.js v626 with fit-core.part.js) before windowProblem, which calls
   analyticStart where it makes the generic start (no start vector given), before the nudge.

   A peak is started from its raw shape when its height over the start's baseline is at least
   gate × the window's noise (diffNoise, the engine's) and its six crossings are found; any other
   peak keeps the generic start (μ = apex − 0.3 s, A = 2 × the apex's height over the window's
   first points, START's shape), the same for every fit: the chromatogram's, its noise fits' and
   its refits'. A window with no such peak keeps the generic start whole.
   - The baseline and the steps (window): each step at its prior's h and t0 (the method's width),
     the baseline the line through the medians of the window's first and last 2 s less the steps.
   - The descriptors (csDescribe): on the window less that baseline and those steps, the apex
     (the largest point within apexSearch of the peak's time, refined by the parabola through its
     neighbours: ta, H) and the distances from ta to the crossings of 50 %, 25 % and 10 % of H on
     each side (L50, R50, …), linear between the points.
   - The relations (CS_MAPS, calibrated by family.mjs on the shape family itself, σ = 1): for a
     unit shape of a class (its slots 3 and 4, for today's shape dm and fc, and its second tail,
     lr2 and w2: their priors' means, or START's for the classes …S), lr1, ln(W50/σ), the
     apex's offset (ta − μ)/σ and ln(H·σ/A) are polynomials in the asymmetry a = ln(R10/L10)
     (Foley and Dorsey's construction for the EMG, carried to today's shape). So τ1 comes from
     the asymmetry, σ from the half-height width, μ from the apex and A from the height, each in
     closed form.
   - The class: the second Gaussian on the left (L: dm −1.5, fc 0.15) where the front is wider
     at 10 % than the shape without a left component draws it for the same asymmetry
     (e = ln(L10/L50) − front(a), the EMG's front) by more than eMin and k times e's own error
     (the crossings' jitter, the noise over the data's slope there, the noise taken as twice
     diffNoise: the detector's correlated noise); else START's (R: dm 0.9, fc 0.2).
   - Overlaps (peel): the peaks taken from the highest apex down, each one's start curve taken
     from the data before the next one is described (S310 on O₂'s tail in the large standards).
   Options (fit.x.cs): gate (20), sysGate (a system peak's, gate's by default), right ('R' |
   'R15': the class where the front shows no left component; R15 dm 1.5, fc 0.15), tails ('prior'
   | 'start': the second tail of the classes at the priors' means or at START's), eMin (0.03), k
   (2), peel (false), window (true: the baseline and the steps as above; 'steps', 'base': one of
   them, the other the generic start's; false: both the generic start's), peaks ('all' | 'gas':
   S310 kept generic), keepScale (true: the areas' x_scale from the generic start's, as the
   engine's; false: from the analytic start's).
   A peak of another kind (gc-fragile's shapes) with its own class in CS_MAPS (the sawtooth, psaw:
   W/σ and ρ at their priors' means; the two-slope pulses p2c and p2d: W/σ 3, the joint at 0.5, q0
   and q2 at their kinds' start; the truncated exponential, pte: τp/σ 1, W/σ 4) takes the same relations from its
   own unit shape, with no choice of side; a kind without one keeps the generic start. */
const CS_MAPS = {front: [0.6018707,-0.094218072,0.091318171,-0.094299644,0.03413939], R: {s3: 0.9, s4: 0.2, lr2: 1.3862944, w2: 0.07, lo: 0.12518966, hi: 1.0262707, lr1: [-2.1539622,12.110587,-24.838152,25.538529,-9.6061838], s: [0.85917914,1.0678655,-1.3960154,1.4911428,-0.52964422], o: [0.11238163,3.8464127,-6.9076175,6.943198,-2.5793088], h: [-0.95527382,-1.0973181,1.1994804,-1.3263116,0.48263493]}, R15: {s3: 1.5, s4: 0.15, lr2: 1.3862944, w2: 0.07, lo: 0.23983745, hi: 1.0264198, lr1: [-5.1482945,28.917951,-60.432375,58.518174,-20.806981], s: [0.57985431,2.6673339,-4.5630066,4.3376058,-1.484092], o: [-0.9488477,9.3418899,-18.242977,17.409198,-6.1262054], h: [-0.71054982,-2.4485863,3.8972262,-3.7691922,1.3021723]}, L: {s3: -1.5, s4: 0.15, lr2: 1.3862944, w2: 0.07, lo: -0.076653566, hi: 0.92985645, lr1: [-0.61754087,4.2922801,-8.2585499,10.613746,-4.9419535], s: [1.038646,0.49811893,-0.27193289,0.48915212,-0.20238884], o: [0.36895272,1.457865,-2.0382411,2.5143621,-1.1499561], h: [-1.1582778,-0.56943256,0.16641676,-0.3846613,0.1698039]}, RS: {s3: 0.9, s4: 0.2, lr2: 0.40546511, w2: 0.15, lo: 0.17959261, hi: 1.0328489, lr1: [-3.0831573,16.958731,-34.702028,34.381232,-12.508732], s: [0.80503813,1.3280245,-1.8934373,1.9337551,-0.6768923], o: [-0.13431916,5.1369741,-9.4742162,9.2093074,-3.3168445], h: [-0.8945889,-1.3474081,1.6829645,-1.7702284,0.63460294]}, LS: {s3: -1.5, s4: 0.15, lr2: 0.40546511, w2: 0.15, lo: -0.016799493, hi: 0.93699036, lr1: [-0.89471178,5.7490249,-11.671695,14.235443,-6.3381234], s: [1.0246041,0.55908593,-0.38662213,0.6102222,-0.2520309], o: [0.30633691,1.8029865,-2.8019746,3.2959095,-1.445995], h: [-1.1370359,-0.62164082,0.25882222,-0.49040673,0.2162936]}, psaw: {s3: 1.0986123, s4: 0.5, lr2: 1.3862944, w2: 0.07, lo: 0.073451472, hi: 0.93584847, lr1: [-1.6475119,10.887728,-25.097322,29.410657,-12.526075], s: [1.0153031,0.87758542,-1.1449188,1.4045275,-0.55916254], o: [0.12557723,3.7096858,-7.2896853,8.3034483,-3.4843815], h: [-1.1073239,-0.93659781,0.99031451,-1.2642527,0.51686793]}, p2c: {s3: 1.0986123, s4: 0.5, lr2: 1.3862944, w2: 0.07, lo: 0.064264286, hi: 0.86213653, lr1: [-1.6383909,12.604974,-32.989329,42.769481,-20.028947], s: [1.127846,0.87241545,-1.3039558,1.7491405,-0.76862085], o: [0.11803698,4.6622446,-10.48537,13.193827,-6.0862554], h: [-1.2066885,-0.97210285,1.2233417,-1.6871669,0.75984742]}, p2d: {s3: 1.0986123, s4: 0.5, lr2: 1.3862944, w2: 0.07, lo: 0.081545818, hi: 0.90616738, lr1: [-1.8070907,12.637466,-30.79745,37.269732,-16.363308], s: [1.0523958,0.94522188,-1.3670563,1.7043276,-0.702813], o: [-0.14763225,4.4519847,-9.3742296,11.033188,-4.7739261], h: [-1.1380105,-1.0151969,1.2279487,-1.5793527,0.66658437]}, pte: {s3: 0, s4: 1.3862943611198906, lr2: 1.3862944, w2: 0.07, lo: 0.32304078, hi: 0.97090873, lr1: [-13.305319,77.86579,-169.1545,164.60233,-59.033088], s: [-0.079681272,6.9286581,-13.60739,12.93613,-4.5311512], o: [-3.4359649,27.564555,-57.787157,55.595642,-19.773195], h: [-0.14717736,-6.1171639,11.684692,-11.162674,3.9147744]}};
export const csMaps = ()=> CS_MAPS, csKind = kind => KIND[kind];
/* The unit shape of a class (σ = 1, μ = 0, A = 1: a peak of kind `kind`, its slots 3 and 4 s3, s4,
   lr1, lr2 and w2; a two-slope pulse's heights q0, q2 at its kind's start) on the points t:
   family.mjs's calibration curves. */
export function csUnit(t, kind, s3, s4, lr1, lr2, w2){
  const n = t.length, K = KIND[kind], q = [1, 0, 0, s3, s4, lr1, lr2, w2, ...(K && K.start.length > 6 ? K.start.slice(6) : [])], F = new Float64Array(n);
  return kind === 'mix' ? peakInto(F, t, n, 1, physical(q)) : SHAPES[kind](F, null, t, n, q, 0, (TERMS[kind] || termsOf)(n));
}
// a polynomial's value at a (coefficients from the constant term up)
const horner = (c, a)=>{ let v = 0; for (let i = c.length - 1; i >= 0; i--) v = v*a + c[i]; return v; };
const CS_Q = [[50, 0.5], [25, 0.25], [10, 0.1]];
/* A peak's raw descriptors on the points t, z, its apex at sample ia: { ta, H, L50, R50, L25, R25,
   L10, R10, and each crossing's slope sL50 … sR10 }, or null (the apex at an end, H ≤ 0, a crossing
   not found). */
export function csDescribe(t, z, ia){
  const n = t.length;
  if (ia <= 0 || ia >= n - 1) return null;
  const t0 = t[ia - 1], t1 = t[ia], t2 = t[ia + 1], d1 = (z[ia] - z[ia - 1])/(t1 - t0), c = ((z[ia + 1] - z[ia])/(t2 - t1) - d1)/(t2 - t0);
  const ta = c < 0 ? Math.min(Math.max(0.5*(t0 + t1) - 0.5*d1/c, t0), t2) : t1, H = c < 0 ? z[ia - 1] + d1*(ta - t0) + c*(ta - t0)*(ta - t1) : z[ia];
  if (!(H > 0)) return null;
  const d = { ta, H };
  for (const [name, q] of CS_Q) for (const [side, dir] of [['L', -1], ['R', 1]]){
    const lv = q*H;
    let i = ia;
    while (i + dir >= 0 && i + dir < n && z[i + dir] >= lv) i += dir;
    if (i + dir < 0 || i + dir >= n) return null;
    const j = i + dir, dt = Math.abs(t[j] - t[i]);
    d[side + name] = Math.abs(t[i] + (t[j] - t[i])*(z[i] - lv)/(z[i] - z[j]) - ta);
    d[`s${side}${name}`] = (z[i] - z[j])/dt;
  }
  return d;
}
/* The analytic start: p0 the generic one (windowProblem's), the window's points tw, yw (tc their
   mean time), its noise, peaks, steps and nb baseline coefficients, fit its settings, S fit.x.cs,
   kinds the peaks' shape kinds. */
export function analyticStart(p0, tw, yw, tc, noise, peaks, stepsC, nb, fit, S, kinds){
  const N = tw.length, npk = peaks.length, iG = NP*npk, iB = iG + 3*stepsC.length, p = Array.from(p0), st = statsOf(FIT_STATS.ctx);
  const gate = S.gate ?? 20, sysGate = S.sysGate ?? gate, eMin = S.eMin ?? 0.03, k = S.k ?? 2;
  const steps = stepsC.map((sg, j)=> sg.prior ? [sg.prior.h, sg.prior.t0, Math.log(fit.step.width)] : p0.slice(iG + 3*j, iG + 3*j + 3));
  const stepAt = t => steps.reduce((s, [h, t0, lw])=> s + h/(1 + Math.exp(-(t - t0)/Math.exp(lw))), 0);
  const seg = (a, b)=>{ const v = []; for (let i = 0; i < N; i++) if (tw[i] >= a && tw[i] <= b) v.push(yw[i] - stepAt(tw[i])); return median(v); };
  const tL = tw[0] + 1, tR = tw[N - 1] - 1, yL = seg(tw[0], tw[0] + 2), slope = (seg(tw[N - 1] - 2, tw[N - 1]) - yL)/(tR - tL);
  const z = Float64Array.from(tw, (t, i)=> yw[i] - stepAt(t) - yL - slope*(t - tL));
  const apexOf = pk =>{ let ia = -1; for (let i = 0; i < N; i++) if (Math.abs(tw[i] - pk.t) < fit.apexSearch && (ia < 0 || z[i] > z[ia])) ia = i; return ia; };
  // the peaks that may take it; with peel, the highest apex first, each one's start curve taken from the data before the next is described
  const may = peaks.map((_, q)=> q).filter(q=> !(S.peaks === 'gas' && !peaks[q].gas) && (kinds[q] === 'mix' || CS_MAPS[kinds[q]]));
  const order = S.peel ? may.map(q=>{ const ia = apexOf(peaks[q]); return [q, ia < 0 ? -Infinity : z[ia]]; }).sort((u, v)=> v[1] - u[1]).map(u=> u[0]) : may;
  let any = false;
  for (const q of order){
    const pk = peaks[q], mix = kinds[q] === 'mix', ia = apexOf(pk), d = ia < 0 ? null : csDescribe(tw, z, ia);
    if (!d || !(d.H >= (pk.gas ? gate : sysGate)*noise)) continue;
    const a0 = Math.log(d.R10/d.L10), err = (L, s)=> 2*noise/(Math.abs(s)*L);
    const e = Math.log(d.L10/d.L50) - horner(CS_MAPS.front, a0), de = Math.hypot(err(d.L10, d.sL10), err(d.L50, d.sL50));
    const left = mix && e > Math.max(eMin, k*de), cls = mix ? (left ? 'L' : S.right || 'R') + (S.tails === 'start' ? 'S' : '') : kinds[q];
    const m = CS_MAPS[cls], a = Math.min(Math.max(a0, m.lo), m.hi);
    const sig = (d.L50 + d.R50)*Math.exp(-horner(m.s, a)), o = NP*q;
    p[o] = d.H*sig*Math.exp(-horner(m.h, a)); p[o + 1] = d.ta - sig*horner(m.o, a); p[o + 2] = Math.log(sig);
    p[o + 3] = m.s3; p[o + 4] = m.s4; p[o + 5] = horner(m.lr1, a); p[o + 6] = m.lr2; p[o + 7] = m.w2;
    any = true;
    (st.cs ||= new Array(npk).fill(0))[q]++;
    if (left) (st.csLeft ||= new Array(npk).fill(0))[q]++;
    if (FIT_STATS.ctx === 'noise' && pk.gas === FIT_STATS.absent) (st.csAbsent ||= new Array(npk).fill(0))[q]++;
    if (!S.peel) continue;
    const c = new Float64Array(N);
    if (mix) peakInto(c, tw, N, p[o], physical(p, o));
    else { SHAPES[kinds[q]](c, null, tw, N, p, o, (TERMS[kinds[q]] || termsOf)(N)); for (let i = 0; i < N; i++) c[i] *= p[o]; }
    for (let i = 0; i < N; i++) z[i] -= c[i];
  }
  if (!any || S.window === false) return p;
  if (S.window !== 'base') steps.forEach((v, j)=>{ for (let i = 0; i < 3; i++) p[iG + 3*j + i] = v[i]; });
  if (S.window === 'steps') return p;
  p[iB] = yL + slope*(tc - tL);
  if (nb > 1) p[iB + 1] = slope;
  return p;
}

