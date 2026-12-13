/* The fragile fits by the gas peak's signal over the noise (README §3), for each model's free fits
   and their seven twins (gc-starts' run.mjs --free):
     node snr.mjs OUT MODEL...     (MODEL: a tag's name after f-, e.g. p2d+tolF6+rebound+cs+csWinSteps;
                                   an empty one, '', today's: f0 — whose twins OUT may not hold)
   Each gas peak's height (its fitted component's largest value) over the window's noise (diffNoise,
   the engine's, the analytic start's gate measures the same), in three classes: below 10, 10–20,
   20 and above (the gate). A gas peak is fragile when a twin moves its area by more than 0.1 of its
   sd (≥ 1 sd), or its sd by more than 0.1 of itself. By series (gc-starts' series.mjs) and class:
   the peaks, the fragile ones (≥ 1 sd), and their share. Prints counts only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { load, flat, finitePoints, moved, e } from '../../gc-fragile/scripts/lib.mjs';
import { engine } from '../../gc-starts/scripts/engine.mjs';
import { SERIES } from '../../gc-starts/scripts/series.mjs';

const [OUT, ...MODELS] = process.argv.slice(2);
const TW = ['recip', 'scale', 'nudge', 'nudgeM', 'nudge7', 'nudge7M', 'nudge5'], GAS = [['h2', 0, 'H₂'], ['o2', 1, 'O₂']];
const CLS = [['< 10', 0, 10], ['10–20', 10, 20], ['≥ 20', 20, Infinity]];
const files = v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin'))), byName = Object.fromEntries(files.map(f=> [f.name, f.d]));
const tagOf = (m, t)=> m ? `f-${m}${t ? `+${t}` : ''}` : `f0${t ? `-${t}` : ''}`;
const has = tag => fs.existsSync(path.join(OUT, `${tag}.bin`));
console.log('# The fragile gas peaks by their height over the noise\n');
console.log(`| model | series | gas | ${CLS.map(([c])=> `${c}: fragile (≥ 1 sd) of n`).join(' | ')} | fragile below the gate (20) |`);
console.log(`|---|---|---|${CLS.map(()=> '---:').join('|')}|---:|`);
for (const M of MODELS){
  const tw = TW.filter(t=> has(tagOf(M, t)));
  if (tw.length < TW.length){ console.log(`| ${M || 'today\'s'} | (its twins are not all in OUT) | | | | | |`); continue; }
  const { E, method } = await engine(M.replace(/\+/g, ','), path.join(OUT, 'engines'));
  const fit = E.fitDefaults(method.fit), win = method.windows[0], R = flat(load(OUT, tagOf(M))), T = tw.map(t=> flat(load(OUT, tagOf(M, t))));
  // each gas peak's height over the window's noise, from its fitted component
  const snr = R.map(x=>{
    if (!x.w || !x.w.p) return null;
    const { t, y } = finitePoints(byName[x.file], x.j), P = E.windowProblem(t, y, win, fit, x.w.excluded, x.w.p);
    const m = E.windowModelK(Float64Array.from(x.w.p), P.tw, P.tc, P.npk, P.ng, P.nb, true, undefined, P.kinds, P.triD);
    return GAS.map(([, k])=> Math.max(...m.comp[k])/x.w.noise);
  });
  for (const [s, inS] of SERIES) for (const [g, k, G] of GAS){
    const I = R.map((_, i)=> i).filter(i=> inS(R[i].file) && snr[i]);
    const worst = i => Math.max(...T.map(t=>{ const v = moved(R[i].w, t[i].w); return v ? Math.max(v.dz[g], v.dsd[g]) : 0; }));
    const W = new Map(I.map(i=> [i, worst(i)]));
    const cell = ([, a, b])=>{ const J = I.filter(i=> snr[i][k] >= a && snr[i][k] < b), F = J.filter(i=> W.get(i) > 0.1); return `${F.length} (${F.filter(i=> W.get(i) >= 1).length}) of ${J.length}`; };
    const F = I.filter(i=> W.get(i) > 0.1);
    console.log(`| ${M || 'today\'s'} | ${s.split(' ')[0]} | ${G} | ${CLS.map(cell).join(' | ')} | ${F.length ? `${F.filter(i=> snr[i][k] < 20).length} of ${F.length} (${e(100*F.filter(i=> snr[i][k] < 20).length/F.length, 0)} %)` : '—'} |`);
  }
}
