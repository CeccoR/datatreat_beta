/* The analytic start's class for the physical shape (gc-starts' family.mjs, its rule, on these kinds; no data):
   the unit shape (σ = 1; 'chain' W/σ 8, where the cut leaves room for the asymmetry, 'chainE' the cut away, 'chain2' its second decay b/σ at 1; c/σ and w at their priors' means) over
   lr1 = ln(τ/σ) from ln 0.35 up to ln 3 or to where the asymmetry stops growing (the cut then flattens the pulse), described as the start describes a peak (csDescribe): the asymmetry
   a = ln(R10/L10), and lr1, ln(W50/σ), the apex's offset (ta − μ)/σ and ln(H·σ/A), each a polynomial of
   degree 4 in a. Prints csMapsChain for phys.part.js (--check: the part's against these).
     node family.mjs OUT [--check] */
import path from 'node:path';
import { engine } from './engine.mjs';

const OUT = process.argv[2];
if (!OUT){ console.error('node family.mjs OUT [--check]'); process.exit(1); }
const { E } = await engine('chain', path.join(OUT, 'engines'));
const DEG = 4, NL = 81, LO = Math.log(0.35), HI = Math.log(3), fine = Float64Array.from({ length: 7201 }, (_, i)=> -12 + 0.005*i);
const argmax = F =>{ let ia = 0; for (let j = 1; j < F.length; j++) if (F[j] > F[ia]) ia = j; return ia; };
const horner = (c, a)=>{ let v = 0; for (let i = c.length - 1; i >= 0; i--) v = v*a + c[i]; return v; };
function polyfit(x, y){
  const k = DEG + 1, A = Array.from({ length: k }, ()=> new Float64Array(k + 1));
  x.forEach((v, i)=>{ const pw = Array.from({ length: k }, (_, j)=> v**j); for (let u = 0; u < k; u++){ A[u][k] += pw[u]*y[i]; for (let w = 0; w < k; w++) A[u][w] += pw[u]*pw[w]; } });
  for (let c = 0; c < k; c++) for (let r = c + 1; r < k; r++){ const m = A[r][c]/A[c][c]; for (let w = c; w <= k; w++) A[r][w] -= m*A[c][w]; }
  const out = new Array(k);
  for (let c = k - 1; c >= 0; c--){ let s = A[c][k]; for (let w = c + 1; w < k; w++) s -= A[c][w]*out[w]; out[c] = s/A[c][c]; }
  return out;
}
const round = v => Number(v.toPrecision(8)), maps = {}, worst = {};
for (const kind of ['chain', 'chainE', 'chain2']){
  const K = E.csKind(kind), s3 = kind === 'chain' ? Math.log(8) : kind === 'chain2' ? 0 : K.start[1], [lr2, w2] = [K.pm[4], K.pm[5]];
  const all = Array.from({ length: NL }, (_, i)=>{
    const lr1 = LO + (HI - LO)*i/(NL - 1), F = E.csUnit(fine, kind, s3, 0, lr1, lr2, w2), d = E.csDescribe(fine, F, argmax(F));
    return { lr1, a: Math.log(d.R10/d.L10), s: Math.log(d.L50 + d.R50), o: d.ta, h: Math.log(d.H) };
  });
  const top = all.findIndex((r, i)=> i && r.a <= all[i - 1].a), rows = top < 0 ? all : all.slice(0, top);
  const a = rows.map(r=> r.a), fitOf = key =>{ const cf = polyfit(a, rows.map(r=> r[key])).map(round); worst[`${kind}.${key}`] = Math.max(...rows.map(r=> Math.abs(horner(cf, r.a) - r[key]))); return cf; };
  maps[kind] = { s3: round(s3), s4: 0, lr2: round(lr2), w2, lo: round(a[0]), hi: round(a[a.length - 1]), lr1: fitOf('lr1'), s: fitOf('s'), o: fitOf('o'), h: fitOf('h') };
}
console.log(`const csMapsChain = ${JSON.stringify(maps).replace(/"(\w+)":/g, '$1: ').replace(/,(?=\w+: )/g, ', ')};\n`);
console.log('| relation | largest error on its curve |\n|---|---:|');
for (const [k, v] of Object.entries(worst)) console.log(`| ${k} | ${v.toExponential(1)} |`);
if (process.argv.includes('--check')){
  const part = E.csMaps(), diff = (x, y)=> typeof x === 'number' ? Math.abs(x - y) : Array.isArray(x) ? Math.max(...x.map((v, i)=> diff(v, y[i]))) : Math.max(...Object.keys(x).map(k=> diff(x[k], y[k])));
  const d = Math.max(...Object.keys(maps).map(k=> part[k] ? diff(maps[k], part[k]) : Infinity));
  console.log(`\n--check: the part's classes ${d === 0 ? 'are these to the digit' : `differ by ${d}`}`);
  if (d !== 0) process.exit(1);
}
