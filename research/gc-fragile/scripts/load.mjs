/* Does the peak's shape change with its area? (load.md) For H₂ and O₂ apart, over the runs and the
   CALS standards:
     node load.mjs OUT [--models=psaw,plugr+limR]
   1. Model-free descriptors: each peak isolated from today's free fit (OUT/f0.bin: the window's points
      less its baseline, its step and the other peaks, this peak's own model not used), then from the
      points alone: the apex (a parabola through the three highest points: its time and height), the
      half-widths from the apex to the crossings of 50, 10 and 5 % of the height on each side (linear
      between points), FWHM, the asymmetry R10/L10, the area (the points summed over apex − 8σ̂ …
      apex + 15σ̂, σ̂ = the half-width at half height over 1.177) over the height, and the centroid,
      sd and skewness over the same span.
   2. By level (a run file's chromatograms; the standards of one concentration), each descriptor's
      median. The run files differ in their conditions (flow, column), so a load trend is taken within
      one set of conditions only: across the standards' levels (one file), a weighted line over the
      levels (weights from each level's scatter, the CI scaled by the fit's χ²ᵣ where above 1) and a
      threshold model (flat to A0, then linear) against it by AIC; within each run file, a line through
      its injections (the slope's median over the files, how many files find it at |t| > 2) and
      Spearman ρ with the area and with the run order (which the area follows in a run).
   3. The mechanisms' signatures within the standards: the apex's shift, the front and the rear in
      absolute time, against the load (Langmuir's common rear).
   4. The free fits' shape parameters against the area (today's model and each of --models at its run
      OUT/f-M.bin): Spearman ρ within the O₂ standards and within the runs (median over the files), and
      the χ²ᵣ against the area.
   5. Each of --models' free-fit areas against today's, by area bin (runs and standards apart).
   6. The six largest standards one by one (the 3 H₂ standards' H₂, the 3 largest O₂ standards' O₂):
      the free fits' χ²ᵣ, today's and each model's, and each model's area against today's. Prints
      aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { load, flat, finitePoints, strideOf, e, med, quant, fin } from './lib.mjs';
import { engine } from './engine.mjs';

const arg = k =>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3).split(',').filter(Boolean) : []; };
const OUT = process.argv[2], MODELS = arg('models'), GAS = [['H₂', 0], ['O₂', 1]];
const files = v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin'))), byName = Object.fromEntries(files.map(f=> [f.name, f.d]));
const { E, method } = await engine('', path.join(OUT, 'engines'));
const fit = E.fitDefaults(method.fit), win = method.windows[0], R = flat(load(OUT, 'f0'));

// the descriptors of peak k of a chromatogram (x: a flat() entry of today's free fits)
function describe(x, k){
  const { t, y } = finitePoints(byName[x.file], x.j), w = x.w, P = E.windowProblem(t, y, win, fit, w.excluded);
  const { tw, yw, tc } = P, N = tw.length, m = E.windowModelK(Float64Array.from(w.p), tw, tc, 3, 1, 2, true, undefined, ['mix', 'mix', 'mix']);
  const yk = Float64Array.from(yw, (v, i)=> v - m.base[i] - m.comp.reduce((s, c, q)=> q === k ? s : s + c[i], 0));
  let ia = -1;
  for (let i = 0; i < N; i++) if (Math.abs(tw[i] - w.p[8*k + 1]) < 1.5 && (ia < 0 || yk[i] > yk[ia])) ia = i;
  if (ia < 1 || ia > N - 2) return null;
  const [a, b, c] = [yk[ia - 1], yk[ia], yk[ia + 1]], den = a - 2*b + c, dt = tw[ia + 1] - tw[ia];
  const off = den < 0 ? Math.max(-0.5, Math.min(0.5, 0.5*(a - c)/den)) : 0, tA = tw[ia] + off*dt, h = b - 0.25*(a - c)*off;
  if (!(h > 0)) return null;
  const cross = (q, dir)=>{ for (let i = ia; i + dir >= 0 && i + dir < N; i += dir) if (yk[i + dir] < q*h) return Math.abs(tw[i] + (tw[i + dir] - tw[i])*(yk[i] - q*h)/(yk[i] - yk[i + dir]) - tA); return NaN; };
  const d = { tA, h, L50: cross(0.5, -1), R50: cross(0.5, 1), L10: cross(0.1, -1), R10: cross(0.1, 1), L05: cross(0.05, -1), R05: cross(0.05, 1) };
  const sl = d.L50/1.177, sr = d.R50/1.177;
  let A = 0, M1 = 0, M2 = 0, M3 = 0;
  for (let i = 1; i < N; i++) if (tw[i] >= tA - 8*sl && tw[i - 1] <= tA + 15*sr){ const v = 0.5*(yk[i] + yk[i - 1])*(tw[i] - tw[i - 1]), tm = 0.5*(tw[i] + tw[i - 1]); A += v; M1 += v*tm; }
  M1 /= A;
  for (let i = 1; i < N; i++) if (tw[i] >= tA - 8*sl && tw[i - 1] <= tA + 15*sr){ const v = 0.5*(yk[i] + yk[i - 1])*(tw[i] - tw[i - 1]), z = 0.5*(tw[i] + tw[i - 1]) - M1; M2 += v*z*z; M3 += v*z*z*z; }
  M2 /= A; M3 /= A;
  return { ...d, area: w.peaks[k].area, A, FWHM: d.L50 + d.R50, As: d.R10/d.L10, AH: A/h, mean: M1, sd: Math.sqrt(M2), skew: M3/M2**1.5, chi: w.chi2r };
}
const rank = a =>{ const o = a.map((v, i)=> [v, i]).sort((x, y)=> x[0] - y[0]), r = new Array(a.length); o.forEach(([, i], q)=>{ r[i] = q; }); return r; };
const rho = (a, b)=>{ if (a.length < 4) return NaN; const ra = rank(a), rb = rank(b), m = (a.length - 1)/2; let sab = 0, sa = 0, sb = 0; ra.forEach((v, i)=>{ sab += (v - m)*(rb[i] - m); sa += (v - m)**2; sb += (rb[i] - m)**2; }); return sab/Math.sqrt(sa*sb); };
const DESC = [['tA', 'apex (s)'], ['FWHM', 'FWHM (s)'], ['L50', 'L50'], ['R50', 'R50'], ['L10', 'L10'], ['R10', 'R10'], ['L05', 'L05'], ['R05', 'R05'], ['As', 'R10/L10'], ['AH', 'area/height (s)'], ['sd', 'sd (s)'], ['skew', 'skewness']];
// the load levels of a gas: a run file's chromatograms (the peak at area ≥ 10 sd), the standards of one concentration
function levels(k){
  const pts = R.map(x=> x.w && x.w.p && Math.abs(x.w.peaks[k].area) >= 10*x.w.peaks[k].sd ? { x, d: describe(x, k) } : null).filter(v=> v && v.d && fin(v.d.R05));
  const L = [];
  for (const f of [...new Set(pts.filter(v=> !v.x.std).map(v=> v.x.file))]) L.push({ name: f.slice(0, 22), std: false, pts: pts.filter(v=> v.x.file === f) });
  const st = pts.filter(v=> v.x.std).sort((p, q)=> p.d.area - q.d.area);
  for (const v of st){ const g = L.find(l=> l.std && Math.abs(Math.log(v.d.area/med(l.pts.map(u=> u.d.area)))) < 0.15); if (g) g.pts.push(v); else L.push({ name: 'standards', std: true, pts: [v] }); }
  for (const l of L) l.area = med(l.pts.map(v=> v.d.area));
  return { pts, L: L.sort((p, q)=> p.area - q.area) };
}
// a weighted line y = a + b·x over the levels; with A0, flat to A0 then linear: { a, b, sb, sse, A0 }
function wls(L, key, A0 = null){
  const v = L.map(l=>{ const ys = l.pts.map(p=> p.d[key]).filter(fin), m = med(ys), s = ys.length > 1 ? 1.2533*Math.sqrt(ys.reduce((q, y)=> q + (y - m)**2, 0)/(ys.length - 1))/Math.sqrt(ys.length) : NaN; return { x: A0 == null ? l.area : Math.max(0, l.area - A0), y: m, s }; }).filter(u=> fin(u.y) && u.s > 0);
  let sw = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (const u of v){ const wt = 1/(u.s*u.s); sw += wt; sx += wt*u.x; sy += wt*u.y; sxx += wt*u.x*u.x; sxy += wt*u.x*u.y; }
  const dn = sw*sxx - sx*sx, b = (sw*sxy - sx*sy)/dn, a = (sy - b*sx)/sw, sse = v.reduce((q, u)=> q + ((u.y - a - b*u.x)/u.s)**2, 0), chi = sse/Math.max(1, v.length - 2);
  return { a, b, sb: Math.sqrt(sw/dn*Math.max(1, chi)), sse, n: v.length, A0 };
}
console.log('# The peak\'s shape against its area\n');
const all = {};
for (const [G, k] of GAS){
  const { pts, L } = levels(k);
  all[G] = { pts, L };
  const ra = pts.filter(v=> !v.x.std).map(v=> v.d.area), sa = pts.filter(v=> v.x.std).map(v=> v.d.area);
  console.log(`## ${G}: ${pts.length} peaks; runs' areas ${e(quant(ra, 0))} [${e(quant(ra, 0.1))}, ${e(med(ra))}, ${e(quant(ra, 0.9))}] ${e(quant(ra, 1))}; standards' ${sa.length ? sa.map(a=> e(a, 0)).join(', ') : 'none'}\n`);
  console.log(`| level | n | area | ${DESC.map(d=> d[1]).join(' | ')} | χ²ᵣ (today's) |`);
  console.log(`|---|---:|---:|${DESC.map(()=> '---:').join('|')}|---:|`);
  const t0 = med(L[0].pts.map(v=> v.d.tA));
  for (const l of L) console.log(`| ${l.name} | ${l.pts.length} | ${e(l.area, 0)} | ${DESC.map(([key])=> key === 'tA' ? e(med(l.pts.map(v=> v.d.tA)) - t0, 3) : e(med(l.pts.map(v=> v.d[key])), 3)).join(' | ')} | ${e(med(l.pts.map(v=> v.d.chi)))} |`);
  console.log('\n(apex: its shift from the first level, s.)\n');
  const SL = L.filter(l=> l.std), files = L.filter(l=> !l.std);
  console.log(`| descriptor | the standards (${SL.length} levels, ${e(SL.length ? SL[0].area : NaN, 0)} to ${e(SL.length ? SL[SL.length - 1].area : NaN, 0)}): slope per 10 000 area [95 % CI] | significant | threshold: A0, ΔAIC against the line (< −2: a threshold) | within a run file: slope per 10 000 area, median (files with \\|t\\| > 2, of ${files.length}) | ρ with the area, median over the files | ρ with the run order |`);
  console.log('|---|---:|---|---:|---:|---:|---:|');
  for (const [key, name] of DESC){
    let st = '— | — | —';
    if (SL.length >= 3){
      const lin = wls(SL, key), best = SL.slice(1, -1).map(l=> wls(SL, key, l.area)).reduce((p, q)=> q.sse < p.sse ? q : p, { sse: Infinity });
      st = `${e(1e4*lin.b, 4)} [${e(1e4*(lin.b - 1.96*lin.sb), 4)}, ${e(1e4*(lin.b + 1.96*lin.sb), 4)}] | ${Math.abs(lin.b) > 1.96*lin.sb ? 'yes' : 'no'} | ${fin(best.A0) ? `${e(best.A0, 0)}, ${e(2 + best.sse - lin.sse, 1)}` : '—'}`;
    }
    const fl = files.map(l=>{ const X = l.pts.map(p=> [p.d.area, p.d[key], p.x.j]).filter(v=> fin(v[1])); const n = X.length, mx = X.reduce((q, v)=> q + v[0], 0)/n, my = X.reduce((q, v)=> q + v[1], 0)/n, sxx = X.reduce((q, v)=> q + (v[0] - mx)**2, 0), b = X.reduce((q, v)=> q + (v[0] - mx)*(v[1] - my), 0)/sxx, s2 = X.reduce((q, v)=> q + (v[1] - my - b*(v[0] - mx))**2, 0)/(n - 2);
      return { b, t: b/Math.sqrt(s2/sxx), ra: rho(X.map(v=> v[0]), X.map(v=> v[1])), ro: rho(X.map(v=> v[2]), X.map(v=> v[1])) }; });
    console.log(`| ${name} | ${st} | ${e(1e4*med(fl.map(v=> v.b)), 4)} (${fl.filter(v=> Math.abs(v.t) > 2).length}) | ${e(med(fl.map(v=> v.ra)))} | ${e(med(fl.map(v=> v.ro)))} |`);
  }
  console.log('');
}
// the rear's and the front's crossings in absolute time within the standards (Langmuir: the rear common to all loads)
console.log('## Front and rear in absolute time within the standards (median over a level; the first level\'s apex as 0)\n');
console.log('| gas | level | area | front 5 % | front 50 % | apex | rear 50 % | rear 10 % | rear 5 % |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|');
for (const [G] of GAS){
  const L = all[G].L.filter(l=> l.std);
  if (!L.length) continue;
  const t0 = med(L[0].pts.map(v=> v.d.tA));
  for (const l of L){ const q = f => e(med(l.pts.map(v=> f(v.d))) - t0, 3); console.log(`| ${G} | ${l.name} | ${e(l.area, 0)} | ${q(d=> d.tA - d.L05)} | ${q(d=> d.tA - d.L50)} | ${q(d=> d.tA)} | ${q(d=> d.tA + d.R50)} | ${q(d=> d.tA + d.R10)} | ${q(d=> d.tA + d.R05)} |`); }
}
// the free fits' shape parameters against the area
console.log('\n## The free fits\' shape against the area: Spearman ρ in the O₂ standards (O₂, n 18), in the runs (median over the files; H₂, O₂)\n');
console.log('| model | parameter | O₂ standards | runs: H₂, O₂ | value: O₂ runs (median); O₂ standards from the smallest to the largest level |');
console.log('|---|---|---:|---:|---|');
for (const M of ['', ...MODELS]){
  const X = flat(load(OUT, M ? `f-${M}` : 'f0')).filter(x=> x.w && x.w.p), kd = M.split('+')[0];
  const p2 = kd.startsWith('p2'), par = kd === '' ? [['σ (s)', 2, 'exp'], ['dm', 3], ['fc', 4], ['τ1/σ', 5, 'exp'], ['(τ2 − τ1)/σ', 6, 'exp'], ['w2', 7]]
    : [['σ (s)', 2, 'exp'], [kd === 'psaw' || p2 ? 'W/σ' : 'T/σ', 3, 'exp'], [kd === 'psaw' ? 'ρ' : p2 ? 'u' : 'κ', 4], ['τ1/σ', 5, 'exp'], ['(τ2 − τ1)/σ', 6, 'exp'], ['w2', 7], ...(p2 ? [['q0', 8], ['q2', 9]] : [])];
  const val = (x, k, j, f)=>{ const o = strideOf(x.w)*k, v = x.w.p[o + j]; return f ? Math.exp(v) : v; };
  const O2s = X.filter(x=> x.std && x.w.peaks[1].area > 500).sort((a, b)=> a.w.peaks[1].area - b.w.peaks[1].area);
  for (const [name, j, f] of [...par, ['χ²ᵣ', -1]]){
    const g = (x, k)=> j < 0 ? x.w.chi2r : val(x, k, j, f);
    const runs = k => med([...new Set(X.filter(x=> !x.std).map(x=> x.file))].map(fl=>{ const Y = X.filter(x=> x.file === fl && !x.std); return rho(Y.map(x=> x.w.peaks[k].area), Y.map(x=> g(x, k))); }));
    const lv = [0, 3, 6, 9, 12, 15].map(i=> O2s.slice(i, i + 3)).filter(a=> a.length).map(a=> e(med(a.map(x=> g(x, 1))), 3));
    console.log(`| ${M || 'today\'s'} | ${name} | ${e(rho(O2s.map(x=> x.w.peaks[1].area), O2s.map(x=> g(x, 1))))} | ${e(runs(0))}, ${e(runs(1))} | ${e(med(X.filter(x=> !x.std).map(x=> g(x, 1))), 3)}; ${lv.join(', ')} |`);
  }
}
// the impact: each model's free-fit area against today's, by area bin (the bias a fixed shape would carry into the lines and k)
console.log('\n## Each model\'s area against today\'s free fit, by area bin: median (A_M/A − 1) in % [n]\n');
const BINS = [[0, 100], [100, 1000], [1000, 10000], [10000, 30000], [30000, Infinity]];
console.log(`| model | gas | ${BINS.map(([a, b])=> `runs ${a}–${fin(b) ? b : '∞'}`).join(' | ')} | standards ${BINS.map(([a, b])=> `${a}–${fin(b) ? b : '∞'}`).join(' | ')} |`);
console.log(`|---|---|${BINS.map(()=> '---:').join('|')}|${BINS.map(()=> '---:').join('|')}|`);
for (const M of MODELS){
  const X = flat(load(OUT, `f-${M}`));
  for (const [G, k] of GAS){
    const cell = (std, [a, b])=>{ const r = R.map((x, i)=> [x, X[i]]).filter(([x, y])=> x.std === std && x.w && x.w.p && y.w && y.w.p && x.w.peaks[k].area >= a && x.w.peaks[k].area < b && Math.abs(x.w.peaks[k].area) >= 10*x.w.peaks[k].sd).map(([x, y])=> 100*(y.w.peaks[k].area/x.w.peaks[k].area - 1)); return r.length ? `${e(med(r), 3)} [${r.length}]` : '—'; };
    console.log(`| ${M} | ${G} | ${BINS.map(b=> cell(false, b)).join(' | ')} | ${BINS.map(b=> cell(true, b)).join(' | ')} |`);
  }
}
// the six largest standards one by one
console.log('\n## The six largest standards: the free fits\' χ²ᵣ (today\'s, then each model) and each model\'s area against today\'s (%)\n');
console.log(`| standard | gas | area | χ²ᵣ: today's | ${MODELS.map(M=> `${M}: χ²ᵣ, ΔA`).join(' | ')} |\n|---|---|---:|---:|${MODELS.map(()=> '---:').join('|')}|`);
const XM = MODELS.map(M=> flat(load(OUT, `f-${M}`))), S = R.map((x, i)=> [x, i]).filter(([x])=> x.std && x.w && x.w.p);
const big = [...S.filter(([x])=> x.w.peaks[0].area > 10000).map(v=> [...v, 0]), ...S.sort((a, b)=> b[0].w.peaks[1].area - a[0].w.peaks[1].area).slice(0, 3).map(v=> [...v, 1])];
for (const [x, i, k] of big){
  const cells = XM.map(X=>{ const y = X[i].w; return y && y.p ? `${e(y.chi2r, 3)}, ${e(100*(y.peaks[k].area/x.w.peaks[k].area - 1), 3)} %` : '—'; });
  console.log(`| #${x.j + 1} | ${GAS[k][0]} | ${e(x.w.peaks[k].area, 0)} | ${e(x.w.chi2r, 3)} | ${cells.join(' | ')} |`);
}
