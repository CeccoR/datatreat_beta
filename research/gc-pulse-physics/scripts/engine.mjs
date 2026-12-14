/* The engines of this study: gc-starts' (the working tree's gc-tcd.js, v626, with gc-fragile's
   fit-core.part.js and gc-starts' starts.part.js: ../../gc-starts/scripts/engine.mjs) with phys.part.js
   spliced in before its SHAPES table, the physical shape's kinds added to it. A spec is gc-starts'
   (every option of gc-fragile and gc-starts) and this study's names: 'chain' (the physical shape on every
   peak), 'chainE' (the same with its cut held far away: the EMG chain), 'chain2' (two stirred volumes in
   series, no cut). With none of this study's names the engine is gc-starts' own, the app's doubles with no
   option at all. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { engine as starts } from '../../gc-starts/scripts/engine.mjs';

const PART = new URL('phys.part.js', import.meta.url), AT = 'const SHAPES = { bg: bgShape,';
const MODELS = { chain: 'chain', chainE: 'chainE', chain2: 'chain2' };
// gc-starts' analytic start: phys.part.js's classes for these kinds (csMapsChain, family.mjs) added to its CS_MAPS
const CLASS = ['csMapsChain', "export const csMaps = ()=> CS_MAPS, csKind = kind => KIND[kind];"];

function replaceOnce(src, a, b){
  const at = src.indexOf(a);
  if (at < 0 || src.indexOf(a, at + 1) >= 0) throw new Error(`the text to replace is found ${at < 0 ? 'nowhere' : 'twice'}: ${a.slice(0, 60)}`);
  return src.slice(0, at) + b + src.slice(at + a.length);
}
/* spec → { spec, E: the module, url (for workers), method: the default method with fit.x, scale } */
export async function engine(spec, dir){
  const names = spec.split(',').filter(Boolean), own = names.filter(n=> MODELS[n]);
  const base = await starts(names.filter(n=> !MODELS[n]).join(','), dir);
  if (!own.length) return base;
  let src = fs.readFileSync(fileURLToPath(base.url), 'utf8');
  src = replaceOnce(src, AT, fs.readFileSync(PART, 'utf8') + 'const SHAPES = { chain: chainShape, chainE: chainShape, chain2: chain2Shape, bg: bgShape,');
  src = replaceOnce(src, CLASS[1], `Object.assign(CS_MAPS, ${CLASS[0]});\n${CLASS[1]}`);
  const file = path.join(dir, `gc-tcd.${createHash('sha1').update(src).digest('hex').slice(0, 10)}.mjs`);
  fs.writeFileSync(file, src);
  const url = pathToFileURL(file).href, method = structuredClone(base.method);
  method.fit.x.model = { all: MODELS[own[own.length - 1]] };
  return { spec, E: await import(url), url, method, scale: base.scale };
}
