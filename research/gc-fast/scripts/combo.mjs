/* The layers' candidates together (FINAL.md): an engine factory (README "What a candidate is") that
   builds gc-p2d-speed's engine with the names no layer claims (R's spec, the twins, startsVar …),
   then applies the layers' options in turn, each on the engine the one before made:
     1. gc-fast-starts' (wHeldAll, wNoiseAll, rbLSs, rbStep …): the starts and S310's rebound;
     2. gc-fast-noise's (nRobF4, nNoSd …): the noise fits' tolerances;
     3. gc-fast-solver's (cholF, eq, fbc, noLastJ, sdChol …): the least-squares solver.
   Each layer's text edits and fit.x options are its own factory's (their engine(spec, dir, base)),
   so a combination is exactly the sum of its parts: one layer's names alone give that layer's own
   engine, to the bit. */
import { engine as p2dSpeed } from '../../gc-p2d-speed/scripts/engine.mjs';
import { engine as startsEngine, OWN as STARTS } from '../../gc-fast-starts/scripts/engine.mjs';
import { engine as noiseEngine, OPTIONS as NOISE } from '../../gc-fast-noise/scripts/engine.mjs';
import { engine as solverEngine, OWN as SOLVER } from '../../gc-fast-solver/scripts/engine.mjs';

const LAYERS = [[STARTS, startsEngine], [new Set(NOISE), noiseEngine], [SOLVER, solverEngine]];

/* spec → { spec, E, url, method, scale } (gate.mjs's engine contract), the modules written under dir */
export async function engine(spec, dir){
  const names = spec.split(',').filter(Boolean), mine = LAYERS.map(([own])=> names.filter(n=> own.has(n)));
  let en = await p2dSpeed(names.filter(n=> !LAYERS.some(([own])=> own.has(n))).join(','), dir);
  for (const [k, [, make]] of LAYERS.entries()) if (mine[k].length) en = await make(mine[k].join(','), dir, en);
  return { ...en, spec };
}
