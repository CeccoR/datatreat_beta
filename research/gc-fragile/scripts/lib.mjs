/* Shared helpers: runs (run.mjs's OUT/TAG.bin) read and flattened, a chromatogram's free fit
   (its window), and how far one run's fit moves from another's. Results of the user's data stay
   in OUT, outside the repository; only aggregates, file and injection names are printed. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';

export const load = (OUT, tag)=> v8.deserialize(fs.readFileSync(path.join(OUT, `${tag}.bin`)));
export const fin = Number.isFinite;
// chromatogram j of a file as read (readTcd's { t, cols }): its finite points, as integrateChromatogram takes them
export function finitePoints(d, j){
  const y = d.cols[j], t = [], v = [];
  for (let i = 0; i < d.t.length; i++) if (fin(d.t[i]) && fin(y[i])){ t.push(d.t[i]); v.push(y[i]); }
  return { t: Float64Array.from(t), y: Float64Array.from(v) };
}
const GASES = ['h2', 'o2'], IDX = { h2: 0, o2: 1, s310: 2 };
// every chromatogram of a run, in order: { file, std, j, r (the result), w (its window, the free fit's), ms }
export const flat = run => run.flatMap(f=> f.results.map((r, j)=> ({ file: f.name, std: f.std, j, r, w: r && r.windows && (r.free || r).windows[0], ms: f.ms[j] })));
// points fitted: those of 268–326 s at 0.2 s less the excluded zones, about; χ²ᵣ's own sd is χ²ᵣ·√(2/ν)
const NU = 290;
/* How far fit b moves from fit a (same chromatogram): each gas's |Δarea| / sd and |Δsd| / sd (a's
   sd), |Δχ²ᵣ| against χ²ᵣ's own sd, the costs, whether the same points were fitted. */
export function moved(a, b){
  if (!a || !a.p || !b || !b.p) return null;
  const out = { dz: {}, dsd: {}, rel: {} };
  for (const g of GASES){
    const x = a.peaks[IDX[g]], y = b.peaks[IDX[g]];
    out.dz[g] = x.sd > 0 ? Math.abs(y.area - x.area)/x.sd : 0;
    out.dsd[g] = x.sd > 0 ? Math.abs(y.sd - x.sd)/x.sd : 0;
    out.rel[g] = Math.abs(y.area - x.area)/Math.max(1, Math.abs(x.area));
  }
  out.dchi = Math.abs(b.chi2r - a.chi2r)/(a.chi2r*Math.sqrt(2/NU));
  out.dcost = b.cost - a.cost;
  out.same = JSON.stringify([a.spikes, a.excluded]) === JSON.stringify([b.spikes, b.excluded]);
  out.worst = Math.max(...GASES.map(g=> out.dz[g]), ...GASES.map(g=> out.dsd[g]), out.dchi);
  return out;
}
export const quant = (a, p)=>{ const s = a.filter(fin).sort((x, y)=> x - y); if (!s.length) return NaN; const i = (s.length - 1)*p, lo = Math.floor(i); return s[lo] + (s[Math.min(lo + 1, s.length - 1)] - s[lo])*(i - lo); };
export const med = a => quant(a, 0.5);
export const mean = a =>{ const s = a.filter(fin); return s.reduce((q, v)=> q + v, 0)/s.length; };
export const sdOf = a =>{ const s = a.filter(fin), m = mean(s); return Math.sqrt(s.reduce((q, v)=> q + (v - m)**2, 0)/(s.length - 1)); };
// two-sample Kolmogorov–Smirnov: D and its asymptotic p (Stephens' correction)
export function ks(a, b){
  const x = a.filter(fin).sort((p, q)=> p - q), y = b.filter(fin).sort((p, q)=> p - q), n = x.length, m = y.length;
  let i = 0, j = 0, D = 0;
  while (i < n && j < m){ const v = Math.min(x[i], y[j]); while (i < n && x[i] <= v) i++; while (j < m && y[j] <= v) j++; D = Math.max(D, Math.abs(i/n - j/m)); }
  const ne = n*m/(n + m), l = (Math.sqrt(ne) + 0.12 + 0.11/Math.sqrt(ne))*D;
  let p = 0;
  for (let k = 1; k <= 100; k++) p += 2*(k % 2 ? 1 : -1)*Math.exp(-2*k*k*l*l);
  return { D, p: D === 0 ? 1 : Math.min(1, Math.max(0, p)) };
}
export const e = (v, d = 2)=> !fin(v) ? '—' : v === 0 ? '0' : Math.abs(v) < 1e-3 || Math.abs(v) >= 1e5 ? v.toExponential(1) : v.toFixed(d);
/* The fragility of a run against its perturbed twins (each a run of the same files): for each
   chromatogram the largest of moved()'s measures over the twins, with the twin that moved it most. */
export function fragility(base, twins){
  const B = flat(base), T = twins.map(flat);
  return B.map((x, i)=>{
    const m = T.map(t=> moved(x.w, t[i].w));
    let worst = 0, by = -1;
    m.forEach((v, k)=>{ if (v && v.worst > worst){ worst = v.worst; by = k; } });
    return { ...x, m, worst, by };
  });
}
/* The engine's own cost (its model, priors and limits: E an engine of engine.mjs with no option) of
   any fit's vector on that fit's points: (x a flat() entry, w a window of any run of the same
   chromatogram) → ½Σr²; its .points(x, w): how many points that fit took. files: OUT/data.bin as
   read. The problems are kept by chromatogram and points fitted. */
export function costUnder(E, method, files){
  const byName = Object.fromEntries(files.map(f=> [f.name, f.d])), fit = E.fitDefaults(method.fit), win = method.windows[0], cache = new Map();
  const problem = (x, w)=>{
    const k = `${x.file}|${x.j}|${JSON.stringify(w.excluded)}`;
    if (!cache.has(k)){ const { t, y } = finitePoints(byName[x.file], x.j); cache.set(k, E.windowProblem(t, y, win, fit, w.excluded)); }
    return cache.get(k);
  };
  const cost = (x, w)=>{
    const r = problem(x, w).residuals(Float64Array.from(w.p));
    let s = 0;
    for (let i = 0; i < r.length; i++) s += r[i]*r[i];
    return 0.5*s;
  };
  cost.points = (x, w)=> problem(x, w).tw.length;
  return cost;
}
// every free-fit run in OUT of today's shape (any option but another peak-shape kind): the runs bestKnown searches
export const todayRuns = OUT => fs.readdirSync(OUT).filter(f=> /^f(0|-).*\.bin$/.test(f) && !/^f-(bg|tri|plug|one|psaw|ptri|ptrap|pdexp|p2[a-d]|pte)/.test(f) && !/vf/.test(f)).map(f=> f.slice(0, -4));
// a window entry's slots a peak (8, or 10 in the wide engines of load.md): its vector less the steps' and the baseline's
export const strideOf = w => (w.p.length - 3*w.steps.length - 2)/w.peaks.length;
// a run's model as this harness's engine spec: its tag's names less gc-starts' start options (cs…), which change the start only
export const modelSpec = M => M.split('+').filter(n=> n && !/^cs/.test(n)).join(',');
// a model's slot names (today's: '' or mix), the two-slope pulses' q0, q2 last
export const slotsOf = M =>{ const k = M.split('+')[0]; return ['A', 'μ', 'σ', ...(k === '' || k === 'mix' ? ['dm', 'fc'] : k.startsWith('plug') ? ['T', 'κ'] : k === 'pte' ? ['τp', 'W'] : ['W', k.startsWith('p2') ? 'u' : 'ρ']), 'τ1', 'τ2', 'w2', 'q0', 'q2']; };
/* The best known minimum of each chromatogram on each set of points: the lowest engine's cost
   (costUnder's) any of the runs `tags` reached there. → { of(i, w): { cost, w, tag } on w's points,
   cost0(tag, i): run tag's fit i's engine's cost }. */
export function bestKnown(OUT, tags, cost){
  const best = new Map(), own = {};
  for (const tag of tags){
    own[tag] = flat(load(OUT, tag)).map((x, i)=>{
      if (!x.w || !x.w.p) return NaN;
      const c = cost(x, x.w), k = `${i}|${JSON.stringify([x.w.spikes, x.w.excluded])}`, b = best.get(k);
      if (!b || c < b.cost) best.set(k, { cost: c, w: x.w, tag });
      return c;
    });
  }
  return { of: (i, w)=> best.get(`${i}|${JSON.stringify([w.spikes, w.excluded])}`), cost0: (tag, i)=> own[tag][i] };
}
// the eigen-decomposition of a symmetric matrix (cyclic Jacobi): { val, vec (columns) }
export function eig(Ain, n){
  const A = Float64Array.from(Ain), V = new Float64Array(n*n);
  for (let i = 0; i < n; i++) V[i*n + i] = 1;
  for (let sweep = 0; sweep < 60; sweep++){
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p*n + q]**2;
    if (off < 1e-30) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++){
      const apq = A[p*n + q];
      if (Math.abs(apq) < 1e-300) continue;
      const th = (A[q*n + q] - A[p*n + p])/(2*apq), t = Math.sign(th || 1)/(Math.abs(th) + Math.sqrt(th*th + 1)), c = 1/Math.sqrt(t*t + 1), s = t*c;
      for (let k = 0; k < n; k++){ const akp = A[k*n + p], akq = A[k*n + q]; A[k*n + p] = c*akp - s*akq; A[k*n + q] = s*akp + c*akq; }
      for (let k = 0; k < n; k++){ const apk = A[p*n + k], aqk = A[q*n + k]; A[p*n + k] = c*apk - s*aqk; A[q*n + k] = s*apk + c*aqk; }
      for (let k = 0; k < n; k++){ const vkp = V[k*n + p], vkq = V[k*n + q]; V[k*n + p] = c*vkp - s*vkq; V[k*n + q] = s*vkp + c*vkq; }
    }
  }
  return { val: Array.from({ length: n }, (_, i)=> A[i*n + i]), vec: V };
}
