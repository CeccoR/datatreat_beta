/* research/gc-fast-noise: the noise fits made once a piece for both gases (engine.mjs's option
   nBoth). Not a module of its own: engine.mjs splices this text into gc-p2d-speed's engine before
   noiseAreas, which calls it when fit.x.nBoth is set.

   noiseBoth: each piece of y (less its mean) put under the window as fitted less both gases'
   peaks (S310, the step and the baseline kept), fitted once as the chromatogram was; the one fit
   gives both gases' noise areas, a list for each gas's peak (null for a system peak), as
   noiseAreas returns them. */
/* global FIT_STATS, fitPeaks */
export function noiseBoth(y, win, fit, starts, tw, base, comp){
  const N = tw.length, gas = win.peaks.map(pk=> !!pk.gas);
  FIT_STATS.absent = 'both';
  const bg = Float64Array.from(base, (v, i)=> comp.reduce((s, c, q)=> gas[q] ? s : s + c[i], v));
  const areas = starts.map(a =>{
    let m = 0;
    for (let i = 0; i < N; i++) m += y[a + i];
    m /= N;
    const yn = Float64Array.from(bg, (v, i)=> v + y[a + i] - m);
    try { return fitPeaks(tw, yn, win, fit).areas; } catch(e){ return null; }
  });
  return win.peaks.map((pk, k)=> pk.gas ? areas.map(v=> v ? v[k] : NaN) : null);
}
