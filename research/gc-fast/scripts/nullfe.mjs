/* An optional null of R for gate.mjs: R whose noise fits read another endpoint of its free fit
   (the free fit itself, the refits and the decisions' inputs left as R's). A free fit's endpoint
   is fixed only to within its tolerance: another solver, another rounding, another order of a sum
   moves it, and the noise fits read it, through the background under each piece of noise (the
   window as fitted less the gas's peak). R's three nulls perturb the starts or the data; these
   perturb that background alone. An engine factory (README "What a candidate is"): gc-p2d-speed's
   engine with its spec, and one of these names:
     feTscale, feTnudge, …  the free fit R's twin of that name reached (OUT/R/twin-<name>.f, made by
                   ref.mjs --parts=twins) where it holds R's points, R's own elsewhere: R's free fit
                   as R itself ends it under a perturbation the gate counts harmless (feTscale: the
                   data × (1 + 1e−12), whose endpoints differ from R's as little as a candidate's
                   solver moves them; the module carries the vectors, keyed by each chromatogram's
                   values, so it needs OUT's data.bin and R's twins);
     fe12, feM12   the free fit's vector × (1 + 1e−12), × (1 − 1e−12), every slot alike;
     fe12s7        × (1 ± 1e−12), a seeded sign a slot (seed 7: any number), and so on for any
                   exponent (fe9, feM9s3 …).
   Not taken by default: a run made with it (ref.mjs --engine=nullfe.mjs --spec=R_SPEC,feTscale,
   without --null) counts as a null only where gate.mjs is given it: --nulls=R-n7,R-sc,R-nM,TAG.
   The module also exports NULL_FE.map, a hook for experiments in one process (r → the fit the
   noise fits read). */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { engine as p2dSpeed } from '../../gc-p2d-speed/scripts/engine.mjs';
import { finitePoints } from '../../gc-fragile/scripts/lib.mjs';
import { loadFiles, load, pointsKey, TWINS } from './lib.mjs';

const AT = 'if (starts.length) noiseAreas(t, y, idx, win, fit, r, starts)';
// FNV-1a over a chromatogram's values' 32-bit words (the app's seededBy): the key of its endpoint
export function keyOf(y){
  let s = 2166136261;
  for (const v of new Uint32Array(Float64Array.from(y).buffer)){ s ^= v; s = Math.imul(s, 16777619); }
  return (s >>> 0).toString(16);
}
const HOOK = table => `/* research/gc-fast/scripts/nullfe.mjs: the fit the noise fits read: NULL_FE.map's, or the endpoint of
   FE_TABLE by the chromatogram's key, or its vector perturbed by fit.x.nullFe { eps, seed } (seed 0:
   every slot × (1 + eps); else a seeded sign a slot) */
export const NULL_FE = { map: null };
const FE_TABLE = ${JSON.stringify(table || {})};
${keyOf.toString()}
function feOf(r, fit, y){
  if (NULL_FE.map) return NULL_FE.map(r);
  const z = fit.x && fit.x.nullFe;
  if (!z) return r;
  if (z.table){ const p = FE_TABLE[keyOf(y)]; return p && p.length === r.p.length ? { ...r, p } : r; }
  let s = z.seed >>> 0;
  const sign = ()=>{ s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s & 0x10000 ? 1 : -1; };
  return { ...r, p: Array.from(r.p, v=> v*(1 + (z.seed ? sign() : 1)*z.eps)) };
}
`;
// a module's text with the hook: the noise fits read feOf(r, fit, y) in place of r (table: FE_TABLE's entries)
export function withFeHook(src, table = null){
  const at = src.indexOf(AT);
  if (at < 0 || src.indexOf(AT, at + 1) >= 0) throw new Error(`nullfe: the noise fits' call is found ${at < 0 ? 'nowhere' : 'twice'}`);
  const fn = src.indexOf('export function integrateChromatogram(');
  if (fn < 0) throw new Error('nullfe: no integrateChromatogram');
  return src.slice(0, fn) + HOOK(table) + src.slice(fn, at) + AT.replace(', r, starts)', ', feOf(r, fit, y), starts)') + src.slice(at + AT.length);
}
// a name of this factory → { eps, seed } or { twin }, or null
export function feSpec(name){
  const t = /^feT(\w+)$/.exec(name);
  if (t && TWINS.includes(t[1])) return { twin: t[1] };
  const m = /^fe(M?)(\d+)(?:s(\d+))?$/.exec(name);
  return m ? { eps: (m[1] ? -1 : 1)*10**-Number(m[2]), seed: m[3] ? Number(m[3]) : 0 } : null;
}
// R's twin's free-fit vectors where they hold R's points, by chromatogram key (OUT: gc-fast's runs)
function twinTable(OUT, twin){
  const files = loadFiles(null, OUT), R = load(OUT, 'R', 'full', 'f'), tw = load(OUT, 'R', `twin-${twin}`, 'f'), table = {};
  R.items.forEach((it, q)=>{
    const a = R.results[q] && R.results[q].windows && R.results[q].windows[0], b = tw.windows[q];
    if (a && a.p && b && b.p && pointsKey(a) === pointsKey(b)) table[keyOf(finitePoints(files[it.fi].d, it.j).y)] = Array.from(b.p);
  });
  return table;
}
/* spec → { spec, E, url, method (fit.x.nullFe set), scale } (gate.mjs's engine contract), the
   module written under dir (OUT/engines, as ref.mjs and gate.mjs pass it) by its text's hash */
export async function engine(spec, dir){
  const names = spec.split(',').filter(Boolean), fe = names.filter(n=> feSpec(n));
  if (fe.length > 1) throw new Error('nullfe: one fe name a spec');
  const z = fe.length ? feSpec(fe[0]) : null, base = await p2dSpeed(names.filter(n=> !fe.includes(n)).join(','), dir);
  const src = withFeHook(fs.readFileSync(fileURLToPath(base.url), 'utf8'), z && z.twin ? twinTable(path.dirname(dir), z.twin) : null);
  const file = path.join(dir, `gc-tcd.${createHash('sha1').update(src).digest('hex').slice(0, 10)}.mjs`);
  fs.writeFileSync(file, src);
  const method = structuredClone(base.method);
  if (z) method.fit.x = { ...method.fit.x, nullFe: z.twin ? { table: true } : z };
  const url = pathToFileURL(file).href;
  return { ...base, spec, E: await import(url), url, method };
}
