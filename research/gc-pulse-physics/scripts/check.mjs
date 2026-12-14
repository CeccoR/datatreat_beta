/* The physical shapes checked on synthetic parameters (no data): their analytic derivatives against central
   differences (each column's largest error over its own scale), their area (1), and the chain's limit W → ∞,
   w = 0 against the engine's EMG. The cases include decays that meet (nudged apart in the shapes).
     node check.mjs OUT          (OUT: a folder for the engine's file) */
import path from 'node:path';
import { engine } from './engine.mjs';

const OUT = process.argv[2];
if (!OUT){ console.error('node check.mjs OUT'); process.exit(1); }
const { E } = await engine('chain', path.join(OUT, 'engines'));
const n = 6001, t = Float64Array.from({ length: n }, (_, i)=> -10 + 0.005*i), NP = 8;
// [kind, σ, slot 3 (chain: ln W/σ; chain2: ln b/σ), slot 4, ln τ/σ, ln c/σ, w]
const cases = [['chain', 0.5, Math.log(4), 0, 0, Math.log(5), 0.07], ['chain', 0.3, Math.log(2), 0, Math.log(1.8), Math.log(8), 0.12], ['chain', 0.6, Math.log(12), 0, Math.log(0.6), Math.log(3), 0.02],
  ['chain', 0.45, Math.log(1.5), 0, Math.log(1.2), Math.log(1.2005), 0.1], ['chain', 0.4, 8, 0, Math.log(1.3), Math.log(6), 0],
  ['chain2', 0.5, Math.log(0.8), 0, 0, Math.log(5), 0.07], ['chain2', 0.3, Math.log(1.9), 0, Math.log(1.8), Math.log(8), 0.12], ['chain2', 0.45, Math.log(1.2003), 0, Math.log(1.2), Math.log(4), 0.1]];
let worst = 0;
for (const [kind, s, s3, s4, lr1, lr2, w] of cases){
  const shape = (F, D, t, n, p)=> (kind === 'chain' ? E.chainShape : E.chain2Shape)(F, D, t, n, p, 0);
  const p = Float64Array.from([1, 0.3, Math.log(s), s3, s4, lr1, lr2, w]), F = new Float64Array(n), D = Array.from({ length: NP }, ()=> new Float64Array(n));
  shape(F, D, t, n, p);
  const area = F.reduce((q, v)=> q + v*0.005, 0), errs = [];
  for (let j = 1; j < NP; j++){
    if (j === 4) continue;
    const h = 1e-6, pp = Float64Array.from(p), pm = Float64Array.from(p), Fp = new Float64Array(n), Fm = new Float64Array(n);
    pp[j] += h; pm[j] -= h; shape(Fp, null, t, n, pp); shape(Fm, null, t, n, pm);
    const sc = Math.max(...D[j].map(Math.abs), 1e-12), e = Math.max(...Fp.map((v, i)=> Math.abs((v - Fm[i])/(2*h) - D[j][i])))/sc;
    errs.push(e); worst = Math.max(worst, e);
  }
  console.log(`${kind}: σ ${s}, slot 3 ${Math.exp(s3).toFixed(4)} σ, τ/σ ${Math.exp(lr1).toFixed(2)}, c/σ ${Math.exp(lr2).toFixed(4)}, w ${w}: area ${area.toFixed(9)}, derivatives' largest error ${errs.map(v=> v.toExponential(1)).join(' ')}`);
}
// the limit: W → ∞, w = 0 is the EMG
const p = Float64Array.from([1, 0.3, Math.log(0.5), 8, 0, Math.log(1.2), Math.log(5), 0]), F = new Float64Array(n);
E.chainShape(F, null, t, n, p, 0);
const G = E.emg(t, 0.3, 0.5, 0.6);
console.log(`W/σ e^8, w 0 against the EMG (σ 0.5, τ 0.6): largest difference ${Math.max(...F.map((v, i)=> Math.abs(v - G[i]))).toExponential(1)}; worst derivative error ${worst.toExponential(1)}`);
