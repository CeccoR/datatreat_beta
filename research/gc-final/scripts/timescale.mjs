/* The injection's time scale against the GC method's V/F (README §2), on the free fits (gc-starts'
   run.mjs --free; the held runs with --split2):
     node timescale.mjs OUT --free=f0,f-psaw+tolF6+rebound,… [--held=FREE:HELD,…]
   V is the loop's volume (0.25 mL), F the flow that sweeps it: the Volatiles Interface's total, the
   column's 14 mL/min × (1 + the split ratio): 42 mL/min for series A (split 2:1), 28 for B and the
   standards (1:1); V/F 0.357 and 0.536 s. The comparator: the column's flow alone, V/F 1.071 s in
   both.
   (a) For each free model, by series (A, B, the standards: their large peaks, H₂ > 10 000 and O₂
       > 1 000 in area) and peak (≥ 10 sd): the fitted time scales in seconds (σ, τ1, the pulse's W
       or T, the truncated exponential's τp and W), median, and over V/F; the ratio's A/B (1: the
       method fixes the scale).
   (b) For each pair FREE:HELD (a model and the same with a time scale held at V/F, gc-fragile's vf
       options): by series, χ²ᵣ (median, the held and the free), the cost above the free fit's
       (median; how many by > 1), each gas's area against the free fit's (median %, and |Δ| / sd),
       the held length's value over V/F (the check), the evaluations against the free fit's.
   (d) O₂'s τ1 against what it could trade with, in each free model (B's runs, the O₂ standards):
       Spearman ρ of τ1/V/F with O₂'s area, the step's height, S310's area and τ1, w2; and, per
       HELD pair, what moves when τ1 is held (median change of σ, the pulse's W, w2, the step's
       height, S310's area).
   (e) The baseline step (valve 3's switch, likely): its fitted time t0 and height by series, median
       [25 %, 75 %], and the run files' medians' range, in each free model.
   Prints aggregates only. */
import { load, flat, strideOf, e, med } from '../../gc-fragile/scripts/lib.mjs';
import { SERIES } from '../../gc-starts/scripts/series.mjs';

const arg = k =>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3).split(',').filter(Boolean) : []; };
const OUT = process.argv[2], FREE = arg('free'), HELD = arg('held').map(s=> s.split(':'));
const PK = ['H₂', 'O₂', 'S310'], SER = SERIES.map(([n])=> n.split(' ')[0]);
const serOf = x => SERIES.findIndex(([, t])=> t(x.file));
const VF = s => SER[s] === 'A' ? 60*0.25/42 : 60*0.25/28;
const big = (x, k)=> !x.std || (k === 0 ? x.w.peaks[0].area > 10000 : k === 1 ? x.w.peaks[1].area > 1000 : x.w.peaks[1].area > 1000);
const ok = (x, k)=> x.w && x.w.p && Math.abs(x.w.peaks[k].area) >= 10*x.w.peaks[k].sd && big(x, k);
const kindOf = tag => (tag.match(/psaw|p2[a-d]|pte|plugr/) || ['mix'])[0];
// a model's lengths in seconds: [name, (p, o) → value]
const lengthsOf = tag =>{
  const kd = kindOf(tag), L = j => (p, o)=> Math.exp(p[o + 2] + p[o + j]);
  return [['σ', (p, o)=> Math.exp(p[o + 2])], ['τ1', L(5)],
    ...(kd === 'pte' ? [['τp', L(3)], ['W', L(4)]] : kd === 'plugr' ? [['T', L(3)]] : kd === 'mix' ? [] : [['W', L(3)]])];
};
const rank = a =>{ const o = a.map((v, i)=> [v, i]).sort((x, y)=> x[0] - y[0]), r = new Array(a.length); o.forEach(([, i], q)=>{ r[i] = q; }); return r; };
const rho = (a, b)=>{ if (a.length < 4) return NaN; const ra = rank(a), rb = rank(b), m = (a.length - 1)/2; let sab = 0, sa = 0, sb = 0; ra.forEach((v, i)=>{ sab += (v - m)*(rb[i] - m); sa += (v - m)**2; sb += (rb[i] - m)**2; }); return sab/Math.sqrt(sa*sb); };
const stepH = w => w.p[strideOf(w)*w.peaks.length];

console.log('# The injection\'s time scale against V/F\n');
console.log(`V/F: A ${e(VF(0), 3)} s, B and the standards ${e(VF(1), 3)} s (the column's flow alone: ${e(60*0.25/14, 3)} s)\n`);
console.log('## (a) The free fits\' time scales (s) and their ratio to V/F, by series and peak\n');
console.log('| model | peak | length | A: s, /V/F | B: s, /V/F | standards: s, /V/F | (/V/F) A over B |\n|---|---|---|---:|---:|---:|---:|');
for (const tag of FREE){
  const X = flat(load(OUT, tag));
  for (const [name, get] of lengthsOf(tag)) PK.forEach((pk, k)=>{
    const v = s => X.filter(x=> serOf(x) === s && ok(x, k)).map(x=> get(x.w.p, strideOf(x.w)*k)), r = s => med(v(s))/VF(s);
    console.log(`| ${tag} | ${pk} | ${name} | ${e(med(v(0)), 3)}, ${e(r(0))} | ${e(med(v(1)), 3)}, ${e(r(1))} | ${k < 2 ? `${e(med(v(2)), 3)}, ${e(r(2))}` : '—'} | ${e(r(0)/r(1), 3)} |`);
  });
}

if (HELD.length){
  console.log('\n## (b) A time scale held at V/F against the same model free, by series\n');
  console.log('| held | free | series | χ²ᵣ: held, free (median) | cost above the free fit: median (fits > 1) | H₂: ΔA median %, \\|Δ\\|/sd median | O₂ | held length / V/F: H₂, O₂ | evaluations × |\n|---|---|---|---:|---:|---:|---:|---:|---:|');
  for (const [f, h] of HELD){
    const F = flat(load(OUT, f)), H = flat(load(OUT, h)), slot = /vfS4/.test(h) ? 4 : /vfS3/.test(h) ? 3 : 5, vf14 = /vf14/.test(h);
    SER.forEach((s, si)=>{
      const I = F.map((_, i)=> i).filter(i=> serOf(F[i]) === si && F[i].w && F[i].w.p && H[i].w && H[i].w.p);
      const dA = k =>{ const J = I.filter(i=> ok(F[i], k)), r = J.map(i=> 100*(H[i].w.peaks[k].area/F[i].w.peaks[k].area - 1)), z = J.map(i=> Math.abs(H[i].w.peaks[k].area - F[i].w.peaks[k].area)/F[i].w.peaks[k].sd); return `${e(med(r), 3)} %, ${e(med(z))}`; };
      const held = k => med(I.filter(i=> ok(H[i], k)).map(i=>{ const w = H[i].w, o = strideOf(w)*k; return Math.exp(w.p[o + 2] + w.p[o + slot])/(vf14 ? 60*0.25/14 : VF(si)); }));
      const dc = I.map(i=> H[i].w.cost - F[i].w.cost), ev = I.reduce((q, i)=> q + H[i].w.nfevTotal, 0)/I.reduce((q, i)=> q + F[i].w.nfevTotal, 0);
      console.log(`| ${h} | ${f} | ${s} | ${e(med(I.map(i=> H[i].w.chi2r)), 3)}, ${e(med(I.map(i=> F[i].w.chi2r)), 3)} | ${e(med(dc), 1)} (${dc.filter(v=> v > 1).length} of ${I.length}) | ${dA(0)} | ${dA(1)} | ${e(held(0), 3)}, ${e(held(1), 3)} | ×${e(ev)} |`);
    });
  }
}

console.log('\n## (d) O₂\'s τ1 / V/F against what it may trade with: Spearman ρ (B\'s runs; the O₂ standards)\n');
console.log('| model | set | n | τ1/V/F median | ρ with O₂\'s area | the step\'s height | S310\'s area | S310\'s τ1 | O₂\'s w2 | O₂\'s σ |\n|---|---|---:|---:|---:|---:|---:|---:|---:|---:|');
for (const tag of FREE){
  const X = flat(load(OUT, tag));
  for (const si of [1, 2]){
    const Y = X.filter(x=> serOf(x) === si && ok(x, 1)), t1 = Y.map(x=>{ const o = strideOf(x.w); return Math.exp(x.w.p[o + 2] + x.w.p[o + 5])/VF(si); });
    const col = f => e(rho(t1, Y.map(f)));
    console.log(`| ${tag} | ${SER[si]} | ${Y.length} | ${e(med(t1), 3)} | ${col(x=> x.w.peaks[1].area)} | ${col(x=> stepH(x.w))} | ${col(x=> x.w.peaks[2].area)} | ${col(x=>{ const o = 2*strideOf(x.w); return Math.exp(x.w.p[o + 2] + x.w.p[o + 5]); })} | ${col(x=> x.w.p[strideOf(x.w) + 7])} | ${col(x=> Math.exp(x.w.p[strideOf(x.w) + 2]))} |`);
  }
}
if (HELD.some(([, h])=> /vfT1/.test(h) && !/vf14/.test(h))){
  console.log('\n## (d) What moves when τ1 is held at V/F: the held fit less the free one, median (B\'s runs; the O₂ standards)\n');
  console.log('| held | set | O₂\'s σ (s) | O₂\'s pulse W or T (s) | O₂\'s w2 | the step\'s height | S310\'s area (% of O₂\'s) | H₂\'s σ (s) |\n|---|---|---:|---:|---:|---:|---:|---:|');
  for (const [f, h] of HELD.filter(([, h])=> /vfT1/.test(h) && !/vf14/.test(h))){
    const F = flat(load(OUT, f)), H = flat(load(OUT, h)), pulse = kindOf(f) !== 'mix';
    for (const si of [1, 2]){
      const I = F.map((_, i)=> i).filter(i=> serOf(F[i]) === si && ok(F[i], 1) && H[i].w && H[i].w.p);
      const d = g => e(med(I.map(i=> g(H[i].w) - g(F[i].w))), 3), sl = (w, k, j)=> Math.exp(w.p[strideOf(w)*k + 2] + (j ? w.p[strideOf(w)*k + j] : 0));
      console.log(`| ${h} | ${SER[si]} | ${d(w=> sl(w, 1, 0))} | ${pulse ? d(w=> sl(w, 1, 3)) : '—'} | ${d(w=> w.p[strideOf(w) + 7])} | ${d(stepH)} | ${e(med(I.map(i=> 100*(H[i].w.peaks[2].area - F[i].w.peaks[2].area)/F[i].w.peaks[1].area)), 3)} | ${d(w=> sl(w, 0, 0))} |`);
    }
  }
}

console.log('\n## (e) The baseline step\'s fitted time t0 (s) and height, by series: median [25 %, 75 %]; the files\' medians\' range\n');
console.log('| model | series | n | t0 | t0: files\' medians | height |\n|---|---|---:|---:|---:|---:|');
const q = (a, d)=>{ const s = a.filter(Number.isFinite).sort((u, v)=> u - v), at = p => s[Math.min(s.length - 1, Math.floor(p*s.length))]; return `${e(at(0.5), d)} [${e(at(0.25), d)}, ${e(at(0.75), d)}]`; };
for (const tag of FREE){
  const X = flat(load(OUT, tag)).filter(x=> x.w && x.w.p);
  SER.forEach((s, si)=>{
    const Y = X.filter(x=> serOf(x) === si), t0 = x => x.w.p[strideOf(x.w)*x.w.peaks.length + 1];
    const fm = [...new Set(Y.map(x=> x.file))].map(f=> med(Y.filter(x=> x.file === f).map(t0)));
    console.log(`| ${tag} | ${s} | ${Y.length} | ${q(Y.map(t0), 2)} | ${e(Math.min(...fm), 2)}–${e(Math.max(...fm), 2)} | ${q(Y.map(x=> stepH(x.w)), 1)} |`);
  });
}
