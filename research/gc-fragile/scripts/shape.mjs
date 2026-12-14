/* The peak-shape models (shape.md) on the free fits (run.mjs --free), each against today's model at
   its best known minima (bestKnown over every run of today's model in OUT):
     node shape.mjs OUT --models=plug,plug+shareAll,tri,bg,one [--twins=recip,scale,…] [--gas=oneO,plugO,…] [--lengths=plugs,plugr,…]
   For a model M: its run OUT/f-M.bin, its twins OUT/f-M+T.bin, its varied starts OUT/f-M+startsVar.bin.
   - fit quality: at M's own best (the lowest of its runs on the same points), χ²ᵣ, and against
     today's best the likelihood ratio N·Δχ²ᵣ/χ²ᵣ adjusted for the noise's correlation (÷2.75, as
     s310.mjs), with AIC (+2 a parameter) and BIC (+ln(N/2.75) a parameter); the parameters the
     solver frees (diag.nPar);
   - identifiability: the fits of M's single run more than 1 above its own best; the varied starts'
     spread (robust, generic, slot 3 ∓0.7, another tail: the costs' range, how often all within 0.01
     and within 1); the condition number of JᵀJ (x_scale'd, the solver's columns) at its fit; the
     fragility under the twins;
   - the areas against today's best (both fits within 10 % in χ²ᵣ): H₂ and O₂, median (A_M − A)/sd
     and (A_M/A − 1);
   - the evaluations against the engine's;
   - the redundancy at every fourth fit: the shape slots at a limit (every peak), and the correlations
     between each gas peak's shape slots from the inverse of JᵀJ (H₂ and O₂ pooled): the four most
     correlated pairs, the fits with a pair above 0.99.
   --gas: models on one peak (…H, …O, …S), their AIC and BIC against today's per chromatogram.
   And, for the plug models of --lengths (by default plug and plugs), their lengths: T and τ1 per
   peak, within a chromatogram and across injections, and σ against the retention time (a plugr
   model's lengths relative to σ, taken back to seconds). Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { load, flat, fragility, costUnder, bestKnown, todayRuns, finitePoints, strideOf, slotsOf, modelSpec, eig, e, med, quant, sdOf, mean } from './lib.mjs';
import { engine } from './engine.mjs';

const arg = k =>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3).split(',').filter(Boolean) : []; };
const OUT = process.argv[2], MODELS = arg('models'), TW = arg('twins'), GASM = arg('gas'), LENGTHS = process.argv.some(s=> s.startsWith('--lengths=')) ? arg('lengths') : ['plug', 'plugs'];
const INFL = 2.75, NP0 = 29;
const files = v8.deserialize(fs.readFileSync(path.join(OUT, 'data.bin'))), byName = Object.fromEntries(files.map(f=> [f.name, f.d]));
const { E: E0, method: M0 } = await engine('', path.join(OUT, 'engines'));
const cost0 = costUnder(E0, M0, files);
const today = todayRuns(OUT);
const B0 = bestKnown(OUT, today, cost0), base = flat(load(OUT, 'f0'));
const has = tag => fs.existsSync(path.join(OUT, `${tag}.bin`));
const SETS = [['runs', x => !x.std], ['standards', x => x.std]];
const keyOf = w => JSON.stringify([w.spikes, w.excluded]);
// a model's own best known: the lowest of its runs (base, twins, varied starts) on each chromatogram's points
function ownBest(M){
  const tags = [`f-${M}`, ...TW.map(t=> `f-${M}+${t}`), `f-${M}+startsVar`].filter(has), best = new Map();
  for (const tag of tags) flat(load(OUT, tag)).forEach((x, i)=>{ if (!x.w || !x.w.p) return; const k = `${i}|${keyOf(x.w)}`, b = best.get(k); if (!b || x.w.cost < b.cost) best.set(k, x.w); });
  return (i, w)=> best.get(`${i}|${keyOf(w)}`);
}
// against today's best on the same points (x: the model's run, w: the fit taken): the data's χ² and the information criteria
const nParOf = w => w.diag && w.diag.nPar || NP0;
function versus(x, i, w){
  const b = B0.of(i, w);
  if (!b) return null;
  const N = cost0.points(x, w), dchi = N*(w.chi2r - b.w.chi2r)/b.w.chi2r/INFL, dk = nParOf(x.w) - nParOf(b.w);
  return { dchi, dk, aic: dchi + 2*dk, bic: dchi + dk*Math.log(N/INFL), b: b.w };
}
/* the solver's JᵀJ (x_scale'd) at a fit, the model's own problem: its condition number; the
   correlations its inverse gives between the shape slots of each gas peak (H₂, O₂), by slot pair;
   the shape slots at a limit (every peak, S310 included) */
function condOf(E, method, x, w, M){
  const fit = E.fitDefaults(method.fit), win = method.windows[0], { t, y } = finitePoints(byName[x.file], x.j);
  const P = E.windowProblem(t, y, win, fit, w.excluded, w.p), R = E.reduction(P, win, fit.x || {}, false), n = R.n;
  const xr = Float64Array.from({ length: n }, (_, c)=> w.p[R.col.indexOf(c)]);
  R.f(xr);
  const J = R.J(xr), m = J.length/n, G = new Float64Array(n*n);
  for (let a = 0; a < m; a++) for (let u = 0; u < n; u++){ const ju = J[a*n + u]*R.sc[u]; if (ju) for (let v = 0; v < n; v++) G[u*n + v] += ju*J[a*n + v]*R.sc[v]; }
  const { val, vec } = eig(G, n), mx = Math.max(...val), mn = Math.min(...val);
  const C = (u, v)=>{ let q = 0; for (let p = 0; p < n; p++) q += vec[u*n + p]*vec[v*n + p]/val[p]; return q; };
  const st = strideOf(w), SL = slotsOf(M), corr = {}, lim = {};
  for (let k = 0; k < w.peaks.length; k++) for (let j = 2; j < st; j++){
    const i = st*k + j, c = R.col[i];
    if (c < 0 || R.col.indexOf(c) !== i) continue;
    const span = P.hi[i] - P.lo[i];
    if (Number.isFinite(span) && Math.min(w.p[i] - P.lo[i], P.hi[i] - w.p[i]) <= 1e-6*span) lim[SL[j]] = (lim[SL[j]] || 0) + 1;
    if (k > 1 || !(mn > 0)) continue;
    for (let j2 = j + 1; j2 < st; j2++){
      const c2 = R.col[st*k + j2];
      if (c2 < 0 || R.col.indexOf(c2) !== st*k + j2) continue;
      (corr[`${SL[j]}–${SL[j2]}`] ||= []).push(Math.abs(C(c, c2)/Math.sqrt(C(c, c)*C(c2, c2))));
    }
  }
  return { cond: mn > 0 ? mx/mn : Infinity, corr, lim };
}

console.log(`# Peak-shape models against today's (its best known from ${today.length} runs)\n`);
console.log('| model | set | parameters freed (today 29) | χ²ᵣ median: model, today | AIC prefers the model | BIC prefers the model | ΔAIC median | single run > 1 above its own best | varied starts: all within 0.01 / within 1 (of n), spread median | JᵀJ condition: median [90 %] | fragile (≥ 1 sd) | H₂ − today: median sd, % | O₂ − today: median sd, % | evaluations × |');
console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
const rowsOf = {}, red = [];
for (const M of ['', ...MODELS]){
  const tag = M ? `f-${M}` : 'f0', run = load(OUT, tag), R = flat(run), F = TW.length ? fragility(run, TW.map(t=> load(OUT, M ? `f-${M}+${t}` : `f0-${t}`))) : null;
  const own = M ? ownBest(M) : (i, w)=> B0.of(i, w).w, V = has(`f-${M ? `${M}+` : ''}startsVar`) ? flat(load(OUT, `f-${M ? `${M}+` : ''}startsVar`)) : null;
  const { E, method } = await engine(modelSpec(M), path.join(OUT, 'engines'));
  rowsOf[M] = R;
  for (const [s, inS] of SETS){
    const I = R.map((x, i)=> i).filter(i=> inS(R[i]) && R[i].w && R[i].w.p && base[i].w && base[i].w.p);
    const best = I.map(i=> own(i, R[i].w)), vs = I.map((i, q)=> versus(R[i], i, best[q])).filter(Boolean);
    const above = I.filter((i, q)=> R[i].w.cost - best[q].cost > 1).length;
    const spread = V ? I.map(i=>{ const d = V[i].w && V[i].w.diag; if (!d || !d.starts) return NaN; const c = [d.firstCost, ...Object.values(d.starts)]; return Math.max(...c) - Math.min(...c); }).filter(Number.isFinite) : [];
    const CO = I.filter((_, q)=> q % 4 === 0).map(i=> condOf(E, method, R[i], R[i].w, M)), cond = CO.map(c=> c.cond);
    red.push({ M, s, CO, n: I.length });
    const fr = F ? I.filter(i=> F[i].worst > 0.1) : [];
    const well = I.map((i, q)=> [i, best[q], B0.of(i, best[q])]).filter(([, w, b])=> b && w.chi2r < 1.1*b.w.chi2r && b.w.chi2r < 1.1*w.chi2r);
    const dA = k =>{ const z = well.map(([, w, b])=> (w.peaks[k].area - b.w.peaks[k].area)/b.w.peaks[k].sd), r = well.map(([, w, b])=> w.peaks[k].area/b.w.peaks[k].area - 1); return `${e(med(z))}, ${e(100*med(r))} %`; };
    const ev = I.reduce((q, i)=> q + R[i].w.nfevTotal, 0)/I.reduce((q, i)=> q + base[i].w.nfevTotal, 0);
    console.log(`| ${M || 'today\'s (mix)'} | ${s} | ${med(I.map(i=> nParOf(R[i].w)))} | ${e(med(best.map(w=> w.chi2r)), 3)}, ${e(med(vs.map(v=> v.b.chi2r)), 3)} | ${vs.filter(v=> v.aic < 0).length} of ${vs.length} | ${vs.filter(v=> v.bic < 0).length} | ${e(med(vs.map(v=> v.aic)), 1)} | ${above} | ${V ? `${spread.filter(v=> v <= 0.01).length} / ${spread.filter(v=> v <= 1).length} (${spread.length}), ${e(med(spread), 2)}` : '—'} | ${e(med(cond), 0)} [${e(quant(cond, 0.9), 0)}] | ${F ? `${fr.length} (${fr.filter(i=> F[i].worst >= 1).length})` : '—'} | ${dA(0)} | ${dA(1)} | ×${e(ev)} |`);
  }
}

// redundancy: the shape slots at a limit, the pairs of shape slots most correlated (H₂ and O₂ peaks pooled)
console.log('\n## Redundancy at the fits (every 4th): shape slots at a limit (of the peaks examined), the most correlated slot pairs (median |r| [90 %]), the fits with any pair above 0.99\n');
console.log('| model | set | fits examined | at a limit | the four most correlated pairs | fits with a pair > 0.99 |\n|---|---|---:|---|---|---:|');
for (const { M, s, CO } of red){
  const lim = {}, pairs = {};
  CO.forEach(c=>{ Object.entries(c.lim).forEach(([k, v])=>{ lim[k] = (lim[k] || 0) + v; }); Object.entries(c.corr).forEach(([k, v])=> (pairs[k] ||= []).push(...v)); });
  const top = Object.entries(pairs).map(([k, v])=> [k, med(v), quant(v, 0.9)]).sort((a, b)=> b[1] - a[1]).slice(0, 4);
  const hi = CO.filter(c=> Object.values(c.corr).some(v=> v.some(r=> r > 0.99))).length;
  console.log(`| ${M || 'today\'s (mix)'} | ${s} | ${CO.length} | ${Object.entries(lim).map(([k, v])=> `${k} ${v}`).join(', ') || 'none'} (of ${3*CO.length}) | ${top.map(([k, a, b])=> `${k} ${e(a)} [${e(b)}]`).join('; ')} | ${hi} |`);
}

if (GASM.length){
  console.log('\n## One peak\'s model changed, the others today\'s: AIC and BIC against today\'s best, per chromatogram\n');
  console.log('| model | set | parameters freed | χ²ᵣ median: model, today | AIC prefers the model | BIC prefers the model | ΔAIC median [10 %, 90 %] |');
  console.log('|---|---|---:|---:|---:|---:|---:|');
  for (const M of GASM){
    const tag = has(`f-${M}+startsVar`) ? `f-${M}+startsVar` : `f-${M}`, R = flat(load(OUT, tag));
    for (const [s, inS] of SETS){
      const I = R.map((x, i)=> i).filter(i=> inS(R[i]) && R[i].w && R[i].w.p), vs = I.map(i=> versus(R[i], i, R[i].w)).filter(Boolean);
      const a = vs.map(v=> v.aic);
      console.log(`| ${M} | ${s} | ${med(I.map(i=> R[i].w.diag.nPar))} | ${e(med(I.map(i=> R[i].w.chi2r)), 3)}, ${e(med(vs.map(v=> v.b.chi2r)), 3)} | ${a.filter(v=> v < 0).length} of ${a.length} | ${vs.filter(v=> v.bic < 0).length} | ${e(med(a), 1)} [${e(quant(a, 0.1), 1)}, ${e(quant(a, 0.9), 1)}] |`);
    }
  }
}

// the plug's lengths, at its own best: T, κ and τ1 by peak, σ against the retention time
for (const PL of MODELS.filter(m=> LENGTHS.includes(m))){
  const own = ownBest(PL), R = rowsOf[PL], PK = ['H₂', 'O₂', 'S310'], rel = PL.startsWith('plugr');
  const W = R.map((x, i)=> x.w && x.w.p ? { x, w: own(i, x.w) } : null).filter(Boolean);
  const ok = (w, k)=> Math.abs(w.peaks[k].area) >= 10*w.peaks[k].sd;
  const L = (w, k, j)=> Math.exp(w.p[8*k + j] + (rel && j > 2 ? w.p[8*k + 2] : 0));
  console.log(`\n## The lengths of \`${PL}\` at its best (peaks with area ≥ 10 sd)\n`);
  console.log('| set | peak | n | σ (s): median | μ (s): median | σ/μ: median | T (s): median [25 %, 75 %] | κ: median [25 %, 75 %] | τ1 (s): median [25 %, 75 %] | w2 median |');
  console.log('|---|---|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const [s, inS] of SETS) PK.forEach((name, k)=>{
    const X = W.filter(v=> inS(v.x) && ok(v.w, k)), T = X.map(v=> L(v.w, k, 3)), t1 = X.map(v=> L(v.w, k, 5)), ka = X.map(v=> v.w.p[8*k + 4]);
    console.log(`| ${s} | ${name} | ${X.length} | ${e(med(X.map(v=> L(v.w, k, 2))), 3)} | ${e(med(X.map(v=> v.w.p[8*k + 1])), 1)} | ${e(med(X.map(v=> L(v.w, k, 2)/v.w.p[8*k + 1])), 5)} | ${e(med(T), 3)} [${e(quant(T, 0.25), 3)}, ${e(quant(T, 0.75), 3)}] | ${e(med(ka))} [${e(quant(ka, 0.25))}, ${e(quant(ka, 0.75))}] | ${e(med(t1), 3)} [${e(quant(t1, 0.25), 3)}, ${e(quant(t1, 0.75), 3)}] | ${e(med(X.map(v=> v.w.p[8*k + 7])), 3)} |`);
  });
  console.log('\nWithin a chromatogram (both peaks ≥ 10 sd): the ratio of their T and of their τ1, median [25 %, 75 %]; across the injections of a run file: the CV of each peak\'s T, median over the files.\n');
  console.log('| pair | n | T ratio | τ1 ratio |\n|---|---:|---:|---:|');
  for (const [a, b] of [[1, 0], [2, 1], [2, 0]]){
    const X = W.filter(v=> !v.x.std && ok(v.w, a) && ok(v.w, b)), rT = X.map(v=> L(v.w, a, 3)/L(v.w, b, 3)), rt = X.map(v=> L(v.w, a, 5)/L(v.w, b, 5));
    console.log(`| ${PK[a]} / ${PK[b]} | ${X.length} | ${e(med(rT))} [${e(quant(rT, 0.25))}, ${e(quant(rT, 0.75))}] | ${e(med(rt))} [${e(quant(rt, 0.25))}, ${e(quant(rt, 0.75))}] |`);
  }
  const cv = k => med([...new Set(W.map(v=> v.x.file))].map(f=>{ const T = W.filter(v=> v.x.file === f && !v.x.std && ok(v.w, k)).map(v=> L(v.w, k, 3)); return T.length >= 5 ? sdOf(T)/mean(T) : NaN; }));
  console.log(`\nThe CV of T across a run file's injections, median over the files: ${PK.map((n, k)=> `${n} ${e(cv(k))}`).join(', ')}.`);
}
