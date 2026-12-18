/* The shift of the run files' T under a noise-fit candidate, file by file and gas (noise.md §2):
     node noise-tshift.mjs DATA G --cand=TAG [--ref=R] [--nulls=R-n7,R-nM,R-sc] [--boot=1000]
   G: gc-fast's runs (ref.mjs's full parts). For each run file and gas, the pooled noise areas of each
   run (the chromatograms not on their own), paired piece by piece with the reference's (the pieces are
   seeded by the chromatogram's values: every engine fits the same ones; R-sc's are another draw):
   - T and U (decideSeries's estimator) over the reference's, for the candidate and each null;
   - the Harrell–Davis 95th percentile (HD) over the reference's, with the 95 % interval of the paired
     bootstrap (the chromatograms resampled within their file, each with all its pieces): a shift of
     the distribution's tail moves it, the order statistic's discreteness much less;
   - the tail: of the reference's k largest pieces (T is the k-th), how many are not among the
     candidate's k largest, and the relative gap between R's k-th and k + 1-th (what one piece crossing moves T by); the signed mean move of the pieces in the reference's top 10 %, in units
     of the pool's RMS, with its interval;
   - the gases near T: the free areas within 3 sd of T's sampling scatter (the pool resampled), the
     closest margin under each run's own T, and the decisions that differ.
   Then the directions over the thresholds (two-sided sign tests), and the pooled mean of ln(HD ratio)
   by gas with its bootstrap interval. Prints aggregates, counts and file names only. */
import { arg, positional, loadFiles, load, fin, mean, sdOf, rms, quant, e, rng, GASES } from '../../gc-fast/scripts/lib.mjs';
import { GN, noiseOf, hdq, T, U, kOf, signP2, ci95 } from './noise-lib.mjs';

const [DATA, G] = positional(), CT = arg('cand'), RT = arg('ref', 'R'), NB = Number(arg('boot', 1000));
if (!DATA || !G || !CT){ console.error('node noise-tshift.mjs DATA G --cand=TAG [--ref=R] [--nulls=R-n7,R-nM,R-sc] [--boot=1000]'); process.exit(1); }
const NULLS = arg('nulls', 'R-n7,R-nM,R-sc').split(',').filter(Boolean);
const files = loadFiles(DATA, G), runs = Object.fromEntries([RT, CT, ...NULLS].map(t=> [t, load(G, t, 'full', 'f')]));
const ref = runs[RT], items = ref.items, Z = rng(20261215);
for (const t of [CT, ...NULLS]) if (runs[t].items.length !== items.length) throw new Error(`${t}: not ${RT}'s chromatograms`);
const lnr = (a, b)=> fin(a) && fin(b) && a > 0 && b > 0 ? Math.log(a/b) : NaN, pct = v => fin(v) ? `${v >= 0 ? '+' : ''}${(100*v).toFixed(1)} %` : '—';
const ciPct = (v, b)=> `${pct(v)} [${pct(quant(b, 0.025))}, ${pct(quant(b, 0.975))}]`, pc = v => `${(100*v).toFixed(1)} %`;
const mvs = m => `${e(m.v, 4)} [${e(m.ci[0], 4)}, ${e(m.ci[1], 4)}]`;

const rows = [], near = [];
for (const fi of [...new Set(items.map(it=> it.fi))].filter(fi=> !files[fi].std)){
  const qs = items.map((it, q)=> it.fi === fi ? q : -1).filter(q=> q >= 0), name = files[fi].name.slice(0, 10);
  for (const g of GASES){
    // by chromatogram (the own ones left out, as decideSeries pools them); the same chromatograms in every run
    const js = qs.filter(q=> ref.results[q] && !ref.results[q].own);
    if (js.some(q=> runs[CT].results[q].own)) throw new Error(`${name}: the plans differ`);
    const by = Object.fromEntries(Object.keys(runs).map(t=> [t, js.map(q=> noiseOf(runs[t].results[q], g))]));
    const pool = t => by[t].flat(), A = pool(RT);
    if (A.length < 20) continue;
    const s = rms(A), k = kOf(A.length), row = { name, g, N: A.length };
    for (const t of [CT, ...NULLS]) row[t] = { T: lnr(T(pool(t)), T(A)), U: lnr(U(pool(t)), U(A)), HD: lnr(hdq(pool(t)), hdq(A)) };
    // the paired bootstrap: the same resampled chromatograms for every run
    const boot = Array.from({ length: NB }, ()=>{
      const pick = js.map(()=> Math.floor(Z.u()*js.length)), P = t => pick.flatMap(i=> by[t][i]), a = P(RT);
      return Object.fromEntries([CT, ...NULLS].map(t=> [t, { HD: lnr(hdq(P(t)), hdq(a)), T: lnr(T(P(t)), T(a)) }]));
    });
    for (const t of [CT, ...NULLS]) row[t].ci = { HD: boot.map(b=> b[t].HD), T: boot.map(b=> b[t].T) };
    /* the tail: R's k largest pieces, how many the candidate puts below its own k-th; the pieces in the top and the bottom 10 % of
       both runs' mean (a selection neither run is favoured by: on R's own top 10 % any noise between the runs reads as a move
       down) and the signed mean move there, in the pool's RMS, with its interval (those pieces resampled); the share of R's
       pieces above the candidate's T (the rate at which R's noise fits, the free fit's own procedure on a blank, exceed it) */
    const C = pool(CT), order = a => a.map((v, i)=> [v, i]).filter(([v])=> fin(v)).sort((x, y)=> y[0] - x[0]).map(([, i])=> i);
    const oR = order(A), topC = new Set(order(C).slice(0, k));
    row.left = oR.slice(0, k).filter(i=> !topC.has(i)).length;
    row.k = k;
    row.gap = (A[oR[k - 1]] - A[oR[k]])/A[oR[k - 1]];
    for (const t of [CT, ...NULLS.filter(t=> t !== 'R-sc')]){
      const B = pool(t), om = order(A.map((v, i)=> (v + B[i])/2)), n10 = Math.ceil(0.1*om.length);
      const mv = sel =>{ const d = sel.map(i=> (B[i] - A[i])/s); return { v: mean(d), ci: ci95(Array.from({ length: NB }, ()=> mean(d.map(()=> d[Math.floor(Z.u()*d.length)]))), quant) }; };
      row[t].top = mv(om.slice(0, n10));
      row[t].bot = mv(om.slice(-n10));
    }
    row.exceed = { R: A.filter(v=> v > T(A)).length/A.length, C: A.filter(v=> v > T(C)).length/A.length };
    rows.push(row);
    // the gases near T: each run's decided T, the free areas; T's sampling sd (the pool resampled, 200 times)
    const sdT = sdOf(Array.from({ length: 200 }, ()=> T(A.map(()=> A[Math.floor(Z.u()*A.length)]))));
    const dR = qs.map(q=> ref.decided[q] && ref.decided[q][g]).filter(Boolean), dC = qs.map(q=> runs[CT].decided[q] && runs[CT].decided[q][g]);
    const close = qs.map((q, u)=> ({ R: ref.decided[q] && ref.decided[q][g], C: dC[u] })).filter(x=> x.R && x.C && fin(x.R.free) && Math.abs(x.R.free - x.R.T) < 3*sdT);
    near.push({ name, g, n: dR.length, sdT: sdT/T(A), close: close.length, minR: Math.min(...close.map(x=> Math.abs(x.R.free - x.R.T)/sdT)), minC: Math.min(...close.map(x=> Math.abs(x.C.free - x.C.T)/sdT)),
      flips: close.filter(x=> x.R.det !== x.C.det).length, det: dR.filter(x=> x.det).length });
  }
}

console.log(`# The run files' T: ${CT} and R's nulls against ${RT}, file by file and gas\n`);
console.log(`(ln ratios in %; HD: the Harrell–Davis 95th percentile, with the 95 % interval of the paired bootstrap, ${NB} resamples of the chromatograms; tail: R's k largest pieces not among the candidate's k largest; top 10 %: the signed mean move of R's top 10 % pieces, in RMS)\n`);
console.log(`| file | gas | N | ${CT}: T | U | HD [95 %] | tail left (of k); gap k, k + 1 | top 10 %: move / RMS [95 %] | bottom 10 % | R's pieces above T: R's, the candidate's | ${NULLS.map(t=> `${t}: T | HD [95 %]`).join(' | ')} |`);
console.log(`|---|---|---:|---:|---:|---:|---:|---:|---:|---:|${NULLS.map(()=> '---:|---:').join('|')}|`);
for (const r of rows){
  const c = r[CT];
  console.log(`| ${r.name} | ${GN[r.g]} | ${r.N} | ${pct(c.T)} | ${pct(c.U)} | ${ciPct(c.HD, c.ci.HD)} | ${r.left} (${r.k}); ${pct(r.gap)} | ${mvs(c.top)} | ${mvs(c.bot)} | ${pc(r.exceed.R)}, ${pc(r.exceed.C)} | ${NULLS.map(t=> `${pct(r[t].T)} | ${ciPct(r[t].HD, r[t].ci.HD)}`).join(' | ')} |`);
}
// the directions and the size of the shift, over the thresholds
console.log('\n## Over the thresholds\n');
console.log('| run | thresholds | T: RMS, mean, largest \\|·\\| of ln ratio; down / up / same (sign test p) | U: RMS, mean | HD: RMS, mean of ln ratio; down / up (p); intervals excluding 0 (below, above) | HD by gas: mean ln ratio [95 %] |');
console.log('|---|---:|---|---|---|---|');
for (const t of [CT, ...NULLS]){
  const v = rows.map(r=> r[t]), Tv = v.map(x=> x.T), Hv = v.map(x=> x.HD);
  const dn = Tv.filter(x=> x < 0).length, up = Tv.filter(x=> x > 0).length, hd = Hv.filter(x=> x < 0).length, hu = Hv.filter(x=> x > 0).length;
  const exc = v.filter(x=> quant(x.ci.HD, 0.975) < 0).length, exa = v.filter(x=> quant(x.ci.HD, 0.025) > 0).length;
  // by gas, the mean ln(HD ratio) over the files, its interval from the bootstraps (the files' resamples paired by index)
  const byGas = GASES.map(g=>{ const R = rows.filter(r=> r.g === g).map(r=> r[t]); const b = Array.from({ length: NB }, (_, i)=> mean(R.map(x=> x.ci.HD[i]))); return `${GN[g]} ${ciPct(mean(R.map(x=> x.HD)), b)}`; }).join('; ');
  console.log(`| ${t} | ${v.length} | ${pct(rms(Tv))}, ${pct(mean(Tv))}, ${pct(Math.max(...Tv.map(Math.abs)))}; ${dn} / ${up} / ${v.length - dn - up} (p ${e(signP2(dn, dn + up), 3)}) | ${pct(rms(v.map(x=> x.U)))}, ${pct(mean(v.map(x=> x.U)))} | ${pct(rms(Hv))}, ${pct(mean(Hv))}; ${hd} / ${hu} (p ${e(signP2(hd, hd + hu), 3)}); ${exc + exa} (${exc}, ${exa}) | ${byGas} |`);
}
// the tails' moves over the thresholds (the paired runs), and the share of R's pieces above each T
console.log('\n## The tails, over the thresholds (top and bottom 10 % of both runs\' mean)\n');
console.log('| run | top 10 %: down / up (p); intervals below 0, above; mean move / RMS | bottom 10 %: down / up (p); below, above; mean | R\'s pieces above the run\'s own T: mean over the thresholds (R\'s own) |\n|---|---|---|---:|');
for (const t of [CT, ...NULLS.filter(t=> t !== 'R-sc')]){
  const side = key =>{ const v = rows.map(r=> r[t][key]), dn = v.filter(m=> m.v < 0).length, up = v.filter(m=> m.v > 0).length;
    return `${dn} / ${up} (p ${e(signP2(dn, dn + up), 3)}); ${v.filter(m=> m.ci[1] < 0).length}, ${v.filter(m=> m.ci[0] > 0).length}; ${e(mean(v.map(m=> m.v)), 4)}`; };
  const ex = t === CT ? `${pc(mean(rows.map(r=> r.exceed.C)))} (${pc(mean(rows.map(r=> r.exceed.R)))})` : '—';
  console.log(`| ${t} | ${side('top')} | ${side('bot')} | ${ex} |`);
}
console.log('\n## The gases near T (run files)\n');
console.log(`| file | gas | gases (detected) | T's sampling sd / T | within 3 sd of T | closest margin, sd: ${RT} / ${CT} | decisions differing |\n|---|---|---:|---:|---:|---:|---:|`);
for (const x of near) console.log(`| ${x.name} | ${GN[x.g]} | ${x.n} (${x.det}) | ${pct(x.sdT)} | ${x.close} | ${x.close ? `${e(x.minR, 2)} / ${e(x.minC, 2)}` : '—'} | ${x.flips} |`);
process.exit(0);
