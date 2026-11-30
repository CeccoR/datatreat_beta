/* =========================================================
   XRD LINE BROADENING (Rietveld) — Whole Powder Pattern Modelling and the anisotropic
   broadening terms.
   - WPPM (Scardi & Leoni, Acta Cryst. A58 (2002) 190): a line's profile is the Fourier
     transform of the product of the coefficients of each cause of broadening — the
     instrument's pseudo-Voigt, the crystallites' size (the solid's own common-volume
     function along each member of the reflection's family, averaged over a log-normal
     distribution of sizes), the strain and the planar faults (each a Lorentzian, an
     exponential in L), and the axial divergence's shifts — synthesised on a grid by an
     FFT and read at the pattern's points. wppmLine.
   - Stephens' anisotropic microstrain (J. Appl. Cryst. 32 (1999) 281): the strain's
     square a quartic form of the diffraction vector's direction, invariant under the
     Laue group. quarticInvariants.
   - Planar faults (after Warren): faults on the planes of a family, each shifting the
     crystal on one side by a displacement R; a reflection h loses coherence across
     every fault where h·R is not an integer. faultTable.
   Pure functions: no DOM, importable by the page, a Worker and Node.
========================================================= */
import { gaussLegendre, lowerBound, inv3n } from './xrd-math.js';

const D2R = Math.PI/180;
const LN2 = Math.LN2;

/* ---------- FFT ---------- */
// Radix-2, in place, with the sign + (Σ x_n e^{+2πi nm/N}): the inverse transform that
// takes Fourier coefficients to the profile. Plans and work arrays are cached per N.
const PLANS = new Map();
function plan(N){
  let p = PLANS.get(N);
  if (p) return p;
  const bits = Math.round(Math.log2(N)), rev = new Uint32Array(N), cs = new Float64Array(N >> 1), sn = new Float64Array(N >> 1);
  for (let i = 0; i < N; i++){ let r = 0, x = i; for (let b = 0; b < bits; b++){ r = (r << 1) | (x & 1); x >>= 1; } rev[i] = r; }
  for (let k = 0; k < N >> 1; k++){ cs[k] = Math.cos(2*Math.PI*k/N); sn[k] = Math.sin(2*Math.PI*k/N); }
  p = { N, rev, cs, sn, re: new Float64Array(N), im: new Float64Array(N) };
  PLANS.set(N, p);
  return p;
}
function fftPlus(p){
  const N = p.N, rev = p.rev, re = p.re, im = p.im, cs = p.cs, sn = p.sn;
  for (let i = 0; i < N; i++){ const j = rev[i]; if (j > i){ let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let size = 2; size <= N; size <<= 1){
    const half = size >> 1, step = N/size;
    for (let i = 0; i < N; i += size){
      for (let j = 0, k = 0; j < half; j++, k += step){
        const a = i + j, b = a + half, wr = cs[k], wi = sn[k];
        const xr = re[b]*wr - im[b]*wi, xi = re[b]*wi + im[b]*wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
  }
}

/* ---------- quadratures (Gauss–Legendre: xrd-math) ---------- */
// The standard normal's tail below −7, Φ(−7): the log-normal's mass below the quadrature's
// range, where every common-volume function is 1.
const PHI_M7 = 1.279812543885835e-12;

/* ---------- the crystallites' common-volume functions ----------
   A(L): the fraction of a crystallite's volume that its copy shifted by L along the
   diffraction vector still overlaps (the covariogram over the volume), whose Fourier
   transform is the size profile; 2∫A dL is the volume-weighted column length, -1/A′(0)
   the area-weighted one. For the unit base bodies (ℓ the shift in their units, along a
   direction whose absolute components are a, b, c, or s across a cylinder's axis and c
   along it):
   - ball (diameter 1): 1 − 3ℓ/2 + ℓ³/2;
   - cube (edge 1): (1 − ℓa)(1 − ℓb)(1 − ℓc);
   - cylinder (diameter 1, height 1): (1 − ℓc)·(2/π)(acos ℓs − ℓs√(1 − ℓ²s²)), the overlap
     of two unit-diameter discs ℓs apart over the disc's area;
   - a polyhedron (POLYHEDRA: the octahedron, the rhombic dodecahedron; edge 1): its profile
     along the direction (polyProfile, in a, b and c unused), a piecewise cubic.
   Each is 0 beyond the shift that takes the copy off the body (supportOf). */
function covBase(base, l, a, b, c){
  if (base === 'ball') return l >= 1 ? 0 : 1 - 1.5*l + 0.5*l*l*l;
  if (base === 'cube'){ const p = 1 - l*a, q = 1 - l*b, r = 1 - l*c; return p <= 0 || q <= 0 || r <= 0 ? 0 : p*q*r; }
  if (POLYHEDRA[base]) return polyAt(a, l);
  // cylinder: a holds s (across the axis), c along it
  const z = 1 - l*c, d = l*a;
  if (z <= 0 || d >= 1) return 0;
  return z*(2/Math.PI)*(Math.acos(d) - d*Math.sqrt(1 - d*d));
}
function supportOf(base, a, b, c){
  if (base === 'ball') return 1;
  if (base === 'cube') return 1/Math.max(a, b, c);
  if (POLYHEDRA[base]) return a.T;
  return 1/Math.max(a, c);
}

/* ---------- convex polyhedra: the regular octahedron and the rhombic dodecahedron ----------
   Neither is an affine image of a ball, a cylinder or a cube, and their common-volume functions
   along a general direction have no form as short as the cube's (Leonardi, Leoni, Siboni &
   Scardi, J. Appl. Cryst. 45 (2012) 1162, give the polyhedra's by the reflection's indices, region
   by region). They are computed here for any centrally symmetric convex polyhedron, from the chord
   length L(x) through each point x of the plane normal to the direction: the copy shifted by ℓ
   overlaps the body, on the chord through x, over (L − ℓ)₊, so
     A(ℓ) = (1/V)∫(L − ℓ)₊ dx,   ⟨L⟩_V = 2∫A dℓ = (1/V)∫L² dx
   (Stokes & Wilson's volume-weighted column length). L is linear wherever one upper face lies
   over one lower face (each such cell a convex polygon: chordTris), so both integrals are exact
   sums over the cells' triangles, ⟨L⟩_V of the corners' values (polyLengthV), A a piecewise cubic
   (polyProfile). Checked against rays cast through the solids (tests/regshape.test.mjs). */
// A centrally symmetric convex polyhedron from its vertices and one normal of each pair of
// opposite faces: { vol, half: those faces { n (unit), h (the plane's distance), loop (its
// vertices in turn) }, faces: every face }.
function polyhedron(verts, normals){
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const half = normals.map(n0=>{
    const s = Math.hypot(n0[0], n0[1], n0[2]), n = n0.map(x=> x/s), h = Math.max(...verts.map(v=> dot(v, n)));
    const on = verts.filter(v=> dot(v, n) > h - 1e-9), c = [0, 1, 2].map(i=> on.reduce((t, v)=> t + v[i], 0)/on.length);
    // in turn about n: by their angle round the face's centre
    const a = Math.abs(n[0]) < 0.9 ? [0, n[2], -n[1]] : [-n[2], 0, n[0]], an = Math.hypot(a[0], a[1], a[2]), e1 = a.map(x=> x/an);
    const e2 = [n[1]*e1[2] - n[2]*e1[1], n[2]*e1[0] - n[0]*e1[2], n[0]*e1[1] - n[1]*e1[0]];
    const ang = v => { const d = [v[0] - c[0], v[1] - c[1], v[2] - c[2]]; return Math.atan2(dot(d, e2), dot(d, e1)); };
    return { n, h, loop: on.sort((p, q)=> ang(p) - ang(q)) };
  });
  // the volume: a pyramid on each face from the centre, h·area/3
  let vol = 0;
  for (const f of half){
    const ar = [0, 0, 0];
    f.loop.forEach((p, i)=> { const q = f.loop[(i + 1) % f.loop.length]; ar[0] += p[1]*q[2] - p[2]*q[1]; ar[1] += p[2]*q[0] - p[0]*q[2]; ar[2] += p[0]*q[1] - p[1]*q[0]; });
    vol += 2*f.h*Math.abs(dot(ar, f.n))/6;
  }
  return { vol, half, faces: half.flatMap(f=> [f, { n: f.n.map(x=> -x), h: f.h, loop: f.loop.map(v=> v.map(x=> -x)) }]) };
}
// Edge 1: the octahedron |x| + |y| + |z| ≤ 1/√2, its vertices on ±x, ±y, ±z, its faces normal to
// ⟨111⟩; the rhombic dodecahedron |x| + |y|, |y| + |z|, |z| + |x| ≤ 2/√3, its fourfold vertices on
// ±x, ±y, ±z, its threefold ones on ⟨111⟩, its faces normal to ⟨110⟩.
const AXIS_VERTS = r => [0, 1, 2].flatMap(i=> [r, -r].map(s=> [0, 1, 2].map(j=> j === i ? s : 0)));
const DIAGONALS = [[1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]];
const POLYHEDRA = {
  octa: polyhedron(AXIS_VERTS(Math.SQRT1_2), DIAGONALS),
  rhombdod: polyhedron([...AXIS_VERTS(2/Math.sqrt(3)), ...DIAGONALS.flatMap(d=> [d, d.map(x=> -x)]).map(d=> d.map(x=> x/Math.sqrt(3)))],
    [[1, 1, 0], [1, -1, 0], [0, 1, 1], [0, 1, -1], [1, 0, 1], [-1, 0, 1]]),
};
/* chordTris(P, w) → n: the triangles of L along the unit w in TRI, each [its area (weight in), L
   at its corners ascending]. Each pair of opposite faces gives the upper face, its shadow a
   convex polygon (counter-clockwise) over which the upper surface's height is (h − a·x − b·y)/c.
   The body being centrally symmetric, each lower face is an upper one turned through the centre,
   and the cell of (i, −j) is that of (j, −i) turned, with the same L: those of i ≤ j alone, twice
   where i < j. A face within 10⁻¹² of edge-on is left out (its shadow has no area). */
let TRI = new Float64Array(512);
const UP = [], CLIP = [new Float64Array(32), new Float64Array(32)];
function chordTris(P, w){
  const [wx, wy, wz] = w;
  let ax = -wz, ay = 0, az = wx;
  if (Math.abs(wx) < 0.9){ ax = 0; ay = wz; az = -wy; }
  const an = Math.hypot(ax, ay, az); ax /= an; ay /= an; az /= an;
  const bx = wy*az - wz*ay, by = wz*ax - wx*az, bz = wx*ay - wy*ax;
  let nu = 0;
  for (const f of P.half){
    const c = f.n[0]*wx + f.n[1]*wy + f.n[2]*wz;
    if (Math.abs(c) < 1e-12) continue;
    const s = c > 0 ? 1 : -1, m = f.loop.length, u = UP[nu] || (UP[nu] = { xy: new Float64Array(16) }), xy = u.xy;
    let ar = 0;
    f.loop.forEach((v, i)=> { xy[2*i] = s*(v[0]*ax + v[1]*ay + v[2]*az); xy[2*i + 1] = s*(v[0]*bx + v[1]*by + v[2]*bz); });
    for (let i = 0; i < m; i++){ const j = (i + 1) % m; ar += xy[2*i]*xy[2*j + 1] - xy[2*j]*xy[2*i + 1]; }
    if (ar < 0) for (let i = 0, k = m - 1; i < k; i++, k--){ const x = xy[2*i], y = xy[2*i + 1]; xy[2*i] = xy[2*k]; xy[2*i + 1] = xy[2*k + 1]; xy[2*k] = x; xy[2*k + 1] = y; }
    Object.assign(u, { m, a: s*(f.n[0]*ax + f.n[1]*ay + f.n[2]*az), b: s*(f.n[0]*bx + f.n[1]*by + f.n[2]*bz), c: Math.abs(c), h: f.h });
    nu++;
  }
  let n = 0;
  for (let i = 0; i < nu; i++) for (let j = i; j < nu; j++){
    const U = UP[i], D = UP[j];
    // the cell: U's shadow clipped by D's turned (Sutherland–Hodgman)
    let src = CLIP[0], dst = CLIP[1], k = U.m;
    src.set(U.xy.subarray(0, 2*k));
    for (let e = 0; e < D.m && k; e++){
      const e1 = (e + 1) % D.m, px = -D.xy[2*e], py = -D.xy[2*e + 1], ex = -D.xy[2*e1] - px, ey = -D.xy[2*e1 + 1] - py;
      let o = 0;
      for (let p = 0; p < k; p++){
        const q = (p + 1) % k, x0 = src[2*p], y0 = src[2*p + 1], x1 = src[2*q], y1 = src[2*q + 1];
        const s0 = ex*(y0 - py) - ey*(x0 - px), s1 = ex*(y1 - py) - ey*(x1 - px);
        if (s0 >= 0){ dst[o++] = x0; dst[o++] = y0; }
        if ((s0 >= 0) !== (s1 >= 0)){ const t = s0/(s0 - s1); dst[o++] = x0 + t*(x1 - x0); dst[o++] = y0 + t*(y1 - y0); }
      }
      k = o/2;
      const sw = src; src = dst; dst = sw;
    }
    if (k < 3) continue;
    // L = U's height less the lower face's, −D's turned: (h − a·x − b·y)/c + (h + a·x + b·y)/c
    const wt = i === j ? 1 : 2, L = (x, y)=> (U.h - U.a*x - U.b*y)/U.c + (D.h + D.a*x + D.b*y)/D.c;
    const x0 = src[0], y0 = src[1], f0 = L(x0, y0);
    let f1 = L(src[2], src[3]);
    for (let p = 2; p < k; p++){
      const x1 = src[2*p - 2], y1 = src[2*p - 1], x2 = src[2*p], y2 = src[2*p + 1], f2 = L(x2, y2);
      const A = wt*((x1 - x0)*(y2 - y0) - (x2 - x0)*(y1 - y0))/2;
      if (A > 0){
        if (4*n + 4 > TRI.length){ const T = new Float64Array(2*TRI.length); T.set(TRI); TRI = T; }
        let a = f0, b = f1, c = f2;
        if (a > b) [a, b] = [b, a];
        if (b > c) [b, c] = [c, b];
        if (a > b) [a, b] = [b, a];
        TRI[4*n] = A; TRI[4*n + 1] = a; TRI[4*n + 2] = b; TRI[4*n + 3] = c; n++;
      }
      f1 = f2;
    }
  }
  return n;
}
// ⟨L⟩_V of the polyhedron `base` (edge 1) along the unit w: ∫L² over the volume, a linear L's
// square over a triangle being its area times the corners' (a² + b² + c² + ab + bc + ca)/6.
function polyLengthV(base, w){
  const n = chordTris(POLYHEDRA[base], w);
  let s = 0;
  for (let t = 0; t < n; t++){ const a = TRI[4*t + 1], b = TRI[4*t + 2], c = TRI[4*t + 3]; s += TRI[4*t]*(a*a + b*b + c*c + a*b + b*c + c*a); }
  return s/6/POLYHEDRA[base].vol;
}
/* polyProfile(base, w) → { T (the support), LV (⟨L⟩_V), K, k (the knots), g (A at them), da, db
   (A″ at each interval's ends) }: A along the unit w. A triangle of area S whose L runs over
   a ≤ b ≤ c adds (S/3)·[a, b, c](x − ℓ)₊³ to V·A: m − ℓ below a (m their mean), m − ℓ + (ℓ − a)³/
   (3(c − a)(b − a)) to b, (c − ℓ)³/(3(c − a)(c − b)) to c (psiOf), and to V·A″ the density of L over
   it, a hat on [a, c] peaking at 2/(c − a) on b. So A is cubic between the values L takes at the
   corners, its second derivative linear: kept as A at those knots and A″ at each interval's ends,
   each a sum of the triangles' own values (never of polynomial coefficients, which cancel where
   two corners' values are close). Knots within 10⁻¹² of the longest chord are one. Few (a cube's
   A is one cubic over its whole support): 2 a direction for the octahedron, 2–4 for the rhombic
   dodecahedron. */
const psiOf = (l, a, b, c) => l <= a ? (a + b + c)/3 - l : l >= c ? 0 : l <= b ? (a + b + c)/3 - l + (l - a)*(l - a)*(l - a)/(3*(c - a)*(b - a)) : (c - l)*(c - l)*(c - l)/(3*(c - a)*(c - b));
function polyProfile(base, w){
  const P = POLYHEDRA[base], n = chordTris(P, w), V = P.vol, vals = new Float64Array(3*n);
  let s = 0;
  for (let t = 0; t < n; t++){ const a = TRI[4*t + 1], b = TRI[4*t + 2], c = TRI[4*t + 3]; s += TRI[4*t]*(a*a + b*b + c*c + a*b + b*c + c*a); vals[3*t] = a; vals[3*t + 1] = b; vals[3*t + 2] = c; }
  vals.sort();
  const T = vals[3*n - 1], ks = [0];
  for (const x of vals) if (x > ks[ks.length - 1] + 1e-12*T) ks.push(x);
  ks[ks.length - 1] = T;
  const K = ks.length, g = new Float64Array(K), da = new Float64Array(K - 1), db = new Float64Array(K - 1);
  for (let m = 0; m < K - 1; m++){
    const l = ks[m], r = ks[m + 1], mid = (l + r)/2;
    let sg = 0, sa = 0, sb = 0;
    for (let t = 0; t < n; t++){
      const S = TRI[4*t], a = TRI[4*t + 1], b = TRI[4*t + 2], c = TRI[4*t + 3];
      sg += S*psiOf(l, a, b, c);
      if (mid <= a || mid >= c) continue;
      if (mid < b){ const k = 2*S/((c - a)*(b - a)); sa += k*(l - a); sb += k*(r - a); }
      else { const k = 2*S/((c - a)*(c - b)); sa += k*(c - l); sb += k*(c - r); }
    }
    g[m] = sg/V; da[m] = sa/V; db[m] = sb/V;
  }
  return { T, LV: s/6/V, K, k: Float64Array.from(ks), g, da, db };
}
// A(ℓ) of a profile: the cubic of its interval m (from A and A″ at its ends), found by bisection.
const polyCubic = (pr, m, l) => { const D = pr.k[m + 1] - pr.k[m], s = (l - pr.k[m])/D; return (1 - s)*pr.g[m] + s*pr.g[m + 1] - D*D/6*s*(1 - s)*((2 - s)*pr.da[m] + (1 + s)*pr.db[m]); };
function polyAt(pr, l){
  if (l >= pr.T) return 0;
  if (l <= 0) return 1;
  const k = pr.k;
  let lo = 0, hi = pr.K - 1;
  while (hi - lo > 1){ const mid = (lo + hi) >> 1; if (k[mid] <= l) lo = mid; else hi = mid; }
  return polyCubic(pr, lo, l);
}
// out[i] += weight·A(i·step) to the support's end, the intervals walked in turn (addMemberCoef).
function polyFill(out, n, step, pr, weight){
  out[0] += weight;
  for (let i = 1, m = 0; i < n; i++){
    const l = i*step;
    if (l >= pr.T) break;
    while (pr.k[m + 1] <= l) m++;
    out[i] += weight*polyCubic(pr, m, l);
  }
}
/* addMemberCoef(out, n, dL, base, a, b, c, scale, sigma, weight): out[i] += weight·A(L_i),
   L_i = i·dL (Å), for one member: the base body's A along its direction at ℓ = L·scale
   (scale = 1/the body's extent along it, Å⁻¹ — |w| in the shape's terms), averaged over
   a log-normal distribution of sizes of median 1 and width σ (of ln size), volume-
   weighted: a crystallite of relative size s diffracts as s³, so ln s is N(3σ², σ²) over
   the volume and A(L) = ∫ a(L·scale/s) over it. In u = ln ℓ, A = ∫_{−∞}^{ln T} a(e^u)
   φ((u − μ)/σ)/σ du with μ = ln(L·scale) − 3σ² and T the support: smooth on the support,
   so Gauss–Legendre over [μ − 7σ, min(ln T, μ + 7σ)] (24 nodes) converges fast (the
   mass below μ − 7σ, ~10⁻¹², taken as a = 1); the sphere's from a table (ballTable). */
const LN_NODES = 24, LN_STEP = 0.1;
// The log-normal average at ℓ₀ = L·scale (the median crystallite's ℓ).
function lnAverage(base, l0, a, b, c, sigma, lnT){
  const { t, w } = gaussLegendre(LN_NODES);
  const mu = Math.log(l0) - 3*sigma*sigma, lo = mu - 7*sigma, hi = Math.min(lnT, mu + 7*sigma);
  if (hi <= lo) return 0;
  const h = (hi - lo)/2, m = (hi + lo)/2;
  let s = 0;
  for (let k = 0; k < LN_NODES; k++){
    const u = m + h*t[k], z = (u - mu)/sigma;
    s += w[k]*covBase(base, Math.exp(u), a, b, c)*Math.exp(-0.5*z*z);
  }
  return s*h/(sigma*Math.sqrt(2*Math.PI)) + PHI_M7;
}
/* The sphere's log-normal average depends on L·scale alone: tabulated once per σ, every
   BALL_DU in ln ℓ₀ from 10⁻⁴ to where it is under 10⁻⁹ (ℓ₀ = e^{3σ² + 6σ}), one node more
   on each side, and read by cubic (Catmull–Rom) interpolation in ln ℓ₀ (below 10⁻⁴,
   linearly from 1 at 0). The nodes stay where they are when σ changes, so the
   interpolation's error changes smoothly with σ: 2048 nodes spread over the range moved
   with it, and with a linear readout the σ derivative (a central difference of 10⁻⁴)
   came out 11 % off at σ = 0.05, 1 % at 0.3. Against the closed form, the step 0.01
   (900–2500 nodes) holds the values within 3·10⁻⁷ and dA/dσ within 0.005 % of its
   largest from σ = 0.05 (10⁻⁶ and 0.08 % at σ = 0.02); a step of 0.02 left 2.6·10⁻⁶ and
   0.04 % at σ = 0.05. */
const LN_TABLES = new Map(), BALL_DU = 0.01;
function ballTable(sigma){
  const key = sigma.toPrecision(12);
  let tb = LN_TABLES.get(key);
  if (tb) return tb;
  const u0 = Math.log(1e-4), u1 = 3*sigma*sigma + 6*sigma, n = Math.ceil((u1 - u0)/BALL_DU) + 1, A = new Float64Array(n + 2);
  for (let i = 0; i < n + 2; i++) A[i] = lnAverage('ball', Math.exp(u0 + (i - 1)*BALL_DU), 0, 0, 0, sigma, 0);
  tb = { u0, n, A, l1: Math.exp(u0) };
  if (LN_TABLES.size > 16) LN_TABLES.delete(LN_TABLES.keys().next().value);
  LN_TABLES.set(key, tb);
  return tb;
}
function ballAt(tb, l0){
  const A = tb.A;
  if (l0 <= tb.l1) return 1 - (1 - A[1])*l0/tb.l1;
  const f = (Math.log(l0) - tb.u0)/BALL_DU, i = Math.floor(f);
  if (i >= tb.n - 1) return 0;
  const u = f - i, p0 = A[i], p1 = A[i + 1], p2 = A[i + 2], p3 = A[i + 3];
  return p1 + 0.5*u*(p2 - p0 + u*(2*p0 - 5*p1 + 4*p2 - p3 + u*(3*(p1 - p2) + p3 - p0)));
}
function addMemberCoef(out, n, dL, base, a, b, c, scale, sigma, weight){
  if (!(scale > 0)){ for (let i = 0; i < n; i++) out[i] += weight; return; }
  if (!(sigma > 1e-4)){
    if (POLYHEDRA[base]){ polyFill(out, n, dL*scale, a, weight); return; }
    for (let i = 0; i < n; i++){ const v = covBase(base, i*dL*scale, a, b, c); if (v <= 0 && i) break; out[i] += weight*v; }
    return;
  }
  if (base === 'ball'){
    const tb = ballTable(sigma);
    for (let i = 0; i < n; i++){ const v = ballAt(tb, i*dL*scale); if (v <= 0 && i) break; out[i] += weight*v; }
    return;
  }
  const lnT = Math.log(supportOf(base, a, b, c)), { t, w } = gaussLegendre(LN_NODES), s2 = sigma*sigma;
  out[0] += weight;
  /* A long line: the average, a function of ℓ₀ = L·scale alone, tabulated even in ln ℓ₀
     every LN_STEP·σ over the line's reach (to where it vanishes) and read by cubic
     (Catmull–Rom) interpolation, when that takes fewer than half the points. Point by
     point, a log-normal of free solids took 15–20 minutes a refinement (thousands of
     points a line, each a 24-node quadrature). */
  const u0 = Math.log(dL*scale), u1 = Math.min(Math.log(Math.max(1, n - 1)*dL*scale), lnT + 3*s2 + 7*sigma);
  const M = u1 > u0 ? Math.ceil((u1 - u0)/(LN_STEP*sigma)) + 1 : 0;
  if (M >= 4 && 2*M < n - 1){
    // (one node more on each side, so the end intervals have their four neighbours)
    const du = (u1 - u0)/(M - 1), tab = new Float64Array(M + 2);
    for (let j = 0; j < M + 2; j++) tab[j] = lnAverage(base, Math.exp(u0 + (j - 1)*du), a, b, c, sigma, lnT);
    for (let i = 1; i < n; i++){
      const f = (Math.log(i*dL*scale) - u0)/du;
      if (f > M - 1 + 1e-9) break;
      const j = Math.min(M - 2, Math.floor(f)) + 1, x = f - (j - 1);
      const p0 = tab[j - 1], p1 = tab[j], p2 = tab[j + 1], p3 = tab[j + 2];
      out[i] += weight*(p1 + 0.5*x*(p2 - p0 + x*(2*p0 - 5*p1 + 4*p2 - p3 + x*(3*(p1 - p2) + p3 - p0))));
    }
    return;
  }
  for (let i = 1; i < n; i++){
    const mu = Math.log(i*dL*scale) - 3*s2, lo = mu - 7*sigma, hi = Math.min(lnT, mu + 7*sigma);
    if (hi <= lo){ if (lnT < lo) break; continue; }
    const h = (hi - lo)/2, m = (hi + lo)/2;
    let s = 0;
    for (let k = 0; k < LN_NODES; k++){
      const u = m + h*t[k], z = (u - mu)/sigma;
      s += w[k]*covBase(base, Math.exp(u), a, b, c)*Math.exp(-0.5*z*z);
    }
    out[i] += weight*(s*h/(sigma*Math.sqrt(2*Math.PI)) + PHI_M7);
  }
}

/* ---------- one line by WPPM ----------
   wppmLine(o) adds I·profile to o.out over the window. The profile is synthesised in
   δ = d* − d*₀ (Å⁻¹, d* = 2 sinθ/λ), where a size profile is symmetric whatever the
   angle, and read at each point 2θ through δ(2θ) = 2(sin θ − sin θ₀)/λ with the
   Jacobian dδ/d2θ, so its area in 2θ is I. Its Fourier coefficients:
     A(L) = [η e^{−πH L} + (1 − η) e^{−(πH L)²/(4 ln 2)}] · e^{−πW L} · A_size(L) · Σ_k w_k e^{−2πi L δ_k}
   — the instrument's pseudo-Voigt (FWHM H, mixing η, as the standard's refinement
   gives it), the Lorentzian terms (FWHM W: strain, faults), the size (o.size fills it)
   and the axial divergence's nodes (shifts δ_k, weights w_k). On a grid of N points
   δ_m = m·Δδ, Δδ an eighth of the narrowest component's width, over one period = the
   window (±max(win·H_est, winMin) and the divergence's spread): L_n = n/(N Δδ), and the
   profile is the inverse FFT. Periodicity folds the tails beyond the window back in, so
   the profile is lowered by its value at the window's edge (the same point on both
   sides) — the same treatment as the pseudo-Voigt's Lorentzian (WIN_FWHM): it goes to 0
   there continuously, and what it leaves out goes to the background. Read between grid
   points by cubic (Catmull–Rom) interpolation. */
const N_MIN = 64, N_MAX = 16384;
/* What a WPPM evaluation costs, and its shortcuts (research/free-shape/round2/STEP2.md: on a
   free shape's fit the read-out had taken 62 % of the CPU, the axial nodes 23 %, the FFTs 7 %,
   the common factor 3 %, the members' size coefficients 1 %): the points' sin θ and cos θ from
   a table made once per grid (trigOf); the common factor's exponentials by recurrence in L (two
   products a point against three exponentials) and the read-out by reciprocals, the edge value
   taken off the period first (within 2·10⁻¹² of the peak of the direct arithmetic); a
   reflection's Kα1 and Kα2 lines by one FFT (wppmPair, within 1.5·10⁻⁵ of the peak of the two
   drawn apart); and a line's axial shift from Soller cells interpolated in θ
   (xrd-rietveld.js sollerStats, within 10⁻⁹). On round 2's 22 sub-screen runs a free shape's
   whole fit cost 0.42× the CPU it had taken by the Lorentzian line, 2.13× by WPPM without
   them. */
/* The pattern's points' sin θ and cos θ (θ = 2θ/2), made once per grid and kept with it: the
   read-out took a sine and a cosine a point over the whole window (±40 FWHM), three
   quarters to six sevenths of a WPPM evaluation. */
const TRIG = new WeakMap();
// (the read-out's unwrapped period, one array per length)
const PADS = new Map();
const padOf = n => { let a = PADS.get(n); if (!a){ a = new Float64Array(n); PADS.set(n, a); } return a; };
function trigOf(x){
  const n = x.length;
  let t = TRIG.get(x);
  if (t && t.n === n && t.x0 === x[0] && t.x1 === x[n - 1]) return t;
  const S = new Float64Array(n), C = new Float64Array(n);
  for (let i = 0; i < n; i++){ const th = x[i]*D2R/2; S[i] = Math.sin(th); C[i] = Math.cos(th); }
  t = { n, x0: x[0], x1: x[n - 1], S, C };
  TRIG.set(x, t);
  return t;
}
/* commonFactor(com, nL, H, eta, W, gq, dL) → the points it filled: the instrument's pseudo-Voigt
   and the Lorentzian terms' coefficients at L = i·dL, i ≤ nL, to where they no longer count.
   e1 = e^{−π(H+W)L}, e2 = e^{−gq L² − πWL} by recurrence: e2's ratio q grows by e^{−2gq dL²} a
   step. */
function commonFactor(com, nL, H, eta, W, gq, dL){
  const r1 = Math.exp(-Math.PI*(H + W)*dL), s2 = Math.exp(-2*gq*dL*dL);
  let e1 = 1, e2 = 1, q = Math.exp(-gq*dL*dL - Math.PI*W*dL);
  for (let i = 0; i <= nL; i++){
    const v = eta*e1 + (1 - eta)*e2;
    com[i] = v;
    if (v < 1e-8 && i > 2) return i;
    e1 *= r1; e2 *= q; q *= s2;
    if (e2 < 1e-280){ e2 = 0; q = 0; }
  }
  return nL;
}
// The points a line's grid needs, uncapped (widths and spread in °): over N_MAX, its step
// grows.
const wppmPoints = (Hest, Hmin, spread, win, winMin) => 16*(Math.max(win*Hest, winMin) + spread)/Math.max(Hmin, 1e-5);
function wppmLine(o){
  const { x, out, tt, lam, I } = o;
  const th0 = tt*D2R/2, s0 = Math.sin(th0), c1 = Math.cos(th0)*D2R/lam;   // Å⁻¹ per degree of 2θ near the line
  const nodes = o.nodes || null;
  let lo = 0, hi = 0;
  if (nodes) for (const nd of nodes){ if (nd.d < lo) lo = nd.d; if (nd.d > hi) hi = nd.d; }
  const halfDeg = Math.max(o.win*o.Hest, o.winMin) + Math.max(-lo, hi);
  let dd = Math.max(o.Hmin, 1e-5)*c1/8;
  let N = Math.pow(2, Math.ceil(Math.log2(Math.max(1, 2*halfDeg*c1/dd))));
  // Past the cap the step grows: a sphere's largest crystallites hold little of its line
  // (0.06 % of the peak at σ = 1.5). A solid whose members' widths differ by more than one
  // grid holds is drawn in groups of like members instead (xrd-rietveld wppmLineOf).
  N = Math.min(N_MAX, Math.max(N_MIN, N));
  dd = 2*halfDeg*c1/N;                    // one period = the window exactly
  const dL = 1/(N*dd), p = plan(N), re = p.re, im = p.im;
  re.fill(0); im.fill(0);
  // The common factor (instrument, Lorentzian terms), to where it no longer counts.
  const H = o.Hi*c1, eta = o.etai, W = o.WL || 0, gq = Math.PI*Math.PI*H*H/(4*LN2);
  let nL = N >> 1;
  const com = new Float64Array(nL + 1);
  nL = commonFactor(com, nL, H, eta, W, gq, dL);
  const size = new Float64Array(nL + 1);
  if (o.size) o.size(size, nL + 1, dL); else size.fill(1);
  // The divergence's nodes: e^{−2πi L δ_k} by recurrence in L.
  if (nodes && nodes.length){
    const m = nodes.length, cr = new Float64Array(m), ci = new Float64Array(m), er = new Float64Array(m), ei = new Float64Array(m);
    for (let k = 0; k < m; k++){ const a = -2*Math.PI*dL*nodes[k].d*c1; er[k] = Math.cos(a); ei[k] = Math.sin(a); cr[k] = nodes[k].w; ci[k] = 0; }
    for (let i = 0; i <= nL; i++){
      let sr = 0, si = 0;
      for (let k = 0; k < m; k++){
        sr += cr[k]; si += ci[k];
        const r = cr[k]*er[k] - ci[k]*ei[k]; ci[k] = cr[k]*ei[k] + ci[k]*er[k]; cr[k] = r;
      }
      const a = com[i]*size[i]*dL;
      if (i === 0){ re[0] = a*sr; continue; }
      if (i === N >> 1){ re[i] += a*sr; continue; }
      re[i] = a*sr; im[i] = a*si; re[N - i] = a*sr; im[N - i] = -a*si;
    }
  } else {
    for (let i = 0; i <= nL; i++){
      const a = com[i]*size[i]*dL;
      if (i === 0 || i === N >> 1){ re[i] += a; continue; }
      re[i] = a; re[N - i] = a;
    }
  }
  fftPlus(p);
  // re[m]: the profile at δ_m (m ≥ N/2 the negative side). Lowered by its edge value.
  const edge = re[N >> 1], half = (N >> 1)*dd;
  /* The period unwrapped and lowered, from m = −N/2 − 2 to N/2 + 5 (|f| ≤ N/2 and the
     read-out's four neighbours), so that a point reads its neighbours without wrapping. */
  const off = (N >> 1) + 2, pad = padOf(N + 8);
  const xLo = 2*Math.asin(Math.max(-1, Math.min(1, s0 - half*lam/2)))/D2R, xHi = 2*Math.asin(Math.max(-1, Math.min(1, s0 + half*lam/2)))/D2R;
  const { S, C } = trigOf(x);
  let i = lowerBound(x, xLo);
  for (let k = 0; k < N + 8; k++){ const m = k - off; pad[k] = re[m < 0 ? m + N : m >= N ? m - N : m] - edge; }
  const kf = 2/(lam*dd), ki = I*D2R/lam, gHi = N + 2;
  for (const n = x.length; i < n; i++){
    if (x[i] > xHi) break;
    const g = (S[i] - s0)*kf + off;
    if (!(g >= 2 && g <= gHi)) continue;
    // (m = ⌊g⌋ by an integer truncation: Math.floor had cost half the read-out) Catmull–Rom
    const k = g | 0, u = g - k;
    const p0 = pad[k - 1], p1 = pad[k], p2 = pad[k + 1], p3 = pad[k + 2];
    out[i] += ki*C[i]*(p1 + 0.5*u*(p2 - p0 + u*(2*p0 - 5*p1 + 4*p2 - p3 + u*(3*(p1 - p2) + p3 - p0))));
  }
  // o.fwhm, when given, collects the profile as drawn (less its edge value) without the
  // divergence's shifts, on its grid from δ = 0: lineFwhm reads the tick's width off it.
  if (o.fwhm){
    if (nodes && nodes.length){
      re.fill(0); im.fill(0);
      for (let k = 0; k <= nL; k++){ const a = com[k]*size[k]*dL; if (k === 0 || k === N >> 1) re[k] += a; else { re[k] = a; re[N - k] = a; } }
      fftPlus(p);
    }
    const e0 = re[N >> 1];
    (o.fwhm.parts = o.fwhm.parts || []).push({ dd, v: Float64Array.from(re.subarray(0, (N >> 1) + 1), t=> t - e0) });
    Object.assign(o.fwhm, { s0, lam, c1 });
  }
}
/* wppmPair(o1, o2): the two lines of one reflection (Kα1 and Kα2: the same d*, the same size,
   strain and faults; the instrument and the divergence their own) as wppmLine draws each, on one
   grid (the finer step and the wider window of the two, in δ) by one FFT: the profile is real, so
   a line's coefficients are Hermitian, and the first line's in the real part with the second's
   in the imaginary part come back as the first profile in re and the second in im. The size
   coefficients, a function of L alone, are made once. Neither may carry o.fwhm (the tick's,
   drawn alone): half the FFTs and the size coefficients of a pattern. */
const PAIR = [{}, {}];
function wppmPair(o1, o2){
  const os = [o1, o2];
  let halfD = 0, ddMin = Infinity;
  for (let j = 0; j < 2; j++){
    const o = os[j], P = PAIR[j], th0 = o.tt*D2R/2;
    P.s0 = Math.sin(th0); P.c1 = Math.cos(th0)*D2R/o.lam;
    let lo = 0, hi = 0;
    if (o.nodes) for (const nd of o.nodes){ if (nd.d < lo) lo = nd.d; if (nd.d > hi) hi = nd.d; }
    halfD = Math.max(halfD, (Math.max(o.win*o.Hest, o.winMin) + Math.max(-lo, hi))*P.c1);
    ddMin = Math.min(ddMin, Math.max(o.Hmin, 1e-5)*P.c1/8);
  }
  let N = Math.pow(2, Math.ceil(Math.log2(Math.max(1, 2*halfD/ddMin))));
  N = Math.min(N_MAX, Math.max(N_MIN, N));
  const dd = 2*halfD/N, dL = 1/(N*dd), p = plan(N), re = p.re, im = p.im, H2 = N >> 1;
  re.fill(0); im.fill(0);
  // each line's common factor (its instrument at its angle; the Lorentzian terms alike)
  let nLmax = 0;
  for (let j = 0; j < 2; j++){
    const o = os[j], P = PAIR[j], H = o.Hi*P.c1, eta = o.etai, W = o.WL || 0, gq = Math.PI*Math.PI*H*H/(4*LN2);
    const com = P.com && P.com.length >= H2 + 1 ? P.com : (P.com = new Float64Array(Math.max(H2 + 1, 1024)));
    const nL = commonFactor(com, H2, H, eta, W, gq, dL);
    P.nL = nL; if (nL > nLmax) nLmax = nL;
  }
  const size = new Float64Array(nLmax + 1);
  if (o1.size) o1.size(size, nLmax + 1, dL); else size.fill(1);
  // z = a1 + i·a2 (a_j: com·size·dL times the divergence's Σ w_k e^{−2πi L δ_k})
  for (let j = 0; j < 2; j++){
    const o = os[j], P = PAIR[j], nodes = o.nodes && o.nodes.length ? o.nodes : null, com = P.com, nL = P.nL;
    const m = nodes ? nodes.length : 0, cr = new Float64Array(m), ci = new Float64Array(m), er = new Float64Array(m), ei = new Float64Array(m);
    for (let k = 0; k < m; k++){ const a = -2*Math.PI*dL*nodes[k].d*P.c1; er[k] = Math.cos(a); ei[k] = Math.sin(a); cr[k] = nodes[k].w; }
    for (let i = 0; i <= nL; i++){
      let sr = 1, si = 0;
      if (m){
        sr = 0;
        for (let k = 0; k < m; k++){
          sr += cr[k]; si += ci[k];
          const r = cr[k]*er[k] - ci[k]*ei[k]; ci[k] = cr[k]*ei[k] + ci[k]*er[k]; cr[k] = r;
        }
      }
      const a = com[i]*size[i]*dL, ar = a*sr, ai = a*si;
      if (i === 0 || i === H2){ if (j) im[i] += ar; else re[i] += ar; continue; }
      if (j){ re[i] -= ai; im[i] += ar; re[N - i] += ai; im[N - i] += ar; }
      else { re[i] += ar; im[i] += ai; re[N - i] += ar; im[N - i] -= ai; }
    }
  }
  fftPlus(p);
  // each line read off its own part of the period, lowered by its edge value
  const off = H2 + 2, pad = padOf(N + 8), x = o1.x, { S, C } = trigOf(x), n = x.length;
  for (let j = 0; j < 2; j++){
    const o = os[j], P = PAIR[j], src = j ? im : re, edge = src[H2], out = o.out, lam = o.lam, s0 = P.s0;
    for (let k = 0; k < N + 8; k++){ const m = k - off; pad[k] = src[m < 0 ? m + N : m >= N ? m - N : m] - edge; }
    const half = H2*dd, kf = 2/(lam*dd), ki = o.I*D2R/lam, gHi = N + 2;
    const xLo = 2*Math.asin(Math.max(-1, Math.min(1, s0 - half*lam/2)))/D2R, xHi = 2*Math.asin(Math.max(-1, Math.min(1, s0 + half*lam/2)))/D2R;
    for (let i = lowerBound(x, xLo); i < n; i++){
      if (x[i] > xHi) break;
      const g = (S[i] - s0)*kf + off;
      if (!(g >= 2 && g <= gHi)) continue;
      const k = g | 0, u = g - k;
      const p0 = pad[k - 1], p1 = pad[k], p2 = pad[k + 1], p3 = pad[k + 2];
      out[i] += ki*C[i]*(p1 + 0.5*u*(p2 - p0 + u*(2*p0 - 5*p1 + 4*p2 - p3 + u*(3*(p1 - p2) + p3 - p0))));
    }
  }
}
/* lineFwhm(f) → the FWHM in 2θ (°) of the profile wppmLine collected in f: the sum of its
   parts (a solid drawn in groups of members, each on its own grid, read linearly), its
   half maximum found between the finest grid's points. NaN if none. */
function lineFwhm(f){
  const ps = f.parts || [];
  if (!ps.length) return NaN;
  const at = d => ps.reduce((s, p)=> { const u = d/p.dd, m = Math.floor(u); return m + 1 < p.v.length ? s + p.v[m] + (u - m)*(p.v[m + 1] - p.v[m]) : s; }, 0);
  const step = Math.min(...ps.map(p=> p.dd)), end = Math.max(...ps.map(p=> p.dd*(p.v.length - 1))), half = at(0)/2;
  let i = 0, d = 0, a = 2*half, b = a;
  while (b > half && d < end){ d = ++i*step; a = b; b = at(d); }
  if (!(b <= half && a > b)) return NaN;
  const dh = d - step*(half - b)/(a - b), a1 = f.s0 + dh*f.lam/2, a0 = f.s0 - dh*f.lam/2;
  return a1 < 1 && a0 > -1 ? 2*(Math.asin(a1) - Math.asin(a0))/D2R : 2*dh/f.c1;
}

/* ---------- Stephens' anisotropic microstrain ----------
   The strain of a reflection whose diffraction vector has the Cartesian unit direction
   u: ε(u)² = ε₀² + Σ_j S_j q_j(u), q_j the quartic forms of u invariant under the Laue
   group, less their mean over the sphere, scaled to unit rms and orthogonal (so the
   quartic terms average to 0 over directions: ε₀ is the strain's rms there while no
   direction's ε² is held at 0; S_j each an anisotropic part of ε², in 10⁻⁶ in the
   engine, and √ΣS_j² their rms over directions):
   1 for a cubic phase, 2 hexagonal, 3 for 4/mmm and −3m, 4 for 4/m and −3, 5
   orthorhombic, 8 monoclinic, 14 triclinic (Stephens' counts less the isotropic term). Built
   numerically for any group: each quartic monomial averaged over the group's Cartesian
   operations, their span reduced by Gram–Schmidt in the sphere's inner product against
   the constant and each other — exactly, from the sphere's moments (on 600 points the
   means had been up to 5·10⁻⁴, the cross terms 1.5·10⁻³). Coefficients over the 15
   monomials x^a y^b z^c, a + b + c = 4 (MONO). */
const MONO = [];
for (let a = 4; a >= 0; a--) for (let b = 4 - a; b >= 0; b--) MONO.push([a, b, 4 - a - b]);
// The mean of x^a y^b z^c over the unit sphere: (a−1)!!(b−1)!!(c−1)!!/(a+b+c+1)!! when
// a, b and c are even, else 0; and of two quartics' product, through the monomials'.
const dfact = n => n <= 1 ? 1 : n*dfact(n - 2);
const sphereMean = (a, b, c) => a % 2 || b % 2 || c % 2 ? 0 : dfact(a - 1)*dfact(b - 1)*dfact(c - 1)/dfact(a + b + c + 1);
const GRAM = MONO.map(p=> MONO.map(m=> sphereMean(p[0] + m[0], p[1] + m[1], p[2] + m[2])));
function sphereDot(f, g){
  let s = 0;
  for (let i = 0; i < 15; i++){ if (!f[i]) continue; let t = 0; for (let j = 0; j < 15; j++) t += GRAM[i][j]*g[j]; s += f[i]*t; }
  return s;
}
function monoVals(u, out){
  const [x, y, z] = u, px = [1, x, x*x, x*x*x, x*x*x*x], py = [1, y, y*y, y*y*y, y*y*y*y], pz = [1, z, z*z, z*z*z, z*z*z*z];
  for (let i = 0; i < 15; i++){ const m = MONO[i]; out[i] = px[m[0]]*py[m[1]]*pz[m[2]]; }
  return out;
}
function evalQuartic(coef, u){
  const mv = monoVals(u, new Float64Array(15));
  let s = 0; for (let i = 0; i < 15; i++) s += coef[i]*mv[i];
  return s;
}
function solveDense(A, b, n){
  const M = A.map((row, i)=> [...row, b[i]]);
  for (let c = 0; c < n; c++){
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c];
    for (let r = 0; r < n; r++){ if (r === c) continue; const f = M[r][c]/d; if (f) for (let k = c; k <= n; k++) M[r][k] -= f*M[c][k]; }
  }
  return M.map((row, i)=> row[n]/row[i]);
}
/* quarticInvariants(ops): ops the Laue group's Cartesian operations (row-major 3×3,
   acting on Cartesian diffraction vectors). → [coef (15)] of the anisotropic forms. */
function quarticInvariants(ops){
  const mv = new Float64Array(15);
  // A monomial averaged over the group, by its monomial coefficients: its values at 15
  // generic points, through the monomials' matrix there.
  const gp = [[0.21,0.67,-0.71],[0.83,-0.12,0.54],[-0.44,0.38,0.81],[0.11,-0.93,0.35],[0.62,0.61,0.49],[-0.71,-0.29,0.64],[0.37,0.12,-0.92],[-0.18,0.84,0.51],[0.95,0.22,-0.2],[-0.55,-0.77,-0.31],[0.29,-0.41,-0.87],[0.73,-0.66,0.18],[-0.09,0.27,-0.96],[0.48,0.83,-0.28],[-0.86,0.47,0.19]].map(u=>{ const n = Math.hypot(...u); return u.map(t=> t/n); });
  const V = gp.map(u=> Array.from(monoVals(u, new Float64Array(15))));
  const symAt = (j, u) => { let s = 0; for (const C of ops){ const v = [C[0]*u[0] + C[1]*u[1] + C[2]*u[2], C[3]*u[0] + C[4]*u[1] + C[5]*u[2], C[6]*u[0] + C[7]*u[1] + C[8]*u[2]]; s += monoVals(v, mv)[j]; } return s/ops.length; };
  const coefOf = j => solveDense(V, gp.map(u=> symAt(j, u)), 15);
  // Gram–Schmidt against the constant (the isotropic part: (x²+y²+z²)², 1 on the sphere),
  // twice over (the second pass takes off what rounding left of the first).
  const one = MONO.map(m=> (m[0] === 4 || m[1] === 4 || m[2] === 4) ? 1 : (m.filter(e=> e === 2).length === 2 ? 2 : 0));
  const basis = [one.map(t=> t/Math.sqrt(sphereDot(one, one)))], out = [];
  for (let j = 0; j < 15; j++){
    let coef = coefOf(j);
    // (against the monomial's own size: one that averages to nothing over the group, x³y
    // in a cubic one, leaves rounding alone, not a form)
    const n0 = Math.sqrt(GRAM[j][j]);
    for (let pass = 0; pass < 2; pass++) for (const b of basis){ const f = sphereDot(coef, b); coef = coef.map((t, i)=> t - f*b[i]); }
    const n = Math.sqrt(sphereDot(coef, coef));
    if (!(n > 1e-7*n0)) continue;
    const c = coef.map(t=> t/n);
    basis.push(c); out.push(c);
  }
  return out;
}

/* ---------- planar faults ----------
   faultTable(geom, plane, disp, refl) → { dLayer, terms: per reflection [[g, c], …] }:
   faults on the lattice planes of the family {plane} (conventional indices), each
   displacing the crystal beyond it by a vector of the family disp = { f, uvw } (f·⟨uvw⟩,
   conventional fractions). For each orientation p of the planes, the displacements are
   those of the family lying in the plane (shears: a stacking fault, an antiphase
   boundary), all of the family if none does; with ±R alike, so the faults broaden but
   do not shift. Across a fault, reflection h's phase jumps by 2πh·R: a column of length
   L along h's direction u crosses L|u·n_p|/d fault-able planes (d their spacing), each a
   fault with probability α, so A_F(L) = Π_p (1 − α(1 − c_p))^{L|u·n_p|/d} with c_p the
   mean of cos 2πh·R over p's displacements: e^{−κL}, a Lorentzian of FWHM κ/π in d*.
   g = |u·n_p|; c = c_p. geom: { Bm (upper-triangular, Cartesian reciprocal = B·h),
   M (conventional basis or null), laue (file-basis R's), trans (centring translations,
   file fractions) }. */
function faultTable(geom, plane, disp, refl){
  const { Bm, M, laue } = geom, Mi = M ? inv3n(M) : null;
  const hRow = (h, R) => [h[0]*R[0] + h[1]*R[3] + h[2]*R[6], h[0]*R[1] + h[1]*R[4] + h[2]*R[7], h[0]*R[2] + h[1]*R[5] + h[2]*R[8]];
  const col = (R, t) => [R[0]*t[0] + R[1]*t[1] + R[2]*t[2], R[3]*t[0] + R[4]*t[1] + R[5]*t[2], R[6]*t[0] + R[7]*t[1] + R[8]*t[2]];
  const key = v => v.map(t=> Math.round(t*1e6)/1e6).join(',');
  // The plane and the displacement in the file's basis: h_f = h_c·M⁻¹, t_f = M·t_c.
  const hf = Mi ? hRow(plane, Mi) : plane.slice();
  const tc = disp.uvw.map(t=> t*disp.f), tf = M ? col(M, tc) : tc;
  // Orbits: planes as h·R⁻¹ (±h one plane), displacements as R·t.
  const planes = [], pk = new Set(), ts = [], tk = new Set();
  for (const R of laue){
    const Ri = inv3n(R), hp = hRow(hf, Ri), k1 = key(hp), k2 = key(hp.map(t=> -t));
    if (!pk.has(k1) && !pk.has(k2)){ pk.add(k1); planes.push(hp); }
    const tp = col(R, tf), k3 = key(tp);
    if (!tk.has(k3)){ tk.add(k3); ts.push(tp); }
  }
  for (const t of ts.slice()){ const k = key(t.map(x=> -x)); if (!tk.has(k)){ tk.add(k); ts.push(t.map(x=> -x)); } }
  const B = Bm, cart = h => { const v = [B[0]*h[0] + B[1]*h[1] + B[2]*h[2], B[4]*h[1] + B[5]*h[2], B[8]*h[2]], n = Math.hypot(...v); return v.map(t=> t/n); };
  const per = planes.map(hp=>{
    const inPlane = ts.filter(t=> Math.abs(hp[0]*t[0] + hp[1]*t[1] + hp[2]*t[2]) < 1e-6);
    return { n: cart(hp), R: inPlane.length ? inPlane : ts };
  });
  // The planes' spacing: the smallest non-zero projection of a lattice translation t (the
  // cell's, and the centring's) on their normal, (h·t)/|B·h|. The values h·t are the
  // integer combinations of h's components and of h·c for each centring c, rationals
  // of small denominator: their smallest positive one is their greatest common divisor.
  // (A search over |u|, |v|, |w| ≤ 2 had missed it for (270), (380), (570)…: d doubled.)
  const hp = planes[0], gB = Math.hypot(B[0]*hp[0] + B[1]*hp[1] + B[2]*hp[2], B[4]*hp[1] + B[5]*hp[2], B[8]*hp[2]);
  const vals = [...hp, ...(geom.trans || []).map(c=> hp[0]*c[0] + hp[1]*c[1] + hp[2]*c[2])];
  const near = v => Math.abs(v - Math.round(v)) < 1e-6*Math.max(1, Math.abs(v));
  let Q = 1;
  while (Q < 5040 && !vals.every(v=> near(v*Q))) Q++;
  // (on integers over the common denominator Q; failing one, Euclid's on the values)
  const exact = Q < 5040, gcd = (a, b) => b > (exact ? 0 : 1e-9) ? gcd(b, a % b) : a;
  const g = vals.reduce((a, v)=> gcd(a, exact ? Math.abs(Math.round(v*Q)) : Math.abs(v)), 0)/(exact ? Q : 1);
  const dLayer = g > 0 ? g/gB : Infinity;
  const terms = refl.map(h=>{
    const u = cart(h), by = new Map();
    for (const { n, R } of per){
      const g = Math.abs(u[0]*n[0] + u[1]*n[1] + u[2]*n[2]);
      if (g < 1e-12) continue;
      let c = 0; for (const t of R) c += Math.cos(2*Math.PI*(h[0]*t[0] + h[1]*t[1] + h[2]*t[2]));
      c /= R.length;
      if (1 - c < 1e-9) continue;
      const k = Math.round(c*1e9)/1e9;
      by.set(k, (by.get(k) || 0) + g);
    }
    return [...by].map(([c, g])=> [g, c]);
  });
  // (hp, gB: the plane in the file's basis and |B·h| at this cell, for the spacing at another)
  return { dLayer, terms, planes: per.length, hp, gB };
}
// κ(α) of one reflection (Å⁻¹): the exponent of its fault coefficient e^{−κL}.
function faultKappa(table, r, alpha){
  if (!(alpha > 0)) return 0;
  let s = 0;
  for (const [g, c] of table.terms[r]) s -= g*Math.log(Math.max(1e-12, 1 - alpha*(1 - c)));
  return s/table.dLayer;
}

export { wppmLine, wppmPair, wppmPoints, N_MAX as WPPM_N_MAX, lineFwhm, addMemberCoef, quarticInvariants, evalQuartic, faultTable, faultKappa,
  POLYHEDRA, polyLengthV, polyProfile, covBase };
