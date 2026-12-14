/* The engines of this study: gc-starts' (../../gc-starts/scripts/engine.mjs: the working tree's
   gc-tcd.js, v626, with gc-fragile's fit-core.part.js and gc-starts' starts.part.js spliced in, and
   their options) with this study's edits on top. A spec is a list of names, a comma between:
   gc-fragile's and gc-starts' options, and this study's (OPTIONS):
     prof   timers and counters (PROF, exported): each least-squares pass by its kind of fit
            (FIT_STATS.ctx: free, noise, held), its pass (robust, linear, restart; S310's rebound
            apart) and the job's group (PROF.group, set by the caller); in each, its evaluations of
            the residuals and of the Jacobian, the time of each and of the window's model inside
            them, of the peak shapes' derivatives, of the SVD and its Jacobi sweeps; each fitPeaks
            call's time. It wraps calls and counts: the doubles are the engine's.
   and the speed-ups of fast.part.js (SPEEDUPS: each a list of text edits, fast.part.js spliced in
   where any is chosen), and PROBES (options of method.fit.x that change the results, measured to be
   left out). With none of this study's names, the engine is gc-starts' own. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { engine as starts } from '../../gc-starts/scripts/engine.mjs';

const PART = new URL('fast.part.js', import.meta.url);
// fast.part.js goes after the shapes' tables (SHAPES, TERMS), whose entries it replaces
const AT = '// each peak\'s shape kind (fit.x.model)';
const PROF = [
  ['/* ---------------------------------------------------------\n   scipy.optimize.least_squares',
    `export const PROF = { group: '', pass: '', rebound: false, cur: null, by: {} };
const profRow = key => PROF.by[key] ||= { calls: 0, ms: 0, nf: 0, nj: 0, f: 0, j: 0, fm: 0, jf: 0, js: 0, svd: 0, nsvd: 0, sweeps: 0, fits: 0, fitMs: 0 };
/* ---------------------------------------------------------\n   scipy.optimize.least_squares`],
  ['function svdThin(A, M, n, b){', `function svdThin(A, M, n, b){
  const t0 = performance.now(), r = svdThinRaw(A, M, n, b);
  PROF.cur.svd += performance.now() - t0; PROF.cur.nsvd++;
  return r;
}
function svdThinRaw(A, M, n, b){`],
  ['    if (!rotated) break;\n  }\n  const sv = new Float64Array(n)', '    if (!rotated){ PROF.cur.sweeps += sweep + 1; break; }\n  }\n  const sv = new Float64Array(n)'],
  ['export function leastSquaresTrf(fun, jac, x0, lbIn, ubIn, {', `export function leastSquaresTrf(fun, jac, ...rest){
  const c = PROF.cur = profRow(\`\${PROF.group}|\${FIT_STATS.ctx}|\${PROF.rebound ? 'rebound ' : ''}\${PROF.pass}\`);
  const F = x =>{ const t0 = performance.now(), r = fun(x); c.f += performance.now() - t0; c.nf++; return r; };
  const J = x =>{ const t0 = performance.now(), r = jac(x); c.j += performance.now() - t0; c.nj++; return r; };
  const t0 = performance.now(), s = trfRaw(F, J, ...rest);
  c.ms += performance.now() - t0; c.calls++;
  return s;
}
function trfRaw(fun, jac, x0, lbIn, ubIn, {`],
  ['  const residuals = p =>{', `  const residuals = p =>{ const t0 = performance.now(), r = residualsRaw(p); PROF.cur.fm += performance.now() - t0; return r; };
  const residualsRaw = p =>{`],
  ['  const jacobian = p =>{', `  const jacobian = p =>{ const t0 = performance.now(), J = jacobianRaw(p); PROF.cur.jf += performance.now() - t0; return J; };
  const jacobianRaw = p =>{`],
  ["if (kinds[k] !== 'mix'){ SHAPES[kinds[k]](grad[0], grad, tw, N, p, NP*k, terms[k], triD);",
    "if (kinds[k] !== 'mix'){ const t0 = performance.now(); SHAPES[kinds[k]](grad[0], grad, tw, N, p, NP*k, terms[k], triD); PROF.cur.js += performance.now() - t0;"],
  ['      else peakJacobian(J, nPar, p, NP*k, noise, tw, N, terms[k], grad);',
    '      else { const t0 = performance.now(); peakJacobian(J, nPar, p, NP*k, noise, tw, N, terms[k], grad); PROF.cur.js += performance.now() - t0; }'],
  ['  let r0 = fitOnce(t, y, win, fit, { loss: fit.robustLoss,', "  PROF.pass = 'robust';\n  let r0 = fitOnce(t, y, win, fit, { loss: fit.robustLoss,"],
  ['  let r = fitOnce(t, y, win, fit, { excluded, p0: p1 || r0.p });', "  PROF.pass = 'linear';\n  let r = fitOnce(t, y, win, fit, { excluded, p0: p1 || r0.p });"],
  ['      const r2 = fitOnce(t, y, win, fit, { excluded });', "      PROF.pass = 'restart';\n      const r2 = fitOnce(t, y, win, fit, { excluded });"],
  ["    const b = fitPeaksOnce(t, y, win, { ...fit, x: { ...fit.x, s310Sign: 'bound' } }, start);",
    "    PROF.rebound = true;\n    const b = fitPeaksOnce(t, y, win, { ...fit, x: { ...fit.x, s310Sign: 'bound' } }, start);\n    PROF.rebound = false;"],
  ['export function fitPeaks(t, y, win, fitIn, start = null){', `export function fitPeaks(t, y, win, fitIn, start = null){
  const t0 = performance.now(), r = fitPeaksRaw(t, y, win, fitIn, start), c = profRow(\`\${PROF.group}|\${FIT_STATS.ctx}|fit\`);
  c.fits++; c.fitMs += performance.now() - t0;
  return r;
}
function fitPeaksRaw(t, y, win, fitIn, start = null){`],
];
// the speed-ups (fast.part.js)
const SPEEDUPS = {
  // p2d's shape as code of its own (p2dShape), its special functions kept from the residuals for the Jacobian at the same point
  cache: [['const TERMS = { tri: termsTri, plugsf: plugCache, plugr: plugCache };', 'const TERMS = { tri: termsTri, plugsf: plugCache, plugr: plugCache, p2d: p2dCache };'],
    ["pdexp: dexpShape, pte: teShape,", "pdexp: dexpShape, pte: teShape, p2d: p2dShape,"], ["'p2c', 'p2d'].map(", "'p2c'].map("]],
  /* the reduced problem (fit-core's reduction: p2d's held q2 left out) where each kept parameter is its own column (no tie, no
     softplus): the window's vector, the residuals and J copied by index lists, not by closures; J's entry 0 + v, as v·1 added to
     its 0 */
  red: [['      rows.forEach((q, rr)=>{ for (let i = 0; i < nPar; i++) if (col[i] >= 0) J[rr*n + col[i]] += Jf[q*nPar + i]*(kind[i] ? sigmoid(x[col[i]]) : 1); });\n      return J;\n    },\n',
    '      rows.forEach((q, rr)=>{ for (let i = 0; i < nPar; i++) if (col[i] >= 0) J[rr*n + col[i]] += Jf[q*nPar + i]*(kind[i] ? sigmoid(x[col[i]]) : 1); });\n      return J;\n    },\n    ...(!tie && !soft && k0 < 0 ? plainReduction(P, rows, first, n) : {}),\n']],
  /* the window's Jacobian in one array for the problem: each entry it writes is written anew each call and the others stay 0 (the
     coupling's rows add to theirs: a fresh array there) */
  reuse: [['    const J = new Float64Array(m*nPar);\n    for (let k = 0; k < npk; k++){', '    const J = pairs.length ? new Float64Array(m*nPar) : jFull ||= new Float64Array(m*nPar);\n    for (let k = 0; k < npk; k++){'],
    ['grad = Array.from({ length: NP }, ()=> new Float64Array(N));\n', 'grad = Array.from({ length: NP }, ()=> new Float64Array(N));\n  let jFull = null;\n']],
  // the Jacobi sweeps: a rotation of the columns p, q also sums the dot products of p and q + 1, the next pair's, in its pass
  jacobi: [[`        for (let i = 0; i < n; i++){
          const x = W[cp + i], y = W[cq + i]; W[cp + i] = c*x - s*y; W[cq + i] = s*x + c*y;
          const u = V[cp + i], w = V[cq + i]; V[cp + i] = c*u - s*w; V[cq + i] = s*u + c*w;
        }`, `        if (q + 1 < n){
          const cr = cq + n;
          al = 0; be = 0; ga = 0; next = true;
          for (let i = 0; i < n; i++){
            const x = W[cp + i], y = W[cq + i], xn = c*x - s*y; W[cp + i] = xn; W[cq + i] = s*x + c*y;
            const u = V[cp + i], w = V[cq + i]; V[cp + i] = c*u - s*w; V[cq + i] = s*u + c*w;
            const z = W[cr + i]; al += xn*xn; be += z*z; ga += xn*z;
          }
          continue;
        }
        for (let i = 0; i < n; i++){
          const x = W[cp + i], y = W[cq + i]; W[cp + i] = c*x - s*y; W[cq + i] = s*x + c*y;
          const u = V[cp + i], w = V[cq + i]; V[cp + i] = c*u - s*w; V[cq + i] = s*u + c*w;
        }`], [`      const cp = p*n;
      for (let q = p + 1; q < n; q++){
        const cq = q*n;
        let al = 0, be = 0, ga = 0;
        for (let i = 0; i < n; i++){ const x = W[cp + i], y = W[cq + i]; al += x*x; be += y*y; ga += x*y; }`, `      const cp = p*n;
      let al = 0, be = 0, ga = 0, next = false;
      for (let q = p + 1; q < n; q++){
        const cq = q*n;
        if (!next){ al = 0; be = 0; ga = 0; for (let i = 0; i < n; i++){ const x = W[cp + i], y = W[cq + i]; al += x*x; be += y*y; ga += x*y; } }
        next = false;`]],
};
const OPTIONS = { prof: PROF, ...SPEEDUPS };
/* the probes of what would change the results (method.fit.x, not text): robF6, the robust pass stopped at ftol 1e−6 (the
   least-squares pass's) in place of scipy's 1e−8 */
const PROBES = { robF6: x =>{ x.tolRobust = { ftol: 1e-6 }; } };

function replaceOnce(src, a, b){
  const at = src.indexOf(a);
  if (at < 0 || src.indexOf(a, at + 1) >= 0) throw new Error(`the text to replace is found ${at < 0 ? 'nowhere' : 'twice'}: ${a.slice(0, 60)}`);
  return src.slice(0, at) + b + src.slice(at + a.length);
}
/* spec → { spec, E: the module, url (for workers), method: the default method with fit.x, scale:
   the factor the data are multiplied by }, its file written under dir */
export async function engine(spec, dir){
  const names = spec.split(',').filter(Boolean), own = names.filter(n=> OPTIONS[n]), probes = names.filter(n=> PROBES[n]);
  const base = await starts(names.filter(n=> !own.includes(n) && !probes.includes(n)).join(','), dir);
  for (const n of probes) PROBES[n](base.method.fit.x);
  if (!own.length) return { ...base, spec };
  let src = fs.readFileSync(fileURLToPath(base.url), 'utf8');
  if (own.some(n=> SPEEDUPS[n])) src = replaceOnce(src, AT, fs.readFileSync(PART, 'utf8') + AT);
  for (const n of own) for (const [a, b] of OPTIONS[n]) src = replaceOnce(src, a, b);
  const file = path.join(dir, `gc-tcd.${createHash('sha1').update(src).digest('hex').slice(0, 10)}.mjs`);
  fs.writeFileSync(file, src);
  const url = pathToFileURL(file).href;
  return { ...base, spec, E: await import(url), url };
}
