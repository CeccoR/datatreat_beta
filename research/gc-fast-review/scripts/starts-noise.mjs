/* The noise areas of a candidate against R's, piece by piece (the same pieces: the same chromatograms,
   the same seeded places), from the stored full runs of gc-fast's ref.mjs:
     node starts-noise.mjs DATA OUT --cand=TAG [--ref=R] [--hp=TAG]
   For each file (its pooled pieces, the chromatograms on their own apart) and gas: the RMS of the
   noise areas and their ratio, the threshold T and the limit U of each, T's shift in units of T's
   sampling sd (R's pool resampled), how many pieces moved by more than 0.1 and 1 of the RMS and, of
   those that moved by more than 1, how many grew in magnitude; where R has high-precision noise fits
   (hp: R's own, or --hp's, a run of R's spec with its hp part), each one's T against them. Then the whole: the log RMS ratio and T's shift pooled, with a
   bootstrap interval over the pieces. The chromatograms on their own (each its own 19 pieces and
   threshold, their largest) summed up by file and gas: the mean of the same statistics over them, and
   how many of their thresholds went down. Prints aggregates only. */
import { arg, positional, loadFiles, load, loadOr, GASES, fin, mean, sdOf, rms, quant, e, rng, verdictTU } from '../../gc-fast/scripts/lib.mjs';

const [DATA, OUT] = positional(), RT = arg('ref', 'R'), CT = arg('cand');
if (!DATA || !OUT || !CT){ console.error('node starts-noise.mjs DATA OUT --cand=TAG [--ref=R]'); process.exit(1); }
const files = loadFiles(DATA, OUT), R = load(OUT, RT, 'full', 'f'), C = load(OUT, CT, 'full', 'f'), HP = loadOr(OUT, arg('hp', RT), 'hp', 'f');
const items = R.items, G = { h2: 'H₂', o2: 'O₂' }, U = rng(20261215);
const noiseOf = (run, q, g)=> (run.results[q] && run.results[q].gases[g] && run.results[q].gases[g].noise) || [];
// T's sampling sd: the pool resampled with replacement, 200 times
const sdT = a => sdOf(Array.from({ length: 200 }, ()=> verdictTU(a.map(()=> a[Math.floor(U.u()*a.length)])).T));
const groups = new Map();
items.forEach((it, q)=>{
  const key = R.results[q].own ? `${it.fi}:${it.j}` : `${it.fi}`;
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push(q);
});
const rows = [], all = [], own = [];
for (const [key, qs] of groups){
  const f = files[Number(key.split(':')[0])];
  for (const g of GASES){
    const pr = [], pc = [];
    qs.forEach(q=>{ const a = noiseOf(R, q, g), b = noiseOf(C, q, g); if (a.length === b.length) a.forEach((v, i)=>{ if (fin(v) && fin(b[i])){ pr.push(v); pc.push(b[i]); } }); });
    if (pr.length < 19) continue;
    const s = rms(pr), vr = verdictTU(pr), vc = verdictTU(pc), st = sdT(pr), su = sdOf(Array.from({ length: 200 }, ()=> verdictTU(pr.map(()=> pr[Math.floor(U.u()*pr.length)])).U));
    const d = pc.map((v, i)=> Math.abs(v - pr[i])/s), big = d.map((v, i)=> v > 1 ? i : -1).filter(i=> i >= 0);
    let hp = null;
    if (HP){
      const hq = new Map(HP.items.map((it, u)=> [`${it.fi}:${it.j}`, u])), pool = qs.flatMap(q=>{ const u = hq.get(`${items[q].fi}:${items[q].j}`); return u === undefined || !HP.noise[u] ? [] : HP.noise[u][g] || []; });
      if (pool.length >= 2*pr.length) hp = verdictTU(pool);
    }
    const row = { name: f.name.slice(0, 22), g, n: pr.length, rmsR: s, rmsC: rms(pc), TR: vr.T, TC: vc.T, UR: vr.U, UC: vc.U, sT: st, sU: su,
      m01: d.filter(v=> v > 0.1).length/d.length, m1: big.length/d.length, grew: big.filter(i=> Math.abs(pc[i]) > Math.abs(pr[i])).length, nBig: big.length,
      shrink: pc.filter((v, i)=> Math.abs(v) < Math.abs(pr[i])).length/pc.length, meanR: mean(pr), meanC: mean(pc), hp, pr, pc };
    if (key.includes(':')) own.push(row);
    else { rows.push(row); all.push(row); }
  }
}
console.log(`# Noise areas: ${CT} against ${RT}, piece by piece (the files' pooled pieces)\n`);
console.log('| file | gas | pieces | T_R / RMS; sd(T) / RMS | RMS C / R | mean C, R (RMS) | T: (C − R) / sd(T) | T, U: C / R | U: (C − U_R) / sd(U) | moved > 0.1, > 1 RMS | of > 1: grew | \\|C\\| < \\|R\\| | T − T_hp (sd): R, C; T / T_hp: R, C |\n|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const r of rows) console.log(`| ${r.name} | ${G[r.g]} | ${r.n} | ${e(r.TR/r.rmsR, 3)}; ${e(r.sT/r.rmsR, 3)} | ${e(r.rmsC/r.rmsR, 3)} | ${e(r.meanC/r.rmsR, 3)}, ${e(r.meanR/r.rmsR, 3)} | ${e((r.TC - r.TR)/r.sT, 2)} | ${e(r.TC/r.TR, 3)}, ${e(r.UC/r.UR, 3)} | ${e((r.UC - r.UR)/r.sU, 2)} | ${e(100*r.m01, 1)} %, ${e(100*r.m1, 1)} % | ${r.grew}/${r.nBig} | ${e(100*r.shrink, 1)} % | ${r.hp ? `${e((r.TR - r.hp.T)/r.sT, 2)}, ${e((r.TC - r.hp.T)/r.sT, 2)}; ${e(r.TR/r.hp.T, 3)}, ${e(r.TC/r.hp.T, 3)}` : '—'} |`);
// the chromatograms on their own, by file and gas
for (const name of new Set(own.map(r=> r.name))) for (const g of GASES){
  const o = own.filter(r=> r.name === name && r.g === g);
  if (!o.length) continue;
  console.log(`| ${name} (${o.length} on their own) | ${G[g]} | ${o[0].n} each | ${e(mean(o.map(r=> r.TR/r.rmsR)), 3)}; ${e(mean(o.map(r=> r.sT/r.rmsR)), 3)} | ${e(Math.exp(mean(o.map(r=> Math.log(r.rmsC/r.rmsR)))), 3)} | | ${e(mean(o.map(r=> (r.TC - r.TR)/r.sT)), 2)} (down in ${o.filter(r=> r.TC < r.TR).length}, up in ${o.filter(r=> r.TC > r.TR).length}) | ${e(Math.exp(mean(o.filter(r=> r.TR > 0 && r.TC > 0).map(r=> Math.log(r.TC/r.TR)))), 3)}, ${e(Math.exp(mean(o.map(r=> Math.log(r.UC/r.UR)))), 3)} | ${e(mean(o.map(r=> (r.UC - r.UR)/r.sU)), 2)} | ${e(100*mean(o.map(r=> r.m01)), 1)} %, ${e(100*mean(o.map(r=> r.m1)), 1)} % | ${o.reduce((s, r)=> s + r.grew, 0)}/${o.reduce((s, r)=> s + r.nBig, 0)} | ${e(100*mean(o.map(r=> r.shrink)), 1)} % | ${o.filter(r=> r.hp).map(r=> `${e((r.TR - r.hp.T)/r.sT, 2)}, ${e((r.TC - r.hp.T)/r.sT, 2)}`).join('; ') || '—'} |`);
}
// the whole: pieces resampled within each file and gas, 400 times
const lr = rs => mean(rs.map(r=> Math.log(rms(r.pc)/rms(r.pr)))), dT = rs => mean(rs.map(r=> (verdictTU(r.pc).T - verdictTU(r.pr).T)/r.sT));
const boot = fn => Array.from({ length: 400 }, ()=> fn(all.map(r=>{ const ix = r.pr.map(()=> Math.floor(U.u()*r.pr.length)); return { ...r, pr: ix.map(i=> r.pr[i]), pc: ix.map(i=> r.pc[i]) }; })));
const ci = a => `[${e(quant(a, 0.025), 3)}, ${e(quant(a, 0.975), 3)}]`;
for (const g of [...GASES, null]){
  const rs = all.filter(r=> !g || r.g === g), bl = boot(x=> lr(x.filter(r=> !g || r.g === g))), bt = boot(x=> dT(x.filter(r=> !g || r.g === g)));
  console.log(`\n${g ? G[g] : 'Both gases'} (${rs.length} file-gas pools, ${rs.reduce((s, r)=> s + r.n, 0)} pieces): mean log(RMS C / R) ${e(lr(rs), 4)} ${ci(bl)}; mean T shift ${e(dT(rs), 3)} sd(T) ${ci(bt)}; moved > 1 RMS ${e(100*mean(rs.map(r=> r.m1)), 1)} %, of them grew ${rs.reduce((s, r)=> s + r.grew, 0)}/${rs.reduce((s, r)=> s + r.nBig, 0)}`);
}
// T and U as gc-fast-noise reads them: ln(C / R) over the pooled thresholds
for (const k of ['T', 'U']){
  const l = all.filter(r=> r[`${k}R`] > 0 && r[`${k}C`] > 0).map(r=> Math.log(r[`${k}C`]/r[`${k}R`]));
  console.log(`\n${k}: ln(C / R) over the ${l.length} pooled thresholds: mean ${e(100*mean(l), 2)} %, RMS ${e(100*rms(l), 2)} %, largest |${e(100*Math.max(...l.map(Math.abs)), 2)}| %`);
}
process.exit(0);
