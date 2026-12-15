/* What each kind of fit costs and where its evaluations go, and each variant's fits against the
   first spec's, paired one to one (the same calls in the same order: the same chromatograms, noise
   pieces and refits), on the chromatograms gc-p2d-speed's jobs.mjs picks:
     node trace.mjs DATA OUT --specs="A;B" [--per=2] [--fits=4] [--split2=REGEX]
   By group (run files, standards) and caller (free, noise, held): the fits, their evaluations, the
   robust pass at its cap, the χ²ᵣ restarts and how often they win, S310's rebounds; then for each
   variant: the evaluations' ratio, and the paired costs (fits paired by chromatogram, caller and order) (lower / higher than the first's by > 1, Σ of
   the differences) and areas (moved by > 0.1 and > 1 of the first's sd). Prints counts only. */
import path from 'node:path';
import { engine } from './engine.mjs';
import { jobsOf, methodAt, arg } from '../../gc-p2d-speed/scripts/jobs.mjs';

const [DATA, OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const specs = arg('specs', '').split(';');
const engines = [];
for (const s of specs) engines.push(await engine(`${s},trace`, path.join(OUT, 'engines')));
const jobs = jobsOf(DATA, engines[0].E, { per: Number(arg('per', 2)), fits: Number(arg('fits', 4)), re2: new RegExp(arg('split2', '^$')) });
const traces = engines.map(en =>{
  const out = [];
  jobs.forEach((j, q)=>{
    en.E.TRACE.length = 0;
    en.E.integrateChromatogram(j.t, j.y, methodAt(en, j.split), j.plan);
    const seen = {};
    for (const r of en.E.TRACE){ seen[r.ctx] = (seen[r.ctx] || 0) + 1; out.push({ ...r, group: j.std ? 'standards' : 'runs', id: `${q}|${r.ctx}|${seen[r.ctx]}` }); }
  });
  return out;
});
const f1 = v => v.toFixed(1), pc = (a, b)=> b ? `${(100*a/b).toFixed(1)} %` : '—';
const keys = [...new Set(traces[0].map(r=> `${r.group}|${r.ctx}`))];
console.log(`${jobs.length} chromatograms (${arg('per', 2)} a file, noise fits capped at ${arg('fits', 4)} a gas)\n`);
console.log(`## ${specs[0]}\n\n| group, fits | n | nfev a fit | robust at its cap | restarted | restart won | rebound |\n|---|---:|---:|---:|---:|---:|---:|`);
for (const key of keys){
  const R = traces[0].filter(r=> `${r.group}|${r.ctx}` === key), n = R.length, rs = R.filter(r=> r.restarted);
  console.log(`| ${key.replace('|', ', ')} | ${n} | ${f1(R.reduce((s, r)=> s + r.nfev, 0)/n)} | ${pc(R.filter(r=> r.robSt === 0).length, n)} | ${pc(rs.length, n)} | ${pc(rs.filter(r=> r.won).length, rs.length)} | ${pc(R.filter(r=> r.rebound).length, n)} |`);
}
for (let v = 1; v < engines.length; v++){
  console.log(`\n## ${specs[v]} against the first\n`);
  const byId = new Map(traces[v].map(r=> [r.id, r]));
  console.log('| group, fits | nfev × | restarted | rebound | cost lower by > 1 | higher by > 1 | Σ Δcost | an area moved > 0.1 sd | > 1 sd |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const key of keys){
    const A = traces[0].filter(r=> `${r.group}|${r.ctx}` === key && byId.has(r.id)), B = A.map(r=> byId.get(r.id));
    const dc = B.map((b, i)=> b.cost - A[i].cost), moved = th => B.filter((b, i)=> b.areas.some((x, k)=> Math.abs(x - A[i].areas[k]) > th*(Number.isFinite(A[i].sd[k]) ? A[i].sd[k] : A[i].noise))).length;
    const nf = q => q.reduce((s, r)=> s + r.nfev, 0);
    console.log(`| ${key.replace('|', ', ')} | ${(nf(B)/nf(A)).toFixed(3)} | ${B.filter(r=> r.restarted).length} (${A.filter(r=> r.restarted).length}) | ${B.filter(r=> r.rebound).length} (${A.filter(r=> r.rebound).length}) | ${dc.filter(d=> d < -1).length} | ${dc.filter(d=> d > 1).length} | ${f1(dc.reduce((s, d)=> s + d, 0))} | ${moved(0.1)} | ${moved(1)} |`);
  }
}
