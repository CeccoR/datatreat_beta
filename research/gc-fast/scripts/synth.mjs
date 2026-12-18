/* The synthetic series (no fit of their own: each candidate integrates the same data, kept in
   OUT/synth-data.<q|f>.bin.gz). A template is a run chromatogram of R's full run (its free fit:
   both gases ≥ 10 of their sd, χ²ᵣ ≤ 4), 1 (quick) or 4 (full) from each instrument, A and B, evenly
   spaced; its window's model (R's engine: the p2d pulses, the step, the baseline) drawn over the
   whole time grid, each gas's area set to a level in units of the template fit's sd (0, the blank;
   3 sd; 10 sd; the fitted area), and the detector's noise added: white noise through the moving
   average 1, 1.4, 1, 0.3, scaled so that its differences' spread is that of the template's
   residuals in the window. A series (a file, its noise plan made as the app makes a run file's) is
   n chromatograms of one template, each gas's levels in a seeded order: 40 % blanks, 20 % each
   other level. The integration is the app's: free fit, noise fits on the series' clean stretches
   (here the synthetic noise), refits, decideSeries; nothing of the candidate is bypassed. */
import { finitePoints, strideOf } from '../../gc-fragile/scripts/lib.mjs';
import { methodOf, rng, seriesOf, sum } from './lib.mjs';

const MA = [1, 1.4, 1, 0.3], LEVELS = ['blank', '3 sd', '10 sd', 'fitted'];
const diffSd = a =>{ let q = 0; for (let i = 1; i < a.length; i++) q += (a[i] - a[i - 1])**2; return Math.sqrt(q/(a.length - 1)); };
// the detector's noise: N values, white noise (seeded) through the moving average MA, its differences' spread `target`
export function noiseOf(N, seed, target){
  const z = rng(seed), white = Array.from({ length: N + 3 }, z.n), v = Float64Array.from({ length: N }, (_, q)=> sum(MA.map((b, l)=> b*white[q + 3 - l])));
  const sc = target/diffSd(v);
  return v.map(x=> sc*x);
}
// n levels in a seeded order: 40 % blanks, the rest shared by the other three
function schedule(n, seed){
  const nb = Math.round(0.4*n), per = Math.floor((n - nb)/3), L = [...Array(nb).fill(0), ...[1, 2, 3].flatMap(l=> Array(per).fill(l))];
  while (L.length < n) L.push(3);
  const u = rng(seed).u;
  for (let i = L.length - 1; i > 0; i--){ const j = Math.floor(u()*(i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
  return L;
}
/* the templates of R's full run (full: its stored part): per of each series, A and B, evenly spaced
   among the run chromatograms whose free fit has both gases ≥ 10 of their sd, χ²ᵣ ≤ 4 and no
   restart → [{ s, it, w }] */
export function templatesOf(files, full, per){
  const pool = { A: [], B: [] };
  full.items.forEach((it, q)=>{
    const f = files[it.fi], w = full.results[q] && full.results[q].windows && full.results[q].windows[0];
    if (f.std || !w || !w.p || !(w.chi2r <= 4) || w.restarted) return;
    if ([0, 1].every(k=> w.peaks[k].sd > 0 && w.peaks[k].area >= 10*w.peaks[k].sd)) pool[seriesOf(f)].push({ it, w });
  });
  return ['A', 'B'].flatMap(s=>{ const P = pool[s], k = Math.min(per, P.length); return Array.from({ length: k }, (_, q)=> ({ s, ...P[Math.floor((q + 0.5)*P.length/k)] })); });
}
/* a template's synthesis (R: R's engine) → { f, t, NP, sd, fitted, target, model(p) }: its window's
   model over the whole time grid for a vector p, and the noise level its residuals in the window give */
export function synthesisOf(R, files, { it, w }){
  const f = files[it.fi], m = methodOf(R, f), { t, y } = finitePoints(f.d, it.j);
  const pb = R.E.windowProblem(t, y, m.windows[0], R.E.fitDefaults(m.fit), w.excluded, w.p), NP = strideOf(w);
  const model = p => R.E.windowModelK(Float64Array.from(p), t, pb.tc, pb.npk, pb.ng, pb.nb, false, undefined, pb.kinds, pb.triD).total;
  const inWin = R.E.windowModelK(Float64Array.from(w.p), pb.tw, pb.tc, pb.npk, pb.ng, pb.nb, false, undefined, pb.kinds, pb.triD).total;
  return { f, t, NP, sd: { h2: w.peaks[0].sd, o2: w.peaks[1].sd }, fitted: { h2: w.peaks[0].area, o2: w.peaks[1].area },
    target: diffSd(Float64Array.from(pb.yw, (v, i)=> v - inWin[i])), model };
}
/* the series from R's full run (R: its engine; full: its stored part; mode 'q' | 'f'; n a series)
   → [{ file, series, t, cols, truth: [{ h2, o2 }], level: [{ h2, o2 }], sd: { h2, o2 } }] */
export function makeSynth(R, files, full, mode, n){
  const out = [];
  for (const tp of templatesOf(files, full, mode === 'q' ? 1 : 4)){
    const { f, t, NP, sd, fitted, target, model } = synthesisOf(R, files, tp);
    const seed = 1000*out.length + 17, sch = { h2: schedule(n, seed), o2: schedule(n, seed + 1) };
    const at = (g, l)=> [0, 3*sd[g], 10*sd[g], fitted[g]][l];
    const truth = [], level = [], cols = [];
    for (let i = 0; i < n; i++){
      const tr = { h2: at('h2', sch.h2[i]), o2: at('o2', sch.o2[i]) }, p = Array.from(tp.w.p);
      p[0] = tr.h2; p[NP] = tr.o2;
      const z = noiseOf(t.length, 7919*(seed + i) + 3, target), mo = model(p);
      cols.push(Float64Array.from(mo, (v, k2)=> v + z[k2]));
      truth.push(tr); level.push({ h2: LEVELS[sch.h2[i]], o2: LEVELS[sch.o2[i]] });
    }
    out.push({ file: f.name, series: tp.s, template: `${f.name.slice(0, 10)} #${tp.it.j + 1}`, t, cols, truth, level, sd });
  }
  return out;
}
