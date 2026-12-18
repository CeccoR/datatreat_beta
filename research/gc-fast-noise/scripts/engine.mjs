/* The engines of this study: gc-p2d-speed's (../../gc-p2d-speed/scripts/engine.mjs: gc-tcd.js v626
   with gc-fragile's harness, gc-starts' analytic start and gc-p2d-speed's speed-ups) with this
   study's options for the noise fits on top. A spec is a list of names, a comma between: the
   options of gc-p2d-speed, gc-starts and gc-fragile, and this study's (OPTIONS). Each of this
   study's options acts in the noise fits only (fit-core's FIT_STATS.ctx 'noise': method.fit.x.ctx,
   or a text edit that only noiseAreas reaches); the free fits and the refits stay the engine's.
     nNoRob   one least-squares pass from the start (no robust pass, so no glitch mask and no
              χ²ᵣ > 4 restart);
     nWarm    the start from the chromatogram's fit, the gas's peak from the generic start
              (fit-core's warmNoise; the time scale's prior row starts at its mean, as fit-core
              starts it);
     nWarmLS  nWarm with one least-squares pass from there (fit-core's noRobust);
     nNever   no χ²ᵣ > 4 restart;
     nRob50, nRob30  the robust pass capped at 50, 30 evaluations (the engine's 100);
     nRobF6, nRobF5, nRobF4, nRobF3  the robust pass stopped at ftol 1e−6 … 1e−3 (scipy's 1e−8);
     nTolF5, nTolF4  the least-squares pass stopped at ftol 1e−5, 1e−4 (the configuration's 1e−6);
     nBound   S310's area ≥ 0 by the solver's bound from the start (no free fit first, no rebound);
     nNoSd    the least-squares pass's sd of the areas left out (a noise fit's areas alone are read:
              the same areas, bit for bit);
     nBoth    one fit a piece with both gases' peaks left out, giving both gases' noise areas
              (noise.part.js) in place of one fit a piece and gas;
     nStat    counters in fit-core's FIT_STATS (the robust and least-squares passes' evaluations,
              the restarts and those won, the rebounds) by caller; the doubles unchanged;
     nExport  the noise plan's helpers exported (finitePoints, windowIdx, cleanStretches, seededBy,
              noiseStarts: lin.mjs draws the app's pieces); the doubles unchanged.
   With none of this study's names, the engine is gc-p2d-speed's own. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { engine as p2dSpeed } from '../../gc-p2d-speed/scripts/engine.mjs';

const PART = new URL('noise.part.js', import.meta.url);
// options merged into method.fit.x.ctx.noise (fit-core's fitPeaks merges them into fit.x in the noise fits)
const CTX = {
  nNoRob: { noRobustCold: true }, nWarmLS: { noRobust: true }, nNever: { restart: 'never' },
  nRob50: { robustNfev: 50 }, nRob30: { robustNfev: 30 },
  nRobF6: { tolRobust: { ftol: 1e-6 } }, nRobF5: { tolRobust: { ftol: 1e-5 } }, nRobF4: { tolRobust: { ftol: 1e-4 } }, nRobF3: { tolRobust: { ftol: 1e-3 } },
  nTolF5: { tol: { ftol: 1e-5 } }, nTolF4: { tol: { ftol: 1e-4 } }, nBound: { s310Sign: 'bound' }, nNoSd: { noSd: true },
};
// options merged into method.fit.x (read by noiseAreas, outside fitPeaks)
const X = { nWarm: { warmN: true }, nWarmLS: { warmN: true }, nBoth: { nBoth: true }, nStat: { nStat: true }, nExport: {} };
// the text edits, by what needs them
const EDITS = {
  noSd: [['  if (!robust){', '  if (!robust && !X.noSd){']],
  noRobustCold: [['if (!fit.maskGlitches || (start && X.noRobust)){', 'if (!fit.maskGlitches || (start && X.noRobust) || X.noRobustCold){']],
  warmN: [['export const warmNoise = (fit, p, k)=> fit.x && fit.x.warm ?', 'export const warmNoise = (fit, p, k)=> fit.x && (fit.x.warm || fit.x.warmN) ?']],
  nBoth: [['  return win.peaks.map((pk, k)=>{\n    if (!pk.gas) return null;\n    FIT_STATS.absent = pk.gas;',
    '  if ((fit.x || {}).nBoth) return noiseBoth(y, win, fit, starts, tw, base, comp);\n  return win.peaks.map((pk, k)=>{\n    if (!pk.gas) return null;\n    FIT_STATS.absent = pk.gas;']],
  nStat: [['  st.calls++; st.nfev += nfevTotal; st.excl += excluded.length > 0;',
    '  st.calls++; st.nfev += nfevTotal; st.excl += excluded.length > 0;\n  if (X.nStat){ st.rob = (st.rob || 0) + nfev0; st.lin = (st.lin || 0) + diag.firstNfev; st.rs = (st.rs || 0) + restarted; st.rsWon = (st.rsWon || 0) + restartWon; }'],
  ["  if (sign === 'rebound'){", "  if (sign === 'rebound'){\n    if ((fit.x || {}).nStat){ const s = statsOf(FIT_STATS.ctx); s.reb = (s.reb || 0) + 1; }"]],
  nExport: ['finitePoints(tIn, yIn){', 'windowIdx(t, win){', 'cleanStretches(t, y){', 'seededBy(y){', 'noiseStarts(stretches, len, K, u){'].map(f=> [`\nfunction ${f}`, `\nexport function ${f}`]),
};
const NEEDS = { nNoSd: ['noSd'], nNoRob: ['noRobustCold'], nWarm: ['warmN'], nWarmLS: ['warmN'], nBoth: ['nBoth'], nStat: ['nStat'], nExport: ['nExport'] };
export const OPTIONS = [...new Set([...Object.keys(CTX), ...Object.keys(X)])];

function replaceOnce(src, a, b){
  const at = src.indexOf(a);
  if (at < 0 || src.indexOf(a, at + 1) >= 0) throw new Error(`the text to replace is found ${at < 0 ? 'nowhere' : 'twice'}: ${a.slice(0, 60)}`);
  return src.slice(0, at) + b + src.slice(at + a.length);
}
/* spec → { spec, E: the module, url (for workers), method: the default method with fit.x, scale },
   its file written under dir; baseIn: an engine to build on in place of gc-p2d-speed's (gc-fast's
   combo.mjs; the spec then holds this study's names alone) */
export async function engine(spec, dir, baseIn = null){
  const names = spec.split(',').filter(Boolean), own = names.filter(n=> OPTIONS.includes(n));
  const base = baseIn || await p2dSpeed(names.filter(n=> !own.includes(n)).join(','), dir);
  if (!own.length) return { ...base, spec };
  let src = fs.readFileSync(fileURLToPath(base.url), 'utf8');
  const edits = [...new Set(own.flatMap(n=> NEEDS[n] || []))];
  if (edits.includes('nBoth')) src = replaceOnce(src, 'function noiseAreas(', fs.readFileSync(PART, 'utf8') + 'function noiseAreas(');
  for (const e of edits) for (const [a, b] of EDITS[e]) src = replaceOnce(src, a, b);
  const file = path.join(dir, `gc-tcd.${createHash('sha1').update(src).digest('hex').slice(0, 10)}.mjs`);
  fs.writeFileSync(file, src);
  const url = pathToFileURL(file).href, method = structuredClone(base.method), x = method.fit.x;
  Object.assign(x, ...own.map(n=> X[n] || {}));
  const cx = own.filter(n=> CTX[n]);
  if (cx.length) x.ctx = { ...x.ctx, noise: { ...(x.ctx || {}).noise, ...Object.assign({}, ...cx.map(n=> CTX[n])) } };
  return { spec, E: await import(url), url, method, scale: base.scale };
}
