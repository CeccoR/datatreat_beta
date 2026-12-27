/* =========================================================
   XRD PEAK WIDTHS — what the peaks' own widths say, before any model of the shape.
   For every reflection of a refined phase the peak is fitted alone: the pattern less
   everything else the Rietveld model puts there (the other reflections, of every
   phase, and the background) is fitted, over a window about the peak, with one
   pseudo-Voigt per line (Kα1 and Kα2, at the file's ratio and the Lorentz–polarisation
   factor of each line's θ, with the instrument's axial-divergence asymmetry) on a
   straight background — so a neighbour's tail does
   not widen it, and nothing else of the model enters. The fit is made in the sample's
   own widths, the instrument's (the standard's profile at that angle) convolved in as
   the engine does, and three tests read them:
   - Williamson–Hall: H·cosθ against 4·sinθ, H the corrected FWHM (not the integral
     breadth β; the size is read with K = 0.9, the FWHM's). An isotropic size gives a
     constant Kλ/D, a microstrain a slope ε: the points lie on one line. Points off it,
     by hkl, mean a broadening that depends on the direction: the crystallites' shape
     (or faults).
   - Orders: the same direction at two orders, (h k l) and (n·h n·k n·l). In
     Δd* = H·cosθ/λ a size broadens both alike (ratio 1), a strain in proportion to d*
     (ratio n), and planar faults by h·R modulo 1, which can leave an order sharp (ratio < 1).
   - Prediction: the same measurement on the model's own curve for each reflection,
     the isotropic model's and the free shape's: a model of the shape should give the
     widths it was not told.
   Pure functions on the engine's model (xrd-rietveld.js): the worker runs them after
   a refinement.
========================================================= */
import { calc, axialNodes, axialOf, axialOn, addLine, tch, lpFactor, HG2_FLOOR, K_SCHERRER } from './xrd-rietveld.js';
import { hklText as millerText, nelderMead } from './xrd-math.js';

const D2R = Math.PI/180;
// Overlapped (measureWidths): the others' share of a peak's intensity across its top past
// OVL_RIGHT; or a bias past OVL_WIDEN of the width's esd that the reflections of a phase
// whose isotropic model does not predict its widths can put on it. Past OVL_BIAS the esd is
// widened by that bias, in quadrature. OVL_OFF: the value of such a phase's overlapShare (to
// v428 the limit on those reflections' share), which now only marks it.
const OVL_RIGHT = 0.3, OVL_BIAS = 0.5, OVL_WIDEN = 2, OVL_OFF = 0.05;
// A peak found far broader or narrower than the model's is this reflection's only with its
// intensity within this factor of the model's (measureWidths): read right, the area comes
// out 0.73–1.37 times it (an unmodelled texture, r 0.5–0.7, spreads it to 0.2–34, but put
// no row past the width bounds).
const ID_INTENSITY = 3;

function instrumentAt(irf, th){
  const t = Math.tan(th), c = Math.cos(th);
  return { HG: Math.sqrt(Math.max(HG2_FLOOR, irf.U*t*t + irf.V*t + irf.W)), HL: Math.max(0, irf.X*t + irf.Y/c) };
}

/* The sample's FWHM from its Lorentzian hl and Gaussian u = h_G², by TCH; a width below 0
   (at most the instrument's: peakProfile) reflects the rise it gives: for u < 0,
   2·hl − TCH(√−u, hl), for hl < 0, 2·h_G − TCH(h_G, −hl), both, −TCH. Monotonic in each
   and continuous, so that noise about 0 averages out of it. */
function sampleFwhm(hl, u){
  const g = Math.sqrt(Math.abs(u)), T = tch(g, Math.abs(hl)).H;
  return u >= 0 ? (hl >= 0 ? T : 2*g - T) : hl >= 0 ? 2*hl - T : -T;
}
/* The whole peak's pseudo-Voigt for the sample's widths u, hl on the instrument's ins
   (HG, HL): TCH, the Gaussian widths in quadrature, the Lorentzian ones added. The
   sample's may go below 0 as far as the whole peak's do not: u + HG² ≥ 0 and
   hl + HL ≥ 0, the instrument's widths being a measurement too. Without a standard both
   are the whole peak's, not below 0. → { H, eta } or null. */
function peakProfile(u, hl, ins){
  const LT = hl + ins.HL, G2 = u + ins.HG*ins.HG;
  return LT >= 0 && G2 >= 0 ? tch(Math.sqrt(G2), LT) : null;
}

/* One peak's model on the window points xs: a pseudo-Voigt per line of the model (Kα1
   at c, Kα2 where its wavelength puts it), with the axial divergence A, its widths the
   instrument's at that angle (instAt) and the sample's on top as in the engine: the
   Lorentzian widths add, the Gaussian ones in quadrature (hl, and u = hg²), and the
   pseudo-Voigt follows by Thompson–Cox–Hastings. hl and u are Kα1's: a line of another
   wavelength at θ_j has them times tanθ_j/tanθ_1 (squared for u), as has any broadening
   of d* (Δ2θ = Δd*·λ/cosθ = Δd*·2d·tanθ, size and strain alike); taken as Kα1's (and
   the lines weighed by the file's ratio alone), the model's own peaks had read 0.26 %
   wide at 127° and 0.7 % at 146°, now within 0.2 % at any angle (synthetic SrTiO₃,
   rutile, ZnO, samples wider than the instrument, noise-free, to 146°). One as narrow
   as the instrument reads within 0.4 % (v425 0.8 %): the Kα2 is placed from c, the zero
   and displacement in it (0.12 % without them). Fitting the sample's widths directly
   (rather than a free H and η, corrected afterwards) needs no inversion of the
   pseudo-Voigt, keeps η where the widths put it, and lets a sample no broader than
   the instrument come out about zero. Nodes held at `held` (one count per line and
   member) when given, so that derivatives are not jumps of the quadrature. `members`:
   the reflections of one peak, each at its offset d from c with its share w of the
   intensity (the model's); one line shape fitted at c alone had read a peak of two
   reflections 0.15–0.2 FWHM apart 3–7 % wide (noise-free, eight structures). → { f,
   counts }, or null where the widths give no profile (peakProfile). */
const ONE = [{ d: 0, w: 1 }];
// (cAx: where the Soller model's nodes are drawn, the fit's starting centre: their shape
// moves with θ by far less than the profile does over a fit's range of c, and drawn at each
// trial c they were drawn anew at every step of the search, which took 8× as long.)
function peakShape(xs, c, hl, u, lines, A, instAt, held, members = ONE, cAx = c){
  const out = new Float64Array(xs.length), counts = [];
  const sol = !!A && typeof A === 'object';
  for (const M of members){
    const th1 = (c + M.d)/2*D2R, thA = sol ? (cAx + M.d)/2*D2R : th1;
    for (let j = 0; j < lines.length; j++){
      const L = lines[j], st = L.lam/lines[0].lam*Math.sin(th1);
      if (st >= 1) continue;
      const th = Math.asin(st), tt = 2*th/D2R, ins = instAt(th), r = j ? Math.tan(th)/Math.tan(th1) : 1;
      const pr = peakProfile(u*r*r, hl*r, ins);
      if (!pr) return null;
      const sA = sol ? L.lam/lines[0].lam*Math.sin(thA) : st, thN = sol ? (sA < 1 ? Math.asin(sA) : th) : th;
      const nodes = axialOn(A) ? axialNodes(thN, A, pr.H, held ? held[counts.length] : undefined) : null;
      counts.push(nodes ? nodes.n : 0);
      addLine(out, xs, tt, pr.H, pr.eta, L.w*M.w, nodes);
    }
  }
  return { f: out, counts };
}

/* The single-peak fit: nonlinear c and the sample's widths, hl (its Lorentzian FWHM) and
   u (its Gaussian FWHM squared), by Nelder–Mead (each trial with its linear amplitude and
   straight background solved exactly); then Gauss–Newton's covariance at the optimum,
   scaled by the fit's own χ²_ν. The sample's widths may go below 0 as far as the whole
   peak's stay at or above it (peakProfile): bounded at 0 themselves, noise could only
   push them up, and a purely Lorentzian sample read 1–7 % wide (z +0.3 to +0.6) with
   esds 1.2–1.5× too large.
   Two fits, as the data choose between them: the sample's broadening Lorentzian (u = 0,
   as the engine models it), and with its Gaussian part; Hs is their mean by their Akaike
   weights (u one parameter more, χ² in units of χ²_ν), its variance with the spread
   between them added (Burnham & Anderson's model averaging). With u always free, where
   the sample has no Gaussian part Hs = TCH(√u, hl) bends as √u wherever |u| passes about
   hl²/5, and its esds, read at the fit, missed its spread: the rows' z had sd 1.2–1.4 on
   samples 0.03–0.05° wide (the instrument's 0.038°), and on synthetic SrTiO₃ 0.02° wider
   than the instrument the Williamson–Hall test called 7 of 30 isotropic patterns
   anisotropic. Held at 0 always, a Gaussian part would read as a Lorentzian one.
   opts.wG: the Gaussian fit's weight, given (0 or 1: that fit alone), as the models'
   curves are read with the data's; opts.members: the peak's reflections (peakShape).
   Hs = sampleFwhm(hl, u) and the observed FWHM get their esds by secants over ± one esd
   of hl and u. → { c, hl, u, wG, Hs, HsEsd, HsMax, H, Hesd,
   Hinst, eta (observed), A, Aesd, chi2nu } or null. */
function fitPeak(xs, ys, ws, c0, H0, lines, Aasym, instAt, opts = {}){
  const n = xs.length, xm = (xs[0] + xs[n-1])/2;
  const linear = (f) => {
    const M = [[0,0,0],[0,0,0],[0,0,0]], b = [0,0,0];
    for (let i = 0; i < n; i++){
      const r = [f[i], 1, xs[i] - xm];
      for (let a = 0; a < 3; a++){ b[a] += ws[i]*r[a]*ys[i]; for (let d = 0; d < 3; d++) M[a][d] += ws[i]*r[a]*r[d]; }
    }
    const sol = solve(M, b);
    if (!sol) return null;
    let chi = 0;
    for (let i = 0; i < n; i++){ const r = ys[i] - (sol[0]*f[i] + sol[1] + sol[2]*(xs[i] - xm)); chi += ws[i]*r*r; }
    return { chi, sol };
  };
  const ins0 = instAt(c0/2*D2R), Hi = tch(ins0.HG, ins0.HL).H, mem = opts.members || ONE;
  const total = (c, hl, u) => peakProfile(u, hl, instAt(c/2*D2R));
  // The search stays on the peak: its centre within the expected width of the model's
  // position, its width within a factor 4 of the expected one (measureWidths widens the
  // window to a width found far from it, and leaves unread a peak whose centre is more
  // than half its width off).
  const evalAt = (c, hl, u) => {
    if (Math.abs(c - c0) > H0) return Infinity;
    const pr = total(c, hl, u);
    if (!pr || pr.H < 0.25*H0 || pr.H > 4*H0) return Infinity;
    const sh = peakShape(xs, c, hl, u, lines, Aasym, instAt, null, mem, c0), r = sh && linear(sh.f);
    return r && r.sol[0] > 0 ? r.chi : Infinity;
  };
  const ex = Math.max(H0 - Hi, 0.1*H0);
  const fitOf = gauss => {
    const S = gauss ? nelderMead(v=> evalAt(...v), [[c0, 0.8*ex, 0.09*ex*ex], [c0 + 0.15*H0, 0.8*ex, 0.09*ex*ex], [c0, 1.1*ex, 0.09*ex*ex], [c0, 0.8*ex, 0.36*ex*ex]], 500)
      : nelderMead(v=> evalAt(v[0], v[1], 0), [[c0, 0.8*ex], [c0 + 0.15*H0, 0.8*ex], [c0, 1.1*ex]], 500);
    if (!isFinite(S[0].f)) return null;
    const p0 = gauss ? S[0].v : [...S[0].v, 0], [c, hl, u] = p0, kk = gauss ? [0, 1, 2] : [0, 1];
    // Covariance: Jacobian of the full model (c, hl, u when fitted, amplitude, b0, b1),
    // nodes held; a one-sided difference where a step leaves the widths that give a profile.
    const base = peakShape(xs, c, hl, u, lines, Aasym, instAt, null, mem, c0), lin = base && linear(base.f);
    if (!lin) return null;
    const [Amp, b0, b1] = lin.sol, held = base.counts;
    const model = (cc, h2, u2) => { const sh = peakShape(xs, cc, h2, u2, lines, Aasym, instAt, held, mem, c0); return sh && sh.f; };
    // Steps of 10⁻⁴ of the expected width (squared for u): relative, at any width (a floor
    // of 10⁻⁸ °² had been a step of 1 % of u at H 0.001°). ×0.1 or ×10 move no width, and
    // leave the esds' coverage as it is (z rms 0.90–0.94 over 502 rows).
    const steps = [1e-4*H0, 1e-4*H0, 1e-4*H0*H0];
    const cols = kk.map(k=>{
      const pp = p0.slice(), pm = p0.slice();
      pp[k] += steps[k]; pm[k] -= steps[k];
      let fp = model(...pp), fm = model(...pm), dk = 2*steps[k];
      if (!fp){ fp = base.f; dk = steps[k]; }
      if (!fm){ fm = base.f; dk = steps[k]; }
      return Float64Array.from(fp, (v, i)=> Amp*(v - fm[i])/dk);
    });
    cols.push(base.f, Float64Array.from(xs, ()=> 1), Float64Array.from(xs, x=> x - xm));
    const m = cols.length, JtJ = Array.from({ length: m }, ()=> new Array(m).fill(0));
    for (let a = 0; a < m; a++) for (let b = a; b < m; b++){ let t = 0; for (let i = 0; i < n; i++) t += ws[i]*cols[a][i]*cols[b][i]; JtJ[a][b] = JtJ[b][a] = t; }
    const inv = invert(JtJ);
    const chi2nu = S[0].f/Math.max(1, n - m);
    // The covariance of c, hl and u (0 for a u held).
    const C = inv ? [0, 1, 2].map(a=> [0, 1, 2].map(b=> a < kk.length && b < kk.length ? inv[a][b]*chi2nu : 0)) : null;
    // Secant esds: the change of a width over ± one esd of hl and of u.
    const secant = (fn) => {
      if (!C) return null;
      return [1, 2].map(k=>{
        const s = Math.sqrt(Math.max(0, C[k][k])); if (!(s > 0)) return 0;
        const pp = p0.slice(), pm = p0.slice(); pp[k] += s; pm[k] -= s;
        let fp = fn(...pp), fm = fn(...pm), dk = 2*s;
        if (!Number.isFinite(fp)){ fp = fn(...p0); dk = s; }
        if (!Number.isFinite(fm)){ fm = fn(...p0); dk = s; }
        return (fp - fm)/dk;
      });
    };
    const sdOf = g => g ? Math.sqrt(Math.max(0, g[0]*g[0]*C[1][1] + 2*g[0]*g[1]*C[1][2] + g[1]*g[1]*C[2][2])) : NaN;
    const HsOf = (cc, h2, u2) => sampleFwhm(h2, u2), HtOf = (cc, h2, u2) => { const pr = total(cc, h2, u2); return pr ? pr.H : NaN; };
    // Whether the peak is broadened is the whole width's to say, against Hinst, the
    // instrument's alone: where both the sample's widths are about 0 Hs goes as ±√|u|,
    // its linear esd half its spread.
    const tot = total(c, hl, u), Hesd = sdOf(secant(HtOf)), insC = instAt(c/2*D2R), gHs = secant(HsOf);
    // What a change dy of the data on the window does to Hs, to first order: the
    // Gauss–Newton step from this optimum, (JᵀWJ)⁻¹JᵀW·dy, its hl and u through Hs's
    // gradient (measureWidths: what the neighbours' model error can do to the width).
    // Against fitting again with dy added (paired noisy draws): exact to 1 % where one fit
    // carries the weight; with the Akaike weights shared (0.35) 15–60 % over, as their own
    // change is left out; not linear past about one esd.
    const resp = inv && gHs ? dy => {
      const b = cols.map(col=> { let t = 0; for (let i = 0; i < n; i++) t += ws[i]*col[i]*dy[i]; return t; });
      let dh = 0, du = 0;
      for (let j = 0; j < m; j++){ dh += inv[1][j]*b[j]; if (gauss) du += inv[2][j]*b[j]; }
      return gHs[0]*dh + gHs[1]*du;
    } : null;
    return { c, hl, u, gauss, chi: S[0].f, Hs: sampleFwhm(hl, u), HsEsd: sdOf(gHs), H: tot.H, Hesd, Hinst: tch(insC.HG, insC.HL).H, ins: insC, eta: tot.eta,
             A: Amp, Aesd: inv ? Math.sqrt(Math.max(0, inv[kk.length][kk.length]*chi2nu)) : NaN, b0, b1, chi2nu, resp };
  };
  /* A peak not broadened gets its corrected FWHM as an upper limit, HsMax: the widest
     sample whose whole peak is no wider than 2 esd over the width found (over the
     instrument's when it came out below). The data tell its shape no better than its
     width, so the whole width is the fit's with the Gaussian part (with u = 0 a Gaussian
     sample's whole width reads low), and the sample whichever mix of Lorentzian and
     Gaussian gives the widest (widestSample). Taken along the covariance of hl and u
     instead, the limit lay under a Gaussian sample 0.01° wide (the instrument's 0.038°)
     in 59 of the 61 draws of 200 that read it as not broadened; now in 2. */
  const limit = (r, g = r) => ({ ...r, HsMax: g.Hesd > 0 ? widestSample(Math.max(g.H, g.Hinst) + 2*g.Hesd, g.ins) : NaN });
  const wG = Number.isFinite(opts.wG) ? opts.wG : NaN;
  const L = wG === 1 ? null : fitOf(false), G = wG === 0 ? null : fitOf(true);
  if (!L || !G) return L || G ? limit({ ...(L || G), wG: L ? 0 : 1 }) : null;
  // The two by their Akaike weights (u one parameter more), χ² read in units of χ²_ν.
  const w = Number.isFinite(wG) ? wG : 1/(1 + Math.exp(-((L.chi - G.chi)/G.chi2nu - 2)/2));
  const Hs = (1 - w)*L.Hs + w*G.Hs, best = w > 0.5 ? G : L;
  const resp = L.resp && G.resp ? dy => (1 - w)*L.resp(dy) + w*G.resp(dy) : null;
  return limit({ ...best, wG: w, Hs, HsEsd: Math.sqrt((1 - w)*(L.HsEsd**2 + (L.Hs - Hs)**2) + w*(G.HsEsd**2 + (G.Hs - Hs)**2)), resp }, G);
}
/* The widest sample a whole width Hup allows on the instrument's ins (HG, HL): along
   H(hl, u) = Hup, from all of it Gaussian to all of it Lorentzian, the largest
   TCH(√u, hl). A Gaussian adds in quadrature, so a rise of the whole width is a wider
   Gaussian sample than a Lorentzian one. */
function widestSample(Hup, ins){
  const Ht = (hl, u) => tch(Math.sqrt(u + ins.HG*ins.HG), hl + ins.HL).H;
  if (!(Hup > Ht(0, 0))) return 0;
  // f increasing from below Hup at 0: where it reaches Hup
  const reach = (f, hi) => { let a = 0, b = hi; while (f(b) < Hup) b *= 2; for (let i = 0; i < 60; i++){ const m = (a + b)/2; if (f(m) < Hup) a = m; else b = m; } return (a + b)/2; };
  const hlMax = reach(h => Ht(h, 0), Hup);
  let best = hlMax;
  for (let i = 0; i < 32; i++){ const hl = hlMax*i/32; best = Math.max(best, tch(Math.sqrt(reach(v => Ht(hl, v), Hup*Hup)), hl).H); }
  return best;
}

// A peak's hkl as the results write them (xrd-math; up to v479 a bar over a negative index).
function hklText(h, k, l){ return millerText([h, k, l]); }
function solve(M, b){
  const n = b.length, a = M.map((r, i)=> [...r, b[i]]);
  for (let i = 0; i < n; i++){
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r;
    if (!(Math.abs(a[p][i]) > 1e-300)) return null;
    [a[i], a[p]] = [a[p], a[i]];
    for (let r = 0; r < n; r++){ if (r === i) continue; const f = a[r][i]/a[i][i]; for (let c = i; c <= n; c++) a[r][c] -= f*a[i][c]; }
  }
  return a.map((r, i)=> r[n]/r[i]);
}
function invert(M){
  const n = M.length, out = [];
  for (let j = 0; j < n; j++){ const e = new Array(n).fill(0); e[j] = 1; const col = solve(M, e); if (!col) return null; out.push(col); }
  return M.map((_, i)=> out.map(col=> col[i]));
}

/* What an error of the other reflections' widths can do to one row's width: each other
   reflection whose curve reaches the window (its Kα1 and Kα2), widened by a relative 1 at
   its area — ∂/∂lnH of its pseudo-Voigt, times its sample's share of the width, (H −
   H_inst)/H, the instrument's being the standard's — and taken through the row's fit
   (fitPeak's resp, the fit's straight line included): the change of the row's Hs per unit
   relative error of that reflection's width, with its sign (a far tail's smooth curvature
   moves it little, a neighbour under its top much). ticks: the isotropic model's (calc);
   k, g: the row's phase index and group; top: its own curve's height. → [{ k, r, b }] (the
   reflection's phase index and index, b), or null where the fit gave no response. */
function neighbourErrors(model, ticks, k, g, xs, top, fit, instAt, lam){
  if (!fit.resp || !(top > 0)) return null;
  const out = [], n = xs.length, x0 = xs[0], x1 = xs[n-1], dy = new Float64Array(n);
  const gc = 2*Math.sqrt(Math.LN2/Math.PI);
  for (const t of ticks){
    if (t.pk === k && g.rs.has(t.r) || !(t.I > 0) || !(t.H > 0)) continue;
    const th1 = t.tt/2*D2R, ins = instAt(th1), fac = 1 - tch(ins.HG, ins.HL).H/t.H;
    if (!(fac > 0)) continue;
    const H = t.H, eta = t.eta, gk = 4*Math.LN2/(H*H), lk = 2/(Math.PI*H);
    let reach = false;
    dy.fill(0);
    for (const L of model.lines){
      const st = L.lam/lam*Math.sin(th1);
      if (st >= 1) continue;
      const th = Math.asin(st), c = t.tt + 2*(th - th1)/D2R, I = t.I*L.w*lpFactor(model, th)/lpFactor(model, th1);
      // Out of reach: its curve at the window's nearest point under 10⁻³ of the row's top.
      const dm = c < x0 ? x0 - c : c > x1 ? c - x1 : 0;
      if (I*(eta*lk/(1 + 4*dm*dm/(H*H)) + (1 - eta)*gc/H*Math.exp(-Math.min(700, gk*dm*dm))) < 1e-3*top) continue;
      reach = true;
      for (let i = 0; i < n; i++){
        const d = xs[i] - c, d2 = d*d, q = H*H + 4*d2;
        dy[i] += fac*I*(eta*2/Math.PI*H*(4*d2 - H*H)/(q*q) + (1 - eta)*gc/H*Math.exp(-gk*d2)*(2*gk*d2 - 1));
      }
    }
    if (reach) out.push({ k: t.pk, r: t.r, b: fit.resp(dy) });
  }
  return out;
}
/* A model's relative misfit beyond the esds, from rows [{ e, s }] (e = (W − W_model)/W_model,
   s its esd), skip left out: the τ of Paule and Mandel, Σ e²/(s² + τ²) = n (n, not n − 1:
   the model's widths are the expectation, no mean is fitted), 0 where the esds account for
   all of it (Σ e²/s² ≤ n, never where measureWidths' model test failed: its capped χ²
   exceeds n). Each row weighs as its own esd and τ allow; the plain rms of e² − s² (v429 at
   first) is the weakest rows' noise, and read 0 for 4 of 78 synthetic phases judged off
   (5000 counts, log-normal sizes) where τ reads 3–11 %, and 0 on the user's 33A without its
   (111) (τ 7 %). */
function scatter(rows, skip){
  let n = 0, top = 0;
  for (const o of rows) if (o !== skip){ n++; top += o.e*o.e; }
  if (!n) return NaN;
  const F = t2 => { let t = -n; for (const o of rows) if (o !== skip) t += o.e*o.e/(o.s*o.s + t2); return t; };
  if (!(F(0) > 0)) return 0;
  // F falls with τ², and F(Σe²/n) ≤ 0.
  let a = 0, b = top/n;
  for (let i = 0; i < 60; i++){ const m = (a + b)/2; if (F(m) > 0) a = m; else b = m; }
  return Math.sqrt((a + b)/2);
}

/* measureWidths(model, res, opts) → { lam, corrected, phases: [{ id, name, shaped,
   rows, overlapShare (OVL_OFF where the phase's isotropic model does not predict its
   widths read, else OVL_RIGHT), misfit (then their relative misfit beyond their esds,
   scatter's τ, else 0), wh,
   orders }] }, for the phases detected in res (opts.irf: the standard's
   profile, for the correction; opts.isoParams: the isotropic refinement's parameters
   when a free shape was refined after it; opts.shapeIds: the ids of the phases whose
   free shape was kept — shaped; opts.onProgress(done, total): after each peak; opts.keep:
   the reading kept on the model, model.widthsRead, for a reading made again, below). A row:
   { label, hkl, tt, H, Hesd, eta, Hs, HsEsd (corrected FWHM, °), HsMax (a flat row's
   upper limit of it), wG (the sample's Gaussian fit's weight), D, Desd (nm,
   Kλ/(Hs·cosθ), K = 0.9 as the Analysis card), dd, ddEsd (Δd*, Å⁻¹), area, rel, share
   (the others' share of its top), shareOff (that of the phases whose isotropic model does
   not predict their widths), biasOff (°: what their reflections, off as measured, can do to
   its width), HsEsdFit (the fit's own esd, where the esds were widened by biasOff), overlapped, edge, weak, flat, unread (why a peak was not read: its row has no widths),
   model: { iso, shape } (the isotropic model's and, for a shaped phase, the free shape's
   corrected FWHM, measured the same way) }.
   Its stages share W, the measurement's state (widthsSetup): the model, the result and
   the options, the curve the peaks are isolated with, the instrument, the progress, and
   what the peaks' reading builds (phases, and by row its shares, errors, reflections and
   window).
   A reading kept (v648: the free shape's search reads the widths of its isotropic fit first,
   to screen its starts, xrd-rietveld SHAPE_SCREEN) is the reading again where the peaks are
   isolated alike (the same parameters, axial divergence, standard's profile and phases
   detected: the worker's reading after a search from the same isotropic fit), the free shapes
   kept since measured alone on their peaks' windows (readAgain): a fresh reading gives the
   same, at the cost of every peak's fit, the data's and the isotropic model's. */
function measureWidths(model, res, opts = {}){
  const W = widthsSetup(model, res, opts), kept = model.widthsRead;
  if (kept && sameReading(kept.at, W)) return readAgain(W, kept);
  const todo = peakGroups(W);
  W.total = todo.reduce((t, p)=> t + p.groups.length, 0);
  for (const { q, k, groups } of todo) readPhase(W, q, k, groups);
  const J = judgeModels(W);
  for (const ph of W.phases) settleRows(W, J, ph);
  if (opts.onProgress) opts.onProgress(W.total, W.total);
  if (opts.keep) model.widthsRead = { at: readingAt(W), phases: W.phases, peaks: W.peaks };
  return { lam: W.lam, corrected: !!W.irf, phases: W.phases };
}
// What isolates the peaks of a reading: the parameters of the curve, the axial divergence, the
// standard's profile, the phases detected; and whether two readings were made alike.
const readingAt = W => ({ dataP: W.dataP, asym: W.params.asym, axL: W.params.axL, irf: W.irf, detected: [...W.detected].sort() });
const sameValues = (a, b) => !!a === !!b && (!a || (Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k=> Object.is(a[k], b[k]))));
const sameReading = (at, W) => { const now = readingAt(W); return sameValues(at.dataP, now.dataP) && Object.is(at.asym, now.asym) && Object.is(at.axL, now.axL) && sameValues(at.irf, now.irf) && sameValues(at.detected, now.detected); };
// The reading kept, its rows as they were but for the free shapes kept since: their model's widths
// (model.shape), each on its peak's own window with the data's fit (modelWidth).
function readAgain(W, kept){
  const phases = kept.phases.map(ph=>{
    const shaped = !!W.opts.isoParams && W.shapeIds.has(String(ph.id));
    return { ...ph, shaped, rows: ph.rows.map(r=>{
      const p = shaped && kept.peaks.get(r);
      return { ...r, model: { ...r.model, ...(p ? { shape: modelWidth(W, p, peakOwn(W, p, W.params)) } : null) } };
    }) };
  });
  const n = phases.reduce((t, ph)=> t + ph.rows.length, 0);
  if (W.opts.onProgress) W.opts.onProgress(n, n);
  return { lam: W.lam, corrected: !!W.irf, phases };
}
// The measurement's state: the axial divergence, the curve the peaks are isolated with, the
// instrument's widths, the phases detected; what the stages fill in.
function widthsSetup(model, res, opts){
  const params = res.params, irf = opts.irf || null, lam = model.lines[0].lam;
  // The axial divergence as the refinement drew it: FCJ's A, or the Soller model's
  // geometry with its length (axialOf, on the parameters by index).
  const av = []; av[model.iAsym] = Number.isFinite(params.asym) ? params.asym : 0;
  if (model.iAx != null) av[model.iAx] = params.axL;
  const A = axialOf(model, av);
  const step = Math.abs(model.x1 - model.x0)/Math.max(1, model.n - 1);
  // The data's peaks are isolated with the isotropic refinement's neighbours and
  // background even when a free shape was refined after it: a test of the shape must
  // not read the data through the shape (the (200) of the user's SrTiO3 measured 1.08°
  // or 0.83° depending on which model's neighbouring tails were taken away).
  const dataP = opts.isoParams || params;
  const ref = calc(model, dataP, { internal: true });
  const shapeIds = new Set([...(opts.shapeIds || [])].map(String));
  // The instrument's Gaussian and Lorentzian widths at θ (none without a standard: the
  // widths are then the whole peak's).
  const instAt = irf ? th => instrumentAt(irf, th) : () => ({ HG: 0, HL: 0 });
  const detected = new Set(res.detected || model.phases.map(q=> q.id));
  // shares: a row → its share of the given phases' reflections; errsOf: a row → what a
  // relative error of each other reflection's width can do to its width (neighbourErrors);
  // reflOf: a row → [its phase index, its reflections]
  return { model, opts, params, irf, lam, A, step, dataP, ref, shapeIds, instAt, detected, total: 0, done: 0,
    phases: [], phaseK: [], shares: new Map(), errsOf: new Map(), reflOf: new Map(), peaks: new Map() };
}
// The phases' peaks: their reflections in range, grouped where they coincide (300 and
// 221 of a cubic cell lie at one d): a group is one peak.
function peakGroups(W){
  const todo = [];
  W.model.phases.forEach((q, k)=>{
    if (!W.detected.has(q.id)) return;
    const groups = [];
    for (const t of W.ref.ticks.filter(t=> t.pk === k)){
      const g = groups.find(g=> Math.abs(g.tt - t.tt) < 0.2*Math.min(g.H, t.H));
      if (g){ g.rs.add(t.r); g.labels.push(t); g.I += t.I; }
      else groups.push({ tt: t.tt, H: t.H, rs: new Set([t.r]), labels: [t], I: t.I });
    }
    // A group's indices in one order, h then k then l descending: in 2θ order, reflections
    // of one d swapped with the refined cell's last digits (SrTiO₃'s 411/330 read 330/411
    // in 20 of 200 refined states), and a row is matched across files by its label.
    groups.forEach(g=> g.labels.sort((a, b)=> b.h - a.h || b.k - a.k || b.l - a.l));
    // A peak of several reflections is fitted with each at its own position, as the model
    // has them, by its share of the intensity (peakShape); its 2θ is their centroid.
    groups.forEach(g=>{
      const sI = g.labels.reduce((s, t)=> s + t.I, 0);
      if (g.labels.length < 2 || !(sI > 0)) return;
      g.tt = g.labels.reduce((s, t)=> s + t.I*t.tt, 0)/sI;
      g.members = g.labels.map(t=> ({ d: t.tt - g.tt, w: t.I/sI }));
    });
    todo.push({ q, k, groups });
  });
  return todo;
}
// A phase's peaks read, its rows in 2θ order.
function readPhase(W, q, k, groups){
  // A free shape's own widths only for a phase whose shape was kept: another phase of
  // the sample is isotropic in both refinements.
  const shaped = !!W.opts.isoParams && W.shapeIds.has(String(q.id));
  const rows = [];
  for (const g of groups) readPeak(W, { k, g, shaped, rows });
  rows.sort((a, b)=> a.tt - b.tt);
  W.phases.push({ id: q.id, name: q.name, shaped, rows }); W.phaseK.push(k);
}
// One peak (a group of reflections g of phase k): fitted, identified, its row.
function readPeak(W, { k, g, shaped, rows }){
  const { model, opts } = W;
  if (opts.onProgress) opts.onProgress(W.done++, W.total);
  const id = peakId(g);
  // The lines' weights at this peak: the file's ratio times the Lorentz–polarisation
  // factor at each line's own θ, as the engine draws them (with the ratio alone the
  // model's own peaks read 0.4 % wide at 127° and 1 % at 146°, the shape taking up
  // the Kα2's intensity).
  const th1 = g.tt/2*D2R, lines = model.lines.map(L=>{ const st = L.lam/W.lam*Math.sin(th1); return st < 1 ? { lam: L.lam, w: L.w*lpFactor(model, Math.asin(st))/lpFactor(model, th1) } : L; });
  // A model's curve for this peak alone: the rest of the pattern is the whole curve less it,
  // with no full calculation per peak.
  const ownFull = peakCurve(W, k, g, W.dataP);
  const { fit, win, why } = fitWindows(W, g, ownFull, lines);
  // At an edge: its top (± half its FWHM, between its half-maximum points) not all in
  // the pattern (±1.2 FWHM to v426). Cut 0.3 FWHM from its centre, a peak's width is
  // still read within its esds (z mean −0.5 to +0.3 at both ends, background refined).
  const Hedge = fit ? fit.H : g.H;
  const edge = g.tt - Hedge/2 < model.x0 || g.tt + Hedge/2 > model.x1;
  // A peak not read keeps its row, with the reason (the table and the CSV give it).
  if (!fit){ rows.push(unreadRow(id, g, edge, why)); return; }
  const wrong = notThisPeak(fit, g);
  if (wrong){ rows.push(unreadRow(id, g, edge, wrong)); return; }
  const peak = { k, g, lines, win, wG: fit.wG };
  const { row, shareOf, errs } = peakRow(W, { peak, shaped, id, fit, edge });
  rows.push(row); W.shares.set(row, shareOf); W.errsOf.set(row, errs); W.reflOf.set(row, [k, g.rs]); W.peaks.set(row, peak);
}
// Phase k's reflections of peak g alone at the parameters P (no background), on every point.
const peakCurve = (W, k, g, P) => { const c = calc(W.model, P, { internal: true, only: { k, rs: g.rs } }); return Float64Array.from(c.yc, (v, i)=> v - c.bg[i]); };
// A model's corrected FWHM of a peak read ({ g, lines, win, wG }: its window and the data's fit), off
// the model's curve for that peak alone on the window's points (own), with the same fit as the
// data's (the sample's Gaussian fitted or not as there).
function modelWidth(W, { g, lines, win, wG }, own){
  const r = fitPeak(win.xs, own, win.ws, g.tt, win.Hw, lines, W.A, W.instAt, { wG, members: g.members });
  return r ? r.Hs : NaN;
}
// That curve at the parameters P (peakCurve on the window's points).
const peakOwn = (W, { k, g, win }, P) => { const c = peakCurve(W, k, g, P); return win.idx.map(i=> c[i]); };
// A peak's label, its plain indices and, for a lone reflection, its hkl.
const peakId = g => ({ label: g.labels.map(t=> hklText(t.h, t.k, t.l)).join('/'), plain: g.labels.map(t=> [t.h, t.k, t.l].join(' ')).join(' / '),
  hkl: g.labels.length === 1 ? [g.labels[0].h, g.labels[0].k, g.labels[0].l] : null });
// The row of a peak not read: its position, why, no widths.
function unreadRow({ label, plain, hkl }, g, edge, why){
  return { label, plain, hkl, tt: g.tt, ttCalc: g.tt, H: NaN, Hesd: NaN, eta: NaN, Hs: NaN, HsEsd: NaN, HsMax: NaN,
    W: NaN, Wesd: NaN, D: NaN, Desd: NaN, dd: NaN, ddEsd: NaN, sin: Math.sin(g.tt/2*D2R), cos: Math.cos(g.tt/2*D2R), area: NaN,
    overlapped: false, edge, weak: false, flat: false, unread: why, model: { iso: NaN, shape: NaN } };
}
/* The window: ± 2.5 FWHM, at least 0.4° and 7.5 steps (15 points for the fit's six
   parameters: on scans coarser than 0.055° no peak 0.05° wide was read at all), cut by
   the pattern's ends. The FWHM is the model's; a peak that comes out more than twice
   as broad or under half as broad is fitted again on a window from its own width (up
   to three passes). On the model's alone, a peak 4 times as broad as the model's read
   2–5 % narrow and one 6 times as broad 34 % (held at the search's bound, on a window
   a third of its width); past that bound the peak must keep its intensity (notThisPeak).
   Re-fitted whatever the width's esd: on weak broad peaks the second look is what
   shows a noise spike for what it is (its centre then off); gated by two esds of the
   width, 10 rows of 198 at amplitudes of 4–7 esd read 3–6 esd narrow, against 1.
   → { fit, win: { idx, own, xs, ws, Hw } (the last fit's window), why (none read) }. */
function fitWindows(W, g, ownFull, lines){
  const { model, ref, step, A, instAt } = W, { x, y, w } = model;
  let Hw = g.H, fit = null, win = null, why = null;
  for (let pass = 0; pass < 3; pass++){
    const half = Math.max(2.5*Hw, 0.4, 7.5*step), idx = [];
    for (let i = 0; i < model.n; i++) if (x[i] >= g.tt - half && x[i] <= g.tt + half && w[i] > 0) idx.push(i);
    if (idx.length < 15){ if (!fit) why = `${idx.length} points to fit, 15 needed (the others masked or past the pattern's end)`; break; }
    const own = idx.map(i=> ownFull[i]), xs = idx.map(i=> x[i]), ws = idx.map(i=> w[i]);
    // The peak alone: the data less everything else the model puts there, the
    // refined background included (a straight line over ± 2.5 FWHM left the curved
    // background in, and read a broad 310 3 % narrow); the fit's own straight line
    // only corrects what is left.
    const ys = idx.map((i, j)=> y[i] - (ref.yc[i] - own[j]));
    const f1 = fitPeak(xs, ys, ws, g.tt, Hw, lines, A, instAt, { members: g.members });
    // A pass that finds nothing leaves the previous one's fit.
    if (!f1){ if (!fit) why = 'no fit within its expected position and width'; break; }
    fit = f1; win = { idx, own, xs, ws, Hw };
    if (fit.H <= 2*Hw && fit.H >= Hw/2) break;
    Hw = fit.H;
  }
  return { fit, win, why };
}
// Not this reflection's peak: its centre more than half its width from the model's;
// or, its width past the first pass's bounds (0.25–4 times the model's), an
// intensity more than ID_INTENSITY times off the model's. A reflection keeps its
// intensity however broad; on a window grown to the width found, an unmodelled hump
// under a weak reflection had been read 4.4 times as broad, its esd 5 %, with 12
// times the reflection's intensity. → why, or null.
function notThisPeak(fit, g){
  if (Math.abs(fit.c - g.tt) > fit.H/2) return `its peak lies ${(Math.abs(fit.c - g.tt)/fit.H).toFixed(1)} FWHM from the model's position`;
  if (!(fit.H <= 4*g.H && fit.H >= g.H/4) && !(Math.abs(Math.log(fit.A/g.I)) <= Math.log(ID_INTENSITY))) return `its peak is ${+(fit.H/g.H).toPrecision(2)} times as broad as the model's, with ${+(fit.A/g.I).toPrecision(2)} times its intensity`;
  return null;
}
/* The others' share: what the other reflections hold of this one's intensity across
   its top (± H/2), where its width is read (overlapped: below), less the straight line
   through them over the window, which the fit's own background takes up: a strong
   neighbour's far Lorentzian tail, smooth there, cannot bend the peak, and on broad
   peaks it alone held 5 % of a weak one's top. Kept by phase (dev): that of the
   phases whose model misfits is reported (shareOff). → { top (the window's points
   across the top), shareOf (phase indices → their share), share (all the others') }. */
function othersShare(W, k, g, { idx, own, xs, ws, Hw }){
  const top = [];
  let s0 = 0, s1 = 0, s2 = 0;
  xs.forEach((xv, j)=> { const d = xv - g.tt; s0 += ws[j]; s1 += ws[j]*d; s2 += ws[j]*d*d; if (Math.abs(d) <= Hw/2) top.push(j); });
  const det = s0*s2 - s1*s1, mine = top.reduce((t, j)=> t + own[j], 0);
  const dev = W.ref.perPhase.map((P, kk)=>{
    const oth = idx.map((i, j)=> P[i] - (kk === k ? own[j] : 0));
    let t0 = 0, t1 = 0;
    xs.forEach((xv, j)=> { const d = xv - g.tt; t0 += ws[j]*oth[j]; t1 += ws[j]*d*oth[j]; });
    const lb = det > 0 ? (s0*t1 - s1*t0)/det : 0, la = s0 > 0 ? (t0 - lb*s1)/s0 : 0;
    return top.map(j=> oth[j] - la - lb*(xs[j] - g.tt));
  });
  const shareOf = ks => mine > 0 ? top.reduce((t, _, m)=> t + Math.abs(ks.reduce((u, kk)=> u + dev[kk][m], 0)), 0)/mine : Infinity;
  return { top, shareOf, share: shareOf(dev.map((_, kk)=> kk)) };
}
// A peak read: its widths, size, Δd*, area, the others' share, the models' widths.
function peakRow(W, { peak, shaped, id, fit, edge }){
  const { model, ref, lam, instAt, params } = W, { k, g, win } = peak, { own, xs } = win;
  const { top, shareOf, share } = othersShare(W, k, g, win);
  const errs = neighbourErrors(model, ref.ticks, k, g, xs, Math.max(...top.map(j=> own[j]), 0), fit, instAt, lam);
  const th = fit.c/2*D2R, cosT = Math.cos(th);
  // No measurable broadening: the whole width less the instrument's under two of its
  // esds (it is then no size to quote, the tests leave it out, and its corrected
  // width is the upper limit HsMax).
  const flat = !(fit.H - fit.Hinst > 2*fit.Hesd) || !(fit.Hs > 0);
  const D = !flat ? K_SCHERRER*lam/(fit.Hs*D2R*cosT)/10 : NaN;
  const row = {
    label: id.label, plain: id.plain, hkl: id.hkl, tt: fit.c, ttCalc: g.tt, H: fit.H, Hesd: fit.Hesd, eta: fit.eta, Hs: fit.Hs, HsEsd: fit.HsEsd, HsMax: flat ? fit.HsMax : NaN, hl: fit.hl, hg: Math.sign(fit.u)*Math.sqrt(Math.abs(fit.u)),
    W: fit.Hs, Wesd: fit.HsEsd, D, Desd: !flat ? D*fit.HsEsd/fit.Hs : NaN,
    dd: fit.Hs*D2R*cosT/lam, ddEsd: fit.HsEsd*D2R*cosT/lam, sin: Math.sin(th), cos: cosT,
    area: fit.A, share, shareOff: 0, overlapped: share > OVL_RIGHT, edge, weak: !(fit.A > 3*fit.Aesd), flat, wG: fit.wG,
    model: { iso: modelWidth(W, peak, own), shape: shaped ? modelWidth(W, peak, peakOwn(W, peak, params)) : NaN },
  };
  return { row, shareOf, errs };
}
/* Overlapped: what the others put under a row's top can move its width by more than the
   model that takes them off can be trusted with. Past OVL_RIGHT of others, whatever the
   model. Below, each phase's isotropic model is judged on its widths: their χ² against
   those read, on its rows up to OVL_RIGHT (judged on the clear rows alone, broad peaks
   left fewer than three and the model passed by default), each row counting at most 3
   esd so that one misread row does not decide alone (a weak broad peak read on a noise
   spike, z −6.5, had judged an isotropic pattern of 36 rows anisotropic; capped, χ²'s mean
   falls by 0.5 % where the model is right), right at p ≥ 10⁻³: 80 isotropic patterns gave
   p ≥ 0.014, 30 Stephens-strained ones p ≤ 10⁻⁶. Where it is right a row reads as well
   under others holding twice its own intensity (z rms 0.7–1.15, six structures, 20 000
   counts, sharp and broad lines). Where it is not (an anisotropic broadening, or a kept
   shape: the isotropic model takes the neighbours off), their error comes in, and what
   it can do to the width is measured (biasOff): each reflection of that phase off by its
   own misfit where read, else by the others' spread τ (misfitBut), through the row's own fit
   (neighbourErrors) — under any phase's peak (an isotropic phase beside a Stephens-strained
   one, judged by its own model alone, read z rms 1.3–1.6 under 5–30 % of the other's
   reflections). Up to OVL_BIAS of its esd the row is used as it is, to OVL_WIDEN with its
   esds widened by the bias in quadrature, past it left out. Up to v428 those reflections
   were held to 5 % of the row's top instead (rows under 5 % read z rms 1.0, 5–30 % 1.6–1.9,
   Stephens strain, 20 000 counts): a share counts a far tail, which the fit's line nearly
   takes up, as a neighbour under the top, and does not scale with the counts. 36D's
   (111) (SrTiO₃, lines 1.3° wide) holds 7.2 % of (110) and (200), 7.5° and 6.4° away,
   and was left out, Williamson–Hall then reading p 0.014 (v426 5·10⁻³⁸); what they can
   do to it is 0.26 esd. The bias is a calibrated error: rows binned by it read, against
   their esds widened by it, z rms 0.96, 0.93, 1.15, 0.98, 0.93 and 0.69 under 0.25, 0.5,
   1, 2, 4 esd and beyond (against the fit's own 0.97, 0.99, 1.43, 1.73, 2.87, 4.71: 896
   rows of 46 Stephens-strained patterns, five structures, 5000, 20 000 and 200 000 counts,
   lines of 8 and 30 nm), 0.70–1.00 on 1055 rows of two-phase, log-normal, high-resolution,
   Mo and no-standard sets. On the 46 the rows used went from 409 (z rms 1.08, 8 past 3 esd;
   1.36 at 200 000 counts) to 726 (1.00, 4), Williamson–Hall from 36 patterns to 45, all
   anisotropic. Every row past OVL_BIAS dropped (v429 at first): 513 rows (0.97, 2), WH on
   43, and on a disc or spheroid 2 × 10 nm at 5000 counts 3 and 1 rows a pattern, too few
   for Williamson–Hall, which the 5 % share had called anisotropic in 8 of 8 (now 8 of 8).
   Past OVL_WIDEN the first order is no longer reliable (fitPeak's resp); widened up to 4
   esd or without a limit read z rms 0.99 and 0.96 with 17 % and 29 % more rows. What it
   does not see is the neighbours' line shape: the isotropic pseudo-Voigts of a disc or
   spheroid 2 × 10 nm fall 40–47 % short of the tails its members spread, and rows read
   0.6–3 esd narrow at 600–5000 counts whatever their share (RIETVELD.md §12.3).
   judgeModels: each phase's model judged (ph.overlapShare, ph.misfit); → { off (the
   indices of the phases off), meas (a reflection 'k:r' → its row's misfit), fits (an off
   phase → its rows' misfits) }. */
function judgeModels(W){
  const off = [], meas = new Map(), fits = new Map();
  W.phases.forEach((ph, i)=>{
    const k = W.phaseK[i], read = ph.rows.filter(r=> !r.unread && !r.edge && !r.weak && !r.flat && r.share <= OVL_RIGHT && Number.isFinite(r.model.iso) && r.Wesd > 0);
    const isoRight = read.length < 3 || chi2Survival(read.reduce((t, r)=> t + Math.min(9, ((r.W - r.model.iso)/r.Wesd)**2), 0), read.length) >= 1e-3;
    ph.overlapShare = isoRight ? OVL_RIGHT : OVL_OFF;
    ph.misfit = 0;
    if (isoRight) return;
    off.push(k);
    // How far the model's widths are off: the relative misfit of each row read here, with
    // its esd (meas, by reflection); their spread beyond the esds (ph.misfit, scatter).
    const rel = read.filter(r=> r.model.iso > 0).map(r=> ({ r, e: (r.W - r.model.iso)/r.model.iso, s: r.Wesd/r.model.iso }));
    ph.misfit = scatter(rel, null);
    fits.set(k, { rel, own: new Map(rel.map(o=> [o.r, o])), but: new Map() });
    for (const o of rel) for (const rr of W.reflOf.get(o.r)[1]) meas.set(k + ':' + rr, o);
  });
  return { off, meas, fits };
}
// Phase kk's misfit for a reflection not read, judged without row r's own: a row's own
// misfit says nothing of its neighbours' (36D's (111), 45 % narrower than the isotropic
// model, puts its phase's τ at 21 %, 8 % without it).
function misfitBut(J, kk, r){
  const F = J.fits.get(kk);
  if (!F.but.has(r)) F.but.set(r, scatter(F.rel, F.own.get(r) || null));
  return F.but.get(r);
}
// A phase's rows settled: each one's bias from the phases off (rowBias), the intensities
// relative to the strongest, Williamson–Hall and the order pairs.
function settleRows(W, J, ph){
  const { rows } = ph;
  rows.forEach(r=> rowBias(W, J, r));
  // Relative to the strongest peak read; none for a peak cut by the pattern's end, or a
  // weak one whose area came out above it (a 212 cut at 80° read 115 %).
  const amax = Math.max(...rows.filter(r=> !r.weak && !r.edge && !r.unread).map(r=> r.area), 0);
  rows.forEach(r=> { r.rel = amax > 0 && !r.edge && r.area <= amax ? r.area/amax : NaN; });
  ph.wh = williamsonHall(rows, W.lam); ph.orders = orderTests(rows);
}
// The share of the reflections whose phase's model is not right, and the bias they can
// put on the width (biasOff): those read, off by their own misfit with its sign (summed),
// its esd in quadrature; the others by misfitBut's τ, their signs unknown (in quadrature).
// NaN, so overlapped, where the fit gave no response. Between OVL_BIAS and OVL_WIDEN of
// its esd the row is used with its esds widened by the bias in quadrature (HsEsdFit: the
// fit's own): dropped there, broad lines and discs at 5000 counts had kept too few rows
// for Williamson–Hall (judgeModels' comment above).
function rowBias(W, J, r){
  if (r.unread) return;
  const { off, meas, fits } = J, er = W.errsOf.get(r);
  let sum = 0, q = 0;
  if (off.length && er) for (const o of er){
    if (!fits.has(o.k)) continue;
    const m = meas.get(o.k + ':' + o.r);
    if (m){ sum += m.e*o.b; q += (m.s*o.b)**2; } else q += (misfitBut(J, o.k, r)*o.b)**2;
  }
  r.shareOff = off.length ? W.shares.get(r)(off) : 0;
  r.biasOff = !off.length ? 0 : !er ? NaN : Math.abs(sum) + Math.sqrt(q);
  r.overlapped = !(r.share <= OVL_RIGHT) || Number.isNaN(r.biasOff) || r.biasOff > 0 && !(r.biasOff <= OVL_WIDEN*r.Wesd);
  if (!r.overlapped && r.biasOff > OVL_BIAS*r.Wesd){
    const k = Math.hypot(r.Wesd, r.biasOff)/r.Wesd;
    r.HsEsdFit = r.HsEsd; r.HsEsd *= k; r.Wesd *= k; r.ddEsd *= k; r.Desd *= k;
  }
}

/* Williamson–Hall on the usable rows (not overlapped, not at an edge, a width above the
   instrument's): y = H·cosθ (rad, H the corrected FWHM) against x = 4·sinθ, weighted by
   the widths' esds: y = Kλ/D + ε·x. → { n, a, aEsd, b, bEsd (= ε), D, Desd (nm), chi2,
   nu, chi2nu, p, points: [{ x, y, yEsd, label }] } (p: the probability of so large a χ²
   were the broadening isotropic, i.e. the points on one line within their esds). */
function williamsonHall(rows, lam){
  const pts = rows.filter(r=> !r.overlapped && !r.edge && !r.weak && !r.flat && r.Wesd > 0)
    .map(r=> ({ x: 4*r.sin, y: r.W*D2R*r.cos, yEsd: r.Wesd*D2R*r.cos, label: r.label }));
  const out = { n: pts.length, points: pts };
  if (pts.length < 3) return out;
  let S = 0, Sx = 0, Sy = 0, Sxx = 0, Sxy = 0;
  for (const p of pts){ const w = 1/(p.yEsd*p.yEsd); S += w; Sx += w*p.x; Sy += w*p.y; Sxx += w*p.x*p.x; Sxy += w*p.x*p.y; }
  const det = S*Sxx - Sx*Sx;
  if (!(det > 0)) return out;
  const a = (Sxx*Sy - Sx*Sxy)/det, b = (S*Sxy - Sx*Sy)/det;
  let chi2 = 0;
  for (const p of pts) chi2 += ((p.y - a - b*p.x)/p.yEsd)**2;
  const nu = pts.length - 2;
  // The esds scaled by √χ²_ν (not below 1), as every other fit here: points scattered
  // beyond their own esds (33A: χ²_ν 57) left D's at 0.35 nm where the scatter gives 2.6.
  const sc = Math.sqrt(Math.max(1, chi2/nu)), aEsd = Math.sqrt(Sxx/det)*sc, bEsd = Math.sqrt(S/det)*sc;
  return { ...out, a, aEsd, b, bEsd, D: a > 0 ? K_SCHERRER*lam/a/10 : NaN, Desd: a > 0 ? K_SCHERRER*lam/a/10*aEsd/a : NaN,
           chi2, nu, chi2nu: chi2/nu, p: chi2Survival(chi2, nu) };
}

/* Order pairs: (h k l) and (n·h n·k n·l), any n ≥ 2 (to v426 n = 2, 3, 4 only: with Mo or Ag
   radiation a cubic (100) reaches (600) and beyond), both usable. R = Δd*(n)/Δd*(1): a
   size gives 1, a strain n, faults (by h·R modulo 1) an order sharper (R < 1). */
function orderOf(a, b){
  const i = a.hkl.findIndex(v=> v !== 0), n = i < 0 ? 0 : b.hkl[i]/a.hkl[i];
  return Number.isInteger(n) && Math.abs(n) >= 2 && a.hkl.every((v, j)=> v*n === b.hkl[j]) ? Math.abs(n) : 0;
}
function orderTests(rows){
  const use = rows.filter(r=> r.hkl && !r.overlapped && !r.edge && !r.weak && !r.flat && r.Wesd > 0);
  const out = [];
  for (const a of use) for (const b of use){
    if (a === b) continue;
    const n = orderOf(a, b);
    if (!n) continue;
    const R = b.dd/a.dd, Resd = R*Math.sqrt((a.ddEsd/a.dd)**2 + (b.ddEsd/b.dd)**2);
    const near = t => Math.abs(R - t) <= 2*Resd;
    const verdict = near(1) && !near(n) ? 'size' : near(n) && !near(1) ? 'strain'
      : R > 1 + 2*Resd && R < n - 2*Resd ? 'size and strain' : R < 1 - 2*Resd ? 'order-dependent' : R > n + 2*Resd ? 'more than strain' : 'undetermined';
    out.push({ a: a.label, b: b.label, aPlain: a.plain, bPlain: b.plain, n, R, Resd, verdict });
  }
  return out;
}

// P(χ² ≥ x) for ν degrees of freedom: the regularized upper incomplete gamma Q(ν/2, x/2)
// (series below a + 1, continued fraction above: Numerical Recipes' gammq).
function chi2Survival(x, nu){
  const a = nu/2, z = x/2;
  if (!(z > 0)) return 1;
  const gln = lnGamma(a);
  if (z < a + 1){
    let ap = a, sum = 1/a, del = sum;
    for (let n = 0; n < 500; n++){ ap++; del *= z/ap; sum += del; if (Math.abs(del) < Math.abs(sum)*1e-14) break; }
    return Math.max(0, 1 - sum*Math.exp(-z + a*Math.log(z) - gln));
  }
  let b = z + 1 - a, c = 1/1e-300, d = 1/b, h = d;
  for (let i = 1; i < 500; i++){
    const an = -i*(i - a); b += 2;
    d = an*d + b; if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an/c; if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1/d; const del = d*c; h *= del;
    if (Math.abs(del - 1) < 1e-14) break;
  }
  return Math.min(1, Math.exp(-z + a*Math.log(z) - gln)*h);
}
function lnGamma(x){
  const g = [76.18009172947146, -86.50532032941678, 24.01409824083091, -1.231739572450155, 0.1208650973866179e-2, -0.5395239384953e-5];
  let y = x, tmp = x + 5.5; tmp -= (x + 0.5)*Math.log(tmp);
  let ser = 1.000000000190015;
  for (const c of g) ser += c/++y;
  return -tmp + Math.log(2.5066282746310007*ser/x);
}

export { measureWidths, williamsonHall };
