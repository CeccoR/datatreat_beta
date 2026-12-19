/* The GC-TCD peak integration engine (gc-tcd.js, the Integration card's), in Node: no
   browser, synthetic data only. The solver, a port of scipy's least_squares(method='trf'), on
   two toy problems with scipy's own answers (bounds, x_scale, soft_l1); a synthetic
   chromatogram drawn from the model itself (H2, O2, the system peak at 310 s and the baseline
   step after O2, Gaussian noise of a seeded generator and one electrical spike) integrated
   back to its areas within their sd, the step and the system peak too, the spike found; a
   window past the data's end NaN; no trapezoid any more (v545: neither in the method nor in a
   result); the curves of a window redrawn from its stored parameters (the raw-text reader,
   gc-tcd-read.js, outside the engine from v615: gctcd-read.test.mjs); the calibration line with
   and without intercept; the software's factor carried over (median of area/%mol); and the
   workers' pool (gc-tcd-pool.js) on worker_threads made to look like Web Workers: the results
   of one call each, in order, progress said, cancelled by an AbortSignal; files of their own
   times and methods of their own in one call (v578). The engine's id (v588: ENGINE_ID, in the
   key of every result a project saves) changed with the engine: gc-tcd.js and gc-tcd.worker.js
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
   v627 (tcd-8, research/gc-final §6, gc-p2d-speed §6, gc-starts §10, gc-fast FINAL.md §7):
   - the pulse: erfcxPos against scipy and CALERF's doubles; the pulse against gc-fragile's
     pwlShape written out plainly here, bit for bit (F alone, the Jacobian after F, with nothing
     kept, after F with other heights and w2); its derivatives against Richardson central
     differences at the limits and on random shapes, its area 1, 0 before its front;
   - the SVD's fused Jacobi sweep against the plain one, bit for bit;
   - the solver: the normal equations' step against the SVD's on the Kahan matrices and the svd
     family at cond(J) 1e6–1e8 (every step within 1e−4 or handed over, none silent and off by
     1e−3), the condition estimate against cond₁, the eight problems made to break it, the
     columns' ranges, G and Jᵀf against dense products, the sd by Cholesky against numpy's
     pinv, no Jacobian at a robust pass's last point;
   - the start: the relations against the pulse itself, a peak started within 5 % in area and
     10 % in σ, the absent gas and the baseline on the generic start, a nudge of the start
     leaving the fit where it was;
   - τ1's prior: V/F from the method, a weak peak's τ1 drawn to it, none without the inputs;
   - S310's rebound: a negative S310 refitted ≥ 0, its restart on χ²ᵣ > 4 and on a step beyond
     its prior, and not otherwise; a refit's start the free fit less the held peaks;
   - the noise fits' tolerance: the free fit and refits the same doubles with and without it,
     the noise areas' T, U and upper tail within a few % and no one-sided shift.
   v628 (tcd-9): DEFAULT_METHOD's injection the user's standard GC method's (0.25 mL, 14 mL/min,
   split 1:1, purge 0: V/F 15/28 s), so the chromatograms integrated by the default method have
   τ1's prior; a fit without it, by a method whose injection is empty. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { Worker as NodeWorker } from 'node:worker_threads';
import * as G from '../gc-tcd.js';
import { integrateMany } from '../gc-tcd-pool.js';

const UPDATE = !!process.env.UPDATE_GOLDEN || process.env.npm_lifecycle_event === 'test:update';
const ENGINE = new URL('./golden/tcdengine.json', import.meta.url);
const L = Math.log, SQ2 = Math.SQRT2, SQ2PI = Math.sqrt(2*Math.PI), EPS = 2.220446049250313e-16;

const near = (a, b, tol, what)=> assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} vs ${b} (tolerance ${tol})`);
const rel = (a, b, tol, what)=> assert.ok(Math.abs(a - b) <= tol*Math.abs(b), `${what}: ${a} vs ${b} (relative tolerance ${tol})`);
const same = (a, b, what)=>{ for (let i = 0; i < b.length; i++) if (!Object.is(a[i], b[i])) assert.fail(`${what}, [${i}]: ${a[i]} vs ${b[i]}`); };

// A seeded generator (LCG) of uniform deviates in (0, 1), and its normal deviates (Box–Muller).
function uniform(seed){
  let s = seed >>> 0;
  return ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; };
}
function normal(seed){
  const u = uniform(seed);
  return ()=> Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
}
// A synthetic chromatogram from the model: linear baseline, the step after O2, three peaks (the pulse).
const shape = (A, mu)=> ({ A, mu, sigma: 0.4, W: 1.6, u: 0.5, q0: 0.4, tau1: 0.5, tau2: 3.5, w2: 0.07 });
function synth({ h2 = 2000, o2 = 800, s310 = 300, stepH = -12, noise = 1, spikeAt = 320, seed = 7, from = 250, to = 340, wiggle = 0 } = {}){
  const t = [], y = [], z = normal(seed);
  for (let i = from*5; i <= to*5; i++) t.push(i*2/10);
  const P = [shape(h2, 287.0), shape(o2, 302.0), shape(s310, 310.1)];
  const peaks = P.map(p=> G.peakShape(t, p));
  t.forEach((ti, i)=>{
    y.push(-5000 + 0.8*(ti - 297) + G.step(ti, stepH, 305.6, 0.8) + peaks[0][i] + peaks[1][i] + peaks[2][i] + wiggle*Math.sin(ti) + noise*z());
  });
  if (spikeAt != null) y[t.indexOf(spikeAt)] += 150;
  return { t, y };
}
// The default method with injection inj (the default's, from v628: the user's instrument B, a
// 0.25 mL loop, 14 mL/min, split 1:1, V/F 15/28 s); NO_INJECTION's empty: no τ1 prior
const NO_INJECTION = { loop: null, column: null, split: null, purge: 0 };
const withInjection = inj =>{ const m = structuredClone(G.DEFAULT_METHOD); m.injection = inj; return m; };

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

/* erfcx at x ≥ 0 (the pulse's only use): scipy.special's values within 1e-15, and CALERF's doubles
   (v624's) on each of its branches, bit for bit. */
test('erfcxPos: scipy.special values within 1e-15; CALERF\'s doubles on every branch', ()=>{
  const sci = [[0, 1.0], [0.25, 0.770346547730997], [0.5, 0.6156903441929258], [1, 0.427583576155807], [3, 0.17900115118138998],
    [4.5, 0.12248480427384142], [10, 0.05614099274382259], [30, 0.018795888861416754], [1e3, 0.0005641893014533876], [1e8, 5.641895835477563e-09]];
  for (const [x, v] of sci) rel(G.erfcxPos(x), v, 1e-15, `erfcx(${x})`);
  const cody = [[0, 1], [1e-17, 1], [0.3, 0.7345993345676552], [0.46875, 0.6320696892495562], [0.5, 0.6156903441929259], [2.5, 0.2108063640611436],
    [4, 0.1369994576250614], [4.5, 0.12248480427384141], [26, 0.021683584850562907], [30, 0.01879588886141675], [1e8, 5.641895835477563e-9], [3e307, 0], [Infinity, 0]];
  for (const [x, v] of cody) same([G.erfcxPos(x)], [v], `erfcx(${x})`);
});

/* gc-fragile's pwlShape for its two-slope pulse ('p2d', fit-core.part.js), written out plainly:
   its atoms (the knots, the ramps' slopes, the steps and their derivatives by u, q0 and the
   end's height q2, a slot of its own: 10 a peak) and its generic sums, every knot a ramp and a
   step. The pulse is it with q2 = 0, less its exact zeros (gc-p2d-speed §6). */
const SKIP = 10;
const erfcE = (x, E)=> x >= 0 ? (E ? G.erfcxPos(x/SQ2)*E : 0) : 2 - (E ? G.erfcxPos(-x/SQ2)*E : 0);
const emgE = (x, E, c, r, X)=>{ const z = (r - x)/SQ2; return z >= 0 ? (E ? c*E*G.erfcxPos(z) : 0) : c*(2*X - (E ? E*G.erfcxPos(-z) : 0)); };
function pwlAtoms(W, p, o){
  const v = p[o + 4], z3 = [0, 0, 0], q0 = p[o + 8], q2 = p[o + 9], Dn = v*(1 + q0) + (1 - v)*(1 + q2), H = 2/(W*Dn), a = v*W, b = (1 - v)*W;
  const k1 = H*(1 - q0)/a, k2 = H*(q2 - 1)/b;
  const Hu = -H*(q0 - q2)/Dn, H0 = -H*v/Dn, H2 = -H*(1 - v)/Dn;
  const k1u = (1 - q0)*(Hu*v - H)/(v*a), k1q0 = (H0*(1 - q0) - H)/a, k1q2 = H2*(1 - q0)/a;
  const k2u = (q2 - 1)*(Hu*(1 - v) + H)/((1 - v)*b), k2q0 = H0*(q2 - 1)/b, k2q2 = (H2*(q2 - 1) + H)/b;
  const ramp = (x1, x2)=> [x1, x2 - x1, -x2];
  return { s: [-0.5*W, (v - 0.5)*W, 0.5*W], c: ramp(k1, k2), d: [q0*H, 0, -q2*H], dp: [
    { slot: 4, ds: [0, W, 0], dc: ramp(k1u, k2u), dd: [q0*Hu, 0, -q2*Hu] },
    { slot: 8, ds: z3, dc: ramp(k1q0, k2q0), dd: [H + q0*H0, 0, -q2*H0] },
    { slot: 9, ds: z3, dc: ramp(k1q2, k2q2), dd: [q0*H2, 0, -H - q2*H2] }] };
}
function pwlShape(F, D, t, n, p, o){
  const mu = p[o + 1], s = Math.exp(p[o + 2]), W = s*Math.exp(p[o + 3]), t1 = s*Math.exp(p[o + 5]), t2 = t1 + s*Math.exp(p[o + 6]), w2 = p[o + 7];
  const at = pwlAtoms(W, p, o), nk = at.s.length, taus = [t1, t2], s2 = s*s, is = 1/s, dp = at.dp, acc = new Float64Array(dp.length);
  const R0 = taus.map(tau=> s/tau), C0 = taus.map(tau=> 0.5/tau);
  for (let i = 0; i < n; i++){
    const z = t[i] - mu;
    if ((z - at.s[0])*is < -SKIP){ F[i] = 0; if (D) for (const d of D) d[i] = 0; continue; }
    let d1 = 0, d3 = 0, d5 = 0, d6 = 0, g0 = 0, g1 = 0;
    acc.fill(0);
    for (let k = 0; k < nk; k++){
      const u = z - at.s[k], x = u*is, E = x > SKIP || x < -SKIP ? 0 : Math.exp(-0.5*x*x), Ph = 0.5*erfcE(-x, E), Gk = E*is/SQ2PI, Ps = x*Ph + E/SQ2PI, dk = at.d[k];
      for (let j = 0; j < 2; j++){
        const tau = taus[j], r = R0[j], cw = j ? w2 : 1 - w2, X = x > r ? Math.exp(0.5*r*r - x*r) : 0, fe = emgE(x, E, C0[j], r, X);
        const C = Ph - tau*fe, R = s*Ps - tau*C, ck = at.c[k], vR = ck*R + dk*C;
        if (j) g1 += vR; else g0 += vR;
        if (!D) continue;
        d1 -= cw*ck*C;
        d3 += cw*(-ck*C*at.s[k] - 2*(ck*R));
        dp.forEach((q, m)=>{ acc[m] += cw*(-ck*C*q.ds[k] + R*q.dc[k]); });
        let tg = ck*(-tau*C + s2*(Gk - fe) + tau*u*fe);
        d1 -= cw*dk*fe;
        d3 += cw*(-dk*fe*at.s[k] - dk*C);
        dp.forEach((q, m)=>{ acc[m] += cw*(-dk*fe*q.ds[k] + C*q.dd[k]); });
        tg += dk*(-(s2/tau)*(Gk - fe) - u*fe);
        d5 += cw*tg*t1/tau;
        if (j) d6 += cw*tg*(t2 - t1)/tau;
      }
    }
    const f = (1 - w2)*g0 + w2*g1;
    F[i] = f;
    if (!D) continue;
    D[0][i] = f; D[1][i] = d1; D[2][i] = -f + z*d1; D[3][i] = d3; D[5][i] = d5; D[6][i] = d6; D[7][i] = g1 - g0;
    dp.forEach((q, m)=>{ D[q.slot][i] = acc[m]; });
  }
  return F;
}
// [A, mu, ls, lw, u, lr1, lr2, w2, q0] at its limits (slots 2–8) and the user's fitted shapes
const LIM = [[L(0.05), L(1.2)], [L(0.05), L(8)], [0.02, 0.98], [L(0.05), L(3)], [L(0.5), L(8)], [0, 0.5], [0, 100]];
const FITTED = [[1, 287.2, L(0.45), L(4), 0.62, L(1.2), L(4.2), 0.1, 2], [1, 302.3, L(0.35), L(3.8), 0.63, L(1.3), L(3.6), 0.056, 0.15], [1, 310.2, L(0.2), L(1.7), 0.6, L(0.9), L(3.5), 0.055, 1]];
const T291 = Array.from({ length: 291 }, (_, i)=> 268 + i/5);

test('the pulse: its area 1, 0 before its front, A, physical\'s parameters and the step', ()=>{
  const t = Array.from({ length: 40001 }, (_, i)=> 250 + i*0.005), n = t.length;
  const trap = y =>{ let s = 0; for (let i = 1; i < y.length; i++) s += (y[i] + y[i - 1])/2*0.005; return s; };
  for (const q of [...FITTED, [1, 280, L(0.1), L(0.05), 0.02, L(0.05), L(0.5), 0, 0], [1, 280, L(1.2), L(8), 0.98, L(3), L(8), 0.5, 100]]){
    const F = G.pulseShape(new Float64Array(n), null, t, n, q, 0), p = G.physical(q);
    near(trap(F), 1 - p.w2*Math.exp(-(450 - p.mu - p.W)/p.tau2), 2e-4, `area of ${q}`);
    const top = Math.max(...F);
    assert.ok(F.every(Number.isFinite) && F.every(v=> v > -1e-6*top), `finite, not below 0 (but its rounding): ${q}`);
    t.forEach((ti, i)=>{ if ((ti - p.mu + p.W/2)/p.sigma < -10) assert.equal(F[i], 0, `0 before the front: ${q}`); });
  }
  const p = shape(123.4, 290), y = G.peakShape(t, p);
  near(trap(y), 123.4*(1 - p.w2*Math.exp(-(450 - 290.8)/p.tau2)), 1e-6, 'the peak of area A');
  assert.deepEqual(Object.keys(G.physical(FITTED[0])), ['A', 'mu', 'sigma', 'W', 'u', 'q0', 'tau1', 'tau2', 'w2']);
  const q = G.physical([10, 290, L(0.5), L(3), 0.4, L(2), L(3), 0.1, 0.6]);
  near(q.sigma, 0.5, 1e-15, 'σ'); near(q.W, 1.5, 1e-14, 'W'); near(q.tau1, 1, 1e-15, 'τ1'); near(q.tau2, 2.5, 1e-15, 'τ2');
  assert.deepEqual([q.u, q.q0, q.w2, q.A, q.mu], [0.4, 0.6, 0.1, 10, 290]);
  near(G.step(305.6, -12, 305.6, 0.8), -6, 1e-15, 'the step at its middle');
});

/* gc-p2d-speed §3, §6: the pulse (its terms kept between calls) against the plain pwlShape, bit for
   bit (Object.is), on the window's points, in shapecheck.mjs's four cases: F alone; the Jacobian
   after F at the same point (the terms kept); with nothing kept; after F with other heights (q0)
   and w2 (the terms kept, theirs not among them). The user's fitted shapes, each slot at its
   limits, 60 random shapes with μ beyond the window's ends too. */
test('v627: the pulse against gc-fragile\'s pwlShape written out plainly, bit for bit: F alone, the Jacobian after F, with nothing kept, after F with other heights', ()=>{
  const t = T291, n = t.length, u = uniform(627), sets = [...FITTED];
  for (const f of FITTED) LIM.forEach((lims, j)=> lims.forEach(v=>{ const q = f.slice(); q[j + 2] = v; sets.push(q); }));
  for (let k = 0; k < 60; k++) sets.push([1, 250 + 100*u(), ...LIM.map(([a, b], j)=> j === 6 ? 3*u() : a + (b - a)*u())]);
  const arrs = k => Array.from({ length: k }, ()=> new Float64Array(n));
  let pts = 0;
  for (const q of sets){
    const ref = arrs(10), F0 = new Float64Array(n);
    pwlShape(F0, null, t, n, [...q, 0], 0);
    pwlShape(ref[0], ref, t, n, [...q, 0], 0);
    const e = G.pulseCache(n), F = G.pulseShape(new Float64Array(n), null, t, n, q, 0, e);
    same(F, F0, `F of ${q}`);
    const D = arrs(9);
    G.pulseShape(D[0], D, t, n, q, 0, e);
    for (let j = 0; j < 9; j++) same(D[j], ref[j], `the Jacobian after F, slot ${j}, of ${q}`);
    const D2 = arrs(9);
    G.pulseShape(D2[0], D2, t, n, q, 0);
    for (let j = 0; j < 9; j++) same(D2[j], ref[j], `nothing kept, slot ${j}, of ${q}`);
    const q2 = q.slice(); q2[7] = 0.5*q[7] + 0.01; q2[8] = 2*q[8] + 0.3;
    const ref2 = arrs(10), D3 = arrs(9);
    pwlShape(ref2[0], ref2, t, n, [...q2, 0], 0);
    G.pulseShape(D3[0], D3, t, n, q2, 0, e);
    for (let j = 0; j < 9; j++) same(D3[j], ref2[j], `after F with other heights, slot ${j}, of ${q}`);
    pts += F.filter(v=> v !== 0).length;
  }
  assert.ok(pts > 10000, `${pts} points of the pulses`);
});

/* The pulse's derivatives (slots 1–8) against central differences of its value, Richardson-
   extrapolated (steps h and h/2, h = 1e-3, σ·1e-3 for μ): at the fitted shapes, each slot at its
   limits and random shapes, every column within 1e-5 of its scale (its largest value, at least
   1e-6 of the pulse's; the differences' own error up to 3e-6: the pulse's value is a sum of its
   ramps, each up to 1e3 times its height, and a narrower pulse depends the less on its shape, so
   W/σ from 0.3 here, its lower limit 0.05 left to the bit-for-bit check above); D[0] the value to
   the bit; every column 0 before the front. */
test('v627: the pulse\'s derivatives against Richardson central differences: at the limits, on random shapes, 0 before its front', ()=>{
  const t = T291, n = t.length, u = uniform(6271), sets = [...FITTED], lims = LIM.map((v, j)=> j === 1 ? [L(0.3), v[1]] : v);
  const val = q => G.pulseShape(new Float64Array(n), null, t, n, q, 0);
  const central = (q, j, h)=>{ const a = q.slice(), b = q.slice(); a[j] += h; b[j] -= h; const fa = val(a), fb = val(b); return fa.map((v, i)=> (v - fb[i])/(2*h)); };
  const richardson = (q, j, h)=>{ const d1 = central(q, j, h), d2 = central(q, j, h/2); return d2.map((v, i)=> (4*v - d1[i])/3); };
  // (each slot at its limits, kept inside by the differences' step)
  for (const f of FITTED) lims.forEach(([a, b], j)=> [a + 0.002*(b - a), b - 0.002*(b - a)].forEach(v=>{ const q = f.slice(); q[j + 2] = v; sets.push(q); }));
  for (let k = 0; k < 12; k++) sets.push([1, 272 + 46*u(), ...lims.map(([a, b], j)=> j === 6 ? 3*u() : a + (b - a)*(0.01 + 0.98*u()))]);
  let zeros = 0;
  for (const q of sets){
    const p = G.physical(q), D = Array.from({ length: 9 }, ()=> new Float64Array(n)), F = val(q), Fmax = Math.max(...F);
    G.pulseShape(D[0], D, t, n, q, 0);
    same(D[0], F, `D[0] the pulse of ${q}`);
    for (let j = 1; j < 9; j++){
      const R = richardson(q, j, j === 1 ? 1e-3*p.sigma : 1e-3), scale = Math.max(...R.map(Math.abs), 1e-6*Fmax);
      for (let i = 0; i < n; i++) assert.ok(Math.abs(D[j][i] - R[i]) <= 1e-5*scale, `${q}: column ${j}, [${i}]: ${D[j][i]} vs ${R[i]} (scale ${scale})`);
    }
    for (let i = 0; i < n; i++) if ((t[i] - p.mu + p.W/2)/p.sigma < -10){ zeros++; for (let j = 0; j < 9; j++) assert.equal(D[j][i], 0, `${q}: column ${j} before the front`); }
  }
  assert.ok(zeros > 1000, `${zeros} points before a front`);
});

/* v627 (research/gc-p2d-speed `jacobi`): the SVD's one-sided Jacobi sweep, each rotation summing the
   next pair's dot products in its own pass, against the plain sweep (v626's, each pair's sums a
   pass of their own) after the same Householder QR, bit for bit: s, V and Uᵀb, on random
   augmented matrices of the window's shape and on badly conditioned ones. */
function plainSvd(A, M, n, b){
  const m = M - n, R = new Float64Array(n*n);
  for (let k = 0; k < n; k++){
    const ck = k*M, e = m + k + 1;
    let nrm = 0;
    for (let i = k; i < e; i++) nrm += A[ck + i]*A[ck + i];
    nrm = Math.sqrt(nrm);
    if (nrm === 0){ for (let j = k; j < n; j++) R[j*n + k] = A[j*M + k]; continue; }
    const alpha = A[ck + k] > 0 ? -nrm : nrm;
    A[ck + k] -= alpha;
    let vv = 0;
    for (let i = k; i < e; i++) vv += A[ck + i]*A[ck + i];
    if (vv > 0){
      for (let j = k + 1; j < n; j++){ const cj = j*M; let dt = 0; for (let i = k; i < e; i++) dt += A[ck + i]*A[cj + i]; const f = 2*dt/vv; for (let i = k; i < e; i++) A[cj + i] -= f*A[ck + i]; }
      let dt = 0;
      for (let i = k; i < e; i++) dt += A[ck + i]*b[i];
      const f = 2*dt/vv;
      for (let i = k; i < e; i++) b[i] -= f*A[ck + i];
    }
    R[k*n + k] = alpha;
    for (let j = k + 1; j < n; j++) R[j*n + k] = A[j*M + k];
  }
  const W = R, V = new Float64Array(n*n);
  for (let i = 0; i < n; i++) V[i*n + i] = 1;
  for (let sweep = 0; sweep < 80; sweep++){
    let rotated = false;
    for (let p = 0; p < n - 1; p++) for (let q = p + 1; q < n; q++){
      const cp = p*n, cq = q*n;
      let al = 0, be = 0, ga = 0;
      for (let i = 0; i < n; i++){ const x = W[cp + i], y = W[cq + i]; al += x*x; be += y*y; ga += x*y; }
      if (ga === 0 || Math.abs(ga) <= EPS*Math.sqrt(al*be)) continue;
      rotated = true;
      const zeta = (be - al)/(2*ga), tt = zeta >= 0 ? 1/(zeta + Math.sqrt(1 + zeta*zeta)) : -1/(-zeta + Math.sqrt(1 + zeta*zeta)), c = 1/Math.sqrt(1 + tt*tt), s = c*tt;
      for (let i = 0; i < n; i++){
        const x = W[cp + i], y = W[cq + i]; W[cp + i] = c*x - s*y; W[cq + i] = s*x + c*y;
        const uu = V[cp + i], w = V[cq + i]; V[cp + i] = c*uu - s*w; V[cq + i] = s*uu + c*w;
      }
    }
    if (!rotated) break;
  }
  const sv = new Float64Array(n), ub0 = new Float64Array(n);
  for (let j = 0; j < n; j++){ let nn = 0, dt = 0; for (let i = 0; i < n; i++){ nn += W[j*n + i]*W[j*n + i]; dt += W[j*n + i]*b[i]; } sv[j] = Math.sqrt(nn); ub0[j] = sv[j] > 0 ? dt/sv[j] : 0; }
  const ord = Array.from({ length: n }, (_, i)=> i).sort((a, c)=> sv[c] - sv[a]), s = new Float64Array(n), ub = new Float64Array(n), Vr = new Float64Array(n*n);
  ord.forEach((j, jj)=>{ s[jj] = sv[j]; ub[jj] = ub0[j]; for (let i = 0; i < n; i++) Vr[i*n + jj] = V[j*n + i]; });
  return { s, V: Vr, ub };
}
test('v627: the SVD\'s fused Jacobi sweep against the plain one, bit for bit (s, V, Uᵀb)', ()=>{
  const z = normal(6272);
  for (let k = 0; k < 40; k++){
    const n = [3, 9, 18, 27, 32][k % 5], m = 4*n + 30, M = m + n, A = new Float64Array(M*n), b = new Float64Array(M);
    for (let j = 0; j < n; j++){ const sc = 10**(4*z()); for (let i = 0; i < m; i++) A[j*M + i] = sc*z(); A[j*M + m + j] = k % 2 ? Math.abs(z()) : 0; }
    if (k % 3 === 0) for (let i = 0; i < m; i++) A[(n - 1)*M + i] = A[i] + 1e-9*A[M + i];   // a near-dependency
    for (let i = 0; i < m; i++) b[i] = z();
    const a = G.solverParts.svdThin(Float64Array.from(A), M, n, Float64Array.from(b)), p = plainSvd(Float64Array.from(A), M, n, Float64Array.from(b));
    same(a.s, p.s, `s (${n} columns)`); same(a.V, p.V, `V (${n} columns)`); same(a.ub, p.ub, `Uᵀb (${n} columns)`);
  }
});

/* ---- v627: the solver (research/gc-fast H′) ---- */
// m × k with orthonormal columns (row-major): Gaussian, Gram–Schmidt twice
function orth(z, rows, k){
  const Q = Float64Array.from({ length: rows*k }, z);
  for (let pass = 0; pass < 2; pass++) for (let j = 0; j < k; j++){
    for (let c = 0; c < j; c++){ let s = 0; for (let i = 0; i < rows; i++) s += Q[i*k + j]*Q[i*k + c]; for (let i = 0; i < rows; i++) Q[i*k + j] -= s*Q[i*k + c]; }
    let s = 0; for (let i = 0; i < rows; i++) s += Q[i*k + j]**2;
    s = Math.sqrt(s); for (let i = 0; i < rows; i++) Q[i*k + j] /= s;
  }
  return Q;
}
const relErr = (a, b)=>{ let d = 0, q = 0; for (let i = 0; i < b.length; i++){ d += (a[i] - b[i])**2; q += b[i]**2; } return Math.sqrt(d/q); };
/* A trust-region iteration's linear algebra as the solver has it (Jh m × n row-major, the scaled
   J; diagH, a few bounds active or none; gH = Jhᵀf): the normal equations' factor (the columns,
   G, cholFactor: its steps and its condition estimate) and the augmented system's SVD (svdThin,
   solveLsqTrustRegion); → the Gauss–Newton step's and a boundary step's (Δ a tenth of the
   former's norm) relative errors, and whether the step is handed to the SVD (cond > 1e12). */
function judged(z, Jh, m, n, bounds){
  const f = Float64Array.from({ length: m }, z), diagH = new Float64Array(n), M = m + n, P = G.solverParts;
  let cmax = 0;
  for (let j = 0; j < n; j++){ let s = 0; for (let i = 0; i < m; i++) s += Jh[i*n + j]**2; cmax = Math.max(cmax, s); }
  for (let j = 0; j < bounds; j++) diagH[(11*j + 3) % n] = cmax*10**(-3 + z());
  const ws = {};
  P.colsOf(Jh, m, n, ws);
  const gH = P.gradCols(ws, f, m, n), chol = P.cholFactor(P.gramCols(ws, m, n, new Float64Array(n).fill(1), diagH), gH, n);
  const A = new Float64Array(M*n), b = new Float64Array(M);
  for (let i = 0; i < m; i++){ b[i] = f[i]; for (let j = 0; j < n; j++) A[j*M + i] = Jh[i*n + j]; }
  for (let j = 0; j < n; j++) A[j*M + m + j] = Math.sqrt(diagH[j]);
  const { s, V, ub } = P.svdThin(A, M, n, b), svd = (D, a)=> P.solveLsqTrustRegion(n, m, ub, s, V, D, a)[0];
  const full = s[n - 1] > EPS*m*s[0], gn = full ? svd(Infinity, null) : null, D = 0.1*Math.hypot(...(gn || gH));
  return { handed: !(chol.cond <= 1e12), cond: s[0]/s[n - 1], eGN: gn ? relErr(chol.solve(Infinity, null)[0], gn) : 0, eTR: relErr(chol.solve(D, null)[0], svd(D, null)) };
}
/* FINAL.md §2.1, §7: the step from the equilibrated normal equations against the SVD's on the
   matrices that break the normal equations, 320 × 32 (the window's shape), half with bounds
   active: Kahan's matrix (its triangle's diagonal hides its smallest singular value: cond(J) up
   to 1e17) on an orthonormal basis, θ 1.2 … 0.35, and U diag(σ) Vᵀ with σ log-spaced, cond(J)
   1e6, 3e6, 1e7, 1e8. Every step within 1e−4 of the SVD's or handed to it; none silent and off
   by more than 1e−3; the matrices beyond cond(J) 1e8 all handed over. */
test('v627: the solver\'s normal equations against the SVD: the Kahan matrices and cond(J) 1e6–1e8, every step within 1e−4 or handed to the SVD', ()=>{
  const z = normal(1215), m = 320, n = 32, out = [];
  const kahan = th =>{
    const s = Math.sin(th), c = Math.cos(th), Q = orth(z, m, n), J = new Float64Array(m*n);
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++){ let v = 0; for (let k = 0; k <= j; k++) v += Q[i*n + k]*s**k*(k === j ? 1 : -c); J[i*n + j] = v; }
    return J;
  };
  const svdMat = kappa =>{
    const U = orth(z, m, n), V = orth(z, n, n), J = new Float64Array(m*n);
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++){ let v = 0; for (let k = 0; k < n; k++) v += U[i*n + k]*kappa**(-k/(n - 1))*V[j*n + k]; J[i*n + j] = v; }
    return J;
  };
  for (const [make, cells] of [[kahan, [1.2, 1.0, 0.8, 0.6, 0.45, 0.35]], [svdMat, [1e6, 3e6, 1e7, 1e8]]])
    for (const x of cells) for (let r = 0; r < 6; r++) out.push({ x, ...judged(z, make(x), m, n, r % 2 ? 3 : 0) });
  for (const o of out){
    const e = Math.max(o.eGN, o.eTR);
    assert.ok(o.handed || e <= 1e-4, `θ or κ ${o.x}, cond(J) ${o.cond.toExponential(1)}: silent and off by ${e.toExponential(1)}`);
    if (o.cond > 1e9) assert.ok(o.handed, `cond(J) ${o.cond.toExponential(1)} handed over`);
  }
  assert.ok(out.some(o=> o.handed) && out.some(o=> !o.handed), `${out.filter(o=> o.handed).length} of ${out.length} handed over`);
});

/* The condition estimate (LAPACK dpocon's, Hager's method) of symmetric positive definite matrices
   of 3–12 rows, against their exact cond₁ (the inverse by Gauss–Jordan): never above it, within a
   factor of 10 of it. */
test('v627: the condition estimate within a factor of 10 of the exact cond₁, never above it', ()=>{
  const z = normal(1216), P = G.solverParts;
  for (let k = 0; k < 60; k++){
    const n = 3 + k % 10, B = Float64Array.from({ length: n*n }, z), A = new Float64Array(n*n), lam = 10**(6*(k % 7)/6);
    for (let i = 0; i < n; i++) B[i*n + i] += i === 0 ? lam : 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++){ let s = 0; for (let q = 0; q < n; q++) s += B[q*n + i]*B[q*n + j]; A[i*n + j] = s; }
    const I = Float64Array.from(A), X = new Float64Array(n*n);
    for (let i = 0; i < n; i++) X[i*n + i] = 1;
    for (let c = 0; c < n; c++){
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(I[r*n + c]) > Math.abs(I[p*n + c])) p = r;
      for (let q = 0; q < n; q++){ [I[c*n + q], I[p*n + q]] = [I[p*n + q], I[c*n + q]]; [X[c*n + q], X[p*n + q]] = [X[p*n + q], X[c*n + q]]; }
      const d = I[c*n + c];
      for (let q = 0; q < n; q++){ I[c*n + q] /= d; X[c*n + q] /= d; }
      for (let r = 0; r < n; r++) if (r !== c){ const f = I[r*n + c]; for (let q = 0; q < n; q++){ I[r*n + q] -= f*I[c*n + q]; X[r*n + q] -= f*X[c*n + q]; } }
    }
    const n1 = M => Math.max(...Array.from({ length: n }, (_, c)=> Array.from({ length: n }, (_, r)=> Math.abs(M[r*n + c])).reduce((s, v)=> s + v, 0)));
    const exact = n1(A)*n1(X), est = P.condChol(P.cholL(A, n, 0), A, n);
    assert.ok(est <= exact*(1 + 1e-6) && est >= exact/10, `n ${n}: estimate ${est.toExponential(3)} against ${exact.toExponential(3)}`);
  }
});

/* The solver study's eight problems made to break it (research/gc-fast-solver robust.mjs): each
   solved with its steps from the normal equations (the default) and with every step the SVD's
   (condMax 0: scipy's way): rank (two areas on one Gaussian: J rank-deficient) and zero (a
   parameter the model does not use) handed to the SVD at every step, the same result to the
   bit; near (two Gaussians 0.002 σ apart), nan (residuals NaN past a line the steps cross),
   nanJ (a column of J NaN there), scale (parameters of scales 1e−6 and 1e6, x_scale 1) and soft
   (a glitch, soft_l1) at the SVD's cost within 1e−8 of it; bound (the minimum past a bound,
   active at the end) within 2e−5 of it; every value finite. */
test('v627: the solver on the eight problems made to break it, against its steps all the SVD\'s', ()=>{
  let seed = 11;
  const rnd = ()=>{ seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed + 0.5)/4294967296; };
  const gauss = ()=> Math.sqrt(-2*Math.log(rnd()))*Math.cos(2*Math.PI*rnd());
  const T = Float64Array.from({ length: 200 }, (_, i)=> i*0.05), Gs = (t, mu, s)=> Math.exp(-0.5*((t - mu)/s)**2), I = Infinity;
  const problem = (name, model, x0, lo, hi, truth, { glitch = false, loss = 'linear', nanIf = null, nanJ = null, tol = 1e-8 } = {})=>{
    const y = T.map(t=> model(truth, t) + 0.01*gauss());
    if (glitch) for (let i = 90; i < 94; i++) y[i] += 5;
    const n = x0.length, m = T.length;
    const fun = x =>{ const r = new Float64Array(m); for (let i = 0; i < m; i++) r[i] = nanIf && nanIf(x) ? NaN : (model(x, T[i]) - y[i])/0.01; return r; };
    const jac = x =>{
      const J = new Float64Array(m*n);
      for (let j = 0; j < n; j++){
        const h = 1e-6*Math.max(1, Math.abs(x[j])), a = Float64Array.from(x), b = Float64Array.from(x);
        a[j] += h; b[j] -= h;
        for (let i = 0; i < m; i++) J[i*n + j] = nanJ && nanJ(x) && j === 2 ? NaN : (model(a, T[i]) - model(b, T[i]))/(2*h*0.01);
      }
      return J;
    };
    return { name, fun, jac, x0, lo, hi, loss, tol };
  };
  const P = [
    problem('rank', (x, t)=> (x[0] + x[1])*Gs(t, x[2], x[3]) + x[4], [1, 1, 4, 1, 0], [-I, -I, 0, 0.1, -I], [I, I, 10, 5, I], [1.5, 0.5, 5, 0.8, 0.2], { tol: 0 }),
    problem('zero', (x, t)=> x[0]*Gs(t, x[1], x[2]) + x[3], [1, 4, 1, 0, 3], [-I, 0, 0.1, -I, -I], [I, 10, 5, I, I], [2, 5, 0.8, 0.2, 0], { tol: 0 }),
    problem('near', (x, t)=> x[0]*Gs(t, x[2], x[4]) + x[1]*Gs(t, x[3], x[4]) + x[5], [1, 1, 4.9, 5.1, 1, 0], [-I, -I, 0, 0, 0.1, -I], [I, I, 10, 10, 5, I], [1, 1, 5, 5.002, 0.8, 0.2]),
    problem('bound', (x, t)=> x[0]*Math.exp(-x[1]*t) + x[2], [1, 0.5, 0], [-I, 0, -I], [I, 5, I], [1, -0.05, 0], { tol: 2e-5 }),
    problem('nan', (x, t)=> x[0]*Gs(t, x[1], x[2]) + x[3], [1, 2, 1, 0], [-I, 0, 0.1, -I], [I, 10, 5, I], [2, 5, 0.8, 0.2], { nanIf: x => x[1] > 4.5 && x[2] > 1.2 }),
    problem('nanJ', (x, t)=> x[0]*Gs(t, x[1], x[2]) + x[3], [1, 2, 1, 0], [-I, 0, 0.1, -I], [I, 10, 5, I], [2, 5, 0.8, 0.2], { nanJ: x => x[1] > 4 }),
    problem('scale', (x, t)=> 1e6*x[0]*Gs(t, x[1], x[2]) + 1e-6*x[3], [1e-6, 4, 1, 1e6], [-I, 0, 0.1, -I], [I, 10, 5, I], [2e-6, 5, 0.8, 2e5]),
    problem('soft', (x, t)=> x[0]*Gs(t, x[1], x[2]) + x[3], [1, 4, 1, 0], [-I, 0, 0.1, -I], [I, 10, 5, I], [2, 5, 0.8, 0.2], { glitch: true, loss: 'soft_l1' }),
  ];
  for (const p of P){
    const run = condMax => G.leastSquaresTrf(p.fun, p.jac, p.x0, p.lo, p.hi, { loss: p.loss, fScale: 3, maxNfev: 2000, condMax });
    const a = run(1e12), b = run(0);
    assert.ok(Array.from(a.x).every(Number.isFinite) && Number.isFinite(a.cost), `${p.name}: finite`);
    if (p.tol === 0){ same(a.x, b.x, `${p.name}: x`); assert.equal(a.cost, b.cost, `${p.name}: its cost`); }
    else assert.ok(Math.abs(a.cost - b.cost) <= p.tol*b.cost, `${p.name}: cost ${a.cost} against the SVD's ${b.cost}`);
  }
});

/* The normal equations' parts against dense products: each column's range of rows its first and
   last nonzero (a dense scan), Jᵀf the dense product's doubles (the zeros left out are exact), G =
   D JᵀJ D + diag(diagH) within 1e−14 of the dense product's; the sd's diagonal of pinv(JᵀJ) by an
   equilibrated Cholesky within 1e−10 of numpy's pinv (pinvDiagSym's), its own way where it is
   ill-conditioned (pinvDiagSym's to the bit). */
test('v627: the columns\' ranges, Jᵀf and G against dense products; the sd by Cholesky against numpy\'s pinv', ()=>{
  const z = normal(1217), P = G.solverParts;
  for (let k = 0; k < 20; k++){
    const m = 60 + 7*k, n = 5 + k % 9, J = new Float64Array(m*n), f = Float64Array.from({ length: m }, z), d = Float64Array.from({ length: n }, ()=> Math.exp(z())), diagH = Float64Array.from({ length: n }, (_, j)=> j % 3 ? 0 : Math.abs(z()));
    const lo = [], hi = [];
    for (let j = 0; j < n; j++){
      const a = Math.floor(m*Math.abs(z())/4) % m, b = Math.min(m - 1, a + 3 + Math.floor(m*Math.abs(z())/2));
      for (let i = a; i <= b; i++) J[i*n + j] = i === a + 1 ? 0 : z();
      lo.push(a); hi.push(b);
    }
    const ws = {};
    P.colsOf(J, m, n, ws);
    assert.deepEqual([Array.from(ws.lo), Array.from(ws.hi)], [lo, hi], 'the ranges, a dense scan\'s');
    const g = P.gradCols(ws, f, m, n), Gm = P.gramCols(ws, m, n, d, diagH);
    for (let j = 0; j < n; j++){
      let s = 0; for (let i = 0; i < m; i++) s += J[i*n + j]*f[i];
      assert.ok(Object.is(g[j], s), `Jᵀf[${j}]: ${g[j]} vs ${s}`);
      for (let c = 0; c < n; c++){
        let q = 0; for (let i = 0; i < m; i++) q += J[i*n + j]*J[i*n + c];
        const want = q*d[j]*d[c] + (j === c ? diagH[j] : 0);
        assert.ok(Math.abs(Gm[j*n + c] - want) <= 1e-14*Math.abs(want) + 1e-300, `G[${j}, ${c}]: ${Gm[j*n + c]} vs ${want}`);
      }
    }
    const pinv = P.pinvDiagSym(Gm, n), inv = P.invDiag(Gm, n);
    for (let j = 0; j < n; j++) assert.ok(Math.abs(inv[j] - pinv[j]) <= 1e-10*Math.abs(pinv[j]), `the sd's diagonal [${j}]: ${inv[j]} vs ${pinv[j]}`);
  }
  // rank-deficient (two equal columns): numpy's pinv, as it is
  const A = Float64Array.from([4, 2, 2, 2, 1, 1, 2, 1, 1]);
  same(P.invDiag(A, 3), P.pinvDiagSym(A, 3), 'singular: pinvDiagSym\'s');
});

/* noLastJ (FINAL.md §7): a robust pass that ends after a step takes no Jacobian at its last point
   (none is read), a least-squares pass does (fitOnce's sd reads it): the toy exponential with
   outliers, each Jacobian's point recorded. */
test('v627: no Jacobian at a robust pass\'s last point, one at a least-squares pass\'s', ()=>{
  const t = Array.from({ length: 15 }, (_, i)=> i*10/14), y = t.map((ti, i)=> 0.5 + 2*Math.exp(-ti) + (i % 4 === 3 ? 3 : 0));
  const g = x=> Float64Array.from(t, (ti, i)=> x[0] + x[1]*Math.exp(x[2]*ti) - y[i]);
  for (const loss of ['soft_l1', 'linear']){
    const at = [], gj = x=>{ at.push(Float64Array.from(x)); const J = new Float64Array(45); t.forEach((ti, i)=>{ const e = Math.exp(x[2]*ti); J[3*i] = 1; J[3*i + 1] = e; J[3*i + 2] = x[1]*ti*e; }); return J; };
    const r = G.leastSquaresTrf(g, gj, [1, 1, 0], [0, 0, -5], [5, 5, 0], { loss, fScale: 0.1 });
    const last = at[at.length - 1];
    assert.ok(r.success && r.njev === at.length, `${loss}: converged, its Jacobians counted`);
    assert.equal(last.every((v, i)=> Object.is(v, r.x[i])), loss === 'linear', `${loss}: ${loss === 'linear' ? 'a' : 'no'} Jacobian at its last point`);
  }
});

/* v626: a window's whole Jacobian (windowProblem's, as the solver takes it: the peaks' analytic
   columns, the step's, the baseline's, the priors' and τ1's prior's) against central differences
   of its residuals, Richardson-extrapolated (h = 1e-3 of each parameter's scale), at the start
   vector and at the solution, within 1e-7 of each column's scale; the same doubles whether the
   residuals were last worked out at its point or elsewhere (the peaks' terms worked out again). */
test('v626: a window\'s whole Jacobian against Richardson central differences of its residuals, at its start and at its solution', ()=>{
  const { t, y } = synth(), fit = { ...G.DEFAULT_METHOD.fit, loopTime: G.loopTime(G.DEFAULT_METHOD.injection) };
  const P = G.windowProblem(t, y, G.DEFAULT_METHOD.windows[0], fit), { nPar, m } = P;
  assert.deepEqual([P.npk, P.ng, P.nb, nPar, m], [3, 1, 2, 32, P.tw.length + 3*7 + 3 + 2], 'the points, 7 shape priors a peak, the step\'s 3, τ1\'s 2');
  const sol = G.leastSquaresTrf(P.residuals, P.jacobian, P.x0, P.lo, P.hi, { xScale: P.sc });
  assert.ok(sol.success, 'the fit converges');
  for (const [where, x] of [['the start', Float64Array.from(P.x0)], ['the solution', Float64Array.from(sol.x)]]){
    P.residuals(x);
    const J = Float64Array.from(P.jacobian(x));
    for (let j = 0; j < nPar; j++){
      const central = h =>{ const a = Float64Array.from(x), b = Float64Array.from(x); a[j] += h; b[j] -= h; const ra = P.residuals(a), rb = P.residuals(b); return ra.map((v, i)=> (v - rb[i])/(2*h)); };
      const h = 1e-3*P.sc[j], d1 = central(h), d2 = central(h/2), R = d2.map((v, i)=> (4*v - d1[i])/3), scale = Math.max(...R.map(Math.abs));
      for (let i = 0; i < m; i++) assert.ok(Math.abs(J[i*nPar + j] - R[i]) <= 1e-7*scale, `${where}: column ${j}, row ${i}: ${J[i*nPar + j]} vs ${R[i]} (scale ${scale})`);
    }
    const away = Float64Array.from(x); away[1] += 0.1; away[2] += 0.01; away[19] -= 0.1;
    P.residuals(away);
    same(P.jacobian(x), J, `${where}: the terms left elsewhere`);
  }
});

test('the solver: scipy least_squares(trf) answers on toy problems, with bounds, x_scale and soft_l1, its steps from the normal equations or all the SVD\'s', ()=>{
  for (const condMax of [1e12, 0]){
    // Rosenbrock with a lower bound on x2 (scipy's documentation example), analytic Jacobian.
    const f = x=> Float64Array.from([10*(x[1] - x[0]**2), 1 - x[0]]);
    const j = x=> Float64Array.from([-20*x[0], 10, -1, 0]);
    const r = G.leastSquaresTrf(f, j, [2, 2], [-Infinity, 1.5], [Infinity, Infinity], { condMax });
    near(r.x[0], 1.2243707490009201, 1e-9, 'x1'); near(r.x[1], 1.5, 1e-9, 'x2');
    rel(r.cost, 0.025213093946805685, 1e-9, 'cost');
    assert.equal(r.nfev, 9); assert.equal(r.status, 2); assert.ok(r.success);
    // An exponential with outliers, bounds and x_scale, ordinary and soft_l1 (f_scale 0.1).
    const t = Array.from({ length: 15 }, (_, i)=> i*10/14);
    const y = [2.5, 1.4790833191139061, 0.9793020728835515, 3.7346383321885015, 0.6148652385352347, 0.556231319497944, 0.5275275734661008,
      0.513475893998171, -1.4934029884881217, 0.5032295119636412, 0.5015809806462399, 0.5007739558892877, 4.500378883650466, 0.500185479331028, 0.500090799859525];
    const g = x=> Float64Array.from(t, (ti, i)=> x[0] + x[1]*Math.exp(x[2]*ti) - y[i]);
    const gj = x=>{ const J = new Float64Array(45); t.forEach((ti, i)=>{ const e = Math.exp(x[2]*ti); J[3*i] = 1; J[3*i + 1] = e; J[3*i + 2] = x[1]*ti*e; }); return J; };
    const opts = { xScale: [1, 2, 0.5], fScale: 0.1, condMax };
    const lin = G.leastSquaresTrf(g, gj, [1, 1, 0], [0, 0, -5], [5, 5, 0], { ...opts, loss: 'linear' });
    [0.7678624507900623, 1.6965399655513116, -0.5937051257536733].forEach((v, i)=> near(lin.x[i], v, 1e-7, 'linear x' + i));
    rel(lin.cost, 13.455108895416467, 1e-9, 'linear cost');
    assert.deepEqual([lin.nfev, lin.status], [26, 2], 'scipy: nfev 26, status 2');
    const rob = G.leastSquaresTrf(g, gj, [1, 1, 0], [0, 0, -5], [5, 5, 0], { ...opts, loss: 'soft_l1' });
    [0.502239448859636, 1.987780629511948, -0.9558431385557129].forEach((v, i)=> near(rob.x[i], v, 1e-7, 'soft_l1 x' + i));
    rel(rob.cost, 0.869453393478017, 1e-8, 'soft_l1 cost');
    assert.deepEqual([rob.nfev, rob.status], [11, 2], 'scipy: nfev 11, status 2');
    assert.throws(()=> G.leastSquaresTrf(f, j, [2, 1], [-Infinity, 1.5], [Infinity, Infinity]), /outside of provided bounds/);
  }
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
  // the apex: the argmax of the fitted unit pulse on a 0.02 s grid, against the true pulse's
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

/* ---- v627: the start (research/gc-starts) ---- */
/* The relations (gc-tcd.js startClass: lr1, ln(W50/σ), the apex's offset (ta − μ)/σ and ln(H·σ/A)
   as polynomials of degree 4 in the asymmetry a = ln(R10/L10)) regenerated from the pulse itself
   as research/gc-starts' family.mjs made them (--check): its unit shape (σ 1, W/σ 3, u 0.5, q0 0.5,
   the second tail at its prior's mean) over τ1/σ from 0.35 to 3 (81 nodes) on a fine grid,
   described as the start describes a peak (csDescribe), each relation fitted by least squares
   (the normal equations, its coefficients to 8 significant digits): the class's to the digit. */
test('v627: the start\'s relations regenerated from the pulse itself, to the digit', ()=>{
  const CS = G.startClass(), fine = Float64Array.from({ length: 7201 }, (_, i)=> -12 + 0.005*i), N = fine.length, round = v => Number(v.toPrecision(8));
  const polyfit = (x, y)=>{
    const k = 5, A = Array.from({ length: k }, ()=> new Float64Array(k + 1));
    x.forEach((v, i)=>{ const pw = Array.from({ length: k }, (_, j)=> v**j); for (let u = 0; u < k; u++){ A[u][k] += pw[u]*y[i]; for (let w = 0; w < k; w++) A[u][w] += pw[u]*pw[w]; } });
    for (let c = 0; c < k; c++) for (let r = c + 1; r < k; r++){ const m = A[r][c]/A[c][c]; for (let w = c; w <= k; w++) A[r][w] -= m*A[c][w]; }
    const out = new Array(k);
    for (let c = k - 1; c >= 0; c--){ let q = A[c][k]; for (let w = c + 1; w < k; w++) q -= A[c][w]*out[w]; out[c] = q/A[c][c]; }
    return out.map(round);
  };
  const rows = Array.from({ length: 81 }, (_, i)=>{
    const lr1 = L(0.35) + (L(3) - L(0.35))*i/80, F = G.pulseShape(new Float64Array(N), null, fine, N, [1, 0, 0, L(3), 0.5, lr1, L(4), 0.07, 0.5], 0);
    let ia = 0;
    for (let j = 1; j < N; j++) if (F[j] > F[ia]) ia = j;
    const d = G.csDescribe(fine, F, ia);
    return { a: Math.log(d.R10/d.L10), lr1, s: Math.log(d.L50 + d.R50), o: d.ta, h: Math.log(d.H) };
  });
  assert.ok(rows.every((r, i)=> !i || r.a > rows[i - 1].a), 'the asymmetry monotone in τ1');
  const a = rows.map(r=> r.a), fit = key => polyfit(a, rows.map(r=> r[key]));
  assert.deepEqual({ ...CS }, { s3: round(L(3)), s4: 0.5, lr2: round(L(4)), w2: 0.07, lo: round(a[0]), hi: round(a[80]), lr1: fit('lr1'), s: fit('s'), o: fit('o'), h: fit('h') });
});

/* A window's start (windowProblem's x0, no start given): the peaks at least 20 × the noise high
   from their raw shape (H₂, O₂, S310 of a clean synthetic chromatogram: each area within 5 %, σ
   within 10 %), the step at its prior; the absent gas (no H₂: noise only, below the gate) the
   generic start (twice its height over the window's first points, μ 0.3 s before its highest
   point, START's shape), and the baseline the generic start's (the median of the first 10
   points, flat): the estimator's guard (gc-starts §3). */
test('v627: the analytic start: a peak within 5 % in area and 10 % in σ, the step at its prior; the absent gas and the baseline generic', ()=>{
  const win = G.DEFAULT_METHOD.windows[0], fit = { ...G.DEFAULT_METHOD.fit }, z = normal(41);
  // (the start's class: W/σ 3, u 0.5, q0 0.5, the second tail at its prior's mean; τ1/σ 0.6–2.5)
  for (const [sigma, k1] of [[0.3, 0.6], [0.4, 1.25], [0.5, 2.5]]){
    const t = Array.from({ length: 451 }, (_, i)=> 250 + i/5), cls = (A, mu)=> G.peakShape(t, { A, mu, sigma, W: 3*sigma, u: 0.5, q0: 0.5, tau1: k1*sigma, tau2: (k1 + 4)*sigma, w2: 0.07 });
    const P0 = [cls(2000, 287), cls(800, 302), cls(300, 310.1)], y = t.map((ti, i)=> -5000 + 0.8*(ti - 297) + G.step(ti, -12, 305.6, 0.8) + P0[0][i] + P0[1][i] + P0[2][i] + 0.5*z());
    const P = G.windowProblem(t, y, win, fit);
    [[2000, 0], [800, 1], [300, 2]].forEach(([A, k])=>{ rel(P.x0[9*k], A, 0.05, `σ ${sigma}, τ1/σ ${k1}, peak ${k}: its area`); rel(Math.exp(P.x0[9*k + 2]), sigma, 0.1, `σ ${sigma}, τ1/σ ${k1}, peak ${k}: σ`); });
  }
  const { t, y } = synth({ spikeAt: null, noise: 0.5 }), P = G.windowProblem(t, y, win, fit);
  assert.deepEqual(Array.from(P.x0.slice(27, 30)), [-13, 305.6, Math.log(0.8)], 'the step at its prior');
  const none = synth({ h2: 0, spikeAt: null, noise: 0.5, seed: 9 }), Q = G.windowProblem(none.t, none.y, win, fit), yw = Q.yw;
  const base0 = (a =>{ const s = Float64Array.from(a).sort(); return (s[4] + s[5])/2; })(yw.subarray(0, 10));
  let ia = -1;
  for (let i = 0; i < Q.tw.length; i++) if (Math.abs(Q.tw[i] - 287.3) < 1.5 && (ia < 0 || yw[i] > yw[ia])) ia = i;
  const h = yw[ia] - base0;
  assert.deepEqual(Array.from(Q.x0.slice(0, 9)), [Math.max(h, Q.noise)*2, (h > 5*Q.noise ? Q.tw[ia] : 287.3) - 0.3, L(0.4), L(3), 0.5, L(0.8), L(1.5), 0.15, 0.5], 'the absent H₂: the generic start');
  assert.deepEqual(Array.from(Q.x0.slice(30)), [base0, 0], 'the baseline: the generic start\'s');
  assert.notEqual(Q.x0[11], L(0.4), 'O₂ from its raw shape');
});

/* The fit from a start nudged by 1e−9 of every value (gc-fragile's twin): the same minimum, every
   area within 1e−6 of its value, on synthetic windows with and without τ1's prior. */
test('v627: a start nudged by 1e−9 leaves the fit where it was', ()=>{
  for (const [seed, inj] of [[3, null], [5, G.DEFAULT_METHOD.injection], [8, null]]){
    const { t, y } = synth({ seed, h2: 300*seed, spikeAt: null }), fit = { ...G.DEFAULT_METHOD.fit, loopTime: G.loopTime(inj) }, P = G.windowProblem(t, y, G.DEFAULT_METHOD.windows[0], fit);
    const solve = x0 => G.leastSquaresTrf(P.residuals, P.jacobian, x0, P.lo, P.hi, { xScale: P.sc, ftol: 1e-6 });
    const a = solve(P.x0), b = solve(P.x0.map(v=> v*(1 + 1e-9)));
    [0, 9, 18].forEach(i=> rel(b.x[i], a.x[i], 1e-6, `seed ${seed}: area ${i/9}`));
  }
});

/* ---- v627: τ1's prior from the GC method (research/gc-final §3, gc-pulse-physics §8.4) ---- */
test('v627: τ1\'s prior: V/F from the method (v628: the user\'s standard one by default); a weak gas\'s τ1 drawn to it; none without the loop, the column or the split', ()=>{
  assert.equal(G.loopTime({ loop: 0.25, column: 14, split: 1, purge: 0 }), 15/28, 'B: 0.25 mL at 28 mL/min');
  assert.equal(G.loopTime({ loop: 0.25, column: 14, split: 2, purge: 0 }), 15/42, 'A: at 42 mL/min');
  assert.equal(G.loopTime({ loop: 0.25, column: 14, split: 1, purge: 2 }), 0.5, 'a purge of 2 mL/min');
  assert.equal(G.loopTime({ loop: 0.25, column: 14, split: 0, purge: null }), 15/14, 'splitless, no purge');
  for (const inj of [null, {}, { loop: 0.25, column: 14, split: null, purge: 0 }, { loop: null, column: 14, split: 1, purge: 0 }, { loop: 0.25, column: 0, split: 1, purge: 0 }])
    assert.equal(G.loopTime(inj), null, JSON.stringify(inj));
  assert.deepEqual([G.DEFAULT_METHOD.injection, G.loopTime(G.DEFAULT_METHOD.injection)], [{ loop: 0.25, column: 14, split: 1, purge: 0 }, 15/28], 'v628: by default the user\'s standard method (TCD Solo NoMet split)');
  // a weak H₂ whose τ1 (0.25 s) the data hardly hold: drawn to V/F (0.536 s) with the prior, its own without it
  const mk = seed =>{ const { t, y } = synth({ h2: 0, seed, spikeAt: null }), H = G.peakShape(t, { ...shape(40, 287), tau1: 0.25 }); return { t, y: y.map((v, i)=> v + H[i]) }; };
  let drawn = 0;
  for (const seed of [21, 22, 23, 24, 25]){
    const { t, y } = mk(seed), free = G.integrateChromatogram(t, y, withInjection(NO_INJECTION)), tied = G.integrateChromatogram(t, y);
    const tf = free.windows[0].peaks[0].params.tau1, tp = tied.windows[0].peaks[0].params.tau1;
    if (Math.abs(L(tp/(15/28))) < Math.abs(L(tf/(15/28)))) drawn++;
    assert.ok(Math.abs(L(tp/(15/28))) < 0.3, `seed ${seed}: τ1 ${tp} with the prior, ${tf} without`);
    // the inputs incomplete: no prior, the same results to the bit
    assert.deepEqual(G.integrateChromatogram(t, y, withInjection({ loop: 0.25, column: 14, split: null, purge: 0 })), free, 'no split: no prior');
  }
  assert.equal(drawn, 5, 'every weak τ1 drawn to V/F');
  // a strong one keeps its own (the data win over the prior's sd of 0.1 in the log)
  const { t, y } = synth({ spikeAt: null }), strong = G.integrateChromatogram(t, y);
  near(L(strong.windows[0].peaks[0].params.tau1/0.5), 0, 0.15, 'the strong H₂\'s τ1 its own (0.5 s)');
});

/* ---- v627: S310's rebound and the refits' start (research/gc-fast RB, W_held) ---- */
/* S310 at −30 and −45 (synthetic): its free fit negative (the same window with S310 given a gas,
   which takes no rebound), the rebound's ≥ 0; its restart (from the start, S310 ≥ 0) on χ²ᵣ > 4
   (a wiggle of the baseline the model has no part for) and on the step at −30 (its prior −13 ± 3:
   more than 3 sd away), not on a clean window. */
test('v627: a negative S310 refitted ≥ 0, its restart on χ²ᵣ > 4 and on a step beyond its prior, and not otherwise', ()=>{
  const gas = structuredClone(G.DEFAULT_METHOD);
  gas.windows[0].peaks[2].gas = 's310';
  const cases = [['clean', { s310: -30, seed: 33 }, false], ['χ²ᵣ over 4', { s310: -45, seed: 31, wiggle: 1.5 }, true], ['the step at −30 (−13 ± 3)', { s310: -30, seed: 33, stepH: -30 }, true]];
  for (const [what, o, restarted] of cases){
    const { t, y } = synth({ spikeAt: null, ...o }), w = G.integrateChromatogram(t, y).windows[0];
    assert.ok(G.integrateChromatogram(t, y, gas).windows[0].peaks[2].area < 0, `${what}: the free fit's S310 negative`);
    assert.ok(w.peaks[2].area >= 0, `${what}: S310 ${w.peaks[2].area} ≥ 0`);
    assert.equal(w.restarted, restarted, `${what}: χ²ᵣ ${w.chi2r}, the step ${w.steps[0].h}: restarted`);
  }
});
test('v627: a refit\'s start: the free fit less the held peaks, τ1 kept, over the analytic start', ()=>{
  const { t, y } = synth({ spikeAt: null }), m = G.DEFAULT_METHOD, win = m.windows[0], free = G.integrateChromatogram(t, y, m).windows[0];
  const p = free.p, over = [...p.slice(9, 27).map((v, i)=> [i, v]), ...p.slice(27).map((v, i)=> [18 + i, v])];
  const fit = { ...m.fit, loopTime: G.loopTime(m.injection) }, Q = G.windowProblem(t, y, { ...win, peaks: win.peaks.slice(1) }, fit, [], { over });
  same(Q.x0, Float64Array.from(over, ([i, v])=> Math.min(Math.max(v, Q.lo[i] + 1e-9), Q.hi[i] - 1e-9)), 'O₂, S310, the step and the baseline the free fit\'s');
  const cold = G.windowProblem(t, y, { ...win, peaks: win.peaks.slice(1) }, fit);
  assert.equal(cold.x0[5], L(15/28) - cold.x0[2], 'a cold start: O₂\'s τ1 at V/F');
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

/* ---- v627: the noise fits' tolerance (research/gc-fast N) ---- */
/* The noise fits' robust pass stopped at ftol 1e−4 (fit.noiseFit) against scipy's 1e−8 (the free
   fit's): the free fit and the refits the same doubles (it reaches the noise fits only); on a
   synthetic series of 4, its noise areas paired: T and U within 5 %, the Harrell–Davis 95th
   percentile within 5 %, the top tenth's moves not all one way (gc-fast's (dS) in small). */
test('v627: the noise fits\' tolerance: the free fit and refits the same doubles; T, U and the upper tail within a few %, no one-sided shift', ()=>{
  const cols = [1, 2, 3, 4].map(seed=> whole({ h2: [0, 30, 0, 600][seed - 1], seed })), plan = G.noisePlan(TW, cols);
  const tight = structuredClone(G.DEFAULT_METHOD); tight.fit.noiseFit = { robustFtol: 1e-8 };
  const a = cols.map((y, c)=> G.integrateChromatogram(TW, y, G.DEFAULT_METHOD, plan[c])), b = cols.map((y, c)=> G.integrateChromatogram(TW, y, tight, plan[c]));
  a.forEach((r, c)=> assert.deepEqual([r.windows, r.held], [b[c].windows, b[c].held], `chromatogram ${c}: the free fit and refits`));
  const hd = (x, p)=>{ const s = x.slice().sort((u, v)=> u - v), n = s.length, A = p*(n + 1), B = (1 - p)*(n + 1); let q = 0;
    const lbeta = (u, v)=> lgamma(u) + lgamma(v) - lgamma(u + v), I = z => betaInc(z, A, B, lbeta(A, B));
    for (let i = 0; i < n; i++) q += (I((i + 1)/n) - I(i/n))*s[i];
    return q; };
  let moved = 0;
  for (const g of ['h2', 'o2']){
    const na = a.flatMap(r=> r.gases[g].noise), nb = b.flatMap(r=> r.gases[g].noise), ta = G.decideSeries(a)[0].gases[g], tb = G.decideSeries(b)[0].gases[g];
    assert.equal(na.length, 79);
    const U = x => ta.T + 1.645*Math.sqrt(x.reduce((q, v)=> q + v*v, 0)/x.length);
    rel(ta.T, tb.T, 0.05, `${g}: T`); rel(U(na), U(nb), 0.05, `${g}: U`); rel(hd(na, 0.95), hd(nb, 0.95), 0.05, `${g}: the 95th percentile`);
    const top = nb.map((v, i)=> [v, na[i] - v]).sort((u, v)=> v[0] - u[0]).slice(0, 8).filter(([, d])=> d !== 0);
    moved += top.length;
    if (top.length >= 4) assert.ok(top.some(([, d])=> d > 0) && top.some(([, d])=> d < 0), `${g}: the top tenth's moves ${top.map(([, d])=> d.toPrecision(2))}`);
  }
  assert.ok(moved > 0, 'the tolerance moves some noise areas');
});
// (the Harrell–Davis weights: the regularized incomplete beta function, Lentz's continued fraction)
function lgamma(x){
  const c = [76.18009172947146, -86.50532032941678, 24.01409824083091, -1.231739572450155, 0.001208650973866179, -0.000005395239384953];
  let y = x, tmp = x + 5.5, ser = 1.000000000190015;
  tmp -= (x + 0.5)*Math.log(tmp);
  for (const v of c) ser += v/++y;
  return -tmp + Math.log(2.5066282746310007*ser/x);
}
function betaInc(x, a, b, lbeta){
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  if (x > (a + 1)/(a + b + 2)) return 1 - betaInc(1 - x, b, a, lbeta);
  const front = Math.exp(Math.log(x)*a + Math.log(1 - x)*b - lbeta)/a;
  let f = 1, c = 1, d = 0;
  for (let i = 0; i <= 300; i++){
    const m = i >> 1, num = i === 0 ? 1 : i % 2 === 0 ? (m*(b - m)*x)/((a + 2*m - 1)*(a + 2*m)) : -((a + m)*(a + b + m)*x)/((a + 2*m)*(a + 2*m + 1));
    d = 1 + num*d; if (Math.abs(d) < 1e-30) d = 1e-30; d = 1/d;
    c = 1 + num/c; if (Math.abs(c) < 1e-30) c = 1e-30;
    const cd = c*d; f *= cd;
    if (Math.abs(1 - cd) < 1e-12) break;
  }
  return front*(f - 1);
}

