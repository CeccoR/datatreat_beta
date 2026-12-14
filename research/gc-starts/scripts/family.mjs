/* The analytic start's relations, calibrated on today's peak shape itself (no data):
     node family.mjs OUT [--check]          (OUT: a folder for the engine's file)
   For each start class (R: START's second Gaussian, dm 0.9, fc 0.2; R15: on the right, dm 1.5,
   fc 0.15; L: on the left, dm −1.5, fc 0.15; the shape without a second Gaussian, fc 0, for the
   front; RS, LS: R and L with START's second tail; gc-fragile's sawtooth, psaw, W/σ and ρ at
   their priors' means 3 and 0.5; its two-slope pulses, p2c (the front's and the end's heights q0, q2
   at their start 0.5) and p2d (ending at 0, q0 at 0.5), W/σ 3, the joint at 0.5; its truncated
   exponential, pte, τp/σ 1, W/σ 4), the unit shape (σ = 1,
   its second tail as its class has it) over lr1 from ln 0.35 to ln 3, finely sampled, described as
   the start describes a peak (csDescribe): the asymmetry a = ln(R10/L10), and lr1, ln(W50/σ), the
   apex's offset (ta − μ)/σ and ln(H·σ/A), each fitted by a polynomial of degree 4 in a; the front
   ln(L10/L50) of the shape without a second Gaussian, the same. Prints CS_MAPS for starts.part.js
   (--check: the part's against these), the relations' largest errors, Foley and Dorsey's EMG
   relation beside them, and the start's errors on the wider family and on synthetic peaks
   (sampled at 0.2 s, correlated noise). No user data. */
import path from 'node:path';
import { engine } from './engine.mjs';

const OUT = process.argv[2];
if (!OUT){ console.error('node family.mjs OUT [--check]'); process.exit(1); }
const { E, method } = await engine('', path.join(OUT, 'engines'));
const fit = E.fitDefaults(method.fit);
const DEG = 4, NL = 81, LO = Math.log(0.35), HI = Math.log(3);
const CLASSES = { front: ['mix', 0.9, 0], R: ['mix', 0.9, 0.2], R15: ['mix', 1.5, 0.15], L: ['mix', -1.5, 0.15],
  RS: ['mix', 0.9, 0.2, 'start'], LS: ['mix', -1.5, 0.15, 'start'], psaw: ['psaw', Math.log(3), 0.5],
  p2c: ['p2c', Math.log(3), 0.5], p2d: ['p2d', Math.log(3), 0.5], pte: ['pte', 0, Math.log(4)] };
// a class's second tail: [lr2, w2] at its kind's priors' means, or at its start (START's)
const tailsOf = (kind, which)=>{ const K = E.csKind(kind), v = which === 'start' ? K.start : K.pm; return [v[4], v[5]]; };
const fine = Float64Array.from({ length: 7201 }, (_, i)=> -12 + 0.005*i);
const f = (v, d = 3)=> Number.isFinite(v) ? v.toFixed(d) : '—';
const q = (a, p)=>{ const s = a.filter(Number.isFinite).sort((x, y)=> x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p*s.length))] : NaN; };
const argmax = F =>{ let ia = 0; for (let j = 1; j < F.length; j++) if (F[j] > F[ia]) ia = j; return ia; };
const horner = (c, a)=>{ let v = 0; for (let i = c.length - 1; i >= 0; i--) v = v*a + c[i]; return v; };
// least-squares polynomial of degree DEG (the normal equations, a in about 0–1.2: well conditioned)
function polyfit(x, y){
  const k = DEG + 1, A = Array.from({ length: k }, ()=> new Float64Array(k + 1));
  x.forEach((v, i)=>{ const pw = Array.from({ length: k }, (_, j)=> v**j); for (let u = 0; u < k; u++){ A[u][k] += pw[u]*y[i]; for (let w = 0; w < k; w++) A[u][w] += pw[u]*pw[w]; } });
  for (let c = 0; c < k; c++) for (let r = c + 1; r < k; r++){ const m = A[r][c]/A[c][c]; for (let w = c; w <= k; w++) A[r][w] -= m*A[c][w]; }
  const out = new Array(k);
  for (let c = k - 1; c >= 0; c--){ let s = A[c][k]; for (let w = c + 1; w < k; w++) s -= A[c][w]*out[w]; out[c] = s/A[c][c]; }
  return out;
}
// a unit shape's descriptors: { a, lr1, s, o, h, front }
const rowOf = (kind, s3, s4, lr1, tails)=>{
  const F = E.csUnit(fine, kind, s3, s4, lr1, ...tails), d = E.csDescribe(fine, F, argmax(F));
  return { lr1, a: Math.log(d.R10/d.L10), s: Math.log(d.L50 + d.R50), o: d.ta, h: Math.log(d.H), front: Math.log(d.L10/d.L50) };
};
const round = v => Number(v.toPrecision(8));
const maps = {}, worst = {};
for (const [c, [kind, s3, s4, which]] of Object.entries(CLASSES)){
  const tails = tailsOf(kind, which), rows = Array.from({ length: NL }, (_, i)=> rowOf(kind, s3, s4, LO + (HI - LO)*i/(NL - 1), tails));
  if (rows.some((r, i)=> i && r.a <= rows[i - 1].a)) throw new Error(`class ${c}: the asymmetry is not monotone in lr1`);
  const a = rows.map(r=> r.a), fitOf = key =>{ const cf = polyfit(a, rows.map(r=> r[key])).map(round); worst[`${c}.${key}`] = Math.max(...rows.map(r=> Math.abs(horner(cf, r.a) - r[key]))); return cf; };
  maps[c] = c === 'front' ? fitOf('front') : { s3: round(s3), s4, lr2: round(tails[0]), w2: tails[1], lo: round(a[0]), hi: round(a[a.length - 1]), lr1: fitOf('lr1'), s: fitOf('s'), o: fitOf('o'), h: fitOf('h') };
}
const CS = maps;
console.log('# The analytic start\'s relations (degree 4 in a = ln(R10/L10))\n');
console.log(`const CS_MAPS = ${JSON.stringify(CS).replace(/"(\w+)":/g, '$1: ').replace(/,(?=\w+: )/g, ', ')};\n`);
console.log('| relation | largest error on its curve |\n|---|---:|');
for (const [k, v] of Object.entries(worst)) console.log(`| ${k} | ${v.toExponential(1)} |`);
if (process.argv.includes('--check')){
  const part = E.csMaps(), diff = (x, y)=> typeof x === 'number' ? Math.abs(x - y) : Array.isArray(x) ? Math.max(...x.map((v, i)=> diff(v, y[i]))) : Math.max(...Object.keys(x).map(k=> diff(x[k], y[k])));
  const d = part ? diff(CS, part) : Infinity;
  console.log(`\n--check: the part's CS_MAPS ${d === 0 ? 'are these to the digit' : `differ by ${d}`}`);
  if (d !== 0) process.exit(1);
}

// Foley and Dorsey (1983), the EMG at 10 %: σ = W10/(3.27·B/A + 1.2), against the shape's σ = 1 (w2 = 0 and the priors' w2)
console.log('\n## Foley and Dorsey\'s σ = W10/(3.27·(B/A) + 1.2) on the shape without a second Gaussian\n');
console.log('| τ1/σ | B/A (R10/L10) | σ by Foley–Dorsey | σ by the relation R (its own class) |\n|---:|---:|---:|---:|');
for (const t1 of [0.3, 0.6, 1, 1.5, 2.2, 3]){
  const F = E.csUnit(fine, 'mix', 0.9, 0, Math.log(t1), ...tailsOf('mix')), d = E.csDescribe(fine, F, argmax(F)), ba = d.R10/d.L10;
  const G = E.csUnit(fine, 'mix', 0.9, 0.2, Math.log(t1), ...tailsOf('mix')), g = E.csDescribe(fine, G, argmax(G)), ag = Math.log(g.R10/g.L10);
  console.log(`| ${t1} | ${f(ba)} | ${f((d.L10 + d.R10)/(3.27*ba + 1.2))} | ${f((g.L50 + g.R50)*Math.exp(-horner(CS.R.s, Math.min(Math.max(ag, CS.R.lo), CS.R.hi))))} |`);
}

/* The start on synthetic single peaks: today's shape of known parameters (σ, dm, fc, τ1/σ, (τ2 − τ1)/σ, w2), area 1 a unit of
   height … over a flat baseline, sampled at 0.2 s at a random phase, with the detector's correlated noise (white noise through
   the moving average 1, 1.4, 1, 0.3, its diffNoise the window's noise) at a height of snr × that noise; started by analyticStart
   (gate 0: every peak). The errors: σ and A (ratios), μ (in σ), lr1, and the class against the truth (a second Gaussian on the
   left: fc ≥ 0.05 at dm ≤ −1). */
const lcg = seed =>{ let s = seed >>> 0 || 1; return ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; }; };
const normalOf = u => ()=> Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u());
const MA = [1, 1.4, 1, 0.3];
function synthetic(truth, snr, u){
  const dt = 0.2, ph = u()*dt, tw = Float64Array.from({ length: 291 }, (_, i)=> 268 + ph + dt*i), mu = 297;
  const P = { A: 1, mu, sigma: truth.sigma, dmu: truth.dm*truth.sigma, fc: truth.fc, tau1: truth.sigma*truth.t1, tau2: truth.sigma*(truth.t1 + truth.l2), w2: truth.w2 };
  const F = E.peakShape(tw, P), Hm = Math.max(...F), z = normalOf(u), white = Array.from({ length: tw.length + 3 }, z);
  const v = Float64Array.from(tw, (_, i)=> MA.reduce((s, b, l)=> s + b*white[i + 3 - l], 0));
  let dsd = 0;
  for (let i = 1; i < v.length; i++) dsd += (v[i] - v[i - 1])**2;
  const noise = Hm/snr, sc = noise/(Math.sqrt(dsd/(v.length - 1))/Math.SQRT2), yw = Float64Array.from(F, (y, i)=> y + (Number.isFinite(snr) ? sc*v[i] : 0));
  const p0 = [0, mu, 0, 0, 0, 0, 0, 0, 0, 0], peaks = [{ name: 'P', t: mu, gas: 'h2' }];
  const p = E.analyticStart(p0, tw, yw, 297, noise, peaks, [], 2, fit, { gate: 0 }, ['mix'], [E.csKind('mix')]);
  if (p[0] === 0) return null;
  return { sig: Math.exp(p[2])/truth.sigma, A: p[0], dmu: (p[1] - mu)/truth.sigma, dlr1: p[5] - Math.log(truth.t1), left: p[3] < 0, trueLeft: truth.fc >= 0.05 && truth.dm <= -1 };
}
if (!E.csMaps()){ console.log('\n(the part has no CS_MAPS yet: paste the ones above, then run again)'); process.exit(0); }
const u = lcg(20261213), pick = a => a[Math.floor(u()*a.length)];
const draw = ()=> ({ sigma: pick([0.3, 0.4, 0.5, 0.6]), dm: pick([-2.5, -2, -1.5, -1, 1, 1.5, 2]), fc: pick([0, 0, 0.05, 0.1, 0.2, 0.3]), t1: pick([0.4, 0.7, 1, 1.5, 2.2]), l2: pick([2.5, 3.5, 4.5, 5.5]), w2: pick([0.03, 0.07, 0.12]) });
console.log('\n## The start on synthetic peaks (400 a level: today\'s shape over its family, sampled at 0.2 s, correlated noise)\n');
console.log('| height / noise | found | σ ratio: median [5 %, 95 %] | A ratio: median [5 %, 95 %] | μ error / σ: median [5 %, 95 %] | lr1 error: median [5 %, 95 %] | left found: of the true left; of the others |');
console.log('|---:|---:|---:|---:|---:|---:|---:|');
for (const snr of [Infinity, 200, 50, 20, 10]){
  const R = [];
  for (let i = 0; i < 400; i++){ const r = synthetic(draw(), snr, u); if (r) R.push(r); }
  const tri = key =>{ const a = R.map(r=> r[key]); return `${f(q(a, 0.5))} [${f(q(a, 0.05))}, ${f(q(a, 0.95))}]`; };
  const L = R.filter(r=> r.trueLeft), O = R.filter(r=> !r.trueLeft);
  console.log(`| ${snr} | ${R.length} | ${tri('sig')} | ${tri('A')} | ${tri('dmu')} | ${tri('dlr1')} | ${L.filter(r=> r.left).length} of ${L.length}; ${O.filter(r=> r.left).length} of ${O.length} |`);
}
