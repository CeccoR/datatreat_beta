/* The competing minima of a sloped-plug model (plug.md §3), from its varied starts
   (OUT/f-M+startsVar.bin: the least-squares pass from the robust pass's solution, the generic start,
   slot 3 at ∓0.7, another tail):
     node minima.mjs OUT --models=plugs,plugr,…
   Per chromatogram, the five ends ranked by cost; it has competing minima when the two lowest
   distinct ends (more than 1 apart in cost, or within 1 but with O₂ or H₂ ≥ 0.5 sd apart) differ.
   For those: the cost gap, |ΔO₂| and |ΔH₂| in sd, and the parameter that moves most between the two
   (each internal parameter's change against its prior's sd for the shapes, its x_scale for A and μ:
   0.1 s; the area against its sd), counted by peak and parameter. Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { load, flat, finitePoints, strideOf, slotsOf, modelSpec, e, med } from './lib.mjs';
import { engine } from './engine.mjs';

const arg = k =>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3).split(',').filter(Boolean) : []; };
const OUT = process.argv[2], MODELS = arg('models'), files = v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin'))), PK = ['H₂', 'O₂', 'S310'];
// each slot's name: the plug's (T, κ), a two-slope pulse's (W, u, q0, q2) or the other pulses' (W, ρ)
console.log('# Competing minima of the varied starts\n');
console.log('| model | set | n | all five within 0.01 / 1 in cost | competing minima | their gap: median | \\|ΔO₂\\| / sd: median [max] | \\|ΔH₂\\| / sd: median [max] | the parameter moving most (count) |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---|');
for (const M of MODELS){
  const tag = `f-${M}+startsVar`;
  if (!fs.existsSync(path.join(OUT, `${tag}.bin`))) continue;
  const { E, method } = await engine(modelSpec(M), path.join(OUT, 'engines'));
  const fit = E.fitDefaults(method.fit), win = method.windows[0], R = flat(load(OUT, tag)), SLOT = slotsOf(M);
  // each slot's unit: the shape priors' sd (windowProblem's, on any chromatogram), 0.1 s for μ
  const d0 = files.find(f=> !f.d.error).d, { t, y } = finitePoints(d0, 0), PS = E.windowProblem(t, y, win, fit).PS;
  const unit = (k, j)=> j === 1 ? 0.1 : PS[k][j - 2];
  for (const [s, inS] of [['runs', x => !x.std], ['standards', x => x.std]]){
    const I = R.filter(x=> inS(x) && x.w && x.w.diag && x.w.diag.startsP), count = {}, gap = [], dO = [], dH = [];
    let u01 = 0, u1 = 0, comp = 0;
    for (const x of I){
      const d = x.w.diag, ends = [{ c: d.firstCost, p: d.firstP }, ...Object.keys(d.starts).map(k=> ({ c: d.starts[k], p: d.startsP[k] }))].sort((a, b)=> a.c - b.c);
      const spread = ends[ends.length - 1].c - ends[0].c;
      u01 += spread <= 0.01; u1 += spread <= 1;
      const NPk = strideOf(x.w), sd = k => x.w.peaks[k].sd, far = (a, b)=> b.c - a.c > 1 || [0, 1].some(k=> Math.abs(b.p[NPk*k] - a.p[NPk*k]) >= 0.5*sd(k));
      const b = ends.slice(1).find(v=> far(ends[0], v));
      if (!b) continue;
      comp++;
      const a = ends[0];
      gap.push(b.c - a.c); dO.push(Math.abs(b.p[NPk] - a.p[NPk])/sd(1)); dH.push(Math.abs(b.p[0] - a.p[0])/sd(0));
      let best = 0, at = '';
      for (let k = 0; k < 3; k++) for (let j = 0; j < NPk; j++){ const z = Math.abs(b.p[NPk*k + j] - a.p[NPk*k + j])/(j === 0 ? sd(k) : unit(k, j)); if (z > best){ best = z; at = `${PK[k]} ${SLOT[j]}`; } }
      count[at] = (count[at] || 0) + 1;
    }
    const top = Object.entries(count).sort((p, q)=> q[1] - p[1]).slice(0, 5).map(([k, v])=> `${k} ${v}`).join(', ');
    console.log(`| ${M} | ${s} | ${I.length} | ${u01} / ${u1} | ${comp} | ${e(med(gap), 1)} | ${e(med(dO))} [${e(Math.max(...dO, 0))}] | ${e(med(dH))} [${e(Math.max(...dH, 0))}] | ${top || '—'} |`);
  }
}
