/* The acceptance gate: is candidate C at least as precise as the reference R? (README "How to judge
   a candidate".)
     node gate.mjs DATA OUT --cand=C [--ref=R] [--quick] [--nulls=TAG,…] [--list] [--gcfinal=DIR] [--calib]
     node gate.mjs DATA OUT --cand=C --v2 --refs=DIR [--nulls=TAG,…] [--list] [--calib]
   (--calib: each of R's perturbations' own values, the tolerances' sources.) Reads ref.mjs's runs in OUT/R and OUT/C (the same chromatograms: both full, or both --quick) and
   prints PASS or FAIL for each criterion with its numbers, then the verdict. The tolerances come
   from R's own scatter: its six twins (the free fits perturbed: lib.mjs TWINS) are perturbations of
   R as harmless as any, so each statistic's tolerance is the largest value a twin of R reaches
   against R; the nulls (full integrations of R perturbed: every run ref.mjs made with --null, or
   --nulls) do the same for what the twins cannot show (the refits, k, the decisions, T and U).
   Without nulls, those use the provisional constants of TOL0. Every cost is R's (its windowProblem: model, priors, limits) on
   the fit's own points. The criteria:
   (a) minima: per window (free fits; refits by gas held), C's cost against R's: better / worse by
       more than a relative 1e−6 (a sign test), and Σ Δcost, not above the largest |Σ| of R's
       perturbations; no window
       worse by more than R's own perturbation scatter there (the twins' and nulls' largest |Δcost|,
       at least 1e−6 of it) beyond the count a twin itself shows against the others (leave one out),
       nor by more than 1 in cost (Δχ² > 2: another minimum) beyond that count either;
   (b) areas: mean |A − A_best| / SE (A_best the best known minimum: the lowest cost any run in OUT
       reached on those points; SE R's fit sd) by type (H₂ and O₂ standards, the runs' H₂ and O₂,
       S310), not above R's by more than a perturbation's largest |difference|; and C's bias against R (mean ΔA / SE) by
       type within the twins' largest, unless C is nearer the best known there;
   (c) k (transferK over each run file's GC table, by gas): |Δk| within 1 of its sd (the areas
       drawn again with their uncertainty, 100 times), or the twins' and nulls' largest if larger;
   (d) decisions: every change explained, borderline (the area within 3 sd of T's sampling scatter
       of both thresholds) or where R's own decision is unstable (a twin's area on the other side of
       R's threshold, a null deciding otherwise), no more others than a null shows; T and U against R's high-precision ones (hp: × --hp-mult noise fits) in units of
       their sampling sd at the plan's size: C's RMS and |mean| not above R's by more than the
       nulls' largest |difference| (else TOL0);
   (e) fragility (gc-final §7: a twin moving a peak's area by > 0.1 of its sd or its sd by > 0.1 of
       itself, ≥ 1 sd in brackets; the H₂ standards' H₂, the O₂ standards' O₂, every run's H₂ and
       O₂, every window's S310): C's total and ≥ 1 sd counts ≤ R's;
   (f) synthetic (the same series for both): false detections not higher (one-sided exact sign
       test on the blanks decided differently, p ≥ 0.05); |bias| and mean squared error at 10 sd
       and at the fitted level not above R's beyond 1.96 of their paired difference's se.
   Gate v2 (--v2, full mode; README "Gate v2"): the nulls by default R-n7, R-sc, R-nM and
   R-feTscale (R's path perturbed, the data × (1 + 1e−12): another draw of the noise pieces, and R's
   noise fits on its twin scale's free fit); (a) adds the sign test of the windows worse beyond R's
   scatter against those better beyond it (p no smaller than a perturbation's own, nor than 0.05);
   (b)'s bias, C's and each twin's, is the mean less its own worst window (a window on another
   minimum is (a)'s); (d)'s T and U against the hp are tu.mjs's (dT), (dS), (dF), (dC) on
   hp2.mjs's references in --refs (DIR/hp, DIR/tight); and (f2), the synthetic series with power
   (synth2.mjs). (c), (e), (f) and the decisions as v1.
   Prints aggregates, counts and file names with injection numbers only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { transferK, DEFAULT_METHOD } from '../../../gc-tcd.js';
import zlib from 'node:zlib';
import { arg, flag, positional, modeOf, loadFiles, candidate, costEval, load, loadOr, has, partFile, metaOf, freeWin, pointsKey, itemKey,
  TWINS, GASES, fin, sum, mean, sdOf, rms, e, rng, verdictTU } from './lib.mjs';
import { prepare, pairedOf, critT, critS, critF, critC, critF2 } from './tu.mjs';

const [DATA, OUT] = positional(), mode = modeOf(), RT = arg('ref', 'R'), CT = arg('cand'), LIST = flag('list'), V2 = flag('v2');
if (!DATA || !OUT || !CT){ console.error('node gate.mjs DATA OUT --cand=C [--ref=R] [--quick] [--nulls=TAG,…] [--list] [--gcfinal=DIR]'); process.exit(1); }
// the provisional tolerances, where no null run calibrates them (in units of the sampling sd)
const TOL0 = { tRms: 0.5, tMean: 0.5, unexplained: 0 };
/* REL: a cost's relative change counted; Z_T: a decision within so many sd of T's sampling scatter
   is borderline (3: under R's own perturbations, a null, a pooled T moves by up to 2.3 of them; the
   noise fits are that fragile, README) */
const REL = 1e-6, Z_T = 3, GN = { h2: 'H₂', o2: 'O₂' };
const files = loadFiles(DATA, OUT), rm = metaOf(OUT, RT), TAGS = fs.readdirSync(OUT).filter(d=> fs.existsSync(path.join(OUT, d, 'meta.json')));
// the nulls: --nulls, else every run ref.mjs made with --null (R perturbed) (v2: R-n7, R-sc, R-nM, R-feTscale), but the candidate
const NULLS = (arg('nulls') ? arg('nulls').split(',') : V2 ? ['R-n7', 'R-sc', 'R-nM', 'R-feTscale'].filter(t=> TAGS.includes(t)) : TAGS.filter(t=> metaOf(OUT, t).null)).filter(t=> t && t !== CT);
if (V2 && (mode !== 'f' || !arg('refs'))) throw new Error('gate v2: full mode, with --refs=DIR (hp2.mjs\'s references)');
// one-sided exact binomial p of k or more of n at ½ (a sign test)
const signP = (k, n)=>{ let p = 0; for (let i = k; i <= n; i++){ let c = 1; for (let u = 0; u < i; u++) c *= (n - u)/(u + 1); p += c/2**n; } return Math.min(1, p); };
if (!rm) throw new Error(`no run ${RT} in ${OUT}`);
const REN = await candidate(rm.engine === 'gc-p2d-speed' ? '' : rm.engine, rm.spec, OUT), ev = costEval(REN, files);

// a run's parts in this mode
function runOf(tag, light = false){
  const full = loadOr(OUT, tag, 'full', mode);
  if (!full) return null;
  const tw = Object.fromEntries(TWINS.filter(t=> has(OUT, tag, `twin-${t}`, mode)).map(t=> [t, load(OUT, tag, `twin-${t}`, mode)]));
  const twins = Object.fromEntries(Object.entries(tw).map(([t, v])=> [t, v.windows])), twinHeld = Object.fromEntries(Object.entries(tw).map(([t, v])=> [t, v.held || null]));
  return { tag, full, free: full.results.map(freeWin), twins, twinHeld, starts: loadOr(OUT, tag, 'starts', mode),
    synth: light ? null : loadOr(OUT, tag, 'synth', mode), hp: mode === 'f' && !light ? loadOr(OUT, tag, 'hp', mode) : null };
}
const R = runOf(RT), C = runOf(CT), N0 = NULLS.map(runOf).filter(Boolean);
if (!R || !C) throw new Error(`no full run of ${R ? CT : RT} in this mode (${mode === 'q' ? '--quick' : 'full'})`);
const items = R.full.items, same = run => run.full.items.length === items.length && run.full.items.every((it, q)=> itemKey(it) === itemKey(items[q]));
for (const run of [C, ...N0]) if (!same(run)) throw new Error(`${run.tag}: not R's chromatograms`);
const nameOf = q => `${files[items[q].fi].name.slice(0, 22)} #${items[q].j + 1}`;

/* R's costs of a run part's free windows (and the full part's refits), cached in OUT/tag beside the
   part, by its file's time and size */
function costsOf(tag, part, windows, held){
  const st = fs.statSync(partFile(OUT, tag, part, mode)), stamp = `${st.mtimeMs}|${st.size}|${RT}|${held ? 1 : 0}`, cf = path.join(OUT, tag, `cost.${part}.${mode}.json`);
  if (fs.existsSync(cf)){ const c = JSON.parse(fs.readFileSync(cf, 'utf8')); if (c.stamp === stamp) return c; }
  const c = { stamp, free: windows.map((w, q)=>{ const v = ev(items[q], w); return v ? v.cost : null; }),
    held: held ? held.map((h, q)=> h ? Object.fromEntries(Object.entries(h).map(([k, w])=>{ const v = ev(items[q], w, k); return [k, v ? v.cost : null]; })) : {}) : null };
  fs.writeFileSync(cf, JSON.stringify(c));
  return c;
}
const fullCosts = run => costsOf(run.tag, 'full', run.free, run.full.results.map(r=> r && r.held && r.held[0]));
const twinCosts = (run, t)=> costsOf(run.tag, `twin-${t}`, run.twins[t], run.twinHeld[t]);
const ok = v => v !== null && fin(v);

/* the best known minimum of each window on each set of points: the lowest cost of every run in OUT
   (full, twins, varied starts) of these chromatograms */
const best = items.map(()=> new Map());
for (const tag of TAGS){
  const run = tag === RT ? R : tag === CT ? C : runOf(tag, true);
  if (!run || !same(run)) continue;
  const parts = [['full', run.free, fullCosts(run).free], ...Object.keys(run.twins).map(t=> [`twin-${t}`, run.twins[t], twinCosts(run, t).free]),
    ...(run.starts ? [['starts', run.starts.windows, costsOf(tag, 'starts', run.starts.windows).free]] : [])];
  for (const [part, W, c] of parts) W.forEach((w, q)=>{
    if (!w || !w.p || !ok(c[q])) return;
    const k = pointsKey(w), b = best[q].get(k);
    if (!b || c[q] < b.cost) best[q].set(k, { cost: c[q], w, from: `${tag}/${part}` });
  });
}

const verdicts = [], CAL = {};
// R's perturbations' own values of each statistic, by perturbation (--calib prints them)
const cal = (stat, tag, v)=>{ (CAL[tag] ||= {})[stat] = v; };
const pass = (name, okv, line)=>{ verdicts.push([name, okv]); console.log(`| ${name} | ${okv === null ? 'n/a' : okv ? 'PASS' : '**FAIL**'} | ${line} |`); };
console.log(`# ${CT} against ${RT}: ${items.length} chromatograms (${mode === 'q' ? 'quick subset' : 'all'})\n`);
console.log(`${CT}: ${C.full.items.length} chromatograms, cpu ${e(sum(C.full.cpu.filter(fin))/1000, 1)} s; ${RT}: cpu ${e(sum(R.full.cpu.filter(fin))/1000, 1)} s (the full integration, workers' thread time)\n`);
console.log('| criterion | verdict | numbers |\n|---|---|---|');

/* (a) minima: the windows, each free fit (k '') and each refit R made (k: the gases held), with
   each run's window and R's cost of it; R's perturbations: its twins (free fits and refits made
   again) and the nulls */
const cR = fullCosts(R), cC = fullCosts(C);
const AW = items.flatMap((_, q)=> ['', ...Object.keys(cR.held[q] || {})].map(k=> ({ q, k })));
const view = (wins, held, c)=> ({ win: w => w.k ? (held && held[w.q] ? held[w.q][w.k] : null) : wins[w.q], cost: w => w.k ? (c.held && c.held[w.q] ? c.held[w.q][w.k] : null) : c.free[w.q] });
const heldOf = run => run.full.results.map(r=> r && r.held && r.held[0]);
const VR = view(R.free, heldOf(R), cR), VC = view(C.free, heldOf(C), cC);
/* (a null's free fits and refits are its twin's: R-n7's are twin-nudge7's, to the bit; the nulls stand
   in for the twins only where R has none) */
const TW = Object.keys(R.twins), PERT = TW.length ? TW.map(t=> ({ tag: `twin-${t}`, v: view(R.twins[t], R.twinHeld[t], twinCosts(R, t)) }))
  : N0.map(n=> ({ tag: n.tag, v: view(n.free, heldOf(n), fullCosts(n)) }));
const samePts = (a, b)=> a && b && a.p && b.p && pointsKey(a) === pointsKey(b);
// R's perturbation scatter on window w: the largest |Δcost| of its perturbations on R's points (but `skip`)
const scatterOf = (w, skip)=> Math.max(0, ...PERT.filter(P=> P.tag !== skip && samePts(P.v.win(w), VR.win(w)) && ok(P.v.cost(w))).map(P=> Math.abs(P.v.cost(w) - VR.cost(w))));
function minima(V, W){
  const out = { n: 0, better: 0, worse: 0, sum: 0, diffPts: 0 };
  for (const w of W){
    const r = VR.cost(w), c = V.cost(w);
    if (!ok(r) || !ok(c)) continue;
    if (!samePts(V.win(w), VR.win(w))){ out.diffPts++; continue; }
    const d = c - r;
    out.n++; out.sum += d; out.better += d < -REL*r; out.worse += d > REL*r;
  }
  return out;
}
// the windows worse (sgn 1) or better (−1) than R by more than R's own scatter there
const beyondOf = (V, W, skip, sgn = 1)=> W.filter(w=> ok(VR.cost(w)) && ok(V.cost(w)) && samePts(V.win(w), VR.win(w)) && sgn*(V.cost(w) - VR.cost(w)) > Math.max(scatterOf(w, skip), REL*VR.cost(w)));
const listed = [];
for (const [label, W] of [['free fits', AW.filter(w=> !w.k)], ['refits', AW.filter(w=> w.k)]]){
  // (material: worse by more than 1 in cost, Δχ² > 2, gc-starts' threshold for another minimum)
  const big = (V, ws)=> ws.filter(w=> V.cost(w) - VR.cost(w) > 1).length;
  const a = minima(VC, W), b = beyondOf(VC, W, null), nl = PERT.map(P=>{ const bo = beyondOf(P.v, W, P.tag), v = { s: minima(P.v, W).sum, b: bo.length, m: big(P.v, bo), p: signP(bo.length, bo.length + beyondOf(P.v, W, P.tag, -1).length) }; cal(`(a) ${label}: Σ, beyond, > 1${V2 ? '; worse/better beyond p' : ''}`, P.tag, `${e(v.s, 3)}, ${v.b}, ${v.m}${V2 ? `; ${e(v.p, 3)}` : ''}`); return v; });
  const tolSum = Math.max(0, ...nl.map(v=> Math.abs(v.s))), tolBeyond = Math.max(0, ...nl.map(v=> v.b)), tolBig = Math.max(0, ...nl.map(v=> v.m)), pSign = signP(a.worse, a.better + a.worse);
  // v2: the windows beyond R's scatter, worse against better: a lean no stronger than a perturbation's own (one-sided sign test)
  const bb = beyondOf(VC, W, null, -1).length, pBeyond = signP(b.length, b.length + bb), tolP = Math.min(0.05, ...nl.map(v=> v.p));
  listed.push(...b);
  pass(`(a) minima, ${label}`, a.n ? a.sum <= tolSum && b.length <= tolBeyond && big(VC, b) <= tolBig && pSign >= 0.05 && (!V2 || pBeyond >= tolP) : null,
    `${a.n} on R's points: better ${a.better}, worse ${a.worse} (> 1e−6; sign test p ${e(pSign, 3)}, ≥ 0.05); Σ Δcost ${e(a.sum, 3)} (tolerance ≤ ${e(tolSum, 3)}: the largest |Σ| of R's ${PERT.length} perturbations); worse beyond R's scatter ${b.length} (tolerance ${tolBeyond}: a perturbation's own count against the others), of them by > 1 in cost ${big(VC, b)} (tolerance ${tolBig})${V2 ? `; better beyond ${bb}, worse against better p ${e(pBeyond, 3)} (≥ ${e(tolP, 3)}: a perturbation's smallest, or 0.05)${pBeyond >= tolP ? '' : ' ✗'}` : ''}; other points ${a.diffPts}`);
}
if (LIST && listed.length) console.log(`\n(a) worse beyond R's scatter: ${listed.map(w=> `${nameOf(w.q)}${w.k ? ` (${w.k} held)` : ''} +${e(VC.cost(w) - VR.cost(w), 3)} (scatter ${e(scatterOf(w, null), 3)})`).join('; ')}\n`);

/* (b) areas against the best known minimum */
const std = q => files[items[q].fi].std, rA = (q, k)=> R.free[q] && R.free[q].p ? R.free[q].peaks[k].area : NaN;
const TYPES = [['H₂ standards', 0, q=> std(q) && rA(q, 0) > 10000], ['O₂ standards', 1, q=> std(q) && rA(q, 1) > 1000],
  ['runs\' H₂', 0, q=> !std(q)], ['runs\' O₂', 1, q=> !std(q)], ['S310', 2, ()=> true]];
const se = (q, k)=> R.free[q] && R.free[q].p ? R.free[q].peaks[k].sd : NaN;
// by type: mean |A − A_best| / SE, and the bias against R (mean ΔA / SE), of a run's free windows
function areasOf(wins){
  return TYPES.map(([, k, sel])=>{
    const d = [], b = [];
    items.forEach((_, q)=>{
      const w = wins[q], s = se(q, k);
      if (!sel(q) || !w || !w.p || !(s > 0)) return;
      const bk = best[q].get(pointsKey(w));
      if (bk) d.push(Math.abs(w.peaks[k].area - bk.w.peaks[k].area)/s);
      b.push((w.peaks[k].area - rA(q, k))/s);
    });
    // v2: the bias less its own worst window (the largest |ΔA| / SE: one window on another minimum is (a)'s, not a bias)
    const worst = b.reduce((j, v, i)=> Math.abs(v) > Math.abs(b[j]) ? i : j, 0);
    return { dist: mean(d), bias: V2 && b.length > 1 ? mean(b.filter((_, i)=> i !== worst)) : mean(b), raw: mean(b), n: d.length };
  });
}
const AR = areasOf(R.free), AC = areasOf(C.free), PB = TW.length ? TW.map(t=> [`twin-${t}`, R.twins[t]]) : N0.map(n=> [n.tag, n.free]), AT = PB.map(([, w])=> areasOf(w));
const allOf = A => mean(A.flatMap((x)=> Array(x.n).fill(x.dist)));
PB.forEach(([tag], u)=> cal('(b) distance excess (all); bias by type', tag, `${e(allOf(AT[u]) - allOf(AR), 4)}; ${AT[u].map(x=> e(x.bias, 3)).join(', ')}`));
const tolDist = Math.max(0, ...AT.map(A=> Math.abs(allOf(A) - allOf(AR)))), tolType = TYPES.map((_, i)=> Math.max(0, ...AT.map(A=> Math.abs(A[i].dist - AR[i].dist))));
const tolBias = TYPES.map((_, i)=> Math.max(0, ...AT.map(A=> Math.abs(A[i].bias))));
const bOk = allOf(AC) <= allOf(AR) + tolDist && TYPES.every((_, i)=> !(AC[i].n > 0) || AC[i].dist <= AR[i].dist + tolType[i]);
pass('(b) areas: distance to the best known', bOk, `mean |A − A_best| / SE: C ${e(allOf(AC), 4)}, R ${e(allOf(AR), 4)} (tolerance + ${e(tolDist, 4)}); by type C / R: ${TYPES.map((t, i)=> `${t[0]} ${e(AC[i].dist, 3)} / ${e(AR[i].dist, 3)} (+${e(tolType[i], 3)})`).join(', ')}`);
const biasOk = TYPES.map((_, i)=> !(AC[i].n > 0) || Math.abs(AC[i].bias) <= tolBias[i] || AC[i].dist < AR[i].dist);
pass('(b) areas: bias against R', biasOk.every(Boolean), `mean ΔA / SE by type${V2 ? ', each less its worst window (as it is in brackets)' : ''} (tolerance: the twins' largest |bias|${V2 ? ', each less its worst window' : ''}; or nearer the best known): ${TYPES.map((t, i)=> `${t[0]} ${e(AC[i].bias, 4)}${V2 ? ` [${e(AC[i].raw, 4)}]` : ''} (${e(tolBias[i], 4)})${biasOk[i] ? '' : ' ✗'}`).join(', ')}`);
/* gc-final's best known minima (information): on each chromatogram the fit of lowest χ²ᵣ among the
   free-fit runs of gc-final's models kept in --gcfinal (gc-starts run.mjs's layout: v626 f0 and its
   twins, p2c, p2d, the sawtooth and their twins; another model's χ²ᵣ, as gc-final §7 compares
   them), and R's and C's distance to its areas */
if (arg('gcfinal')){
  const DIR = arg('gcfinal'), runs = fs.readdirSync(DIR).filter(f=> /^f(0|-(p2c|p2d|psaw))[^/]*\.bin$/.test(f));
  const at = new Map(items.map((it, q)=> [`${files[it.fi].name}|${it.j}`, q])), gb = items.map(()=> null);
  for (const f of runs) for (const fr of v8.deserialize(fs.readFileSync(path.join(DIR, f)))) fr.results.forEach((r, j)=>{
    const q = at.get(`${fr.name}|${j}`), w = r && r.windows && r.windows[0];
    if (q !== undefined && w && w.p && fin(w.chi2r) && (!gb[q] || w.chi2r < gb[q].chi2r)) gb[q] = w;
  });
  const dist = wins => TYPES.map(([, k, sel])=> mean(items.map((_, q)=> sel(q) && wins[q] && wins[q].p && gb[q] && se(q, k) > 0 ? Math.abs(wins[q].peaks[k].area - gb[q].peaks[k].area)/se(q, k) : NaN)));
  const dR = dist(R.free), dC = dist(C.free), chi = wins => mean(items.map((_, q)=> wins[q] && wins[q].p && gb[q] ? wins[q].chi2r - gb[q].chi2r : NaN));
  console.log(`| (b) info: gc-final's best known minima (${runs.length} runs of DIR, lowest χ²ᵣ of any model) | — | mean |A − A_best| / SE by type C / R: ${TYPES.map((t, u)=> `${t[0]} ${e(dC[u], 3)} / ${e(dR[u], 3)}`).join(', ')}; χ²ᵣ above it, mean: C ${e(chi(C.free), 4)}, R ${e(chi(R.free), 4)} |`);
}

/* (c) k by run file and gas */
{
  const fis = [...new Set(items.map(it=> it.fi))].filter(fi=> !files[fi].std && files[fi].table);
  const z = [], zN = [], R0 = rng(20261215);
  for (const fi of fis) for (const g of GASES){
    const tv = files[fi].table[g], qs = items.map((it, q)=> it.fi === fi ? q : -1).filter(q=> q >= 0);
    if (!tv || qs.length !== files[fi].d.cols.length) continue;
    const kOf = areas => { const r = transferK(areas, tv.map(v=> fin(v) ? v : NaN), DEFAULT_METHOD.transfer[g]); return r ? r.k : NaN; };
    const dec = run => qs.map(q=> run.full.decided[q] && run.full.decided[q][g] ? run.full.decided[q][g].area : NaN);
    const kR = kOf(dec(R));
    if (!fin(kR)) continue;
    const pool = qs.flatMap(q=> (R.full.results[q].gases[g] || {}).noise || []), noiseRms = rms(pool);
    const sds = qs.map(q=> Math.max(fin(R.full.decided[q][g].sd) ? R.full.decided[q][g].sd : 0, fin(noiseRms) ? noiseRms : 0));
    const draws = Array.from({ length: 100 }, ()=> kOf(dec(R).map((a, i)=> a + sds[i]*R0.n()))), sdK = sdOf(draws);
    z.push({ name: `${files[fi].name.slice(0, 10)} ${GN[g]}`, g, v: Math.abs(kOf(dec(C)) - kR)/sdK, rel: sdK/kR });
    // the twins' free areas where R detected the gas, else 0; the nulls' decided areas
    const det = qs.map(q=> R.full.decided[q][g].det);
    for (const t of Object.keys(R.twins)) zN.push({ tag: `twin-${t}`, v: Math.abs(kOf(qs.map((q, i)=> det[i] && R.twins[t][q] && R.twins[t][q].p ? R.twins[t][q].peaks[GASES.indexOf(g)].area : 0)) - kR)/sdK });
    for (const n of N0) zN.push({ tag: n.tag, v: Math.abs(kOf(dec(n)) - kR)/sdK });
  }
  for (const tag of new Set(zN.map(x=> x.tag))) cal('(c) largest |Δk| / sd', tag, e(Math.max(...zN.filter(x=> x.tag === tag && fin(x.v)).map(x=> x.v)), 3));
  const tol = Math.max(1, ...zN.map(x=> x.v).filter(fin)), worst = Math.max(0, ...z.map(x=> x.v).filter(fin));
  pass('(c) k', z.length ? worst <= tol : null, z.length ? `|Δk| / sd(k), largest ${e(worst, 3)} (tolerance ${e(tol, 3)}: 1, or the twins'/nulls' largest); sd(k)/k ${GASES.map(g=>{ const r = z.filter(x=> x.g === g).map(x=> 100*x.rel); return r.length ? `${GN[g]} ${e(Math.min(...r), 3)}–${e(Math.max(...r), 3)} %` : ''; }).filter(Boolean).join(', ')}; ${z.map(x=> `${x.name} ${e(x.v, 2)}`).join(', ')}`
    : 'needs every chromatogram of a run file (full mode)');
}

/* (d) decisions, and T and U */
{
  const R1 = rng(7);
  // the noise areas a gas's threshold was taken from: a run file's pooled ones, a chromatogram on its own its own
  const poolOf = (run, q, g)=>{
    const r = run.full.results[q];
    if (r.own) return (r.gases[g] || {}).noise || [];
    return items.flatMap((it, u)=> it.fi === items[q].fi && !run.full.results[u].own ? (run.full.results[u].gases[g] || {}).noise || [] : []);
  };
  const sdT = new Map(), tSd = (run, q, g)=>{
    const key = `${run.tag}|${run.full.results[q].own ? q : items[q].fi}|${g}`;
    if (!sdT.has(key)){ const a = poolOf(run, q, g); sdT.set(key, a.length ? sdOf(Array.from({ length: 200 }, ()=> verdictTU(a.map(()=> a[Math.floor(R1.u()*a.length)])).T)) : NaN); }
    return sdT.get(key);
  };
  /* a changed decision is explained when it is borderline (the area within Z_T sd of T's sampling
     scatter of both thresholds) or R's own decision there is unstable: a twin's free area on the
     other side of R's threshold, or a null deciding otherwise (other than `skip`) */
  const unstable = (q, g, skip)=>{
    const a = R.full.decided[q][g], k = GASES.indexOf(g);
    return Object.values(R.twins).some(t=> t[q] && t[q].p && (t[q].peaks[k].area > a.T) !== a.det)
      || N0.some(n=> n.tag !== skip && n.full.decided[q] && n.full.decided[q][g] && n.full.decided[q][g].det !== a.det);
  };
  const changes = (run)=>{
    const out = [];
    items.forEach((_, q)=> GASES.forEach(g=>{
      const a = R.full.decided[q] && R.full.decided[q][g], b = run.full.decided[q] && run.full.decided[q][g];
      if (!a || !b || a.det === b.det) return;
      const border = Math.abs(a.free - a.T) <= Z_T*tSd(R, q, g) && Math.abs(b.free - b.T) <= Z_T*tSd(run, q, g), fr = unstable(q, g, run.tag);
      out.push({ q, g, explained: border || fr, m: `${nameOf(q)} ${GN[g]}: ${a.det ? 'det' : 'not'} → ${b.det ? 'det' : 'not'}, (A − T) / sd(T) ${e((a.free - a.T)/tSd(R, q, g), 2)} → ${e((b.free - b.T)/tSd(run, q, g), 2)}${border ? ' (borderline)' : fr ? ' (R unstable there)' : ' ✗'}` });
    }));
    return out;
  };
  N0.forEach(n=>{ const c = changes(n); cal('(d) decisions changed (unexplained)', n.tag, `${c.length} (${c.filter(x=> !x.explained).length})`); });
  const ch = changes(C), un = ch.filter(x=> !x.explained), tolU = N0.length ? Math.max(0, ...N0.map(n=> changes(n).filter(x=> !x.explained).length)) : TOL0.unexplained;
  const sus = items.reduce((s, _, q)=> s + GASES.filter(g=> R.full.decided[q] && R.full.decided[q][g] && C.full.decided[q][g] && R.full.decided[q][g].sus !== C.full.decided[q][g].sus).length, 0);
  // how far the candidate's noise areas moved from R's, piece by piece (the same pieces), in units of each pool's RMS
  const moved = run =>{
    let n = 0, m01 = 0, m1 = 0;
    items.forEach((_, q)=> GASES.forEach(g=>{
      const a = (R.full.results[q].gases[g] || {}).noise || [], b = (run.full.results[q].gases[g] || {}).noise || [], s = rms(poolOf(R, q, g));
      if (a.length !== b.length || !(s > 0)) return;
      a.forEach((v, i)=>{ const d = Math.abs(b[i] - v)/s; n++; m01 += d > 0.1; m1 += d > 1; });
    }));
    return `${e(100*m01/n, 1)} %, ${e(100*m1/n, 1)} %`;
  };
  N0.forEach(n=> cal('(d) noise areas moved > 0.1, > 1 RMS', n.tag, moved(n)));
  console.log(`| (d) info: the noise areas, piece by piece, moved by > 0.1 and > 1 of their RMS | — | C ${moved(C)}${N0.length ? `; R's nulls ${N0.map(n=> `${n.tag} ${moved(n)}`).join(', ')}` : ''} |`);
  pass('(d) decisions', un.length <= tolU, `${ch.length} of ${items.length*2} changed, ${un.length} unexplained (neither borderline nor where R is unstable) (tolerance ${tolU}${N0.length ? ': the nulls\'' : ''}); sus changed ${sus}${ch.length ? `; ${ch.map(x=> x.m).join('; ')}` : ''}`);
  // T and U against R's high-precision ones (hp); v2: tu.mjs's criteria, below
  if (V2) console.log('| (d) T and U | — | gate v2: (dT), (dS), (dF), (dC) below |');
  else if (!R.hp) pass('(d) T and U against the high-precision reference', null, mode === 'q' ? 'full mode only' : `no hp part in ${RT} (ref.mjs --parts=hp)`);
  else {
    const units = [], R2 = rng(11);
    const hpIdx = new Map(R.hp.items.map((it, u)=> [itemKey(it), u]));
    const groups = new Map();
    items.forEach((it, q)=>{
      if (!hpIdx.has(itemKey(it))) return;
      const key = R.full.results[q].own ? `${q}` : `f${it.fi}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(q);
    });
    for (const [, qs] of groups) for (const g of GASES){
      const big = qs.flatMap(q=> R.hp.noise[hpIdx.get(itemKey(items[q]))][g] || []), N = poolOf(R, qs[0], g).length;
      if (!N || big.length < 2*N) continue;
      const hp = verdictTU(big), sub = Array.from({ length: 400 }, ()=>{ const a = big.slice(); for (let i = 0; i < N; i++){ const j = i + Math.floor(R2.u()*(a.length - i)); [a[i], a[j]] = [a[j], a[i]]; } return verdictTU(a.slice(0, N)); });
      const sT = sdOf(sub.map(v=> v.T)), sU = sdOf(sub.map(v=> v.U)), at = run => verdictTU(poolOf(run, qs[0], g));
      const z = run =>{ const v = at(run); return { T: (v.T - hp.T)/sT, U: (v.U - hp.U)/sU }; };
      units.push({ R: z(R), C: z(C), N: N0.map(z) });
    }
    const st = (key, who)=> ({ rms: rms(units.map(u=> who(u)[key])), mean: mean(units.map(u=> who(u)[key])) });
    const res = ['T', 'U'].map(key =>{
      const r = st(key, u=> u.R), c = st(key, u=> u.C), nl = N0.map((_, i)=> st(key, u=> u.N[i]));
      N0.forEach((n, i)=> cal(`(d) ${key} against hp: RMS, mean (R: ${e(r.rms, 3)}, ${e(r.mean, 3)})`, n.tag, `${e(nl[i].rms, 3)}, ${e(nl[i].mean, 3)}`));
      const tR = nl.length ? Math.max(0, ...nl.map(x=> Math.abs(x.rms - r.rms))) : TOL0.tRms, tM = nl.length ? Math.max(0, ...nl.map(x=> Math.abs(Math.abs(x.mean) - Math.abs(r.mean)))) : TOL0.tMean;
      return { key, ok: c.rms <= r.rms + tR && Math.abs(c.mean) <= Math.abs(r.mean) + tM, line: `${key}: RMS C ${e(c.rms, 3)} / R ${e(r.rms, 3)} (+${e(tR, 2)}), mean C ${e(c.mean, 3)} / R ${e(r.mean, 3)} (+${e(tM, 2)})` };
    });
    pass('(d) T and U against the high-precision reference', units.length ? res.every(x=> x.ok) : null, `${units.length} thresholds (file or standard, gas), (X − X_hp) / sampling sd at the plan's size; ${res.map(x=> x.line).join('; ')}${N0.length ? '' : ' (tolerances provisional: no nulls)'}`);
    if (C.hp){
      const rat = GASES.map(g=>{ const a = verdictTU(C.hp.noise.flatMap(x=> (x && x[g]) || [])), b = verdictTU(R.hp.noise.flatMap(x=> (x && x[g]) || [])); return `${GN[g]} T ×${e(a.T/b.T, 4)}, U ×${e(a.U/b.U, 4)}`; });
      console.log(`| (d) info: C's own high-precision noise fits against R's (pooled over the subset) | — | ${rat.join('; ')} |`);
    }
  }
}

/* v2: T and U on every file and standard, signed and paired, against the references; the synthetic series with power */
if (V2){
  const read = f => v8.deserialize(zlib.gunzipSync(fs.readFileSync(f))), at = new Map(items.map((it, q)=> [itemKey(it), q]));
  const refs = sub =>{
    const m = new Map(), dir = path.join(arg('refs'), sub);
    for (const f of fs.existsSync(dir) ? fs.readdirSync(dir).filter(x=> x.endsWith('.bin.gz')) : []){
      const h = read(path.join(dir, f));
      h.items.forEach((it, u)=>{ const q = at.get(itemKey(it)); if (q !== undefined && h.noise[u] && !(m.has(q) && m.get(q).mult >= h.mult)) m.set(q, { mult: h.mult, noise: h.noise[u] }); });
    }
    return m;
  };
  const runs = [C, ...N0], paired = tag => pairedOf(R, runs.find(r=> r.tag === tag), items);
  const TH = prepare({ files, items, R, hp: refs('hp'), tight: refs('tight') }, runs), nulls = N0.map(n=> n.tag), paths = nulls.filter(paired);
  console.log(`| (d) info: v2's references | — | hp: ${TH.filter(th=> th.hp).length} of ${TH.length} thresholds (run files ${TH.filter(th=> th.hp && !th.std).length}, standards ${TH.filter(th=> th.hp && th.std).length}); tight: ${TH.filter(th=> th.tight).length}; nulls ${nulls.join(', ')} (on R's pieces: ${paths.join(', ')}) |`);
  const S2 = Object.fromEntries([R, ...runs].map(run=>{ const ks = [...Array(8).keys()]; return [run === R ? 'R' : run.tag, ks.every(k=> has(OUT, run.tag, `synth2-${k}`, mode)) ? ks.map(k=> load(OUT, run.tag, `synth2-${k}`, mode)) : null]; }));
  for (const res of [critT(TH, CT, nulls), critS(TH, CT, nulls, paths, paired), critF(TH, CT, nulls, paths), critC(TH, CT, nulls, paths, paired), critF2(S2, CT, nulls)]){
    for (const r of res.rows) pass(r.name, r.ok, r.line);
    for (const [tag, o] of Object.entries(res.cal)) for (const [k, v] of Object.entries(o)) cal(k, tag, v);
  }
}

/* (e) fragility */
function fragile(base, twins){
  const T = Object.values(twins);
  return TYPES.map(([, k, sel])=>{
    const W = items.map((_, q)=> q).filter(q=> sel(q) && base[q] && base[q].p).map(q=> Math.max(0, ...T.map(t=>{ const a = base[q].peaks[k], b = t[q] && t[q].p ? t[q].peaks[k] : null; return !b || !(a.sd > 0) ? 0 : Math.max(Math.abs(b.area - a.area)/a.sd, Math.abs(b.sd - a.sd)/a.sd); })));
    return { n: W.filter(v=> v > 0.1).length, sd1: W.filter(v=> v >= 1).length };
  });
}
if (Object.keys(C.twins).length !== Object.keys(R.twins).length) pass('(e) fragility', null, `twins: C ${Object.keys(C.twins).length}, R ${Object.keys(R.twins).length} (ref.mjs --parts=twins)`);
else {
  const FR = fragile(R.free, R.twins), FC = fragile(C.free, C.twins), tot = F => [sum(F.map(x=> x.n)), sum(F.map(x=> x.sd1))];
  const [cn, c1] = tot(FC), [rn, r1] = tot(FR);
  pass('(e) fragility', cn <= rn && c1 <= r1, `C ${cn} (${c1}), R ${rn} (${r1}); by type C / R: ${TYPES.map((t, i)=> `${t[0]} ${FC[i].n} (${FC[i].sd1}) / ${FR[i].n} (${FR[i].sd1})`).join(', ')}`);
}

/* (f) synthetic */
if (!R.synth || !C.synth) pass('(f) synthetic', null, `no synth part in ${R.synth ? CT : RT}`);
else {
  const key = x => `${x.si}:${x.i}`, mC = new Map(C.synth.results.map(x=> [key(x), x])), S = load(OUT, '', 'synth-data', mode);
  const pairs = R.synth.results.map(x=> [x, mC.get(key(x))]).filter(([, y])=> y && y.gases);
  const lines = [], oks = [];
  for (const g of GASES){
    const P = pairs.filter(([x])=> x.gases && x.gases[g]).map(([x, y])=> ({ lv: S[x.si].level[x.i][g], truth: S[x.si].truth[x.i][g], sd: S[x.si].sd[g], r: x.gases[g], c: y.gases[g] }));
    const bl = P.filter(p=> p.lv === 'blank'), b = bl.filter(p=> p.c.det && !p.r.det).length, c = bl.filter(p=> p.r.det && !p.c.det).length;
    let pv = 0;
    for (let k = b; k <= b + c; k++){ let q = 1; for (let i = 0; i < k; i++) q *= (b + c - i)/(i + 1); pv += q/2**(b + c); }
    oks.push(b + c === 0 || pv >= 0.05);
    lines.push(`${GN[g]} false: C ${bl.filter(p=> p.c.det).length}, R ${bl.filter(p=> p.r.det).length} of ${bl.length} (discordant ${b}/${c}, p ${e(pv, 3)})`);
    for (const lv of ['10 sd', 'fitted']){
      const L = P.filter(p=> p.lv === lv && fin(p.r.free) && fin(p.c.free)), er = L.map(p=> (p.r.free - p.truth)/p.sd), ec = L.map(p=> (p.c.free - p.truth)/p.sd), n = L.length;
      if (n < 2) continue;
      const d = ec.map((v, i)=> v - er[i]), d2 = ec.map((v, i)=> v*v - er[i]*er[i]), seD = sdOf(d)/Math.sqrt(n), seD2 = sdOf(d2)/Math.sqrt(n);
      const okB = Math.abs(mean(ec)) - Math.abs(mean(er)) <= 1.96*(seD || 0) + 1e-9, okM = mean(d2) <= 1.96*(seD2 || 0) + 1e-9;
      oks.push(okB, okM);
      lines.push(`${GN[g]} ${lv} (${n}): bias C ${e(mean(ec), 3)} / R ${e(mean(er), 3)}${okB ? '' : ' ✗'}, RMSE C ${e(rms(ec), 3)} / R ${e(rms(er), 3)}${okM ? '' : ' ✗'}`);
    }
    const det = lv =>{ const L = P.filter(p=> p.lv === lv); return `${L.filter(p=> p.c.det).length}/${L.filter(p=> p.r.det).length} of ${L.length}`; };
    lines.push(`${GN[g]} detected C/R at 3 sd ${det('3 sd')}, 10 sd ${det('10 sd')}`);
  }
  pass('(f) synthetic', oks.every(Boolean), `${pairs.length} synthetic chromatograms; ${lines.join('; ')}`);
}

if (flag('calib')){
  const stats = [...new Set(Object.values(CAL).flatMap(o=> Object.keys(o)))], tags = Object.keys(CAL);
  console.log(`\n## R's perturbations against R (the tolerances' sources)\n\n| statistic | ${tags.join(' | ')} |\n|---|${tags.map(()=> '---:').join('|')}|`);
  for (const st of stats) console.log(`| ${st} | ${tags.map(t=> CAL[t][st] ?? '—').join(' | ')} |`);
}
const failed = verdicts.filter(([, v])=> v === false).map(([n])=> n.split(' ')[0]), na = verdicts.filter(([, v])=> v === null).length;
console.log(`\nGATE: ${failed.length ? `FAIL (${[...new Set(failed)].join(', ')})` : 'PASS'}${na ? ` (${na} not judged in this mode)` : ''}${N0.length ? '' : '; no nulls: (a) refits, (d) on provisional tolerances'}`);
process.exit(0);
