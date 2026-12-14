/* The comparison table (README §4; gc-final's table.mjs with this study's engine and a column of parameters a
   window): each configuration's free fits (run.mjs --free) against
   v626's, and the best known minimum:
     node table.mjs OUT --rows=LABEL:TAG,… [--bench=FILE]
   (TAG: a free-fit run, f0 or f-…, with its seven twins TAG-… or TAG+… in OUT; FILE: gc-starts'
   bench.mjs output, the specs as the tags', the empty one v626's.) By configuration:
   - the free parameters a window (the peaks' slots less those their shape holds, the step's and the baseline's);
   - the time against v626 (the bench: all files, the run files);
   - the H₂ standards (v626's H₂ > 10 000) and the O₂ standards (v626's O₂ > 1 000): the window's
     χ²ᵣ (median, max) and the gas's area against v626's (median Δ %, [min, max]);
   - the runs' H₂ and O₂, A and B apart (peaks ≥ 10 sd in v626's fit): a local χ²ᵣ over the peak's
     region, μ ± 3 FWHM of the fitted peak (the residuals over the noise, squared, over the points
     there: no degrees of freedom taken off), median; and the area against v626's, median Δ %;
   - the system peak S310, the runs and the standards apart: its local χ²ᵣ (the same region rule),
     median; its area against v626's (median Δ %, [min, max]; where v626's S310 is ≥ 10 sd); how
     many fits it came out negative in before the rebound (fit-core's diag; v626, without one: its
     areas < 0);
   - the fragile fits by peak, counted under the peak whose area moves (a twin moving that area by
     > 0.1 of its sd or its sd by > 0.1 of itself; ≥ 1 sd in brackets; a window may count under
     several): the H₂ standards' H₂, the O₂ standards' O₂, every run's H₂, every run's O₂, and every
     window's S310.
   And the best known minimum: on each chromatogram, the fit of lowest χ²ᵣ among every free-fit run
   in OUT (every shape, start, twin, varied start and multi-start), its areas and χ²ᵣ; no time and
   no fragile count of its own. Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { load, flat, finitePoints, e, med } from '../../gc-fragile/scripts/lib.mjs';
import { engine } from './engine.mjs';
import { SERIES } from '../../gc-starts/scripts/series.mjs';

const arg = k =>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : ''; };
const OUT = process.argv[2], ROWS = arg('rows').split(',').filter(Boolean).map(s=> s.split(':')), BENCH = arg('bench');
const TW = ['recip', 'scale', 'nudge', 'nudgeM', 'nudge7', 'nudge7M', 'nudge5'], STRIP = new Set([...TW, 'startsVar', 'startsEsc']);
const files = v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin'))), byName = Object.fromEntries(files.map(f=> [f.name, f.d]));
const twinOf = (tag, t)=> tag === 'f0' ? `f0-${t}` : `${tag}+${t}`;
// a run's engine spec: its tag less f-/f0 and the twins' and the starts' options
const specOf = tag => tag.replace(/^f0(-.*)?$/, '').replace(/^f-/, '').split('+').filter(n=> n && !STRIP.has(n)).join(',');
const engines = new Map();
const engineOf = async tag =>{ const s = specOf(tag); if (!engines.has(s)) engines.set(s, await engine(s, path.join(OUT, 'engines'))); return engines.get(s); };
const ser = x => SERIES.findIndex(([, t])=> t(x.file));
// the local χ²ᵣ of each peak (μ ± 3 FWHM of its fitted component) of a fit (x a flat() entry, w its window): H₂, O₂, S310
async function localChi(tag, x, w){
  const { E, method } = await engineOf(tag), fit = E.fitDefaults(method.fit), { t, y } = finitePoints(byName[x.file], x.j);
  const P = E.windowProblem(t, y, method.windows[0], fit, w.excluded, w.p), tw = P.tw;
  const m = E.windowModelK(Float64Array.from(w.p), tw, P.tc, P.npk, P.ng, P.nb, true, undefined, P.kinds, P.triD);
  return [0, 1, 2].map(k =>{
    const c = m.comp[k];
    let ia = 0; for (let i = 1; i < c.length; i++) if (c[i] > c[ia]) ia = i;
    const half = c[ia]/2, cross = dir =>{ let i = ia; while (i + dir >= 0 && i + dir < c.length && c[i + dir] > half) i += dir; const j = Math.min(Math.max(i + dir, 0), c.length - 1); return c[i] === c[j] ? tw[i] : tw[i] + (tw[j] - tw[i])*(c[i] - half)/(c[i] - c[j]); };
    const fwhm = cross(1) - cross(-1), lo = tw[ia] - 3*fwhm, hi = tw[ia] + 3*fwhm;
    let q = 0, n = 0;
    for (let i = 0; i < tw.length; i++) if (tw[i] >= lo && tw[i] <= hi){ q += ((P.yw[i] - m.total[i])/w.noise)**2; n++; }
    return n ? q/n : NaN;
  });
}
// the free parameters a window of a run's model (its first fit's problem: the vector less the slots held)
async function paramsOf(tag, x, w){
  const { E, method } = await engineOf(tag), fit = E.fitDefaults(method.fit), { t, y } = finitePoints(byName[x.file], x.j);
  const P = E.windowProblem(t, y, method.windows[0], fit, w.excluded, w.p);
  return P.nPar - P.fixed.flat().filter(v=> v !== undefined).length;
}
// the bench: spec → [all, run files]
const bench = {};
if (BENCH) for (const l of fs.readFileSync(BENCH, 'utf8').split('\n')){ const m = l.match(/^\| (.+?) \| [\d.]+ s \| ×([\d.]+) \[[^\]]*\] \| ×([\d.]+) \|/); if (m) bench[m[1] === 'the engine' ? '' : m[1]] = [m[2], m[3]]; }
const R0 = flat(load(OUT, 'f0')), N = R0.length;
const std = R0.map(x=> ser(x) === 2), H2S = R0.map((x, i)=> std[i] && x.w && x.w.peaks[0].area > 10000), O2S = R0.map((x, i)=> std[i] && x.w && x.w.peaks[1].area > 1000);
const okRun = (i, k)=> !std[i] && R0[i].w && Math.abs(R0[i].w.peaks[k].area) >= 10*R0[i].w.peaks[k].sd;
// the best known: the lowest χ²ᵣ on each chromatogram over every free-fit run in OUT
const best = new Array(N).fill(null);
for (const f of fs.readdirSync(OUT).filter(f=> /^f(0|-).*\.bin$/.test(f))){
  const tag = f.slice(0, -4);
  flat(load(OUT, tag)).forEach((x, i)=>{ if (x.w && x.w.p && Number.isFinite(x.w.chi2r) && (!best[i] || x.w.chi2r < best[i].w.chi2r)) best[i] = { tag, x, w: x.w }; });
}
const pct = (w, i, k)=> 100*(w.peaks[k].area/R0[i].w.peaks[k].area - 1);
const range = a => `${e(med(a), 3)} [${e(Math.min(...a), 3)}, ${e(Math.max(...a), 3)}]`;
async function rowOf(label, fits, tag){
  const I = [...Array(N).keys()].filter(i=> fits[i] && fits[i].w && fits[i].w.p);
  const local = new Map();
  for (const i of I) local.set(i, await localChi(fits[i].tag || tag, fits[i].x || fits[i], fits[i].w));
  const stdCell = (S, k)=>{ const J = I.filter(i=> S[i]), c = J.map(i=> fits[i].w.chi2r); return `${e(med(c), 2)}, ${e(Math.max(...c), 2)} | ${range(J.map(i=> pct(fits[i].w, i, k)))}`; };
  const runCell = k => [0, 1].map(s=>{ const J = I.filter(i=> ser(R0[i]) === s && okRun(i, k)); return `${e(med(J.map(i=> local.get(i)[k])), 2)}; ${e(med(J.map(i=> pct(fits[i].w, i, k))), 3)}`; }).join(' / ');
  // S310: the runs, then the standards; its negative areas before the rebound
  const s310 = [false, true].map(st=>{
    const J = I.filter(i=> std[i] === st), K = J.filter(i=> R0[i].w.peaks[2].area >= 10*R0[i].w.peaks[2].sd);
    const neg = J.filter(i=>{ const d = fits[i].w.diag || {}; return d.s310Rebound || fits[i].w.peaks[2].area < 0; }).length;
    return `${e(med(J.map(i=> local.get(i)[2])), 2)}; ${range(K.map(i=> pct(fits[i].w, i, 2)))}; ${neg}`;
  }).join(' / ');
  let frag = '—', time = '—', np = '—';
  if (tag) np = await paramsOf(tag, fits[I[0]], fits[I[0]].w);
  // the fragile fits where the run's seven twins are in OUT
  if (tag && TW.every(t=> fs.existsSync(path.join(OUT, `${twinOf(tag, t)}.bin`)))){
    const T = TW.map(t=> flat(load(OUT, twinOf(tag, t))));
    // a peak's worst move under the twins: its area against its sd, its sd against itself
    const worst = (i, k)=> Math.max(...T.map(t=>{ const a = fits[i].w.peaks[k], b = t[i].w && t[i].w.p ? t[i].w.peaks[k] : null; return !b || !(a.sd > 0) ? 0 : Math.max(Math.abs(b.area - a.area)/a.sd, Math.abs(b.sd - a.sd)/a.sd); }));
    const count = (sel, k)=>{ const W = I.filter(sel).map(i=> worst(i, k)).filter(v=> v > 0.1); return `${W.length} (${W.filter(v=> v >= 1).length})`; };
    frag = [count(i=> H2S[i], 0), count(i=> O2S[i], 1), count(i=> !std[i], 0), count(i=> !std[i], 1), count(()=> true, 2)].join(' / ');
  }
  const b = tag && bench[specOf(tag)];
  if (b) time = `×${b[0]}, ×${b[1]}`;
  return `| ${label} | ${np} | ${time} | ${stdCell(H2S, 0)} | ${stdCell(O2S, 1)} | ${runCell(0)} | ${runCell(1)} | ${s310} | ${frag} |`;
}
console.log('| configuration | parameters a window | time: all, run files | H₂ standards: χ²ᵣ median, max | H₂ standards: ΔA % median [range] | O₂ standards: χ²ᵣ median, max | O₂ standards: ΔA % | H₂ runs, A / B: local χ²ᵣ; ΔA % | O₂ runs, A / B: local χ²ᵣ; ΔA % | S310, runs / standards: local χ²ᵣ; ΔA % median [range]; negative before the rebound | fragile: H₂ standards / O₂ standards / run H₂ / run O₂ / S310 |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const [label, tag] of ROWS) console.log(await rowOf(label, flat(load(OUT, tag)), tag));
console.log(await rowOf('best known minimum', best, null));
const by = {};
best.forEach(b=>{ if (b) by[b.tag.replace(/[-+](recip|scale|nudge\w*|startsVar)$/, '')] = (by[b.tag.replace(/[-+](recip|scale|nudge\w*|startsVar)$/, '')] || 0) + 1; });
console.log(`\nThe best known minimum, by the run that reached it (its twins and varied starts with it): ${Object.entries(by).sort((a, b)=> b[1] - a[1]).map(([t, n])=> `${t} ${n}`).join(', ')}`);
