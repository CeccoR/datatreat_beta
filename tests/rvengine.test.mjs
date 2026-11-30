/* The Rietveld engine's results kept by the page and computed again (v590): every result the
   card keeps carries the engine's id (xrd-rietveld.js ENGINE_ID); a project's result of another
   engine, or of none, is computed again at its saved parameters as the project opens
   (xrd-rietveld.js resultAt, the worker's 'evaluate', xrd-rv-model.js evalPayload), no
   refinement. Here, in Node: the id changed with the engine (its files hashed beside it in
   tests/golden/rvengine.json, either changed under the same id a failure; npm run test:update
   writes the golden anew only with a new id); resultAt at a refinement's end gives that
   refinement's statistics, esds, sizes, strains and weight fractions and its curve, bit for bit
   (no standard's profile, FCJ's asymmetry refined; with the standard's; the standard with the
   Soller model; two phases; WPPM's log-normal sizes, Stephens' strain and a texture); the
   worker's 'evaluate' the lines, rows and widths its 'result' gave, without the run's stages,
   convergence and time; what cannot be computed again (a parameter refined there that the model
   has not; no parameters, phases changed or in other cells, no pattern) refused; a result
   computed again into the history's states that hold it (xrd-model.js resultPatch). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { CIF } from './fixtures.mjs';
import * as R from '../xrd-rietveld.js';
import * as M from '../xrd-rv-model.js';
import { resultPatch } from '../xrd-model.js';

const UPDATE = !!process.env.UPDATE_GOLDEN || process.env.npm_lifecycle_event === 'test:update';
const ENGINE = new URL('./golden/rvengine.json', import.meta.url);
// What a result is made of: the engine, its worker and what they take.
const FILES = ['xrd-rietveld.js', 'xrd-rietveld.worker.js', 'xrd-widths.js', 'xrd-broad.js', 'xrd-cryst.js', 'xrd-data.js', 'xrd-instr.js', 'xrd-math.js'];

test('the engine\'s id changes with the engine: its files\' hash beside it (v590)', ()=>{
  const text = FILES.map(f=> `${f}\n${fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/\r\n/g, '\n')}`).join('\n');
  const got = { id: R.ENGINE_ID, sha256: createHash('sha256').update(text).digest('hex') };
  assert.equal(typeof got.id, 'string');
  const want = fs.existsSync(ENGINE) ? JSON.parse(fs.readFileSync(ENGINE, 'utf8')) : null;
  if (want && got.sha256 !== want.sha256) assert.notEqual(got.id, want.id, `${FILES.join(', ')}: one changed: give xrd-rietveld.js a new ENGINE_ID, then npm run test:update`);
  if (UPDATE){ fs.writeFileSync(ENGINE, JSON.stringify(got, null, 1) + '\n'); return; }
  assert.deepEqual(got, want, 'a new ENGINE_ID: npm run test:update writes its hash');
});

// ---- synthetic patterns, drawn by the engine with seeded noise
const SRT_TXT = fs.readFileSync(CIF, 'utf8');
const LAB6 = fs.readFileSync(new URL('../xrd-rv.js', import.meta.url), 'utf8').match(/const LAB6_CIF = `([^`]*)`/)[1];
const SRT = M.prepPhase(SRT_TXT, 'SrTiO3.cif'), BTO = M.prepPhase(SRT_TXT.replace(/SrTiO3/g, 'BaTiO3').replace(/Sr/g, 'Ba').replace(/3\.905/g, '4.00'), 'BaTiO3.cif');
const LAB = M.prepPhase(LAB6, 'LaB6');
const LAM1 = 1.540598, X = Array.from({ length: 2001 }, (_, i)=> +(20 + i*0.04).toFixed(6));
const INSTR = { lam1: LAM1, lam2: 1.544426, ratio: 0.5, radius: 240, monochromator: false };
const INSTR_SOL = { ...INSTR, soller: { incident: 0.04, diffracted: 0.04 } };
const IRF = { U: 0.0012, V: -0.0008, W: 0.0006, X: 0.006, Y: 0.012, asym: 0.03, zero: 0, transp: 0, lam1: LAM1, radius: 240 };
const PROF = { U: 0.0012, V: -0.0008, W: 0.0006, X: 0.006, Y: 0.012, asym: 0.03, zero: 0, transp: 0 };
const ph = (Q, id, more = {}) => ({ id, name: Q.name, cell: Q.cell, constraint: Q.constraint, ops: Q.ops, atoms: Q.atoms, mass: Q.mass, color: '#888',
  size: true, shape: false, profile: 'lorentz', strain: 'iso', adp: 'cif', po: null, occ: null, faults: null, ...more });
const widthOf = D => R.K_SCHERRER*LAM1/(D*10)*180/Math.PI;
function draw({ phases, instr = INSTR, P }, seed){
  let s = seed;
  const u = ()=> (s = (s*1103515245 + 12345) % 2147483648)/2147483648, n = ()=> { let t = 0; for (let i = 0; i < 12; i++) t += u(); return t - 6; };
  const m = R.buildModel({ x: X, y: X.map(()=> 1), instr, phases });
  const yc = R.calc(m, { ...R.getParams(m), bg0: 0, ...P }).yc, sc = 2e4/Math.max(...yc);
  return X.map((t, i)=> { const l = yc[i]*sc + 200 + 30*Math.exp(-(t - 20)/30); return Math.max(0, Math.round(l + Math.sqrt(l)*n())); });
}
const CASES = [
  ['no standard\'s profile, FCJ\'s asymmetry refined, ΔB', { phases: [ph(SRT, 1, { adp: 'overall' })], P: { ...PROF, W: 0.004, Y: 0.05, zero: 0.02, 'p1.a': 3.9087, 'p1.scale': 1 } }, {}],
  ['the standard\'s profile', { phases: [ph(SRT, 1)], P: { ...PROF, 'p1.a': 3.9071, 'p1.Ys': widthOf(20), 'p1.Xs': 0.02, 'p1.scale': 1 } }, { irf: IRF }],
  ['the standard, the Soller model', { instr: INSTR_SOL, phases: [ph(LAB, 0, { adp: 'overall' })], P: { ...PROF, zero: -0.03, axL: 15, transp: -0.01, 'p0.scale': 1 } }, { standard: true }],
  ['two phases', { phases: [ph(SRT, 1), ph(BTO, 2)], P: { ...PROF, 'p1.a': 3.9071, 'p2.a': 3.998, 'p1.Ys': widthOf(30), 'p2.Ys': widthOf(12), 'p1.scale': 1, 'p2.scale': 0.6 } }, { irf: IRF }],
  ['log-normal sizes, Stephens\' strain, a texture', { phases: [ph(SRT, 1, { profile: 'lognormal', strain: 'aniso', po: '100' })], P: { ...PROF, 'p1.a': 3.9071, 'p1.Ys': widthOf(14), 'p1.Xs': 0.02, 'p1.scale': 1 } }, { irf: IRF }],
  // (its file's Sollers, a standard's profile refined with FCJ's: drawn with FCJ's, as refined)
  ['the Sollers of its file, a standard of FCJ\'s', { instr: INSTR_SOL, phases: [ph(SRT, 1)], P: { ...PROF, 'p1.a': 3.9071, 'p1.Ys': widthOf(20), 'p1.scale': 1 } }, { irf: IRF }],
];
// A case refined (autoRefine), and the model its result is computed again on: the phases as
// the card builds them from the result (xrd-rv-model.js evalPayload), its fit settings.
function refined([, d, o], k){
  const y = draw(d, 12345 + k), instr = d.instr || INSTR;
  const model = R.buildModel({ x: X, y, instr, phases: d.phases });
  const res = R.autoRefine(model, { ...o, fit: {} });
  const list = d.phases.map(p=> ({ id: p.id, color: p.color, on: {}, dep: {}, prep: p.id === 2 ? BTO : p.id === 0 ? LAB : SRT }));
  const r = M.resultRecord({ ...res, irfRefused: false }, list, !!o.standard, 1);
  const pay = M.evalPayload({ x: X, y, instr }, r, list, !!o.standard);
  return { y, instr, model, res, r, pay, list };
}
const evaluated = ({ pay })=>{ const fit = R.fitSettings(pay.opts.fit), m = R.buildModel({ x: pay.x, y: pay.y, instr: pay.instr, phases: pay.phases, bgDegree: fit.bgDegree, bgInv: fit.bgInv, cellRange: fit.cellRange, shapeLine: fit.shapeLine });
  return { m, at: R.resultAt(m, pay.at, { ...pay.opts, fit }) }; };
const RUNS = CASES.map(refined);

test('resultAt at a refinement\'s end: its statistics, esds, sizes, strains, weight fractions and curve, bit for bit', ()=>{
  CASES.forEach(([name], k)=>{
    const { model, res } = RUNS[k], { m, at } = evaluated(RUNS[k]);
    for (const key of ['params', 'stats', 'esd', 'free', 'held', 'atBound', 'undetermined', 'tied', 'sizeStrain', 'weightFractions', 'detected', 'shapes', 'isoParams', 'models', 'textures', 'irf', 'fit'])
      assert.deepEqual(at[key], res[key], `${name}: ${key}`);
    assert.deepEqual(at.warnings, res.warnings, name + ': the warnings (none of the run\'s own here)');
    const yc = Array.from(R.calc(model, res.params).yc);
    assert.deepEqual(Array.from(R.calc(m, at.params).yc), yc, name + ': the curve');
    assert.deepEqual(Array.from(M.curvesFrom({ x: X, y: RUNS[k].y, instr: RUNS[k].instr }, RUNS[k].r, RUNS[k].list, !!CASES[k][2].standard).yc), yc, name + ': the curve the card draws');
    // (none of the run's)
    for (const key of ['stages', 'cellSearch', 'converged', 'ms', 'reflectionsInRange']) assert.ok(!(key in at), `${name}: no ${key}`);
  });
});

// The worker, its module run in Node: `self` a stand-in that keeps what it posts.
let posted = null, handler = null;
globalThis.self = { addEventListener: (t, f)=> { if (t === 'message') handler = f; }, postMessage: m => posted.push(structuredClone(m)) };
await import('../xrd-rietveld.worker.js');
const worker = data => { posted = []; handler({ data }); return posted; };

test('the worker\'s evaluate: the lines, rows and widths its refinement gave, without the run\'s stages, convergence and time', ()=>{
  [1, 3].forEach(k=>{
    const [name, d, o] = CASES[k], { y, instr, pay } = RUNS[k];
    const run = worker({ id: 1, x: X, y, varMul: null, instr, phases: d.phases, opts: { ...o, fit: {} } }).at(-1).res;
    const got = worker({ id: 2, ...pay }), ev = got.at(-1);
    assert.equal(ev.type, 'result', name);
    assert.deepEqual(got.map(m=> m.id), got.map(()=> 2));
    const { stages, converged, ms, ...rest } = run;
    assert.ok(Array.isArray(stages) && converged === true && Number.isFinite(ms), name);
    assert.deepEqual(ev.res, rest, name + ': all but the run\'s own');
    assert.deepEqual(Object.keys(ev.res), Object.keys(rest), name + ': in the order a refinement keeps them');
  });
});

test('what cannot be computed again is refused: a parameter the model has not, no parameters, phases changed, no pattern', ()=>{
  const { r, pay } = RUNS[1], list = [{ id: 1, color: '#888', on: {}, dep: {}, prep: SRT }], f = { x: X, y: RUNS[1].y, instr: INSTR };
  // (v420's ellipsoid: six numbers no solid of this engine has)
  const L = { ...pay.at, free: [...pay.at.free, 'p1.L11', 'p1.L21'], params: { ...pay.at.params, 'p1.L11': 0.1, 'p1.L21': 0.02 } };
  assert.throws(()=> evaluated({ pay: { ...pay, at: L } }), /^Error: Not a parameter of this engine's model: p1\.L11, p1\.L21\.$/);
  assert.match(worker({ id: 3, ...pay, at: L }).at(-1).message, /^Not a parameter of this engine's model/);
  for (const [why, bad] of [['no parameters', { ...r, params: null }], ['no free list', { ...r, free: undefined }], ['no models', { ...r, models: null }], ['no fit', { ...r, fit: undefined }],
    ['no detected', { ...r, detected: undefined }], ['no phases', { ...r, phases: undefined }], ['no cells', { ...r, cells: undefined }], ['none of its phases', { ...r, phases: [], cells: {} }]])
    assert.throws(()=> M.evalPayload(f, bad, list, false), Error, why);
  assert.throws(()=> M.evalPayload(f, { ...r, phases: [1, 2] }, list, false), /The phases changed since this refinement/);
  assert.throws(()=> M.evalPayload(f, { ...r, cells: { 1: '4,4,4,90,90,90' } }, list, false), /A phase is refined in another cell since this refinement/);
  assert.throws(()=> M.evalPayload({ x: [], y: [] }, r, list, false), /No pattern/);
  // what it takes: its parameters kept, the profile it used, its settings
  assert.deepEqual(Object.keys(pay), ['type', 'x', 'y', 'varMul', 'instr', 'phases', 'opts', 'at']);
  assert.deepEqual([pay.type, pay.opts.standard, pay.opts.irf, pay.opts.fit, pay.at.params, pay.at.shapes], ['evaluate', false, r.irf, r.fit, r.params, r.shapes]);
});

test('a result of this engine and one of another; computed again, kept so; into every state of the history that holds it', ()=>{
  const r = RUNS[1].r, old = { ...r, engine: undefined }, other = { ...r, engine: 'rv-0', at: 2 };
  assert.deepEqual([M.current(r), M.current(old), M.current(other), M.current(null), M.current('x')], [true, false, false, false, false]);
  assert.equal(r.engine, R.ENGINE_ID);
  assert.ok(Object.isFrozen(r));
  assert.deepEqual([M.sameStale(old, old), M.sameStale({ ...old }, old), M.sameStale(r, old), M.sameStale(other, old), M.sameStale(null, old)], [true, true, false, false, false]);
  const fresh = M.recomputedRecord(RUNS[1].res, old, 9);
  assert.deepEqual([fresh.engine, fresh.recomputed, fresh.at, fresh.standard, fresh.phases, fresh.cells], [R.ENGINE_ID, true, 9, false, r.phases, r.cells]);
  assert.ok(Object.isFrozen(fresh) && M.current(fresh));
  // the history's states: the card's (by id) and the standard's (none)
  const card = res => ({ id: 2, type: 'rietveld', states: { rietveld: { phases: [], results: res } } });
  const s0 = { files: [], cards: [card({ 'a.xrdml': old, 'b.xrdml': r })], stdRv: { results: { 'std.xrdml': old } } };
  const same = x => M.sameStale(x, old);
  const s1 = resultPatch(2, 'a.xrdml', same, fresh)(s0);
  assert.deepEqual(Object.keys(s1.cards[0].states.rietveld.results), ['a.xrdml', 'b.xrdml'], 'in its place');
  assert.equal(s1.cards[0].states.rietveld.results['a.xrdml'], fresh);
  assert.equal(s1.stdRv, s0.stdRv);
  assert.equal(s0.cards[0].states.rietveld.results['a.xrdml'], old, 'a copy, the state as it was');
  assert.equal(resultPatch(2, 'b.xrdml', same, fresh)(s0), s0, 'another result: the state itself');
  assert.equal(resultPatch(3, 'a.xrdml', same, fresh)(s0), s0, 'another card');
  assert.deepEqual(Object.keys(resultPatch(2, 'a.xrdml', same, null)(s0).cards[0].states.rietveld.results), ['b.xrdml'], 'gone');
  assert.equal(resultPatch(null, 'std.xrdml', same, fresh)(s0).stdRv.results['std.xrdml'], fresh, 'the standard\'s');
  const proto = resultPatch(2, '__proto__', same, fresh)({ cards: [card(JSON.parse('{"__proto__": {"at": 1}}'))] });
  assert.equal(Object.getOwnPropertyDescriptor(proto.cards[0].states.rietveld.results, '__proto__').value, fresh, 'a pattern named __proto__');
});
