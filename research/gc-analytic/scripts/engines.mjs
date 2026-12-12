/* The engines this study runs: gc-tcd.js as the working tree holds it, or as a git revision held
   it (v624: afb5390), with variants applied to its text: gc-speed's (each with those it needs,
   in their order) and this study's, gc-speed's first. Each edit's old text must be found exactly
   once. The engine imports nothing, so its patched copy runs from any folder. */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { pick as speedPick, VARIANTS as SPEED } from '../../gc-speed/scripts/variants.mjs';
import { pick as ownPick, VARIANTS as OWN } from './analytic.mjs';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
export function variants(names){
  const own = names.filter(n=> OWN.some(v=> v.name === n)), speed = names.filter(n=> !own.includes(n));
  if (speed.some(n=> !SPEED.some(v=> v.name === n))) throw new Error(`no variant among ${speed.join(', ')}`);
  return [...speedPick(speed), ...ownPick(own)];
}
/* spec "REV:a,b" (REV empty: the working tree's) → { name, E: the module, url (for workers) },
   its file written under dir */
export async function engine(spec, dir){
  const [rev, list = ''] = spec.split(':'), vs = variants(list.split(',').filter(Boolean));
  let src = rev ? execFileSync('git', ['show', `${rev}:gc-tcd.js`], { cwd: ROOT, encoding: 'utf8' }) : fs.readFileSync(path.join(ROOT, 'gc-tcd.js'), 'utf8');
  for (const v of vs) for (const [a, b] of v.edits){
    const at = src.indexOf(a);
    if (at < 0 || src.indexOf(a, at + 1) >= 0) throw new Error(`${v.name}: the text to replace is found ${at < 0 ? 'nowhere' : 'twice'}: ${a.slice(0, 60)}`);
    src = src.slice(0, at) + b + src.slice(at + a.length);
  }
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `gc-tcd.${createHash('sha1').update(src).digest('hex').slice(0, 10)}.mjs`);
  fs.writeFileSync(file, src);
  const url = pathToFileURL(file).href;
  return { name: `${rev || 'tree'}${vs.length ? ' + ' + vs.map(v=> v.name).join(' + ') : ''}`, E: await import(url), url };
}
