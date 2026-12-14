/* Which flow each element follows (README §2.4): the TCD's makeup was 5 mL/min in A and 0 in B, so from A to B a time
   tied to the inlet's flow stretches ×1.5 (42 → 28 mL/min) and one tied to the cell's ×19/14 (19 → 14 mL/min). Each
   pair's second stack as the first one's recovered pulse ⊗ kernel.mjs's parametric kernel, fitted under:
   - inlet: the exponential stretched ×1.5 from τA = V/F (the loop over the inlet's flow), nothing else of it free;
   - inlet, τ free: ×1.5 from a τA of its own;
   - cell: ×19/14 from a τA of its own (V_cell = τA·19 mL/min);
   - free: the stretch r and τA both free;
   - none: no exponential stretched (r = 1);
   every model with its shift, its Gaussian Δσ² and its slow fraction added (w, c) free; for the gases, the cell's model
   against the inlet's with τ free. S310 (no injector) is read in its core (offsets ≤ 1.8 s from its apex, A's pulse on
   −2 … 2 s, no slow fraction: A's S310 carries a shelf of 4–6 % at 2.2–3 s that B's lacks, which would otherwise take
   the fit), with also cell, τA = V/F: the gases' washout (τ1 ≈ V/F in A, README §3.2) as if it were a stirred volume
   at the cell, which S310, passing the cell, would then carry too.
   Δχ² against the free model (S310: none) in the units of the detector's correlated noise (÷ 2.75, gc-fragile
   inflation.mjs); each number with its 95 % interval from a two-stage bootstrap (the files, then the chromatograms in
   each; A's pulse and B's equations redone, the alignment kept). Then the profile of χ² in r (each r: the rest free).
     node scaling.mjs OUT [--run=f-p2c+tolF6+rebound] [--boot=60]
   Prints aggregates only. */
import { stackOf, refine, resample, edges, lcg, vfOf, fmt } from './lib.mjs';
import { problem, pulseOf, fit, R_INLET, R_CELL } from './kernel.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT = process.argv[2], RUN = arg('run', 'f-p2c+tolF6+rebound'), NB = +arg('boot', 60), INFL = 2.75, CORE = 1.8, rnd = lcg(20261214);
const GEN = [{ r: 1.5, tB: 0.5 }, { r: 1.2, tB: 0.7 }, { r: 2, tB: 0.4 }, { r: 1.1, tB: 0.2 }];
const MODELS = {
  inlet: vf => [{ r: R_INLET, tB: R_INLET*vf }, []],
  'inlet, τ free': ()=> [{ r: R_INLET }, [{ tB: 0.5 }, { tB: 0.8 }]],
  cell: ()=> [{ r: R_CELL }, [{ tB: 0.5 }, { tB: 0.8 }, { tB: 0.2 }]],
  free: ()=> [{}, GEN],
  none: ()=> [{ r: 1, tB: 0.5 }, []],
  'cell, τA = V/F': vf => [{ r: R_CELL, tB: R_CELL*vf }, []],
};
const PAIRS = [['H2 A', 'H2 B', 'gas'], ['O2 A', 'O2 B', 'gas'], ['S310 A', 'S310 B', 's310'], ['H2 std', 'H2 B', 'same'], ['O2 std small', 'O2 B', 'same']];
const USE = { gas: ['inlet', 'inlet, τ free', 'cell', 'free', 'none'], s310: ['none', 'free', 'cell', 'cell, τA = V/F'], same: ['free', 'none'] };
const q = (a, p)=>{ const s = a.filter(Number.isFinite).sort((x, y)=> x - y); return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.round(p*(s.length - 1))))] : NaN; };
const ci = (v, a, d = 3)=> `${fmt(v, d)} [${fmt(q(a, 0.025), d)}, ${fmt(q(a, 0.975), d)}]`;
const rows = [], profiles = [], cmp = [];
// an item's points up to the core's end (S310)
const core = it =>{ const k = [...it.u.keys()].filter(i=> it.u[i] <= CORE); return { ...it, u: Float64Array.from(k, i=> it.u[i]), z: Float64Array.from(k, i=> it.z[i]) }; };
for (const [a, b, kind] of PAIRS){
  const SA = await stackOf(OUT, RUN, a), SB = await stackOf(OUT, RUN, b), vf = vfOf(SA.items[0].file), cut = kind === 's310';
  const A = cut ? { ...SA, items: SA.items.map(core), e: edges(-2, 2) } : SA, B = cut ? { ...SB, items: SB.items.map(core) } : SB, held = cut ? { w: 0, c: 2.5 } : {};
  const rA = refine([{ items: A.items, kern: { sigma: 0.25 } }], A.e, { iters: 2 });
  const fitAll = (P, prev)=> Object.fromEntries(USE[kind].map(name =>{ const [fixed, starts] = MODELS[name](vf); return [name, fit(P, { ...fixed, ...held }, prev ? [prev[name].th, ...starts.slice(0, 1)] : starts)]; }));
  const P = problem(rA.p, A.e, B.items, A.gas), best = fitAll(P, null);
  const boot = Array.from({ length: NB }, ()=> fitAll(problem(pulseOf(resample(A.items, x=> x.file, rnd), A.e), A.e, resample(B.items, x=> x.file, rnd), A.gas), best));
  const ref = kind === 's310' ? 'none' : 'free';
  for (const name of USE[kind]){
    const th = best[name].th, at = k => boot.map(r=> r[name].th[k]), dchi = r => (r[name].chi2 - r[ref].chi2)/INFL;
    const tA = name === 'none' ? '—' : ci(th.tB/th.r, boot.map(r=> r[name].th.tB/r[name].th.r)), rel = name === 'none' || kind !== 'gas' ? '—' : fmt(th.tB/th.r/vf, 2);
    rows.push(`| ${a} → ${b} | ${name} | ${ci(dchi(best), boot.map(dchi), 1)} | ${ci(th.r, at('r'), 2)} | ${tA} | ${rel} | ${ci(th.ds2, at('ds2'))} | ${ci(th.w, at('w'))} | ${ci(th.c, at('c'), 2)} |`);
  }
  if (kind === 'gas'){ const d = r => (r.cell.chi2 - r['inlet, τ free'].chi2)/INFL; cmp.push(`| ${a} → ${b} | ${ci(d(best), boot.map(d), 1)} | ${boot.filter(r=> d(r) > 0).length} of ${NB} |`); }
  if (!cut){
    const prof = [1, 1.1, 1.2, 1.3, R_CELL, 1.4, 1.5, 1.6, 1.8, 2, 2.4].map(r=> fit(P, { r }, [{ tB: best.free.th.tB }, { tB: 0.05 }, { tB: 0.4 }, { tB: 0.8 }]).chi2);
    profiles.push(`| ${a} → ${b} | ${prof.map(c=> fmt((c - best.free.chi2)/INFL, 1)).join(' | ')} |`);
  }
  console.error(`${a} → ${b} done`);
}
console.log(`run ${RUN}, ${NB} bootstrap draws\n`);
console.log('| pair | model | Δχ² (noise units) | r | τA (s) | τA / V/F | Δσ² (s²) | w added | c (s) |\n|---|---|---:|---:|---:|---:|---:|---:|---:|');
rows.forEach(r=> console.log(r));
console.log('\nThe cell\'s model against the inlet\'s with τ free (Δχ², noise units; > 0: the inlet\'s fits better):\n\n| pair | Δχ² | draws with the inlet\'s better |\n|---|---:|---:|');
cmp.forEach(r=> console.log(r));
console.log('\nΔχ² (noise units) against the free model, r held at:\n\n| pair | 1 | 1.1 | 1.2 | 1.3 | 19/14 | 1.4 | 1.5 | 1.6 | 1.8 | 2 | 2.4 |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
profiles.forEach(r=> console.log(r));
