/* The physical constant under the pulse (pulse.md §4): with every peak fitted free, which pulse or
   tail parameter stays the same across runs, peaks, amounts and run order, in seconds or in units of
   σ?
     node constant.mjs OUT --models=plugr+limR,ptri,psaw,…
   Each model at its own best (the lowest cost of OUT/f-M.bin, its twins and its varied starts on the
   same points), the peaks with area ≥ 10 sd. For each length of the pulse and the tails (σ itself, the
   pulse's width, τ1, τ2 − τ1), in seconds and in σ units, and each dimensionless shape parameter:
   - by peak (H₂, O₂, S310; the runs): the median and the dispersion, 1.4826 × the MAD of its log
     (of its value for a dimensionless one), and the CV across a run file's injections (median over
     the files);
   - same for every peak: the within-chromatogram ratio O₂/H₂ and S310/O₂, median [25 %, 75 %];
   - its trends: Spearman ρ with the run order (the injection's index, by run file, median [min, max]
     over the files), with the amount (the peak's area: by run file, median; in the O₂ standards,
     O₂'s 1 400 to 96 000), and the peaks' medians against their retention times.
   Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import { load, flat, e, med, quant } from './lib.mjs';

const arg = k =>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3).split(',').filter(Boolean) : []; };
const OUT = process.argv[2], MODELS = arg('models');
const has = tag => fs.existsSync(path.join(OUT, `${tag}.bin`));
const TW = ['recip', 'scale', 'nudge', 'nudgeM', 'nudge7', 'nudge7M', 'nudge5', 'startsVar'];
// a model's own best fit of each chromatogram (the same points as its single run)
function ownBest(M){
  const R = flat(load(OUT, `f-${M}`)), key = w => JSON.stringify([w.spikes, w.excluded]);
  for (const t of TW.map(t=> `f-${M}+${t}`).filter(has)) flat(load(OUT, t)).forEach((x, i)=>{ const b = R[i]; if (x.w && x.w.p && b.w && key(x.w) === key(b.w) && x.w.cost < b.w.cost) R[i] = { ...b, w: x.w }; });
  return R;
}
// a model's parameters: [name, value in seconds (a length) or as it is, a length?]
const kindOf = M => M.split('+')[0];
function params(M){
  const k0 = kindOf(M), abs = k0 === 'plugs' || k0 === 'plugsf', L = (p, o, j)=> Math.exp(p[o + j]) * (abs ? 1 : Math.exp(p[o + 2]));
  const width = { plugs: 'T', plugsf: 'T', plugr: 'T', ptri: 'W', psaw: 'W', ptrap: 'W', pdexp: 'τr' }[k0];
  const shape = { plugs: 'κ', plugsf: 'κ', plugr: 'κ', psaw: 'ρ', ptrap: 'φ' }[k0];
  return [['σ', (p, o)=> Math.exp(p[o + 2]), true], ...(width ? [[width, (p, o)=> L(p, o, 3), true]] : []), ['τ1', (p, o)=> L(p, o, 5), true],
    ['τ2 − τ1', (p, o)=> L(p, o, 6), true], ...(shape ? [[shape, (p, o)=> p[o + 4], false]] : []), ['w2', (p, o)=> p[o + 7], false]];
}
const rank = a =>{ const o = a.map((v, i)=> [v, i]).sort((x, y)=> x[0] - y[0]), r = new Array(a.length); o.forEach(([, i], k)=>{ r[i] = k; }); return r; };
const rho = (a, b)=>{ if (a.length < 5) return NaN; const ra = rank(a), rb = rank(b), m = (a.length - 1)/2; let sab = 0, sa = 0, sb = 0; ra.forEach((v, i)=>{ sab += (v - m)*(rb[i] - m); sa += (v - m)**2; sb += (rb[i] - m)**2; }); return sab/Math.sqrt(sa*sb); };
const disp = a =>{ const m = med(a); return 1.4826*med(a.map(v=> Math.abs(v - m))); };
const r3 = (a, b, c)=> `${e(a)} [${e(b)}, ${e(c)}]`;

console.log('# The pulse\'s parameters across runs, peaks, amounts and run order (each model at its own best)\n');
console.log('| model | parameter | units | H₂: median, dispersion | O₂ | S310 | CV within a run file (H₂, O₂, S310) | O₂/H₂ in a chromatogram | S310/O₂ | ρ with run order: H₂, O₂ (median over the files) | ρ with the amount: H₂, O₂ (runs); O₂ (O₂ standards) |');
console.log('|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const M of MODELS){
  if (!has(`f-${M}`)) continue;
  const R = ownBest(M), files = [...new Set(R.filter(x=> !x.std).map(x=> x.file))];
  const ok = (x, k)=> x.w && x.w.p && Math.abs(x.w.peaks[k].area) >= 10*x.w.peaks[k].sd;
  for (const [name, get, len] of params(M)) for (const units of len ? ['s', 'σ'] : ['']){
    if (name === 'σ' && units === 'σ') continue;
    const val = (x, k)=>{ const v = get(x.w.p, 8*k); return units === 'σ' ? v/Math.exp(x.w.p[8*k + 2]) : v; };
    const tr = v => len ? Math.log(v) : v, runs = R.filter(x=> !x.std);
    const byPeak = [0, 1, 2].map(k=>{ const v = runs.filter(x=> ok(x, k)).map(x=> val(x, k)); return `${e(med(v), 3)}, ${e(disp(v.map(tr)))}`; });
    const cv = [0, 1, 2].map(k=> e(med(files.map(f=>{ const v = runs.filter(x=> x.file === f && ok(x, k)).map(x=> val(x, k)); if (v.length < 5) return NaN; const m = v.reduce((s, q)=> s + q, 0)/v.length; return Math.sqrt(v.reduce((s, q)=> s + (q - m)**2, 0)/(v.length - 1))/Math.abs(m); }))));
    const ratio = (a, b)=>{ const v = runs.filter(x=> ok(x, a) && ok(x, b)).map(x=> len ? val(x, a)/val(x, b) : val(x, a) - val(x, b)); return r3(med(v), quant(v, 0.25), quant(v, 0.75)); };
    const order = k => e(med(files.map(f=>{ const X = runs.filter(x=> x.file === f && ok(x, k)); return rho(X.map(x=> x.j), X.map(x=> val(x, k))); })));
    const amount = k => e(med(files.map(f=>{ const X = runs.filter(x=> x.file === f && ok(x, k)); return rho(X.map(x=> x.w.peaks[k].area), X.map(x=> val(x, k))); })));
    const O2s = R.filter(x=> x.std && ok(x, 1) && x.w.peaks[1].area > 500);
    console.log(`| ${M} | ${name} | ${units || '—'} | ${byPeak.join(' | ')} | ${cv.join(', ')} | ${ratio(1, 0)} | ${ratio(2, 1)} | ${order(0)}, ${order(1)} | ${amount(0)}, ${amount(1)}; ${e(rho(O2s.map(x=> x.w.peaks[1].area), O2s.map(x=> val(x, 1))))} |`);
  }
}
console.log('\n(Dispersion: of the log for a length, so 0.1 is about 10 %; for κ, ρ, φ and w2 of the value. A ratio for a length, a difference for a dimensionless parameter.)');
