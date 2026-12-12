/* The analytic derivatives of the peak's shape (analytic.mjs peakGrad) and the engine's forward
   differences, each against a high-precision reference (reference.py: mpmath, 40 digits, central
   differences), on the window's grid (268–326 s at 0.2 s) and parameter sets across the ranges:
   the fitted shapes of H₂, O₂ and S310, each shape parameter at its lower and upper limit (where
   the forward difference turns backward), and random sets within the limits. No user data.
     PYTHONPATH=<mpmath> node deriv.mjs OUT [--random=12]
   Errors are taken against the column's scale (max |reference| over the window: what the solver
   sees) and point by point (where |reference| ≥ 1e-6 of the column's scale), by where the points
   lie: every term of the point on Cody's erfcx branch (z ≥ 0), every term on erfc's (z < 0), the
   two mixed, and every term underflowing (exp(−x²/2) = 0, far left). */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { engine } from './engines.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
if (!OUT){ console.error('PYTHONPATH=<mpmath> node deriv.mjs OUT [--random=12]'); process.exit(1); }
const { E } = await engine('afb5390:analytic', path.join(OUT, 'engines'));
const NAMES = ['mu', 'ls', 'dm', 'fc', 'lr1', 'lr2', 'w2'];
// the engine's limits of the internal shape parameters (SHAPE.limits, logs for ls, lr1, lr2)
const LO = [Math.log(0.15), -3, 0, Math.log(0.05), Math.log(0.5), 0], HI = [Math.log(1.2), 3, 0.9, Math.log(3.0), Math.log(8.0), 0.5];
// fitted shapes (gc-negpeaks/scripts/model.mjs REF: medians over the user's strong peaks)
const REF = { H2: [286.74, -0.4694, 1.1786, 0.2634, -0.0802, 1.4554, 0.1092], O2: [301.79, -0.6817, 0, 0.0005, -0.1874, 1.1473, 0.0646], S310: [309.83, -1.149, 0, 0, -0.491, 1.466, 0.058] };
const T = Float64Array.from({ length: 291 }, (_, i)=> +(268 + i*0.2).toFixed(1)), N = T.length;

let s = 12345;
const u = ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; };
const sets = [];
for (const [g, r] of Object.entries(REF)){
  sets.push({ kind: 'fitted', g, q: [1, ...r] });
  for (let i = 0; i < 6; i++) for (const [side, v] of [['lower', LO[i] + 1e-9], ['upper', HI[i] - 1e-9]]){
    const q = [1, ...r]; q[2 + i] = v; sets.push({ kind: `${side} limit`, g, q });
  }
  for (let k = 0; k < Number(arg('random', 12)); k++) sets.push({ kind: 'random', g, q: [1, r[0] + 3*(u() - 0.5), ...LO.map((lo, i)=> lo + (HI[i] - lo)*u())] });
}
const inFile = path.join(OUT, 'deriv-in.json'), refFile = path.join(OUT, 'deriv-ref.json');
fs.writeFileSync(inFile, JSON.stringify({ t: Array.from(T), sets: sets.map(x=> x.q) }));
const t0 = performance.now();
execFileSync('python3', [fileURLToPath(new URL('reference.py', import.meta.url)), inFile, refFile], { stdio: 'inherit' });
const ref = JSON.parse(fs.readFileSync(refFile, 'utf8'));
console.log(`${sets.length} parameter sets × ${N} points, reference in ${((performance.now() - t0)/1000).toFixed(0)} s`);

// where a point lies: its four terms' branches
function region(ph, t){
  const terms = [[ph.mu, ph.tau1], [ph.mu, ph.tau2], [ph.mu + ph.dmu, ph.tau1], [ph.mu + ph.dmu, ph.tau2]].map(([mu, tau])=>{
    const x = (t - mu)/ph.sigma, z = (ph.sigma/tau - x)/Math.SQRT2;
    return z >= 0 ? (Math.exp(-0.5*x*x) === 0 ? 'U' : 'X') : 'C';
  });
  if (terms.every(v=> v === 'U')) return 'underflow';
  if (terms.every(v=> v !== 'C')) return 'erfcx (z ≥ 0)';
  if (terms.every(v=> v === 'C')) return 'erfc (z < 0)';
  return 'mixed';
}
// the engine's forward differences (fitOnce's jacobian, A = 1): h = 1e-6·max(1, |q|), backward past the upper limit
function forward(q, hiMu){
  const f0 = E.peakShape(T, { ...E.physical(q), A: 1 });
  return NAMES.map((_, j)=>{
    const i = j + 1, hi = i === 1 ? hiMu : HI[i - 2];
    let h = 1e-6*Math.max(1.0, Math.abs(q[i]));
    if (q[i] + h > hi) h = -h;
    const q2 = q.slice(); q2[i] += h;
    const f2 = E.peakShape(T, { ...E.physical(q2), A: 1 });
    return Float64Array.from(f2, (v, r)=> (v - f0[r])/h);
  });
}
const degenerate = [], rows = [];   // { kind, g, param, est, region, col (column-scaled error), rel (pointwise, max), nan, nonzero, n }
let fErr = 0;
sets.forEach((st, k)=>{
  const ph = E.physical(st.q), F = new Float64Array(N), D = NAMES.map(()=> new Float64Array(N));
  E.peakGrad(F, D, T, N, ph);
  const Fr = ref.F[k], scaleF = Math.max(...Fr.map(Math.abs));
  for (let i = 0; i < N; i++) fErr = Math.max(fErr, Math.abs(F[i] - Fr[i])/scaleF);
  const fd = forward(st.q, REF[st.g][0] + 1.5), reg = Array.from(T, t=> region(ph, t));
  NAMES.forEach((p, j)=>{
    const R = ref.D[k][j], sc = Math.max(...R.map(Math.abs));
    // (a column next to nothing beside the peak itself, e.g. dm or fc where the second Gaussian has no weight or no shift, lr2 where w2 ≈ 0: its errors against the peak's scale)
    if (sc < 1e-6*scaleF){
      for (const [est, V] of [['analytic', D[j]], ['forward', fd[j]]]) degenerate.push({ est, err: Math.max(...V.map((v, i)=> Math.abs(v - R[i])/scaleF)) });
      return;
    }
    for (const [est, V] of [['analytic', D[j]], ['forward', fd[j]]]){
      const by = {};
      for (let i = 0; i < N; i++){
        const b = by[reg[i]] ||= { col: 0, rel: 0, nan: 0, nonzero: 0, n: 0 };
        b.n++;
        if (!Number.isFinite(V[i])){ b.nan++; continue; }
        const e = Math.abs(V[i] - R[i]);
        b.col = Math.max(b.col, e/sc);
        if (Math.abs(R[i]) >= 1e-6*sc) b.rel = Math.max(b.rel, e/Math.abs(R[i]));
        if (reg[i] === 'underflow' && V[i] !== 0) b.nonzero++;
      }
      for (const [r, b] of Object.entries(by)) rows.push({ kind: st.kind, g: st.g, param: p, est, region: r, ...b });
    }
  });
});

const q = (a, p)=>{ const v = a.slice().sort((x, y)=> x - y); return v.length ? v[Math.min(v.length - 1, Math.floor(p*(v.length - 1) + 0.5))] : NaN; };
const e = v => Number.isFinite(v) ? (v === 0 ? '0' : v.toExponential(1)) : '—';
const table = (title, key, keys)=>{
  console.log(`\n### ${title}\n\n| ${key} | analytic: column, median / max | analytic: pointwise, max | forward: column, median / max | forward: pointwise, max |\n|---|---:|---:|---:|---:|`);
  for (const k of keys){
    const sel = est => rows.filter(r=> r[key] === k && r.est === est);
    const [a, f] = [sel('analytic'), sel('forward')];
    console.log(`| ${k} | ${e(q(a.map(r=> r.col), 0.5))} / ${e(Math.max(...a.map(r=> r.col)))} | ${e(Math.max(...a.map(r=> r.rel)))} | ${e(q(f.map(r=> r.col), 0.5))} / ${e(Math.max(...f.map(r=> r.col)))} | ${e(Math.max(...f.map(r=> r.rel)))} |`);
  }
};
console.log(`\nthe model itself (F, Cody's erfc/erfcx) against the reference: ${e(fErr)} of its scale at most`);
table('By parameter (every set, every point)', 'param', NAMES);
table('By where the points lie', 'region', ['erfcx (z ≥ 0)', 'erfc (z < 0)', 'mixed', 'underflow']);
table('By parameter set', 'kind', ['fitted', 'lower limit', 'upper limit', 'random']);
const nan = rows.reduce((s, r)=> s + r.nan, 0), nz = rows.filter(r=> r.region === 'underflow').reduce((s, r)=> s + r.nonzero, 0);
const nU = rows.filter(r=> r.region === 'underflow' && r.est === 'analytic').reduce((s, r)=> s + r.n, 0);
const dg = est => Math.max(...degenerate.filter(d=> d.est === est).map(d=> d.err));
console.log(`\ncolumns next to nothing (scale under 1e-6 of the peak's): ${degenerate.length/2}; their largest error against the peak's scale: analytic ${e(dg('analytic'))}, forward ${e(dg('forward'))}`);
console.log(`non-finite values: ${nan}; underflow points (${nU} point-columns): ${nz} not exactly 0`);
fs.rmSync(inFile); fs.rmSync(refFile);
