/* Round 3: the chromatogram's own noise, found over the whole chromatogram with no prior
   knowledge of where its peaks are: the clean (peak-free) stretches, the noise's level and
   correlation there, and noise windows cut from them to put under a fit window. */
const med = a =>{ const s = Float64Array.from(a).sort(), n = s.length; return n ? (n % 2 ? s[n >> 1] : (s[n/2 - 1] + s[n/2])/2) : NaN; };
const mad = a =>{ const m = med(a); return 1.4826*med(a.map(v=> Math.abs(v - m))); };
function line(t, y, i0, i1){
  let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = i0; i < i1; i++){ n++; sx += t[i]; sy += y[i]; sxx += t[i]*t[i]; sxy += t[i]*y[i]; }
  const b = (n*sxy - sx*sy)/(n*sxx - sx*sx || 1);
  return { a: (sy - b*sx)/n, b };
}

/* Clean stretches. The chromatogram is cut into blocks of `block` s; a block is clean when
   1. its point-to-point noise (MAD of the first differences) is that of the chromatogram's
      typical block (within [lo, hi] times the median over the blocks): no peak flank, no
      noise burst (stationarity);
   2. once its straight line is taken out, its 1 s moving average stays within k times the
      moving average's own noise (no bump: a peak, a shoulder, a curvature);
   3. its line's slope is not an outlier among the blocks' slopes (within slopeK MADs of
      their median: no peak's tail, while a wandering baseline's slopes are all alike).
   The scales are taken from the blocks themselves (medians), then again from the clean ones.
   Runs of clean blocks make stretches, `trim` s taken off each end; those of at least minLen
   s are kept. → [{ i0, i1 }] (indices, i1 exclusive), and the scales found. */
export function cleanStretches(t, y, { block = 10, k = 4, lo = 0.6, hi = 1.5, slopeK = 4, minLen = 20, trim = 2 } = {}){
  const n = t.length, dt = (t[n - 1] - t[0])/(n - 1), nb = Math.max(5, Math.round(block/dt)), w = Math.max(1, Math.round(1/dt));
  const blocks = [];
  for (let i0 = 0; i0 + nb <= n; i0 += nb){
    const i1 = i0 + nb, d = [];
    for (let i = i0 + 1; i < i1; i++) d.push(y[i] - y[i - 1]);
    const L = line(t, y, i0, i1), r = [];
    for (let i = i0; i < i1; i++) r.push(y[i] - L.a - L.b*t[i]);
    const ma = [];
    for (let i = 0; i + w <= r.length; i++){ let s = 0; for (let q = 0; q < w; q++) s += r[i + q]; ma.push(s/w); }
    blocks.push({ i0, i1, dn: mad(d), dev: Math.max(...ma.map(Math.abs)), maSd: Math.sqrt(ma.reduce((s, v)=> s + v*v, 0)/ma.length), slope: L.b });
  }
  const judge = (dn0, ma0, s0, sm)=> blocks.map(b=> b.dn >= lo*dn0 && b.dn <= hi*dn0 && b.dev <= k*ma0 && Math.abs(b.slope - s0) <= slopeK*sm);
  const slopes = B => [med(B.map(b=> b.slope)), mad(B.map(b=> b.slope))];
  let dn0 = med(blocks.map(b=> b.dn)), ma0 = med(blocks.map(b=> b.maSd)), ok = judge(dn0, ma0, ...slopes(blocks));
  const good = blocks.filter((_, i)=> ok[i]);
  if (good.length >= 3){ dn0 = med(good.map(b=> b.dn)); ma0 = med(good.map(b=> b.maSd)); ok = judge(dn0, ma0, ...slopes(good)); }
  const out = [], tr = Math.round(trim/dt), minN = Math.round(minLen/dt);
  for (let b = 0; b < blocks.length; b++){
    if (!ok[b]) continue;
    let e = b; while (e + 1 < blocks.length && ok[e + 1]) e++;
    const i0 = blocks[b].i0 + tr, i1 = blocks[e].i1 - tr;
    if (i1 - i0 >= minN) out.push({ i0, i1 });
    b = e;
  }
  return { stretches: out, dn: dn0, maSd: ma0, blocks: blocks.length, clean: ok.filter(Boolean).length };
}

/* The noise there: each stretch less its straight line, the autocovariance to lag L pooled
   over the stretches. → { gamma: [γ0 … γL], sd, n } */
export function noiseModel(t, y, stretches, L = 30){
  const g = new Float64Array(L + 1), c = new Float64Array(L + 1);
  let n = 0;
  for (const { i0, i1 } of stretches){
    const l = line(t, y, i0, i1), r = [];
    for (let i = i0; i < i1; i++) r.push(y[i] - l.a - l.b*t[i]);
    n += r.length;
    for (let lag = 0; lag <= L; lag++) for (let i = 0; i + lag < r.length; i++){ g[lag] += r[i]*r[i + lag]; c[lag]++; }
  }
  const gamma = Array.from(g, (v, i)=> c[i] ? v/c[i] : 0);
  return { gamma, sd: Math.sqrt(gamma[0]), n };
}

/* Noise windows: pieces of `len` points cut from the clean stretches every `step` points
   (overlapping), each less its own mean, to add under a window of the same length. */
export function noiseWindows(y, stretches, len, step){
  const out = [];
  for (const { i0, i1 } of stretches) for (let a = i0; a + len <= i1; a += step){
    let m = 0; for (let i = a; i < a + len; i++) m += y[i];
    m /= len;
    out.push(Float64Array.from({ length: len }, (_, i)=> y[a + i] - m));
  }
  return out;
}

/* Where no window-long piece is clean: noise drawn from an AR(p) model of the clean stretches
   (Yule–Walker on their pooled autocovariance), K windows of `len` points (seeded). */
export function arWindows(t, y, stretches, len, K, { p = 8, seed = 1 } = {}){
  const { gamma } = noiseModel(t, y, stretches, p);
  if (!(gamma[0] > 0)) return [];
  const R = Array.from({ length: p }, (_, i)=> Array.from({ length: p }, (_, j)=> gamma[Math.abs(i - j)])), b = gamma.slice(1, p + 1);
  for (let c = 0; c < p; c++){ const d = R[c][c]; for (let j = c; j < p; j++) R[c][j] /= d; b[c] /= d; for (let r = 0; r < p; r++) if (r !== c){ const m = R[r][c]; for (let j = c; j < p; j++) R[r][j] -= m*R[c][j]; b[r] -= m*b[c]; } }
  const phi = b, s2 = Math.max(gamma[0] - phi.reduce((s, v, i)=> s + v*gamma[i + 1], 0), 1e-12);
  let st = seed >>> 0;
  const u = ()=>{ st = (Math.imul(st, 1664525) + 1013904223) >>> 0; return (st + 0.5)/4294967296; };
  const nrm = ()=> Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
  return Array.from({ length: K }, ()=>{
    const x = new Float64Array(len + 300);
    for (let i = 0; i < x.length; i++){ let v = Math.sqrt(s2)*nrm(); for (let q = 0; q < p; q++) if (i - 1 - q >= 0) v += phi[q]*x[i - 1 - q]; x[i] = v; }
    const w = x.subarray(300), m = w.reduce((a, v)=> a + v, 0)/len;
    return Float64Array.from(w, v=> v - m);
  });
}
