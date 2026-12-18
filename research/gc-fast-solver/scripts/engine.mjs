/* The engines of this study: gc-p2d-speed's (../../gc-p2d-speed/scripts/engine.mjs: v626 with
   gc-fragile's fit-core, gc-starts' analytic start and the fast p2d's speed-ups) with solver.part.js
   spliced in before leastSquaresTrf, which hands a least-squares pass to trfX when fitOnce passes
   method.fit.x.solver. A spec is a list of names, a comma between: gc-p2d-speed's and its bases',
   and this study's:
     SOLVER  each merged into fit.x.solver (solver.part.js's options): port (trfX as it is: the
             engine's doubles), jac, warm, jtol6 … jtol12, more, chol, trX4, trN, geo, lm, broy2 …;
     PROBES  fit.x options of the passes around the solver: robF6, robF4 (the robust pass's ftol),
             rob50, rob70 (its cap of evaluations), robSkip (the least-squares pass first; the robust
             pass only where its residuals hold a glitch by the robust pass's own rule);
     capture fitPeaks's calls kept in CAPTURE.list (t, y, win, fit, start, the caller), for replay.
   R, the reference: p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1,cache,red,reuse,jacobi. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { engine as p2dSpeed } from '../../gc-p2d-speed/scripts/engine.mjs';

export const R_SPEC = 'p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1,cache,red,reuse,jacobi';
const PART = new URL('solver.part.js', import.meta.url), AT = 'export function leastSquaresTrf(';
const SOLVER = {
  port: {}, jac: { la: 'jac' }, warm: { la: 'jac', warm: true }, more: { la: 'more' }, chol: { la: 'chol' }, cholF: { la: 'cholF' }, csne: { csne: 1 }, csne2: { csne: 2 }, fb: { fb: true }, fbc: { fbc: true }, sl1: { sl1: true }, vp: { vp: true }, eq: { eq: true }, irls: { irls: true }, noLastJ: { noLastJ: true }, sdChol: { sdChol: true }, atol1: { atol: 0.1 },
  ...Object.fromEntries([6, 8, 10, 12].map(e=> [`jtol${e}`, { la: 'jac', jtol: 10**-e }])),
  trX4: { tr: 'x4' }, trN: { tr: 'nielsen' }, geo: { geo: true }, lm: { lm: true },
  ...Object.fromEntries([2, 3, 5].map(k=> [`broy${k}`, { broyden: k }])),
  robSkip: { robSkip: true },
};
const PROBES = { robF6: { tolRobust: { ftol: 1e-6 } }, robF5: { tolRobust: { ftol: 1e-5 } }, robF4: { tolRobust: { ftol: 1e-4 } }, robF3: { tolRobust: { ftol: 1e-3 } }, lsF5: { tol: { ftol: 1e-5 } }, lsX6: { tol: { ftol: 1e-6, xtol: 1e-6 } }, rob50: { robustNfev: 50 }, rob70: { robustNfev: 70 } };
const EDITS = [
  [`${AT}fun, jac, x0, lbIn, ubIn, {`, `${AT}fun, jac, x0, lbIn, ubIn, opts = {}){
  return opts.solver ? trfX(fun, jac, x0, lbIn, ubIn, opts) : trfApp(fun, jac, x0, lbIn, ubIn, opts);
}
function trfApp(fun, jac, x0, lbIn, ubIn, {`],
  ['const sol = leastSquaresTrf(R.f, R.J, R.x0, R.lo, R.hi, { xScale: R.sc,', 'const sol = leastSquaresTrf(R.f, R.J, R.x0, R.lo, R.hi, { solver: X.solver, vp: X.solver && X.solver.vp ? vpLayout(R, npk, ng, nb, N) : null, xScale: R.sc,'],
  // vp: the solver's linear columns (each peak's area, each step's height, the baseline; unbounded) and the columns proportional to them
  ['export function fitOnce(t, y, win, fitIn, {', `function vpLayout(R, npk, ng, nb, N){
  const lin = [], owner = new Int32Array(R.n).fill(-1), iG = NP*npk, iB = iG + 3*ng;
  const add = i =>{ const c = R.col[i]; if (c < 0 || R.lo[c] !== -Infinity || R.hi[c] !== Infinity) return -1; lin.push(c); return lin.length - 1; };
  const own = (q, i)=>{ const c = R.col[i]; if (q >= 0 && c >= 0) owner[c] = q; };
  for (let k = 0; k < npk; k++){ const q = add(NP*k); for (let j = 1; j < NP; j++) own(q, NP*k + j); }
  for (let g = 0; g < ng; g++){ const q = add(iG + 3*g); own(q, iG + 3*g + 1); own(q, iG + 3*g + 2); }
  for (let b = 0; b < nb; b++) add(iB + b);
  return { lin, owner, N };
}
export function fitOnce(t, y, win, fitIn, {`],
  // robSkip: the least-squares pass first, kept as the pass's result where its residuals hold no glitch
  ['  let r0 = fitOnce(t, y, win, fit, { loss: fit.robustLoss, hold: !!X.continuation, p0: start }), nfev0 = r0.nfev;',
    `  let r0 = null, nfev0 = 0;
  const lin0 = X.solver && X.solver.robSkip ? fitOnce(t, y, win, fit, { p0: start }) : null;
  if (lin0){ nfev0 = lin0.nfev; if (glitchFree(lin0, fit.glitch)) r0 = lin0; }
  if (!r0){ r0 = fitOnce(t, y, win, fit, { loss: fit.robustLoss, hold: !!X.continuation, p0: start }); nfev0 += r0.nfev; }`],
  // sdChol: the sd's diagonal of pinv(JᵀJ) by Cholesky where it is well conditioned
  ['      const dg = pinvDiagSym(G, n);', '      const dg = X.solver && X.solver.sdChol ? invDiag(G, n) : pinvDiagSym(G, n);'],
  ['  let r = fitOnce(t, y, win, fit, { excluded, p0: p1 || r0.p });', '  let r = r0 === lin0 && !excluded.length && !p1 ? lin0 : fitOnce(t, y, win, fit, { excluded, p0: p1 || r0.p });'],
  ['function fitPeaksOnce(t, y, win, fit, start = null){', `// no residual of the fit r a glitch by fitPeaksOnce's first test (> noiseTimes × the noise and > localFraction of the peaks' signal)
function glitchFree(r, G){
  for (let i = 0; i < r.t.length; i++){ const a = Math.abs(r.res[i]); if (a > G.noiseTimes*r.noise && a > G.localFraction*Math.abs(r.mod[i] - r.base[i])) return false; }
  return true;
}
function fitPeaksOnce(t, y, win, fit, start = null){`],
];
const CAPTURE = [['export function fitPeaks(t, y, win, fitIn, start = null){', `export const CAPTURE = { list: null };
export function fitPeaks(t, y, win, fitIn, start = null){
  if (CAPTURE.list) CAPTURE.list.push({ t: Float64Array.from(t), y: Float64Array.from(y), win: structuredClone(win), fit: structuredClone(fitIn), start: start && Float64Array.from(start), ctx: FIT_STATS.ctx, absent: FIT_STATS.ctx === 'noise' ? FIT_STATS.absent : null });`]];

// this study's names (gc-fast's combo.mjs: which layer a name belongs to)
export const OWN = new Set([...Object.keys(SOLVER), ...Object.keys(PROBES), 'capture']);

function replaceOnce(src, a, b){
  const at = src.indexOf(a);
  if (at < 0 || src.indexOf(a, at + 1) >= 0) throw new Error(`the text to replace is found ${at < 0 ? 'nowhere' : 'twice'}: ${a.slice(0, 60)}`);
  return src.slice(0, at) + b + src.slice(at + a.length);
}
/* spec → { spec, E: the module, url (for workers), method: the default method with fit.x, scale },
   its file written under dir. Every engine of this study holds solver.part.js (an empty solver: the
   engine's own path, the same doubles as gc-p2d-speed's). baseIn: an engine to build on in place of
   gc-p2d-speed's (gc-fast's combo.mjs; the spec then holds this study's names alone). */
export async function engine(spec, dir, baseIn = null){
  const names = spec.split(',').filter(Boolean), own = names.filter(n=> OWN.has(n));
  const base = baseIn || await p2dSpeed(names.filter(n=> !own.includes(n)).join(','), dir);
  let src = replaceOnce(fs.readFileSync(fileURLToPath(base.url), 'utf8'), AT, fs.readFileSync(PART, 'utf8') + AT);
  for (const [a, b] of EDITS) src = replaceOnce(src, a, b);
  if (own.includes('capture')) for (const [a, b] of CAPTURE) src = replaceOnce(src, a, b);
  const file = path.join(dir, `gc-tcd.${createHash('sha1').update(src).digest('hex').slice(0, 10)}.mjs`);
  fs.writeFileSync(file, src);
  const url = pathToFileURL(file).href, method = structuredClone(base.method), x = method.fit.x;
  const sv = own.filter(n=> SOLVER[n]);
  if (sv.length) x.solver = Object.assign({}, ...sv.map(n=> SOLVER[n]));
  for (const n of own.filter(n=> PROBES[n])) Object.assign(x, PROBES[n]);
  return { spec, E: await import(url), url, method, scale: base.scale };
}
