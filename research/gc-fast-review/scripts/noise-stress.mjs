/* Noise fits under stress: R's and a candidate's on the same synthetic noise windows (noise.md §3):
     node noise-stress.mjs DATA G --cand=[PATH::]SPEC [--files=REGEX] [--n=120] [--boot=400] [--seed=1]
   A template is a run chromatogram (the middle one of each file matching --files) with R's free fit of
   it (gc-fast's G/R full part). Its noise windows are made as the app's noiseAreas makes them (the
   window as fitted less one gas, plus a piece of the chromatogram's own clean stretches less its mean,
   fitted by fitPeaks in the noise fits' context), n pieces drawn at random from its clean stretches
   (the same for both engines), each under each scenario, in units of the window's noise (diffNoise):
     plain   the piece as it is (the control);
     glitch  a narrow pulse added, 40 × the noise, σ 0.3 s, within ±3 s of the gas's apex (what the
             robust pass is for: its mask);
     spike2  two such pulses, 25 ×, anywhere in the window;
     bump    a broad bump, 3 × the noise, σ 1.5 s, within ±5 s of the apex (what the absent peak locks onto);
     step    a smooth baseline step, 8 × the noise, 1 s wide, anywhere in the window;
     bigNb   the other gas's peak × 10 in the background (a large neighbouring peak);
     lowSNR  the piece × 4.
   For each template, scenario and gas, the candidate's noise areas against R's, paired: the RMS, the
   Harrell–Davis 95th percentile (HD) and T (the k-th largest, k = ⌊(n + 1)/20⌋) over R's, with the
   95 % interval of the paired bootstrap (pieces resampled); the pieces moved by > 0.1 and > 1 of R's
   RMS; the signed mean move of the top 10 % (of both runs' mean); the fits with a glitch zone masked,
   and the evaluations a fit. Prints aggregates and file names only. */
import { arg, positional, loadFiles, load, candidate, methodOf, R_SPEC, fin, mean, rms, quant, e, rng, GASES } from '../../gc-fast/scripts/lib.mjs';
import { finitePoints } from '../../gc-fragile/scripts/lib.mjs';
import { GN, hdq, T, signP2 } from './noise-lib.mjs';

const [DATA, G] = positional(), cand = arg('cand'), n = Number(arg('n', 120)), NB = Number(arg('boot', 400)), re = new RegExp(arg('files', '^(2026\\.03\\.03|2026\\.11\\.04|2026\\.11\\.17)'));
if (!DATA || !G || !cand){ console.error('node noise-stress.mjs DATA G --cand=[PATH::]SPEC [--files=REGEX] [--n=120] [--boot=400] [--seed=1]'); process.exit(1); }
const [cPath, cSpec] = cand.includes('::') ? cand.split('::') : ['', cand];
// both with nExport (gc-fast-noise's engine.mjs: the noise plan's helpers exported, the doubles the same)
const EN = new URL('../../gc-fast-noise/scripts/engine.mjs', import.meta.url).pathname;
const R = await candidate(EN, `${R_SPEC},nExport`, G), C = await candidate(cPath || EN, `${cSpec},nExport`, G);
const files = loadFiles(DATA, G), full = load(G, 'R', 'full', 'f'), Z = rng(Number(arg('seed', 1)));
const SC = ['plain', 'glitch', 'spike2', 'bump', 'step', 'bigNb', 'lowSNR'];
const gauss = (t, t0, s)=> Math.exp(-0.5*((t - t0)/s)**2);
// one noise fit (noiseAreas's, for peak k): engine en, the window's points tw, background bg, piece yp (less its mean)
function noiseFit(en, m, tw, bg, yp, k){
  const win = m.windows[0], fit = en.E.fitDefaults(m.fit), mu = mean(Array.from(yp)), yn = Float64Array.from(bg, (v, i)=> v + yp[i] - mu);
  en.E.FIT_STATS.ctx = 'noise'; en.E.FIT_STATS.absent = win.peaks[k].gas;
  try { const r = en.E.fitPeaks(tw, yn, win, fit, null); return { a: r.areas[k], ex: r.excluded.length > 0, nfev: r.nfevTotal }; }
  catch(err){ return { a: NaN, ex: false, nfev: 0 }; }
}
const rows = [];
for (const fi of files.map((f, i)=> i).filter(i=> !files[i].std && re.test(files[i].name))){
  const f = files[fi], j = Math.floor(f.d.cols.length/2), q = full.items.findIndex(it=> it.fi === fi && it.j === j), w = full.results[q].windows[0];
  const m = methodOf(R, f), mC = methodOf(C, f), win = m.windows[0], { t, y } = finitePoints(f.d, j);
  const idx = R.E.windowIdx(t, win), tw = Float64Array.from(idx, i=> t[i]), N = tw.length, fit = R.E.fitDefaults(m.fit);
  const P = R.E.windowProblem(t, y, win, fit, w.excluded, w.p), noise = P.noise, st = R.E.cleanStretches(t, y).stretches;
  const at = [];
  for (const [a, b] of st) for (let i = a; i + N <= b; i++) at.push(i);
  if (!at.length) continue;
  const starts = Array.from({ length: n }, ()=> at[Math.floor(Z.u()*at.length)]);
  // the window as fitted less peak k (and, for bigNb, with the other gas × 10): base + the other components
  const bgOf = (k, big)=>{
    const p = Float64Array.from(w.p), NP = (p.length - 3*w.steps.length - 2)/w.peaks.length;
    if (big) win.peaks.forEach((pk, q2)=>{ if (q2 !== k && pk.gas) p[NP*q2] *= 10; });
    const { base, comp } = R.E.windowModelK(p, tw, w.tc, win.peaks.length, (win.steps || []).length, (win.baseDegree == null ? 1 : win.baseDegree) + 1, true, undefined, P.kinds, P.triD);
    return Float64Array.from(base, (v, i)=> comp.reduce((s, c, q2)=> q2 === k ? s : s + c[i], v));
  };
  for (const [k, pk] of win.peaks.entries()){
    if (!pk.gas || !GASES.includes(pk.gas)) continue;
    const apex = w.peaks[k].tApex, bg = bgOf(k, false), bgBig = bgOf(k, true);
    for (const sc of SC){
      const out = { R: [], C: [] };
      starts.forEach(a =>{
        const yp = Float64Array.from({ length: N }, (_, i)=> y[a + i]*(sc === 'lowSNR' ? 4 : 1));
        if (sc === 'glitch'){ const t0 = apex + 6*(Z.u() - 0.5); for (let i = 0; i < N; i++) yp[i] += 40*noise*gauss(tw[i], t0, 0.3); }
        if (sc === 'spike2') for (let s = 0; s < 2; s++){ const t0 = tw[0] + Z.u()*(tw[N - 1] - tw[0]); for (let i = 0; i < N; i++) yp[i] += 25*noise*gauss(tw[i], t0, 0.3); }
        if (sc === 'bump'){ const t0 = apex + 10*(Z.u() - 0.5); for (let i = 0; i < N; i++) yp[i] += 3*noise*gauss(tw[i], t0, 1.5); }
        if (sc === 'step'){ const t0 = tw[0] + Z.u()*(tw[N - 1] - tw[0]); for (let i = 0; i < N; i++) yp[i] += 4*noise*(1 + Math.tanh((tw[i] - t0)/0.5)); }
        const b = sc === 'bigNb' ? bgBig : bg;
        out.R.push(noiseFit(R, m, tw, b, yp, k)); out.C.push(noiseFit(C, mC, tw, b, yp, k));
      });
      const A = out.R.map(x=> x.a), B = out.C.map(x=> x.a), ok = A.map((v, i)=> fin(v) && fin(B[i])), a = A.filter((_, i)=> ok[i]), c = B.filter((_, i)=> ok[i]), s = rms(a);
      const lnr = (u, v)=> u > 0 && v > 0 ? Math.log(u/v) : NaN;
      const boot = Array.from({ length: NB }, ()=>{ const pick = a.map(()=> Math.floor(Z.u()*a.length)), aa = pick.map(i=> a[i]), cc = pick.map(i=> c[i]); return { rms: lnr(rms(cc), rms(aa)), hd: lnr(hdq(cc), hdq(aa)), T: lnr(T(cc), T(aa)) }; });
      const ord = a.map((v, i)=> [(v + c[i])/2, i]).sort((u, v)=> v[0] - u[0]).slice(0, Math.ceil(0.1*a.length)).map(([, i])=> (c[i] - a[i])/s);
      rows.push({ file: f.name.slice(0, 10), g: pk.gas, sc, n: a.length, rms: lnr(rms(c), rms(a)), hd: lnr(hdq(c), hdq(a)), T: lnr(T(c), T(a)), boot, top: mean(ord),
        m01: a.filter((v, i)=> Math.abs(c[i] - v) > 0.1*s).length, m1: a.filter((v, i)=> Math.abs(c[i] - v) > s).length,
        exR: out.R.filter(x=> x.ex).length, exC: out.C.filter(x=> x.ex).length, evR: mean(out.R.map(x=> x.nfev)), evC: mean(out.C.map(x=> x.nfev)), rmsSig: s/noise });
    }
  }
}
const pct = v => fin(v) ? `${v >= 0 ? '+' : ''}${(100*v).toFixed(1)} %` : '—';
const ci = (v, b, key)=>{ const x = b.map(u=> u[key]); return `${pct(v)} [${pct(quant(x, 0.025))}, ${pct(quant(x, 0.975))}]`; };
console.log(`# Noise fits under stress: ${cSpec.split(',').slice(11).join(',') || cSpec} against R, ${n} pieces a template, scenario and gas\n`);
console.log('(ln ratios C/R with the paired bootstrap\'s 95 % interval; moved: pieces whose area moved by > 0.1, > 1 of R\'s RMS; top 10 %: signed mean move of the top 10 % pieces, in R\'s RMS; masked: fits with a glitch zone, R / C; evaluations a fit, R / C)\n');
console.log('| file | gas | scenario | RMS / noise (R) | RMS | HD 95 % | T | moved > 0.1, > 1 | top 10 % | masked R / C | evaluations R / C |\n|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const r of rows) console.log(`| ${r.file} | ${GN[r.g]} | ${r.sc} | ${e(r.rmsSig, 2)} | ${ci(r.rms, r.boot, 'rms')} | ${ci(r.hd, r.boot, 'hd')} | ${ci(r.T, r.boot, 'T')} | ${r.m01}, ${r.m1} of ${r.n} | ${e(r.top, 4)} | ${r.exR} / ${r.exC} | ${e(r.evR, 1)} / ${e(r.evC, 1)} |`);
console.log('\n## By scenario, over the templates and gases\n\n| scenario | cases | HD: mean ln ratio; down / up (p); intervals below, above | RMS: mean; intervals below, above | top 10 %: down / up | moved > 1 RMS | masked R / C |\n|---|---:|---|---|---|---:|---:|');
for (const sc of SC){
  const v = rows.filter(r=> r.sc === sc), dn = v.filter(r=> r.hd < 0).length, up = v.filter(r=> r.hd > 0).length;
  const below = key => v.filter(r=> quant(r.boot.map(b=> b[key]), 0.975) < 0).length, aboveN = key => v.filter(r=> quant(r.boot.map(b=> b[key]), 0.025) > 0).length;
  console.log(`| ${sc} | ${v.length} | ${pct(mean(v.map(r=> r.hd)))}; ${dn} / ${up} (p ${e(signP2(dn, dn + up), 3)}); ${below('hd')}, ${aboveN('hd')} | ${pct(mean(v.map(r=> r.rms)))}; ${below('rms')}, ${aboveN('rms')} | ${v.filter(r=> r.top < 0).length} / ${v.filter(r=> r.top > 0).length} | ${v.reduce((s, r)=> s + r.m1, 0)} of ${v.reduce((s, r)=> s + r.n, 0)} | ${v.reduce((s, r)=> s + r.exR, 0)} / ${v.reduce((s, r)=> s + r.exC, 0)} |`);
}
process.exit(0);
