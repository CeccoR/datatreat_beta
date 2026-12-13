/* The fast sloped plug (plugFast, plug.md) checked and timed on synthetic windows (no user data):
     node plugcheck.mjs OUT
   - the pulses of pulse.md (pwlShape, dexpShape) and the two-slope pulses of load.md against
     central differences, and their areas;
   - plugFast in seconds against plugShape (the reference of shape.md), F and its eight derivative
     columns, and plugFast with its lengths relative to σ against central differences of its own F
     (h = 1e-5 in each internal parameter): the largest |Δ| over the points against each column's
     largest value, over shapes on both sides of κ = 0, flat and peaked tops, short and long tails;
   - the time of one evaluation (F) and one Jacobian (D) of a peak on 291 points, the engine's
     shape (peakInto, peakGrad) against plugShape and plugFast (the Jacobian with its values kept
     from the evaluation, and without);
   - one least-squares fit of a synthetic three-peak window (the engine's window, its step and
     baseline, white noise) by each model: its evaluations, Jacobians, and the time a Jacobian's
     iteration takes besides the model (the solver: its QR and SVD), against n, the parameters freed.
   OUT: a folder for the engines' files. Prints numbers only. */
import path from 'node:path';
import { engine } from './engine.mjs';

const OUT = process.argv[2];
const { E } = await engine('', path.join(OUT, 'engines'));
const t = Float64Array.from({ length: 291 }, (_, i)=> 268 + 0.2*i), n = t.length, L = Math.log;
const cols = ()=> Array.from({ length: 8 }, ()=> new Float64Array(n));
// [A, μ, ls, slot 3, κ, lr1, lr2, w2] in seconds (plugShape's), and the same shape relative to σ
const SHAPES = [[1, 287, L(0.57), L(1.64), -0.78, L(0.59), L(1.5), 0.10], [1, 302, L(0.42), L(1.0), 0.3, L(0.42), L(2.0), 0.07],
  [1, 310, L(0.19), L(0.8), 0, L(0.13), L(1.0), 0.07], [1, 302, L(0.42), L(0.05), 0.9, L(0.05), L(0.3), 0.3], [1, 302, L(0.3), L(4.0), -1, L(2.5), L(9), 0.2]];
const toRel = p => [p[0], p[1], p[2], p[3] - p[2], p[4], p[5] - p[2], p[6] - p[2], p[7]];
const worst = (a, b)=> a.map((c, j)=>{ let m = 0, d = 0; for (let i = 0; i < n; i++){ m = Math.max(m, Math.abs(c[i])); d = Math.max(d, Math.abs(c[i] - b[j][i])); } return m ? d/m : d; });
console.log('## plugFast against the reference: max |Δ| / the column\'s max, over the shapes (F, ∂/∂A … ∂/∂w2: A, μ, ls, lT, κ, lr1, lr2, w2)\n');
let wAbs = new Array(8).fill(0), wRel = new Array(8).fill(0);
for (const p of SHAPES){
  const D0 = cols(), D1 = cols();
  E.plugShape(D0[0], D0, t, n, p, 0, Array.from({ length: 4 }, ()=> ({ mu: null, s: null, tau: null, v: new Float64Array(n) })));
  E.plugFast(D1[0], D1, t, n, p, 0, E.plugCache(n), false);
  wAbs = wAbs.map((v, j)=> Math.max(v, worst(D0, D1)[j]));
  // relative lengths: central differences of F in each internal parameter
  const q = toRel(p), D2 = cols(), Fd = cols(), F = h => E.plugFast(new Float64Array(n), null, t, n, h, 0, E.plugCache(n), true);
  E.plugFast(D2[0], D2, t, n, q, 0, E.plugCache(n), true);
  for (let j = 1; j < 8; j++){ const a = q.slice(), b = q.slice(); a[j] += 1e-5; b[j] -= 1e-5; const fa = F(a), fb = F(b); for (let i = 0; i < n; i++) Fd[j][i] = (fa[i] - fb[i])/2e-5; }
  Fd[0].set(D2[0]);
  wRel = wRel.map((v, j)=> Math.max(v, worst(D2, Fd)[j]));
}
console.log(`| plugFast, seconds, against plugShape | ${wAbs.map(v=> v.toExponential(1)).join(' | ')} |`);
console.log(`| plugFast, relative to σ, against central differences | ${wRel.map(v=> v.toExponential(1)).join(' | ')} |`);
// the pulses of pulse.md (relative lengths) against central differences, and their areas
const PULSES = { ptri: [1, 302, L(0.42), L(3), 0, L(1), L(4), 0.07], psaw: [1, 302, L(0.42), L(3), 0.3, L(0.8), L(3), 0.1], ptrap: [1, 302, L(0.42), L(3), 0.6, L(1), L(4), 0.07],
  pdexp: [1, 302, L(0.42), L(0.6), 0, L(1), L(4), 0.07], pte: [1, 301, L(0.42), L(0.8), L(4), L(1), L(4), 0.07], psawN: [1, 302, L(0.3), L(5), 0.8, L(0.5), L(6), -0.2] };
for (const [name, q] of Object.entries(PULSES)){
  const kd = name.replace(/N$/, ''), on = (F, D, tt, x)=> kd === 'pdexp' ? E.dexpShape(F, D, tt, tt.length, x, 0) : kd === 'pte' ? E.teShape(F, D, tt, tt.length, x, 0) : E.pwlShape(F, D, tt, tt.length, x, 0, kd);
  const fn = (F, D, x)=> on(F, D, t, x);
  const D2 = cols(), Fd = cols();
  fn(D2[0], D2, q);
  for (let j = 1; j < 8; j++){ if ((kd === 'ptri' || kd === 'pdexp') && j === 4) continue; const a = q.slice(), b = q.slice(); a[j] += 1e-5; b[j] -= 1e-5; const fa = fn(new Float64Array(n), null, a), fb = fn(new Float64Array(n), null, b); for (let i = 0; i < n; i++) Fd[j][i] = (fa[i] - fb[i])/2e-5; }
  Fd[0].set(D2[0]);
  const tt = Float64Array.from({ length: 20001 }, (_, i)=> 250 + 0.005*i), ft = on(new Float64Array(tt.length), null, tt, q);
  console.log(`| ${name} against central differences (area ${ft.reduce((s, v)=> s + 0.005*v, 0).toFixed(9)}) | ${worst(D2, Fd).map(v=> v.toExponential(1)).join(' | ')} |`);
}
// the two-slope pulses of load.md (10 slots a peak: q0, q2 in slots 8, 9) against central differences, and their areas
const TWO = { p2a: [1, 302, L(0.42), L(3), 0.3, L(1), L(4), 0.07, 0, 0.4], p2b: [1, 302, L(0.42), L(3), 0.4, L(1), L(4), 0.07, 0, 1], p2c: [1, 302, L(0.42), L(3), 0.25, L(0.8), L(3), 0.1, 2.5, 0.3], p2d: [1, 302, L(0.42), L(3), 0.35, L(0.8), L(3), 0.1, 3, 0] };
for (const [kd, q] of Object.entries(TWO)){
  const c10 = ()=> Array.from({ length: 10 }, ()=> new Float64Array(n)), D2 = c10(), Fd = c10(), fn = (F, D, x)=> E.pwlShape(F, D, t, n, x, 0, kd);
  fn(D2[0], D2, q);
  for (const j of [1, 2, 3, 4, 5, 6, 7, 8, 9]){ const a = q.slice(), b = q.slice(); a[j] += 1e-5; b[j] -= 1e-5; const fa = fn(new Float64Array(n), null, a), fb = fn(new Float64Array(n), null, b); for (let i = 0; i < n; i++) Fd[j][i] = (fa[i] - fb[i])/2e-5; }
  Fd[0].set(D2[0]);
  const tt = Float64Array.from({ length: 20001 }, (_, i)=> 250 + 0.005*i), ft = E.pwlShape(new Float64Array(tt.length), null, tt, tt.length, q, 0, kd);
  console.log(`| ${kd} against central differences (area ${ft.reduce((s, v)=> s + 0.005*v, 0).toFixed(9)}; columns A … w2, q0, q2) | ${worst(D2, Fd).map(v=> v.toExponential(1)).join(' | ')} |`);
}
let area = 0;
{ const tt = Float64Array.from({ length: 20001 }, (_, i)=> 250 + 0.005*i), f = E.plugFast(new Float64Array(tt.length), null, tt, tt.length, toRel(SHAPES[0]), 0, E.plugCache(tt.length), true); for (let i = 0; i < tt.length; i++) area += 0.005*f[i]; }
console.log(`\nThe area of plugFast (relative lengths, H₂'s shape) on 250–350 s: ${area.toFixed(9)}`);

// the time of one evaluation and one Jacobian of a peak
const time = (f, reps = 4000)=>{ for (let r = 0; r < 200; r++) f(r); const t0 = performance.now(); for (let r = 0; r < reps; r++) f(r); return 1000*(performance.now() - t0)/reps; };
const q0 = SHAPES[1], qr = toRel(q0), mixQ = E.physical([1, 302, L(0.42), -1.5, 0.2, L(1), L(4), 0.07]);
const out = new Float64Array(n), D = cols(), eMix = Array.from({ length: 4 }, ()=> ({ mu: null, s: null, tau: null, v: new Float64Array(n) })), eRef = Array.from({ length: 4 }, ()=> ({ mu: null, s: null, tau: null, v: new Float64Array(n) }));
const eF = E.plugCache(n), nudge = (p, r)=> { const v = p.slice(); v[1] += 1e-9*(r % 7); return v; };
console.log('\n## One peak on 291 points: µs a call (each call at new parameters unless "kept")\n');
console.log('| shape | evaluation (F) | Jacobian (F and 8 columns) | Jacobian, values kept from the evaluation |\n|---|---:|---:|---:|');
console.log(`| the engine's (peakInto, peakGrad) | ${time(r=> E.peakShape(t, { ...mixQ, mu: mixQ.mu + 1e-9*(r % 7) })).toFixed(1)} | ${time(r=> E.peakGrad(D, t, n, { ...mixQ, mu: mixQ.mu + 1e-9*(r % 7) }, eMix)).toFixed(1)} | ${time(()=> E.peakGrad(D, t, n, mixQ, eMix)).toFixed(1)} |`);
console.log(`| plugShape (shape.md) | ${time(r=> E.plugShape(out, null, t, n, nudge(q0, r), 0, eRef)).toFixed(1)} | ${time(r=> E.plugShape(D[0], D, t, n, nudge(q0, r), 0, eRef)).toFixed(1)} | ${time(()=> E.plugShape(D[0], D, t, n, q0, 0, eRef)).toFixed(1)} |`);
console.log(`| plugFast, seconds | ${time(r=> E.plugFast(out, null, t, n, nudge(q0, r), 0, eF, false)).toFixed(1)} | ${time(r=> E.plugFast(D[0], D, t, n, nudge(q0, r), 0, eF, false)).toFixed(1)} | ${time(()=> E.plugFast(D[0], D, t, n, q0, 0, eF, false)).toFixed(1)} |`);
console.log(`| plugFast, relative to σ | ${time(r=> E.plugFast(out, null, t, n, nudge(qr, r), 0, eF, true)).toFixed(1)} | ${time(r=> E.plugFast(D[0], D, t, n, nudge(qr, r), 0, eF, true)).toFixed(1)} | ${time(()=> E.plugFast(D[0], D, t, n, qr, 0, eF, true)).toFixed(1)} |`);

// one fit of a synthetic window by each model: the solver's share
const normal = (()=>{ let s = 12345; const u = ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; }; return ()=> Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u()); })();
const truth = [[300, 287.2, L(0.57), L(1.64), -0.78, L(0.59), L(1.5), 0.10], [200, 302.1, L(0.42), L(1.0), 0, L(0.42), L(2.0), 0.07], [17, 309.9, L(0.19), L(0.8), 0, L(0.13), L(1.0), 0.07]];
const y = Float64Array.from(t, v=> 5 + 0.01*(v - 297) - 13/(1 + Math.exp(-(v - 305.6)/0.8)) + 0.4*normal());
for (const p of truth){ const f = E.plugFast(new Float64Array(n), null, t, n, p, 0, E.plugCache(n), false); for (let i = 0; i < n; i++) y[i] += p[0]*f[i]; }
console.log('\n## One least-squares fit of a synthetic window (each model from its generic start, no robust pass): ms\n');
console.log('| model | n freed | evaluations, Jacobians | fit | of it the model (evaluations + Jacobians) | the solver a Jacobian | the solver\'s share |\n|---|---:|---:|---:|---:|---:|---:|');
for (const spec of ['', 'plugs', 'plugsf', 'plugr', 'plugr,tail1S,flatS', 'plugr,tail1S,flatS,tail1O,flatO']){
  const { E: Es, method: Ms } = await engine(spec, path.join(OUT, 'engines')), fit = Es.fitDefaults(Ms.fit), win = Ms.windows[0];
  let nf = 0, nj = 0, tm = 0;
  const P = Es.windowProblem(t, y, win, fit), R = Es.reduction(P, win, fit.x || {}, false);
  const f = x =>{ const t0 = performance.now(); const r = R.f(x); tm += performance.now() - t0; nf++; return r; };
  const J = x =>{ const t0 = performance.now(); const r = R.J(x); tm += performance.now() - t0; nj++; return r; };
  for (let r = 0; r < 3; r++) Es.leastSquaresTrf(R.f, R.J, R.x0, R.lo, R.hi, { xScale: R.sc, maxNfev: 2000 });
  const t0 = performance.now(), reps = 10;
  for (let r = 0; r < reps; r++) Es.leastSquaresTrf(f, J, R.x0, R.lo, R.hi, { xScale: R.sc, maxNfev: 2000 });
  const all = (performance.now() - t0)/reps, model = tm/reps, solver = (all - model)/(nj/reps);
  console.log(`| ${spec || 'the engine'} | ${R.n} | ${nf/reps}, ${nj/reps} | ${all.toFixed(1)} | ${model.toFixed(1)} | ${solver.toFixed(3)} | ${(100*(all - model)/all).toFixed(0)} % |`);
}
