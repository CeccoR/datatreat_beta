/* Round 4, question 1: the free fit's noise areas pooled over a series (a run file) with a fixed
   budget, against R1's 19 a chromatogram. From round 3's outputs (OUT of r3-transplant.mjs and
   r3-real.mjs): each chromatogram's 19 noise areas, its test areas at known levels, and a cheap
   scale of its own noise (the σ of the O2-shaped scan over its clean stretches).
     node r4-pooled.mjs OUT3                                     prints aggregates only */
import path from 'node:path';
import { load, fin, mean, med, sd, quant, rng, fmt } from './lib.mjs';
import { threshold } from './r3-lib.mjs';

const OUT = process.argv[2];
const P = load(path.join(OUT, 'r3-transplant.json')).recs.filter(r=> r.free.K === 19 && r.levels[0].est.tied);
const files = [...new Set(P.map(r=> r.fi))];
const R = rng(20261211);
const pct = v => fin(v) ? `${(100*v).toFixed(1)} %` : '—';
const lv = (r, L)=> r.levels.find(q=> q.L === L);
const scale = r => r.levels[0].est.tied.sd;
const rmsOf = a => Math.sqrt(a.reduce((s, v)=> s + v*v, 0)/a.length);

console.log(`# Round 4, question 1: noise areas pooled over a series (${P.length} chromatograms in ${files.length} run files, round 3's synthetic window)\n`);

// 1. stationarity: within a file, how much does each chromatogram's noise differ?
console.log('## How alike the noise is within a run\n');
console.log('| file | chromatograms | its noise areas\' RMS: CV across the run | the cheap scale: CV | correlation of the two |');
console.log('|---|---:|---:|---:|---:|');
for (const fi of files){
  const X = P.filter(r=> r.fi === fi), a = X.map(r=> rmsOf(r.free.null)), s = X.map(scale);
  const ma = mean(a), ms = mean(s), cor = X.reduce((q, _, i)=> q + (a[i] - ma)*(s[i] - ms), 0)/((X.length - 1)*sd(a)*sd(s));
  console.log(`| ${fi} | ${X.length} | ${pct(sd(a)/ma)} | ${pct(sd(s)/ms)} | ${fmt(cor, 2)} |`);
}

/* 2. the rules: the threshold a chromatogram gets, from its own 19 (R1), from a pool of B noise
   areas drawn evenly over the run's chromatograms (raw), or from the pool standardised by each
   chromatogram's cheap scale and scaled back (standardised). */
function thresholds(X, B, how){
  const n = X.length, per = Math.max(1, Math.ceil(B/n)), pool = [];
  X.forEach(r=>{ const idx = r.free.null.map((_, i)=> i).sort(()=> R.u() - 0.5).slice(0, per); idx.forEach(i=> pool.push(how === 'std' ? r.free.null[i]/scale(r) : r.free.null[i])); });
  const T = threshold(pool, 0.95);
  return X.map(r=> how === 'own' ? threshold(r.free.null, 0.95) : how === 'std' ? T*scale(r) : T);
}
const rates = (X, T, L)=> X.filter((r, i)=> lv(r, L).A > Math.max(0, T[i])).length/X.length;
console.log('\n## False detections at a true 0, and power, by rule and budget (every run file a series)\n');
console.log('| rule | noise fits a series | false detections at 0 | in the noisiest third | in the quietest third | detected at 10 | at 15 | at 30 |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|');
const rows = [['R1: 19 a chromatogram', 'own', 19], ...[19, 50, 100, 200, 400].flatMap(B=> [[`pooled, raw`, 'raw', B], [`pooled, standardised`, 'std', B]])];
for (const [name, how, B] of rows){
  const reps = how === 'own' ? 1 : 40, acc = { f0: [], hi: [], lo: [], p10: [], p15: [], p30: [], cost: [] };
  for (let k = 0; k < reps; k++) for (const fi of files){
    const X = P.filter(r=> r.fi === fi), T = thresholds(X, B, how);
    const s = X.map(scale), o = s.map((_, i)=> i).sort((a, b)=> s[a] - s[b]), third = Math.floor(X.length/3);
    acc.f0.push(rates(X, T, 0)); acc.p10.push(rates(X, T, 10)); acc.p15.push(rates(X, T, 15)); acc.p30.push(rates(X, T, 30));
    acc.lo.push(rates(o.slice(0, third).map(i=> X[i]), o.slice(0, third).map(i=> T[i]), 0)); acc.hi.push(rates(o.slice(-third).map(i=> X[i]), o.slice(-third).map(i=> T[i]), 0));
    acc.cost.push(how === 'own' ? 19*X.length : Math.max(1, Math.ceil(B/X.length))*X.length);
  }
  console.log(`| ${name} | ${how === 'own' ? `19 × n (median ${fmt(med(acc.cost), 0)})` : `${B} (median ${fmt(med(acc.cost), 0)})`} | ${pct(mean(acc.f0))} | ${pct(mean(acc.hi))} | ${pct(mean(acc.lo))} | ${pct(mean(acc.p10))} | ${pct(mean(acc.p15))} | ${pct(mean(acc.p30))} |`);
}

/* 3. how stable the pooled threshold is: the exceedance it gives against the run's whole pool
   (all 19 × n noise areas, standardised), over 200 draws a budget. */
console.log('\n## How stable a pooled threshold is (its exceedance against the run\'s full pool, standardised; 200 draws a budget)\n');
console.log('| noise fits a series | exceedance: mean | sd | q05 | q95 |');
console.log('|---:|---:|---:|---:|---:|');
for (const B of [19, 50, 100, 200, 400]){
  const ex = [];
  for (let k = 0; k < 200; k++) for (const fi of files){
    const X = P.filter(r=> r.fi === fi), all = X.flatMap(r=> r.free.null.map(v=> v/scale(r)));
    const T = thresholds(X, B, 'std')[0]/scale(X[0]);
    ex.push(all.filter(v=> v > T).length/all.length);
  }
  console.log(`| ${B} | ${pct(mean(ex))} | ${pct(sd(ex))} | ${pct(quant(ex, 0.05))} | ${pct(quant(ex, 0.95))} |`);
}

// 4. short series: n chromatograms drawn from one run, pooled (standardised) with a budget of 100, or R1 each
console.log('\n## Short series (n chromatograms of one run; 400 draws each): false detections at 0, detected at 15\n');
console.log('| n | pooled, budget 100 (19 a chromatogram at most) | R1 each (19 a chromatogram) |');
console.log('|---:|---:|---:|');
for (const n of [1, 2, 3, 5, 10]){
  const a = [], b = [], pa = [], pb = [];
  for (let k = 0; k < 400; k++){
    const fi = files[Math.floor(R.u()*files.length)], X0 = P.filter(r=> r.fi === fi), X = X0.slice().sort(()=> R.u() - 0.5).slice(0, n);
    const T = thresholds(X, Math.min(100, 19*n), 'std'), T1 = thresholds(X, 19, 'own');
    a.push(rates(X, T, 0)); b.push(rates(X, T1, 0)); pa.push(rates(X, T, 15)); pb.push(rates(X, T1, 15));
  }
  console.log(`| ${n} | ${pct(mean(a))}, ${pct(mean(pa))} | ${pct(mean(b))}, ${pct(mean(pb))} |`);
}

// 5. the user's own chromatograms: the noise check a chromatogram (its scale against its run's median)
const Q = load(path.join(OUT, 'r3-real.json')).recs.filter(r=> !r.beyond && r.null && r.null[0] && r.scan && r.scan.tied);
console.log(`\n## The user's chromatograms (${Q.length}): the cheap scale against the run's median, and R1 against pooled\n`);
const byF = [...new Set(Q.map(r=> r.fi))];
const ratio = Q.map(r=>{ const m = med(Q.filter(q=> q.fi === r.fi).map(q=> q.scan.tied.sd)); return r.scan.tied.sd/m; });
console.log(`- the scale over its run's median: q05 ${fmt(quant(ratio, 0.05), 2)}, median ${fmt(med(ratio), 2)}, q95 ${fmt(quant(ratio, 0.95), 2)}; outside 0.7–1.4 (a chromatogram the pool would misjudge): ${ratio.filter(v=> v < 0.7 || v > 1.4).length}`);
let agree = 0, own = 0, pooled = 0;
for (const fi of byF){
  const X = Q.filter(r=> r.fi === fi), pool = X.flatMap(r=> r.null[0].map(v=> v/r.scan.tied.sd)), T = threshold(pool.filter((_, i)=> i % 4 === 0), 0.95);
  X.forEach(r=>{ const a = r.free[0].A > Math.max(0, threshold(r.null[0], 0.95)), b = r.free[0].A > Math.max(0, T*r.scan.tied.sd); if (a === b) agree++; if (a) own++; if (b) pooled++; });
}
console.log(`- H₂ detected: R1 ${own}, pooled (standardised, about 5 noise fits a chromatogram) ${pooled}; the same verdict in ${agree} of ${Q.length}`);
