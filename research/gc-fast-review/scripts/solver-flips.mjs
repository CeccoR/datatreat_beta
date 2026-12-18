/* The noise fits of R under its free fit's endpoint perturbed in its last digits (gc-fast's
   nullfe.mjs), on the chromatograms whose thresholds are on their own (the hp standards: 19 noise
   fits a gas, T their largest), and the swaps of solver and background behind H's (d):
     node solver-flips.mjs DATA OUT SAVE [--plans=seeds|bg] [--K=40] [--exp=12] [--h=TAG]
   OUT: gc-fast's runs (R's full, hp and twin parts, its nulls', H's full part, TAG); SAVE: a file
   outside the repository. In one process, one thread, each chromatogram is integrated as R's
   full run has it (its file's noise plan, R's method) by:
     R       nullfe's engine with no perturbation (R to the bit: checked against R's run);
     R|H     R's solver on H's free fit (H's stored vector: the background H's noise fits read);
     H       H's solver on its own free fit (checked against H's run);
   and with --plans=seeds (the default)
     fe±     the free fit's vector × (1 ± 10^−exp), every slot alike; s1 … sK a seeded sign a slot;
     H|R     H's solver (gc-fast-solver's engine, H's spec) on R's free fit;
   or with --plans=bg, R's solver on the free fit R itself reached under each perturbation of the
   gate (R|twin-scale … R|twin-nudge5: R's twins; R|R-n7, R|R-nM, R|R-sc: its nulls' free fits),
   where it holds the same points: R's own endpoints, as valid as R's.
   Saves { items, runs: { name: [{ h2: noise areas, o2: … }] } } to SAVE (the user's data, results
   of them: keep it out of the repository); prints, by chromatogram and gas, how many noise fits
   each perturbation moves by > 0.1 and > 1 of the pool's RMS, and how often each noise fit is
   moved by > 1 RMS over the seeded perturbations: counts only. */
import fs from 'node:fs';
import path from 'node:path';
import v8 from 'node:v8';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { arg, positional, loadFiles, load, itemKey, jobsOf, R_SPEC, TWINS, GASES, rms, e } from '../../gc-fast/scripts/lib.mjs';
import { engine as nullFe, withFeHook } from '../../gc-fast/scripts/nullfe.mjs';
import { engine as solver } from '../../gc-fast-solver/scripts/engine.mjs';

const [DATA, OUT, SAVE] = positional(), BG = arg('plans', 'seeds') === 'bg', K = BG ? 0 : Number(arg('K', 40)), EXP = Number(arg('exp', 12)), HT = arg('h', 'S-cholFeqfbnoLastJsdChol');
if (!DATA || !OUT || !SAVE){ console.error('node solver-flips.mjs DATA OUT SAVE [--plans=seeds|bg] [--K=40] [--exp=12] [--h=TAG]'); process.exit(1); }
const H_SPEC = `${R_SPEC},cholF,eq,fb,noLastJ,sdChol`, dir = path.join(path.dirname(SAVE), 'engines');
fs.mkdirSync(dir, { recursive: true });
const files = loadFiles(DATA, OUT), R = load(OUT, 'R', 'full', 'f'), H = load(OUT, HT, 'full', 'f'), hp = load(OUT, 'R', 'hp', 'f');
// the hp standards (their own pools)
const items = hp.items.filter(it=> files[it.fi].std), qOf = it => R.items.findIndex(x=> itemKey(x) === itemKey(it));
const RN = await nullFe(R_SPEC, dir), hs = await solver(H_SPEC, dir);
// H's module with the hook
const hFile = path.join(dir, `h-${path.basename(fileURLToPath(hs.url))}`);
fs.writeFileSync(hFile, withFeHook(fs.readFileSync(fileURLToPath(hs.url), 'utf8')));
const HN = { ...hs, E: await import(pathToFileURL(hFile).href) };
// each item's job as R's full run has it (the file's noise plan), by engine
const JOBS = new Map(), jobOf = (en, u)=>{ if (!JOBS.has(en)) JOBS.set(en, jobsOf(en, files, items)); return JOBS.get(en)[u]; };
const freeP = (run, it)=> run.results[qOf(it)].windows[0].p;
// R's own other endpoints: its twins' free fits and its nulls' (null where the points differ from R's)
const samePts = (a, b)=> a && b && a.p && JSON.stringify([a.spikes, a.excluded]) === JSON.stringify([b.spikes, b.excluded]);
const OTHERS = BG ? [...TWINS.map(t=> [`R|twin-${t}`, load(OUT, 'R', `twin-${t}`, 'f').windows]), ...['R-n7', 'R-nM', 'R-sc'].map(n=> [`R|${n}`, load(OUT, n, 'full', 'f').results.map(r=> r.windows[0])])] : [];
const otherMap = wins => it =>{ const w = wins[qOf(it)], r0 = R.results[qOf(it)].windows[0]; return samePts(w, r0) ? r => ({ ...r, p: Array.from(w.p) }) : null; };
const perturb = (eps, seed)=> r =>{
  let s = seed >>> 0;
  const sign = ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s & 0x10000 ? 1 : -1; };
  return { ...r, p: Array.from(r.p, v=> v*(1 + (seed ? sign() : 1)*eps)) };
};
const eps = 10**-EXP, onP = run => it => r => ({ ...r, p: Array.from(freeP(run, it)) });
const plans = [['R', RN, null], ...(BG ? OTHERS.map(([n, w])=> [n, RN, otherMap(w)])
  : [[`fe+`, RN, perturb(eps, 0)], [`fe−`, RN, perturb(-eps, 0)], ...Array.from({ length: K }, (_, k)=> [`s${k + 1}`, RN, perturb(eps, k + 1)]), ['H|R', HN, onP(R)]]),
['R|H', RN, onP(H)], ['H', HN, null]];
const runs = {}, t0 = performance.now();
for (const [name, en, map] of plans){
  runs[name] = items.map((it, u)=>{
    const j = jobOf(en, u), m = map && name.includes('|') ? map(it) : map;
    if (map && !m) return null;
    en.E.NULL_FE.map = m;
    const res = en.E.integrateChromatogram(j.t, j.y, j.method, j.plan);
    en.E.NULL_FE.map = null;
    return Object.fromEntries(GASES.map(g=> [g, res.gases[g] && res.gases[g].noise ? Array.from(res.gases[g].noise) : []]));
  });
}
fs.writeFileSync(SAVE, v8.serialize({ items, exp: EXP, K, runs }));
// R and H reproduced (the stored runs' noise areas, to the bit)
const same = (name, run)=> items.every((it, u)=> GASES.every(g=>{ const a = run.results[qOf(it)].gases[g].noise || [], b = runs[name][u][g]; return a.length === b.length && a.every((v, i)=> Object.is(v, b[i])); }));
console.log(`${items.length} chromatograms (the hp standards), ${Object.keys(runs).length} integrations each, ${e((performance.now() - t0)/1000, 0)} s; R reproduced to the bit: ${same('R', R)}; H: ${same('H', H)}\n`);
const cols = Object.keys(runs).filter(n=> n !== 'R' && !/^s\d+$/.test(n));
console.log(`| chromatogram, gas | noise fits | moved by > 0.1 RMS (> 1 RMS) from R's: ${cols.join(' | ')}${K ? ` | s1…s${K}: median [max] | fits moved > 1 RMS by a seeded perturbation (how many of ${K})` : ''} |`);
console.log(`|---|---:|${cols.map(()=> '---:').join('|')}|${K ? '---:|---|' : ''}`);
items.forEach((it, u)=> GASES.forEach(g=>{
  const a = runs.R[u][g], s = rms(a);
  if (!a.length) return;
  const mv = name =>{ const b = runs[name][u] && runs[name][u][g]; return b ? [b.filter((v, i)=> Math.abs(v - a[i]) > 0.1*s).length, b.filter((v, i)=> Math.abs(v - a[i]) > s).length] : null; };
  const cell = name =>{ const v = mv(name); return v ? `${v[0]} (${v[1]})` : '—'; }, seeds = Array.from({ length: K }, (_, k)=> mv(`s${k + 1}`));
  const sorted = seeds.map(v=> v[0]).sort((x, y)=> x - y), big = a.map((v, i)=> seeds.filter((_, k)=> Math.abs(runs[`s${k + 1}`][u][g][i] - v) > s).length);
  console.log(`| ${files[it.fi].name.slice(0, 13)} #${it.j + 1} ${g} | ${a.length} | ${cols.map(cell).join(' | ')}${K ? ` | ${sorted[sorted.length >> 1]} [${sorted[sorted.length - 1]}] | ${big.map((c, i)=> c ? `#${i + 1}: ${c}` : '').filter(Boolean).join(', ') || '—'}` : ''} |`);
}));
process.exit(0);
