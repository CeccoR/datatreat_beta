/* The population of R's free fits (engine.mjs's POP and starts-fast.part.js's POP_CLASS come from it):
     node pop.mjs DATA OUT [--split2=REGEX]
   every chromatogram's free fit by R, in this thread; for each series (A, B, the standards) and peak
   (H₂, O₂, S310) the median ± 1.4826 × MAD of each shape slot (internal units: ln σ, ln W/σ, u, lr1,
   lr2, w2, q0) over the peaks at least 20 × the noise in height, and the step's. Prints aggregates
   only. */
import path from 'node:path';
import { engine, REF } from './engine.mjs';
import { listFiles, readFile } from '../../gc-speed/scripts/lib.mjs';
import { arg } from '../../gc-p2d-speed/scripts/jobs.mjs';

const [DATA, OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--')), re2 = new RegExp(arg('split2', '^$'));
const en = await engine(REF, path.join(OUT, 'engines')), NP = 10, rows = [];
for (const f of listFiles(DATA).filter(f=> !f.std || /^CALS_filtrato$/i.test(f.name))){
  const d = readFile(DATA, f.file);
  if (d.error) continue;
  const m = structuredClone(en.method), ser = f.std ? 'standards' : re2.test(f.name) ? 'A' : 'B';
  m.fit.x.vf.split = re2.test(f.name) ? 2 : 1;
  for (const y of d.cols){ const w = en.E.integrateChromatogram(d.t, y, m, null).windows[0]; if (w.p) rows.push({ ser, w }); }
}
const med = a => a.slice().sort((x, y)=> x - y)[a.length >> 1], mad = a =>{ const m = med(a); return 1.4826*med(a.map(v=> Math.abs(v - m))); };
const cell = v => `${med(v).toFixed(3)} ± ${mad(v).toFixed(3)}`, NAMES = ['ln σ', 'ln W/σ', 'u', 'lr1', 'lr2', 'w2', 'q0'];
console.log(`${rows.length} free fits\n\n| series, peak | n | ${NAMES.join(' | ')} |\n|---|---:|${NAMES.map(()=> '---:').join('|')}|`);
for (const ser of ['A', 'B', 'standards']) ['H₂', 'O₂', 'S310'].forEach((name, k)=>{
  const W = rows.filter(r=> r.ser === ser).map(r=> r.w).filter(w=> Math.abs(w.p[NP*k]) >= 20*w.noise*Math.exp(w.p[NP*k + 2])*Math.sqrt(2*Math.PI));
  if (W.length) console.log(`| ${ser}, ${name} | ${W.length} | ${NAMES.map((_, i)=> cell(W.map(w=> w.p[NP*k + 2 + i]))).join(' | ')} |`);
});
console.log('\n| series | the step: h | t0 | ln width |\n|---|---:|---:|---:|');
for (const ser of ['A', 'B', 'standards']){ const W = rows.filter(r=> r.ser === ser).map(r=> r.w), o = 3*NP; console.log(`| ${ser} | ${[0, 1, 2].map(i=> cell(W.map(w=> w.p[o + i]))).join(' | ')} |`); }
