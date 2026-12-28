/* =========================================================
   XRPD — the peak analysis's calculations (Scherrer), which touch no page (xrd-peaks.js
   wires them to the cards; tests/peaksmodel.test.mjs calls them in Node): the SNIP
   baseline, the peak search, the half-maximum FWHM and its counting uncertainty, a
   pattern's processing from its settings; the standard's Caglioti fit and the
   instrumental width from it; the Scherrer sizes, a sample's and by reflection, and what
   the size chart draws; a sample's settings, the card's state saved and read back; the
   CSVs. And (v561) what the card's wiring
   works out: its fields, the plot's curves and marks, the Results' stack and the size
   chart's layout, the changes to its state (below: THE CARD'S WIRING, WORKED OUT). And
   (v575) each sample's CIF, its species, and its peaks assigned to its phase's reflections
   (below: THE SAMPLES' CIFS), which the sizes by species and by reflection are drawn from;
   (v576) the CIFs' texts saved once; (v606) the card's list of CIFs, each sample's chosen
   among them.
   utils.js's helpers (maxArr, meanArr, stdArr, boxStats, fmtNum, csvLine, linspace,
   interpLinear), which need a page to load, are handed in (u: xrd-peaks.js U).
========================================================= */
import { boxSmooth, boxWeights, meanStep, widthText } from './smooth.js';
import { prepOf, phaseReflections, scanRange, tickFrame } from './xrd-rv-model.js';
import { hklText } from './xrd-math.js';
import { ANODE_LINES } from './xrd-instr.js';
import { WHOLE, winOf, winAt, winIdx, winKey, winText } from './xrd-win.js';
import { fieldNum } from './textdata.js';

// Index of the grid point nearest to a 2θ, by bisection: an axis need not be even (a scan
// with points left out, xrd-instr.js, or listed positions). Up to v484 it was taken as
// even, and an index came out as many points off as were missing before it.
function nearestIdx(x, pos){
  if (!x || !x.length) return 0;
  const n = x.length, s = x[n-1] < x[0] ? -1 : 1;
  if (!(s*pos > s*x[0])) return 0;
  if (!(s*pos < s*x[n-1])) return n-1;
  let lo = 0, hi = n-1;
  while (hi - lo > 1){ const mid = (lo + hi) >> 1; if (s*x[mid] <= s*pos) lo = mid; else hi = mid; }
  return Math.abs(pos - x[lo]) <= Math.abs(x[hi] - pos) ? lo : hi;
}
// The highest point within ±win of idx.
function refineIdx(y, idx, win){
  let best = idx;
  const lo = Math.max(0, idx-win), hi = Math.min(y.length-1, idx+win);
  for (let j=lo; j<=hi; j++) if (y[j] > y[best]) best = j;
  return best;
}
// A small dense linear system by Gauss–Jordan with partial pivoting; null if singular.
function solveLinear(A, b){
  const n=b.length, M=A.map((r,i)=>r.concat(b[i]));
  for (let c=0;c<n;c++){
    let piv=c; for (let r=c+1;r<n;r++) if (Math.abs(M[r][c])>Math.abs(M[piv][c])) piv=r;
    if (Math.abs(M[piv][c])<1e-12) return null;
    [M[c],M[piv]]=[M[piv],M[c]];
    for (let r=0;r<n;r++){ if (r===c) continue; const f=M[r][c]/M[c][c]; for (let k=c;k<=n;k++) M[r][k]-=f*M[c][k]; }
  }
  const z=new Array(n); for (let i=0;i<n;i++) z[i]=M[i][n]/M[i][i];
  return z;
}

/* SNIP baseline: each point clipped down to the mean of the curve k steps either side, k
   from K = W / step (rounded, 1 at least) down to 1: W is the half-width in °2θ over which
   a peak is cut away, the setting's points over two at the pattern's step (v608, as to v510
   K itself in points, blWin; v511–v607 a width in °2θ). On an even grid the points k away, as then; on
   one with points left out or listed positions (an uneven one), the line through the
   points at x ± k·step. No pass past (n − 1)/2 steps has both sides within the pattern:
   K stops there, which changes nothing. */
function computeBaseline(x, y, W){
  const n = y.length, step = meanStep(x);
  const K = Math.min(Math.floor((n-1)/2), Math.max(1, Math.round(W/step) || 1));
  const z = Float64Array.from(y);
  let even = step > 0;
  for (let i = 1; even && i < n; i++) even = Math.abs(x[i] - x[i-1] - step) <= 1e-6*step;
  if (even){
    for (let w = K; w >= 1; w--){
      for (let i = w; i < n-w; i++){
        const avg = (z[i-w] + z[i+w]) / 2;
        if (avg < z[i]) z[i] = avg;
      }
    }
    return Array.from(z);
  }
  /* The 2θ read once into an array of their own (x running up), the line read in place.
     A pass starts at the first point whose left side is within the pattern, the cell of
     its right side found from the last pass's (both move down as the distance shrinks),
     and both sides' cells move up with the point: each pass costs as the even grid's, its
     points, not its distance (a W of many steps on 20000 listed positions, seconds else). */
  const s = x[n-1] < x[0] ? -1 : 1, u = Float64Array.from(x, v=> s*v), lo = u[0], hi = u[n-1];
  let i0 = n - 1, kb0 = Math.max(0, n - 2);
  for (let w = K; w >= 1; w--){
    const d = w*step;
    while (i0 > 0 && u[i0-1] - d >= lo) i0--;
    while (kb0 > 0 && u[kb0] > u[i0] + d) kb0--;
    let ka = 0, kb = kb0;
    for (let i = i0; i < n; i++){
      const a = u[i] - d, b = u[i] + d;
      if (a < lo) continue;
      if (b > hi) break;
      while (ka < n-2 && u[ka+1] <= a) ka++;
      while (kb < n-2 && u[kb+1] <= b) kb++;
      const da = u[ka+1] - u[ka], db = u[kb+1] - u[kb];
      const avg = ((da > 0 ? z[ka] + (z[ka+1] - z[ka])*(a - u[ka])/da : z[ka]) + (db > 0 ? z[kb] + (z[kb+1] - z[kb])*(b - u[kb])/db : z[kb])) / 2;
      if (avg < z[i]) z[i] = avg;
    }
  }
  return Array.from(z);
}

// Compute prominence of each local maximum
function peakProminence(y, idx){
  const h = y[idx];
  let leftBase = h, rightBase = h;
  for (let i=idx-1; i>=0; i--){ if (y[i]<leftBase) leftBase=y[i]; if (y[i]>h) break; }
  for (let i=idx+1; i<y.length; i++){ if (y[i]<rightBase) rightBase=y[i]; if (y[i]>h) break; }
  return h - Math.max(leftBase, rightBase);
}

/* Find peaks with height + prominence thresholds and min-distance NMS. The minimum distance
   (°2θ): on an even axis as many of its steps; on an uneven one (points left out, listed
   positions that are no grid) measured on the axis itself, at its local step (v568; to
   v567 at the mean step there too, so that it was shorter where the points are denser than
   the mean and longer where they are sparser). Even: every point within a quarter step of
   the grid the mean step makes, as listed positions written to a few decimals are (the
   mean step then measures every distance to under half a step: the results are v567's).
   Within the points from i0 to i1 (v600: the card's window, xrd-win.js; every one by
   default): the peaks there, the height and the prominence in % of the highest there; the
   prominence and the distance measured on the whole pattern, so that the window's ends make
   no peak nor cut one short. */
function findPeaks(x, y, minHeightPct, minPromPct, minDistDeg, { maxArr }, [i0, i1] = [0, y.length - 1]){
  const mx = maxArr(y.slice(i0, i1 + 1));
  if (!mx) return [];
  const minH = mx * minHeightPct / 100;
  const minP = mx * minPromPct   / 100;
  const step = x.length > 1 ? (x[x.length-1]-x[0])/(x.length-1) : 1;
  const minDistPts = minDistDeg / step;
  let even = true;
  for (let i = 1; even && i < x.length; i++) even = Math.abs(x[i] - x[0] - i*step) <= 0.25*Math.abs(step);
  const candidates = [];
  for (let i=Math.max(1, i0); i<=Math.min(y.length-2, i1); i++){
    if (y[i]>y[i-1] && y[i]>=y[i+1] && y[i]>=minH){
      const prom = peakProminence(y, i);
      if (prom >= minP) candidates.push({pos:x[i], height:y[i], prominence:prom, idx:i});
    }
  }
  candidates.sort((a,b)=>b.height-a.height);
  const used = new Uint8Array(y.length);
  const out = [];
  for (const c of candidates){
    if (used[c.idx]) continue;
    out.push(c);
    // Closer than the minimum distance, not merely within its rounding: a peak
    // 0.315° away stays with a 0.3° minimum.
    if (!even){
      for (let j=c.idx-1; j>=0 && Math.abs(x[j] - c.pos) < minDistDeg; j--) used[j]=1;
      for (let j=c.idx+1; j<y.length && Math.abs(x[j] - c.pos) < minDistDeg; j++) used[j]=1;
      continue;
    }
    const lo = Math.max(0, Math.ceil(c.idx-minDistPts));
    const hi = Math.min(y.length-1, Math.floor(c.idx+minDistPts));
    for (let j=lo; j<=hi; j++) if (Math.abs(j - c.idx) < minDistPts) used[j]=1;
  }
  out.sort((a,b)=>a.pos-b.pos);
  return out;
}

/* The half-maximum crossings about an apex idx (no refinement): the points where the profile
   last stands above half its height on each side (l, r), the crossings interpolated between
   them and the next (xl, xr), the half level; null where it does not fall to half on both
   sides within the pattern. */
function halfCross(x, y, idx){
  const half = y[idx] / 2;
  if (!(half > 0)) return null;
  let l = idx; while (l > 0 && y[l] > half) l--;
  if (y[l] > half) return null; // no left crossing in range
  const xl = (y[l+1]===y[l]) ? x[l] : x[l] + (half-y[l])/(y[l+1]-y[l])*(x[l+1]-x[l]);
  let r = idx; while (r < y.length-1 && y[r] > half) r++;
  if (y[r] > half) return null; // no right crossing
  const xr = (y[r]===y[r-1]) ? x[r] : x[r-1] + (half-y[r-1])/(y[r]-y[r-1])*(x[r]-x[r-1]);
  return { l, r, xl, xr, half, idx };
}
// FWHM (in degrees 2θ) by half-maximum interpolation around a peak (its apex the highest point
// within 3 of idx0).
function computeFWHM(x, y, idx0){
  const g = halfCross(x, y, refineIdx(y, idx0, 3));
  return g ? Math.abs(g.xr - g.xl) : NaN;
}

/* The counting uncertainty of computeFWHM's width. Each crossing is interpolated
   between two points of the smoothed, background-subtracted profile, and the half
   level is half the apex: the counts' Poisson variance (raw y·m, m from varMul),
   carried through the box that smoothed them, w wide (the covariances of
   neighbouring smoothed points included) and through those three readings, gives
   the width's to first order. The SNIP background, smooth over many points, counts
   as exact. NaN where the width is, or a crossing is flat. */
function fwhmSigma(x, y, idx0, yraw, w, varMul){
  return halfSigma(x, y, halfCross(x, y, refineIdx(y, idx0, 3)), yraw, w, varMul, 1);
}
// The same from the crossings g (halfCross'), the counts' variance times vk (v649: the Kα₁
// curve's, Rachinger's, more than the counts': readKa1).
function halfSigma(x, y, g, yraw, w, varMul, vk){
  if (!g) return NaN;
  const { l, r, idx, half } = g;
  const Dl = y[l+1]-y[l], Dr = y[r]-y[r-1];
  if (!(Dl > 0 && Dr < 0)) return NaN;
  const tl = (half-y[l])/Dl, tr = (half-y[r-1])/Dr, dl = x[l+1]-x[l], dr = x[r]-x[r-1];
  // H = x_r − x_l, x_l = x[l] + dl·(h − y_l)/Dl (x_r alike), h = y_apex/2: ∂H/∂y.
  const gr = new Map(), add = (k, v)=> gr.set(k, (gr.get(k) || 0) + v);
  add(l, dl*(1 - tl)/Dl); add(l+1, dl*tl/Dl);
  add(r-1, dr*(tr - 1)/Dr); add(r, -dr*tr/Dr);
  add(idx, 0.5*(dr/Dr - dl/Dl));
  // The box's weights, as boxSmooth takes them, cut short at the ends of the pattern (to
  // v510 the moving average's over N points: at w = N steps, for an even N, the same).
  const vy = k => Math.max(yraw[k], 0)*(varMul ? varMul[k] : 1)*vk;
  const ks = [...gr.keys()], wins = new Map(ks.map(k=> [k, boxWeights(x, k, w)]));
  let v = 0;
  for (const i of ks) for (const j of ks){
    const a = wins.get(i), b = wins.get(j);
    let c = 0;
    a.forEach((wi, k)=>{ const wj = b.get(k); if (wj) c += wi*wj*vy(k); });
    v += gr.get(i)*gr.get(j)*c;
  }
  return Math.sqrt(v);
}

// Same half-maximum construction as computeFWHM, but returns the geometry needed
// to draw the horizontal FWHM marker: left/right crossings, half-height and the
// refined apex index. Returns null when no clean crossing exists on both sides.
function fwhmGeom(x, y, idx0){
  const g = halfCross(x, y, refineIdx(y, idx0, 3));
  return g && { xl: g.xl, xr: g.xr, half: g.half, idx: g.idx };
}

/* ---- A pattern's processing ----
   Its smoothing and its baseline from its settings pr (fileParams), the box smoothing of
   its intensities y over its 2θ x and the SNIP baseline under it: the card keeps them by
   their widths (xrd-peaks.js k1). The widths are points of the pattern (v608, the user's
   request: v511–v607 °2θ), each at its own mean step on the 2θ axis (smoothWidth: the
   smoothing's box; the SNIP's half-width, half its points). The baseline is always taken
   off (v649, the user's decision: to v648 its box could untick it, the pattern then read
   from zero; a project that unticked it opens with it). */
const smoothWidth = (x, pr)=> pr.smoothPts*meanStep(x);
function smoothingOf(x, yraw, pr){
  const smoothed = boxSmooth(x, yraw, smoothWidth(x, pr));   // display + detection
  const snip = computeBaseline(x, smoothed, pr.snipPts/2*meanStep(x));
  /* For the peak search and the classic FWHM. The half-maximum walk needs a smooth
     profile — on the raw counts the noise stops it short — and the smoothing, a box
     w wide convolved into every peak, widens them in turn: the width is the
     user's to keep small against the peak widths, the raw pattern drawn beside it. */
  return { smoothed, snip, detSub: smoothed.map((v,j)=>Math.max(0, v-snip[j])) };
}

/* ---- (v649) Kα₂ taken off by Rachinger, the user's decision ----
   A lab tube's Kα₂ line, R of Kα₁'s intensity (0.5 for every anode) at a wavelength λ₂ a little
   longer, puts a second copy of each line δ above it, δ(2θ) = 2[arcsin((λ₂/λ₁)·sinθ) − θ] (Cu:
   0.06° at 25°, 0.22° at 75°, 0.43° at 120°); a peak's width read at its half height is the
   doublet's. Rachinger's stripping takes it off with no line shape assumed: from the low angles
   up, I₁(x) = I(x) − R·I₁(x − δ(x)), I₁ at x − δ interpolated between the points already worked
   out (the last interval's, its end the point itself, solved for it), I₁ = I where x − δ is
   before the first point. It runs on the curve the widths are read on, the smoothed pattern
   less its baseline, wherever the pattern's lines are known with a Kα₂ (linesOf): the peaks are
   still searched on the doublet's curve, and each keeps its doublet's readings, its Kα₁'s read
   beside them (readKa1). The lines: the file's (an XRDML file's header, a text file's or its
   Import Options'); failing those a sample's λ (its Settings) where it is a tube's Kα mean or
   Kα₁ (tubeOf), that tube's two lines (ANODE_LINES) at R 0.5, said; else none known. */
// The lines' words where no Kα₂ is taken off (why), the table's line and the CSVs'.
const LINES_WHY = {
  mono: 'Kα₁ alone (an incident-beam monochromator): no Kα₂ to take off',
  alone: 'Kα₁ alone (no Kα₂ in the file, or a ratio of 0): no Kα₂ to take off',
  none: 'no wavelengths known (none in the file, and λ no tube\'s Kα₁ or Kα mean): no Kα₂ taken off',
};
/* A pattern's lines (ins: its file's instrument, xrd-rv-model.js instrOf; lam: a sample's λ, NaN
   for the standard, which has none): { on: true, l1, l2, r, from ('file', or 'tube': λ's tube) }
   where a Kα₂ is taken off; else { on: false, why } (LINES_WHY). A text file's wavelengths its
   reading assumed for want of any (xrd-text.js lamAssumed: Cu, for a file that names neither its
   lines nor its anode, nor Import Options them) are not the file's. (An XRDML file's are its
   reader's, its Cu for one of no wavelength and no anode among them: such a file is said so under
   its pattern, and xrd-instr.js is the Rietveld engine's, unchanged.) */
function linesOf(ins, lam){
  if (ins && ins.lam1 > 0 && !ins.lamAssumed){
    if (ins.lam2 > 0 && ins.lam2 !== ins.lam1 && ins.ratio > 0) return { on: true, l1: ins.lam1, l2: ins.lam2, r: ins.ratio, from: 'file' };
    return { on: false, why: ins.monoSide === 'incident' ? 'mono' : 'alone' };
  }
  const t = Number.isFinite(lam) ? tubeOf(lam) : null;
  return t ? { on: true, l1: t.a1, l2: t.a2, r: 0.5, from: 'tube' } : { on: false, why: 'none' };
}
// The lines' words: those taken off, from where; or why none is.
const linesText = L => L.on ? `Kα₂ taken off (Rachinger): λ₁ ${L.l1} Å, λ₂ ${L.l2} Å, Kα₂/Kα₁ ${L.r}, ${L.from === 'file' ? "the file's" : "λ's tube's, assumed"}` : LINES_WHY[L.why];
// The doublet's separation (°2θ) at 2θ x, the lines' ratio k = λ₂/λ₁.
const splitAt = (x, k)=> ttScaled(x, k) - x;
// I₁ from I (y: the smoothed pattern less its baseline) over 2θ x, whichever way it runs (L: on).
function rachinger(x, y, L){
  const n = y.length, k = L.l2/L.l1, R = L.r, out = new Array(n);
  const at = n > 1 && x[n-1] < x[0] ? j => n - 1 - j : j => j;
  let lo = 0;
  for (let j = 0; j < n; j++){
    const i = at(j), xt = x[i] - splitAt(x[i], k);
    if (!(xt >= x[at(0)])){ out[i] = y[i]; continue; }
    while (lo + 1 < j && x[at(lo + 1)] <= xt) lo++;
    const a = at(lo), b = at(lo + 1), t = (xt - x[a])/(x[b] - x[a]);
    out[i] = lo + 1 < j ? y[i] - R*(out[a] + t*(out[b] - out[a])) : (y[i] - R*(1 - t)*out[a])/(1 + R*t);
  }
  return out;
}
/* Each kept peak's Kα₁ (pks: the kept peaks, in 2θ order; y: the doublet's curve, y1 Rachinger's):
   its apex the highest point of I₁ from its doublet top's 2θ (where its FWHM is read:
   computeFWHM) less δ to its top, KA1.margin steps wider at each end (where a Kα₁ line lies: up
   to δ below a resolved doublet's top, a third of it below an unresolved one's), within its own
   stretch of the pattern (from the lowest point between it and the kept peak before it to the
   lowest between it and the one after: a neighbour's Kα₁ is not its own); its FWHM read at half
   that apex on I₁ as the doublet's is (halfCross), and that width's counting uncertainty
   (halfSigma: the stripping's noise, R² of it again a step back at a time, 1/(1 − R²) on the
   counts' variance): pk.k1 { idx, pos, h (I₁ at the apex), fwhm, sig }. An apex at an end of
   that stretch, I₁ still rising beyond it, is no top of the peak's own (a neighbour's flank):
   none (pk.k1 null). The peaks that are another's resolved Kα₂ are marked (markKa2), with none
   either. */
const KA1 = { margin: 2 };
function readKa1(x, y, y1, pks, L, yraw, w, varMul){
  const k = L.l2/L.l1, st = meanStep(x), vk = 1/(1 - L.r*L.r), at = pks.map(pk=> pk.idx);
  const lowest = (a, b)=>{ let m = Math.min(a, b); for (let j = m + 1; j <= Math.max(a, b); j++) if (y[j] < y[m]) m = j; return m; };
  const rising = (e, o)=> o >= 0 && o < y1.length && y1[o] > y1[e];
  const R = pks.map((pk, i)=>{
    const top = refineIdx(y, pk.idx, 3), t = x[top], d = splitAt(t, k), ends = [nearestIdx(x, t - d - KA1.margin*st), nearestIdx(x, t + KA1.margin*st)];
    const own = [i ? lowest(at[i-1], pk.idx) : 0, i < pks.length - 1 ? lowest(pk.idx, at[i+1]) : y.length - 1];
    const a = Math.max(Math.min(...ends), Math.min(...own)), b = Math.min(Math.max(...ends), Math.max(...own));
    let m = Math.min(Math.max(top, a), b);
    for (let j = a; j <= b; j++) if (y1[j] > y1[m]) m = j;
    const g = halfCross(x, y1, m), edge = (m === a && rising(a, a - 1)) || (m === b && rising(b, b + 1));
    return { top, edge, k1: { idx: m, pos: x[m], h: y1[m], fwhm: g ? Math.abs(g.xr - g.xl) : NaN, sig: halfSigma(x, y1, g, yraw, w, varMul, vk) } };
  });
  markKa2(x, y, y1, pks, R, k, st);
  pks.forEach((pk, i)=>{ pk.k1 = R[i].edge || pk.ka2Of !== undefined ? null : R[i].k1; });
}
/* A peak that is another's resolved Kα₂ (v649, the user's decision: marked, never removed; the
   peaks are the user's, v603): a lower peak's Kα₂ resolved (δ there KA2.res of its Kα₁ FWHM at
   least: closer, a Kα₂ makes no top of its own), its top within KA2.tol of that FWHM (KA2.steps
   of the pattern's step at least) from where that Kα₁ puts its Kα₂, and I₁ at its top under
   KA2.own of the doublet's there (a Kα₂ alone leaves nothing; a reflection of its own there keeps
   its own Kα₁), or no Kα₁ top of its own (a Kα₂ shoulder, a Lorentzian Kα₁'s flank under it); its
   top the one found (its 2θ in the table), not its FWHM's apex (the highest point within 3 of it,
   which on a Kα₂ close to its Kα₁ may be on that one's flank).
   Set on synthetic patterns (the research note in README; tests/rachinger.test.mjs): Cu at R
   0.5, 20–120°, Gaussian to Lorentzian lines of 5–150 nm, steps 0.01–0.05°, noise. In 2θ order
   (R: readKa1's readings, the pks' own): a peak marked is no other's Kα₁; pk.ka2Of, that peak's
   2θ as detected. */
const KA2 = { res: 0.45, tol: 0.5, steps: 2, own: 0.3 };
function markKa2(x, y, y1, pks, R, k, st){
  pks.forEach((p, i)=>{
    const t = p.idx, q = pks.slice(0, i).find((o, j)=>{
      const g = R[j].k1, w = g.fwhm, at = ttScaled(g.pos, k);
      return !R[j].edge && o.ka2Of === undefined && at - g.pos >= KA2.res*w && Math.abs(x[t] - at) <= Math.max(KA2.steps*st, KA2.tol*w);
    });
    if (q && (R[i].edge || y1[t] < KA2.own*y[t])) p.ka2Of = q.detPos;
  });
}
/* The Kα₁ readings as the assignment, the cell's shift and the sizes take a processing's peaks
   (v649): each kept peak with a Kα₁ (a Kα₂ peak none) at its Kα₁ 2θ and width, its doublet peak
   beside it (src). */
const ka1Peaks = pks => pks.filter(pk=> pk.k1).map(pk=> ({ pos: pk.k1.pos, detPos: pk.k1.pos, idx: pk.k1.idx, height: pk.k1.h, fwhmClassic: pk.k1.fwhm, fwhm: pk.k1.fwhm, fwhmSig: pk.k1.sig, manual: pk.manual, src: pk }));
/* A Kα₂ peak's Kα₁ peak (pk.ka2Of: its 2θ as detected; pr: the processing; A, A1: the doublet's and
   the Kα₁'s assignments, or null), as the table and peaks.csv name it: its hkl, its Kα₁'s where it
   has one, else its doublet's, else none (''); and its 2θ (at). Its words, plain: ka2Text. */
function ka2Ref(pk, pr, A, A1){
  const q = pr.peaks.find(o=> o.detPos === pk.ka2Of), r1 = A1 && A1.rows.find(r=> r.pk.src === q), r = A && A.rows.find(r=> r.pk === q);
  return { label: (r1 && r1.label) || (r && r.label) || '', at: pk.ka2Of };
}
const ka2Text = R => `Kα₂ of ${R.label || `the peak at ${R.at.toFixed(3)}°`}`;

/* Its peaks on that smoothing and baseline (sm: smoothingOf's), the processing the card
   keeps (with its keys): those the peak search finds, those added by hand (manual, their
   2θ) and the detected ones removed (removed, their detected 2θ) marked so, each with its
   FWHM and that width's counting uncertainty (f.varMul: the counts' variance factors).
   Within its window (pr.win, v600): the peaks searched there, those added by hand outside it
   left out while they are (kept: the window widened, or Whole, brings them back); their
   widths read on the whole pattern, as the smoothing and the baseline are made. (v649) With
   its lines (L: linesOf's; none known by default) where a Kα₂ is taken off: the curve less it
   (ka1, Rachinger's), each kept peak's Kα₁ (readKa1) and those as peaks (ka1Proc: { peaks },
   ka1Peaks); else none (null). */
const NO_LINES = { on: false, why: 'none' };
function processingOf(f, sm, pr, manual, removed, u, L = NO_LINES){
  const x = f.x;
  const yraw       = f.y;
  const { smoothed, snip, detSub } = sm;
  const r = winAt(pr.win, x);
  // (to v517 also the raw pattern less the baseline, a fourth array a pattern that nothing read)
  // Peak detection on the smoothed, SNIP-subtracted profile (robust to noise)
  const peaks      = findPeaks(x, detSub, pr.pkHeight, pr.pkProm, pr.pkDist, u, winIdx(x, r));
  // Re-inject manually added peaks (survive param changes, cleared on reset); one with
  // no position (an add on a stale index could store one, to v473, and a save keep it)
  // is skipped.
  (manual||[]).filter(pos=> Number.isFinite(pos) && (!r || (pos >= r[0] && pos <= r[1]))).forEach(pos=>{
    const idx = nearestIdx(x, pos);
    peaks.push({pos, height:detSub[idx], prominence:peakProminence(detSub, idx), idx, manual:true});
  });
  peaks.sort((a,b)=>a.pos-b.pos);
  // detPos = detected position (stable identity, independent of fit on/off)
  peaks.forEach(pk=>{ pk.detPos = pk.pos; });
  // Apply persistent removals (matched by detected position, with a small tolerance) to
  // the detected peaks: a manual one goes by its own ×, out of manualPeaks. (To v473 they
  // took the manual ones too: one placed by a removed peak, as to put it back by hand,
  // was hidden as it was added, and removing a peak by a manual one hid both.) A minimum
  // distance of 0 is one (v568; to v567 taken as 0.3°: a removal hid the peaks within 0.1°
  // of it too): the removed position alone, as it was detected.
  const rem = removed || [];
  const remTol = Math.min(0.1, (pr.pkDist ?? 0.3) * 0.45);
  peaks.forEach(pk=>{ pk.removed = !pk.manual && rem.some(v=> v === pk.detPos || Math.abs(v-pk.detPos) < remTol); });

  // SNIP baseline and the half-maximum FWHM.
  peaks.forEach(pk=>{
    if (pk.removed){ pk.fwhm=NaN; pk.fwhmClassic=NaN; return; }
    pk.fwhmClassic=computeFWHM(x, detSub, pk.idx); pk.fwhm=pk.fwhmClassic;
    pk.fwhmSig = fwhmSigma(x, detSub, pk.idx, yraw, smoothWidth(x, pr), f.varMul);
  });
  const subtracted = detSub, kept = peaks.filter(pk=> !pk.removed);
  const ka1 = L.on ? rachinger(x, detSub, L) : null;
  if (ka1) readKa1(x, detSub, ka1, kept, L, yraw, smoothWidth(x, pr), f.varMul);
  return {smoothed, baseline:snip, snip, subtracted, peaks, lines: L, ka1, ka1Proc: ka1 ? { peaks: ka1Peaks(kept) } : null};
}

/* ---- The standard: the Caglioti fit, the instrumental width ----
   Caglioti instrumental resolution: FWHM² = U·tan²θ + V·tanθ + W (θ = Bragg angle).
   Least squares on FWHM² (linear in U, V, W; at least 3 peaks), each peak weighted
   by 1/(2·FWHM·σ)², σ its width's counting uncertainty (fwhmSigma): to first order
   the sum minimised is χ² = Σ((FWHM − fit)/σ)², so a weak peak, whose width is less
   certain, counts for less, and χ²/(n − 3), the reduced χ², says whether the curve
   follows the peaks within their counting errors (≈ 1) or not (well above 1). A
   peak with no σ (a flat crossing) is given the largest of the others'. The
   standard errors are (XᵀWX)⁻¹'s, scaled by √χ²_red where it is above 1, so that a
   curve the peaks do not follow does not get errors as if they did. With no σ at
   all the fit is unweighted, its errors from the residual variance. Also given: R²
   (weighted) and the residuals on the FWHM itself, in degrees. */
const cagAt = (uvw, th)=>{ const t = Math.tan(th); return uvw[0]*t*t + uvw[1]*t + uvw[2]; };
function fitCaglioti(pts){
  const n = pts.length;
  if (n < 3) return null;
  const sv = pts.map(p=> p.s).filter(v=> isFinite(v) && v > 0);
  const weighted = sv.length > 0, sMax = weighted ? Math.max(...sv) : NaN;
  const w = pts.map(p=> weighted ? 1/(2*p.b*(isFinite(p.s) && p.s > 0 ? p.s : sMax))**2 : 1);
  const A=[[0,0,0],[0,0,0],[0,0,0]], b=[0,0,0];
  pts.forEach((p, k)=>{
    const t=Math.tan(p.th), x=[t*t, t, 1], y=p.b*p.b;
    for (let i=0;i<3;i++){ b[i]+=w[k]*x[i]*y; for (let j=0;j<3;j++) A[i][j]+=w[k]*x[i]*x[j]; }
  });
  const uvw = solveLinear(A, b);
  if (!(uvw && uvw.every(isFinite))) return null;
  const ys = pts.map(p=> p.b*p.b), W = w.reduce((a, v)=> a + v, 0);
  const ym = ys.reduce((a, v, k)=> a + w[k]*v, 0)/W;
  const chi2 = pts.reduce((a, p, k)=> a + w[k]*(ys[k] - cagAt(uvw, p.th))**2, 0);
  const tss = ys.reduce((a, v, k)=> a + w[k]*(v - ym)**2, 0);
  const dof = n - 3, red = dof > 0 ? chi2/dof : NaN;
  const scale = weighted ? Math.max(1, red) : red;
  // (XᵀWX)⁻¹, a column at a time
  const inv = [0, 1, 2].map(j=> solveLinear(A, [0, 1, 2].map(i=> i === j ? 1 : 0)));
  const se = [0, 1, 2].map(i=> inv[i] && dof > 0 ? Math.sqrt(Math.max(0, scale*inv[i][i])) : NaN);
  const res = pts.map(p=> p.b - Math.sqrt(Math.max(0, cagAt(uvw, p.th))));
  return { uvw, se, n, dof, weighted, chi2r: weighted ? red : NaN, r2: tss > 0 ? 1 - chi2/tss : NaN,
           s: weighted ? NaN : Math.sqrt(red),
           rms: Math.sqrt(res.reduce((a, v)=> a + v*v, 0)/n), maxRes: Math.max(...res.map(Math.abs)) };
}
// The standard's peaks the instrumental width is taken from (its processing's, those kept
// with a width), in 2θ order, and the Caglioti fit to them (null with fewer than 3).
function instrModelOf(peaks){
  const pts = peaks
    .filter(pk=>!pk.removed && isFinite(pk.fwhm))
    .map(pk=>({x:pk.pos, th:(pk.pos/2)*Math.PI/180, b:pk.fwhm, s:pk.fwhmSig}))
    .sort((a,b)=>a.x-b.x);
  return { pts, fit: fitCaglioti(pts) };
}
/* The standard's model, which the card keeps by its processing pr (xrd-peaks.js modelOf): its
   doublet's widths' (instrModelOf), and (v649) where a Kα₂ is taken off its Kα₁ widths' (k1,
   Rachinger's: the samples' Kα₁ sizes are corrected by it; else null, the doublet's serving them:
   the standard's peaks are Kα₁ alone, or its lines are not known). */
const stdModelOf = pr => ({ ...instrModelOf(pr.peaks), k1: pr.ka1Proc ? instrModelOf(pr.ka1Proc.peaks) : null });
// Instrumental FWHM (deg) at any 2θ from the standard's model, via the Caglioti
// fit (evaluable at arbitrary angles, incl. between/beyond the standard's peaks).
// Falls back to piecewise-linear interpolation when fewer than 3 standard peaks.
function instrBetaOf(m, twoTheta){
  if (!m || !m.pts.length) return 0;
  const pts = m.pts;
  if (m.fit) return Math.sqrt(Math.max(0, cagAt(m.fit.uvw, (twoTheta/2)*Math.PI/180)));
  // Fallback (<3 peaks): linear interpolation / clamp
  if (twoTheta <= pts[0].x) return pts[0].b;
  if (twoTheta >= pts[pts.length-1].x) return pts[pts.length-1].b;
  for (let k=0; k<pts.length-1; k++){
    if (twoTheta >= pts[k].x && twoTheta <= pts[k+1].x){
      // Two peaks at one angle (a manual peak on a detected one) span nothing.
      const d = pts[k+1].x - pts[k].x, t = d > 0 ? (twoTheta-pts[k].x)/d : 0;
      return pts[k].b + (pts[k+1].b-pts[k].b)*t;
    }
  }
  return pts[pts.length-1].b;
}
/* The 2θ span of the standard's peaks, each end widened by that peak's FWHM: beyond
   it the instrumental width is extrapolated (the Caglioti curve, or the end peaks'
   widths held), not measured. Within a FWHM of an end peak a sample peak is taken for
   that same reflection, and needs no warning. */
function stdSpanOf(m){
  if (!m || !m.pts.length) return null;
  const a = m.pts[0], b = m.pts[m.pts.length-1];
  return [a.x - a.b, b.x + b.b, a.x, b.x];
}

/* ---- The sizes ---- */
// Scherrer size (nm) from a FWHM (deg) at 2θ pos, with editable K and λ (Å): the size
// WITHOUT instrumental correction (raw β)
function scherrerD(betaDeg, pos, K, lam){
  if (!isFinite(betaDeg) || betaDeg <= 0) return NaN;
  const bRad = betaDeg * Math.PI/180, thRad = (pos/2) * Math.PI/180;
  return (K * lam / (bRad * Math.cos(thRad))) / 10; // nm (λ in Å → /10)
}
// Size WITH instrumental correction: β² = β_obs² − β_instr² (m: the standard's model)
function sizeCorr(betaDeg, pos, K, lam, m){
  if (!isFinite(betaDeg) || betaDeg <= 0) return NaN;
  const bInstr = instrBetaOf(m, pos);
  return scherrerD(Math.sqrt(Math.max(0, betaDeg*betaDeg - bInstr*bInstr)), pos, K, lam);
}
/* A peak narrower than the instrument at its angle leaves no width for the crystallite
   size: physically it cannot happen, so when it does the standard is at fault (its
   peaks wider than they should be, or misread). Such a peak has no corrected size;
   the peak table says so. */
function belowInstr(betaDeg, pos, m){
  if (!m || !isFinite(betaDeg) || betaDeg <= 0) return false;
  return betaDeg <= instrBetaOf(m, pos);
}

/* (v649) A peak's size, the most correct one (the user's decision: to v648 the size and the
   instrument-corrected one side by side): corrected for the instrument where a standard is in use
   (m: its model; sizeCorr), else Scherrer's of its width. */
const sizeOf = (betaDeg, pos, K, lam, m)=> m ? sizeCorr(betaDeg, pos, K, lam, m) : scherrerD(betaDeg, pos, K, lam);
/* Some sizes summarised: their mean and their spread — the standard deviation, with n − 1 (the
   peaks are a sample of the crystallites) — and the box of the same spread, under the keys k
   ('dbl' the doublet's, 'ka1' the Kα₁'s: v649) and N, Mean, Std, Box, Vals. */
function sizeSummary(v, k, { meanArr, stdArr, boxStats }){
  const n = v.length;
  return { [k+'N']: n, [k+'Mean']: n ? meanArr(v) : NaN, [k+'Std']: n > 1 ? stdArr(v) : NaN, [k+'Box']: boxStats(v), [k+'Vals']: v };
}
/* The classic crystallite sizes of a sample's kept peaks (pr: its processing, fp: its
   settings, m: the standard's model or null), summarised (sizeSummary, under k), with how many
   are narrower than the instrument (k + 'Below', which have no size) and how many lie beyond the
   standard's peaks (k + 'Outside', k + 'Span'). A sample with a CIF (A: its assignment,
   sampleAssign's; v575), those assigned to its reflections alone: the sizes of its species.
   (v649) Its Kα₁'s too (k 'ka1': pipesOf's ka1, pr its Kα₁ peaks, λ its λ₁, m the standard's Kα₁
   model). */
function sampleSizes(pr, fp, m, std, u, A = null, k = 'dbl'){
  const v = [], span = m ? stdSpanOf(m) : null;
  let below = 0, outside = 0;
  if (pr && !std){
    (A ? A.rows.filter(r=> r.refl.length).map(r=> r.pk) : pr.peaks.filter(pk=>!pk.removed)).forEach(pk=>{
      const s = sizeOf(pk.fwhmClassic, pk.detPos, fp.K, fp.lambda, m);
      if (isFinite(s)) v.push(s);
      if (belowInstr(pk.fwhmClassic, pk.detPos, m)) below++;
      if (span && isFinite(pk.fwhmClassic) && (pk.detPos < span[0] || pk.detPos > span[1])) outside++;
    });
  }
  return { ...sizeSummary(v, k, u), [k+'Below']: below, [k+'Outside']: outside, [k+'Span']: span };
}
/* (v649) A sample's two readings, as its sizes, its table, the chart and the CSVs take them: the
   doublet's (dbl: its processing pr, its settings fp, the standard's model m, its assignment A),
   and where a Kα₂ is taken off (pr.ka1Proc) the Kα₁'s (ka1: its Kα₁ peaks, its settings at λ₁, the
   standard's Kα₁ model, m.k1, or its own where it has none: Kα₁ alone, or its lines not known —
   its widths taken as they are; the assignment of those, A1); else null. */
function pipesOf(pr, fp, m, A, A1){
  return { dbl: { pr, fp, m, A }, ka1: pr && pr.ka1Proc ? { pr: pr.ka1Proc, fp: { ...fp, lambda: pr.lines.l1 }, m: m && (m.k1 || m), A: A1 } : null };
}
/* The crystallite sizes as box plots, by species (v575; to v574 one series, every sample's):
   by sample, a box per sample with a CIF over its assigned peaks' sizes; by peak, a box per
   reflection of a species over its samples' sizes there; each species a series in its
   colour, and (v649) where a Kα₂ is taken off its Kα₁ sizes a second beside it, lighter (to v648,
   with a standard in use, its corrected sizes); the mean ± the standard deviation written above
   each box. */
/* The card's CIFs' colours (v631, the user's request: the Scherrer card's own, none of the Rietveld
   card's; to v629 the species', the chart's alone, in the order the samples brought them, the
   list's keys and the ticks the Rietveld card's): a species a colour, by its place among the
   list's species (cifColors), its list keys, its ticks and its series in the size chart the same.
   None the sample plot's curves draw with (its smoothing's blue, its peaks' green, its baseline's
   orange, its widths' red, its window's magenta, v649 its Kα₁ curve's violet), as v575–v629's first
   and third were; and the lighter one of the Kα₁ sizes (v649; to v648 the corrected ones'). */
const CIF_COLORS = ['#e05f8a', '#2bb5a8', '#d4a72c', '#8f7bff', '#ff7a59', '#a0785a'];
const lighter = c => '#' + [1, 3, 5].map(i=> Math.round(parseInt(c.slice(i, i + 2), 16)*0.55 + 255*0.45).toString(16).padStart(2, '0')).join('');
/* The series (sps: the species' names; rows: sizeRows', each with its species' index sp): each
   species that has a box, in its colour (colorOf(name, i): the card's, cifColors'; by default
   the i-th of the palette), and (v649) its Kα₁ sizes where a row of it has them, lighter, each
   then named without and with Rachinger (to v648 the corrected sizes beside, "corr."). */
function sizeSeries(rows, sps, colorOf = (_, i)=> CIF_COLORS[i % CIF_COLORS.length]){
  const out = [];
  sps.forEach((name, i)=>{
    const own = rows.filter(r=> r.sp === i), color = colorOf(name, i), two = own.some(r=> r.ka1Box);
    if (own.some(r=> r.dblBox)) out.push({ k:'dbl', sp: i, name: two ? name + ', without Rachinger' : name, color });
    if (two) out.push({ k:'ka1', sp: i, name: name + ', with Rachinger (Kα₁)', color: lighter(color) });
  });
  return out;
}
// A row's own series (its species': the doublet's, then the Kα₁'s), and where each box ends on
// top: its whisker, or an outlier above it.
const seriesOf = (SER, r)=> SER.filter(m=> m.sp === r.sp);
const boxTop = b => Math.max(b.hi, ...b.out);
const sizeTops = (rows, SER) => rows.flatMap(r=> seriesOf(SER, r).map(m=> r[m.k+'Box']).filter(Boolean).map(boxTop)).filter(v=> isFinite(v) && v > 0);
// The largest of some maxima, for a global normalisation: 1 only when there is
// nothing above zero to normalise by (a floor of 1 left data below 1 unnormalised).
function topOf(maxima){ const m = Math.max(-Infinity, ...maxima); return m > 0 ? m : 1; }

/* ---- The samples' CIFs (v575) ----
   Each sample of a card may be given a CIF, one or none: its species is the phase the CIF
   reads as (xrd-rv-model.js prepOf, as the Rietveld card reads its phases; the species' name
   the phase's), its reflections those of that phase's cell and symmetry over the pattern's
   range at the sample's wavelength (the λ its sizes take: phaseReflections), and each of its
   peaks is assigned to the reflections within a tolerance of its 2θ, 1.5 times its FWHM and
   0.1° at least (a peak with no FWHM: 0.1°; v613, the user's request, to v612 half its FWHM: a
   cell off its CIF's by Δa/a moves a peak by 2·tanθ·Δa/a, more than half its FWHM at high
   angle, 0.40° at 120° for 0.2 %): one there, that one; several, all of them, their hkl
   together, (110)/(101); none, unassigned. A sample's sizes and those by reflection take its
   assigned peaks alone; a sample with no CIF has its peaks listed, not grouped, and is in
   neither. To v574 the samples' peaks were matched with one another by their positions,
   which reflections closer than a FWHM could swap. From v576 to v602, where λ named a tube's
   line, the reflections were placed at its Kα2 too, and a peak whose nearest line within its
   tolerance was a reflection's Kα2, with a taller peak below assigned to that reflection, was
   named "(hkl) Kα2" and left out of the sizes: among reflections close together a peak on its
   own line was taken for another's Kα2, and of samples alike but for their intensities a peak
   was named so in some and not in others. The peaks are the user's to choose, a Kα2 one too.
   (v607) Where λ is a tube's Kα mean, a reflection takes a peak from its 2θ at that tube's Kα1
   to its 2θ at λ, each end widened by the peak's tolerance: a resolved Kα1 peak sits at Kα1's
   2θ, an unresolved doublet's top between the two (to v606 its 2θ at λ alone: from about 95°
   on a narrow Kα1 peak lay beyond its tolerance of it, unassigned, or not, as noise moved its
   top and its width). */
// A sample's CIF, its file's name and its text; anything else, none.
const cifEntry = v => v && typeof v === 'object' && typeof v.file === 'string' && typeof v.cif === 'string' ? { file: v.file, cif: v.cif } : null;
/* As a state holds it (v576; to v575 each sample its text, a CIF given to ten samples saved ten
   times): its file's name and the place of its text in the state's pool (texts, each text
   once, added there where it is not yet: cifRef); a sample's entry read back from it, or one
   with its text in it, as a file left out holds it (cifIn: anything else none). */
function cifRef(q, texts){
  let at = texts.indexOf(q.cif);
  if (at < 0) at = texts.push(q.cif) - 1;
  return { file: q.file, ref: at };
}
const cifIn = (v, texts)=> cifEntry(v && typeof v === 'object' && Number.isInteger(v.ref) && Array.isArray(texts) && typeof texts[v.ref] === 'string' ? { file: v.file, cif: texts[v.ref] } : v);
// Its phase (prepOf's, kept by its text), or null: none, or one that does not read as a CIF.
function phaseOfCif(q){
  if (!q) return null;
  try { return prepOf(q.cif, q.file); } catch(e){ return null; }
}
// The tolerance of a peak of FWHM w (°2θ), and its reflections within it, its ends included
// (to 10⁻⁹°, a difference's rounding), in 2θ order (refl: phaseReflections', a reflection with
// its 2θ at Kα1 too, tt1, from there to its 2θ at λ: sampleAssign).
const ASSIGN = { frac: 1.5, floor: 0.1 };
const assignTol = w => Math.max(ASSIGN.floor, Number.isFinite(w) && w > 0 ? ASSIGN.frac*w : 0);
const peakRefl = (pk, refl)=>{ const tol = assignTol(pk.fwhmClassic) + 1e-9; return refl.filter(r=> pk.detPos >= (r.tt1 ?? r.tt) - tol && pk.detPos <= r.tt + tol); };
// Their label: each one's hkl in brackets, '/' between them, "(110)/(101)"; none, ''.
const reflLabel = rs => rs.map(r=> '(' + hklText(r.hkl) + ')').join('/');
/* The Kα1 of the tube whose Kα mean, (2·Kα1 + Kα2)/3, a sample's λ is (v607): the anode's
   (xrd-instr.js ANODE_LINES) within MEAN_TOL of it (the λ selector's Cu Kα is, its digits a
   little other than the table's; a tube's Kα1 and its mean are 0.0012 Å apart at least); NaN
   for any other λ (a Kα1, a Kα2, a value of one's own). */
const MEAN_TOL = 2e-4;
// (v631) The tube whose Kα mean or Kα1 λ is, within MEAN_TOL: its Kα1 and Kα2 (a1, a2) and whether
// λ is its Kα mean (mean); null for any other λ.
function tubeOf(lam){
  for (const [a1, a2] of Object.values(ANODE_LINES)){
    const mean = Math.abs(lam - (2*a1 + a2)/3) <= MEAN_TOL;
    if (mean || Math.abs(lam - a1) <= MEAN_TOL) return { a1, a2, mean };
  }
  return null;
}
function kAlpha1Of(lam){
  const t = tubeOf(lam);
  return t && t.mean ? t.a1 : NaN;
}
// The 2θ (°) of a line at 2θ tt, its wavelength multiplied by k (Bragg's law; past 180°, 180°).
const ttScaled = (tt, k)=> 360/Math.PI*Math.asin(Math.min(1, k*Math.sin(tt*Math.PI/360)));
/* A sample's assignment: its phase (prep) and species (sp, its name), its reflections over
   its pattern f's range at the wavelength lam (refl; reflOf: phaseReflections, which the
   card keeps), and each kept peak of its processing pr, in their order, with its reflections
   within its tolerance and their label (rows; none, ''); null with no CIF (q), one that does
   not read as one, or no processing. With lam a tube's Kα mean (v607), that tube's Kα1 (lam1;
   else NaN): each reflection with its 2θ there too (tt1), those whose Kα1 2θ the range takes
   with them. (v631) With a shift sh ({ c, z }: the cell's d scaled by 1 + c, a zero z in °2θ;
   refinedAssign), each reflection where the shifted cell puts it, its CIF's 2θ kept (cif: { tt,
   tt1 }), those the range then takes; the CIF's reflections are listed over the range widened
   by the largest shift taken (SHIFT), one list for every shift (reflOf keeps it). (v649) one: λ
   taken as a single line whatever it is, the Kα₁ readings' (Rachinger's) at their λ₁: no span to
   a Kα mean. */
function sampleAssign(f, pr, lam, q, reflOf = phaseReflections, sh = null, one = false){
  const prep = phaseOfCif(q);
  if (!prep || !pr) return null;
  const a = f.x[0], b = f.x[f.x.length - 1], lo = Math.min(a, b), hi = Math.max(a, b), lam1 = one ? NaN : kAlpha1Of(lam);
  const top = lam1 > 0 ? ttScaled(hi, lam/lam1) : hi, withK1 = r => lam1 > 0 ? { ...r, tt1: ttScaled(r.tt, lam1/lam) } : r;
  const refl = !sh ? reflOf(prep, lam, lo, top).map(withK1)
    : reflOf(prep, lam, ttScaled(Math.max(0, lo - SHIFT.zero), 1 - SHIFT.cell), ttScaled(top + SHIFT.zero, 1 + SHIFT.cell)).map(withK1)
      .map(r=> ({ ...r, tt: shiftTt(r.tt, sh), ...(lam1 > 0 ? { tt1: shiftTt(r.tt1, sh) } : {}), cif: { tt: r.tt, tt1: r.tt1 } }))
      .filter(r=> r.tt >= lo && (r.tt1 ?? r.tt) <= hi);
  const rows = pr.peaks.filter(pk=> !pk.removed).map(pk=>{ const rs = peakRefl(pk, refl); return { pk, refl: rs, label: reflLabel(rs) }; });
  return { prep, sp: prep.name, lam1, refl, rows };
}
/* ---- (v631) The sample's cell shifted from its CIF's, refined from its peaks ----
   A cell other than its CIF's (a solid solution, strain) moves each peak by −2·tanθ·Δd/d, a zero
   error by a constant: at high angle beyond a peak's tolerance, unassigned or named wrong. So the
   card refines the shift from the peaks it names with confidence (isolated: not placed by hand, a
   width of its own, twice its tolerance at least from the scan's ends, one reflection within its
   tolerance and every other beyond twice it, that reflection no other such peak's) and names
   every peak again by the shifted reflections, until those peaks are the same (SHIFT.rounds at
   most). It starts from the cell factor, on a grid of
   SHIFT.grid over ±SHIFT.cell, under which the most peaks are named with confidence (of several
   as many, the nearest the CIF's: the CIF's own where it is one), so that a shift that takes the
   peaks beyond their tolerance from the low angles up is found too. Weighted least squares on
   their 2θ: from SHIFT.min2 such peaks the cell factor c (Δd/d) and the zero z, from SHIFT.min1
   the cell alone; a peak whose residual is beyond SHIFT.sig times the residuals' robust spread
   (and its own sd) left out, one at a time (a Kα2 peak named, its Kα1 one beyond its tolerance);
   a parameter within SHIFT.sig of its sd dropped (the zero first, where both are), the rest
   refitted, none left none taken.
   Each 2θ's sd the pattern's step over √12 (a peak's top is a point of the pattern) and SHIFT.top
   of the peak's width (where a top lies on the smoothed pattern: a neighbour, the smoothing's box
   wider than the peak on a coarse scan), in quadrature. A Kα doublet moves a peak's top from its
   Kα1 line (resolved) up to its centroid, a third of the split (the two unresolved), and the
   smoothing, a box wider than narrow lines, up to half the split. So
   where λ is a tube's Kα1 or Kα mean (a lab pattern, as a rule with its Kα2: a monochromator's
   Kα1 alone reads within the doublet's reach, below) a reflection's 2θ is taken a quarter of the
   split above its Kα1 2θ, that quarter added to its sd in quadrature; at any other λ its 2θ there,
   its line taken alone; the sds scaled up by the fit's χ² where it is over its degrees of freedom.
   There a shift that moves none of its peaks by more than that quarter (the doublet's reach: Cu's
   cell 0.062 %) is not taken: a Kα doublet under the peaks could give it. A cell factor beyond
   SHIFT.cell or a zero beyond SHIFT.zero is not taken either; the CIF's cell is kept, and the card
   says why. No sample displacement (its shift goes as cosθ): over a lab scan it is the zero and a
   little of the cell, too close to both to be told apart from them. */
const SHIFT = { sig: 3, cell: 0.02, zero: 0.5, min1: 3, min2: 5, rounds: 5, grid: 0.001, top: 0.05 };
// A line at 2θ tt (its CIF's) shifted by sh ({ c, z }).
const shiftTt = (tt, sh)=> ttScaled(tt, 1/(1 + sh.c)) + sh.z;
// The distance (°2θ) of a peak at x from a reflection, from its Kα1 2θ to its 2θ where it has both.
const reflDist = (x, r)=> Math.max(0, (r.tt1 ?? r.tt) - x, x - r.tt);
/* The peaks named with confidence in an assignment A (above; and none within twice its tolerance
   of the scan's ends [lo, hi], its top and its width cut short there), each its 2θ (x), its
   reflection's CIF 2θ (t; with the tube whose Kα1 or Kα mean λ is, tubeOf, its Kα doublet's: a
   quarter of the split above its Kα1 line) and that 2θ's sd (s), with the pattern's step; by the
   reflection's place (key). */
function shiftPoints(A, step, [lo, hi], tube){
  const cand = A.rows.flatMap(r=>{
    const pk = r.pk, w = pk.fwhmClassic, tol = assignTol(w), q = r.refl[0];
    if (pk.manual || !(w > 0) || Math.min(pk.detPos - lo, hi - pk.detPos) < 2*tol || r.refl.length !== 1 || A.refl.some(o=> o !== q && reflDist(pk.detPos, o) <= 2*tol)) return [];
    // (its Kα1 line: at the Kα mean its 2θ there, at Kα1 its 2θ; a quarter of its split to Kα2 above)
    const c = q.cif || q, k1 = c.tt1 ?? c.tt, quarter = tube ? (ttScaled(k1, tube.a2/tube.a1) - k1)/4 : 0;
    return [{ x: pk.detPos, t: k1 + quarter, s: Math.hypot(step/Math.sqrt(12), SHIFT.top*w, quarter), key: A.refl.indexOf(q) }];
  });
  return cand.filter(p=> cand.filter(o=> o.key === p.key).length === 1);
}
/* The shift fitted to the points (shiftPoints') with the parameters par ('c', 'z'), by Gauss–Newton
   from none (a line moves as the arcsine of its cell's scale: nearly linear within SHIFT), each
   point weighed by its sd; the points beyond the residuals' spread left out (above): { c, z, sd:
   { c, z }, n (the points kept) }, a parameter left out 0, its sd NaN; null where fewer than two
   points more than the parameters are left. */
function fitShift(pts, par){
  let use = pts;
  for (;;){
    if (use.length < par.length + 2) return null;
    const P = { c: 0, z: 0 }, at = p => shiftTt(p.t, P), dc = p => -360/Math.PI*Math.tan((at(p) - P.z)*Math.PI/360)/(1 + P.c);
    const cols = par.map(k=> k === 'c' ? dc : ()=> 1), sum = f => use.reduce((s, p)=> s + f(p)/(p.s*p.s), 0);
    let N = [];
    for (let it = 0; it < 20; it++){
      N = par.map((_, i)=> par.map((__, j)=> sum(p=> cols[i](p)*cols[j](p))));
      const d = solve2(N, par.map((_, i)=> sum(p=> cols[i](p)*(p.x - at(p)))));
      par.forEach((k, i)=>{ P[k] += d[i]; });
      if (d.every(v=> !(Math.abs(v) >= 1e-13))) break;
    }
    const u = use.map(p=> (p.x - at(p))/p.s), spread = 1.4826*median(u.map(Math.abs)), worst = u.reduce((w, v, i)=> Math.abs(v) > Math.abs(u[w]) ? i : w, 0);
    if (Math.abs(u[worst]) > SHIFT.sig*Math.max(1, spread)){ use = use.filter((_, i)=> i !== worst); continue; }
    const scale = Math.max(1, u.reduce((s, v)=> s + v*v, 0)/(use.length - par.length)), inv = solve2(N, null), sd = { c: NaN, z: NaN };
    par.forEach((k, i)=>{ sd[k] = Math.sqrt(scale*inv[i][i]); });
    return { c: P.c, z: P.z, sd, n: use.length };
  }
}
const median = v =>{ const o = [...v].sort((a, b)=> a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m])/2; };
// The 1×1 or 2×2 system N·d = g solved (g null: N's inverse).
function solve2(N, g){
  if (N.length === 1) return g ? [g[0]/N[0][0]] : [[1/N[0][0]]];
  const [[a, b], [c, d]] = N, det = a*d - b*c, inv = [[d/det, -b/det], [-c/det, a/det]];
  return g ? [inv[0][0]*g[0] + inv[0][1]*g[1], inv[1][0]*g[0] + inv[1][1]*g[1]] : inv;
}
/* The shift the points support (above), the Kα doublet's reach r (a fraction of the cell: (Kα2 −
   Kα1)/Kα1 over 4 at a tube's Kα1 or Kα mean, else 0): { n (the points kept), par (the parameters
   kept, 'c' and/or 'z'), c, z, sd } where one is taken; else { n (the points), why }: 'few' (under
   SHIFT.min1 points), 'none' (no parameter beyond SHIFT.sig sd), 'doublet' (no peak moved beyond
   the doublet's reach) or 'large' (one beyond its bound), these two with the fit's par, c, z, sd. */
function shiftOf(pts, r){
  const n = pts.length;
  if (n < SHIFT.min1) return { n, why: 'few' };
  let par = n >= SHIFT.min2 ? ['c', 'z'] : ['c'];
  for (;;){
    // (a parameter the points do not fix, its sd infinite or none, dropped first; with too few
    // points kept, every one; of two not significant, the zero: the cell is what is sought)
    const F = fitShift(pts, par), sig = par.map(k=> F ? Math.abs(F[k])/F.sd[k] || 0 : 0), wz = par.indexOf('z');
    const w = wz >= 0 && sig[wz] < SHIFT.sig ? wz : sig.indexOf(Math.min(...sig));
    if (sig[w] >= SHIFT.sig){
      const out = { par: par.join(''), ...F };
      if (Math.abs(F.c) > SHIFT.cell || Math.abs(F.z) > SHIFT.zero) return { ...out, why: 'large' };
      return r > 0 && pts.every(p=> Math.abs(shiftTt(p.t, F) - p.t) <= ttScaled(p.t, 1 + r) - p.t) ? { ...out, why: 'doublet' } : out;
    }
    par = par.filter((_, i)=> i !== w);
    if (!par.length) return { n, why: 'none' };
  }
}
/* A sample's assignment (sampleAssign) with its cell's shift refined (above): the shift taken
   (shift: shiftOf's, its why none where one is taken) and every peak named by the reflections it
   moves; with none taken the CIF's own assignment, as before (to v629 always). Null as
   sampleAssign's. (v649) one: the Kα₁ readings' (pr: their processing's ka1Proc, λ their λ₁), each a
   line alone: no Kα doublet's quarter of the split, no doublet's reach. */
function refinedAssign(f, pr, lam, q, reflOf = phaseReflections, one = false){
  const A0 = sampleAssign(f, pr, lam, q, reflOf, null, one);
  if (!A0) return null;
  const step = meanStep(f.x), ends = scanRange(f), t = one ? null : tubeOf(lam), r = t ? (t.a2 - t.a1)/t.a1/4 : 0;
  const same = (a, b)=> a.length === b.length && a.every((p, i)=> p.x === b[i].x && p.t === b[i].t);
  // (the start: the grid's cell factor under which the most peaks are named with confidence)
  let pts = shiftPoints(A0, step, ends, t);
  for (let k = 1; k <= Math.round(SHIFT.cell/SHIFT.grid); k++) for (const c of [k*SHIFT.grid, -k*SHIFT.grid]){
    const P = shiftPoints(sampleAssign(f, pr, lam, q, reflOf, { c, z: 0 }, one), step, ends, t);
    if (P.length > pts.length) pts = P;
  }
  let S = shiftOf(pts, r);
  for (let k = 0; !S.why && k < SHIFT.rounds; k++){
    const A = sampleAssign(f, pr, lam, q, reflOf, S, one), next = shiftPoints(A, step, ends, t);
    if (same(next, pts)) return { ...A, shift: S };
    pts = next; S = shiftOf(pts, r);
  }
  return S.why ? { ...A0, shift: S } : { ...sampleAssign(f, pr, lam, q, reflOf, S, one), shift: S };
}
/* The shift's words (S: refinedAssign's shift), the table's line under the rule's (xrd-peaks-html.js
   shiftHtml) and the CSVs' (v633): its parameters with their sds; why the CIF's cell was kept (too
   few peaks named with confidence, none significant, within the Kα doublet's reach, beyond its
   bound), the shift found where there is one. */
const pct = v => (v < 0 ? '−' : '+') + Math.abs(v*100).toFixed(3) + ' %', deg = v => (v < 0 ? '−' : '+') + Math.abs(v).toFixed(3) + '°';
const shiftParts = S => [...(S.par.includes('c') ? [`cell ${pct(S.c)} (± ${(S.sd.c*100).toFixed(3)})`] : []), ...(S.par.includes('z') ? [`zero ${deg(S.z)} (± ${S.sd.z.toFixed(3)})`] : [])].join(', ');
const SHIFT_WHY = {
  few: S => `${S.n} peak${S.n === 1 ? '' : 's'} named with confidence, ${SHIFT.min1} needed`,
  none: S => `no shift beyond ${SHIFT.sig} sd from its ${S.n} peaks named with confidence`,
  doublet: S => `the shift found (${shiftParts(S)}) moves no peak beyond what a Kα doublet under it can`,
  large: S => `the shift found (${shiftParts(S)}) is beyond ${SHIFT.cell*100} % in the cell or ${SHIFT.zero}° in the zero`,
};
const shiftWhy = S => SHIFT_WHY[S.why](S);
// The samples' species (A: their assignments), each once, in the samples' order.
const speciesOf = A => [...new Set(A.filter(Boolean).map(a=> a.sp))];
/* The size chart's rows (by: 'sample' or 'peak') from the samples' readings (P: pipesOf's, each
   its doublet's and its Kα₁'s processing, settings, standard's model and assignment; v649), each
   with its species (sp: its index among speciesOf's; species: its name). By sample, each sample
   with a CIF, its species' sizes (sampleSizes), the doublet's and the Kα₁'s; by peak, each
   reflection (its label) a species' peaks are assigned to by either, in the species' order then
   in 2θ (by 1/d: the Kα₁'s at λ₁, the doublet's at λ), its boxes over its samples' sizes there,
   each sample's the mean of its peaks there (one, as a rule), each in ps ({ k, dbl, ka1 }). A
   reflection's label under the chart its hkl alone (v576; to v575, with two species or more, its
   species' name before it, cut in the middle where it did not fit): its species is its series',
   the boxes' colour, named in the legend. */
function sizeRows(by, fs, P, u){
  const sps = speciesOf(P.map(p=> p.dbl.A));
  if (by !== 'peak') return fs.flatMap((f, k)=>{
    const { dbl: d, ka1: q } = P[k];
    return d.A ? [{ name: f.name, label: f.label, sp: sps.indexOf(d.A.sp), species: d.A.sp, ...sampleSizes(d.pr, d.fp, d.m, false, u, d.A),
      ...(q && q.A ? sampleSizes(q.pr, q.fp, q.m, false, u, q.A, 'ka1') : {}) }] : [];
  });
  const groups = new Map();
  P.forEach((p, k)=>{
    const sp = p.dbl.A && p.dbl.A.sp;
    for (const [key, q] of [['dbl', p.dbl], ['ka1', p.ka1]]){
      if (!q || !q.A) continue;
      const own = new Map();
      q.A.rows.forEach(r=>{
        const d = r.refl.length ? sizeOf(r.pk.fwhmClassic, r.pk.detPos, q.fp.K, q.fp.lambda, q.m) : NaN;
        if (!isFinite(d)) return;
        if (!own.has(r.label)) own.set(r.label, { at: Math.sin(r.refl[0].tt*Math.PI/360)/q.fp.lambda, v: [] });
        own.get(r.label).v.push(d);
      });
      own.forEach((o, hkl)=>{
        const g = sp + '\n' + hkl;
        if (!groups.has(g)) groups.set(g, { sp: sps.indexOf(sp), species: sp, hkl, at: o.at, ps: [] });
        const ps = groups.get(g).ps;
        let e = ps.find(x=> x.k === k);
        if (!e) ps.push(e = { k, dbl: NaN, ka1: NaN });
        e[key] = u.meanArr(o.v);
      });
    }
  });
  return [...groups.values()].sort((g, h)=> g.sp - h.sp || g.at - h.at).map(g=> ({ name: `${g.species} ${g.hkl}`, label: g.hkl,
    sp: g.sp, species: g.species, hkl: g.hkl, ps: g.ps, ...sizeSummary(g.ps.map(q=> q.dbl).filter(isFinite), 'dbl', u), ...sizeSummary(g.ps.map(q=> q.ka1).filter(isFinite), 'ka1', u) }));
}
/* The card's CIFs (v606, its phases' list, xrd-phases.js; to v605 a selector offered the tab's):
   those it holds (list) and every sample's (cifs) not among them, in that order, each once (by
   its file's name and text: sameCif). Its list as saved holds them all, so that one a sample
   brings in (a project of before, a sample taken back in) stays as it was placed. */
const sameCif = (a, b)=> !!a && !!b && a.file === b.file && a.cif === b.cif;
function cifList(list, cifs){
  const out = [];
  for (const v of [...list, ...cifs]){ const q = cifEntry(v); if (q && !out.some(o=> sameCif(o, q))) out.push(q); }
  return out;
}
// The list a state holds (cifList, its texts in cifTexts: cifIn), none where it has none.
const listIn = s => (Array.isArray(s.cifList) ? s.cifList : []).map(v=> cifIn(v, s.cifTexts));
/* The list's CIFs as its rows take them (xrd-phases.js): those that read as one (phaseOfCif),
   each its place in the list as its id, and its species' colour (cifColors; v629: its key, as its
   ticks on the plot are drawn, anaTicks; to v628 no key, the plot drew no phase). */
function cifPhases(list, cifs){
  const rows = cifList(list, cifs).map((q, i)=> ({ id: i, ...q, prep: phaseOfCif(q) })).filter(q=> q.prep), col = cifColors(rows);
  return rows.map(q=> ({ ...q, color: col.get(q.prep.name) }));
}
// The species' colours (CIF_COLORS) by their place among the list's (rows: cifPhases'), the first
// CIF of each name placing it: two CIFs of one phase, one species, one colour.
function cifColors(rows){
  const col = new Map();
  rows.forEach(q=>{ if (!col.has(q.prep.name)) col.set(q.prep.name, CIF_COLORS[col.size % CIF_COLORS.length]); });
  return col;
}
// A sample's CIF's colour (q): its species' in the list (cifPhases); none, ''.
function cifColor(list, cifs, q){
  const p = phaseOfCif(q), row = p && cifPhases(list, cifs).find(o=> o.prep.name === p.name);
  return row ? row.color : '';
}
/* The CIFs of the tab's cards (list, { file, cif }: every Rietveld card's phases' and every
   Scherrer card's list's, in the cards' order: xrd.js cifPool), each once (by its file's name
   and text), those that read as a CIF, each with its phase's name and the text it is offered
   under (+ CIF's menu: the name; with its file's where two share it). */
function cifPool(list){
  const seen = new Set(), out = [];
  for (const v of list){
    const q = cifEntry(v), key = q && q.file + '\n' + q.cif, prep = q && !seen.has(key) && phaseOfCif(q);
    if (!prep) continue;
    seen.add(key);
    out.push({ ...q, name: prep.name });
  }
  return out.map(p=> ({ ...p, text: out.filter(o=> o.name === p.name).length > 1 ? `${p.name} (${p.file})` : p.name }));
}

/* ---- The settings ----
   Per-field mode: 'shared' | 'per'. Defaults: peak-search fields per-sample, rest shared.
   (N is the smoothing's chip, blWin the baseline's width's; win the window's, v600.) */
const modeDef = std => std ? { N:'shared', blWin:'shared', pkHeight:'shared', pkProm:'shared', pkDist:'shared', win:'shared' }
  : { N:'shared', blWin:'shared', pkHeight:'per', pkProm:'per', pkDist:'per', K:'shared', lambda:'shared', win:'shared' };
/* Shared param values (defaults); the standard's own start unsmoothed, and never
   share anything (one file), nor size anything: no K, no λ (v610: to v609 the samples'
   defaults, which sized its peaks in standard.csv at 0.9 and Cu Kα1 whatever its tube; a
   state's K and λ of the standard not read).
   smoothPts, the smoothing's width, and snipPts, the SNIP's whole width, are numbers of
   points of the pattern (v608, the user's request): 20 and 400, 0.26° and 5.2° at a step of
   0.013°. New settings: a state's widths in °2θ (smoothW, snipW, v511–v607) are not read,
   nor its points to v510 (N, blWin, the half-width), its widths then the defaults. win: the
   window the peaks are searched in (v600, xrd-win.js), the whole pattern. The baseline's box
   (blOn, v463–v648) is gone (v649): a state's is not read, the baseline always taken off. */
const FIELD_DEF = { smoothPts:20, snipPts:400, pkHeight:5, pkProm:3, pkDist:0.3, K:0.9, lambda:1.540598, win:WHOLE };
// (the sizes' settings, the samples' alone)
const SIZE_KEYS = new Set(['K', 'lambda']);
const sharedDef = std => std ? { ...Object.fromEntries(Object.entries(FIELD_DEF).filter(([k])=> !SIZE_KEYS.has(k))), smoothPts:0 } : FIELD_DEF;
// (the SNIP one point at least, one pass on each side, whatever is set)
const FIELD_MIN   = { smoothPts:0, snipPts:1, pkHeight:0, pkProm:0, pkDist:0, K:1e-6, lambda:1e-6 };
// The widths (a width below its least is none: numOf), and the chip each setting goes under.
const WIDTHS = new Set(['smoothPts', 'snipPts']);
const modeOf = k => k === 'smoothPts' ? 'N' : k === 'snipPts' ? 'blWin' : k;

/* A state's settings as a restore takes them (a project read in may hold anything): a
   value that is no number, or a width below its least, none (the default, or the shared
   value), another below its least that least. */
const objOf = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
const numOf = (q, k)=> !Number.isFinite(q[k]) ? undefined : WIDTHS.has(k) ? (q[k] >= FIELD_MIN[k] ? q[k] : undefined) : Math.max(FIELD_MIN[k], q[k]);
// A sample's own settings, those of its card's (def: its defaults; the standard's no K, no λ):
// its numbers, its window where it has one (an entry of a project before v600 has none: Whole,
// the shared one).
function entryOf(q, def = FIELD_DEF){
  const o = {};
  for (const k in FIELD_MIN){ const v = k in def ? numOf(q, k) : undefined; if (v !== undefined) o[k] = v; }
  if (q.win !== undefined) o.win = winOf(q.win);
  return o;
}
/* A sample's own settings as it comes into a card: its shared values (shared), as an entry.
   Every way in makes them here (v587): a file added, the standard's replaced, a file taken
   back in with none, a card's state holding none for it (readState: a card made or switched
   to with its files there), a Scherrer card's settings kept by one of the other kind (xrd.js,
   xrd-model.js keptSlots). To v586 a card made with its files there had {blOn: true}, one
   there before them the shared values: the same results, another state. */
const newEntry = shared => entryOf(objOf(shared));
// A file's params (pp: its own entry; respects per-field shared/per mode)
function fileParams(pp, paramMode, shared){
  const g = k => paramMode[modeOf(k)]==='shared' ? shared[k] : (pp[k] ?? shared[k]);
  return { smoothPts:g('smoothPts'), snipPts:g('snipPts'), pkHeight:g('pkHeight'), pkProm:g('pkProm'), pkDist:g('pkDist'),
    ...('K' in shared ? { K:g('K'), lambda:g('lambda') } : {}), win:g('win') || WHOLE };
}

/* The card's state as saved (c: its settings, its peaks added and removed by hand, the
   samples' CIFs (v575: none for the standard), its list of CIFs (v606), what the size chart
   is by, the normalisation). The samples' CIFs (cif) and the list's (cifList, where it has
   any) each its file's name and its text's place in cifTexts, where each text is once
   (v576: cifRef; none, no cifTexts). */
function stateOf({ std, perParams, manualPeaks, removedPeaks, cifs, list, shared, paramMode, sizeBy, norm }){
  const texts = [], cif = std ? null : cifs.map(v=>{ const q = cifEntry(v); return q && cifRef(q, texts); });
  const listed = std ? [] : cifList(list, cifs).map(q=> cifRef(q, texts));
  return { perParams: perParams.map(q=>({...q})), manualPeaks: manualPeaks.map(a=>a.slice()), removedPeaks: removedPeaks.map(a=>a.slice()),
    ...(cif ? { cif } : {}), ...(listed.length ? { cifList: listed } : {}), ...(texts.length ? { cifTexts: texts } : {}),
    shared: {...shared}, paramMode: {...paramMode}, sizeBy, norm };
}
/* Every setting from the state s (the card's restore), each set whether the state holds
   it or not: a value it has none of, or one that is no number (a project read in may
   hold anything), the default; a sample's own number only where it is one (the shared
   value otherwise); a sample it holds no entry for, a new one's (newEntry: the shared values, v587). Up to v484 the
   shared values and the modes were merged over those in use: an undo past the box's
   untick, or a project without it, kept the box as it was left (the baseline off, the
   widths and sizes changed), and a list holding something else than lists (a project
   read in) threw. n: the files included. The normalisation is the card's to read
   (utils.js normOf). The samples' CIFs (v575), each a file's name and text or none (its
   text in the state's pool, cifTexts, or in its entry: cifIn); the card's list (v606), its
   own and every sample's (cifList: a state of before has the samples' alone). */
function readState(s, std, n){
  const obj = objOf;
  s = obj(s);
  const SHARED_DEF = sharedDef(std), MODE_DEF = modeDef(std);
  const arr = (a, make)=> Array.isArray(a) ? a.slice(0, n).concat(Array.from({ length: Math.max(0, n - a.length) }, make)) : Array.from({ length: n }, make);
  const sh = obj(s.shared), pm = std ? {} : obj(s.paramMode);
  const shared = {}, paramMode = {};
  for (const k in FIELD_MIN) if (k in SHARED_DEF) shared[k] = numOf(sh, k) ?? SHARED_DEF[k];
  shared.win = winOf(sh.win);
  for (const k in MODE_DEF) paramMode[k] = pm[k] === 'shared' || pm[k] === 'per' ? pm[k] : MODE_DEF[k];
  const perParams = arr(s.perParams, ()=> null).map(q=> q == null ? newEntry(shared) : entryOf(obj(q), SHARED_DEF));
  const posOf = a => Array.isArray(a) ? a.filter(Number.isFinite) : [];
  const manualPeaks = arr(s.manualPeaks, ()=> []).map(posOf);
  const removedPeaks = arr(s.removedPeaks, ()=> []).map(posOf);
  const sizeBy = s.sizeBy === 'peak' ? 'peak' : 'sample';
  const cifs = arr(std ? null : s.cif, ()=> null).map(v=> cifIn(v, s.cifTexts));
  const list = std ? [] : cifList(listIn(s), cifs);
  return { shared, paramMode, perParams, manualPeaks, removedPeaks, cifs, list, sizeBy };
}

/* ---- The CSVs ---- */
// Assemble a "wide" CSV from {h,v} columns, padded to the longest column.
function wideCsv(cols, { csvLine }){
  const maxLen = Math.max(0, ...cols.map(c=>c.v.length));
  let t = csvLine(cols.map(c=>c.h));
  for (let i=0;i<maxLen;i++) t += csvLine(cols.map(c=> i<c.v.length ? c.v[i] : ''));
  return t;
}
// Diffractogram block: refined (smoothed−SNIP, normalised by mx) + raw + smoothed + SNIP background;
// (v649) where a Kα₂ is taken off, the refined curve less it (Rachinger's, normalised alike).
function diffractoCols(f, pr, kp, mx, { fmtNum }){
  return [
    {h:'2Theta_'+f.label,                          v:f.x.map(x=>fmtNum(x,6))},
    {h:f.label,                                    v:pr.subtracted.map(v=>fmtNum(v/mx,6))},
    {h:'Raw_'+f.label,                             v:f.y.map(v=>fmtNum(v,6))},
    // (the widths in points, as the fields give them: v608; v511–v607 in °2θ)
    {h:`Smoothed_${f.label} (w=${widthText(kp.smoothPts)} pts)`,          v:pr.smoothed.map(v=>fmtNum(v,6))},
    {h:`SNIP_background_${f.label} (W=${widthText(kp.snipPts)} pts)`, v:pr.snip.map(v=>fmtNum(v,6))},
    ...(pr.ka1 ? [{h:'Ka1_Rachinger_'+f.label, v:pr.ka1.map(v=>fmtNum(v/mx,6))}] : []),
  ];
}
/* Classic peak-search block: 2θ, a sample's species and hkl (sp; v575: A its assignment,
   sampleAssign's, both empty with none; a peak of none, unassigned) and its reflections' 2θ at λ
   (v633: where the cell's shift puts them, then the CIF's; several joined by '/', as the hkl
   are), rel. intensity, FWHM, and a sample's crystallite size, corrected by the standard's model
   m where there is one (v649: to v648 a second column, the corrected size beside the raw one); the
   standard's (std) its widths' σ in its place (v610: to v609 a size as well, at 0.9 and Cu Kα1).
   (v649) Where a Kα₂ is taken off (pr.ka1Proc), each peak's Kα₁ beside: its 2θ, its hkl and their 2θ (A1:
   the Kα₁'s assignment), its FWHM, its size at λ₁ (m1: the standard's Kα₁ model) or the
   standard's σ, and a note: a Kα₂ peak's Kα₁ peak (ka2Text), or none of its own. The peaks of a
   window (v600) say it in their 2θ's head. */
const NO_KA1 = 'no Kα₁ top of its own';
function peakCols(f, pr, kp, { std, m, m1, sp, A, A1 }, { fmtNum }){
  const pks=pr.peaks.filter(pk=>!pk.removed), r = winAt(kp.win, f.x), num = (v, d)=> isFinite(v) ? fmtNum(v, d) : '';
  const maxH=Math.max(...pks.map(pk=>pk.height))||1;
  // (v633: the reflections' 2θ, where the cell's shift puts them, and their CIF's)
  const tts = at => A ? A.rows.map(r=> r.refl.map(q=> fmtNum(at(q).tt, 4)).join('/')) : pks.map(()=> '');
  const cols=[
    {h:'Peak_2Theta_'+f.label+(r ? ` (window ${winText(r)})` : ''), v:pks.map(pk=>fmtNum(pk.pos,6))},
    ...(sp ? [{h:'Peak_Species_'+f.label, v:pks.map(()=> A ? A.sp : '')}, {h:'Peak_hkl_'+f.label, v:A ? A.rows.map(r=> r.label || 'unassigned') : pks.map(()=> '')},
      {h:'Peak_hkl_2Theta_'+f.label, v:tts(q=> q)}, {h:'Peak_hkl_2Theta_CIF_'+f.label, v:tts(q=> q.cif || q)}] : []),
    {h:'Peak_RelIntensity_'+f.label, v:pks.map(pk=>fmtNum(pk.height/maxH,6))},
    {h:'Peak_FWHM_deg_'+f.label,     v:pks.map(pk=>num(pk.fwhmClassic, 5))},
    // The standard's: each width's counting uncertainty, the Caglioti fit's weights; a sample's size.
    std ? {h:'Peak_FWHM_sigma_deg_'+f.label, v:pks.map(pk=>num(pk.fwhmSig, 5))}
      : {h:'Peak_Size_nm_'+f.label,      v:pks.map(pk=>num(sizeOf(pk.fwhmClassic,pk.detPos,kp.K,kp.lambda,m), 3))},
  ];
  if (!pr.ka1Proc) return cols;
  const lam1 = pr.lines.l1, row1 = new Map(A1 ? A1.rows.map(q=> [q.pk.src, q]) : []);
  const tts1 = at => pks.map(pk=>{ const q = row1.get(pk); return q ? q.refl.map(o=> fmtNum(at(o).tt, 4)).join('/') : ''; });
  return [...cols,
    {h:'Peak_Ka1_2Theta_'+f.label, v:pks.map(pk=> pk.k1 ? fmtNum(pk.k1.pos, 6) : '')},
    ...(sp ? [{h:'Peak_Ka1_hkl_'+f.label, v:pks.map(pk=> A1 && pk.k1 ? row1.get(pk).label || 'unassigned' : '')}, {h:'Peak_Ka1_hkl_2Theta_'+f.label, v:tts1(q=> q)},
      {h:'Peak_Ka1_hkl_2Theta_CIF_'+f.label, v:tts1(q=> q.cif || q)}] : []),
    {h:'Peak_Ka1_FWHM_deg_'+f.label, v:pks.map(pk=> pk.k1 ? num(pk.k1.fwhm, 5) : '')},
    std ? {h:'Peak_Ka1_FWHM_sigma_deg_'+f.label, v:pks.map(pk=> pk.k1 ? num(pk.k1.sig, 5) : '')}
      : {h:'Peak_Ka1_Size_nm_'+f.label, v:pks.map(pk=> pk.k1 ? num(sizeOf(pk.k1.fwhm, pk.k1.pos, kp.K, lam1, m1), 3) : '')},
    {h:'Peak_Ka1_note_'+f.label, v:pks.map(pk=> pk.ka2Of !== undefined ? ka2Text(ka2Ref(pk, pr, A, A1)) : pk.k1 ? '' : NO_KA1)},
  ];
}
// One sample's size columns, as the chart and the table give them: the doublet's (k 'dbl'), the
// Kα₁'s (k 'ka1', v649; to v648 the corrected sizes').
const SIZE_COLS = ['nm', 'std_nm', 'n', 'median_nm', 'Q1_nm', 'Q3_nm'];
const sizeCsvHead = k => SIZE_COLS.map(c=> (k === 'ka1' ? 'Crystallite_size_Ka1_' : 'Crystallite_size_') + c);
function sizeCsvCells(st, k, { fmtNum }){
  const n = st[k+'N'], b = st[k+'Box'], num = v => isFinite(v) ? fmtNum(v, 2) : '';
  return n === undefined ? SIZE_COLS.map(()=> '') : [num(st[k+'Mean']), n > 1 ? num(st[k+'Std']) : '', String(n), b ? num(b.med) : '', b ? num(b.q1) : '', b ? num(b.q3) : ''];
}
/* (v633) A sample's cell shift (A: its assignment, refinedAssign's): the cell's Δd/d and the zero
   with their sds where the shift taken fitted them, the peaks named with confidence it rests on,
   and whether it was applied or why not (shiftWhy, the table's words); a sample of no CIF none.
   (v649) The Kα₁'s too, its heads after Ka1_. */
const SHIFT_HEAD = ['Cell_shift_percent', 'Cell_shift_sd_percent', 'Zero_shift_deg', 'Zero_shift_sd_deg', 'Shift_peaks', 'Shift_status'];
function shiftCells(A, { fmtNum }){
  const S = A && A.shift;
  if (!S) return SHIFT_HEAD.map(()=> '');
  const has = k => !S.why && S.par.includes(k), val = (k, f)=> has(k) ? [fmtNum(f*S[k], 4), fmtNum(f*S.sd[k], 4)] : ['', ''];
  return [...val('c', 100), ...val('z', 1), String(S.n), S.why ? 'not applied: ' + shiftWhy(S) : 'applied'];
}
/* The CSVs, each named after the card (pre: "<name> - "); the standard's in one file. The
   card's files, their processings (procs) and settings (fps), the samples' readings (pipes:
   pipesOf's, v649: the doublet's and the Kα₁'s, each with the standard's model and its
   assignment, refinedAssign's, its cell's shift with it; the standard's, its processing alone),
   the Results' normalisation. (v649) Where a Kα₂ is taken off in any sample, the Kα₁'s sizes, cell
   shift and peaks beside the doublet's (Ka1 in their heads), and each sample's lines (linesText);
   a size is corrected for the instrument where a standard is in use (Instrument_corrected), and
   only then (to v648 the raw and the corrected side by side). */
function csvTables(pre, { files: fs, procs: processed, fps, pipes, norm, std }, u){
  const { maxArr, csvLine, fmtNum } = u;
  if (!fs.length || !processed.length) return [];
  if (std){
    // Everything about the standard in one file: diffractogram + peaks (normalised
    // against its own max, as it stands alone).
    const own = maxArr(processed[0].subtracted)||1;
    return [{name:'standard.csv', text:wideCsv([...diffractoCols(fs[0], processed[0], fps[0], own, u), ...peakCols(fs[0], processed[0], fps[0], { std: true }, u)], u)}];
  }
  const all = fs.map((f,k)=>k), two = pipes.some(p=> p.ka1), m = pipes[0].dbl.m;
  // Normalization factors (match the results plots): local = own max, global = shared
  // max, none = 1 (the counts as they are).
  const gmaxSub = topOf(all.map(k=>maxArr(processed[k].subtracted)));
  const refinedNorm = k => norm==='local' ? (maxArr(processed[k].subtracted)||1) : norm==='none' ? 1 : gmaxSub;
  const entries = [];
  // diffractograms.csv — every sample's refined/raw/smoothed/SNIP columns.
  { const cols=[]; all.forEach(k=>cols.push(...diffractoCols(fs[k], processed[k], fps[k], refinedNorm(k), u)));
    if (cols.length) entries.push({name:pre + 'diffractograms.csv', text:wideCsv(cols, u)}); }
  // Crystallite size (classic) — per-sample summary: its species (v575; none, no CIF), its
  // sizes' mean ± std, n, and the box the chart draws (a sample with a CIF, its species'); its
  // cell's shift (v633: shiftCells); the Kα₁'s and its lines (v649).
  { let ct = csvLine(['Sample', 'Species', 'Instrument_corrected', ...sizeCsvHead('dbl'), ...(two ? sizeCsvHead('ka1') : []), ...SHIFT_HEAD, ...(two ? SHIFT_HEAD.map(h=> 'Ka1_' + h) : []), 'Ka2_Rachinger']);
    all.forEach(k=>{
      const { dbl: d, ka1: q } = pipes[k], st = sampleSizes(d.pr, d.fp, d.m, false, u, d.A), st1 = q ? sampleSizes(q.pr, q.fp, q.m, false, u, q.A, 'ka1') : {};
      ct += csvLine([fs[k].label, d.A ? d.A.sp : '', m ? 'yes' : 'no', ...sizeCsvCells(st, 'dbl', u), ...(two ? sizeCsvCells(st1, 'ka1', u) : []),
        ...shiftCells(d.A, u), ...(two ? shiftCells(q && q.A, u) : []), linesText(processed[k].lines)]);
    });
    entries.push({name:pre + 'crystallite_size.csv', text:ct}); }
  // crystallite_size_by_peak.csv — per reflection of a species (v575: its species and hkl;
  // to v574 per reflection the samples shared, matched by position, its mean 2θ): the
  // summary over its samples, then each sample's size there (the samples with a CIF); the Kα₁'s.
  { const rows = sizeRows('peak', fs, pipes, u), by = all.filter(k=> pipes[k].dbl.A);
    if (rows.length){
      const own = (r, key)=> by.map(k=>{ const q = r.ps.find(x=> x.k === k); return q && isFinite(q[key]) ? fmtNum(q[key], 2) : ''; });
      let ct = csvLine(['Species', 'hkl', ...sizeCsvHead('dbl'), ...(two ? sizeCsvHead('ka1') : []), ...by.map(k=> 'Crystallite_size_nm_' + fs[k].label), ...(two ? by.map(k=> 'Crystallite_size_Ka1_nm_' + fs[k].label) : [])]);
      rows.forEach(r=>{ ct += csvLine([r.species, r.hkl, ...sizeCsvCells(r, 'dbl', u), ...(two ? sizeCsvCells(r, 'ka1', u) : []), ...own(r, 'dbl'), ...(two ? own(r, 'ka1') : [])]); });
      entries.push({name:pre + 'crystallite_size_by_peak.csv', text:ct});
    } }
  // peaks.csv — classic peaks of every sample, with its species and their hkl (v575); the Kα₁'s.
  { const cols=[]; all.forEach(k=>{ const { dbl: d, ka1: q } = pipes[k]; if (processed[k].peaks.some(pk=>!pk.removed)) cols.push(...peakCols(fs[k], processed[k], fps[k], { m: d.m, m1: q && q.m, sp: true, A: d.A, A1: q && q.A }, u)); });
    if (cols.length) entries.push({name:pre + 'peaks.csv', text:wideCsv(cols, u)}); }
  return entries;
}

/* =========================================================
   THE CARD'S WIRING, WORKED OUT (v561; to v560 inside xrd-peaks.js's closure)
   What xrd-peaks.js's functions decide, as plain functions of plain values or of the
   instance's state S (its settings, peaks and choices: xrd-peaks.js makeState), with no
   page: the fields read and written, a width's hint, the λ preset, the processing's keys,
   what the plot draws (its curves, its marks and their colours), the Results' stacked
   patterns and the size chart's layout, the chips switched, peaks removed and placed by
   hand, the per-sample arrays the file list keeps aligned, the state taken back.
========================================================= */
// The decimal fields: a setting's key → its input's id's end (the standard has no K, λ).
const fieldInputs = std => std ? { smoothPts:'Smooth', snipPts:'BlWin', pkHeight:'PkHeight', pkProm:'PkProm', pkDist:'PkDist' }
  : { smoothPts:'Smooth', snipPts:'BlWin', pkHeight:'PkHeight', pkProm:'PkProm', pkDist:'PkDist', K:'K', lambda:'Lambda' };
// Per-field shared/per-sample toggles (one segmented control per editable field): a chip's
// id's end → its mode's key; the fields that change the sizes alone (K: no processing; v649, λ
// no more, the lines Rachinger takes off may be its tube's: linesOf), and those of the peak
// search (a change of one brings its removed peaks back).
const TOGGLES = { W:'win', N:'N', Bl:'blWin', H:'pkHeight', P:'pkProm', D:'pkDist', K:'K', L:'lambda' };
const SIZE_ONLY = new Set(['K']);
const PEAK_SEARCH = new Set(['pkHeight','pkProm','pkDist']);

// A field's value as stored (key: its setting; text: the field's, a numeric field's, textdata.js
// fieldNum): the value typed, at least its least, none its default (to v607 a width's in °2θ
// kept exact as written, its 4 digits shown).
const fieldIn = (key, text)=> Math.max(FIELD_MIN[key], fieldNum(text) ?? FIELD_DEF[key]);
/* The fields read into the store (vals: each setting's value, in the fields' order): for the
   sample on show (k), its own where its chip is one, else the shared; with no file (n: the
   files), every value into the shared ones, those a file loaded starts from. */
function takeInputs(S, k, vals, n){
  const own = m => S.paramMode[m]!=='shared' && n > 0;
  for (const key in vals){
    if (!own(modeOf(key))) S.shared[key] = vals[key];
    else { if (!S.perParams[k]) S.perParams[k] = {}; S.perParams[k][key] = vals[key]; }
  }
}
// The window chosen (w: xrd-win.js's) for the sample on show (k), as a field is (takeInputs).
function setWin(S, k, w, n){
  if (S.paramMode.win === 'shared' || !n) S.shared.win = w;
  else { if (!S.perParams[k]) S.perParams[k] = {}; S.perParams[k].win = w; }
}
/* What a width's field (id: Smooth, BlWin) spans on the 2θ axis of the pattern on show, at its
   step st (label: the pattern's), from the points as they are typed (text): the points times
   the step (the smoothing off at 0; the SNIP's passes on each side, as computeBaseline rounds
   them, in its title). The mirror of v511–v607's points beside a width in °2θ. Nothing with no
   file, or no value. → { t, tip } */
function widthHint(id, text, st, label){
  const v = fieldNum(text) ?? NaN;
  let t = '', tip = '';
  if (st > 0 && v >= 0 && isFinite(v)){
    // (in the field, two digits; in its title, four)
    const at = ` at the step of ${label}, ${widthText(st)}°`, w = widthText(v*st), t2 = `≈ ${+(v*st).toPrecision(2)}°`;
    if (id === 'Smooth'){ t = v ? t2 : 'off'; tip = v ? `${w}° across${at}` : 'No smoothing'; }
    else if (v > 0){ const K = Math.max(1, Math.round(v/2)); t = t2; tip = `${w}° across, ${K} point${K === 1 ? '' : 's'} on each side${at}`; }
  }
  return { t, tip };
}
// The wavelength preset the λ field's text matches (values: the selector's options'), else
// "custom".
function presetOf(text, values){
  const v = fieldNum(text) ?? NaN;
  for (const o of values){ if (o!=='custom' && Math.abs(parseFloat(o)-v) < 5e-5) return o; }
  return 'custom';
}

/* A pattern's processing's keys (xrd-peaks.js keeps it by them): the smoothing and the
   baseline by the 2θ, the intensities and their widths (k1; to v510, in points, not the
   2θ), the peaks by those, the variance factors, the peak search and the peaks added and
   removed by hand and the window, Partial (k2, v600), and the lines Rachinger takes off (L:
   linesOf's, v649). pr: its settings (fileParams); idOf: an object's own number. */
function procKeys(f, pr, manual, removed, idOf, L = NO_LINES){
  const k1 = [idOf(f.y), idOf(f.x), pr.smoothPts, pr.snipPts].join('|');
  return { k1, k2: [k1, idOf(f.varMul), pr.pkHeight, pr.pkProm, pr.pkDist, (manual||[]).join(), (removed||[]).join(), ...(pr.win.on ? [winKey(pr.win)] : []),
    L.on ? [L.l1, L.l2, L.r].join(',') : 'one'].join('|') };
}

/* ---- The plot: raw, smoothed, SNIP baseline, peaks (no fit), each pattern normalised to
   its own smoothed max (= 1) ---- */
// Peak marker colours
const PEAK_BASE = '#3f9d54';   // darker green, base
const PEAK_HOVER = '#5fcf6a';  // brighter green, transient hover
const PEAK_SEL  = '#ffffff';   // white, permanent selection
const FWHM_BASE  = '#b5292c';  // dark red, base (contrasts with the dark background)
const FWHM_HOVER = '#ff5a5a';  // brighter red, transient hover
const FWHM_SEL   = '#ff0000';  // pure red, permanent selection
// (v649) The Kα₁ curve's (Rachinger's), dashed over the smoothing: a violet that reads on either
// theme's plot, none of the curves', the peaks', the widths' or the window's colours.
const KA1_COLOR = '#8a5cff';
/* What the plot draws of pattern f and its processing pr: the raw and smoothed curves and the
   baseline (on a dense grid) over the smoothed max mx; (v649) the Kα₁ curve where a Kα₂ is taken
   off (Rachinger's, on its baseline as the smoothing is; none, null); and the marks: each kept
   peak's line once (peakMarks) and its FWHM's horizontal marker at half-maximum height, on the
   smoothed, baseline-subtracted profile (fwhmMarks). u: utils.js's maxArr, linspace,
   interpLinear. */
function anaOf(f, pr, { maxArr, linspace, interpLinear }){
  const mx = maxArr(pr.smoothed) || 1;
  const ndense = Math.min(20000, Math.max(4000, f.x.length*10));
  const dense  = linspace(f.x[0], f.x[f.x.length-1], ndense);
  const baseD  = interpLinear(f.x, pr.baseline, dense);
  const drawnPos = [], peakMarks = [], fwhmMarks = [];
  for (const pk of pr.peaks){
    if (pk.removed) continue;
    if (drawnPos.some(v=>Math.abs(v-pk.pos)<1e-9)) continue;
    drawnPos.push(pk.pos);
    peakMarks.push({pos:pk.pos});
    const gm = fwhmGeom(f.x, pr.subtracted, pk.idx);
    if (gm){
      const yDisp = (pr.baseline[gm.idx] + gm.half) / mx;
      fwhmMarks.push({pos:pk.pos, x0:gm.xl, x1:gm.xr, y:yDisp});
    }
  }
  return { mx, raw: f.y.map(v=>v/mx), smoothed: pr.smoothed.map(v=>v/mx), dense, base: baseD.map(v=>v/mx),
    ka1: pr.ka1 ? pr.ka1.map((v, j)=> (v + pr.baseline[j])/mx) : null, peakMarks, fwhmMarks };
}
/* The plot's ticks (v629), as the Rietveld card draws them before a refinement: the reflections
   of a sample's phase where its assignment puts them (A: sampleAssign's, at λ, as they name its
   peaks), those within the scan, a row in its CIF's colour (cifColor) named by the phase; none with
   no CIF (A null). Their frame (fr: xrd-rv-model.js tickFrame) under the pattern, which the plot
   draws from 0 to its normalisation's 1 (anaOf); the plot's range, [x0, x1, 0, 1.1] as without
   ticks, down to the frame's foot. */
function anaTicks(f, A, color){
  const [x0, x1] = scanRange(f), groups = A ? [{ name: A.sp, color, tt: A.refl.map(r=> r.tt).filter(t=> t >= x0 && t <= x1) }] : [];
  const fr = tickFrame(0, 1, groups.length);
  return { groups, fr, range: [x0, x1, groups.length ? fr.bottom : 0, 1.1] };
}
// The index of the value nearest pos within 0.6° (-1: none, or no pos).
function nearestOf(vals, pos){
  let best = -1, bd = Infinity;
  if (pos != null) vals.forEach((v, i)=>{ const d = Math.abs(v-pos); if (d < bd){ bd = d; best = i; } });
  return bd < 0.6 ? best : -1;
}
/* The marks' colours and widths ([stroke, width]) from the selection (sel) and the hover
   (hov): the peaks' lines (peakVals: their 2θ) and their FWHM markers (fwhmVals), which
   mirror the peak they share their 2θ with. */
function markStyles(peakVals, fwhmVals, sel, hov){
  const s = nearestOf(peakVals, sel), h = nearestOf(peakVals, hov);
  const peaks = peakVals.map((_, i)=> i === s ? [PEAK_SEL, 1.8] : i === h ? [PEAK_HOVER, 1.8] : [PEAK_BASE, 1]);
  const fwhm = fwhmVals.map(v=> s >= 0 && Math.abs(v - peakVals[s]) < 1e-9 ? [FWHM_SEL, 4]
    : h >= 0 && Math.abs(v - peakVals[h]) < 1e-9 ? [FWHM_HOVER, 4] : [FWHM_BASE, 2.2]);
  return { peaks, fwhm };
}
// The peak picked anew: the one picked again, none.
const toggled = (sel, pos)=> (sel!=null && Math.abs(pos-sel)<1e-9) ? null : pos;
// The guide of a peak being placed moved one point by an arrow (d: ±1) on the pattern's 2θ
// x, within the plot's range (xmin, xmax); from the middle, where it was nowhere (idx null).
function nudge(x, xmin, xmax, idx, d){
  const a = nearestIdx(x, xmin), b = nearestIdx(x, xmax);
  const lo = Math.min(a,b), hi = Math.max(a,b);
  if (idx==null) idx = nearestIdx(x, (xmin+xmax)/2);
  return Math.max(lo, Math.min(hi, idx + d));
}

/* ---- The Results: the patterns stacked, and the crystallite sizes ---- */
// The patterns the stack draws: those with a curve (curves[k]: its baseline-subtracted
// trace; null, none).
function stackShown(fs, curves){
  const shown = [];
  fs.forEach((f,k)=>{ if (curves[k]) shown.push(k); });
  return shown;
}
/* The stack: its range, and each pattern's trace (k: its file) normalised (norm1, exactly
   the CSV's own column; norm: 'global' the largest of all, 'local' its own, 'none' the
   curves as they are, spaced by the largest — the plot's unit) and offset (y). */
function stackOf(fs, curves, shown, norm, { maxArr }){
  const gmax = topOf(shown.map(k=>maxArr(curves[k])));
  const unit = norm==='none' ? gmax : 1, n = shown.length, baseOf = j => -j * 1.1 * unit;
  let lo=Infinity, hi=-Infinity;
  shown.forEach(k=>{ lo=Math.min(lo, fs[k].x[0]); hi=Math.max(hi, fs[k].x[fs[k].x.length-1]); });
  if (!isFinite(lo)){ lo = 0; hi = 1; }
  const traces = shown.map((k, j)=>{
    const raw = curves[k];
    const mx = norm==='local' ? (maxArr(raw)||1) : norm==='none' ? 1 : gmax;
    const norm1 = raw.map(v=> v/mx);
    return { k, norm1, y: norm1.map(v=> v + baseOf(j) + 0.05*unit) };
  });
  return { range: [lo, hi, baseOf(Math.max(0,n-1)), baseOf(0)+1.1*unit], traces };
}
// A size box's label: its mean ± its standard deviation (the mean alone, with none).
const sizeLab = (v,e)=> isFinite(e) ? `${v.toFixed(1)}±${e.toFixed(1)}` : v.toFixed(1);
/* The size chart's layout, one box per row, or a pair (rows: its samples or reflections;
   SER: its series, each species' doublet sizes and Kα₁ ones, a row's its own species': seriesOf) in
   an svg W × H: the names (fit: utils.js barNames') under it, the room the labels over the
   boxes need (measure(text): its width in px), the boxes' half-width and offsets as the bars
   had them — capped at their sizes, shrinking to fit the per-sample spacing so many samples
   don't overlap; a pair keeps its ±17 px offset unless the slot is too narrow, then the two
   scale together — and the labels under the chips in the corner (under: utils.js
   barChipYmax's bars). */
function barLayout(rows, SER, fit, measure, W, H){
  const n = rows.length, lab = (r, m)=> sizeLab(r[m.k+'Mean'], r[m.k+'Std']);
  let maxLbl=0; fit.labels.map(measure).forEach(w=>maxLbl=Math.max(maxLbl, w));
  const bottom = Math.round(26 + maxLbl*fit.sin);
  let maxValW=0;
  rows.forEach(r=> seriesOf(SER, r).forEach(m=>{ if (r[m.k+'Box']) maxValW = Math.max(maxValW, measure(lab(r, m))); }));
  const mTop=15, gap=6, plotH=H-mTop-bottom, reserve=gap+maxValW+6;
  const frac = plotH>reserve ? (1-reserve/plotH) : 0.5;
  const pxSlot = (W - 75)/(n + 1), pair = SER.some(m=> m.k === 'ka1');
  const sc = Math.min(1, (pxSlot*0.8)/66);   // 66 = full paired span at hw16/dx17
  const hw = pair ? 16*sc : Math.min(16, pxSlot*0.3), dx = pair ? 17*sc : 0;
  const offOf = mi => pair ? (mi ? dx : -dx) : 0;
  const under = [];
  rows.forEach((r, k)=> seriesOf(SER, r).forEach((m, mi)=>{ const b = r[m.k+'Box']; if (b) under.push({ x:k+1, dx:offOf(mi), top:boxTop(b), w:measure(lab(r, m)) }); }));
  return { n, bottom, mTop, gap, plotH, frac, hw, offOf, under };
}
// Its y range's top: over the tallest box, room for its label (frac: barLayout's), clear
// of the chips (chipY: barChipYmax's).
const barYmax = (tops, frac, chipY)=> Math.max(Math.max(...tops)*1.15, Math.max(...tops)/frac, chipY);
/* Its downloads' names, after the card (pre: "<name> - "): its image by what it shows (by),
   its CSVs never (v530), both, by sample and by peak (the second where a peak is assigned),
   whichever the chips show, a view alone (v528); to v529 the one on show. */
const sizeDlNames = (pre, by)=> ({ csv: ['crystallite_size.csv', 'crystallite_size_by_peak.csv'].map(x=> pre + x).join(','),
  svg: pre + (by === 'peak' ? 'XRPD_crystallite_size_by_peak.svg' : 'XRPD_crystallite_size.svg') });

/* ---- The state S's changes ---- */
/* A chip switched (key: its mode's) from the settings shown, cur (the sample on show's):
   to "all", every sample takes the value of the sample on show; to "one", every sample (n:
   the files) starts from the common value, then each is changed on its own. → the mode. */
function switchMode(S, key, cur, n){
  const mode = S.paramMode[key]==='shared' ? 'per' : 'shared';
  const keys = key==='blWin' ? ['snipPts'] : key==='N' ? ['smoothPts'] : [key];
  S.paramMode[key] = mode;
  if (mode==='shared') keys.forEach(k=>{ S.shared[k] = cur[k]; });
  else for (let i = 0; i < n; i++){ if (!S.perParams[i]) S.perParams[i] = {}; keys.forEach(k=>{ S.perParams[i][k] = cur[k]; }); }
  return mode;
}
// A peak-search field changed (key) with the sample k on show: the peaks removed come back,
// every sample's under "all".
function clearRemoved(S, key, k){
  if (S.paramMode[key]==='shared') S.removedPeaks = S.removedPeaks.map(()=>[]);
  else S.removedPeaks[k] = [];
}
/* A peak's × on file idx (det: its detected 2θ). One added by hand is deleted for good:
   dropped from manualPeaks, so the removal is independent of the peak-search params (which
   reset removedPeaks); a detected one is removed (once). */
function dropPeak(S, idx, det, manual){
  if (manual){
    if (S.manualPeaks[idx]) S.manualPeaks[idx] = S.manualPeaks[idx].filter(v=>Math.abs(v-det) >= 1e-6);
  } else {
    if (!S.removedPeaks[idx]) S.removedPeaks[idx] = [];
    if (!S.removedPeaks[idx].some(v=>Math.abs(v-det)<1e-6)) S.removedPeaks[idx].push(det);
  }
}
/* The per-sample arrays, for the file list to keep aligned with the included files (key:
   the card's). A file left out keeps its entry as it was. None: the standard's. */
const slotsOf = (S, key)=> S.std ? [] : [
  { key: key + ':params', arr:S.perParams, make: v=> v ? entryOf(objOf(v)) : newEntry(S.shared) },
  { key: key + ':manual', arr:S.manualPeaks, make: v=> v ? v.slice() : [] },
  { key: key + ':removed', arr:S.removedPeaks, make: v=> v ? v.slice() : [] },
  { key: key + ':cif', arr:S.cifs, make: cifEntry },
];
// A file added: its entries, the shared settings, no peak by hand, no CIF.
function addEntry(S){ S.perParams.push(newEntry(S.shared)); S.manualPeaks.push([]); S.removedPeaks.push([]); S.cifs.push(null); }
// The standard's file replaced or taken away (fs: its files now): its own peaks go with it.
function freshEntries(S, fs){
  S.perParams = fs.map(()=> newEntry(S.shared)); S.manualPeaks = fs.map(()=> []); S.removedPeaks = fs.map(()=> []); S.cifs = fs.map(()=> null);
  S.panel.sel = S.panel.hov = null;
}
// Every file gone (the card's list of CIFs stays, the samples' with it, as the Rietveld card's
// phases do).
function clearEntries(S){ S.list = cifList(S.list, S.cifs); S.processed=[]; S.perParams=[]; S.manualPeaks=[]; S.removedPeaks=[]; S.cifs=[]; S.panel.sel=S.panel.hov=null; }
// A sample's CIF chosen (k: its index; q: { file, cif }, one of the list's, or none: None).
function setCif(S, k, q){ S.cifs[k] = cifEntry(q); }
// CIFs taken into the list (qs: { file, cif } each, at its end; one there already not twice).
function listCifs(S, qs){ S.list = cifList(S.list, [...S.cifs, ...qs]); }
/* CIFs added (dropped, selected, or taken from another card), several at once or one: each
   into the list. Into a list that held none, the first given to every sample in use (v617, the
   user's request; to v616 the first to the sample on show alone, whatever the list held); a
   sample left out keeps its own. Into a list that held some, given to none. */
function takeCifs(S, qs){
  const first = !cifList(S.list, S.cifs).length;
  listCifs(S, qs);
  if (first && qs.length) S.cifs = S.cifs.map(()=> cifEntry(qs[0]));
}
// The list's CIF i removed (its ×): the samples that had it left with none (None).
function dropCif(S, i){
  const all = cifList(S.list, S.cifs), q = all[i];
  if (!q) return;
  S.list = all.filter(v=> v !== q);
  S.cifs = S.cifs.map(v=> sameCif(v, q) ? null : v);
}
/* A state read (readState's t) taken: every setting, the peaks by hand, the samples' CIFs and
   the list's, the chart's choice, the normalisation (norm, made valid by the card); nothing
   picked. */
function takeState(S, t, norm){
  Object.assign(S.shared, t.shared); Object.assign(S.paramMode, t.paramMode);
  ({ perParams: S.perParams, manualPeaks: S.manualPeaks, removedPeaks: S.removedPeaks, cifs: S.cifs, list: S.list, sizeBy: S.sizeBy } = t);
  S.norm = norm;
  S.panel.sel = S.panel.hov = null;
}
/* What the card shows beside its state (xrd.js shows): the peak picked in its table (panel:
   S's), given back as its tab wakes or the page is reloaded, the state restored (which
   picks none). */
const showsOf = panel => panel.sel != null ? { sel: panel.sel } : null;
function showNext(panel, v){ if (v && Number.isFinite(v.sel)) panel.sel = v.sel; }

export { nearestIdx, computeBaseline, findPeaks, computeFWHM, fwhmSigma, fwhmGeom, smoothingOf, LINES_WHY, linesOf, linesText, splitAt, rachinger, processingOf, ka2Ref,
  cagAt, fitCaglioti, instrModelOf, stdModelOf, instrBetaOf, stdSpanOf, scherrerD, sizeCorr, belowInstr, sizeOf, sizeSummary, sampleSizes, pipesOf,
  CIF_COLORS, lighter, sizeSeries, seriesOf, boxTop, sizeTops, topOf,
  cifRef, cifIn, phaseOfCif, ASSIGN, assignTol, peakRefl, reflLabel, MEAN_TOL, tubeOf, kAlpha1Of, sampleAssign, SHIFT, shiftTt, shiftPoints, fitShift, shiftOf, refinedAssign, shiftParts, shiftWhy, speciesOf, sizeRows, sameCif, cifList, listIn, cifPhases, cifColors, cifColor, cifPool,
  modeDef, FIELD_DEF, sharedDef, FIELD_MIN, WIDTHS, modeOf, objOf, entryOf, newEntry, fileParams, stateOf, readState,
  csvTables,
  fieldInputs, TOGGLES, SIZE_ONLY, PEAK_SEARCH, fieldIn, takeInputs, setWin, widthHint, presetOf, procKeys,
  PEAK_BASE, PEAK_HOVER, PEAK_SEL, FWHM_BASE, FWHM_HOVER, FWHM_SEL, KA1_COLOR, anaOf, anaTicks, nearestOf, markStyles, toggled, nudge,
  stackShown, stackOf, sizeLab, barLayout, barYmax, sizeDlNames,
  switchMode, clearRemoved, dropPeak, slotsOf, addEntry, freshEntries, clearEntries, setCif, listCifs, takeCifs, dropCif, takeState, showsOf, showNext };
