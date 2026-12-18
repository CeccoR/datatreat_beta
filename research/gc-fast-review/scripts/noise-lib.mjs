/* What this review's noise-*.mjs scripts share (gc-fast-review, noise.md).
   - A chromatogram's noise areas of a gas in a result.
   - The estimators: decideSeries's T (the k-th largest, k = ⌊(N + 1)/20⌋) and U (gc-fast's
     verdictTU), and the Harrell–Davis 95th percentile (every order statistic weighed: a smooth
     estimator, whose paired ratio a systematic shift moves and the order statistic's discreteness
     does not), its weights cached by N.
   - A two-sided exact sign test, a bootstrap's 95 % points.
   - This review's gzipped v8 files in OUT. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import zlib from 'node:zlib';
import { fin, verdictTU } from '../../gc-fast/scripts/lib.mjs';

export const GN = { h2: 'H₂', o2: 'O₂' };
// a chromatogram's noise areas of gas g in a result (gc-fast's full part), [] where none
export const noiseOf = (r, g)=> (r && r.gases && r.gases[g] && r.gases[g].noise) || [];

// ln Γ (Stirling after the recurrence to x ≥ 7) and the regularised incomplete beta I_x(a, b) (a continued fraction)
function lnGamma(x){
  let s = 0, v = x;
  while (v < 7){ s -= Math.log(v); v++; }
  const z = 1/(v*v);
  return s + (v - 0.5)*Math.log(v) - v + 0.5*Math.log(2*Math.PI) + (1/12 - z*(1/360 - z*(1/1260 - z/1680)))/v;
}
function betacf(a, b, x){
  const tiny = v => Math.abs(v) < 1e-300 ? 1e-300 : v;
  let c = 1, d = 1/tiny(1 - (a + b)*x/(a + 1)), h = d;
  for (let k = 1; k <= 400; k++){
    const k2 = 2*k, a1 = k*(b - k)*x/((a + k2 - 1)*(a + k2)), a2 = -(a + k)*(a + b + k)*x/((a + k2)*(a + k2 + 1));
    d = 1/tiny(1 + a1*d); c = tiny(1 + a1/c); h *= d*c;
    d = 1/tiny(1 + a2*d); c = tiny(1 + a2/c);
    const del = d*c;
    h *= del;
    if (Math.abs(del - 1) < 1e-14) break;
  }
  return h;
}
function ibeta(x, a, b){
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a*Math.log(x) + b*Math.log(1 - x));
  return x < (a + 1)/(a + b + 2) ? bt*betacf(a, b, x)/a : 1 - bt*betacf(b, a, 1 - x)/b;
}
const HDW = new Map();
// the Harrell–Davis estimate of the p-quantile of the finite values of a
export function hdq(a, p = 0.95){
  const s = a.filter(fin).sort((x, y)=> x - y), n = s.length;
  if (!n) return NaN;
  const key = `${n}|${p}`;
  if (!HDW.has(key)){
    const w = new Float64Array(n);
    let prev = 0;
    for (let i = 1; i <= n; i++){ const c = ibeta(i/n, p*(n + 1), (1 - p)*(n + 1)); w[i - 1] = c - prev; prev = c; }
    HDW.set(key, w);
  }
  const w = HDW.get(key);
  let q = 0;
  for (let i = 0; i < n; i++) q += w[i]*s[i];
  return q;
}
export const T = a => verdictTU(a).T;
export const U = a => verdictTU(a).U;
// the k decideSeries reads T at, for N areas
export const kOf = N => Math.max(1, Math.floor((N + 1)/20));

// two-sided exact sign test: k of n on one side, at ½
export function signP2(k, n){
  if (!n) return 1;
  const lo = Math.min(k, n - k);
  let p = 0;
  for (let i = 0; i <= lo; i++){ let c = 1; for (let u = 0; u < i; u++) c *= (n - u)/(u + 1); p += c/2**n; }
  return Math.min(1, 2*p);
}
// the 2.5 and 97.5 % points of a bootstrap's values
export const ci95 = (v, quant)=> [quant(v, 0.025), quant(v, 0.975)];

export const saveGz = (OUT, name, obj)=>{ fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(path.join(OUT, `${name}.bin.gz`), zlib.gzipSync(v8.serialize(obj))); };
export const loadGz = (OUT, name)=> v8.deserialize(zlib.gunzipSync(fs.readFileSync(path.join(OUT, `${name}.bin.gz`))));
