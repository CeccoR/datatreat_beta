/* Round 4: a window fitted with every peak's shape fixed from the Calibration standards.
   The shapes are templates: each standard's fitted unit-area peak, aligned on its apex, the
   point-by-point median over the standards. The model is the H2, O2 and S310 templates, each
   shifted to its apex, plus the step (its width fixed, its centre free) and a straight
   baseline. For given apexes and step centre, the areas, the step's height and the baseline are
   linear (one small least-squares solve); the four places are found by scans refined by
   parabolas (variable projection), with no other parameter, no start and no restart. */
import { physical, peakShape, step, findSpikes, integrateChromatogram, DEFAULT_METHOD } from '../../../gc-tcd.js';

const H = 0.01, X0 = -15, X1 = 40;            // the templates' grid: 0.01 s, 15 s before the apex to 40 s after
const NX = Math.round((X1 - X0)/H) + 1;

// A fitted peak's unit-area curve on the template grid, its apex at 0.
export function curveOf(p, k){
  const ph = physical(p, 8*k), fine = Array.from({ length: 4001 }, (_, i)=> ph.mu - 5 + i*0.005);
  const v = peakShape(fine, { ...ph, A: 1 });
  let a = 0; for (let i = 1; i < v.length; i++) if (v[i] > v[a]) a = i;
  const apex = fine[a];
  return { apex, mu: ph.mu, y: peakShape(Array.from({ length: NX }, (_, i)=> apex + X0 + i*H), { ...ph, A: 1 }) };
}
// The point-by-point median of curves, normalised to unit area.
export function template(curves){
  const y = new Float64Array(NX);
  for (let i = 0; i < NX; i++){ const v = curves.map(c=> c.y[i]).sort((a, b)=> a - b), n = v.length; y[i] = n % 2 ? v[n >> 1] : (v[n/2 - 1] + v[n/2])/2; }
  const s = y.reduce((a, v)=> a + v, 0)*H;
  return Array.from(y, v=> v/s);
}
// A template at times t, its apex at `apex` (linear interpolation; 0 outside its grid).
function at(tpl, t, apex, out){
  for (let i = 0; i < t.length; i++){
    const x = (t[i] - apex - X0)/H, j = Math.floor(x);
    out[i] = j < 0 || j >= NX - 1 ? 0 : tpl[j] + (tpl[j + 1] - tpl[j])*(x - j);
  }
  return out;
}

const noiseOf = y =>{ const d = []; for (let i = 1; i < y.length; i++) d.push(y[i] - y[i - 1]); const m = med(d); return 1.4826*med(d.map(v=> Math.abs(v - m)))/Math.SQRT2; };
function med(a){ const s = Float64Array.from(a).sort(), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n/2 - 1] + s[n/2])/2) : NaN; }

/* The fixed-shape fit of window `win` (DEFAULT_METHOD's by default) on t, y. tpl: { H2, O2,
   S310 } templates, stepWidth. → { areas: { H2, O2, S310 }, apex, step: { h, t0 }, chi2r,
   noise, ssr, n, res, t, model, parts, ms } */
export function fixedFit(t0, y0, tpl, { win = DEFAULT_METHOD.windows[0], range = 1.5, rounds = 3 } = {}){
  const T1 = performance.now();
  const idx = []; for (let i = 0; i < t0.length; i++) if (t0[i] >= win.from && t0[i] <= win.to && Number.isFinite(y0[i])) idx.push(i);
  let t = idx.map(i=> t0[i]), y = idx.map(i=> y0[i]);
  const noise = Math.max(noiseOf(y), 1e-6);
  const sp = findSpikes(y, noise, { threshold: 10, fraction: 0.25, rounds: 6 });
  const keep = y.map((_, i)=> i).filter(i=> !sp[i]);
  t = keep.map(i=> t[i]); y = keep.map(i=> y[i]);
  const n = t.length, tc = t.reduce((a, v)=> a + v, 0)/n, names = ['H2', 'O2', 'S310'];
  const nominal = win.peaks.map(p=> p.t), st = win.steps[0];
  const cols = Array.from({ length: 6 }, ()=> new Float64Array(n));
  cols[4].fill(1); for (let i = 0; i < n; i++) cols[5][i] = t[i] - tc;
  const place = [...nominal, st.prior ? st.prior.t0 : (st.from + st.to)/2];   // H2, O2, S310 apexes; the step's centre
  const build = q =>{
    for (let k = 0; k < 3; k++) at(tpl[names[k]], t, q[k], cols[k]);
    for (let i = 0; i < n; i++) cols[3][i] = step(t[i], 1, q[3], tpl.stepWidth);
  };
  // least squares on the 6 columns (normal equations, Gauss–Jordan): → { c, ssr }
  const solve = ()=>{
    const G = Array.from({ length: 6 }, ()=> new Float64Array(7));
    for (let a = 0; a < 6; a++){ for (let b = a; b < 6; b++){ let s = 0; const ca = cols[a], cb = cols[b]; for (let i = 0; i < n; i++) s += ca[i]*cb[i]; G[a][b] = G[b][a] = s; } let s = 0; for (let i = 0; i < n; i++) s += cols[a][i]*y[i]; G[a][6] = s; }
    for (let c = 0; c < 6; c++){ let p = c; for (let r = c + 1; r < 6; r++) if (Math.abs(G[r][c]) > Math.abs(G[p][c])) p = r; [G[c], G[p]] = [G[p], G[c]];
      const d = G[c][c] || 1e-300; for (let j = c; j < 7; j++) G[c][j] /= d; for (let r = 0; r < 6; r++) if (r !== c){ const m = G[r][c]; if (m) for (let j = c; j < 7; j++) G[r][j] -= m*G[c][j]; } }
    const c = G.map(r=> r[6]); let ssr = 0;
    for (let i = 0; i < n; i++){ let m = 0; for (let a = 0; a < 6; a++) m += c[a]*cols[a][i]; ssr += (y[i] - m)**2; }
    return { c, ssr };
  };
  const ssrAt = q =>{ build(q); return solve().ssr; };
  const q = place.slice();
  for (let r = 0; r < rounds; r++) for (let k = 0; k < 4; k++){
    const half = r === 0 ? (k < 3 ? range : 1.5) : 0.3, h = r === 0 ? 0.05 : 0.02;
    let best = q[k], bs = Infinity;
    for (let v = q[k] - half; v <= q[k] + half + 1e-9; v += h){ const qq = q.slice(); qq[k] = v; const s = ssrAt(qq); if (s < bs){ bs = s; best = v; } }
    // a parabola through the best and its neighbours
    const sm = ssrAt(Object.assign(q.slice(), { [k]: best - h })), sp2 = ssrAt(Object.assign(q.slice(), { [k]: best + h })), den = sm - 2*bs + sp2;
    q[k] = den > 0 ? best + 0.5*h*(sm - sp2)/den : best;
    if (k < 3) q[k] = Math.min(nominal[k] + range, Math.max(nominal[k] - range, q[k]));
  }
  build(q);
  const { c, ssr } = solve();
  const model = new Float64Array(n), res = new Float64Array(n), parts = [0, 1, 2].map(()=> new Float64Array(n));
  for (let i = 0; i < n; i++){ let m = 0; for (let a = 0; a < 6; a++) m += c[a]*cols[a][i]; model[i] = m; res[i] = y[i] - m; for (let k = 0; k < 3; k++) parts[k][i] = c[k]*cols[k][i]; }
  return { areas: { H2: c[0], O2: c[1], S310: c[2] }, apex: q.slice(0, 3), step: { h: c[3], t0: q[3] }, noise, ssr, n, chi2r: ssr/n/noise**2, res, t, model, parts, tc, ms: performance.now() - T1 };
}

/* The drift check: near each clear gas peak (fixed area ≥ `minArea`), the residual fitted by
   the peak's own first changes of shape: a shift, a widening and a change of curvature (the
   template's first derivative, x times it, its second derivative, each times the area). Q is
   the fall of the residual's sum of squares there over the noise variance, per added column:
   small where the template fits, large where the peak's shape has moved (a significance);
   <gas>delta the root of that fall over the peak's own sum of squares there: the shape's error
   as a share of the peak (a size, whatever the peak's height). */
export function driftQ(fit, tpl, { minArea = 300, half = [-3, 8] } = {}){
  const out = {};
  for (const [k, g] of [[0, 'H2'], [1, 'O2']]){
    const A = fit.areas[g];
    if (!(A >= minArea)) { out[g] = NaN; continue; }
    const apex = fit.apex[k], sel = fit.t.map((v, i)=> v - apex >= half[0] && v - apex <= half[1] ? i : -1).filter(i=> i >= 0);
    const tt = sel.map(i=> fit.t[i]), r = sel.map(i=> fit.res[i]), m = tt.length, d = 0.02;
    const f = x => at(tpl[g], tt.map(v=> v + x), apex, new Float64Array(m));
    const f0 = f(0), fp = f(d), fm = f(-d);
    const D1 = f0.map((_, i)=> A*(fp[i] - fm[i])/(2*d)), D2 = f0.map((_, i)=> A*(fp[i] - 2*f0[i] + fm[i])/(d*d)), W = f0.map((_, i)=> (tt[i] - apex)*D1[i]);
    const X = [D1, W, D2, new Float64Array(m).fill(1)];
    // least squares of r on X: the fall of the sum of squares
    const k2 = X.length, G = Array.from({ length: k2 }, ()=> new Float64Array(k2 + 1));
    for (let a = 0; a < k2; a++){ for (let b = 0; b < k2; b++){ let s = 0; for (let i = 0; i < m; i++) s += X[a][i]*X[b][i]; G[a][b] = s; } let s = 0; for (let i = 0; i < m; i++) s += X[a][i]*r[i]; G[a][k2] = s; }
    for (let c = 0; c < k2; c++){ let p = c; for (let q = c + 1; q < k2; q++) if (Math.abs(G[q][c]) > Math.abs(G[p][c])) p = q; [G[c], G[p]] = [G[p], G[c]]; const dd = G[c][c] || 1e-300; for (let j = c; j <= k2; j++) G[c][j] /= dd; for (let q = 0; q < k2; q++) if (q !== c){ const mm = G[q][c]; for (let j = c; j <= k2; j++) G[q][j] -= mm*G[c][j]; } }
    const coef = G.map(row=> row[k2]);
    let s0 = 0, s1 = 0, pp = 0; for (let i = 0; i < m; i++){ s0 += r[i]*r[i]; let e = r[i]; for (let a = 0; a < k2; a++) e -= coef[a]*X[a][i]; s1 += e*e; pp += (A*f0[i])**2; }
    // Q: the fall over the noise variance, per added column; delta: the shape's error as a share of the peak (its norm)
    out[g] = (s0 - s1)/fit.noise**2/(k2 - 1);
    out[g + 'delta'] = Math.sqrt(Math.max(0, s0 - s1)/pp);
  }
  return out;
}

/* The standards' templates: H2's from the standards of H2 (H2 area ≥ minH2), O2's from the O2
   standards within [o2Lo, o2Hi] area, S310's from every standard, the step's width their median. */
export function templatesFrom(t, cols, { minH2 = 3000, o2Lo = 1000, o2Hi = 20000 } = {}){
  const fits = cols.map(y=> integrateChromatogram(t, y).windows[0]).filter(w=> w.p);
  const pick = (k, f)=> fits.filter(f).map(w=> curveOf(w.p, k));
  const H2 = pick(0, w=> w.peaks[0].area >= minH2), O2 = pick(1, w=> w.peaks[1].area >= o2Lo && w.peaks[1].area <= o2Hi), S = pick(2, ()=> true);
  return { H2: template(H2), O2: template(O2), S310: template(S), stepWidth: med(fits.map(w=> Math.exp(w.p[26]))), n: { H2: H2.length, O2: O2.length, S310: S.length } };
}
