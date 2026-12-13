/* Accuracy on synthetic data (shape.md): chromatograms made from a generator model's fits, with a
   known area of H₂ or O₂ and synthetic noise, fitted by each model.
     node synth.mjs OUT --fit=MODEL --gens=GEN,… [--per=2] [--reps=6] [--tag=T]   (writes OUT/synth-MODEL[-T].json)
     node synth.mjs OUT --report --fits=MODEL,…
   A generator's fit of a chromatogram (its best on the engine's points: today's model at the best
   known minimum, another model at its own best over its runs in OUT, as shape.mjs takes it) gives the
   window's noiseless model; the gas's peak is set to a known area (0, the blank; 3 and 10 times its
   sd in that fit; its fitted area) and noise is added: white noise through the moving average
   1, 1.4, 1.0, 0.3 (the detector's correlations about 0.77, 0.35, 0.07 at one to three points),
   scaled so that its differences' spread is the real residuals'. Each is fitted by fitPeaks (the
   free fit) of the model MODEL. --per chromatograms a file, --reps noises each.
   The report: per generator, model and gas, the area's bias and RMSE (in the fit's sd, and in % at
   the fitted level), the threshold T (the 95th percentile of the blanks' areas, as the app's
   verdict) and the detection rate at 3 and 10 sd and at the fitted level.
   The null mode (plug.md), the noise fits' consistency with the chromatogram's own fit:
     node synth.mjs OUT --null --fit=MODEL --gens=GEN,… [--per=2] [--reps=10] [--pieces=4] [--tag=T]   (OUT/null-MODEL[-T].json)
     node synth.mjs OUT --null-report --fits=MODEL,…
   each gas absent (area 0), --reps blanks a chromatogram fitted as the chromatogram is (the generic
   start); from each blank's fit, --pieces noise fits as the app makes them (the fit less the gas's
   peak, plus a piece of fresh synthetic noise less its mean), each from the generic start (cold)
   and from the blank's fit with the gas's peak from the generic start (warm, fit-core's warmNoise),
   on the same pieces. The report: the false rate of the blanks at the threshold of the cold and of
   the warm noise areas (T as the app's verdict, over each chromatogram's pooled pieces), the ratio
   of the two T, and how often a KS test tells the warm areas from the cold. Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { load, flat, costUnder, bestKnown, todayRuns, finitePoints, e, med, quant, mean, ks } from './lib.mjs';
import { engine } from './engine.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = process.argv[2], LEVELS = ['blank', '3 sd', '10 sd', 'fitted'], GAS = [['H₂', 0], ['O₂', 1]];
const MA = [1, 1.4, 1.0, 0.3];
// a deterministic generator of normal deviates (an LCG and Box–Muller), seeded by a number
const normal = seed =>{ let s = seed >>> 0 || 1; const u = ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return (s + 0.5)/4294967296; }; return ()=> Math.sqrt(-2*Math.log(u()))*Math.cos(2*Math.PI*u()); };
const diffSd = a =>{ let q = 0; for (let i = 1; i < a.length; i++) q += (a[i] - a[i - 1])**2; return Math.sqrt(q/(a.length - 1)); };

if (process.argv.includes('--report')){
  const fits = arg('fits', '').split(',');
  console.log('# Synthetic chromatograms: each generator\'s shape, a known area, synthetic noise, fitted by each model\n');
  console.log('| generator | fitted by | gas | n a level | bias at 10 sd, fitted (in sd) | RMSE at 10 sd, fitted (in sd) | bias at the fitted level (%) | T (in sd) | detected at 3 sd, 10 sd |');
  console.log('|---|---|---|---:|---:|---:|---:|---:|---:|');
  const all = fits.map(m=> fs.readdirSync(OUT).filter(f=> f === `synth-${m}.json` || (f.startsWith(`synth-${m}-`) && f.endsWith('.json'))).flatMap(f=> JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8'))));
  const gens = [...new Set(all.flatMap(r=> r.map(v=> v.gen)))];
  for (const g of gens) for (const [mi, m] of fits.entries()) for (const [gname, k] of GAS){
    const R = all[mi].filter(v=> v.gen === g && v.k === k), at = L => R.filter(v=> v.level === L);
    const z = L => at(L).map(v=> (v.area - v.truth)/v.sd), T = quant(at('blank').map(v=> v.area/v.sd), 0.95);
    const det = L => at(L).filter(v=> v.area/v.sd > T).length/at(L).length;
    const rms = a => Math.sqrt(mean(a.map(v=> v*v)));
    console.log(`| ${g} | ${m} | ${gname} | ${at('blank').length} | ${e(mean(z('10 sd')))}, ${e(mean(z('fitted')))} | ${e(rms(z('10 sd')))}, ${e(rms(z('fitted')))} | ${e(100*med(at('fitted').map(v=> v.area/v.truth - 1)), 3)} | ${e(T)} | ${e(100*det('3 sd'), 0)} %, ${e(100*det('10 sd'), 0)} % |`);
  }
  process.exit(0);
}

// the app's verdict: T the k-th largest of N noise areas, k = max(1, ⌊(N + 1)/20⌋), never below 0
const verdictT = a =>{ const s = a.filter(Number.isFinite).sort((p, q)=> q - p); return Math.max(0, s[Math.max(1, Math.floor((s.length + 1)/20)) - 1]); };
if (process.argv.includes('--null-report')){
  console.log('# The noise fits\' consistency: synthetic blanks fitted cold, their noise fits cold and warm on the same pieces\n');
  console.log('| fitted by | gas | chromatograms × blanks | false rate at T: cold noise fits, warm | T warm / T cold: median [min, max] | KS p < 0.05 (warm against cold, a chromatogram\'s pieces) | warm − cold: \\|Δ\\| > 0.1 of the noise RMS |');
  console.log('|---|---|---:|---:|---:|---:|---:|');
  for (const m of arg('fits', '').split(',')){
    const R = fs.readdirSync(OUT).filter(f=> f === `null-${m}.json` || (f.startsWith(`null-${m}-`) && f.endsWith('.json'))).flatMap(f=> JSON.parse(fs.readFileSync(path.join(OUT, f), 'utf8')));
    for (const [gname, k] of GAS){
      const X = R.filter(v=> v.k === k), fr = key => X.reduce((s, v)=>{ const T = verdictT(v[key]); return s + v.blank.filter(a=> a > T).length; }, 0)/X.reduce((s, v)=> s + v.blank.length, 0);
      const rat = X.map(v=> verdictT(v.warm)/verdictT(v.cold)).filter(Number.isFinite), far = X.flatMap(v=>{ const s = Math.sqrt(mean(v.cold.map(a=> a*a))); return v.warm.map((a, q)=> Math.abs(a - v.cold[q]) > 0.1*s); });
      console.log(`| ${m} | ${gname} | ${X.length} × ${X.length ? X[0].blank.length : 0} | ${e(100*fr('cold'), 1)} %, ${e(100*fr('warm'), 1)} % | ×${e(med(rat))} [${e(Math.min(...rat))}, ${e(Math.max(...rat))}] | ${X.filter(v=> ks(v.warm, v.cold).p < 0.05).length} of ${X.length} | ${e(100*mean(far.map(Number)), 1)} % |`);
    }
  }
  process.exit(0);
}
const MODEL = arg('fit'), GENS = arg('gens', 'mix').split(','), per = Number(arg('per', 2)), reps = Number(arg('reps', 6));
const files = v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin'))), byName = Object.fromEntries(files.map(f=> [f.name, f.d]));
const { E: E0, method: M0 } = await engine('', path.join(OUT, 'engines'));
const cost0 = costUnder(E0, M0, files);
const base = flat(load(OUT, 'f0'));
// each generator's fit of chromatogram i on the engine's points
const genFit = {};
for (const g of GENS){
  if (g === 'mix'){
    const B = bestKnown(OUT, todayRuns(OUT), cost0);
    genFit[g] = i => B.of(i, base[i].w).w;
  } else {
    const tags = fs.readdirSync(OUT).filter(f=> f.startsWith(`f-${g}+`) || f === `f-${g}.bin`).map(f=> f.slice(0, -4)).filter(t=> t === `f-${g}` || /^\+(startsVar|recip|scale|nudge\w*)$/.test(t.slice(`f-${g}`.length)));
    const best = new Map();
    for (const tag of tags) flat(load(OUT, tag)).forEach((x, i)=>{ if (x.w && x.w.p && JSON.stringify(x.w.excluded) === JSON.stringify(base[i].w && base[i].w.excluded) && (!best.has(i) || x.w.cost < best.get(i).cost)) best.set(i, x.w); });
    genFit[g] = i => best.get(i);
  }
}
const GE = {};
for (const g of GENS) GE[g] = await engine(g === 'mix' ? '' : g.replace(/\+/g, ','), path.join(OUT, 'engines'));
const FE = await engine(MODEL === 'mix' ? '' : MODEL.replace(/\+/g, ','), path.join(OUT, 'engines'));
const fitF = FE.E.fitDefaults(FE.method.fit), win = FE.method.windows[0];
// the chromatograms: per of each file, spread over it
const pick = [];
for (const name of [...new Set(base.map(x=> x.file))]){ const I = base.map((x, i)=> i).filter(i=> base[i].file === name && base[i].w && base[i].w.p); for (let q = 0; q < Math.min(per, I.length); q++) pick.push(I[Math.floor((q + 0.5)*I.length/Math.min(per, I.length))]); }
const out = [];
const nullMode = process.argv.includes('--null'), pieces = Number(arg('pieces', 4)), nullReps = Number(arg('reps', 10));
// N points of synthetic noise (the detector's moving average of white noise), its differences' spread target, seeded; demean: less its mean (a noise fit's piece)
const noiseOf = (N, seed, target, demean)=>{
  const z = normal(seed), white = Array.from({ length: N + 3 }, z), v = Float64Array.from({ length: N }, (_, q)=> MA.reduce((s, b, l)=> s + b*white[q + 3 - l], 0));
  const sc = target/diffSd(v), m = demean ? mean(Array.from(v)) : 0;
  return v.map(x=> sc*(x - m));
};
for (const g of GENS){
  const { E, method } = GE[g], fitG = E.fitDefaults(method.fit);
  for (const i of pick){
    const w = genFit[g](i);
    if (!w) continue;
    const x = base[i], { t, y } = finitePoints(byName[x.file], x.j), P = E.windowProblem(t, y, method.windows[0], fitG, w.excluded, w.p);
    const { tw, tc, npk, ng, nb, kinds, triD } = P, N = tw.length;
    const m0 = E.windowModelK(Float64Array.from(w.p), tw, tc, npk, ng, nb, true, undefined, kinds, triD);
    const res = Float64Array.from(P.yw, (v, q)=> v - m0.total[q]), target = diffSd(res);
    if (nullMode){
      const fk = FE.E.kindsOf(win.peaks, fitF.x || {});
      for (const [, k] of GAS){
        const others = Float64Array.from(m0.total, (v, q)=> v - m0.comp[k][q]), rec = { gen: g, i, k, blank: [], warm: [], cold: [] };
        for (let r = 0; r < nullReps; r++){
          const z = noiseOf(N, 1e6*i + 1e4*k + r + 11, target, false), ys = Float64Array.from(others, (v, q)=> v + z[q]);
          let f;
          FE.E.FIT_STATS.ctx = 'free';
          try { f = FE.E.fitPeaks(tw, ys, win, fitF); } catch(err){ continue; }
          rec.blank.push(f.areas[k]);
          const { base: b0, comp } = FE.E.windowModelK(Float64Array.from(f.p), tw, f.tc, npk, ng, nb, true, undefined, fk, triD);
          const bg = Float64Array.from(b0, (v, q)=> comp.reduce((s, c, u)=> u === k ? s : s + c[q], v));
          FE.E.FIT_STATS.ctx = 'noise';
          for (let u = 0; u < pieces; u++){
            const zn = noiseOf(N, 7e6 + 1e6*i + 1e4*k + 100*r + u, target, true), yn = Float64Array.from(bg, (v, q)=> v + zn[q]);
            const one = start =>{ try { return FE.E.fitPeaks(tw, yn, win, fitF, start).areas[k]; } catch(err){ return NaN; } };
            rec.cold.push(one(null)); rec.warm.push(one(Object.assign(Float64Array.from(f.p), { fresh: [k] })));
          }
        }
        out.push(rec);
      }
      continue;
    }
    for (const [, k] of GAS){
      const unit = Float64Array.from(m0.comp[k], v=> v/w.p[8*k]), others = Float64Array.from(m0.total, (v, q)=> v - m0.comp[k][q]), sd = w.peaks[k].sd;
      for (const level of LEVELS){
        const truth = level === 'blank' ? 0 : level === '3 sd' ? 3*sd : level === '10 sd' ? 10*sd : w.p[8*k];
        for (let r = 0; r < reps; r++){
          const z = normal(1e6*i + 1e4*k + 100*LEVELS.indexOf(level) + r + 7), white = Array.from({ length: N + 3 }, z);
          const noise = Float64Array.from({ length: N }, (_, q)=> MA.reduce((s, b, l)=> s + b*white[q + 3 - l], 0)), sc = target/diffSd(noise);
          const ys = Float64Array.from(others, (v, q)=> v + truth*unit[q] + sc*noise[q]);
          try { const f = FE.E.fitPeaks(tw, ys, win, fitF); out.push({ gen: g, i, k, level, truth, area: f.areas[k], sd: f.sd[k] || sd }); }
          catch(err){ /* a failed fit: left out */ }
        }
      }
    }
  }
}
const name = `${nullMode ? 'null' : 'synth'}-${MODEL}${arg('tag') ? `-${arg('tag')}` : ''}`;
fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(out));
console.log(`${name}: ${out.length} fits`);
