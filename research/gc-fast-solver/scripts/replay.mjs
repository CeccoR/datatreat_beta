/* The solver's variants on the same least-squares problems (capture.mjs's), timed and compared with
   the first spec's (the reference, R):
     node replay.mjs OUT --specs="R;R,jac;R,more" [--rounds=3] [--problems=problems] [--only=noise]
   ('R' in a spec: engine.mjs's R_SPEC.) In each round every problem goes through every engine in
   turn, the order rotated with the problem and the round; a round's ratio is an engine's time over
   the reference's in that round, the median over the rounds kept with its range. Every engine's
   results (cost, parameters, areas, sd, points left out, evaluations: numbers only) are kept in
   OUT/res/<spec>.bin; the best known minimum of a problem is the lowest cost any kept run reached on
   the same points. Against the reference, by problem:
   - the same doubles (cost and every parameter by Object.is), the same points fitted;
   - the cost lower / higher by > 1 (cost = ½χ², in noise units: 1 is the twins' threshold of
     gc-starts' free.mjs), and by > 1e-6 relative ('moved'); Σ Δcost;
   - an area read (a free fit's H₂, O₂; a noise fit's absent gas) moved by ≥ 1 sd (the reference's);
   - more than 1 above the best known minimum; the evaluations (total ×); the passes that ended at
     their cap of evaluations (scipy's status 0: the robust pass's, the least-squares pass's); failures.
   Prints aggregates only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { engine, R_SPEC } from './engine.mjs';
import { arg } from '../../gc-p2d-speed/scripts/jobs.mjs';

const [OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
const specs = arg('specs', 'R').split(';').map(s=> s.replace(/^R(?=,|$)/, R_SPEC)), rounds = Number(arg('rounds', 3));
const only = arg('only', ''), all = v8.deserialize(fs.readFileSync(path.join(OUT, `${arg('problems', 'problems')}.bin`)));
const probs = all.filter(p=> !only || p.ctx === only);
const engines = [];
for (const s of specs) engines.push(await engine(s, path.join(OUT, 'engines')));
const nameOf = s => s.replace(R_SPEC, 'R');
// a problem's fit as the engine runs it: the captured method's (its split ratio), the engine's own options besides
const fitOf = (en, p)=>{ const x = { ...p.fit.x }; for (const [k, v] of Object.entries(en.method.fit.x)) if (k !== 'vf') x[k] = v; for (const k of ['solver', 'tolRobust', 'robustNfev']) if (!(k in en.method.fit.x)) delete x[k]; return { ...p.fit, x }; };
const GAS = { h2: 0, o2: 1 };
function one(en, p){
  en.E.FIT_STATS.ctx = p.ctx;
  const t0 = performance.now();
  try {
    const r = en.E.fitPeaks(p.t, p.y, p.win, fitOf(en, p), p.start), ms = performance.now() - t0;
    return { ms, cost: r.cost, p: Float64Array.from(r.p), areas: r.areas, sd: r.sd, key: JSON.stringify([r.spikes, r.excluded]), nfev: r.nfevTotal, chi2r: r.chi2r, status: r.status, rs: r.diag ? r.diag.robustStatus : null };
  } catch(e){ return { ms: performance.now() - t0, err: String(e.message || e) }; }
}
const res = engines.map(()=> probs.map(()=> null)), ms = engines.map(()=> []);
for (let r = 0; r < rounds; r++){
  const t = engines.map(()=> 0);
  probs.forEach((p, i)=>{ for (let q = 0; q < engines.length; q++){
    const k = (q + r + i) % engines.length, o = one(engines[k], p);
    t[k] += o.ms;
    if (!res[k][i]) res[k][i] = o;
  } });
  engines.forEach((_, k)=> ms[k].push(t[k]));
}
// kept, and the best known from every kept run (problems by index: the same problems file)
const RES = path.join(OUT, 'res'), tagOf = s => `${arg('problems', 'problems')}${only ? `-${only}` : ''}--${s.replace(/[^\w.,-]/g, '_')}`;
fs.mkdirSync(RES, { recursive: true });
engines.forEach((en, k)=> fs.writeFileSync(path.join(RES, `${tagOf(nameOf(en.spec))}.bin`), v8.serialize(res[k].map(o=> o && { ...o, ms: undefined }))));
const best = probs.map(()=> new Map());
for (const f of fs.readdirSync(RES).filter(f=> f.startsWith(`${tagOf('')}`))) v8.deserialize(fs.readFileSync(path.join(RES, f))).forEach((o, i)=>{
  if (o && !o.err && !(best[i].get(o.key) <= o.cost)) best[i].set(o.key, o.cost);
});
const read = p => p.ctx === 'noise' ? [p.win.peaks.findIndex(pk=> pk.gas === p.absent)] : p.ctx === 'free' ? Object.values(GAS) : [];
const med = a => a.slice().sort((x, y)=> x - y)[a.length >> 1], f3 = v => v.toFixed(3);
console.log(`${probs.length} problems${only ? ` (${only})` : ''}, ${rounds} rounds interleaved\n`);
console.log('| engine | time × [min, max] | same doubles | same points | cost lower / higher by > 1 (Σ Δcost) | moved (> 1e-6 rel.) | areas read moved ≥ 1 sd | > 1 above the best known | evaluations × | passes at their cap: robust, least squares | failed |');
console.log('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
engines.forEach((en, k)=>{
  const x = ms[k].map((v, r)=> v/ms[0][r]), A = res[0], B = res[k];
  let same = 0, pts = 0, lo = 0, hi = 0, sum = 0, mv = 0, dz = 0, above = 0, fail = 0, ev = 0, ev0 = 0, capR = 0, capL = 0;
  probs.forEach((p, i)=>{
    const a = A[i], b = B[i];
    if (!b || b.err){ fail++; return; }
    if (b.cost - best[i].get(b.key) > 1) above++;
    if (b.rs === 0) capR++; if (b.status === 0) capL++;
    if (!a || a.err) return;
    ev += b.nfev; ev0 += a.nfev;
    if (Object.is(a.cost, b.cost) && a.p.every((v, j)=> Object.is(v, b.p[j]))) same++;
    if (a.key !== b.key) return;
    pts++;
    const d = b.cost - a.cost;
    if (d < -1) lo++; if (d > 1) hi++; sum += d;
    if (Math.abs(d) > 1e-6*a.cost) mv++;
    for (const j of read(p)) if (j >= 0 && a.sd[j] > 0 && Math.abs(b.areas[j] - a.areas[j]) >= a.sd[j]) dz++;
  });
  console.log(`| ${nameOf(en.spec)} | ×${f3(med(x))} [${f3(Math.min(...x))}, ${f3(Math.max(...x))}] | ${same} | ${pts} | ${lo} / ${hi} (${sum.toFixed(1)}) | ${mv} | ${dz} | ${above} | ×${f3(ev/ev0)} | ${capR}, ${capL} | ${fail} |`);
});
