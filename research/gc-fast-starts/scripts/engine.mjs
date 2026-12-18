/* The engines of this study: gc-p2d-speed's (../../gc-p2d-speed/scripts/engine.mjs: gc-tcd.js v626
   with gc-fragile's fit-core.part.js, gc-starts' analytic start and gc-p2d-speed's speed-ups spliced
   in) with this study's options on top. A spec is a list of names, a comma between: theirs, and
   this study's (EDITS: text edits of the spliced engine, the functions of starts-fast.part.js
   spliced in where any edit is chosen; X: options of method.fit.x). The reference R is
   `p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1,cache,red,reuse,jacobi` (REF). */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { engine as fast } from '../../gc-p2d-speed/scripts/engine.mjs';

export const REF = 'p2d,tolF6,rebound,cs,csWinSteps,vfT1,vfsd0.1,cache,red,reuse,jacobi';
const PART = new URL('starts-fast.part.js', import.meta.url);
const AT = "/* _fit's least-squares problem:";

/* the warm starts: a start vector marked warm keeps its time scales (τ1 is not put back at V/F); a start
   { over: [[i, v]] } is the cold start (the analytic one) with those entries put in, the peaks whose τ1 is
   put in keeping theirs */
const WARM = [['  let csA0 = null;\n  if (pStart){ const g = p0;', '  let csA0 = null;\n  const over = pStart && pStart.over;\n  if (over) pStart = null;\n  if (pStart){ const g = p0;'],
  ['    if (X.nudge) p0 = p0.map(v=> v*(1 + X.nudge));\n  }\n', '    if (X.nudge) p0 = p0.map(v=> v*(1 + X.nudge));\n  }\n  if (over) for (const [i, v] of over) p0[i] = v;\n  const keepT1 = new Set((over || []).filter(([i])=> i < NP*npk && i % NP === 5).map(([i])=> Math.floor(i/NP)));\n'],
  ['  if (VF) for (const c of anchors){ const i = NP*c.k + c.j;', '  if (VF) for (const c of anchors){ if ((pStart && pStart.warm) || keepT1.has(c.k)) continue; const i = NP*c.k + c.j;']];
const EDITS = {
  /* trace: every fitPeaks call recorded in TRACE (exported) with its caller (free, noise, held), its
     passes' evaluations and costs, the restart and the rebound, and its areas; the doubles unchanged */
  trace: [['export function fitPeaks(t, y, win, fitIn, start = null){', `export const TRACE = [];
export function fitPeaks(t, y, win, fitIn, start = null){
  const r = fitPeaksTraced(t, y, win, fitIn, start), d = r.diag || {}, P0 = windowProblem(t, y, win, fitDefaults(fitIn), [], start);
  TRACE.push({ ctx: FIT_STATS.ctx, nfev: r.nfevTotal, rob: d.robustNfev, robSt: d.robustStatus, first: d.firstNfev, firstCost: d.firstCost, firstChi2r: d.firstChi2r,
    restarted: r.restarted, won: r.restartWon, restartCost: d.restartCost, cost: r.cost, chi2r: r.chi2r, rebound: !!d.s310Rebound, areas: r.areas.slice(),
    firstAreas: d.firstP ? r.areas.map((_, k)=> d.firstP[NP*k]) : null, sd: r.sd.slice(), gases: win.peaks.map(pk=> pk.gas), noise: r.noise,
    x0: Array.from(P0.x0), sc: Array.from(P0.sc), robP: d.robustP, p: r.p.slice() });
  return r;
}
function fitPeaksTraced(t, y, win, fitIn, start = null){`]],
  /* rbLS: S310's rebound as one least-squares pass (no robust pass, no restart) from the free fit's
     solution, S310's area at its bound, the free fit's excluded zones kept */
  rbLS: [["    const b = fitPeaksOnce(t, y, win, { ...fit, x: { ...fit.x, s310Sign: 'bound' } }, start);",
    "    const b = reboundLS(t, y, win, { ...fit, x: { ...fit.x, s310Sign: 'bound' } }, r);"], ...WARM],
  // the analytic start's classes by gas (csPop)
  csPopEdit: [['    const m = CS_MAPS[cls], a = Math.min(Math.max(a0, m.lo), m.hi);', "    const m = (S.pop && kinds[q] === 'p2d' && (S.pop === true || S.pop === pk.gas) && csPop(kinds[q])[pk.gas || 'sys']) || CS_MAPS[cls], a = Math.min(Math.max(a0, m.lo), m.hi);"],
    ['p[o + 6] = m.lr2; p[o + 7] = m.w2;', 'p[o + 6] = m.lr2; p[o + 7] = m.w2;\n    if (m.q0 !== undefined) p[o + 8] = m.q0;']],
  /* a system peak below the gate started from its raw shape only where its asymmetry lies within its class's range (the
     relations not extrapolated): sysCheck */
  sysCheck: [['    const sig = (d.L50 + d.R50)*Math.exp(-horner(m.s, a)), o = NP*q;', '    if (S.inRange && !pk.gas && !(d.H >= gate*noise) && (a0 < m.lo || a0 > m.hi)) continue;\n    const sig = (d.L50 + d.R50)*Math.exp(-horner(m.s, a)), o = NP*q;']],
  // diagnosis: each noise fit made again from its own solution, in parts (oracleNoise)
  oracle: [['try { return fitPeaks(tw, yn, win, fit, warmNoise(fit, r.p, k)).areas[k]; }', 'try { return oracleNoise(tw, yn, win, fit, k).areas[k]; }'], ...WARM],
  // the shape's far right shared between the knots (p2dTermsX)
  xshare: [['    p2dTerms(e, t, n, mu, s, S, taus);', '    p2dTermsX(e, t, n, mu, s, S, taus);']],
  /* the noise fits' and the refits' starts (fit.x.wNoise, fit.x.wHeld: noiseStart, heldStart; nothing without them) */
  warmCalls: [['fitPeaks(tw, yn, win, fit, warmNoise(fit, r.p, k))', 'fitPeaks(tw, yn, win, fit, noiseStart(fit, r.p, k, win))'],
    ['fit, warmHeld(fit, r.p, win.peaks, held)), held, r.p)', 'fit, heldStart(fit, r.p, win.peaks, held)), held, r.p)'], ...WARM],
};
/* the population of R's free fits (the peaks ≥ 20 × the noise, the user's 442 chromatograms pooled: medians of
   each slot by gas, internal units; ls ln σ, dm ln W/σ, fc the joint u, x1 q0) */
const POP = { h2: { ls: -0.6, dm: 1.38, fc: 0.62, lr2: 1.43, w2: 0.1, x1: 1 }, o2: { ls: -1.0, dm: 1.38, fc: 0.63, lr2: 1.27, w2: 0.056, x1: 0.15 },
  sys: { ls: -1.58, dm: 1.68, fc: 0.6, lr1: -0.5, lr2: 1.27, w2: 0.055, x1: 1 } };
const L_ = Math.log;
// p2d's own prior sd by slot (ls, W/σ, u, lr2, w2, q0) and the population's means, × f
const SD = { ls: 0.5, dm: 1, fc: 0.3, lr2: 0.5, w2: 0.03, x1: 5 };
const priorsOf = f => Object.fromEntries(Object.entries(POP).map(([g, v])=> [g, Object.fromEntries(Object.keys(SD).filter(c=> c in v && (c !== 'x1' || g === 'o2'))
  .map(c=> [c, [v[c], f*(c === 'x1' ? 0.5 : SD[c])]]))]));
// method.fit.x options by name (merged over the spec's; a function edits fit.x)
const X = {
  csPop: x =>{ x.cs = { ...x.cs, pop: true }; }, csPopO: x =>{ x.cs = { ...x.cs, pop: 'o2' }; },
  // rbLS with the χ²ᵣ > 4 restart (cold, bounded) after its one pass
  rbLSr: { rbRestart: true },
  // … with the system peaks started cold (not at their bound) in that pass
  rbLSs: { rbRestart: true, rbSys: true },
  // (with rbLSs) its restart also where the step lies more than fit.restart.stepSds of its sd from its prior, as fitPeaksOnce's
  rbStep: { rbStep: true },
  // S310 (a system peak) from its raw shape down to 8 × the noise (the gases' gate stays 20), where its asymmetry is in range
  sys8: x =>{ x.cs = { ...x.cs, sysGate: 8, inRange: true }; },
  // the generic start's shape (the peaks below the analytic start's gate) at the priors' means, or at the population's
  gPM: { start: { all: { ls: L_(0.5), lr1: 0, lr2: L_(4), w2: 0.07 } } },
  gPop: { start: POP },
  /* the noise fits: each present peak's centre and shape (all but its area) from the chromatogram's fit, the rest
     cold; …All: its area, the step and the baseline too (the gas left out cold either way) */
  wNoise: { wNoise: 'shape' }, wNoiseAll: { wNoise: 'all' },
  // the refits: each peak left in from the chromatogram's fit, its shape and centre (wHeld) or all of it with the step and the baseline
  wHeld: { wHeld: 'shape' }, wHeldAll: { wHeld: 'all' },
  /* the shape priors' means at the population's (POP: σ, W/σ, u, the second tail; q0 too for O₂), their sd as p2d's own
     (popPrior), or half of them (popPriorT); lr1's V/F prior row as it is */
  popPrior: { prior: priorsOf(1) }, popPriorT: { prior: priorsOf(0.5) },
  // the refits without the χ²ᵣ > 4 restart
  heldNoRs: { ctx: { held: { restart: 'never' } } },
};
// the options that need text edits besides
const NEEDS = { rbLSr: 'rbLS', rbLSs: 'rbLS', rbStep: 'rbLS', sys8: 'sysCheck', csPop: 'csPopEdit', csPopO: 'csPopEdit', wNoise: 'warmCalls', wNoiseAll: 'warmCalls', wHeld: 'warmCalls', wHeldAll: 'warmCalls' };

// this study's names (gc-fast's combo.mjs: which layer a name belongs to)
export const OWN = new Set([...Object.keys(EDITS), ...Object.keys(X)]);

function replaceOnce(src, a, b){
  const at = src.indexOf(a);
  if (at < 0 || src.indexOf(a, at + 1) >= 0) throw new Error(`the text to replace is found ${at < 0 ? 'nowhere' : 'twice'}: ${a.slice(0, 60)}`);
  return src.slice(0, at) + b + src.slice(at + a.length);
}
/* spec → { spec, E: the module, url (for workers), method: the default method with fit.x, scale },
   its file written under dir; baseIn: an engine to build on in place of gc-p2d-speed's (gc-fast's
   combo.mjs; the spec then holds this study's names alone) */
export async function engine(spec, dir, baseIn = null){
  const names = spec.split(',').filter(Boolean), own = names.filter(n=> OWN.has(n));
  const base = baseIn || await fast(names.filter(n=> !own.includes(n)).join(','), dir);
  const method = structuredClone(base.method);
  for (const n of own.filter(n=> X[n])){
    if (typeof X[n] === 'function') X[n](method.fit.x);
    else Object.assign(method.fit.x, X[n]);
  }
  const edits = [...new Set(own.map(n=> EDITS[n] ? n : NEEDS[n]).filter(Boolean))];
  if (!edits.length) return { ...base, spec, method };
  let src = replaceOnce(fs.readFileSync(fileURLToPath(base.url), 'utf8'), AT, fs.readFileSync(PART, 'utf8') + AT);
  // each edit once (options may share one)
  for (const [a, b] of new Map(edits.flatMap(n=> EDITS[n]))) src = replaceOnce(src, a, b);
  const file = path.join(dir, `gc-tcd.${createHash('sha1').update(src).digest('hex').slice(0, 10)}.mjs`);
  fs.writeFileSync(file, src);
  const url = pathToFileURL(file).href;
  return { ...base, spec, E: await import(url), url, method };
}
