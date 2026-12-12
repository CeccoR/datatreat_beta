/* The GC-TCD peak integration engine (gc-tcd.js, the Integration card's), in Node: no
   browser. erfc and erfcx against scipy.special's values; the solver, a port of scipy's
   least_squares(method='trf'), on two toy problems with scipy's own answers (bounds,
   x_scale, soft_l1); a synthetic chromatogram drawn from the model itself (H2, O2, the
   system peak at 310 s and the baseline step after O2, Gaussian noise of a seeded generator
   and one electrical spike) integrated back to its areas within their sd, the step and the
   system peak too, the spike found; a window past the data's end NaN; no trapezoid any more
   (v545: neither in the method nor in a result); the curves of a window redrawn from its
   stored parameters (the raw-text reader, gc-tcd-read.js, outside the engine from v615:
   gctcd-read.test.mjs); the calibration line with and without intercept;
   the software's factor carried over (median of area/%mol); and the workers' pool
   (gc-tcd-pool.js) on worker_threads made to look like Web Workers: the results of one call
   each, in order, progress said, cancelled by an AbortSignal; files of their own times and
   methods of their own in one call (v578). The engine's id (v588: ENGINE_ID, in the key of
   every result a project saves) changed with the engine: gc-tcd.js and gc-tcd.worker.js
   hashed beside the id in tests/golden/tcdengine.json, either file changed under the same id a
   failure (npm run test:update writes the golden anew only with a new id). v623, the gases'
   areas never negative: the threshold of a series' pooled noise areas (the k-th largest, k =
   (N + 1)/20, 5 % false detections over noise-only series), the value reported (the area, else
   0 not detected under U, suspicious below −2T − 2s), a chromatogram on its own; the noise
   fits' budget over a series (N = min(20n − 1, 499) at n = 1, 10, 25, 26, 60) and a chromatogram
   of other noise on its own 19, on whole synthetic chromatograms; and a series integrated with
   its noise fits on the pool, the same on 1 and 3 workers, its weak and strong peaks as the rule
   says, never a negative area. v624: each window fitted again with each set of its gases that
   could be found not detected held at 0 (`held`), the refit shown for the gases not detected
   (one or both): the other gas's area, the model without the gas, the free fit kept; the same
   again and on 1 and 3 workers; a series with no noise at all, each chromatogram on its own.
   v625 (tcd-6, the same doubles, faster): each fast path against the plain one, bit for bit (the
   EMG a term at a time, erfc and erfcx by branch). v626 (tcd-7): the peak shape's derivatives in
   closed form (peakGrad) against Richardson-extrapolated central differences of the model, at the
   limits, in the underflow and on both erf branches; a window's whole Jacobian (windowProblem)
   against those of its residuals, at its start and at its solution. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { Worker as NodeWorker } from 'node:worker_threads';
import * as G from '../gc-tcd.js';
import { integrateMany } from '../gc-tcd-pool.js';

const UPDATE = !!process.env.UPDATE_GOLDEN || process.env.npm_lifecycle_event === 'test:update';
const ENGINE = new URL('./golden/tcdengine.json', import.meta.url);

const near = (a, b, tol, what)=> assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b} (tolerance ${tol})`);
const rel = (a, b, tol, what)=> assert.ok(Math.abs(a - b) <= tol*Math.abs(b), `${what}: ${a} vs ${b} (relative tolerance ${tol})`);

// A seeded generator (LCG) of uniform deviates in (0, 1), and its normal deviates (Box–Muller).
function uniform(seed){
  let s = seed >>> 0;
  return ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; };
}
function normal(seed){
  const u = uniform(seed);
  return ()=> Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
}
// A synthetic chromatogram from the model: linear baseline, the step after O2, three peaks.
const shape = (A, mu)=> ({ A, mu, sigma: 0.5, dmu: 0.35, fc: 0.25, tau1: 0.7, tau2: 4.0, w2: 0.06 });
function synth({ h2 = 2000, o2 = 800, s310 = 300, stepH = -12, noise = 1, spikeAt = 320, seed = 7, from = 250, to = 340 } = {}){
  const t = [], y = [], z = normal(seed);
  for (let i = from*5; i <= to*5; i++) t.push(i*2/10);
  const P = [shape(h2, 287.0), shape(o2, 302.0), shape(s310, 310.1)];
  const peaks = P.map(p=> G.peakShape(t, p));
  t.forEach((ti, i)=>{
    y.push(-5000 + 0.8*(ti - 297) + G.step(ti, stepH, 305.6, 0.8) + peaks[0][i] + peaks[1][i] + peaks[2][i] + noise*z());
  });
  if (spikeAt != null) y[t.indexOf(spikeAt)] += 150;
  return { t, y };
}

/* v588: a project's results are kept under the engine's id (gc-integ-model.js keyOf), and those
   of another id are integrated again as it opens: an engine changed under the same id would have
   them taken as they were. The engine's files' text (line ends as LF), hashed: the same as the
   golden's with the same id, or another with another id, never another under the same. */
test('the engine\'s id changes with the engine: its files\' hash beside it (v588)', ()=>{
  const text = ['gc-tcd.js', 'gc-tcd.worker.js'].map(f=> `${f}\n${fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/\r\n/g, '\n')}`).join('\n');
  const got = { id: G.ENGINE_ID, sha256: createHash('sha256').update(text).digest('hex') };
  assert.equal(typeof got.id, 'string');
  const want = fs.existsSync(ENGINE) ? JSON.parse(fs.readFileSync(ENGINE, 'utf8')) : null;
  if (want && got.sha256 !== want.sha256) assert.notEqual(got.id, want.id, 'gc-tcd.js or gc-tcd.worker.js changed: give gc-tcd.js a new ENGINE_ID, then npm run test:update');
  if (UPDATE){ fs.writeFileSync(ENGINE, JSON.stringify(got, null, 1) + '\n'); return; }
  assert.deepEqual(got, want, 'a new ENGINE_ID: npm run test:update writes its hash');
});

test('erfc and erfcx: scipy.special values, relative error within 1e-15 (1e-14 for erfcx below −1, 1e-13 for erfc past 4)', ()=>{
  const erfc = [[0, 1.0], [0.25, 0.7236736098317631], [0.5, 0.4795001221869535], [1, 0.15729920705028516], [2, 0.004677734981047266],
    [3.5, 7.430983723414129e-07], [5, 1.5374597944280347e-12], [10, 2.0884875837625446e-45], [26, 5.663192408856145e-296],
    [-0.3, 1.3286267594591274], [-1, 1.8427007929497148], [-3, 1.9999779095030015]];
  for (const [x, v] of erfc) rel(G.erfc(x), v, x > 4 ? 1e-13 : 1e-15, `erfc(${x})`);
  const erfcx = [[0, 1.0], [0.25, 0.770346547730997], [0.5, 0.6156903441929258], [1, 0.427583576155807], [3, 0.17900115118138998],
    [4.5, 0.12248480427384142], [10, 0.05614099274382259], [30, 0.018795888861416754], [1e3, 0.0005641893014533876],
    [1e8, 5.641895835477563e-09], [-0.5, 1.952360489182557], [-2, 108.94090438997797], [-5, 144009798674.66104]];
  for (const [x, v] of erfcx) rel(G.erfcx(x), v, x < -1 ? 1e-14 : 1e-15, `erfcx(${x})`);
  assert.equal(G.erfc(-40), 2);
  assert.equal(G.erfc(40), 0);
  assert.ok(Number.isNaN(G.erfcx(NaN)));
});

test('the peak model: each EMG and each peak of area 1 by A; the stable branch where the exponential would overflow', ()=>{
  const t = Array.from({ length: 40001 }, (_, i)=> 250 + i*0.005);
  const trap = y =>{ let s = 0; for (let i = 1; i < y.length; i++) s += (y[i] + y[i - 1])/2*0.005; return s; };
  near(trap(G.emg(t, 280, 0.5, 0.8)), 1, 1e-9, 'EMG area');
  near(trap(G.emg(t, 280, 0.2, 30)), 1 - Math.exp(-170/30 + 0.5*(0.2/30)**2), 1e-6, 'EMG with a long tail, cut at 450 s');
  near(trap(G.peakShape(t, shape(123.4, 290))), 123.4, 1e-6, 'peak area');
  // far left of a narrow peak with a short tail: no NaN, no Infinity
  const v = G.emg([0, 100, 279, 1000], 280, 0.15, 0.01);
  assert.ok(Array.from(v).every(Number.isFinite), String(v));
  const p = G.physical([10, 290, Math.log(0.5), 0.6, 0.2, Math.log(2), Math.log(3), 0.1]);
  assert.deepEqual(Object.keys(p), ['A', 'mu', 'sigma', 'dmu', 'fc', 'tau1', 'tau2', 'w2']);
  near(p.sigma, 0.5, 1e-15, 'sigma'); near(p.dmu, 0.3, 1e-15, 'dmu'); near(p.tau1, 1, 1e-15, 'tau1'); near(p.tau2, 2.5, 1e-15, 'tau2');
});

/* v625: the engine faster with the same doubles. Each fast path against the plain one it stands
   for, bit for bit (Object.is): an EMG worked out a term at a time (its constants once, +0 without
   the calls where exp(−x²/2) underflows) against v624's formula at each point, over both erf
   branches; erfc and erfcx (CALERF's branches apart) against v624's CALERF on every branch. */
test('v625: the fast paths give the plain paths\' doubles: the EMG a term at a time with its underflow and both erf branches, erfc and erfcx', ()=>{
  const same = (a, b, what)=>{ for (let i = 0; i < b.length; i++) if (!Object.is(a[i], b[i])) assert.fail(`${what}, [${i}]: ${a[i]} vs ${b[i]}`); };
  // v624's CALERF: [x, erfc(x), erfcx(x)]
  const cody = [[0, 1, 1], [-0, 1, 1], [1e-17, 1, 1], [0.3, 0.6713732405408727, 0.7345993345676552], [-0.3, 1.3286267594591274, 1.4537492328427657],
    [0.46875, 0.5073865267820621, 0.6320696892495562], [-0.46875, 1.492613473217938, 1.859402416871422], [0.5, 0.4795001221869535, 0.6156903441929259],
    [-0.5, 1.5204998778130465, 1.9523604891825568], [2.5, 0.000406952017444959, 0.2108063640611436], [-2.5, 1.999593047982555, 1035.8148429726227],
    [4, 1.541725790028002e-8, 0.1369994576250614], [-4, 1.999999984582742, 17772220.904016286], [4.5, 1.9661604415428873e-10, 0.12248480427384141],
    [-4.5, 1.999999999803384, 1245928884.274406], [26, 5.663192408856143e-296, 0.021683584850562907], [-26, 2, 7.657724931490568e+293],
    [26.6, 0, 0.021195178159166477], [-26.6, 2, 3.894337719605585e+307], [-26.7, 2, Infinity], [30, 0, 0.01879588886141675],
    [1e8, 0, 5.641895835477563e-9], [3e307, 0, 0], [NaN, NaN, NaN], [Infinity, 0, 0], [-Infinity, 2, Infinity]];
  for (const [x, c, cx] of cody){ same([G.erfc(x)], [c], `erfc(${x})`); same([G.erfcx(x)], [cx], `erfcx(${x})`); }
  // v624's EMG, a point at a time
  const emg1 = (t, mu, s, tau)=>{
    const x = (t - mu)/s, z = (s/tau - x)/Math.SQRT2;
    if (z >= 0) return 0.5/tau*Math.exp(-0.5*x*x)*G.erfcx(z);
    if (z < 0){ const r = s/tau; return 0.5/tau*Math.exp(0.5*(r*r) - x*s/tau)*G.erfc(z); }
    return NaN;
  };
  const u = uniform(625), t = Array.from({ length: 291 }, (_, i)=> 268 + i/5), lu = (a, b)=> Math.exp(Math.log(a) + (Math.log(b) - Math.log(a))*u());
  const seen = { underflow: 0, erfcx: 0, erfc: 0 };
  for (let k = 0; k < 400; k++){
    const mu = 250 + 100*u(), s = lu(0.05, 3), tau = k % 50 === 7 ? -lu(0.1, 5) : k % 50 === 9 ? Infinity : lu(0.01, 30);
    same(G.emg(t, mu, s, tau), t.map(ti=> emg1(ti, mu, s, tau)), `EMG (${mu}, ${s}, ${tau})`);
    t.forEach(ti=>{ const x = (ti - mu)/s, z = (s/tau - x)/Math.SQRT2; if (z < 0) seen.erfc++; else if (-0.5*x*x < -746) seen.underflow++; else seen.erfcx++; });
  }
  assert.ok(seen.underflow > 1000 && seen.erfcx > 1000 && seen.erfc > 1000, JSON.stringify(seen));
});

/* v626: the peak shape's 7 columns of the Jacobian in closed form (peakGrad, research/gc-analytic).
   Against central differences of the model written out plainly (Σ c_j E_j over G.emg's terms),
   Richardson-extrapolated (steps h and h/2, h = 1e-3, σ·1e-3 for mu: about 1e-10 of a column's
   scale): at the fitted shapes of H₂, O₂ and S310, each shape parameter at its lower and upper
   limit, and random shapes within them, every column within 1e-8 of its scale (its largest
   value, at least 1e-6 of the peak's); F the peak's own (peakShape, A = 1) to the bit; where
   exp(−x²/2) underflows left of both Gaussians, every derivative 0; the terms on both erf
   branches. */
test('v626: peakGrad, the peak shape\'s derivatives in closed form, against Richardson central differences: at the limits, in the underflow, on both erf branches', ()=>{
  const t = Array.from({ length: 291 }, (_, i)=> 268 + i/5), n = t.length, L = Math.log, u = uniform(626);
  const plain = q =>{
    const p = G.physical(q), m2 = p.mu + p.dmu, E = [[p.mu, p.tau1], [p.mu, p.tau2], [m2, p.tau1], [m2, p.tau2]].map(([mu, tau])=> G.emg(t, mu, p.sigma, tau));
    const c = [(1 - p.fc)*(1 - p.w2), (1 - p.fc)*p.w2, p.fc*(1 - p.w2), p.fc*p.w2];
    return t.map((_, i)=> c[0]*E[0][i] + c[1]*E[1][i] + c[2]*E[2][i] + c[3]*E[3][i]);
  };
  const central = (q, j, h)=>{ const a = q.slice(), b = q.slice(); a[j] += h; b[j] -= h; const fa = plain(a), fb = plain(b); return fa.map((v, i)=> (v - fb[i])/(2*h)); };
  const richardson = (q, j, h)=>{ const d1 = central(q, j, h), d2 = central(q, j, h/2); return d2.map((v, i)=> (4*v - d1[i])/3); };
  // [A, mu, ls, dm, fc, lr1, lr2, w2]: three fitted shapes, each of them with one of ls … w2 at a limit (LIM), random shapes within them
  const LIM = [[L(0.15), L(1.2)], [-3, 3], [0, 0.9], [L(0.05), L(3)], [L(0.5), L(8)], [0, 0.5]];
  const fitted = [[1, 287.2, L(0.5), 0.7, 0.25, L(1.4), L(6.6), 0.06], [1, 302.3, L(0.3), -0.4, 0.1, L(0.4), L(6), 0.2], [1, 310.2, L(0.2), 2, 0.6, L(1.5), L(2), 0.4]];
  const sets = [...fitted];
  for (const f of fitted) LIM.forEach((lims, j)=> lims.forEach(v=>{ const q = f.slice(); q[j + 2] = v; sets.push(q); }));
  for (let k = 0; k < 12; k++) sets.push([1, 270 + 54*u(), ...LIM.map(([a, b])=> a + (b - a)*u())]);
  const seen = { underflow: 0, erfcx: 0, erfc: 0 };
  for (const q of sets){
    const p = G.physical(q), D = G.peakGrad(Array.from({ length: 8 }, ()=> new Float64Array(n)), t, n, p);
    const F = G.peakShape(t, { ...p, A: 1 }), Fmax = Math.max(...F);
    for (let i = 0; i < n; i++) if (!Object.is(D[0][i], F[i])) assert.fail(`${q}: F[${i}] ${D[0][i]} vs peakShape's ${F[i]}`);
    for (let j = 1; j < 8; j++){
      const R = richardson(q, j, j === 1 ? 1e-3*p.sigma : 1e-3), scale = Math.max(...R.map(Math.abs), 1e-6*Fmax);
      for (let i = 0; i < n; i++) assert.ok(Math.abs(D[j][i] - R[i]) <= 1e-8*scale, `${q}: column ${j}, [${i}]: ${D[j][i]} vs ${R[i]} (scale ${scale})`);
    }
    for (let i = 0; i < n; i++){
      const x0 = (t[i] - p.mu)/p.sigma, x2 = (t[i] - p.mu - p.dmu)/p.sigma;
      if (x0 < 0 && x2 < 0 && -0.5*x0*x0 < -746 && -0.5*x2*x2 < -746){ seen.underflow++; for (let j = 0; j < 8; j++) assert.ok(D[j][i] === 0, `${q}: column ${j} at the underflowing [${i}]: ${D[j][i]}`); }
      for (const [x, tau] of [[x0, p.tau1], [x0, p.tau2], [x2, p.tau1], [x2, p.tau2]]) seen[(p.sigma/tau - x)/Math.SQRT2 >= 0 ? 'erfcx' : 'erfc']++;
    }
  }
  assert.ok(seen.underflow > 1000 && seen.erfcx > 10000 && seen.erfc > 10000, JSON.stringify(seen));
});

/* v626: a window's whole Jacobian (windowProblem's, as the solver takes it: the peaks' analytic
   columns, the step's, the baseline's and the priors') against central differences of its
   residuals, Richardson-extrapolated (h = 1e-3 of each parameter's scale), at the start vector
   and at the solution, within 1e-7 of each column's scale; the same doubles whether the residuals
   were last worked out at its point or elsewhere (the peaks' EMG terms worked out again). */
test('v626: a window\'s whole Jacobian against Richardson central differences of its residuals, at its start and at its solution', ()=>{
  const { t, y } = synth(), P = G.windowProblem(t, y, G.DEFAULT_METHOD.windows[0], G.DEFAULT_METHOD.fit), { nPar, m } = P;
  assert.deepEqual([P.npk, P.ng, P.nb, nPar, m], [3, 1, 2, 29, P.tw.length + 21]);
  const sol = G.leastSquaresTrf(P.residuals, P.jacobian, P.x0, P.lo, P.hi, { xScale: P.sc });
  assert.ok(sol.success, 'the fit converges');
  for (const [where, x] of [['the start', Float64Array.from(P.x0)], ['the solution', Float64Array.from(sol.x)]]){
    P.residuals(x);
    const J = P.jacobian(x);
    for (let j = 0; j < nPar; j++){
      const central = h =>{ const a = Float64Array.from(x), b = Float64Array.from(x); a[j] += h; b[j] -= h; const ra = P.residuals(a), rb = P.residuals(b); return ra.map((v, i)=> (v - rb[i])/(2*h)); };
      const h = 1e-3*P.sc[j], d1 = central(h), d2 = central(h/2), R = d2.map((v, i)=> (4*v - d1[i])/3), scale = Math.max(...R.map(Math.abs));
      for (let i = 0; i < m; i++) assert.ok(Math.abs(J[i*nPar + j] - R[i]) <= 1e-7*scale, `${where}: column ${j}, row ${i}: ${J[i*nPar + j]} vs ${R[i]} (scale ${scale})`);
    }
    const away = Float64Array.from(x); away[1] += 0.1; away[2] += 0.01; away[17] -= 0.1;
    P.residuals(away);
    const J2 = P.jacobian(x);
    for (let i = 0; i < J.length; i++) if (!Object.is(J2[i], J[i])) assert.fail(`${where}: [${i}] ${J2[i]} vs ${J[i]}, the terms left elsewhere`);
  }
});

test('the solver: scipy least_squares(trf) answers on toy problems, with bounds, x_scale and soft_l1', ()=>{
  // Rosenbrock with a lower bound on x2 (scipy's documentation example), analytic Jacobian.
  const f = x=> Float64Array.from([10*(x[1] - x[0]**2), 1 - x[0]]);
  const j = x=> Float64Array.from([-20*x[0], 10, -1, 0]);
  const r = G.leastSquaresTrf(f, j, [2, 2], [-Infinity, 1.5], [Infinity, Infinity]);
  near(r.x[0], 1.2243707490009201, 1e-9, 'x1'); near(r.x[1], 1.5, 1e-9, 'x2');
  rel(r.cost, 0.025213093946805685, 1e-9, 'cost');
  assert.equal(r.nfev, 9); assert.equal(r.status, 2); assert.ok(r.success);
  // An exponential with outliers, bounds and x_scale, ordinary and soft_l1 (f_scale 0.1).
  const t = Array.from({ length: 15 }, (_, i)=> i*10/14);
  const y = [2.5, 1.4790833191139061, 0.9793020728835515, 3.7346383321885015, 0.6148652385352347, 0.556231319497944, 0.5275275734661008,
    0.513475893998171, -1.4934029884881217, 0.5032295119636412, 0.5015809806462399, 0.5007739558892877, 4.500378883650466, 0.500185479331028, 0.500090799859525];
  const g = x=> Float64Array.from(t, (ti, i)=> x[0] + x[1]*Math.exp(x[2]*ti) - y[i]);
  const gj = x=>{ const J = new Float64Array(45); t.forEach((ti, i)=>{ const e = Math.exp(x[2]*ti); J[3*i] = 1; J[3*i + 1] = e; J[3*i + 2] = x[1]*ti*e; }); return J; };
  const opts = { xScale: [1, 2, 0.5], fScale: 0.1 };
  const lin = G.leastSquaresTrf(g, gj, [1, 1, 0], [0, 0, -5], [5, 5, 0], { ...opts, loss: 'linear' });
  [0.7678624507900623, 1.6965399655513116, -0.5937051257536733].forEach((v, i)=> near(lin.x[i], v, 1e-7, 'linear x' + i));
  rel(lin.cost, 13.455108895416467, 1e-9, 'linear cost');
  assert.deepEqual([lin.nfev, lin.status], [26, 2], 'scipy: nfev 26, status 2');
  const rob = G.leastSquaresTrf(g, gj, [1, 1, 0], [0, 0, -5], [5, 5, 0], { ...opts, loss: 'soft_l1' });
  [0.502239448859636, 1.987780629511948, -0.9558431385557129].forEach((v, i)=> near(rob.x[i], v, 1e-7, 'soft_l1 x' + i));
  rel(rob.cost, 0.869453393478017, 1e-8, 'soft_l1 cost');
  assert.deepEqual([rob.nfev, rob.status], [11, 2], 'scipy: nfev 11, status 2');
  assert.throws(()=> G.leastSquaresTrf(f, j, [2, 1], [-Infinity, 1.5], [Infinity, Infinity]), /outside of provided bounds/);
});

test('a synthetic chromatogram: H2, O2, the system peak and the step recovered, the spike found and left out', ()=>{
  const { t, y } = synth();
  const r = G.integrateChromatogram(t, y);
  const w = r.windows[0];
  assert.equal(w.key, 'H2O2');
  assert.ok(w.ok, 'converged');
  assert.deepEqual(w.spikes, [320], 'the spike, by its time');
  assert.deepEqual(w.excluded, []);
  // the noise is the window's (MAD of the differences, peaks' flanks included): above the true 1
  assert.ok(w.noise > 0.8 && w.noise < 2.5, `noise ${w.noise}`);
  near(w.rms, 1, 0.12, 'rms of the residuals'); rel(w.chi2r, (w.rms/w.noise)**2, 1e-12, 'chi2r');
  const [h2, o2, s310] = w.peaks;
  assert.deepEqual(w.peaks.map(p=> [p.name, p.gas]), [['H2', 'h2'], ['O2', 'o2'], ['S310', null]]);
  for (const [pk, A] of [[h2, 2000], [o2, 800], [s310, 300]]){
    assert.ok(pk.sd > 0 && pk.sd < 10, `${pk.name} sd ${pk.sd}`);
    near(pk.area, A, 4*pk.sd, pk.name + ' area');
  }
  // the apex: the argmax of the fitted unit shape on a 0.02 s grid, against the true shape's
  const fine = Array.from({ length: 2001 }, (_, i)=> 280 + i/100), v = G.peakShape(fine, shape(1, 287.0));
  near(h2.tApex, fine[v.indexOf(Math.max(...v))], 0.03, 'H2 apex');
  near(w.steps[0].h, -12, 1.5, 'step height'); near(w.steps[0].t0, 305.6, 0.5, 'step position');
  // the compact result: gases, and nothing long
  assert.deepEqual(Object.keys(r.gases).sort(), ['h2', 'o2']);
  assert.equal(r.gases.h2.area, h2.area); assert.equal(r.gases.o2.sd, o2.sd); assert.equal(r.gases.h2.chi2r, w.chi2r);
  // (v545: the trapezoids gone, from the result and from the method)
  assert.deepEqual(Object.keys(r.gases.h2).sort(), ['area', 'chi2r', 'sd', 'tApex', 'window']);
  assert.ok(!('trapezoid' in G.DEFAULT_METHOD) && !('roundsTrapezoid' in G.DEFAULT_METHOD.fit.spikes) && !('trapezoid' in G));
  const json = JSON.stringify(r);
  assert.ok(json.length < 4000, `compact: ${json.length} characters`);
  assert.deepEqual(JSON.parse(json).windows[0].p, w.p);
  // the curves, redrawn from the stored parameters, on the points the fit used
  const c = G.windowCurves(t, y, G.DEFAULT_METHOD, JSON.parse(json).windows[0]);
  assert.deepEqual(c.dropped, { t: [320], y: [y[t.indexOf(320)]], kind: ['spike'] });
  assert.equal(c.t.length + 1, t.filter(v=> v >= 268 && v <= 326).length);
  const rms = Math.sqrt(c.residual.reduce((s, v)=> s + v*v, 0)/c.residual.length);
  rel(rms, w.rms, 1e-12, 'rms of the redrawn residual');
  c.t.forEach((ti, i)=> near(c.model[i], c.base[i] + c.peaks.H2[i] + c.peaks.O2[i] + c.peaks.S310[i], 1e-9, 'model = base + peaks'));
});

test('no H2, a weak O2: H2 near zero within its sd; a window past the data’s end gives NaN', ()=>{
  const { t, y } = synth({ h2: 0, o2: 60, s310: 250, spikeAt: null, seed: 11 });
  const r = G.integrateChromatogram(t, y);
  assert.ok(Math.abs(r.gases.h2.area) < 5*r.gases.h2.sd + 1, `H2 ${r.gases.h2.area} ± ${r.gases.h2.sd}`);
  near(r.gases.o2.area, 60, 5*r.gases.o2.sd, 'O2');
  const cut = t.findIndex(v=> v > 320);
  const s = G.integrateChromatogram(t.slice(0, cut), y.slice(0, cut));
  assert.ok(Number.isNaN(s.gases.h2.area) && Number.isNaN(s.gases.o2.sd) && Number.isNaN(s.gases.h2.tApex));
  assert.equal(s.windows[0].p, null); assert.equal(s.windows[0].beyondData, true);
  // blanks (NaN) at the end of a column are left out, as the Python does
  const yb = y.slice(); for (let i = cut; i < yb.length; i++) yb[i] = NaN;
  assert.ok(Number.isNaN(G.integrateChromatogram(t, yb).gases.o2.area));
});

test('spikes: one point far from its neighbours is found, a peak’s apex is not', ()=>{
  const z = normal(3);
  const y = Array.from({ length: 300 }, (_, i)=> 2*z() + 400*Math.exp(-0.5*((i - 150)/2.5)**2));
  y[60] += 80;
  const sp = G.findSpikes(y, null, { rounds: 6 });
  assert.deepEqual([...sp.keys()].filter(i=> sp[i]), [60]);
});

test('fitCalibration: least squares with and without intercept, R², the residuals', ()=>{
  const pts = [{ conc: 0.5, area: 5100 }, { conc: 1, area: 10050 }, { conc: 2, area: 20200 }, { conc: 5, area: 49800 }, { conc: 10, area: 100300 }];
  const a = G.fitCalibration(pts);
  const mx = 3.7, my = 37090, Sxx = pts.reduce((s, q)=> s + (q.conc - mx)**2, 0), Sxy = pts.reduce((s, q)=> s + (q.conc - mx)*(q.area - my), 0);
  near(Sxx, 61.8, 1e-9, 'Sxx');
  rel(a.slope, Sxy/Sxx, 1e-12, 'slope'); rel(a.intercept, my - mx*Sxy/Sxx, 1e-9, 'intercept');
  assert.equal(a.n, 5);
  assert.ok(a.r2 > 0.9999 && a.r2 < 1);
  a.residuals.forEach((q, i)=>{ near(q.fitted, a.slope*pts[i].conc + a.intercept, 1e-9, 'fitted'); near(q.relDev, (q.area - q.fitted)/q.fitted, 1e-15, 'relDev'); });
  const z = G.fitCalibration(pts, { zeroIntercept: true });
  const sxy = pts.reduce((s, q)=> s + q.conc*q.area, 0), sxx = pts.reduce((s, q)=> s + q.conc*q.conc, 0);
  rel(z.slope, sxy/sxx, 1e-14, 'slope through 0'); assert.equal(z.intercept, 0);
  assert.ok(z.r2 <= a.r2);
  const exact = G.fitCalibration([{ conc: 1, area: 2 }, { conc: 2, area: 4 }, { conc: 3, area: 6 }, { conc: NaN, area: 1 }], { zeroIntercept: true });
  assert.deepEqual([exact.slope, exact.r2, exact.n], [2, 1, 3]);
  assert.ok(Number.isNaN(G.fitCalibration([{ conc: 1, area: 2 }]).slope), 'one point: no line with an intercept');
});

test('transferK: the median of area/%mol over the injections at or above the threshold, at least minCount of them', ()=>{
  const tab = [0.001, 0.01, 0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 0.8, 1.0, 1.2, 1.5, 2.0];
  const areas = tab.map((v, i)=> v*67600*(1 + (i % 3 - 1)*0.01));
  const k = G.transferK(areas, tab, { minValue: 0.02, minCount: 10 });
  assert.deepEqual(Object.keys(k), ['k', 'n']);
  assert.equal(k.n, 11);
  const r = tab.map((v, i)=> areas[i]/v).filter((_, i)=> tab[i] >= 0.02).sort((a, b)=> a - b);
  assert.equal(k.k, r[5]);
  assert.equal(G.transferK(areas, tab, { minValue: 0.02, minCount: 12 }), null);
  const withNaN = areas.slice(); withNaN[12] = NaN;
  assert.equal(G.transferK(withNaN, tab, { minValue: 0.02, minCount: 10 }).n, 10, 'a NaN area left out');
});

// worker_threads made to look like a module Web Worker for the pool
const workerUrl = new URL('../gc-tcd.worker.js', import.meta.url).href;
const shim = `const { parentPort, workerData } = require('node:worker_threads');
globalThis.self = { addEventListener(t, f){ if (t === 'message') parentPort.on('message', d=> f({ data: d })); }, postMessage(d){ parentPort.postMessage(d); } };
import(workerData.url);`;
const makeWorker = ()=>{
  const w = new NodeWorker(shim, { eval: true, workerData: { url: workerUrl } }), map = new Map();
  return { postMessage: d=> w.postMessage(d),
    addEventListener(type, fn){ const g = type === 'message' ? d=> fn({ data: d }) : e=> fn({ message: e.message }); map.set(fn, [type, g]); w.on(type, g); },
    removeEventListener(type, fn){ const v = map.get(fn); if (v){ w.off(v[0], v[1]); map.delete(fn); } },
    terminate: ()=> w.terminate() };
};

test('the pool: chromatograms over workers, the results of one call each in order, progress, cancel; files and methods of their own in one call (v578)', async ()=>{
  const runs = [synth({ seed: 1 }), synth({ h2: 500, seed: 2, spikeAt: null }), synth({ h2: 0, o2: 300, seed: 3 }), synth({ o2: 1500, seed: 4, spikeAt: null })];
  const t = runs[0].t, jobs = runs.map(r=> ({ t, y: r.y }));
  const seen = [];
  const out = await integrateMany(jobs, { workers: 2, makeWorker, onProgress: (done, total, k)=> seen.push([done, total, k]) });
  assert.equal(out.results.length, 4);
  out.results.forEach((res, k)=> assert.deepEqual(res, G.integrateChromatogram(t, jobs[k].y), 'chromatogram ' + k));
  assert.deepEqual(seen.map(s=> s[0]), [1, 2, 3, 4]); assert.ok(seen.every(s=> s[1] === 4));
  assert.deepEqual(seen.map(s=> s[2]).sort(), [0, 1, 2, 3]);
  // A file of another time (a shorter one) and a method of its own beside the default, in one call.
  const short = { t: t.slice(5, t.length - 5), y: runs[1].y.slice(5, runs[1].y.length - 5) };
  const m = structuredClone(G.DEFAULT_METHOD); m.windows[0].to = m.windows[0].to + 2;
  const mixed = [{ t, y: runs[0].y, method: m }, { ...short }, { t, y: runs[2].y }, { ...short, method: m }];
  const both = await integrateMany(mixed, { workers: 3, makeWorker });
  both.results.forEach((res, k)=> assert.deepEqual(res, G.integrateChromatogram(mixed[k].t, mixed[k].y, mixed[k].method), 'mixed ' + k));
  assert.notDeepEqual(both.results[0], out.results[0], 'its own method');
  const ac = new AbortController();
  const many = Array.from({ length: 12 }, (_, i)=> jobs[i % 4]);
  await assert.rejects(integrateMany(many, { workers: 2, makeWorker, signal: ac.signal, onProgress: done=>{ if (done === 1) ac.abort(); } }), e=> e.name === 'AbortError');
  const pre = new AbortController(); pre.abort();
  await assert.rejects(integrateMany(many, { makeWorker, signal: pre.signal }), e=> e.name === 'AbortError');
  assert.deepEqual(await integrateMany([], { makeWorker }), { results: [], ms: [], wall: 0 });
});

/* ---- v623: the gases' areas never negative ---- */
// A series' results as the engine gives them (each gas's free area and noise areas), fabricated.
const fake = (rows, own = [])=> rows.map(([A, noise], j)=> ({ gases: { h2: { area: A, sd: 1, tApex: 287, chi2r: 1, window: 'H2O2', noise } }, windows: [], own: !!own[j] }));
const draws = (z, n)=> Array.from({ length: n }, ()=> z());

test('decideSeries: T the k-th largest of the pooled noise areas, k = (N + 1)/20; the area above it, else 0 not detected under U = T + 1.645 s; suspicious below −2T − 2s; on its own, its own 19 (v623)', ()=>{
  const z = normal(5);
  for (const sizes of [[19], [10, 9], [20, 20, 19], [20, 20, 20, 20, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19], [5, 4]]){
    const noise = sizes.map(n=> draws(z, n)), all = noise.flat(), N = all.length;
    const k = Math.max(1, Math.floor((N + 1)/20)), T = Math.max(0, all.slice().sort((a, b)=> b - a)[k - 1]), s = Math.sqrt(all.reduce((q, v)=> q + v*v, 0)/N);
    const out = G.decideSeries(fake(sizes.map((_, j)=> [j === 0 ? T : T + 1e-9, noise[j]])));
    out.forEach((r, j)=>{
      const x = r.gases.h2;
      assert.equal(x.T, T, `N = ${N}: T the ${k}-th largest`);
      assert.equal(x.det, j !== 0, 'detected above T, not at it');
      assert.equal(x.area, j === 0 ? 0 : T + 1e-9);
      assert.equal(x.free, j === 0 ? T : T + 1e-9);
      if (j === 0) near(x.U, T + 1.645*s, 1e-12, 'U'); else assert.ok(Number.isNaN(x.U), 'no limit where detected');
    });
  }
  assert.equal(Math.floor(500/20), 25, '499: the 25th largest');
  // negative: 0, not detected; beyond −2T − 2s suspicious; never a negative area; decided again the same
  const noise = draws(z, 19), T = Math.max(...noise), s = Math.sqrt(noise.reduce((q, v)=> q + v*v, 0)/19);
  const out = G.decideSeries(fake([[-2*T - 2*s + 1e-6, noise], [-2*T - 2*s - 1e-6, []], [NaN, []]]));
  assert.deepEqual(out.map(r=> [r.gases.h2.area, r.gases.h2.det, r.gases.h2.sus]).slice(0, 2), [[0, false, false], [0, false, true]]);
  assert.ok(Number.isNaN(out[2].gases.h2.area) && !('det' in out[2].gases.h2), 'no fit: as it is');
  assert.deepEqual(G.decideSeries(JSON.parse(JSON.stringify(out))).slice(0, 2), JSON.parse(JSON.stringify(out.slice(0, 2))), 'decided again from free: the same');
  // a chromatogram on its own: its own noise, out of the pool; none at all: above 0 kept, else 0 with no limit
  const quiet = draws(z, 39).map(v=> v/10), loud = draws(z, 19).map(v=> 10*v), Tl = Math.max(0, Math.max(...loud));
  const mix = G.decideSeries(fake([[1, quiet.slice(0, 20)], [1, quiet.slice(20)], [Tl - 1e-9, loud]], [false, false, true]));
  assert.equal(mix[2].gases.h2.T, Tl); assert.equal(mix[0].gases.h2.T, quiet.slice().sort((a, b)=> b - a)[1], 'the pool without it: 39, the 2nd largest');
  assert.deepEqual(mix.map(r=> r.gases.h2.det), [true, true, false]);
  const bare = G.decideSeries(fake([[3, undefined], [-3, undefined]]));
  assert.deepEqual(bare.map(r=> [r.gases.h2.area, r.gases.h2.det, Number.isNaN(r.gases.h2.T), Number.isNaN(r.gases.h2.U), r.gases.h2.sus]), [[3, true, true, true, false], [0, false, true, true, false]]);
});

test('decideSeries: noise-only series give 5 % false detections (4000 series of 25 at the budget 499, 4000 of one at 19) (v623)', ()=>{
  const z = normal(11);
  for (const [n, per] of [[25, [...Array(24).fill(20), 19]], [1, [19]]]){
    let det = 0, all = 0;
    for (let rep = 0; rep < 4000; rep++){
      const out = G.decideSeries(fake(per.map(K=> [z(), draws(z, K)])));
      out.forEach(r=>{ all++; if (r.gases.h2.det) det++; assert.ok(r.gases.h2.area >= 0); });
    }
    const rate = det/all;
    assert.ok(Math.abs(rate - 0.05) < (n === 1 ? 0.01 : 0.004), `series of ${n}: ${(100*rate).toFixed(2)} % false detections`);
  }
});

// Whole chromatograms (v623): 0–600 s at 0.2 s, the window's peaks and step, the system peak at
// 265 s, N2 at 334 s and another gas at 150 s, a sloping baseline, white noise of a seeded
// generator: clean stretches long enough for noise windows either side.
const TW = Array.from({ length: 3001 }, (_, i)=> i/5);
const OTHERS = [[300, 310.1], [400, 265], [3000, 334], [1500, 150]].map(([A, mu])=> G.peakShape(TW, shape(A, mu)));
function whole({ h2 = 0, o2 = 800, noise = 1, seed = 1 } = {}){
  const z = normal(seed), H = G.peakShape(TW, shape(h2, 287.0)), O = G.peakShape(TW, shape(o2, 302.0));
  return TW.map((t, i)=> -5000 + 0.3*(t - 300) + G.step(t, -12, 305.6, 0.8) + H[i] + O[i] + OTHERS.reduce((q, p)=> q + p[i], 0) + noise*z());
}

test('noisePlan: N = min(20n − 1, 499) noise fits spread over a series (n = 1, 10, 25, 26, 60); a chromatogram of other noise on its own 19; one too short none (v623)', ()=>{
  const cols = Array.from({ length: 60 }, (_, k)=> whole({ h2: 50*k, seed: 100 + k }));
  for (const n of [1, 10, 25, 26, 60]){
    const plan = G.noisePlan(TW, cols.slice(0, n)), N = Math.min(20*n - 1, 499), base = Math.floor(N/n);
    assert.equal(plan.reduce((q, p)=> q + p.fits, 0), N, `n = ${n}: N`);
    assert.deepEqual(plan.map(p=> p.fits), plan.map((_, j)=> base + (j < N % n ? 1 : 0)), `n = ${n}: spread`);
    assert.ok(plan.every(p=> p.own === false));
  }
  assert.deepEqual(G.noisePlan(TW, cols.slice(0, 1)), [{ fits: 19, own: false }], 'alone: 19');
  // twice the noise (or a tenth of it): on its own, 19; the pool's N over the other nine
  for (const f of [2, 0.1]){
    const odd = [...cols.slice(0, 4), whole({ h2: 100, noise: f, seed: 7 }), ...cols.slice(4, 9)], plan = G.noisePlan(TW, odd);
    assert.deepEqual(plan[4], { fits: 19, own: true }, `noise × ${f}`);
    assert.equal(plan.filter(p=> !p.own).reduce((q, p)=> q + p.fits, 0), 179);
  }
  // within 0.7–1.4 times the median: in the pool
  assert.ok(G.noisePlan(TW, [...cols.slice(0, 9), whole({ noise: 1.2, seed: 8 })]).every(p=> !p.own));
  // a chromatogram ending before the window does, or whose quiet stretches are all shorter than it: no fit, the pool's
  const short = whole({ seed: 9 }).map((v, i)=> TW[i] > 320 ? NaN : v), busy = whole({ seed: 10 }).map((v, i)=> v + 400*Math.sin(TW[i]/9)*(Math.floor(TW[i]/45) % 2));
  const plan = G.noisePlan(TW, [cols[0], short, busy, cols[1]]);
  assert.deepEqual(plan.map(p=> p.fits), [20, 0, 0, 19]);
  // (v624: a series where none has any noise window, each on its own: the same verdict, none)
  assert.deepEqual([plan[1].own, G.noisePlan(TW, [short, busy]).map(p=> p.own)], [false, [true, true]]);
});

test('a series integrated with its noise fits on the pool: the same on 1 and 3 workers; a strong and a weak peak detected, as fitted; none not detected, 0; never negative (v623)', async ()=>{
  const cols = [whole({ h2: 0, seed: 1 }), whole({ h2: 40, seed: 2 }), whole({ h2: 2000, seed: 3 })], plan = G.noisePlan(TW, cols);
  assert.deepEqual(plan.map(p=> p.fits), [20, 20, 19]);
  const jobs = cols.map((y, c)=> ({ t: TW, y, plan: plan[c] }));
  const [a, b] = [await integrateMany(jobs, { workers: 3, makeWorker }), await integrateMany(jobs, { workers: 1, makeWorker })];
  assert.deepEqual(a.results, b.results, 'the same on 1 and 3 workers, to the bit');
  const out = G.decideSeries(a.results);
  out.forEach((r, c)=>{
    assert.equal(r.own, false);
    for (const g of ['h2', 'o2']){
      const x = r.gases[g];
      assert.equal(x.noise.length, plan[c].fits, `${g}: its noise fits`);
      assert.ok(x.noise.every(Number.isFinite) && x.area >= 0 && x.T > 0, `${g}: areas ${x.area}, T ${x.T}`);
    }
    // the value: the free fit's, to the bit (the noise fits change nothing of it)
    assert.equal(r.gases.h2.free, G.integrateChromatogram(TW, cols[c]).gases.h2.area);
  });
  const h2 = out.map(r=> r.gases.h2), T = h2[0].T, s = Math.sqrt(h2.flatMap(x=> x.noise).reduce((q, v)=> q + v*v, 0)/59);
  assert.ok(h2.every(x=> x.T === T), 'one threshold for the series');
  assert.ok(T > 0.5 && T < 10, `T ${T}`);
  assert.deepEqual(h2.map(x=> x.det), [false, true, true]);
  assert.ok(h2[0].free < 0 && h2[0].area === 0 && !h2[0].sus, `no H2: ${h2[0].free} → 0`);
  near(h2[0].U, T + 1.645*s, 1e-12, 'its upper limit');
  near(h2[1].area, 40, 4, 'weak H2'); rel(h2[2].area, 2000, 0.02, 'strong H2');
  assert.ok(out.every(r=> r.gases.o2.det && Math.abs(r.gases.o2.area - 800) < 10), 'O2');
  /* v624: each window fitted again with each set of its gases that could be found not detected
     (an area under 10 times its noise areas' RMS) held at 0, on the workers (the same on 1 and 3,
     above): no H₂ alone; H₂ not detected shown as that refit: O₂'s area, sd, apex and χ²ᵣ its,
     the model without H₂, the free fit kept; those detected as fitted */
  assert.deepEqual(a.results.map(r=> Object.keys(r.held[0])), [['h2'], [], []]);
  const v = a.results[0].held[0].h2, w = out[0].windows[0];
  assert.deepEqual([w, w.held, out[0].free.windows[0], out[0].free.gases], [v, ['h2'], a.results[0].windows[0], a.results[0].gases]);
  assert.deepEqual([v.peaks[0].area, v.p[0], v.peaks[1].area], [0, 0, out[0].gases.o2.area]);
  assert.notEqual(out[0].gases.o2.area, a.results[0].gases.o2.area, 'O2 from the refit');
  assert.deepEqual([out[0].gases.o2.sd, out[0].gases.o2.tApex, out[0].gases.o2.chi2r, out[0].gases.h2.chi2r, out[0].gases.o2.free], [v.peaks[1].sd, v.peaks[1].tApex, v.chi2r, v.chi2r, a.results[0].gases.o2.area]);
  const c = G.windowCurves(TW, cols[0], G.DEFAULT_METHOD, w);
  assert.ok(c.peaks.H2.every(x=> x === 0), 'no H2 in the model');
  c.t.forEach((_, i)=> near(c.model[i], c.base[i] + c.peaks.O2[i] + c.peaks.S310[i], 1e-9, 'model = base + O2 + S310'));
  assert.ok(out.slice(1).every((r, i)=> r.windows[0] === a.results[i + 1].windows[0] && !('free' in r)), 'detected: the free fit as it is');
  assert.equal(JSON.stringify(G.decideSeries(JSON.parse(JSON.stringify(out)))), JSON.stringify(out), 'decided again through JSON: the same');
});

test('both gases not detected: the window shown refitted with both held at 0, S310, the step and the baseline its (v624)', ()=>{
  const y = whole({ h2: 0, o2: 0, seed: 22 }), plan = G.noisePlan(TW, [y])[0];
  assert.deepEqual(plan, { fits: 19, own: false });
  const raw = G.integrateChromatogram(TW, y, G.DEFAULT_METHOD, plan), [r] = G.decideSeries([raw]);
  assert.deepEqual([r.gases.h2.det, r.gases.o2.det, r.gases.h2.area, r.gases.o2.area], [false, false, 0, 0]);
  const v = raw.held[0]['h2 o2'];
  assert.deepEqual([r.windows[0], v.held, v.peaks.map(pk=> pk.area).slice(0, 2), r.gases.h2.chi2r], [v, ['h2', 'o2'], [0, 0], v.chi2r]);
  assert.notEqual(v.peaks[2].area, raw.windows[0].peaks[2].area, 'S310 refitted');
  near(v.peaks[2].area, 300, 15, 'S310'); near(v.steps[0].h, -12, 4, 'the step, within its prior');
  assert.deepEqual(G.integrateChromatogram(TW, y, G.DEFAULT_METHOD, plan), raw, 'the same again, to the bit');
});
