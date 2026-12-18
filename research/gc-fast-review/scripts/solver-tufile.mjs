/* T and U on every file, not only gate.mjs's hp ones: each run file's pooled thresholds (the Pt
   files, whose large H₂ peak the hp set leaves out, among them) and each standard's own, for
   candidates and R's path perturbations, against R's:
     node solver-tufile.mjs DATA OUT [--runs=TAG,…] [--nulls=TAG,…]
   On each threshold (a file or standard, a gas): the run's T and U as decideSeries makes them
   (lib.mjs verdictTU on the same pool: a run file's chromatograms not on their own, a standard's
   own), their ratio to R's and their difference in units of R's T's (U's) sampling sd (R's pool
   resampled with replacement, 200 draws). The nulls (R-n7, R-nM: R's path perturbed, the same
   pieces; R-sc: another draw of the pieces, T's sampling scatter itself; and any of nullfe.mjs's)
   give each threshold's tolerance: their largest |difference|. Prints the run files one by one
   and the standards in aggregate: aggregates only. */
import { arg, positional, loadFiles, load, has, GASES, rms, mean, med, sdOf, rng, verdictTU, e } from '../../gc-fast/scripts/lib.mjs';

const [DATA, OUT] = positional();
if (!DATA || !OUT){ console.error('node solver-tufile.mjs DATA OUT [--runs=TAG,…] [--nulls=TAG,…]'); process.exit(1); }
const RUNS = arg('runs', 'S-cholFeqfbnoLastJsdChol,S-cholFeqfbrobF6noLastJsdChol,RS-G').split(',').filter(t=> has(OUT, t, 'full', 'f'));
const NULLS = arg('nulls', 'R-n7,R-nM,R-feTscale,R-feTnudge,R-sc').split(',').filter(t=> has(OUT, t, 'full', 'f'));
const files = loadFiles(DATA, OUT), R = load(OUT, 'R', 'full', 'f'), items = R.items, Z = rng(5);
const runs = Object.fromEntries([...RUNS, ...NULLS].map(t=> [t, load(OUT, t, 'full', 'f')]));
const noiseOf = (run, q, g)=> (run.results[q].gases[g] || {}).noise || [];
// the thresholds: each run file's pooled one, each standard's own, by gas: { name, std, pool(run) }
const TH = [];
files.forEach((f, fi)=>{
  const qs = items.map((it, q)=> it.fi === fi ? q : -1).filter(q=> q >= 0);
  for (const g of GASES){
    if (f.std) qs.forEach(q=> TH.push({ name: `${f.name.slice(0, 13)} #${items[q].j + 1}`, std: true, g, pool: run => noiseOf(run, q, g) }));
    else TH.push({ name: f.name.slice(0, 22), std: false, g, pool: run => qs.filter(q=> !run.results[q].own).flatMap(q=> noiseOf(run, q, g)) });
  }
});
for (const t of TH){
  const a = t.pool(R);
  t.R = verdictTU(a);
  const boot = Array.from({ length: 200 }, ()=> verdictTU(a.map(()=> a[Math.floor(Z.u()*a.length)])));
  t.sT = sdOf(boot.map(v=> v.T)); t.sU = sdOf(boot.map(v=> v.U));
  t.z = Object.fromEntries(Object.entries(runs).map(([tag, run])=>{ const v = verdictTU(t.pool(run)); return [tag, { rT: v.T/t.R.T, rU: v.U/t.R.U, T: (v.T - t.R.T)/t.sT, U: (v.U - t.R.U)/t.sU }]; }));
}
const tol = (t, k, nulls)=> Math.max(0, ...nulls.map(n=> Math.abs(t.z[n][k])));
const PATH = NULLS.filter(n=> n !== 'R-sc');
console.log(`${TH.filter(t=> !t.std).length} run-file thresholds, ${TH.filter(t=> t.std).length} standards' own; (X − X_R) / X_R's sampling sd, T | U; the tolerance: R's path nulls' largest |·| (${PATH.join(', ')}); R-sc: another draw of the pieces\n`);
console.log(`| run file, gas | N | ${[...RUNS, ...NULLS].join(' | ')} | path nulls' largest \\|·\\| | T ratio: ${RUNS.join(', ')} |\n|---|---:|${[...RUNS, ...NULLS].map(()=> '---:').join('|')}|---:|---:|`);
for (const t of TH.filter(x=> !x.std)) console.log(`| ${t.name} ${t.g === 'h2' ? 'H₂' : 'O₂'} | ${t.pool(R).length} | ${[...RUNS, ...NULLS].map(k=> `${e(t.z[k].T, 3)} \\| ${e(t.z[k].U, 3)}`).join(' | ')} | ${e(tol(t, 'T', PATH), 2)} \\| ${e(tol(t, 'U', PATH), 2)} | ${RUNS.map(k=> `×${e(t.z[k].rT, 4)}`).join(', ')} |`);
// the standards in aggregate, and the run files'
console.log(`\n| run | run files: RMS of ΔT, ΔU (sd) | largest \\|ΔT\\|, \\|ΔU\\| | beyond the path nulls' largest (T, U) | standards: RMS of ΔT, ΔU (sd) | mean ΔT, ΔU | median ΔT, ΔU | largest \\|ΔT\\|, \\|ΔU\\| | thresholds moved by > 1 sd (T, U): up, down |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|`);
for (const k of [...RUNS, ...NULLS]){
  const F = TH.filter(t=> !t.std), S = TH.filter(t=> t.std), others = PATH.filter(n=> n !== k);
  const agg = (L, key)=> [e(rms(L.map(t=> t.z[k][key])), 3), e(Math.max(...L.map(t=> Math.abs(t.z[k][key]))), 2)];
  const [fT, fTm] = agg(F, 'T'), [fU, fUm] = agg(F, 'U'), [sT, sTm] = agg(S, 'T'), [sU, sUm] = agg(S, 'U');
  const by = key => S.map(t=> t.z[k][key]), ud = key => `${by(key).filter(v=> v > 1).length}/${by(key).filter(v=> v < -1).length}`;
  console.log(`| ${k} | ${fT}, ${fU} | ${fTm}, ${fUm} | ${F.filter(t=> Math.abs(t.z[k].T) > tol(t, 'T', others)).length}, ${F.filter(t=> Math.abs(t.z[k].U) > tol(t, 'U', others)).length} of ${F.length} | ${sT}, ${sU} | ${e(mean(by('T')), 2)}, ${e(mean(by('U')), 2)} | ${e(med(by('T')), 2)}, ${e(med(by('U')), 2)} | ${sTm}, ${sUm} | ${ud('T')}, ${ud('U')} of ${S.length} |`);
}
process.exit(0);
