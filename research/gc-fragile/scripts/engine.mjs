/* The engines this study runs: the working tree's gc-tcd.js (v626, tcd-7) with fit-core.part.js
   spliced in place of its windowProblem, fitOnce and fitPeaks (the same doubles with no option:
   check.mjs), the window's entry keeping fitPeaks's diag and fitDefaults exported.
   A spec is a list of names, a comma between: 'recip' (the rounding null: emgInto's divisions
   by σ, √2 and τ made products by reciprocals, each double within an ulp or two), 'scale' (the
   data × (1 + 1e-12): done by the caller), 'from270', 'from272' (the window from 270 or 272 s:
   S264's tail, edge.mjs), and the options of OPTIONS (method.fit.x, fit-core.part.js). The
   engine imports nothing, so its patched copy runs from any folder. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../../../', import.meta.url), HERE = new URL('./', import.meta.url);
const FROM = "/* _fit's least-squares problem:", TO = '// np.arange(start, stop, step) as numpy fills it';

// every engine: fitPeaks's diag kept in the window's entry, fitDefaults exported (for probe.mjs)
const EVERY = [['tc: r.tc, peaks, steps: r.steps, ...(held.length', 'tc: r.tc, peaks, steps: r.steps, diag: r.diag, ...(held.length'],
  ['const fitDefaults = fit =>', 'export const fitDefaults = fit =>'],
  // fit-core's FIT_STATS by caller, kept in the result's diag
  ['let r;\n    try { r = fitPeaks(t, y, win, fit); }', "let r;\n    FIT_STATS.ctx = 'free';\n    try { r = fitPeaks(t, y, win, fit); }"],
  ['if (starts.length) noiseAreas(', "FIT_STATS.ctx = 'noise';\n      if (starts.length) noiseAreas("],
  ['held[held.length - 1] = heldFits(', "FIT_STATS.ctx = 'held';\n      held[held.length - 1] = heldFits("],
  ['const fit = fitDefaults(method.fit);\n  const K = plan', 'const fit = fitDefaults(method.fit);\n  for (const k of Object.keys(FIT_STATS)) delete FIT_STATS[k];\n  const K = plan'],
  // the noise fits' background by each peak's kind (fit-core's windowModelK)
  ['const { base, comp } = windowModel(r.p, tw, r.tc, win.peaks.length, (win.steps || []).length, (win.baseDegree == null ? 1 : win.baseDegree) + 1, true);',
    'const { base, comp } = windowModelK(r.p, tw, r.tc, win.peaks.length, (win.steps || []).length, (win.baseDegree == null ? 1 : win.baseDegree) + 1, true, undefined, kindsOf(win.peaks, fit.x || {}), (fit.x || {}).triD);'],
  // the warm starts of the noise fits and the refits (fit-core's warmNoise, warmHeld: null, the generic start, without the option)
  ['try { return fitPeaks(tw, yn, win, fit).areas[k]; }', 'try { return fitPeaks(tw, yn, win, fit, warmNoise(fit, r.p, k)).areas[k]; }'],
  ['fitPeaks(t, y, { ...win, peaks: win.peaks.filter(pk=> !held.includes(pk.gas)) }, fit), held, r.p)', 'fitPeaks(t, y, { ...win, peaks: win.peaks.filter(pk=> !held.includes(pk.gas)) }, fit, warmHeld(fit, r.p, win.peaks, held)), held, r.p)'],
  ['return plan ? { gases, windows, held, own: !!plan.own } : { gases, windows };', 'const diag = { ...FIT_STATS };\n  delete diag.ctx;\n  return plan ? { gases, windows, held, own: !!plan.own, diag } : { gases, windows, diag };']];
// the wide engines (load.md): 10 slots a peak (NP 10), two more shape slots x1, x2 for the two-slope pulses
const WIDE = [['const NP = 8, NPR = 6;', 'const NP = 10, NPR = 8;'],
  ["internal: ['ls', 'dm', 'fc', 'lr1', 'lr2', 'w2'],", "internal: ['ls', 'dm', 'fc', 'lr1', 'lr2', 'w2', 'x1', 'x2'],"],
  ['w2: [0.07, 0.03] },', 'w2: [0.07, 0.03], x1: [0, 1], x2: [0, 1] },'], ['w2: [0.0, 0.5] },', 'w2: [0.0, 0.5], x1: [0, 5], x2: [0, 5] },'],
  ['w2: 0.15 },', 'w2: 0.15, x1: 0, x2: 0 },']];
const RECIP = [
  ['const c = 0.5/tau, r = s/tau, rr = 0.5*(r*r), cut', 'const c = 0.5/tau, r = s/tau, rr = 0.5*(r*r), is = 1/s, iq = 1/SQ2, cut'],
  ['const x = (t[i] - mu)/s, z = (r - x)/SQ2;\n    if (z >= 0)', 'const x = (t[i] - mu)*is, z = (r - x)*iq;\n    if (z >= 0)'],
  ['c*Math.exp(rr - x*s/tau)*erfcNeg(z)', 'c*Math.exp(rr - x*r)*erfcNeg(z)'],
];

// The typical shapes by peak (internal units; shapes.mjs's library), the first one Gaussian
const one = (ls, lr1, lr2, w2)=> ({ ls, dm: 0.9, fc: 0.02, lr1, lr2, w2 });
const LIB = {
  h2: [one(-0.49, -0.16, 1.41, 0.07), { ls: -0.47, dm: 1.19, fc: 0.26, lr1: -0.08, lr2: 1.45, w2: 0.11 }, { ls: -0.73, dm: -2.08, fc: 0.24, lr1: -0.06, lr2: 1.48, w2: 0.08 }],
  o2: [one(-0.68, -0.19, 1.15, 0.06), { ls: -0.84, dm: -1.49, fc: 0.16, lr1: 0.09, lr2: 1.14, w2: 0.06 }, { ls: -0.78, dm: 1.49, fc: 0.28, lr1: -0.52, lr2: 1.22, w2: 0.05 }],
  sys: [one(-1.17, -0.52, 1.42, 0.06), { ls: -1.20, dm: -1.87, fc: 0.25, lr1: -0.97, lr2: 1.34, w2: 0.03 }],
};
// The options (fit.x) by name.
const OPTIONS = {
  nudge: { nudge: 1e-9 }, nudgeM: { nudge: -1e-9 }, nudge7: { nudge: 1e-7 }, nudge7M: { nudge: -1e-7 }, nudge5: { nudge: 1e-5 },
  rob300: { robustNfev: 300 }, rob2000: { robustNfev: 2000 },
  always: { restart: 'always' }, never: { restart: 'never' }, restart2: { restart: 2 },
  starts: { starts: ['robust', 'generic', 'prior'] }, starts4: { starts: ['robust', 'generic', 'prior', 'mirror'] },
  swap: { starts: ['robust', 'swap'] }, startsSwap: { starts: ['robust', 'generic', 'prior', 'mirror', 'swap'] },
  escape: { starts: ['robust', 'escapeM', 'escapeP'] }, startsEsc: { starts: ['robust', 'generic', 'mirror', 'escapeM', 'escapeP'] },
  startsGas: { starts: ['robust', 'generic', 'mirror', 'gasEscM', 'gasEscP'] }, startsAll: { starts: ['robust', 'generic', 'mirror', 'escapeM', 'escapeP', 'swap'] },
  startsGasSwap: { starts: ['robust', 'generic', 'mirror', 'gasEscM', 'gasEscP', 'swap'] },
  gate10: { gate: 10 }, gate20: { gate: 20 }, gate40: { gate: 40 },
  cont: { continuation: true },
  polish: { polish: true },
  bound: { s310Sign: 'bound' }, held: { s310Sign: 'held' }, rebound: { s310Sign: 'rebound' }, softplus: { s310Sign: 'softplus' },
  tied: { s310Shape: 'tied' },
  dmPos: { dmPos: true }, fc2: { priorSd: { fc: 0.2 } }, w2tight: { priorSd: { w2: 0.015 } },
  // constraints.md: fc's lower limit, its barrier and its prior
  fcMin02: { lim: { all: { fc: [0.02, 0.9] } } }, fcMin05: { lim: { all: { fc: [0.05, 0.9] } } }, fcMin10: { lim: { all: { fc: [0.1, 0.9] } } },
  fcGas05: { lim: { h2: { fc: [0.05, 0.9] }, o2: { fc: [0.05, 0.9] } } },
  fcSoft01: { fcSoft: 0.01 }, fcSoft03: { fcSoft: 0.03 },
  fcPrior15: { prior: { all: { fc: [0.15, 0.4] } } }, fcFlat: { prior: { all: { fc: [0, 1e3] } } },
  // dm: the side (a limit at 0 and the start on that side), a prior off 0
  dmNeg: { lim: { all: { dm: [-3, 0] } }, start: { all: { dm: -0.9 } } },
  dmNegGas: { lim: { h2: { dm: [-3, 0] }, o2: { dm: [-3, 0] } }, start: { h2: { dm: -0.9 }, o2: { dm: -0.9 } } },
  dmNegO: { lim: { o2: { dm: [-3, 0] } }, start: { o2: { dm: -0.9 } } },
  dmPriorL: { prior: { all: { dm: [-1.5, 0.7] } } },
  // the generic start's second Gaussian on the left (every peak, the gases, O₂)
  startM: { start: { all: { dm: -0.9 } } }, startGas: { start: { h2: { dm: -0.9 }, o2: { dm: -0.9 } } }, startO: { start: { o2: { dm: -0.9 } } },
  // the gated escape: one fit more where a peak's fc ends below thr, revived on the left
  esc05: { esc: { thr: 0.05 } }, esc05g5: { esc: { thr: 0.05, gate: 5 } }, esc05g20: { esc: { thr: 0.05, gate: 20 } },
  esc05R: { esc: { thr: 0.05, dm: 1.5 } },
  // … only where the Gauss–Newton step from the revived Gaussian predicts more than 1, 2 or 4 lower in cost, on its better side
  escG0: { esc: { thr: 0.05, score: 0 } }, escG1: { esc: { thr: 0.05, score: 1 } }, escG2: { esc: { thr: 0.05, score: 2 } },
  escW0: { esc: { thr: 0.05, score: 0, sides: [-2.5, -2, -1.5, -1, 1, 1.5, 2, 2.5] } }, escW1: { esc: { thr: 0.05, score: 1, sides: [-2.5, -2, -1.5, -1, 1, 1.5, 2, 2.5] } },
  // the revival at the hand-over: the robust pass's collapsed second Gaussians revived on the left
  rev05: { revive: { thr: 0.05 } }, rev05g5: { revive: { thr: 0.05, gate: 5 } },
  // empirical-Bayes priors: each peak's shape (not dm, whose good fits fall on both sides) at the
  // runs' best known minima (shapes.mjs: median ± twice the 1.4826 × MAD, at least 0.08 in a log, 0.1 in fc, 0.04 in w2)
  eb: { prior: {
    h2: { ls: [-0.47, 0.08], fc: [0.26, 0.14], lr1: [-0.08, 0.26], lr2: [1.45, 0.24], w2: [0.11, 0.04] },
    o2: { ls: [-0.76, 0.24], fc: [0.12, 0.36], lr1: [-0.14, 0.72], lr2: [1.15, 0.58], w2: [0.06, 0.04] },
    sys: { ls: [-1.17, 0.34], fc: [0, 0.1], lr1: [-0.54, 0.72], lr2: [1.42, 0.44], w2: [0.06, 0.04] } } },
  // starts from the data (dataStart): the library of each peak's typical shapes at the runs' best known minima
  // (shapes.mjs: one Gaussian, the second on the left, on the right; one Gaussian started at fc 0.02, dm 0.9), and a grid
  lib3: { lib: LIB }, libOne: { lib: Object.fromEntries(Object.entries(LIB).map(([k, v])=> [k, v.slice(0, 1)])) },
  grid: { lib: Object.fromEntries(Object.entries(LIB).map(([k, [one]])=> [k, [one, ...[-2, -1.4, -0.8, 0.8, 1.4, 2].flatMap(dm=> [0.1, 0.25, 0.45].map(fc=> ({ ...one, dm, fc })))]])) },
  revG0: { revive: { thr: 0.05, score: 0 } },
  // shape.md: the peak's shape (a model on every peak, or on one: …H, …O, …S), and varied starts
  ...shapes({ one: { fix: { dm: 0, fc: 0 } }, oneTail: { fix: { dm: 0, fc: 0, lr2: Math.log(4), w2: 0 } }, noW2: { fix: { lr2: Math.log(4), w2: 0 } },
    bg: { model: 'bg' }, bgOneTail: { model: 'bg', fix: { lr2: Math.log(4), w2: 0 } }, tri: { model: 'tri' },
    plug: { model: 'plug' }, plugs: { model: 'plugs' }, plugsf: { model: 'plugsf' }, plugr: { model: 'plugr' }, ptri: { model: 'ptri' }, psaw: { model: 'psaw' }, ptrap: { model: 'ptrap' }, pdexp: { model: 'pdexp' },
    p2a: { model: 'p2a' }, p2b: { model: 'p2b' }, p2c: { model: 'p2c' }, p2d: { model: 'p2d' }, pte: { model: 'pte' },
    notail: { fix: { lr1: Math.log(0.05), lr2: Math.log(4), w2: 0 } }, tail1: { fix: { lr2: Math.log(4), w2: 0 } }, flat: { fix: { fc: 0 } }, plug1: { model: 'plug', fix: { lr2: Math.log(1.7), w2: 0 } }, plug0: { model: 'plug', fix: { lr1: Math.log(0.01), lr2: Math.log(1.7), w2: 0 } } }),
  // the plug's lengths one for all peaks (the injection's T, the cell's τ), or for the gases only
  shareT: { share: { slots: ['dm'] } }, shareAll: { share: { slots: ['dm', 'lr1', 'lr2', 'w2'] } }, shareAllGas: { share: { slots: ['dm', 'lr1', 'lr2', 'w2'], gas: true } },
  shareT1: { share: { slots: ['dm', 'lr1'] } }, shareAllS: { share: { slots: ['dm', 'fc', 'lr1', 'lr2', 'w2'] } },
  shareAllSGas: { share: { slots: ['dm', 'fc', 'lr1', 'lr2', 'w2'], gas: true } },
  // plug.md: the priors of plugr (its own: plugs's wide ones; scaled), the soft coupling of the peaks' lengths
  // (T, τ1, τ2 − τ1 in seconds; …G the gases only, …T T alone, …Tau the tails alone) with its sd, the x_scale of lT and κ
  plugrWide: { prior: { all: { ls: [Math.log(0.4), 1], dm: [Math.log(1.25), 2], fc: [0, 0.5], lr1: [0, 1.5], lr2: [Math.log(4.25), 1.5], w2: [0.07, 0.03] } } },
  // plugr's limits nearer today's: σ ≤ 1.2 s, T/σ ≤ 6 (≤ 4), τ1/σ ≤ 3 (≤ 2), (τ2 − τ1)/σ ≤ 8 (≤ 6)
  limR: { lim: { all: { ls: [Math.log(0.05), Math.log(1.2)], dm: [Math.log(0.05), Math.log(6)], lr1: [Math.log(0.02), Math.log(3)], lr2: [Math.log(0.1), Math.log(8)] } } },
  // … for the gases only (a system peak keeps plugr's own, wide), and wider: T/σ ≤ 8, τ1/σ ≤ 4, (τ2 − τ1)/σ ≤ 12
  limRG: { lim: Object.fromEntries(['h2', 'o2'].map(g=> [g, { ls: [Math.log(0.05), Math.log(1.2)], dm: [Math.log(0.05), Math.log(6)], lr1: [Math.log(0.02), Math.log(3)], lr2: [Math.log(0.1), Math.log(8)] }])) },
  limRG8: { lim: Object.fromEntries(['h2', 'o2'].map(g=> [g, { ls: [Math.log(0.05), Math.log(1.2)], dm: [Math.log(0.05), Math.log(8)], lr1: [Math.log(0.02), Math.log(4)], lr2: [Math.log(0.1), Math.log(12)] }])) },
  kap2: { lim: { h2: { fc: [-2, 2] }, o2: { fc: [-2, 2] } } },
  limR2: { lim: { all: { ls: [Math.log(0.05), Math.log(1.2)], dm: [Math.log(0.05), Math.log(4)], lr1: [Math.log(0.02), Math.log(2)], lr2: [Math.log(0.1), Math.log(6)] } } },
  ps05: { priorScale: 0.5 }, ps07: { priorScale: 0.7 }, ps15: { priorScale: 1.5 }, ps2: { priorScale: 2 }, ps3: { priorScale: 3 },
  ...Object.fromEntries([0.1, 0.2, 0.3, 0.5, 1].flatMap(sd=>{ const v = String(sd).replace('0.', ''); return [
    [`cpl${v}`, { couple: { slots: ['dm', 'lr1', 'lr2'], sd } }], [`cplG${v}`, { couple: { slots: ['dm', 'lr1', 'lr2'], sd, gas: true } }],
    [`cplT${v}`, { couple: { slots: ['dm'], sd } }], [`cplTau${v}`, { couple: { slots: ['lr1', 'lr2'], sd } }]]; })),
  xsP: { xs: { all: { dm: 0.5, fc: 0.3 } } }, xsP2: { xs: { all: { dm: 1, fc: 0.5 } } },
  // the speed: the warm starts of the noise fits and refits, no robust pass there, tolerances, the robust pass's cap
  lin: { lib: { all: [] } }, warm: { warm: true }, astart: { astart: true },
  // pulse.md: a negative second tail (w2 down to −0.5: an undershoot after the peak), for every peak
  // pulse.md §4: the constant held: the sloped plug's T/σ at 2.87 (every peak), the sawtooth's W at 1.65 s (every peak, sd 0.02 in its log)
  fixTs: { fix: { all: { dm: Math.log(2.87) } } }, absW: { absLen: { slot: 'dm', mean: Math.log(1.65), sd: 0.02 } },
  // gc-final: a gas's time scale held at the loop's V/F (τ1; slot 3: the pulse's W, the plug's T, pte's τp; slot 4: pte's W),
  // the column's 14 mL/min alone as F (vf14), one gas only (vfH, vfO), × a factor (vfx1.5, vfxO0.8 …); run.mjs --split2 sets each file's split ratio
  vfT1: { vf: { slot: 'lr1' } }, vfS3: { vf: { slot: 'dm' } }, vfS4: { vf: { slot: 'fc' } }, vf14: { vf: { flow: 'column' } },
  vfH: { vf: { gas: 'h2' } }, vfO: { vf: { gas: 'o2' } },
  neg: { lim: { all: { w2: [-0.5, 0.5] } }, prior: { all: { w2: [0, 0.1] } } }, noRob: { ctx: { noise: { noRobust: true }, held: { noRobust: true } } },
  tol6: { tol: { ftol: 1e-6, xtol: 1e-6, gtol: 1e-6 } }, tol7: { tol: { ftol: 1e-7, xtol: 1e-7, gtol: 1e-7 } }, tolF6: { tol: { ftol: 1e-6 } }, tolF7: { tol: { ftol: 1e-7 } }, tolN6: { ctx: { noise: { tol: { ftol: 1e-6, xtol: 1e-6, gtol: 1e-6 } } } },
  tolR4: { tolRobust: { ftol: 1e-4, xtol: 1e-4, gtol: 1e-4 } }, rob50: { robustNfev: 50 }, rob30: { robustNfev: 30 },
  startsVar: { starts: ['robust', 'generic', 'laM', 'laP', 'tail'] }, revW0: { revive: { thr: 0.05, score: 0, sides: [-2.5, -2, -1.5, -1, 1, 1.5, 2, 2.5] } },
};
// each shape model on every peak (its name) and on each peak alone (its name and H, O or S)
function shapes(models){
  const scope = { '': 'all', H: 'h2', O: 'o2', S: 'sys' };
  return Object.fromEntries(Object.entries(models).flatMap(([name, m])=> Object.entries(scope).map(([sfx, k])=>
    [name + sfx, Object.fromEntries(Object.entries(m).map(([o, v])=> [o, { [k]: v }]))])));
}
// options merged: by-peak objects (lim, prior, start, esc) joined, not replaced
const merge = (a, b)=> Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k=>
  [k, a[k] && b[k] && typeof a[k] === 'object' && typeof b[k] === 'object' && !Array.isArray(a[k]) ? merge(a[k], b[k]) : k in b ? b[k] : a[k]]));

function replaceOnce(src, a, b){
  const at = src.indexOf(a);
  if (at < 0 || src.indexOf(a, at + 1) >= 0) throw new Error(`the text to replace is found ${at < 0 ? 'nowhere' : 'twice'}: ${a.slice(0, 60)}`);
  return src.slice(0, at) + b + src.slice(at + a.length);
}
/* spec → { spec, E: the module, url (for workers), method: the default method with fit.x,
   scale: the factor the data are multiplied by }, its file written under dir */
export async function engine(spec, dir){
  const names = spec.split(',').filter(Boolean);
  // vfx1.5: the held time scale × 1.5 for every gas; vfxO0.8: O₂'s × 0.8 (vfxH H₂'s); vfsd0.15: a soft prior, sd 0.15 in the log, in place of the hold
  const from = { from270: 270, from272: 272 }, factorOf = n =>{
    const m = n.match(/^vfx([HO]?)(\d+(?:\.\d+)?)$/), d = n.match(/^vfsd(\d+(?:\.\d+)?)$/);
    return m ? { vf: { factor: m[1] ? { [m[1] === 'H' ? 'h2' : 'o2']: Number(m[2]) } : Number(m[2]) } } : d ? { vf: { sd: Number(d[1]) } } : null;
  };
  const bad = names.filter(n=> n !== 'recip' && n !== 'scale' && !from[n] && !OPTIONS[n] && !factorOf(n));
  if (bad.length) throw new Error(`no option ${bad.join(', ')}`);
  let src = fs.readFileSync(new URL('gc-tcd.js', ROOT), 'utf8');
  const a = src.indexOf(FROM), b = src.indexOf(TO);
  if (a < 0 || b < a) throw new Error('the fit section is not found');
  src = src.slice(0, a) + fs.readFileSync(new URL('fit-core.part.js', HERE), 'utf8') + src.slice(b);
  for (const [o, n] of EVERY) src = replaceOnce(src, o, n);
  if (names.includes('recip')) for (const [o, n] of RECIP) src = replaceOnce(src, o, n);
  if (names.some(n=> /^p2[a-d]/.test(n))) for (const [o, n] of WIDE) src = replaceOnce(src, o, n);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `gc-tcd.${createHash('sha1').update(src).digest('hex').slice(0, 10)}.mjs`);
  fs.writeFileSync(file, src);
  const url = pathToFileURL(file).href, E = await import(url);
  const method = structuredClone(E.DEFAULT_METHOD);
  method.fit.x = names.map(n=> OPTIONS[n] || factorOf(n)).filter(Boolean).reduce(merge, {});
  for (const n of names) if (from[n]) method.windows[0].from = from[n];
  return { spec, E, url, method, scale: names.includes('scale') ? 1 + 1e-12 : 1 };
}
