/* The free shape's starts from the peak widths and its other morphologies (v648; BACKLOG's "Free
   shape: starts chosen from the peak widths, and the near-equivalent minima"), in Node, no browser.
   - The screen's parts alone (xrd-rietveld.js): the FWHM of a sum of equal-area Lorentzians
     (lorentzSumFwhm) against the sum's half maximum found by bisection; the families of lattice
     directions with indices up to 2 (latticeFamilies: the six of a cubic cell, the simplest first;
     more on a tetragonal one); frames one under the class's rotations and the body's relabellings
     (shapeNear: a box's turned by a rotation of the cube, a square box's sides swapped, a regular
     solid's axes in any order, a body of revolution's axis alone), apart once turned; a box and the
     same box with its axes permuted one minimum (minimaMatch).
   - A synthetic SrTiO₃ plate, 12 × 10 × 2 nm ⟂ [110], drawn by the engine (its exact line, WPPM) with
     seeded noise and refined from the CIF with the standard's profile: its starts picked on the
     widths read (info.rows, info.starts), the rows the screen reads (shapeRows: the peaks read alone,
     each with its reflection's members), the plate kept, held, its thickness on ⟨110⟩.
   - The reading kept (xrd-widths.js measureWidths' keep, model.widthsRead): the worker's reading after
     the search is it, the shape's widths measured, deep-equal to a fresh reading; read afresh where
     the peaks are not isolated alike (another standard's profile).
   - Two lines in range, too few peaks read alone: the search starts from the lattice frames, runs,
     and keeps no shape (as v645).
   - The other morphologies (bodyOthers): through the worker, a result's minima within Δ 10 but the
     reported fit's own (its own again with its axes permuted not counted, one at Δ 12 left out):
     a line saying the data cannot tell them apart, a line each (Δ, kind, dimensions along their
     directions), their rows with no esd; none for a result computed again at its parameters (another
     engine's), nor without the search's record.
   About 1.5 min. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CIF, TETRA_CIF } from './fixtures.mjs';
import * as R from '../xrd-rietveld.js';
import { measureWidths } from '../xrd-widths.js';
import { prepPhase } from '../xrd-rv-model.js';
import { resultsHtml } from '../xrd-rv-html.js';

const SRT = prepPhase(fs.readFileSync(CIF, 'utf8'), 'SrTiO3.cif'), TET = prepPhase(TETRA_CIF, 'tetra.cif');
const LAM1 = 1.540598, X = Array.from({ length: 2001 }, (_, i)=> +(20 + i*0.04).toFixed(6));
const INSTR = { lam1: LAM1, lam2: 1.544426, ratio: 0.5, radius: 240, monochromator: false };
const IRF = { U: 0.0012, V: -0.0008, W: 0.0006, X: 0.006, Y: 0.012, asym: 0, zero: 0, transp: 0, lam1: LAM1, radius: 240 };
const EXACT = { shapeLine: 'exact' };
const phase = (shape, more = {}, Q = SRT) => ({ id: 1, name: Q.name, cell: Q.cell, constraint: Q.constraint, ops: Q.ops, atoms: Q.atoms, mass: Q.mass, color: '#888',
  size: true, shape, profile: 'lorentz', strain: 'iso', adp: 'overall', po: null, occ: null, faults: null, ...more });
const widthOf = D => R.K_SCHERRER*LAM1/(D*10)*180/Math.PI;
const unit = v => { const n = Math.hypot(...v); return v.map(x=> x/n); };
const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
// A frame (row-major, the body's axes its columns) with z along z0 and x along x0, and its quaternion.
const frame = (z0, x0) => { const z = unit(z0), x = unit(x0), y = cross(z, x); return [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]]; };
const quat = R0 => { const t = R0[0] + R0[4] + R0[8], S = Math.sqrt(t + 1)*2; return [S/4, (R0[7] - R0[5])/S, (R0[2] - R0[6])/S, (R0[3] - R0[1])/S]; };
const turn = (n, deg) => { const [x, y, z] = unit(n), c = Math.cos(deg*Math.PI/180), s = Math.sin(deg*Math.PI/180), C = 1 - c;
  return [c + x*x*C, x*y*C - z*s, x*z*C + y*s, y*x*C + z*s, c + y*y*C, y*z*C - x*s, z*x*C - y*s, z*y*C + x*s, c + z*z*C]; };
const mul = (P, Q) => [0, 1, 2].flatMap(i=> [0, 1, 2].map(j=> P[3*i]*Q[j] + P[3*i + 1]*Q[3 + j] + P[3*i + 2]*Q[6 + j]));
// The frame with its axes taken in another order (columns p), each column's sign s.
const relabel = (F, p, s = [1, 1, 1]) => [0, 1, 2].flatMap(r=> p.map((j, i)=> s[i]*F[3*r + j]));
const texts = ws => ws.map(m=> m.text).join(' | ');
// A pattern drawn at P with the phase as `shape` by its exact line: the strongest point at 2·10⁴
// counts over 200, normal noise of √counts from a fixed seed.
function draw(shape, P, x = X){
  let s = 12345;
  const u = ()=> { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0)/4294967296; };
  const nrm = ()=> Math.sqrt(-2*Math.log(u() || 1e-300))*Math.cos(2*Math.PI*u());
  const m = R.buildModel({ x, y: x.map(()=> 1), instr: INSTR, phases: [phase(shape, { profile: 'wppm' })] });
  const prof = Object.fromEntries(['U', 'V', 'W', 'X', 'Y', 'asym', 'zero', 'transp'].map(k=> [k, IRF[k]]));
  const yc = R.calc(m, { ...R.getParams(m), ...prof, bg0: 0, 'p1.scale': 1, ...P }).yc, S = 2e4/Math.max(...yc);
  return x.map((_, i)=> { const l = yc[i]*S + 200; return Math.max(0, Math.round(l + Math.sqrt(l)*nrm())); });
}
const refineAs = (y, shape, start, x = X) => {
  const model = R.buildModel({ x, y, instr: INSTR, phases: [phase(shape)], shapeLine: 'exact' });
  return { model, res: R.autoRefine(model, { standard: false, irf: IRF, fit: EXACT, ...(start ? { start, hold: [] } : null) }) };
};
// The plate: 12 × 10 × 2 nm, its thin axis on [110], its long one on [1-10].
const PLATE_Q = quat(frame([1, 1, 0], [1, -1, 0]));
const PLATE_P = { 'p1.Wa': widthOf(12), 'p1.Wb': widthOf(10), 'p1.Wc': widthOf(2), ...Object.fromEntries(PLATE_Q.map((t, i)=> ['p1.Q' + i, t])) };
let plateRun = null;
const plate = ()=> plateRun || (plateRun = refineAs(draw('box', PLATE_P), 'box'));
// The worker, its module run in Node: `self` a stand-in that keeps what it posts.
let posted = null, handler = null;
globalThis.self = { addEventListener: (t, f)=> { if (t === 'message') handler = f; }, postMessage: m => posted.push(structuredClone(m)) };
await import('../xrd-rietveld.worker.js');
const worker = data => { posted = []; handler({ data }); return posted.at(-1); };

test('the screen\'s parts: the FWHM of equal-area Lorentzians, the lattice\'s families, frames one under symmetry, a box with its axes permuted one minimum', ()=>{
  // lorentzSumFwhm: one width, several equal, and a mix against the half maximum found by bisection
  const G = Float64Array.from([0.1, 0.5, 0.22]);
  assert.equal(R.lorentzSumFwhm(Float64Array.from([0.3]), 1), 0.3);
  assert.equal(R.lorentzSumFwhm(Float64Array.from([0.2, 0.2, 0.2]), 3), 0.2);
  const f = x => [...G].reduce((t, g)=> t + (1/g)/(1 + (2*x/g)**2), 0);
  let lo = 0, hi = 1;
  for (let i = 0; i < 100; i++){ const m = (lo + hi)/2; if (f(m) > f(0)/2) lo = m; else hi = m; }
  const got = R.lorentzSumFwhm(G, 3);
  assert.ok(Math.abs(got - (lo + hi)) < 1e-6 && got > 0.1 && got < 0.5, `${got} against ${lo + hi}`);
  assert.equal(R.lorentzSumFwhm(G, 1), 0.1, 'the first m of them');
  // latticeFamilies: a cubic cell's six families of indices up to 2, the simplest first; more on a tetragonal one
  const mC = R.buildModel({ x: X, y: X.map(()=> 1), instr: INSTR, phases: [phase('box')] }), q = mC.phases[0];
  const kind = e => e.map(Math.abs).sort((a, b)=> a - b).map(t=> Math.round(t/Math.max(...e.map(Math.abs))*2)/2).join(',');
  assert.deepEqual(R.latticeFamilies(q, 2).map(kind), ['0,0,1', '0,1,1', '1,1,1', '0,0.5,1', '0.5,0.5,1', '0.5,1,1']);
  const qT = R.buildModel({ x: X, y: X.map(()=> 1), instr: INSTR, phases: [phase('box', {}, TET)] }).phases[0];
  assert.ok(R.latticeFamilies(qT, 2).length > 6 && R.latticeFamilies(qT, 2).every(e=> Math.abs(Math.hypot(...e) - 1) < 1e-12));
  // shapeNear: a box's frame turned by one of the cube's rotations is one with it, turned by 20° apart (15°) or near (25°)
  const F = frame([1, 2, 3], [3, 0, -1]), C4 = turn([0, 0, 1], 90), T20 = turn([2, -1, 1], 20);
  assert.equal(R.shapeNear(q, 'box', 0)(F, mul(C4, F)), true);
  assert.equal(R.shapeNear(q, 'box', 15)(F, mul(T20, F)), false);
  assert.equal(R.shapeNear(q, 'box', 25)(F, mul(T20, F)), true);
  // a square box's sides swapped, a regular solid's axes in any order, a body of revolution turned about its axis
  const swapXY = relabel(F, [1, 0, 2], [1, 1, -1]), cyc = relabel(F, [1, 2, 0]), aboutZ = mul(F, turn([0, 0, 1], 37));
  assert.deepEqual([R.shapeNear(q, 'box', 0)(F, swapXY), R.shapeNear(q, 'sqbox', 0)(F, swapXY)], [false, true]);
  assert.deepEqual([R.shapeNear(q, 'box', 0)(F, cyc), R.shapeNear(q, 'cube', 0)(F, cyc)], [false, true]);
  assert.deepEqual([R.shapeNear(q, 'box', 0)(F, aboutZ), R.shapeNear(q, 'cylinder', 0)(F, aboutZ)], [false, true]);
  // minimaMatch: the same box with its axes permuted (its widths with them) is one minimum
  const a = { W: [0.4, 0.9, 2.2], R: F }, b = { W: [0.9, 0.4, 2.2], R: swapXY };
  assert.ok(R.minimaMatch(q, a, b, false).r < 1e-6, 'permuted: ' + R.minimaMatch(q, a, b, false).r);
  assert.ok(R.minimaMatch(q, a, { W: [0.9, 0.4, 2.2], R: F }, false).r > 1, 'its widths swapped on the same frame: another solid');
});

test('a plate ⟂ [110]: its starts picked on the peak widths read, kept, held, thin along ⟨110⟩; the rows the screen reads', ()=>{
  const { model, res } = plate(), info = res.shapes[1];
  assert.ok(info, 'the shape kept: ' + texts(res.warnings));
  assert.ok(info.rows >= 3, 'rows ' + info.rows);
  // the six picks, apart
  assert.equal(info.starts, 6);
  assert.ok(info.minima[0].from.includes('brief'), info.minima[0].from.join());
  assert.equal(info.held, true);
  const sh = R.shapeOf(model, res.params, 0, res), thin = sh.axes.reduce((p, a)=> a.D < p.D ? a : p);
  assert.ok(Math.abs(thin.D/2 - 1) < 0.1 && thin.label === '⟨110⟩', `${thin.D} nm along ${thin.label}`);
  // shapeRows: the peaks read alone, each its reflection's members (the model's own, q.mv)
  const q = model.phases[0], read = model.widthsRead, rows = R.shapeRows(q, read);
  const clean = read.phases[0].rows.filter(w=> !w.unread && !w.edge && !w.weak && !w.flat && !w.overlapped && w.hkl);
  assert.equal(rows.length, clean.length);
  assert.equal(info.rows, rows.length);
  rows.forEach((r, i)=>{
    assert.ok(r.H === clean[i].Hs && r.esd === clean[i].HsEsd && r.ic > 1 && r.tn > 0);
    assert.ok(q.mv.includes(r.mv) && r.mv.length % 3 === 0, clean[i].label);
  });
  assert.deepEqual(R.shapeRows(q, null), []);
});

test('the reading kept: the worker\'s reading after the search is it, the shape measured, as a fresh one; another profile read afresh', ()=>{
  const { model, res } = plate();
  assert.ok(model.widthsRead && model.widthsRead.phases.length === 1, 'kept on the model');
  const opts = { irf: res.irf, isoParams: res.isoParams, shapeIds: Object.keys(res.shapes) };
  const again = measureWidths(model, res, opts), kept = model.widthsRead;
  delete model.widthsRead;
  let fresh;
  try { fresh = measureWidths(model, res, opts); } finally { model.widthsRead = kept; }
  assert.deepEqual(again, fresh);
  const rows = again.phases[0].rows.filter(r=> !r.unread);
  assert.ok(again.phases[0].shaped && rows.every(r=> Number.isFinite(r.model.shape) && Number.isFinite(r.model.iso)), 'the shape\'s widths measured');
  assert.ok(kept.phases[0].rows.every(r=> Number.isNaN(r.model.shape)), 'the reading kept unchanged');
  // another standard's profile: the peaks isolated otherwise, read afresh
  const other = measureWidths(model, res, { ...opts, irf: { ...IRF, Y: 0.02 } });
  assert.notEqual(other.phases[0].rows.find(r=> !r.unread).Hs, rows[0].Hs);
});

test('two lines in range (too few peaks read alone): the search starts from the lattice frames and keeps no shape, as v645', ()=>{
  const x = Array.from({ length: 401 }, (_, i)=> +(28 + i*0.04).toFixed(6)), { model, res } = refineAs(draw('box', PLATE_P, x), 'box', null, x);
  assert.equal(R.shapeRows(model.phases[0], model.widthsRead).length, 2);
  assert.deepEqual(res.shapes, {});
  assert.match(texts(res.warnings), /SrTiO3: the free shape \(box\) is not supported by the data: refined briefly/);
});

test('the other morphologies: the minima within Δ 10 but the reported fit\'s own, through the worker, their lines and rows; none recomputed or without the search\'s record', ()=>{
  const { model, res } = plate(), info = res.shapes[1], m0 = info.minima[0];
  // the fit's own again, its axes permuted (one minimum), a needle ∥ [111] at Δ 3, one at Δ 12
  const N = frame([1, 1, 1], [1, -1, 0]);
  const minima = [...info.minima, { ...m0, delta: 0.4, chi2: m0.chi2 + 1, W: [m0.W[1], m0.W[0], m0.W[2]], R: relabel(m0.R, [1, 0, 2], [1, 1, -1]) },
    { ...m0, delta: 3, chi2: m0.chi2 + 9, W: [widthOf(4), widthOf(5), widthOf(25)], R: N }, { ...m0, delta: 12, chi2: m0.chi2 + 40, W: [widthOf(3), widthOf(3), widthOf(30)], R: N }];
  const rec = { ...res, shapes: { 1: { ...info, minima } } };
  const sh = R.shapeOf(model, rec.params, 0, rec);
  assert.equal(sh.others.length, 1);
  const o = sh.others[0];
  assert.deepEqual([o.delta, o.kind, o.axes.map(a=> +a.D.toFixed(6))], [3, 'needle', [4, 5, 25]]);
  assert.ok(o.axes[2].label === '⟨111⟩' && o.axes[2].angle < 1e-6 && o.axes.every(a=> Array.isArray(a.dir) && /^\[/.test(a.uvw)));
  assert.equal(R.shapeOf(model, rec.params, 0, { ...rec, shapes: {} }).others, null, 'none without the search\'s record');
  // through the worker, from that result (its solid carried with its search's record)
  const start = { params: rec.params, free: rec.free, held: [], models: rec.models, textures: rec.textures, shapes: rec.shapes, isoParams: rec.isoParams, detected: rec.detected, irf: IRF };
  const out = worker({ id: 1, x: X, y: draw('box', PLATE_P), varMul: null, instr: INSTR, phases: [phase('box')], opts: { standard: false, irf: IRF, fit: EXACT, start, hold: [] } });
  assert.equal(out.type, 'result', out.message);
  const ph = out.res.phaseResults.find(g=> g.phase), at = ph.lines.findIndex(l=> l.label === 'other morphologies');
  assert.ok(at > 0, ph.lines.map(l=> l.label).join(' | '));
  assert.equal(ph.lines[at].value, '1, the data cannot tell it from this one');
  assert.match(ph.lines[at].title, /^Another minimum of χ² the search fell into, each a box refined as far as the one above and distinct from it beyond their errors, lies within Δ 10 of the lowest .*: the data cannot tell it apart from the solid above, held on the lattice \(/);
  // one item under it, its Δ and the solid (its directions in one frame: the thinnest's the first of its
  // family, the others as they lie beside it)
  const items = ph.lines[at].items;
  assert.equal(items.length, 1);
  assert.equal(items[0].label, 'Δ 3.0');
  assert.match(items[0].value, /^needle, 4\.00 × 5\.00 × 25\.0 nm ∥ \[[-\d]+\], \[[-\d]+\], \[-?1-?1-?1\]$/);
  assert.equal(ph.lines[at + 1].label, 'vs isotropic', 'the comparison with the isotropic size after it');
  assert.ok(ph.lines.every((l, i)=> i === at || !l.items), 'the only line with items');
  // the card's markup: the items in the line's own block (one column), each its title, escaped
  const html = resultsHtml({ r: { ...out.res, phaseResults: [{ ...ph, lines: [{ ...ph.lines[at], items: [...items, { label: 'Δ <i>', value: '"x"', title: '<b>' }] }] }] }, std: false, shown: [], n: 1, any: 1, irf: ()=> IRF, stale: ()=> false });
  const block = html.slice(html.indexOf('<div class="pg-stat" title="Another minimum'), html.indexOf('</div></div>', html.indexOf('rv-item')) + 12);
  assert.match(block, /^<div class="pg-stat" title="Another minimum[^"]*">other morphologies: <b>1, the data cannot tell it from this one<\/b><div class="rv-item" title="Another box[^"]*">Δ 3\.0: <b>needle, 4\.00 × 5\.00 × 25\.0 nm ∥ \[[^]*?<\/b><\/div><div class="rv-item" title="&lt;b&gt;">Δ &lt;i&gt;: <b>&quot;x&quot;<\/b><\/div><\/div>/);
  const rows = out.res.table.filter(t=> /^shape_other/.test(t.name));
  assert.deepEqual(rows.map(t=> [t.name.replace(/_-?\d_-?\d_-?\d_nm$/, '_<dir>_nm'), +t.value.toFixed(6), t.esd]), [['shape_other1_delta', 3, NaN], ['shape_other1_<dir>_nm', 4, NaN], ['shape_other1_<dir>_nm', 5, NaN], ['shape_other1_<dir>_nm', 25, NaN]]);
  assert.ok(rows.some(t=> /^shape_other1(_-?1){3}_nm$/.test(t.name)), 'the long axis on a ⟨111⟩');
  // computed again at its parameters (another engine's result): no search's record shown, so none
  const ev = worker({ id: 2, type: 'evaluate', x: X, y: draw('box', PLATE_P), varMul: null, instr: INSTR, phases: [phase('box')], opts: { standard: false, irf: IRF, fit: EXACT },
    at: { params: rec.params, free: rec.free, held: [], detected: rec.detected, models: rec.models, textures: rec.textures, shapes: rec.shapes, isoParams: rec.isoParams, irfRefused: false } });
  assert.equal(ev.type, 'result', ev.message);
  assert.ok(!ev.res.phaseResults.some(g=> g.lines.some(l=> l.label === 'other morphologies' || /^Δ \d/.test(l.label))));
  assert.ok(!ev.res.table.some(t=> /^shape_other/.test(t.name)));
});
