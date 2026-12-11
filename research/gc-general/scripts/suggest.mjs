/* Auto-suggestion of a declared method: the significant peaks of each chromatogram, aligned
   across the injections, and a gas proposed for each by how its area tracks the GC table's
   columns. Pure functions; the drivers are suggest-real.mjs and suggest-synth.mjs. */
import { cleanStretches } from '../../gc-negpeaks/scripts/r3-clean.mjs';

const med = a =>{ const s = Float64Array.from(a).sort(), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n/2 - 1] + s[n/2])/2) : NaN; };

/* The baseline: the clean stretches (round 3's detector) joined by straight lines through
   their ends' medians (2 s of points each), flat before the first and after the last. */
export function baseline(t, y, stretches){
  const n = t.length, knots = [];
  for (const { i0, i1 } of stretches){
    const k = Math.min(10, i1 - i0);
    knots.push([t[i0], med(y.slice(i0, i0 + k))], [t[i1 - 1], med(y.slice(i1 - k, i1))]);
  }
  if (!knots.length) return new Float64Array(n).fill(med(y));
  const b = new Float64Array(n);
  let q = 0;
  for (let i = 0; i < n; i++){
    while (q + 1 < knots.length && knots[q + 1][0] <= t[i]) q++;
    if (t[i] <= knots[0][0]) b[i] = knots[0][1];
    else if (q + 1 >= knots.length) b[i] = knots[knots.length - 1][1];
    else { const [ta, ya] = knots[q], [tb, yb] = knots[q + 1]; b[i] = tb > ta ? ya + (yb - ya)*(t[i] - ta)/(tb - ta) : ya; }
  }
  return b;
}

/* The significant peaks: on the signal less its baseline, smoothed over `smooth` s, every
   local extremum (maximum, or minimum for a negative peak) higher than k times the smoothed
   noise and as prominent; each with its apex time, height and its area between the points
   where the signal falls back to within 1 noise of the baseline (or to the valley between
   two peaks). → { peaks: [{ t, h, area, ta, tb }], sigma } */
export function detectPeaks(t, y, { smooth = 1, k = 6 } = {}){
  const cs = cleanStretches(t, y), n = t.length, dt = (t[n - 1] - t[0])/(n - 1);
  const b = baseline(t, y, cs.stretches), w = Math.max(1, Math.round(smooth/dt)), h = w >> 1;
  const s = new Float64Array(n);
  for (let i = 0; i < n; i++){ let a = 0, c = 0; for (let q = Math.max(0, i - h); q <= Math.min(n - 1, i + h); q++){ a += y[q] - b[q]; c++; } s[i] = a/c; }
  const sig = cs.maSd, lim = k*sig, peaks = [];
  for (const sign of [1, -1]){
    for (let i = 1; i < n - 1; i++){
      const v = sign*s[i];
      if (!(v > lim && v >= sign*s[i - 1] && v > sign*s[i + 1])) continue;
      // the extent: down to 1 noise, or to a valley (a local minimum of the signed signal)
      let a = i; while (a > 0 && sign*s[a - 1] > sig && !(sign*s[a - 1] > sign*s[a])) a--;
      let c = i; while (c < n - 1 && sign*s[c + 1] > sig && !(sign*s[c + 1] > sign*s[c])) c++;
      const prom = v - Math.max(sign*s[a], sign*s[c], 0);
      if (prom < lim) continue;
      let area = 0; for (let q = a; q <= c; q++) area += s[q]*dt;
      peaks.push({ t: t[i], h: sign*v, area, ta: t[a], tb: t[c] });
    }
  }
  return { peaks: peaks.sort((p, q)=> p.t - q.t), sigma: sig, s, b };
}

/* Peaks aligned across injections: every apex time of every chromatogram, single linkage
   within `gap` s, a cluster holding at most one peak a chromatogram (two of one split at their
   midpoint); kept where present in at least `minShare` of the chromatograms. → [{ t (median),
   sd, share, ta, tb (median extents), sign }] */
export function align(lists, { gap = 1, minShare = 0.2 } = {}){
  const all = lists.flatMap((L, j)=> L.map(p=> ({ ...p, j }))).sort((a, b)=> a.t - b.t);
  const groups = [];
  for (const p of all){
    const g = groups[groups.length - 1];
    if (g && p.t - g[g.length - 1].t <= gap && Math.sign(p.h) === Math.sign(g[0].h)) g.push(p); else groups.push([p]);
  }
  const out = [];
  const split = g =>{
    const seen = new Set(); let dup = false;
    for (const p of g){ if (seen.has(p.j)) dup = true; seen.add(p.j); }
    if (!dup || g.length < 2) return [g];
    let best = 1, gapMax = -1;
    for (let i = 1; i < g.length; i++) if (g[i].t - g[i - 1].t > gapMax){ gapMax = g[i].t - g[i - 1].t; best = i; }
    return [...split(g.slice(0, best)), ...split(g.slice(best))];
  };
  for (const g0 of groups) for (const g of split(g0)){
    const share = new Set(g.map(p=> p.j)).size/lists.length;
    if (share < minShare) continue;
    const ts = g.map(p=> p.t), m = med(ts);
    out.push({ t: m, sd: Math.sqrt(ts.reduce((a, v)=> a + (v - m)**2, 0)/ts.length), share, ta: med(g.map(p=> p.ta)), tb: med(g.map(p=> p.tb)), sign: Math.sign(g[0].h), n: g.length });
  }
  return out;
}

// A cluster's area in each chromatogram: the smoothed signal less baseline, integrated over its
// median extent (moved with the chromatogram's own apex where it was detected).
export function areasOf(cluster, det, tGrid){
  const dt = tGrid[1] - tGrid[0];
  return det.map(d=>{
    const own = d.peaks.find(p=> Math.abs(p.t - cluster.t) <= Math.max(1, 3*cluster.sd) && Math.sign(p.h) === cluster.sign);
    const sh = own ? own.t - cluster.t : 0, a = cluster.ta + sh, b = cluster.tb + sh;
    let area = 0; for (let i = 0; i < tGrid.length; i++) if (tGrid[i] >= a && tGrid[i] <= b) area += d.s[i]*dt;
    return area;
  });
}

// Spearman's rank correlation over the pairs where both are finite.
export function spearman(x, y){
  const P = x.map((v, i)=> [v, y[i]]).filter(([a, b])=> Number.isFinite(a) && Number.isFinite(b));
  const n = P.length;
  if (n < 4) return NaN;
  const rank = v =>{ const o = v.map((x, i)=> [x, i]).sort((a, b)=> a[0] - b[0]), r = new Float64Array(n);
    for (let i = 0; i < n;){ let j = i; while (j + 1 < n && o[j + 1][0] === o[i][0]) j++; for (let q = i; q <= j; q++) r[o[q][1]] = (i + j)/2; i = j + 1; } return r; };
  const rx = rank(P.map(p=> p[0])), ry = rank(P.map(p=> p[1])), m = (n - 1)/2;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++){ sxy += (rx[i] - m)*(ry[i] - m); sxx += (rx[i] - m)**2; syy += (ry[i] - m)**2; }
  return sxx && syy ? sxy/Math.sqrt(sxx*syy) : NaN;
}

/* Maximum-weight assignment of rows to columns (Hungarian algorithm on −w, rectangular padded).
   w[i][q] the weight (−Infinity: not allowed). → col[i] (−1: none). */
export function hungarian(w){
  const nr = w.length, nc = nr ? w[0].length : 0, n = Math.max(nr, nc), BIG = 1e6;
  const c = Array.from({ length: n }, (_, i)=> Array.from({ length: n }, (_, q)=> i < nr && q < nc && Number.isFinite(w[i][q]) ? -w[i][q] : BIG));
  const u = new Float64Array(n + 1), v = new Float64Array(n + 1), p = new Int32Array(n + 1), way = new Int32Array(n + 1);
  for (let i = 1; i <= n; i++){
    p[0] = i; let j0 = 0; const minv = new Float64Array(n + 1).fill(Infinity), used = new Uint8Array(n + 1);
    do {
      used[j0] = 1; const i0 = p[j0]; let delta = Infinity, j1 = 0;
      for (let j = 1; j <= n; j++) if (!used[j]){
        const cur = c[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]){ minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta){ delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) if (used[j]){ u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const col = new Array(nr).fill(-1);
  for (let j = 1; j <= n; j++) if (p[j] && p[j] <= nr && j <= nc && c[p[j] - 1][j - 1] < BIG) col[p[j] - 1] = j - 1;
  return col;
}

/* A gas for each peak: the table columns its area tracks (Spearman ρ, pooled over the files
   by Fisher's z weighted by n − 3), each column given to one peak at most, the assignment that
   tracks best overall (Hungarian) among the pairs of ρ ≥ rMin; with `order`, a small bonus to
   assignments whose retention order follows the columns' order within one channel (the GC
   software lists a channel's gases as they elute). The others: "system". rho[f][i][q]: file f,
   peak i, column q (NaN where the file has no such column). → [{ gas (column index or −1), r,
   runnerUp }] */
export function assignPooled(rho, nOf, { rMin = 0.5, order = null, bonus = 0.05 } = {}){
  const nP = rho[0].length, nC = rho[0][0].length;
  const R = Array.from({ length: nP }, (_, i)=> Array.from({ length: nC }, (_, q)=>{
    let z = 0, w = 0;
    rho.forEach((F, f)=>{ const r = F[i][q]; if (Number.isFinite(r) && nOf[f] > 3){ const rr = Math.max(-0.999, Math.min(0.999, r)); z += (nOf[f] - 3)*Math.atanh(rr); w += nOf[f] - 3; } });
    return w ? Math.tanh(z/w) : NaN;
  }));
  const W = R.map(row=> row.map(r=> Number.isFinite(r) && r >= rMin ? r : -Infinity));
  let col = hungarian(W);
  if (order){
    // the order bonus: peaks (by retention) and columns (by their place) of one channel in step
    const Wb = W.map((row, i)=> row.map((x, q)=> Number.isFinite(x) ? x + bonus*order(i, q, col) : x));
    col = hungarian(Wb);
  }
  return R.map((row, i)=>{
    const sorted = row.map((r, q)=> [r, q]).filter(([r])=> Number.isFinite(r)).sort((a, b)=> b[0] - a[0]);
    return { gas: col[i], r: col[i] >= 0 ? row[col[i]] : (sorted[0] ? sorted[0][0] : NaN), best: sorted[0] ? sorted[0][1] : -1, runnerUp: sorted[1] ? sorted[1][0] : NaN, R: row };
  });
}
