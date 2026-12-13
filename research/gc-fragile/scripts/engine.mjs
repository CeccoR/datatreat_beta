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
  ['const fitDefaults = fit =>', 'export const fitDefaults = fit =>']];
const RECIP = [
  ['const c = 0.5/tau, r = s/tau, rr = 0.5*(r*r), cut', 'const c = 0.5/tau, r = s/tau, rr = 0.5*(r*r), is = 1/s, iq = 1/SQ2, cut'],
  ['const x = (t[i] - mu)/s, z = (r - x)/SQ2;\n    if (z >= 0)', 'const x = (t[i] - mu)*is, z = (r - x)*iq;\n    if (z >= 0)'],
  ['c*Math.exp(rr - x*s/tau)*erfcNeg(z)', 'c*Math.exp(rr - x*r)*erfcNeg(z)'],
];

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
};

function replaceOnce(src, a, b){
  const at = src.indexOf(a);
  if (at < 0 || src.indexOf(a, at + 1) >= 0) throw new Error(`the text to replace is found ${at < 0 ? 'nowhere' : 'twice'}: ${a.slice(0, 60)}`);
  return src.slice(0, at) + b + src.slice(at + a.length);
}
/* spec → { spec, E: the module, url (for workers), method: the default method with fit.x,
   scale: the factor the data are multiplied by }, its file written under dir */
export async function engine(spec, dir){
  const names = spec.split(',').filter(Boolean);
  const from = { from270: 270, from272: 272 }, bad = names.filter(n=> n !== 'recip' && n !== 'scale' && !from[n] && !OPTIONS[n]);
  if (bad.length) throw new Error(`no option ${bad.join(', ')}`);
  let src = fs.readFileSync(new URL('gc-tcd.js', ROOT), 'utf8');
  const a = src.indexOf(FROM), b = src.indexOf(TO);
  if (a < 0 || b < a) throw new Error('the fit section is not found');
  src = src.slice(0, a) + fs.readFileSync(new URL('fit-core.part.js', HERE), 'utf8') + src.slice(b);
  for (const [o, n] of EVERY) src = replaceOnce(src, o, n);
  if (names.includes('recip')) for (const [o, n] of RECIP) src = replaceOnce(src, o, n);
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `gc-tcd.${createHash('sha1').update(src).digest('hex').slice(0, 10)}.mjs`);
  fs.writeFileSync(file, src);
  const url = pathToFileURL(file).href, E = await import(url);
  const method = structuredClone(E.DEFAULT_METHOD);
  method.fit.x = Object.assign({}, ...names.filter(n=> OPTIONS[n]).map(n=> OPTIONS[n]));
  for (const n of names) if (from[n]) method.windows[0].from = from[n];
  return { spec, E, url, method, scale: names.includes('scale') ? 1 + 1e-12 : 1 };
}
