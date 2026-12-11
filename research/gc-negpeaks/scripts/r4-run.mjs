/* Round 4 again on a new calibration, in one command: the fixed shapes against the free fit
   (r4-compare.mjs) and the shapes' drift by period (r4-drift.mjs), their reports written to OUT.
     node r4-run.mjs DATA CALTCD CALTABLE OUT [workers]
   DATA: the folder of the runs' pairs; CALTCD, CALTABLE: the calibration's raw chromatograms and
   its GC table, by their path or by their name in DATA. Prints the reports' paths. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [DATA, CALTCD, CALTABLE, OUT, NW = '4'] = process.argv.slice(2);
if (!OUT){ console.error('node r4-run.mjs DATA CALTCD CALTABLE OUT [workers]'); process.exit(1); }
fs.mkdirSync(OUT, { recursive: true });
const here = path.dirname(new URL(import.meta.url).pathname);
for (const [script, args, file] of [['r4-compare.mjs', [DATA, CALTCD, CALTABLE, NW], 'r4-compare.md'], ['r4-drift.mjs', [DATA, CALTCD, NW], 'r4-drift.md']]){
  const text = execFileSync(process.execPath, [path.join(here, script), ...args], { encoding: 'utf8', maxBuffer: 1 << 26 });
  fs.writeFileSync(path.join(OUT, file), text);
  console.log(path.join(OUT, file));
}
