/* Bias, power and the false rate on synthetic chromatograms, each start rule against the engine's:
     node synth.mjs OUT --specs=";cs" [--per=2] [--reps=6] [--blanks=10] [--pieces=4] [--split2=REGEX]
   The generator, as gc-fragile's synth.mjs: a chromatogram's fit at its best known minimum (the
   lowest cost of any free-fit run in OUT on the engine's points) gives the window's noiseless model;
   the gas's peak is set to a known area (0, the blank; 3 and 10 times its sd in that fit; its fitted
   area) and noise is added: white noise through the detector's moving average 1, 1.4, 1, 0.3,
   scaled so that its differences' spread is the real residuals'. --per chromatograms a file. Every
   rule (an engine of engine.mjs: the empty spec the engine) fits the same synthetic data:
   - accuracy: --reps noises a level; the area's bias and RMSE in its sd (at 10 sd and at the fitted
     level) and in % (fitted); T the 95th percentile of the blanks' areas; detected at 3 and 10 sd;
   - the false rate, as the app decides: --blanks blanks a chromatogram (the gas absent), each fitted
     free; from each blank's fit, --pieces noise fits (the fit less the gas's peak, plus a piece of
     fresh noise less its mean), fitted as the blank was; T the app's (the k-th largest of a
     chromatogram's pooled noise areas); the blanks above it (5 % expected), and T against the
     engine's on the same pieces; and the false rate by series (series.mjs).
   --split2: the files run at a split of 2:1, for a spec that holds a time scale from the GC method
   (gc-fragile's vf options; run.mjs's --split2).
   Writes nothing; prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { load, flat, costUnder, bestKnown, todayRuns, finitePoints, e, med, quant, mean } from '../../gc-fragile/scripts/lib.mjs';
import { engine } from './engine.mjs';
import { SERIES } from './series.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = process.argv[2], SPECS = arg('specs', ';cs').split(';'), per = Number(arg('per', 2)), reps = Number(arg('reps', 6));
const blanks = Number(arg('blanks', 10)), pieces = Number(arg('pieces', 4)), re2 = new RegExp(arg('split2', '^$'));
const LEVELS = ['blank', '3 sd', '10 sd', 'fitted'], GAS = [['H₂', 0], ['O₂', 1]], MA = [1, 1.4, 1.0, 0.3];
const files = v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin'))), byName = Object.fromEntries(files.map(f=> [f.name, f.d]));
const engines = [];
for (const s of SPECS) engines.push(await engine(s, path.join(OUT, 'engines')));
const { E: E0, method: M0 } = engines[0], win = M0.windows[0];
const base = flat(load(OUT, 'f0')), B = bestKnown(OUT, todayRuns(OUT), costUnder(E0, M0, files));
// a deterministic generator of normal deviates (an LCG and Box–Muller), seeded by a number
const normal = seed =>{ let s = seed >>> 0 || 1; const u = ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; }; return ()=> Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u()); };
const diffSd = a =>{ let q = 0; for (let i = 1; i < a.length; i++) q += (a[i] - a[i - 1])**2; return Math.sqrt(q/(a.length - 1)); };
// N points of the detector's noise, its differences' spread target, seeded; demean: less its mean
const noiseOf = (N, seed, target, demean)=>{
  const z = normal(seed), white = Array.from({ length: N + 3 }, z), v = Float64Array.from({ length: N }, (_, q)=> MA.reduce((s, b, l)=> s + b*white[q + 3 - l], 0));
  const sc = target/diffSd(v), m = demean ? mean(Array.from(v)) : 0;
  return v.map(x=> sc*(x - m));
};
const verdictT = a =>{ const s = a.filter(Number.isFinite).sort((p, q)=> q - p); return Math.max(0, s[Math.max(1, Math.floor((s.length + 1)/20)) - 1]); };
// a fit by rule s, in the caller's context (fit-core's FIT_STATS.ctx: 'free' or 'noise', for the options that tell them apart)
const fitOf = (s, tw, y, ctx = 'free')=>{ const { E, method } = engines[s]; E.FIT_STATS.ctx = ctx; try { return E.fitPeaks(tw, y, method.windows[0], E.fitDefaults(method.fit)); } catch(err){ return null; } };
const pick = [];
for (const name of [...new Set(base.map(x=> x.file))]){
  const I = base.map((x, i)=> i).filter(i=> base[i].file === name && base[i].w && base[i].w.p), n = Math.min(per, I.length);
  for (let q = 0; q < n; q++) pick.push(I[Math.floor((q + 0.5)*I.length/n)]);
}
const acc = engines.map(()=> []), nul = engines.map(()=> []);
for (const i of pick){
  const x = base[i], w = B.of(i, x.w).w, { t, y } = finitePoints(byName[x.file], x.j), fit0 = E0.fitDefaults(M0.fit);
  for (const en of engines) if (en.method.fit.x.vf) en.method.fit.x.vf.split = re2.test(x.file) ? 2 : 1;
  const P = E0.windowProblem(t, y, win, fit0, w.excluded, w.p), { tw, tc, npk, ng, nb } = P, N = tw.length;
  const m0 = E0.windowModelK(Float64Array.from(w.p), tw, tc, npk, ng, nb, true, undefined, P.kinds, P.triD);
  const target = diffSd(Float64Array.from(P.yw, (v, q)=> v - m0.total[q]));
  for (const [, k] of GAS){
    const unit = Float64Array.from(m0.comp[k], v=> v/w.p[8*k]), others = Float64Array.from(m0.total, (v, q)=> v - m0.comp[k][q]), sd = w.peaks[k].sd;
    for (const level of LEVELS){
      const truth = level === 'blank' ? 0 : level === '3 sd' ? 3*sd : level === '10 sd' ? 10*sd : w.p[8*k];
      for (let r = 0; r < reps; r++){
        const z = noiseOf(N, 1e6*i + 1e4*k + 100*LEVELS.indexOf(level) + r + 7, target, false), ys = Float64Array.from(others, (v, q)=> v + truth*unit[q] + z[q]);
        engines.forEach((_, s)=>{ const f = fitOf(s, tw, ys); if (f) acc[s].push({ k, level, truth, area: f.areas[k], sd: f.sd[k] || sd }); });
      }
    }
    for (let r = 0; r < blanks; r++){
      const z = noiseOf(N, 1e6*i + 1e4*k + r + 11, target, false), ys = Float64Array.from(others, (v, q)=> v + z[q]);
      engines.forEach(({ E }, s)=>{
        const f = fitOf(s, tw, ys);
        if (!f) return;
        const { base: b0, comp } = E.windowModelK(Float64Array.from(f.p), tw, f.tc, npk, ng, nb, true, undefined, P.kinds, P.triD);
        const bg = Float64Array.from(b0, (v, q)=> comp.reduce((a, c, u)=> u === k ? a : a + c[q], v));
        const noise = Array.from({ length: pieces }, (_, u)=>{ const zn = noiseOf(N, 7e6 + 1e6*i + 1e4*k + 100*r + u, target, true), g = fitOf(s, tw, Float64Array.from(bg, (v, q)=> v + zn[q]), 'noise'); return g ? g.areas[k] : NaN; });
        const rec = nul[s].find(v=> v.i === i && v.k === k) || nul[s][nul[s].push({ i, k, blank: [], noise: [] }) - 1];
        rec.blank.push(f.areas[k]); rec.noise.push(...noise);
      });
    }
  }
}
console.log(`# Synthetic chromatograms (${pick.length}, ${per} a file): bias, power and the false rate by start rule\n`);
console.log('| rule | gas | bias at 10 sd, fitted (in sd) | RMSE at 10 sd, fitted (in sd) | bias at the fitted level (%) | T (in sd) | detected at 3 sd, 10 sd | false rate at the app\'s T (blanks) | T / the engine\'s: median [min, max] |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|');
engines.forEach((en, s)=> GAS.forEach(([G, k])=>{
  const R = acc[s].filter(v=> v.k === k), at = L => R.filter(v=> v.level === L), z = L => at(L).map(v=> (v.area - v.truth)/v.sd);
  const T = quant(at('blank').map(v=> v.area/v.sd), 0.95), det = L => at(L).filter(v=> v.area/v.sd > T).length/at(L).length, rms = a => Math.sqrt(mean(a.map(v=> v*v)));
  const X = nul[s].filter(v=> v.k === k), fr = X.reduce((q, v)=>{ const t = verdictT(v.noise); return q + v.blank.filter(a=> a > t).length; }, 0)/X.reduce((q, v)=> q + v.blank.length, 0);
  const ratio = X.map(v=>{ const r0 = nul[0].find(u=> u.i === v.i && u.k === k); return verdictT(v.noise)/verdictT(r0.noise); }).filter(Number.isFinite);
  console.log(`| ${en.spec || 'the engine'} | ${G} | ${e(mean(z('10 sd')))}, ${e(mean(z('fitted')))} | ${e(rms(z('10 sd')))}, ${e(rms(z('fitted')))} | ${e(100*med(at('fitted').map(v=> v.area/v.truth - 1)), 3)} | ${e(T)} | ${e(100*det('3 sd'), 0)} %, ${e(100*det('10 sd'), 0)} % | ${e(100*fr, 1)} % | ×${e(med(ratio), 3)} [${e(Math.min(...ratio))}, ${e(Math.max(...ratio))}] |`);
}));
console.log('\n| rule | gas | false rate at the app\'s T, by series: ' + SERIES.map(([n])=> n.split(' ')[0]).join(', ') + ' (blanks) |\n|---|---|---:|');
engines.forEach((en, s)=> GAS.forEach(([G, k])=>{
  const cells = SERIES.map(([, inS])=>{ const X = nul[s].filter(v=> v.k === k && inS(base[v.i].file)), n = X.reduce((q, v)=> q + v.blank.length, 0); return `${e(100*X.reduce((q, v)=>{ const t = verdictT(v.noise); return q + v.blank.filter(a=> a > t).length; }, 0)/n, 1)} % (${n})`; });
  console.log(`| ${en.spec || 'the engine'} | ${G} | ${cells.join(', ')} |`);
}));
