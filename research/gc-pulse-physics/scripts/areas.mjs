/* What the makeup does to the areas (README §2.5). The TCD responds to the concentration in the cell, so a peak's area
   is its moles over the cell's flow: 14 mL/min of the column + 5 of makeup in A, + 0 in B. The same moles in the cell
   give A ×14/19 = 0.737 of B's area; the gases, split 2:1 in A and 1:1 in B, ×2/3 more at the same %mol.
   - S310 (the system peak at ≈ 310 s, which does not pass the injector, README §1): its moles do not depend on the
     split, so its area A / B is the cell's dilution alone if it is a species passing the cell;
     and if it came with the sample's air, its area would follow O₂'s (Spearman ρ within each series);
   - the baseline step at ≈ 305 s (the fit's step: a flow or pressure change seen by the detector), beside it;
   - H₂ and O₂: area per %mol against the GC tables (row j the injection of chromatogram j; the app's reader), the
     peaks ≥ 20 sd; A's tables carry H₂ only, from the calibration of March.
   Medians by series and by file; A / B with its 95 % interval from a two-stage bootstrap (the files, then the
   chromatograms in each).
     node areas.mjs DATA OUT [--run=f0]
   Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import { readGc } from '../../../gc-model.js';
import { decodeText } from '../../../textdata.js';
import { load, flat, med, quant } from '../../gc-fragile/scripts/lib.mjs';
import { seriesOf, resample, lcg, fmt } from './lib.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [DATA, OUT] = process.argv.slice(2), RUN = arg('run', 'f0'), NB = 2000, rnd = lcg(20261214);
// each file's GC table (the raw file's name less _TCD, with or without the browser's " (1)"): { h2: [%mol], o2: [%mol] }
const tables = Object.fromEntries(fs.readdirSync(DATA).filter(f=> /\.csv$/i.test(f) && !/_TCD/i.test(f)).map(f=>{
  const t = readGc(decodeText(new Uint8Array(fs.readFileSync(path.join(DATA, f)))));
  return [f.replace(/ \(1\)\.csv$/i, '').replace(/\.csv$/i, ''), t && t.gas];
}));
const R = flat(load(OUT, RUN)).filter(x=> x.w && x.w.p);
const rank = a =>{ const o = a.map((v, i)=> [v, i]).sort((x, y)=> x[0] - y[0]), r = new Array(a.length); o.forEach(([, i], k)=>{ r[i] = k; }); return r; };
const rho = (a, b)=>{ const x = rank(a), y = rank(b), m = (a.length - 1)/2; let sxy = 0, sxx = 0, syy = 0; x.forEach((v, i)=>{ sxy += (v - m)*(y[i] - m); sxx += (v - m)**2; syy += (y[i] - m)**2; }); return sxy/Math.sqrt(sxx*syy); };
// one value per chromatogram (or null): S310's area (≥ 10 sd), the step's height, a gas's area per %mol (≥ 20 sd)
const QUANT = {
  "S310's area": x=> x.w.peaks[2].area >= 10*x.w.peaks[2].sd ? x.w.peaks[2].area : null,
  "the step's height at ≈ 305 s": x=> x.w.steps.length ? x.w.steps[0].h : null,
  ...Object.fromEntries([['H₂', 'h2', 0], ['O₂', 'o2', 1]].map(([g, key, k])=> [`${g}'s area per %mol`, x=>{
    const t = tables[x.file], c = t && t[key] && t[key].length === R.filter(y=> y.file === x.file).length ? t[key][x.j] : NaN, p = x.w.peaks[k];
    return c > 0 && p.area >= 20*p.sd ? p.area/c : null;
  }])),
};
const PRED = { "S310's area": '14/19 = 0.737 (a species in the cell); 1 (not diluted)', "the step's height at ≈ 305 s": '—',
  "H₂'s area per %mol": '2/3 × 14/19 = 0.491 (split and makeup); 2/3 (split alone)', "O₂'s area per %mol": '—' };
console.log(`run ${RUN}\n\n| quantity | A | B | standards | A / B | predicted A / B |\n|---|---:|---:|---:|---:|---|`);
const perFile = [];
for (const [label, f] of Object.entries(QUANT)){
  const by = [0, 1, 2].map(s=> R.filter(x=> seriesOf(x.file) === s).map(x=> ({ file: x.file, v: f(x) })).filter(o=> o.v !== null));
  const m = by.map(L=> L.length ? med(L.map(o=> o.v)) : NaN), d = m[0]/m[1];
  const draws = by[0].length && by[1].length ? Array.from({ length: NB }, ()=> med(resample(by[0], o=> o.file, rnd).map(o=> o.v))/med(resample(by[1], o=> o.file, rnd).map(o=> o.v))) : [];
  const p = v => Math.abs(v) >= 1000 ? fmt(v, 0) : fmt(v, 2);
  console.log(`| ${label} | ${p(m[0])} (n ${by[0].length}) | ${p(m[1])} (n ${by[1].length}) | ${by[2].length ? `${p(m[2])} (n ${by[2].length})` : '—'} | ${draws.length ? `${fmt(d)} [${fmt(quant(draws, 0.025))}, ${fmt(quant(draws, 0.975))}]` : '—'} | ${PRED[label]} |`);
  if (label === "S310's area" || label.startsWith('the step')) perFile.push([label, by.flat()]);
}
console.log('\nBy file (medians):\n\n| file | ' + perFile.map(([l])=> l).join(' | ') + ' |\n|---|' + '---:|'.repeat(perFile.length));
for (const file of [...new Set(R.map(x=> x.file))]) console.log(`| ${file} | ${perFile.map(([, L])=> fmt(med(L.filter(o=> o.file === file).map(o=> o.v)), 2)).join(' | ')} |`);
const s310 = R.filter(x=> x.w.peaks[2].area >= 10*x.w.peaks[2].sd);
console.log(`\nSpearman ρ of S310's area with O₂'s: ${['A', 'B'].map((l, s)=>{ const L = s310.filter(x=> seriesOf(x.file) === s); return `${l} ${fmt(rho(L.map(x=> x.w.peaks[2].area), L.map(x=> x.w.peaks[1].area)), 2)} (n ${L.length})`; }).join(', ')}`);
