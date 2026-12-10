/* The trade-off in theory: an unconstrained estimate A ~ N(mu, 1), mu ≥ 0, and each
   non-negative estimator's bias, RMSE and interval coverage against mu; the ramp with the
   smallest largest |bias| over mu in [0, 6] (minimax), searched on a grid. No data. */
import { EST, theory } from './estimators.mjs';
const MU = [0, 0.5, 1, 1.5, 2, 3, 5];
const maxAbsBias = f =>{ let m = 0; for (let mu = 0; mu <= 6; mu += 0.1) m = Math.max(m, Math.abs(theory(f, mu).bias)); return m; };
let best = null;
for (let a = 0; a <= 2.5; a += 0.05) for (let b = a; b <= a + 3; b += 0.05){
  const m = maxAbsBias(EST.ramp(a, b));
  if (!best || m < best.m) best = { a: +a.toFixed(2), b: +b.toFixed(2), m };
}
const rows = [['unconstrained (today)', (A, s)=> ({ v: A, lo: A - 1.96*s, hi: A + 1.96*s })], ['clip = NNLS', EST.clip], ['threshold 1.645σ', EST.thresh(1.645)], ['threshold 1.2σ', EST.thresh(1.2)],
  ['threshold 3.29σ', EST.thresh(3.29)], ['Bayes flat, mean', EST.bayesMean], ['Bayes flat, median', EST.bayesMedian], [`minimax ramp ${best.a}σ→${best.b}σ`, EST.ramp(best.a, best.b)]];
console.log(`| estimator (σ = 1) | ${MU.map(m=> `bias @${m}`).join(' | ')} | max |bias| | RMSE @0 | RMSE @1 | RMSE @2 | coverage @0 | @1 | @2 |`);
console.log(`|---|${MU.map(()=> '---:').join('|')}|---:|---:|---:|---:|---:|---:|---:|`);
for (const [name, f] of rows){
  const th = MU.map(m=> theory(f, m));
  const r = m => theory(f, m);
  console.log(`| ${name} | ${th.map(x=> x.bias.toFixed(3)).join(' | ')} | ${maxAbsBias(f).toFixed(3)} | ${r(0).rmse.toFixed(2)} | ${r(1).rmse.toFixed(2)} | ${r(2).rmse.toFixed(2)} | ${(100*r(0).cov).toFixed(0)} % | ${(100*r(1).cov).toFixed(0)} % | ${(100*r(2).cov).toFixed(0)} % |`);
}
