/* What starts-null.mjs and starts-stress.mjs share: the templates (R's free fits the synthetic
   chromatograms are drawn from) and the synthesis (a template's window model drawn over the whole time
   grid with its vector edited, plus the detector's noise), as gc-fast's synth.mjs makes its series. */
import { methodOf, seriesOf, GASES, rng } from '../../gc-fast/scripts/lib.mjs';
import { finitePoints, strideOf } from '../../gc-fragile/scripts/lib.mjs';

/* The templates of R's full run (full: its stored part), `want` of each kind, evenly spaced in it:
   A, B (the run files of each series: both gases ≥ 10 of their sd, χ²ᵣ ≤ 4, not restarted, as
   synth.mjs takes them; both gases tested), O2std (the standards with O₂ > 1000: H₂ tested), H2std (H₂
   > 10000: O₂ tested) → [{ kind, it, w, vary }] */
export function templatesOf(files, full, want){
  const pool = { A: [], B: [], O2std: [], H2std: [] };
  full.items.forEach((it, q)=>{
    const f = files[it.fi], w = full.results[q] && full.results[q].windows && full.results[q].windows[0];
    if (!w || !w.p || !(w.peaks[0].sd > 0) || !(w.peaks[1].sd > 0)) return;
    if (f.std){
      if (w.peaks[1].area > 1000) pool.O2std.push({ it, w, vary: ['h2'] });
      else if (w.peaks[0].area > 10000) pool.H2std.push({ it, w, vary: ['o2'] });
      return;
    }
    if (w.chi2r <= 4 && !w.restarted && [0, 1].every(k=> w.peaks[k].area >= 10*w.peaks[k].sd)) pool[seriesOf(f)].push({ it, w, vary: GASES });
  });
  return Object.entries(want).flatMap(([k, n])=>{
    const P = pool[k] || [], m = Math.min(n, P.length);
    return Array.from({ length: m }, (_, i)=> ({ kind: k, ...P[Math.floor((i + 0.5)*P.length/m)] }));
  });
}
const diffSd = a =>{ let s = 0; for (let i = 1; i < a.length; i++) s += (a[i] - a[i - 1])**2; return Math.sqrt(s/(a.length - 1)); };
/* A template's synthesis (R: R's engine; tp: a template; nf: the noise × nf) → { f, t, sd, fitted, NP,
   draw(edit, seed) }: draw the window's model over the whole time grid from the template's vector
   edited by edit(p) (in place), plus the detector's noise: white noise through the moving average
   1, 1.4, 1, 0.3, its differences' spread the template's residuals' in the window × nf. */
export function synthOf(R, files, tp, nf = 1){
  const f = files[tp.it.fi], m = methodOf(R, f), { t, y } = finitePoints(f.d, tp.it.j), w = tp.w, NP = strideOf(w);
  const pb = R.E.windowProblem(t, y, m.windows[0], R.E.fitDefaults(m.fit), w.excluded, w.p);
  const model = (p, x)=> R.E.windowModelK(Float64Array.from(p), x, pb.tc, pb.npk, pb.ng, pb.nb, false, undefined, pb.kinds, pb.triD).total;
  const inWin = model(w.p, pb.tw), target = nf*diffSd(Float64Array.from(pb.yw, (v, i)=> v - inWin[i]));
  const draw = (edit, seed)=>{
    const p = Array.from(w.p), z = rng(seed), white = Array.from({ length: t.length + 3 }, z.n);
    edit(p);
    const v = Float64Array.from({ length: t.length }, (_, i)=> white[i + 3] + 1.4*white[i + 2] + white[i + 1] + 0.3*white[i]), k = target/diffSd(v), mo = model(p, t);
    return Float64Array.from(mo, (x, i)=> x + k*v[i]);
  };
  return { f, t, NP, sd: { h2: w.peaks[0].sd, o2: w.peaks[1].sd, sys: w.peaks[2].sd }, fitted: { h2: w.peaks[0].area, o2: w.peaks[1].area, sys: w.peaks[2].area }, draw };
}
