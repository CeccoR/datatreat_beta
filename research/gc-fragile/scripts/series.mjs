/* The run files as two instruments (load.md §6): series A and B, chosen by their files' names, the
   standards apart; the same priors and limits for both, no retuning.
     node series.mjs DATA OUT --A=REGEX --B=REGEX --models=psaw,p2c --full=core,full-psaw,… --synth=mix,psaw,…
   - retention: today's fitted centres μ of H₂, O₂ and S310 by series (a change means the column's
     flow changed);
   - the fitted lengths in seconds by series (σ, the pulse's width, τ1) for today's model and each of
     --models, their B/A ratio, and the standards' (O₂ standards ≥ 1 000 in O₂, H₂ standards), to tell
     which series the standards match;
   - by series: the free fits' χ²ᵣ (median), the fragile fits (an area moved ≥ 0.1, ≥ 1 sd under the
     seven twins, where OUT holds them), each full integration's pooled T against the first's (median
     over the series' files), and the synthetic bias at the fitted level and detection at 3 sd (the
     generator's chromatograms by series);
   - k by run file (the app's transferK over the GC table: area / %mol), its median by series and B/A;
   - for a two-slope model of --models (p2…): the pulse's shape by series and peak, the joint's place u
     (a fraction of W) and the heights over the front's (h1/h0, h2/h0), median [25 %, 75 %]; and the
     pulse against a descending exponential, A·e^(−s/τe) fitted to it over [0, W] (least squares on
     400 points): the residual's RMS over the pulse's, and τe/τ1;
   - for the truncated exponential pulse (pte…): τp/τ1, how often τp > τ1 (the two decays would swap
     without the cut), and W/τp.
   Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import { decodeText } from '../../../textdata.js';
import { readGc } from '../../../gc-model.js';
import { decideSeries, transferK, DEFAULT_METHOD } from '../../../gc-tcd.js';
import { load, flat, fragility, strideOf, e, med, quant, fin } from './lib.mjs';

const arg = k =>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : ''; };
const list = k => arg(k).split(',').filter(Boolean);
const [DATA, OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const reA = new RegExp(arg('A')), reB = new RegExp(arg('B')), MODELS = list('models'), FULL = list('full'), SYN = list('synth');
const serOf = (name, std)=> std ? 'standards' : reA.test(name) ? 'A' : reB.test(name) ? 'B' : null, SER = ['A', 'B'];
const PK = ['H₂', 'O₂', 'S310'], TW = ['recip', 'scale', 'nudge', 'nudgeM', 'nudge7', 'nudge7M', 'nudge5'];
const has = tag => fs.existsSync(path.join(OUT, `${tag}.bin`));
const R0 = flat(load(OUT, 'f0'));
const ok = (x, k)=> x.w && x.w.p && Math.abs(x.w.peaks[k].area) >= 10*x.w.peaks[k].sd;

console.log('# Two instruments: series A and B\n');
console.log('## Retention: today\'s fitted centre μ (s), median by series\n');
console.log('| peak | A | B | B − A | standards |\n|---|---:|---:|---:|---:|');
PK.forEach((name, k)=>{ const m = s => med(R0.filter(x=> serOf(x.file, x.std) === s && ok(x, k)).map(x=> x.w.p[8*k + 1])); console.log(`| ${name} | ${e(m('A'), 2)} | ${e(m('B'), 2)} | ${e(m('B') - m('A'), 3)} | ${e(m('standards'), 2)} |`); });

// the fitted lengths in seconds, by series
const lengths = M =>{
  const kd = M ? M.split('+')[0] : 'mix', rel = kd !== 'plugs';
  if (kd === 'pte') return [['σ', (p, o)=> Math.exp(p[o + 2])], ['τp', (p, o)=> Math.exp(p[o + 3] + p[o + 2])], ['W', (p, o)=> Math.exp(p[o + 4] + p[o + 2])], ['τ1', (p, o)=> Math.exp(p[o + 5] + p[o + 2])]];
  return [['σ', (p, o)=> Math.exp(p[o + 2])], ...(kd === 'mix' ? [] : [[kd === 'psaw' || kd.startsWith('p2') || kd === 'ptri' || kd === 'ptrap' ? 'W' : 'T', (p, o)=> Math.exp(p[o + 3] + (rel ? p[o + 2] : 0))]]),
    ['τ1', (p, o)=> Math.exp(p[o + 5] + (kd === 'mix' || rel ? p[o + 2] : 0))]];
};
console.log('\n## The fitted lengths in seconds by series (median; peaks ≥ 10 sd), the B/A ratio, and the standards\'\n');
console.log('| model | peak | length | A | B | B/A | O₂ standards (≥ 1 000) or H₂ standards |\n|---|---|---|---:|---:|---:|---:|');
for (const M of ['', ...MODELS]){
  const X = flat(load(OUT, M ? `f-${M}` : 'f0'));
  for (const [name, get] of lengths(M)) [0, 1, 2].forEach(k=>{
    const v = s => med(X.filter(x=> serOf(x.file, x.std) === s && ok(x, k) && (s !== 'standards' || (k === 0 ? x.w.peaks[0].area > 10000 : x.w.peaks[1].area > 1000))).map(x=> get(x.w.p, strideOf(x.w)*k)));
    console.log(`| ${M || 'today\'s'} | ${PK[k]} | ${name} | ${e(v('A'), 3)} | ${e(v('B'), 3)} | ${e(v('B')/v('A'), 3)} | ${k < 2 ? e(v('standards'), 3) : '—'} |`);
  });
}
// the key numbers by series
console.log('\n## By series: fit, fragility, thresholds\n');
console.log('| model | series | χ²ᵣ (free fits, median) | fragile (≥ 1 sd) | n |\n|---|---|---:|---:|---:|');
for (const M of ['', ...MODELS]){
  const tag = M ? `f-${M}` : 'f0', run = load(OUT, tag), X = flat(run), tw = TW.map(t=> M ? `f-${M}+${t}` : `f0-${t}`);
  const F = tw.every(has) ? fragility(run, tw.map(t=> load(OUT, t))) : null;
  for (const s of [...SER, 'standards']){
    const I = X.map((_, i)=> i).filter(i=> serOf(X[i].file, X[i].std) === s && X[i].w && X[i].w.p);
    console.log(`| ${M || 'today\'s'} | ${s} | ${e(med(I.map(i=> X[i].w.chi2r)), 3)} | ${F ? `${I.filter(i=> F[i].worst > 0.1).length} (${I.filter(i=> F[i].worst >= 1).length})` : '—'} | ${I.length} |`);
  }
}
if (FULL.length > 1){
  console.log(`\n| full integration | series | pooled T / ${FULL[0]}'s: H₂, median [min, max] over the files | O₂ |\n|---|---|---:|---:|`);
  const dec = tag => load(OUT, tag).map(f=> ({ name: f.name, std: f.std, d: decideSeries(f.results) })), ref = dec(FULL[0]);
  for (const tag of FULL.slice(1)){
    const run = dec(tag);
    for (const s of SER){
      const rat = g => run.map((f, fi)=>{ if (serOf(f.name, f.std) !== s) return NaN; const x = f.d.find(r=> r.gases[g] && !r.own && fin(r.gases[g].T)), y = ref[fi].d.find(r=> r.gases[g] && !r.own && fin(r.gases[g].T)); return x && y && y.gases[g].T > 0 ? x.gases[g].T/y.gases[g].T : NaN; }).filter(fin);
      const c = g =>{ const r = rat(g); return `×${e(med(r))} [${e(Math.min(...r))}, ${e(Math.max(...r))}]`; };
      console.log(`| ${tag} | ${s} | ${c('h2')} | ${c('o2')} |`);
    }
  }
}
if (SYN.length){
  console.log('\n| fitted by | series | H₂: bias at the fitted level %, detected at 3 sd (today\'s shape; plug; bi-Gaussian) | O₂ |\n|---|---|---:|---:|');
  for (const m of SYN){
    const S = JSON.parse(fs.readFileSync(path.join(OUT, `synth-${m}.json`), 'utf8'));
    for (const s of SER) {
      const cell = k => ['mix', 'plugs', 'bg'].map(g=>{
        const X = S.filter(v=> v.gen === g && v.k === k && serOf(R0[v.i].file, R0[v.i].std) === s), at = L => X.filter(v=> v.level === L);
        const T = quant(at('blank').map(v=> v.area/v.sd), 0.95), det = at('3 sd').filter(v=> v.area/v.sd > T).length/at('3 sd').length;
        return `${e(100*med(at('fitted').map(v=> v.area/v.truth - 1)), 2)} %, ${e(100*det, 0)} %`;
      }).join('; ');
      console.log(`| ${m} | ${s} | ${cell(0)} | ${cell(1)} |`);
    }
  }
}
// k from the GC table, by run file
console.log('\n## k (area / %mol, the app\'s transferK over the GC table), by series\n');
console.log('| gas | A: files\' k | B: files\' k | B/A (medians) |\n|---|---:|---:|---:|');
const runs = load(OUT, FULL[0] || 'f0').map(f=> ({ name: f.name, std: f.std, res: f.results }));
const tableOf = name =>{ const f = fs.readdirSync(DATA).find(x=> x === `${name}.csv` || x === `${name} (1).csv`); if (!f) return null; const t = readGc(decodeText(new Uint8Array(fs.readFileSync(path.join(DATA, f)))), true); return t.error ? null : t; };
for (const [g, G] of [['h2', 'H₂'], ['o2', 'O₂']]){
  const ks = { A: [], B: [] };
  for (const f of runs){
    const s = serOf(f.name, f.std), t = s && s !== 'standards' ? tableOf(f.name) : null;
    if (!t || !t.gas[g]) continue;
    const r = transferK(f.res.map(r=> r && r.gases && r.gases[g] ? r.gases[g].area : NaN), Array.from(t.gas[g]), DEFAULT_METHOD.transfer[g]);
    if (r) ks[s].push(r.k);
  }
  console.log(`| ${G} | ${ks.A.map(v=> e(v, 0)).join(', ') || '—'} | ${ks.B.map(v=> e(v, 0)).join(', ') || '—'} | ${e(med(ks.B)/med(ks.A), 3)} |`);
}

// the two-slope pulse's shape, and how far it is from a descending exponential
for (const M of MODELS.filter(m=> m.startsWith('p2'))){
  const X = flat(load(OUT, `f-${M}`)), q3 = a => `${e(med(a))} [${e(quant(a, 0.25))}, ${e(quant(a, 0.75))}]`;
  console.log(`\n## The pulse of ${M}: the joint's place u (of W), the heights over the front's (h1/h0, h2/h0), and a descending exponential fitted to it\n`);
  console.log('| series | peak | n | u | h1/h0 | h2/h0 | W (s) | exponential: residual / RMS | τe/τ1 |\n|---|---|---:|---:|---:|---:|---:|---:|---:|');
  for (const sr of [...SER, 'standards']) [0, 1, 2].forEach(k=>{
    const P = X.filter(x=> serOf(x.file, x.std) === sr && ok(x, k) && (sr !== 'standards' || (k === 0 ? x.w.peaks[0].area > 10000 : k === 1 && x.w.peaks[1].area > 1000))).map(x=>{
      const o = strideOf(x.w)*k, p = x.w.p, sg = Math.exp(p[o + 2]), W = sg*Math.exp(p[o + 3]), u = p[o + 4], q0 = p[o + 8], q2 = p[o + 9];
      const h = s0 => s0 <= u ? q0 + (1 - q0)*s0/u : 1 + (q2 - 1)*(s0 - u)/(1 - u);   // the pulse over [0, 1] (in W), the joint's height 1
      const S = Array.from({ length: 400 }, (_, i)=> (i + 0.5)/400), y = S.map(h), yy = y.reduce((a, v)=> a + v*v, 0);
      let best = { r: Infinity };
      for (let lt = -5; lt <= 3; lt += 0.02){ const te = Math.exp(lt), b = S.map(v=> Math.exp(-v/te)), A = y.reduce((a, v, i)=> a + v*b[i], 0)/b.reduce((a, v)=> a + v*v, 0), r = y.reduce((a, v, i)=> a + (v - A*b[i])**2, 0); if (r < best.r) best = { r, te }; }
      return { u, h1: q0 > 0 ? 1/q0 : Infinity, h2: q0 > 0 ? q2/q0 : Infinity, W, res: Math.sqrt(best.r/yy), te: best.te*W/(sg*Math.exp(p[o + 5])) };
    });
    if (P.length) console.log(`| ${sr} | ${PK[k]} | ${P.length} | ${q3(P.map(v=> v.u))} | ${q3(P.map(v=> v.h1))} | ${q3(P.map(v=> v.h2))} | ${q3(P.map(v=> v.W))} | ${q3(P.map(v=> v.res))} | ${q3(P.map(v=> v.te))} |`);
  });
}
// the truncated exponential pulse: its decay against the first tail's (interchangeable without the cut), the cut against its decay
for (const M of MODELS.filter(m=> m.startsWith('pte'))){
  const X = flat(load(OUT, `f-${M}`)), q3 = a => `${e(med(a))} [${e(quant(a, 0.25))}, ${e(quant(a, 0.75))}]`;
  console.log(`\n## The pulse of ${M}: τp/τ1 (its decay against the first tail's), how often τp > τ1, W/τp (the cut in decays)\n`);
  console.log('| series | peak | n | τp/τ1 | τp > τ1 | W/τp |\n|---|---|---:|---:|---:|---:|');
  for (const sr of [...SER, 'standards']) [0, 1, 2].forEach(k=>{
    const P = X.filter(x=> serOf(x.file, x.std) === sr && ok(x, k)).map(x=>{ const o = strideOf(x.w)*k, p = x.w.p; return { r: Math.exp(p[o + 3] - p[o + 5]), c: Math.exp(p[o + 4] - p[o + 3]) }; });
    if (P.length) console.log(`| ${sr} | ${PK[k]} | ${P.length} | ${q3(P.map(v=> v.r))} | ${P.filter(v=> v.r > 1).length} | ${q3(P.map(v=> v.c))} |`);
  });
}
