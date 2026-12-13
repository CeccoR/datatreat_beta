/* The engines of this study: gc-fragile's (the working tree's gc-tcd.js, v626, with its
   fit-core.part.js and its options: ../../gc-fragile/scripts/engine.mjs) with starts.part.js
   spliced in before windowProblem, which calls analyticStart where it makes the generic start.
   With no option of this study the engine gives the app's doubles (run.mjs, then gc-fragile's
   check.mjs against the app's run). A spec is a list of names, a comma between: gc-fragile's and
   this study's (OPTIONS: each sets fit.x.cs, merged in order). */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { engine as fragile } from '../../gc-fragile/scripts/engine.mjs';

const PART = new URL('starts.part.js', import.meta.url);
const AT = "/* _fit's least-squares problem:";
const EDITS = [
  ['  if (pStart){ const g = p0;', '  let csA0 = null;\n  if (pStart){ const g = p0;'],
  ['    if (X.astart) p0 = rawStart(p0, tw, yw, noise, peaks, kinds, K, fit, fixed);',
    '    if (X.astart) p0 = rawStart(p0, tw, yw, noise, peaks, kinds, K, fit, fixed);\n    if (X.cs){ csA0 = p0[0]*(1 + (X.nudge || 0)); p0 = analyticStart(p0, tw, yw, tc, noise, peaks, stepsC, nb, fit, X.cs, kinds, K); }'],
  ['const SC = [Math.max(Math.abs(x0[0]), 10*noise),', 'const SC = [Math.max(Math.abs(csA0 !== null && X.cs.keepScale !== false ? csA0 : x0[0]), 10*noise),'],
  // the gas a noise fit leaves out (analyticStart counts that peak's analytic starts apart)
  ['    if (!pk.gas) return null;\n    const bg = Float64Array.from(base,', '    if (!pk.gas) return null;\n    FIT_STATS.absent = pk.gas;\n    const bg = Float64Array.from(base,'],
];
// this study's options (fit.x.cs), merged in order; 'csFree' the noise fits generic (a diagnosis, not one rule)
const OPTIONS = {
  cs: {}, cs5: { gate: 5 }, csNoWin: { window: false }, csWinSteps: { window: 'steps' }, csWinBase: { window: 'base' },
  csGas: { peaks: 'gas' }, csSys0: { sysGate: 0 }, csScale: { keepScale: false }, csPeel: { peel: true }, csR15: { right: 'R15' },
  csTailS: { tails: 'start' },
};
const CTX = { csFree: { noise: { cs: null } } };

function replaceOnce(src, a, b){
  const at = src.indexOf(a);
  if (at < 0 || src.indexOf(a, at + 1) >= 0) throw new Error(`the text to replace is found ${at < 0 ? 'nowhere' : 'twice'}: ${a.slice(0, 60)}`);
  return src.slice(0, at) + b + src.slice(at + a.length);
}
/* spec → { spec, E: the module, url (for workers), method: the default method with fit.x, scale:
   the factor the data are multiplied by }, its file written under dir */
export async function engine(spec, dir){
  const names = spec.split(',').filter(Boolean), own = names.filter(n=> OPTIONS[n] || CTX[n]);
  const base = await fragile(names.filter(n=> !own.includes(n)).join(','), dir);
  let src = replaceOnce(fs.readFileSync(fileURLToPath(base.url), 'utf8'), AT, fs.readFileSync(PART, 'utf8') + AT);
  for (const [a, b] of EDITS) src = replaceOnce(src, a, b);
  const file = path.join(dir, `gc-tcd.${createHash('sha1').update(src).digest('hex').slice(0, 10)}.mjs`);
  fs.writeFileSync(file, src);
  const url = pathToFileURL(file).href, method = structuredClone(base.method), x = method.fit.x;
  const cs = own.filter(n=> OPTIONS[n]);
  if (cs.length) x.cs = Object.assign({}, ...cs.map(n=> OPTIONS[n]));
  for (const n of own.filter(n=> CTX[n])) x.ctx = { ...x.ctx, ...CTX[n] };
  return { spec, E: await import(url), url, method, scale: base.scale };
}
