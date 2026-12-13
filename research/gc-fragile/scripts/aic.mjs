/* Which parameters the data support (plug.md §2.4): free-fit runs of models with parameters held,
   each against a base run, per chromatogram (the same points, N ≈ 290 of them), by the likelihood ratio
   N·Δχ²ᵣ/χ²ᵣ adjusted for the noise's correlation (÷2.75, shape.mjs's), with AIC (+2 a parameter)
   and BIC (+ln(N/2.75) a parameter), the parameters the solver frees (diag.nPar):
     node aic.mjs OUT BASE TAG...
   Prints, by set: how many chromatograms prefer the smaller model by AIC and by BIC, ΔAIC's median
   [10 %, 90 %], and the areas' move against the base (|ΔH₂|, |ΔO₂| in the base's sd: medians, and how
   many of the 2n move by ≥ 0.1 and ≥ 1 sd). Aggregates only. */
import { load, flat, e, med, quant } from './lib.mjs';

const [OUT, BASE, ...TAGS] = process.argv.slice(2), INFL = 2.75, NU = 290;
const B = flat(load(OUT, BASE)), key = w => JSON.stringify([w.spikes, w.excluded]);
console.log(`# Against ${BASE}: the smaller model preferred per chromatogram\n`);
console.log('| run | set | parameters (base) | AIC prefers it | BIC prefers it | ΔAIC median [10 %, 90 %] | \\|ΔH₂\\|, \\|ΔO₂\\| / sd: median | areas moved ≥ 0.1, ≥ 1 sd |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|');
for (const tag of TAGS){
  const R = flat(load(OUT, tag));
  for (const [s, inS] of [['runs', x => !x.std], ['standards', x => x.std]]){
    const I = R.map((_, i)=> i).filter(i=> inS(R[i]) && R[i].w && R[i].w.p && B[i].w && B[i].w.p && key(R[i].w) === key(B[i].w));
    const v = I.map(i=>{ const a = R[i].w, b = B[i].w, N = NU, dchi = N*(a.chi2r - b.chi2r)/b.chi2r/INFL, dk = a.diag.nPar - b.diag.nPar; return { aic: dchi + 2*dk, bic: dchi + dk*Math.log(N/INFL) }; });
    const z = k => I.map(i=> Math.abs(R[i].w.peaks[k].area - B[i].w.peaks[k].area)/B[i].w.peaks[k].sd), dz = k => med(z(k)), all = [...z(0), ...z(1)], A = v.map(x=> x.aic);
    console.log(`| ${tag} | ${s} | ${med(I.map(i=> R[i].w.diag.nPar))} (${med(I.map(i=> B[i].w.diag.nPar))}) | ${A.filter(x=> x < 0).length} of ${I.length} | ${v.filter(x=> x.bic < 0).length} | ${e(med(A), 1)} [${e(quant(A, 0.1), 1)}, ${e(quant(A, 0.9), 1)}] | ${e(dz(0))}, ${e(dz(1))} | ${all.filter(x=> x >= 0.1).length}, ${all.filter(x=> x >= 1).length} of ${all.length} |`);
  }
}
