/* The fragility map: how far each chromatogram's free fit moves under perturbations that should
   not matter (twins of a base run: the rounding null, a nudged start, the data scaled), and what
   the fragile ones have in common.
     node map.mjs OUT BASE TWIN... [--list]
   A fit is fragile when, under some twin, an area moves by more than 0.1 of its sd, an sd by more
   than 0.1 of itself, or χ²ᵣ by more than 0.1 of its own sd. --list: each fragile fit. */
import { load, fragility, e, med } from './lib.mjs';

const args = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const [OUT, BASE, ...TW] = args;
const F = fragility(load(OUT, BASE), TW.map(t=> load(OUT, t)));
const has = F.filter(x=> x.w && x.w.p);
const sets = { runs: x => !x.std, standards: x => x.std };
const LIM = { 2: [Math.log(0.15), Math.log(1.2)], 3: [-3, 3], 4: [0, 0.9], 5: [Math.log(0.05), Math.log(3)], 6: [Math.log(0.5), Math.log(8)], 7: [0, 0.5] };
const atBound = (p, k)=> Object.entries(LIM).filter(([j, [lo, hi]])=> Math.min(p[8*k + +j] - lo, hi - p[8*k + +j]) < 1e-6*(hi - lo)).map(([j])=> ['', '', 'ls', 'dm', 'fc', 'lr1', 'lr2', 'w2'][j]);

console.log(`# Fragility: ${BASE} against ${TW.join(', ')} (${has.length} free fits)\n`);
console.log('| twin | set | n | area > 0.1 sd: H₂, O₂ | area ≥ 1 sd: H₂, O₂ | sd > 0.1 | χ²ᵣ > 0.1 sd | any > 0.1 | other points fitted | twin\'s cost lower / higher |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const [ti, t] of [...TW.map((t, i)=> [i, t]), [-1, 'any']]) for (const [s, inS] of Object.entries(sets)){
  const X = has.filter(inS), M = x => ti < 0 ? x.m : [x.m[ti]];
  const cnt = f => X.filter(x=> M(x).some(m=> m && f(m))).length;
  const fr = X.filter(x=> M(x).some(m=> m && m.worst > 0.1));
  const lower = ti < 0 ? '' : `${fr.filter(x=> x.m[ti].same && x.m[ti].dcost < 0).length} / ${fr.filter(x=> x.m[ti].same && x.m[ti].dcost > 0).length}`;
  console.log(`| ${t} | ${s} | ${X.length} | ${cnt(m=> m.dz.h2 > 0.1)}, ${cnt(m=> m.dz.o2 > 0.1)} | ${cnt(m=> m.dz.h2 >= 1)}, ${cnt(m=> m.dz.o2 >= 1)} | ${cnt(m=> Math.max(m.dsd.h2, m.dsd.o2) > 0.1)} | ${cnt(m=> m.dchi > 0.1)} | **${fr.length}** | ${cnt(m=> m.worst > 0.1 && !m.same)} | ${lower} |`);
}

// what the fragile fits have in common, against the others
const frag = x => x.worst > 0.1;
const traits = {
  'O₂ area, median': X => e(med(X.map(x=> x.w.peaks[1].area)), 0),
  'O₂ area / its sd, median': X => e(med(X.map(x=> x.w.peaks[1].area/x.w.peaks[1].sd)), 0),
  'χ²ᵣ, median': X => e(med(X.map(x=> x.w.chi2r)), 2),
  'χ²ᵣ > 4': X => X.filter(x=> x.w.chi2r > 4).length,
  'robust pass at its cap (no convergence)': X => X.filter(x=> x.w.diag && x.w.diag.robustStatus === 0).length,
  'restarted': X => X.filter(x=> x.w.restarted).length,
  'restart won': X => X.filter(x=> x.w.restartWon).length,
  'zones excluded': X => X.filter(x=> x.w.excluded.length).length,
  'S310 < 0': X => X.filter(x=> x.w.peaks[2].area < 0).length,
  'a shape parameter at a limit (H₂, O₂, S310)': X => [0, 1, 2].map(k=> X.filter(x=> atBound(x.w.p, k).length).length).join(', '),
  'evaluations, median': X => e(med(X.map(x=> x.w.nfevTotal)), 0),
};
console.log('\n## The fragile fits against the others\n');
console.log(`| | ${Object.keys(sets).flatMap(s=> [`${s}: fragile`, `${s}: the others`]).join(' | ')} |`);
console.log(`|---|${Object.keys(sets).map(()=> '---:|---:').join('|')}|`);
for (const [k, f] of Object.entries(traits)) console.log(`| ${k} | ${Object.values(sets).flatMap(inS=> [f(has.filter(x=> inS(x) && frag(x))), f(has.filter(x=> inS(x) && !frag(x)))]).join(' | ')} |`);
console.log(`| n | ${Object.values(sets).flatMap(inS=> [has.filter(x=> inS(x) && frag(x)).length, has.filter(x=> inS(x) && !frag(x)).length]).join(' | ')} |`);

if (process.argv.includes('--list')){
  console.log('\n## Each fragile fit (the twin that moves it most)\n');
  console.log('| file | # | twin | Δ/sd H₂, O₂ | Δ/area O₂ | Δsd/sd | Δχ²ᵣ/sd | cost twin − base | same points | χ²ᵣ | O₂ area | S310 | robust capped | restarted (won) | at a limit |');
  console.log('|---|---:|---|---:|---:|---:|---:|---:|---|---:|---:|---:|---|---|---|');
  for (const x of has.filter(frag).sort((a, b)=> b.worst - a.worst)){
    const m = x.m[x.by], w = x.w;
    console.log(`| ${x.file.slice(0, 34)} | ${x.j + 1} | ${TW[x.by]} | ${e(m.dz.h2)}, ${e(m.dz.o2)} | ${e(100*m.rel.o2, 2)} % | ${e(Math.max(m.dsd.h2, m.dsd.o2))} | ${e(m.dchi)} | ${e(m.dcost, 3)} | ${m.same ? 'yes' : 'no'} | ${e(w.chi2r)} | ${e(w.peaks[1].area, 0)} | ${e(w.peaks[2].area, 1)} | ${w.diag && w.diag.robustStatus === 0 ? 'yes' : 'no'} | ${w.restarted ? 'yes' : 'no'}${w.restartWon ? ' (won)' : ''} | ${[0, 1, 2].map(k=> atBound(w.p, k).join('+') || '–').join(' / ')} |`);
  }
}
