/* The peak's shape at the best known minima (constraints.md §2): for each peak (H₂, O₂, S310) of
   the runs and the standards well defined there (area ≥ 10 sd), its two Gaussians labelled with
   the smaller one second (fc ≤ ½: μ + dm·σ, −dm, 1 − fc where fc > ½):
   - how many have a second Gaussian (fc ≥ 0.05), on which side, at what distance |dm| (in σ) and
     height ratio fc/(1 − fc) (the two Gaussians share σ: the height ratio is the weight ratio);
   - against the engine's fits on the same points: the side the engine's collapsed fits miss;
   - each internal parameter's median and spread (1.4826 × MAD), the empirical-Bayes prior these
     fits would give, against the engine's prior;
   - the library of typical shapes (engine.mjs's lib): each peak's runs' fits by kind (one Gaussian,
     the second on the left, on the right), each kind's median shape;
   - what O₂'s second Gaussian is: its presence, side, weight and the area it holds, against O₂'s
     size, H₂'s, S310's, the series and the injection's place in it (Spearman ρ), and its distance
     from O₂'s main Gaussian in seconds against in σ (a species elutes at a fixed time; a shape
     feature scales with σ); whether the data choose its side: from each run's best known fit, O₂'s
     second Gaussian put on the left and on the right (fc 0.25, dm ∓1.5) and the least-squares pass
     run from each, the two minima's cost difference; and whether consecutive injections keep the
     side.
     node shapes.mjs OUT
   The best known from every free-fit run in OUT (constraints.mjs's). Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { load, flat, costUnder, bestKnown, todayRuns, finitePoints, e, med, quant, mean, sdOf } from './lib.mjs';
import { engine } from './engine.mjs';

const OUT = process.argv[2];
const { E, method } = await engine('', path.join(OUT, 'engines'));
const files = v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin'))), byName = Object.fromEntries(files.map(f=> [f.name, f.d]));
const cost = costUnder(E, method, files);
const tags = todayRuns(OUT);
const B = bestKnown(OUT, tags, cost), base = flat(load(OUT, 'f0'));
const PK = ['H₂', 'O₂', 'S310'], INT = ['ls', 'dm', 'fc', 'lr1', 'lr2', 'w2'];
const PRIOR = { ls: [Math.log(0.5), 0.5], dm: [0, 0.7], fc: [0, 0.4], lr1: [Math.log(1), 0.7], lr2: [Math.log(4), 0.5], w2: [0.07, 0.03] };
// a peak's internal shape with the smaller Gaussian second
const shapeOf = (p, k)=>{ const o = 8*k, fc = p[o + 4], sw = fc > 0.5; return { ls: p[o + 2], dm: sw ? -p[o + 3] : p[o + 3], fc: sw ? 1 - fc : fc, lr1: p[o + 5], lr2: p[o + 6], w2: p[o + 7] }; };
const spread = a =>{ const m = med(a); return 1.4826*med(a.map(v=> Math.abs(v - m))); };

console.log(`# The shape at the best known minima (${tags.length} runs)\n`);
console.log('| set | peak | n (≥ 10 sd) | a second Gaussian (fc ≥ 0.05) | of them on the left | \\|dm\\|: median [10 %, 90 %] | height ratio: median [10 %, 90 %] | the engine\'s fit collapsed (fc < 0.05) where the best has one: left, right |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|');
const eb = {}, lib = {};
for (const [s, inS] of [['runs', x => !x.std], ['standards', x => x.std]]) PK.forEach((name, k)=>{
  const I = base.map((x, i)=> i).filter(i=> inS(base[i]) && base[i].w && base[i].w.p);
  const S = I.map(i=> ({ i, b: B.of(i, base[i].w).w })).filter(({ b })=> Math.abs(b.peaks[k].area) >= 10*b.peaks[k].sd).map(({ i, b })=> ({ i, q: shapeOf(b.p, k), e: shapeOf(base[i].w.p, k) }));
  const two = S.filter(v=> v.q.fc >= 0.05), left = two.filter(v=> v.q.dm < 0), miss = two.filter(v=> v.e.fc < 0.05);
  const dm = two.map(v=> Math.abs(v.q.dm)), hr = two.map(v=> v.q.fc/(1 - v.q.fc));
  console.log(`| ${s} | ${name} | ${S.length} | ${two.length} | ${left.length} | ${e(med(dm))} [${e(quant(dm, 0.1))}, ${e(quant(dm, 0.9))}] | ${e(med(hr))} [${e(quant(hr, 0.1))}, ${e(quant(hr, 0.9))}] | ${miss.filter(v=> v.q.dm < 0).length}, ${miss.filter(v=> v.q.dm >= 0).length} |`);
  if (s !== 'runs') return;
  eb[name] = Object.fromEntries(INT.map(c=>{ const a = (c === 'dm' ? two : S).map(v=> v.q[c]); return [c, [med(a), spread(a), a.length]]; }));
  lib[name] = [['one Gaussian', S.filter(v=> v.q.fc < 0.05)], ['on the left', left], ['on the right', two.filter(v=> v.q.dm >= 0)]].map(([kind, V])=> [kind, V.length, INT.map(c=> med(V.map(v=> v.q[c])))]);
});
console.log('\n## The empirical-Bayes priors of the runs (median, 1.4826 × MAD; dm of the fits with a second Gaussian), against the engine\'s\n');
console.log(`| peak | ${INT.join(' | ')} |\n|---|${INT.map(()=> '---:').join('|')}|`);
console.log(`| the engine's prior | ${INT.map(c=> `${e(PRIOR[c][0])} ± ${e(PRIOR[c][1])}`).join(' | ')} |`);
for (const [name, v] of Object.entries(eb)) console.log(`| ${name} | ${INT.map(c=> `${e(v[c][0])} ± ${e(v[c][1])} (${v[c][2]})`).join(' | ')} |`);
console.log('\n## The library: the runs\' fits by kind, each kind\'s median shape (internal units)\n');
console.log(`| peak | kind | n | ${INT.join(' | ')} |\n|---|---|---:|${INT.map(()=> '---:').join('|')}|`);
for (const [name, L] of Object.entries(lib)) for (const [kind, n, q] of L) console.log(`| ${name} | ${kind} | ${n} | ${q.map(v=> e(v)).join(' | ')} |`);

// what O₂'s second Gaussian is, at the best known minima of the runs and the standards
const rank = a =>{ const o = a.map((v, i)=> [v, i]).sort((x, y)=> x[0] - y[0]), r = new Array(a.length); o.forEach(([, i], k)=> { r[i] = k; }); return r; };
const rho = (a, b)=>{ const ra = rank(a), rb = rank(b), ma = mean(ra), mb = mean(rb); let sab = 0, sa = 0, sb = 0; ra.forEach((v, i)=>{ sab += (v - ma)*(rb[i] - mb); sa += (v - ma)**2; sb += (rb[i] - mb)**2; }); return sab/Math.sqrt(sa*sb); };
const O2 = base.map((x, i)=> i).filter(i=> base[i].w && base[i].w.p).map(i=>{ const b = B.of(i, base[i].w).w, q = shapeOf(b.p, 1), s = Math.exp(q.ls);
  return { x: base[i], b, q, two: q.fc >= 0.05, left: q.fc >= 0.05 && q.dm < 0, A: b.peaks[1].area, H: b.peaks[0].area, S: b.peaks[2].area, part: q.fc*b.peaks[1].area, dsec: q.dm*s, chi: b.chi2r }; });
console.log('\n## What O₂\'s second Gaussian is (the best known minima)\n');
console.log('| set | n | with one | on the left | on the right | weight: median | its area / O₂\'s: median [10 %, 90 %] | distance (s): median \\|·\\| [10 %, 90 %] | distance (σ): median \\|·\\| | ρ(weight, O₂ area) | ρ(its area, O₂ area) | ρ(weight, H₂ area) | ρ(weight, S310 area) | ρ(weight, place in the series) |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const [s, inS] of [['runs', x => !x.std], ['standards', x => x.std]]){
  const X = O2.filter(v=> inS(v.x)), T = X.filter(v=> v.two), fr = T.map(v=> v.part/v.A), ds = T.map(v=> Math.abs(v.dsec));
  console.log(`| ${s} | ${X.length} | ${T.length} | ${T.filter(v=> v.left).length} | ${T.filter(v=> !v.left).length} | ${e(med(T.map(v=> v.q.fc)))} | ${e(med(fr))} [${e(quant(fr, 0.1))}, ${e(quant(fr, 0.9))}] | ${e(med(ds))} [${e(quant(ds, 0.1))}, ${e(quant(ds, 0.9))}] | ${e(med(T.map(v=> Math.abs(v.q.dm))))} | ${e(rho(X.map(v=> v.two ? v.q.fc : 0), X.map(v=> v.A)))} | ${e(rho(X.map(v=> v.two ? v.part : 0), X.map(v=> v.A)))} | ${e(rho(X.map(v=> v.two ? v.q.fc : 0), X.map(v=> v.H)))} | ${e(rho(X.map(v=> v.two ? v.q.fc : 0), X.map(v=> v.S)))} | ${e(rho(X.map(v=> v.two ? v.q.fc : 0), X.map(v=> v.x.j)))} |`);
}
console.log('\nBy run file: the share of O₂ fits with a second Gaussian on the left, on the right; the distance\'s spread in seconds and in σ (CV over the fits with one on that side):\n');
console.log('| file | n | left | right | left: distance (s) median, CV | left: distance (σ) CV |');
console.log('|---|---:|---:|---:|---:|---:|');
for (const f of [...new Set(O2.filter(v=> !v.x.std).map(v=> v.x.file))]){
  const X = O2.filter(v=> v.x.file === f), Lf = X.filter(v=> v.left), d = Lf.map(v=> -v.dsec), dz = Lf.map(v=> -v.q.dm);
  console.log(`| ${f.slice(0, 36)} | ${X.length} | ${Lf.length} | ${X.filter(v=> v.two && !v.left).length} | ${e(med(d), 3)}, ${Lf.length > 2 ? e(sdOf(d)/mean(d)) : '—'} | ${Lf.length > 2 ? e(sdOf(dz)/mean(dz)) : '—'} |`);
}

// does the data choose the side? the least-squares pass from O₂'s second Gaussian on the left and on the right
const fit = E.fitDefaults(method.fit), win = method.windows[0], side = [];
for (const v of O2.filter(v=> !v.x.std)){
  const { t, y } = finitePoints(byName[v.x.file], v.x.j), c = [-1.5, 1.5].map(dm=>{ const p0 = Float64Array.from(v.b.p); p0[8 + 3] = dm; p0[8 + 4] = 0.25; const r = E.fitOnce(t, y, win, fit, { excluded: v.b.excluded, p0 }); return { cost: r.cost, q: shapeOf(r.p, 1), A: r.areas[1], sd: r.sd[1] }; });
  side.push({ v, d: c[1].cost - c[0].cost, both: c.every(r=> r.q.fc >= 0.05) && c[0].q.dm < 0 && c[1].q.dm > 0, dA: Math.abs(c[1].A - c[0].A)/c[0].sd });
}
const D = side.filter(s=> s.both), ad = D.map(s=> Math.abs(s.d));
console.log(`\nThe least-squares pass from O₂'s second Gaussian on the left and on the right (${side.length} runs): both stay on their side in ${D.length}; the two minima's cost difference |Δ|: median ${e(med(ad))}, < 1 in ${ad.filter(v=> v < 1).length}, < 4 in ${ad.filter(v=> v < 4).length}, the left lower in ${D.filter(s=> s.d > 0).length}; their O₂ areas apart by ${e(med(D.map(s=> s.dA)))} sd in median.`);
let same = 0, pairs = 0;
for (const f of [...new Set(O2.filter(v=> !v.x.std).map(v=> v.x.file))]){ const X = O2.filter(v=> v.x.file === f && v.two).sort((a, b)=> a.x.j - b.x.j); for (let q = 1; q < X.length; q++) if (X[q].x.j === X[q - 1].x.j + 1){ pairs++; same += X[q].left === X[q - 1].left; } }
const pl = O2.filter(v=> !v.x.std && v.two), fl = pl.filter(v=> v.left).length/pl.length;
console.log(`Consecutive injections with a second Gaussian: the same side in ${same} of ${pairs} pairs (${e(100*same/pairs, 0)} %; by chance ${e(100*(fl*fl + (1 - fl)*(1 - fl)), 0)} %).`);
