/* R's and a candidate's high-precision noise areas (noise-hp.mjs, or gc-fast's R/hp part) compared
   on the same pieces, file by file and gas (noise.md §2):
     node noise-hpcmp.mjs DATA G OUT --pairs=RH:CH[,RH:CH…] [--cand=TAG] [--boot=500]
   RH, CH: noise-hp.mjs's OUT/NAME.bin.gz; 'gate', gc-fast's G/R/hp part (R's own × 8, with R's
   full part's own flags and free areas); or 'full=TAG', a gc-fast run's full part (the plan's
   pieces, × 1). --cand: the candidate's gc-fast run, whose plan-size
   noise areas each CH's first set must equal (and R's full run RH's). For each run file and gas, the
   chromatograms not on their own, their first m sets of the plan's K pieces each (set 0: the plan's
   own; m the smaller count of the pair's: a run × 4's pieces are a run × 8's first four sets):
   - each set's ln(T_C/T_R), ln(HD_C/HD_R) (HD: the Harrell–Davis 95th percentile), and the share of
     R's pieces above the candidate's T less that above R's own T: their mean over the m sets with
     its se (the sets are independent draws of the plan);
   - all m sets pooled (T**, HD**), the candidate's over R's with the 95 % interval of the paired
     bootstrap (chromatograms resampled, each with all its pieces); the signed mean move of the top
     10 % pieces (of both runs' mean) in units of the RMS;
   - the plan-size T (set 0) of each against R's T* (sets 1 … m − 1), in units of T's sampling sd
     (leave one set out); the candidate's T* (its sets 1 … m − 1) over R's;
   - the decisions (the free areas, the same in both) at each one's set-0 T against those at R's T**.
   Then the means over the thresholds. Prints aggregates, counts and file names only. */
import { arg, positional, loadFiles, load, fin, mean, sdOf, rms, quant, e, rng, GASES } from '../../gc-fast/scripts/lib.mjs';
import { GN, hdq, T, signP2, loadGz } from './noise-lib.mjs';

const [DATA, G, OUT] = positional(), PAIRS = arg('pairs', '').split(',').filter(Boolean).map(s=> s.split(':')), CT = arg('cand', ''), NB = Number(arg('boot', 500));
if (!DATA || !G || !OUT || !PAIRS.length){ console.error('node noise-hpcmp.mjs DATA G OUT --pairs=RH:CH[,…] (gate, full=TAG or a noise-hp.mjs name) [--cand=TAG] [--boot=500]'); process.exit(1); }
const files = loadFiles(DATA, G), Z = rng(20261216), fullR = load(G, 'R', 'full', 'f'), fullC = CT ? load(G, CT, 'full', 'f') : null;
const atFull = new Map(fullR.items.map((it, q)=> [`${files[it.fi].name}|${it.j}`, q]));
// a run in noise-hp.mjs's layout: OUT/name.bin.gz; 'gate': gc-fast's R/hp part (its noise × 8) with R's full part's own flags and
// free areas; 'full=TAG': gc-fast's TAG/full part (× 1)
function hpRun(name){
  if (name !== 'gate' && !name.startsWith('full=')) return loadGz(OUT, name);
  const tag = name === 'gate' ? 'R' : name.slice(5), full = tag === 'R' ? fullR : load(G, tag, 'full', 'f');
  const src = name === 'gate' ? load(G, 'R', 'hp', 'f') : { items: full.items, mult: 1, noise: full.results.map(r=> Object.fromEntries(GASES.map(g=> [g, (r && r.gases[g] && r.gases[g].noise) || []]))) };
  const out = [];
  src.items.forEach((it, u)=>{
    const f = files[it.fi], r = full.results[atFull.get(`${f.name}|${it.j}`)];
    if (f.std) return;
    if (!out.length || out[out.length - 1].name !== f.name) out.push({ name: f.name, items: [] });
    out[out.length - 1].items.push({ j: it.j, own: !!r.own, free: Object.fromEntries(GASES.map(g=> [g, r.gases[g] ? r.gases[g].area : NaN])), noise: src.noise[u] || { h2: [], o2: [] } });
  });
  return { spec: tag, mult: src.mult, files: out };
}
const lnr = (a, b)=> fin(a) && fin(b) && a > 0 && b > 0 ? Math.log(a/b) : NaN, pct = v => fin(v) ? `${v >= 0 ? '+' : ''}${(100*v).toFixed(1)} %` : '—';
const above = (a, t)=> a.filter(v=> v > t).length/a.length;
// the set-0 noise areas against a plan-size run's: [bit-identical, of]
function sameAsFull(run, full){
  let n = 0, s = 0;
  if (!full) return [0, 0];
  for (const f of run.files) for (const x of f.items){
    const q = atFull.get(`${f.name}|${x.j}`), r = q === undefined ? null : full.results[q];
    for (const g of GASES){ const a = (r && r.gases[g] && r.gases[g].noise) || [], K = x.noise[g].length/run.mult; for (let i = 0; i < Math.min(a.length, K); i++){ n++; s += Object.is(a[i], x.noise[g][i]); } }
  }
  return [s, n];
}
const rows = [];
for (const [RH, CH] of PAIRS){
  // the first m = the smaller count of sets of both (the pieces are drawn in the same order: × 4's are × 8's first four sets)
  const A = hpRun(RH), B = hpRun(CH), m = Math.min(A.mult, B.mult), mOf = [A.mult, B.mult];
  const [sR, nR] = sameAsFull(A, fullR), [sC, nC] = sameAsFull(B, fullC);
  console.log(`${RH} (${A.spec}) and ${CH} (${B.spec}), × ${m}: set 0 bit-identical to the plan-size runs: R ${sR} of ${nR}${fullC ? `, ${CT} ${sC} of ${nC}` : ''}`);
  for (const fa of A.files){
    const fb = B.files.find(f=> f.name === fa.name);
    if (!fb) continue;
    for (const g of GASES){
      // the chromatograms not on their own, in both; each one's sets of K
      const xs = fa.items.filter(x=> !x.own && x.noise[g].length).map(x=> [x, fb.items.find(y=> y.j === x.j)]).filter(([x, y])=> y && !y.own && y.noise[g].length/B.mult === x.noise[g].length/A.mult);
      if (xs.length < 2) continue;
      const setOf = (x, i, who)=>{ const K = x.noise[g].length/mOf[who]; return x.noise[g].slice(i*K, (i + 1)*K); };
      const sets = who => Array.from({ length: m }, (_, i)=> xs.flatMap(p=> setOf(p[who], i, who)));
      const SR = sets(0), SC = sets(1), PR = SR.flat(), PC = SC.flat(), s = rms(PR);
      const per = SR.map((r, i)=> ({ T: lnr(T(SC[i]), T(r)), HD: lnr(hdq(SC[i]), hdq(r)), ex: above(r, T(SC[i])) - above(r, T(r)) }));
      // the pooled sets, paired bootstrap over the chromatograms
      const by = who => xs.map(p=> Array.from({ length: m }, (_, i)=> setOf(p[who], i, who)).flat()), bR = by(0), bC = by(1);
      const boot = Array.from({ length: NB }, ()=>{ const pick = xs.map(()=> Math.floor(Z.u()*xs.length)), a = pick.flatMap(i=> bR[i]), b = pick.flatMap(i=> bC[i]); return { T: lnr(T(b), T(a)), HD: lnr(hdq(b), hdq(a)) }; });
      const ord = PR.map((v, i)=> [(v + PC[i])/2, i]).filter(([v])=> fin(v)).sort((u, w)=> w[0] - u[0]), top = ord.slice(0, Math.ceil(0.1*ord.length)).map(([, i])=> (PC[i] - PR[i])/s);
      // against R's T* (sets 1 … m − 1); T's sampling sd at the plan's size: each set against the others (leave one out)
      const star = T(SR.slice(1).flat()), loo = SR.map((r, i)=> lnr(T(r), T(SR.filter((_, u)=> u !== i).flat()))), sdT = rms(loo);
      const all = T(PR), dec = (t, ref)=> xs.filter(([x])=> fin(x.free[g]) && (x.free[g] > t) !== (x.free[g] > ref)).length;
      const near = xs.filter(([x])=> fin(x.free[g]) && Math.abs(lnr(x.free[g], all)) < 2*sdT).length;
      rows.push({ name: fa.name.slice(0, 10), g, m, n: SR[0].length, per, T2: lnr(T(PC), T(PR)), HD2: lnr(hdq(PC), hdq(PR)), ciT: boot.map(b=> b.T), ciHD: boot.map(b=> b.HD), top: mean(top),
        exAll: above(PR, T(PC)) - above(PR, T(PR)), eR: lnr(T(SR[0]), star)/sdT, eC: lnr(T(SC[0]), star)/sdT, starC: lnr(T(SC.slice(1).flat()), star), sdT,
        dR: dec(T(SR[0]), all), dC: dec(T(SC[0]), all), dCC: dec(T(PC), all), near, gases: xs.length });
    }
  }
}
const ms = (v)=>{ const w = v.filter(fin); return `${pct(mean(w))} ± ${pct(sdOf(w)/Math.sqrt(w.length)).replace('+', '')}`; };
const ci = (v, b)=> `${pct(v)} [${pct(quant(b, 0.025))}, ${pct(quant(b, 0.975))}]`;
console.log(`\n# The candidate's noise areas against R's, × m on the same pieces\n`);
console.log('(per set: mean ± se over the m sets of ln(C/R), and the sets with C below R; pooled: all sets, with the paired bootstrap\'s 95 % interval; excess: the share of R\'s pieces above C\'s T less that above R\'s own, in points)\n');
console.log('| file | gas | m × N | per set: T; down of m | HD | excess | pooled: T** | HD** | excess | top 10 %: move / RMS | set 0 against R\'s T*, in T\'s sampling sd (its % ): R, C | C\'s T* over R\'s | decisions ≠ those at R\'s T**: R, C (C\'s T**); gases within 2 sd of T** |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const r of rows) console.log(`| ${r.name} | ${GN[r.g]} | ${r.m} × ${r.n} | ${ms(r.per.map(x=> x.T))}; ${r.per.filter(x=> x.T < 0).length} | ${ms(r.per.map(x=> x.HD))} | ${ms(r.per.map(x=> x.ex))} | ${ci(r.T2, r.ciT)} | ${ci(r.HD2, r.ciHD)} | ${pct(r.exAll)} | ${e(r.top, 4)} | ${e(r.eR, 2)}, ${e(r.eC, 2)} (${pct(r.sdT)}) | ${pct(r.starC)} | ${r.dR}, ${r.dC} (${r.dCC}) of ${r.gases}; ${r.near} |`);
const sets = rows.flatMap(r=> r.per), dn = sets.filter(x=> x.T < 0).length, up = sets.filter(x=> x.T > 0).length, hd = sets.filter(x=> x.HD < 0).length, hu = sets.filter(x=> x.HD > 0).length;
console.log(`\nOver ${rows.length} thresholds and ${sets.length} sets: ln(T_C/T_R) ${ms(sets.map(x=> x.T))} a set (down ${dn}, up ${up}, sign test p ${e(signP2(dn, dn + up), 3)}); ln(HD_C/HD_R) ${ms(sets.map(x=> x.HD))} (down ${hd}, up ${hu}, p ${e(signP2(hd, hd + hu), 3)}); excess above T ${ms(sets.map(x=> x.ex))}; pooled T** ${pct(mean(rows.map(r=> r.T2)))}, HD** ${pct(mean(rows.map(r=> r.HD2)))} (intervals below 0: ${rows.filter(r=> quant(r.ciHD, 0.975) < 0).length}, above: ${rows.filter(r=> quant(r.ciHD, 0.025) > 0).length}); top 10 % moved down in ${rows.filter(r=> r.top < 0).length} of ${rows.length}; set 0 against R's T*: RMS R ${e(rms(rows.map(r=> r.eR)), 3)}, C ${e(rms(rows.map(r=> r.eC)), 3)}, mean R ${e(mean(rows.map(r=> r.eR)), 3)}, C ${e(mean(rows.map(r=> r.eC)), 3)} sampling sd`);
process.exit(0);
