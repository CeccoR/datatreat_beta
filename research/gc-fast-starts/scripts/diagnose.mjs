/* Where R's evaluations go, on the chromatograms gc-p2d-speed's jobs.mjs picks (2 a file, noise fits
   capped at 4 a gas):
     node diagnose.mjs DATA OUT [--per=2] [--split2=REGEX]
   - the noise fits made again from their own solution, in parts (engine.mjs's oracle): how many
     evaluations a perfect start would leave, and which part of the start costs them;
   - the χ²ᵣ > 4 restarts: how often, and by how much they win, by kind of fit;
   - the parameters' moves from the start to the solution (in x_scale units: median), by kind of fit
     and peak (a gas's peak, at least 20 × the noise in height, or a smaller one);
   - the share of R's time in windowProblem (the set-up: the noise, the spikes, the start) and in the
     analytic start.
   Prints counts and timings only. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { engine, REF } from './engine.mjs';
import { jobsOf, methodAt, arg } from '../../gc-p2d-speed/scripts/jobs.mjs';

const [DATA, OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--')), NP = 10;
const opts = { per: Number(arg('per', 2)), fits: 4, re2: new RegExp(arg('split2', '^$')) };
const med = a => a.slice().sort((x, y)=> x - y)[a.length >> 1], f1 = v => v.toFixed(1);
const runAll = (en, jobs)=>{
  const out = [];
  for (const j of jobs){ en.E.TRACE.length = 0; en.E.integrateChromatogram(j.t, j.y, methodAt(en, j.split), j.plan); for (const r of en.E.TRACE) out.push({ ...r, group: j.std ? 'standards' : 'runs' }); }
  return out;
};
const groups = rows => [...new Set(rows.map(r=> `${r.group}|${r.ctx}`))].map(key=> [key, rows.filter(r=> `${r.group}|${r.ctx}` === key)]);

// the oracle
const en = await engine(`${REF},trace,oracle`, path.join(OUT, 'engines')), jobs = jobsOf(DATA, en.E, opts), O = runAll(en, jobs);
console.log(`${jobs.length} chromatograms\n\n## The noise fits from their own solution\n\n| group, start | fits | nfev a fit | robust pass | at its cap | least squares | restarted |\n|---|---:|---:|---:|---:|---:|---:|`);
for (const [key, R] of groups(O.filter(r=> r.ctx === 'noise' || r.ctx.startsWith('oracle')))){
  const m = k => f1(R.reduce((s, r)=> s + (r[k] || 0), 0)/R.length);
  console.log(`| ${key.replace('|', ', ')} | ${R.length} | ${m('nfev')} | ${m('rob')} | ${R.filter(r=> r.robSt === 0).length} | ${m('first')} | ${R.filter(r=> r.restarted).length} |`);
}
// the restarts and the moves (R's own fits)
const T = O.filter(r=> !r.ctx.startsWith('oracle'));
console.log('\n## The χ²ᵣ > 4 restarts\n\n| group, fits | fits | restarted | won by > 1 in cost | by > 0.01 | lost (restart higher by > 1) | Δcost of a win: median |\n|---|---:|---:|---:|---:|---:|---:|');
for (const [key, R] of groups(T)){
  const rs = R.filter(r=> r.restarted && !r.rebound), d = rs.map(r=> r.restartCost - r.firstCost);
  console.log(`| ${key.replace('|', ', ')} | ${R.length} | ${rs.length} | ${d.filter(x=> x < -1).length} | ${d.filter(x=> x < -0.01).length} | ${d.filter(x=> x > 1).length} | ${d.some(x=> x < -0.01) ? f1(med(d.filter(x=> x < -0.01))) : '—'} |`);
}
const NAMES = ['A', 'μ', 'ln σ', 'ln W/σ', 'u', 'lr1', 'lr2', 'w2', 'q0'];
console.log(`\n## The moves from the start, x_scale units (median)\n\n| group, fits, peak | n | ${NAMES.join(' | ')} |\n|---|---:|${NAMES.map(()=> '---:').join('|')}|`);
for (const [key, R] of groups(T)){
  const rows = {};
  for (const r of R) r.gases.forEach((gas, k)=>{
    const big = Math.abs(r.p[NP*k]) >= 20*r.noise*Math.exp(r.p[NP*k + 2])*Math.sqrt(2*Math.PI), lab = `${gas || 'S310'}${big ? '' : ' (< 20 × the noise)'}`;
    (rows[lab] ||= []).push(NAMES.map((_, i)=> Math.abs(r.p[NP*k + i] - r.x0[NP*k + i])/r.sc[NP*k + i]));
  });
  for (const [lab, v] of Object.entries(rows)) console.log(`| ${key.replace('|', ', ')}, ${lab} | ${v.length} | ${NAMES.map((_, i)=> med(v.map(x=> x[i])).toFixed(2)).join(' | ')} |`);
}
// the set-up's share: windowProblem and analyticStart timed (R's engine, their calls wrapped)
const base = await engine(REF, path.join(OUT, 'engines'));
let src = fs.readFileSync(fileURLToPath(base.url), 'utf8');
src = src.replace('export function windowProblem(t, y, win, fit, excluded = [], pStart = null){', `export const TM = { wp: 0, nwp: 0, cs: 0, ncs: 0 };
export function windowProblem(...a){ const t0 = performance.now(), r = windowProblemRaw(...a); TM.wp += performance.now() - t0; TM.nwp++; return r; }
function windowProblemRaw(t, y, win, fit, excluded = [], pStart = null){`).replace('export function analyticStart(p0, tw, yw, tc, noise, peaks, stepsC, nb, fit, S, kinds){', `export function analyticStart(...a){ const t0 = performance.now(), r = analyticStartRaw(...a); TM.cs += performance.now() - t0; TM.ncs++; return r; }
function analyticStartRaw(p0, tw, yw, tc, noise, peaks, stepsC, nb, fit, S, kinds){`);
const file = path.join(OUT, 'engines', 'diagnose-setup.mjs');
fs.writeFileSync(file, src);
const E = await import(pathToFileURL(file).href);
for (const j of jobs) E.integrateChromatogram(j.t, j.y, methodAt(base, j.split), j.plan);
for (const k of Object.keys(E.TM)) E.TM[k] = 0;
const t0 = performance.now();
for (const j of jobs) E.integrateChromatogram(j.t, j.y, methodAt(base, j.split), j.plan);
const ms = performance.now() - t0, { TM } = E;
console.log(`\n## The set-up\n\nR: ${f1(ms)} ms; windowProblem ${TM.nwp} calls, ${(100*TM.wp/ms).toFixed(2)} % of the time (${(1000*TM.wp/TM.nwp).toFixed(0)} µs each); the analytic start ${TM.ncs} calls, ${(100*TM.cs/ms).toFixed(2)} % (${(1000*TM.cs/TM.ncs).toFixed(0)} µs each)`);
