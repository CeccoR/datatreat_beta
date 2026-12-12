/* The peak model's cost, on synthetic peaks only (the tests' shape, σ 0.5 s, τ 0.7 and 4 s, at
   H₂'s, O₂'s and S310's times, on the window's grid, 268–326 s at 0.2 s): ns a term (one EMG of
   one point), how many calls of Math.exp a term makes and on which branch, and ns a Math.exp.
   Then the variant erf's ERFCX (x ≥ 0) and ERFC (x < 0) against calerf, bit for bit, on 2 million
   points (about ±5000, dense near 0) and Cody's branch limits.
     node model.mjs OUT */
import fs from 'node:fs';
import path from 'node:path';
import { loadEngine, now, fmt } from './lib.mjs';
import { pick } from './variants.mjs';

const [OUT] = process.argv.slice(2);
if (!OUT){ console.error('node model.mjs OUT'); process.exit(1); }
// Counters around Math.exp and the branches of emg1 and calerf (counting only: the same values).
const COUNT = { name: 'count', edits: [
  ['const SQ2 = Math.SQRT2;                 // np.sqrt(2.0)\n', `const SQ2 = Math.SQRT2;                 // np.sqrt(2.0)
const C = globalThis.__C = {};
const tick = k =>{ C[k] = (C[k] || 0) + 1; };
const EXP = Math.exp, M = { exp: x =>{ tick('exp'); return EXP(x); } };
`],
  ['  if (z >= 0) return 0.5/tau*Math.exp(-0.5*x*x)*erfcx(z);', '  if (z >= 0){ tick(-0.5*x*x < -746 ? \'z≥0, exp(−x²/2) underflows\' : \'z≥0\'); return 0.5/tau*M.exp(-0.5*x*x)*erfcx(z); }'],
  ['  if (z < 0){ const r = s/tau; return 0.5/tau*Math.exp(0.5*(r*r) - x*s/tau)*erfc(z); }', '  if (z < 0){ tick(z < -26.543 ? \'z<0, erfc = 2\' : \'z<0\'); const r = s/tau; return 0.5/tau*M.exp(0.5*(r*r) - x*s/tau)*erfc(z); }'],
  ['    if (jint === 2) result = Math.exp(ysq)*result;', '    if (jint === 2) result = M.exp(ysq)*result;'],
  ['    if (jint !== 2){ ysq = Math.trunc(y*16)/16; del = (y - ysq)*(y + ysq); result = Math.exp(-ysq*ysq)*Math.exp(-del)*result; }\n  } else {', '    if (jint !== 2){ ysq = Math.trunc(y*16)/16; del = (y - ysq)*(y + ysq); result = M.exp(-ysq*ysq)*M.exp(-del)*result; }\n  } else {'],
  ['      if (jint !== 2){ ysq = Math.trunc(y*16)/16; del = (y - ysq)*(y + ysq); result = Math.exp(-ysq*ysq)*Math.exp(-del)*result; }\n    }\n  }', '      if (jint !== 2){ ysq = Math.trunc(y*16)/16; del = (y - ysq)*(y + ysq); result = M.exp(-ysq*ysq)*M.exp(-del)*result; }\n    }\n  }'],
] };
const plain = (await loadEngine([], path.join(OUT, 'engines'))).E, counted = (await loadEngine([COUNT], path.join(OUT, 'engines'))).E;
const t = Float64Array.from({ length: 291 }, (_, i)=> 268 + i/5);
const peaks = [287.0, 302.0, 310.1].map(mu=> ({ A: 1, mu, sigma: 0.5, dmu: 0.35, fc: 0.25, tau1: 0.7, tau2: 4.0, w2: 0.06 }));
// the terms: each peak's four EMGs on every point
const terms = peaks.flatMap(p=> [[p.mu, p.tau1], [p.mu, p.tau2], [p.mu + p.dmu, p.tau1], [p.mu + p.dmu, p.tau2]].map(([mu, tau])=> [mu, p.sigma, tau]));
const nTerms = terms.length*t.length;
terms.forEach(([mu, s, tau])=> counted.emg(t, mu, s, tau));
const C = globalThis.__C;
console.log(`${nTerms} terms (3 peaks × 4 EMGs × 291 points):`);
for (const k of Object.keys(C).filter(k=> k !== 'exp')) console.log(`  ${k.padEnd(32)} ${fmt(100*C[k]/nTerms).padStart(5)} %`);
console.log(`  Math.exp calls a term: ${fmt(C.exp/nTerms, 2)}`);
const reps = 400;
let sink = 0, t0 = now();
for (let r = 0; r < reps; r++) for (const [mu, s, tau] of terms) sink += plain.emg(t, mu, s, tau)[100];
const perTerm = (now() - t0)*1e6/(reps*nTerms);
const xs = Float64Array.from({ length: 4096 }, (_, i)=> -30 + 30*i/4096);
t0 = now();
for (let r = 0; r < 4000; r++) for (let i = 0; i < xs.length; i++) sink += Math.exp(xs[i]);
const perExp = (now() - t0)*1e6/(4000*xs.length);
globalThis.__sink = sink;   // (kept, so that the timed loops are not optimised away)
console.log(`a term: ${fmt(perTerm)} ns; a Math.exp: ${fmt(perExp)} ns, so the exps ${fmt(100*perExp*C.exp/nTerms/perTerm)} % of a term`);

// the erf variant's functions against calerf
const { url } = await loadEngine(pick(['erf']), path.join(OUT, 'engines')), file = path.join(OUT, 'engines', 'erf-check.mjs');
fs.writeFileSync(file, fs.readFileSync(new URL(url), 'utf8') + '\nexport { ERFC, ERFCX, calerf };\n');
const X = await import(file);
let seed = 3, bad = 0;
const u = ()=>{ seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed + 0.5)/4294967296; };
const zs = Array.from({ length: 2e6 }, ()=> 10*Math.sinh(14*(u() - 0.5)));
zs.push(0, -0, 0.46875, -0.46875, 4, -4, 26.543, -26.543, 26.628, -26.628, 6.71e7, 2.53e307, 1e300, -1e-20, 1e-20, 1.11e-16, -1.11e-16);
for (const x of zs) if (!Object.is(x >= 0 ? X.ERFCX(x) : X.ERFC(x), X.calerf(x, x >= 0 ? 2 : 1))) bad++;
console.log(`erf: ERFCX and ERFC against calerf on ${zs.length} points: ${bad ? `${bad} DIFFERENT` : 'every value the same'}`);
