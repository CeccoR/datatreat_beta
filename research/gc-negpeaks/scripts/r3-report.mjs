/* Round 3's tables from r3-transplant.json and r3-setups.json (OUT): the detection rules'
   false detections, power, bias, RMSE and coverage by true area; the noise areas' cheap
   estimate against the brute force; the clean-stretch detector.   node r3-report.mjs OUT */
import fs from 'node:fs';
import path from 'node:path';
import { load, fin, mean, med, quant, rms, fmt } from './lib.mjs';

const OUT = process.argv[2];
const pct = v => fin(v) ? `${(100*v).toFixed(0)} %` : '—';
const rmsOf = a =>{ const b = a.filter(fin); return Math.sqrt(b.reduce((s, v)=> s + v*v, 0)/b.length); };

/* A rule on one estimate: detected above T (its noise areas' q95, never below 0), then its area,
   else 0 with the upper limit T + 1.645 s (s: its noise areas' RMS); suspicious below −2T. */
const rule = (A, T0, s)=>{
  if (!(fin(A) && fin(T0))) return null;
  const T = Math.max(T0, 0);
  return A > T ? { v: A, det: true, lo: A - 1.96*s, hi: A + 1.96*s } : { v: 0, det: false, lo: 0, hi: T + 1.645*s, sus: A < -2*T - 2*s };
};
// The candidates on a record's level `lv` (with its chromatogram's free-fit noise areas `fr`).
function candidates(lv, fr, c95){
  const sF = fr ? rmsOf(fr.null) : NaN, e = lv.est || {};
  const r1 = fr && rule(lv.A, fr.T95, sF);
  // the O2-shaped scan where O2 is clear (≥ 45 area); else the free fit's rule (R1)
  const tied = e.tied ? rule(e.tied.A, e.tied.T95, e.tied.sd) : r1;
  const out = {
    'today: free fit': fin(lv.A) ? { v: lv.A, det: null } : null,
    'free fit clipped': fin(lv.A) ? { v: Math.max(0, lv.A), det: null } : null,
    'R1: free fit + its noise areas (19 fits, q95 = their largest)': r1,
    'R2: free fit + cheap threshold c·σ_lin': e.oracle && rule(lv.A, c95*e.oracle.sd, e.oracle.sd*1.6),
    'R4: H2 shaped as its own O2, μ ±1.5 s (else R1)': tied,
    'R4b: decided as R4, the free fit\'s area': tied && fin(lv.A) ? (tied.det ? { ...tied, v: Math.max(lv.A, 0) } : tied) : null,
    'R5: the standards\' H2 shape, μ from O2 ±0.4 s': e.cal && rule(e.cal.A, e.cal.T95, e.cal.sd),
    'R5b: decided as R5, the free fit\'s area': e.cal && fin(lv.A) ? (r => r && (r.det ? { ...r, v: Math.max(lv.A, 0) } : r))(rule(e.cal.A, e.cal.T95, e.cal.sd)) : null,
    'bound: the true shape, μ from O2 ±0.4 s': e.oracle && rule(e.oracle.A, e.oracle.T95, e.oracle.sd),
  };
  return out;
}
function table(recs, title, c95, levels){
  console.log(`## ${title} (${recs.length} chromatograms${recs.some(r=> r.free && r.free.sim) ? `; noise areas drawn from the AR model in ${recs.filter(r=> r.free && r.free.sim).length}` : ''})\n`);
  console.log(`Per true H₂ area: detected (%) · bias / RMSE of the value reported (0 when not detected) · coverage of the interval or limit reported. Negatives: values < 0.\n`);
  const names = Object.keys(candidates({ est: {} }, null, c95));
  console.log(`| candidate | ${levels.map(l=> `true ${l}`).join(' | ')} | negatives | flagged suspicious @0 |`);
  console.log(`|---|${levels.map(()=> '---:').join('|')}|---:|---:|`);
  for (const name of names){
    let neg = 0, tot = 0;
    const cells = levels.map(L=>{
      const X = recs.map(r=>{ const lv = r.levels.find(q=> q.L === L); return lv && candidates(lv, r.free, c95)[name]; }).filter(Boolean);
      if (!X.length) return '—';
      neg += X.filter(x=> x.v < 0).length; tot += X.length;
      const e = X.map(x=> x.v - L), det = X.filter(x=> x.det === true).length/X.length, cov = X.filter(x=> x.lo != null && L >= x.lo - 1e-9 && L <= x.hi + 1e-9).length/X.length;
      return `${X[0].det === null ? '' : pct(det) + ' · '}${fmt(mean(e), 2)} / ${fmt(rms(e), 1)}${X[0].lo != null ? ' · ' + pct(cov) : ''}`;
    });
    const sus = recs.map(r=>{ const lv = r.levels.find(q=> q.L === 0); return lv && candidates(lv, r.free, c95)[name]; }).filter(Boolean);
    if (!tot) continue;
    console.log(`| ${name} | ${cells.join(' | ')} | ${neg} | ${sus[0] && sus[0].det !== null ? sus.filter(x=> x.sus).length : '—'} |`);
  }
  console.log('');
}

// ---- other setups (no user data): c95 for the cheap threshold is taken here
const S = fs.existsSync(path.join(OUT, 'r3-setups.json')) ? load(path.join(OUT, 'r3-setups.json')).recs : [];
let c95 = NaN;
if (S.length){
  const good = S.filter(r=> !r.bad && r.free && r.levels[0].est && r.levels[0].est.oracle);
  // c95: the q95 of the free fit's noise areas over the true-shape linear sd, pooled (setups only)
  c95 = quant(good.flatMap(r=> r.free.null.map(a=> a/r.levels[0].est.oracle.sd)), 0.95);
  console.log(`# Round 3: other setups (wholly synthetic: ${S.length} chromatograms, 3 levels each)\n`);
  console.log(`Cheap threshold: the free fit's noise areas over the true-shape linear σ, pooled q95: c = ${fmt(c95, 2)}; by noise: ` +
    ['white', 'smooth', 'ar', 'wander'].map(nz=> `${nz} ${fmt(quant(good.filter(r=> r.noise === nz).flatMap(r=> r.free.null.map(a=> a/r.levels[0].est.oracle.sd)), 0.95), 2)}`).join(', ') + '.\n');
  console.log('### The clean-stretch detector\n');
  console.log('| case | chromatograms | clean found (s, median) | of it on a peak (s, median; max) | noise sd found / true (median [q05, q95]) | no window-long stretch |');
  console.log('|---|---:|---:|---:|---:|---:|');
  const groups = [['white', r=> !r.bad && r.noise === 'white'], ['smoothed white', r=> !r.bad && r.noise === 'smooth'], ['AR(1) 0.85', r=> !r.bad && r.noise === 'ar'], ['wandering AR(1) 0.97', r=> !r.bad && r.noise === 'wander'],
    ['detector loosened (k 12)', r=> r.bad === 'loose'], ['only 520 s left to search', r=> r.bad === 'short']];
  for (const [nm, f] of groups){
    const R = S.filter(f), L0 = R.map(r=> r.levels[0]);
    console.log(`| ${nm} | ${R.length} | ${fmt(med(L0.map(l=> l.clean)), 0)} | ${fmt(med(L0.map(l=> l.onPeak)), 1)}; ${fmt(Math.max(...L0.map(l=> l.onPeak)), 1)} | ${fmt(med(L0.map(l=> l.sdFound/l.sdTrue)), 2)} [${fmt(quant(L0.map(l=> l.sdFound/l.sdTrue), 0.05), 2)}, ${fmt(quant(L0.map(l=> l.sdFound/l.sdTrue), 0.95), 2)}] | ${R.filter(r=> !r.free || !r.free.K).length} |`);
  }
  console.log('');
  for (const [nm, f] of [['all setups and noises', r=> !r.bad && !r.tag], ['white noise', r=> !r.bad && !r.tag && r.noise === 'white'], ['wandering noise', r=> !r.bad && !r.tag && r.noise === 'wander'],
    ['the window 60 s later, 1.5× wider', r=> !r.bad && !r.tag && r.setup === 'late'], ['only weak peaks (O2 10)', r=> r.tag === 'weak O2'], ['detector loosened', r=> r.bad === 'loose'], ['only 520 s to search', r=> r.bad === 'short']])
    table(S.filter(f), `Other setups: ${nm}`, c95, [0, 10, 25]);
}

// ---- the user's chromatograms with a synthetic window (transplant)
const P = fs.existsSync(path.join(OUT, 'r3-transplant.json')) ? load(path.join(OUT, 'r3-transplant.json')) : null;
if (P){
  const R = P.recs;
  console.log(`# Round 3: the user's chromatograms, the H₂/O₂ window synthetic (${R.length} chromatograms × 8 levels)\n`);
  if (P.cal) console.log(`The standards' H₂ shape from ${P.cal.n} peaks; the internal parameters' range over them: ${P.cal.spread.map(v=> fmt(v, 3)).join(', ')} (ls, dm, fc, lr1, lr2, w2).\n`);
  const L0 = R.map(r=> r.levels[0]);
  console.log(`Clean noise found a chromatogram: median ${fmt(med(L0.map(l=> l.clean)), 0)} s; window-long noise windows: median ${fmt(med(L0.map(l=> l.nWin)), 0)}; chromatograms without one: ${R.filter(r=> !r.free.K).length}.\n`);
  const ok = R.filter(r=> r.free.K === 19);
  const sdF = ok.map(r=> rmsOf(r.free.null)), sdO = ok.map(r=> r.levels[0].est.oracle.sd);
  console.log(`Noise areas: the free fit's (19 brute-force fits) RMS median ${fmt(med(sdF), 2)}, its q95 (their largest) median ${fmt(med(ok.map(r=> r.free.T95)), 2)}; the true-shape linear σ median ${fmt(med(sdO), 2)}; ratio free RMS / linear σ median ${fmt(med(sdF.map((v, i)=> v/sdO[i])), 2)} [q05 ${fmt(quant(sdF.map((v, i)=> v/sdO[i]), 0.05), 2)}, q95 ${fmt(quant(sdF.map((v, i)=> v/sdO[i]), 0.95), 2)}].`);
  console.log(`Thresholds (median, area): free fit ${fmt(med(ok.map(r=> r.free.T95)), 1)}, cheap c·σ_lin ${fmt(c95*med(sdO), 1)}, O2-shaped ${fmt(med(ok.map(r=> r.levels[0].est.tied.T95)), 1)}, standards' shape ${fmt(med(ok.filter(r=> r.levels[0].est.cal).map(r=> r.levels[0].est.cal.T95)), 1)}, true shape ${fmt(med(ok.map(r=> r.levels[0].est.oracle.T95)), 1)}.\n`);
  table(ok, 'The user\'s chromatograms, synthetic window', c95, [0, 2.5, 5, 10, 15, 20, 30, 50]);
  // the O2 shape's and the standards' shape's proportional error, on clear peaks
  for (const k of ['tied', 'cal', 'oracle']){
    const X = ok.map(r=> r.levels.find(l=> l.L === 50)).filter(l=> l.est[k]);
    console.log(`- ${k}: at true 50, mean ${fmt(mean(X.map(l=> l.est[k].A)), 2)} (the free fit ${fmt(mean(X.map(l=> l.A)), 2)})`);
  }
}
