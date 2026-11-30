/* The regular solids as free shapes (v601): the cube, the regular octahedron and the rhombic
   dodecahedron, of one size (their edge) and any orientation, in Node, no browser.
   - Their column lengths ⟨L⟩_V and common-volume functions A(ℓ) (xrd-rietveld.js columnLengthV,
     xrd-broad.js polyLengthV, polyProfile, covBase) against rays cast through the solids on a
     grid of the plane normal to the direction (the chord through each point, from the faces'
     half-spaces: ⟨L⟩_V = ∫L²/V, A = ∫(L − ℓ)₊/V); exactly where they are known (the cube's
     Langford & Louër values, the octahedron's along a vertex and an edge, the rhombic
     dodecahedron's along a threefold vertex); the octahedron's A against a closed form of its
     own (its copy's overlap is a box cut by a slab in the coordinates of three of its faces'
     normals); invariant under the cube's 48 operations; A(0) = 1, 2∫A = ⟨L⟩_V.
   - Synthetic SrTiO₃ patterns drawn by the engine (the solid by its exact line, WPPM), with
     seeded noise, refined from the CIF with the standard's profile as freeshape.test.mjs does:
     each solid on its cubic habit (the cube on {100}, the octahedron on {111}, the rhombic
     dodecahedron on {110}: fourfold axes on ⟨100⟩) kept and held on the lattice, through the
     worker (the card's lines, the CSV's rows, the solid the 3D view draws, its caption); each
     turned 20° about [123], its orientation found within its 95 % radius (modulo the class and
     the solid's 24 rotations); every edge within 2 esd of the truth and within its 95 % interval.
     The octahedron on a tetragonal cell, held on [100], [010], [001]. The Lorentzian line (the
     default) on the cube: kept, held, its edge read long as Scherrer's is. On a Partial window
     (v600: the card's run, payloadFor), an octahedron refined on 30–100° of a pattern with junk
     below: kept, held on ⟨100⟩, its edge within its esd, the result's range.
   - The families: the cube the box family's most special member (cube, square box, box), the
     octahedron and the rhombic dodecahedron each a family of its own (familyVerdict; the cube's
     pattern searched with its family).
   - The settings (the size's list, the engine's options), the words (what a phase is refined
     with, the solid's caption), the drawing (xrd-shape3d-model.js: the polyhedra's meshes, the
     exact ray test, the directions' cones; the view drawn on page3d.mjs's page).
   - Old projects: the six solids' settings and names as before; a result of v600's engine
     (rv-1) is not this engine's, so computed again as its project opens.
   Every test fails on v600 (and v599), which have none of these solids.
   - v602 (the user's request), each failing on v601: the Results' size chart charts a regular
     solid by its edge alone, the extents beside it in its lines and the CSV; a free shape said by
     its name, never its key, in the results' messages (the engine's words, unchanged, name the
     key: the card says the name), what a phase was refined with, the caption, the CSV.
   About 2.5 min. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { CIF, TETRA_CIF } from './fixtures.mjs';
import * as R from '../xrd-rietveld.js';
import * as B from '../xrd-broad.js';
import * as M from '../xrd-rv-model.js';
import * as H from '../xrd-rv-html.js';
import * as V from '../xrd-shape3d-model.js';
import { fakePage, install } from './page3d.mjs';

const SRT = M.prepPhase(fs.readFileSync(CIF, 'utf8'), 'SrTiO3.cif'), TET = M.prepPhase(TETRA_CIF, 'tetra.cif');
const LAM1 = 1.540598, X = Array.from({ length: 2001 }, (_, i)=> +(20 + i*0.04).toFixed(6));
const INSTR = { lam1: LAM1, lam2: 1.544426, ratio: 0.5, radius: 240, monochromator: false };
const IRF = { U: 0.0012, V: -0.0008, W: 0.0006, X: 0.006, Y: 0.012, asym: 0, zero: 0, transp: 0, lam1: LAM1, radius: 240 };
const phase = (shape, more = {}, Q = SRT) => ({ id: 1, name: Q.name, cell: Q.cell, constraint: Q.constraint, ops: Q.ops, atoms: Q.atoms, mass: Q.mass, color: '#888',
  size: true, shape, profile: 'lorentz', strain: 'iso', adp: 'overall', po: null, occ: null, faults: null, ...more });
const widthOf = D => R.K_SCHERRER*LAM1/(D*10)*180/Math.PI;
const WIDTH = { cube: 'Wcube', octahedron: 'Wocta', rhombdod: 'Wrdod' };
const NAMES = { cube: 'cube', octahedron: 'octahedron', rhombdod: 'rhombic dodecahedron' };
const near = (a, b, tol, what) => assert.ok(Math.abs(a - b) <= tol, `${what}: ${a} against ${b}`);
const unit = v => { const n = Math.hypot(...v); return v.map(x=> x/n); };
const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];

/* ---- The column lengths, against rays ---- */
// The solids of edge 1 by their faces' half-spaces n·y ≤ h: the cube's six, the polyhedra's.
const CUBE_FACES = [0, 1, 2].flatMap(i=> [1, -1].map(s=> ({ n: [0, 1, 2].map(j=> j === i ? s : 0), h: 0.5 })));
const facesOf = base => base === 'cube' ? CUBE_FACES : B.POLYHEDRA[base].faces;
const VOL = { cube: 1, octa: Math.SQRT2/3, rhombdod: 16*Math.sqrt(3)/9 };
// Rays along w through an N × N grid of the plane normal to it: ⟨L⟩_V = ΣL²/V and A(ℓ) = Σ(L − ℓ)₊/V,
// each cell's area h².
function rays(base, w, ls, N = 400){
  const F = facesOf(base), t = Math.abs(w[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const e1 = unit([w[1]*t[2] - w[2]*t[1], w[2]*t[0] - w[0]*t[2], w[0]*t[1] - w[1]*t[0]]), e2 = [w[1]*e1[2] - w[2]*e1[1], w[2]*e1[0] - w[0]*e1[2], w[0]*e1[1] - w[1]*e1[0]];
  const Rm = 1.25, h = 2*Rm/N;
  let L2 = 0; const A = ls.map(()=> 0);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++){
    const x = -Rm + (i + 0.5)*h, y = -Rm + (j + 0.5)*h, p = [0, 1, 2].map(k=> x*e1[k] + y*e2[k]);
    let lo = -Infinity, hi = Infinity;
    for (const f of F){
      const c = dot(f.n, w), d = f.h - dot(f.n, p);
      if (Math.abs(c) < 1e-15){ if (d < 0){ lo = 1; hi = 0; } continue; }
      if (c > 0) hi = Math.min(hi, d/c); else lo = Math.max(lo, d/c);
    }
    const L = Math.max(0, hi - lo);
    L2 += L*L; ls.forEach((l, k)=> { A[k] += Math.max(0, L - l); });
  }
  return { LV: L2*h*h/VOL[base], A: A.map(a=> a*h*h/VOL[base]) };
}
// A(ℓ) of a base along the unit w, as the engine's WPPM takes it.
const covOf = (base, w) => base === 'cube' ? l => B.covBase('cube', l, ...w.map(Math.abs)) : (pr => l => B.covBase(base, l, pr))(B.polyProfile(base, w));
/* The octahedron |x| + |y| + |z| ≤ r (edge r√2) and its copy shifted by ℓu overlap where, for each
   of its faces' normals n₁ = (1,1,1), n₂ = (1,1,−1), n₃ = (1,−1,1), n₄ = (−1,1,1), f = n·y lies in
   [−(r − ℓ·max(0, σ)), r − ℓ·max(0, −σ)], σ = n·u. In (f₂, f₃, f₄) (|det| 4) that is a box cut by
   the slab of f₁ = f₂ + f₃ + f₄: its volume by inclusion–exclusion, G(s) = Σ(−1)^|S|(s − W_S)₊³/6. */
function octaA(u, l){
  const r = Math.SQRT1_2, N = [[1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1]], sg = N.map(n=> dot(n, u));
  const Hi = sg.map(s=> r - l*Math.max(0, -s)), Lo = sg.map(s=> r - l*Math.max(0, s)), W = [1, 2, 3].map(i=> Hi[i] + Lo[i]);
  if (W.some(x=> x < 0) || Hi[0] + Lo[0] < 0) return 0;
  const G = s => { let g = 0; for (let m = 0; m < 8; m++){ const ws = [0, 1, 2].reduce((t, i)=> t + (m >> i & 1 ? W[i] : 0), 0), k = (m & 1) + (m >> 1 & 1) + (m >> 2 & 1); g += (k % 2 ? -1 : 1)*Math.max(0, s - ws)**3; } return g/6; };
  const sLo = Lo[1] + Lo[2] + Lo[3];
  return (G(sLo + Hi[0]) - G(sLo - Lo[0]))/4/VOL.octa;
}
let seed = 7;
const rnd = ()=> (seed = (seed*16807) % 2147483647)/2147483647;
const randomDir = ()=> { const z = 2*rnd() - 1, ph = 2*Math.PI*rnd(), s = Math.sqrt(1 - z*z); return [s*Math.cos(ph), s*Math.sin(ph), z]; };

test('the solids\' column lengths and common-volume functions against rays cast through them; exact where known; the octahedron\'s by its own closed form', ()=>{
  assert.ok(B.POLYHEDRA && B.POLYHEDRA.octa && B.POLYHEDRA.rhombdod, 'the octahedron and the rhombic dodecahedron are base bodies');
  assert.equal(typeof R.columnLengthV, 'function');
  near(B.POLYHEDRA.octa.vol, VOL.octa, 1e-14, 'the octahedron\'s volume');
  near(B.POLYHEDRA.rhombdod.vol, VOL.rhombdod, 1e-14, 'the rhombic dodecahedron\'s volume');
  assert.deepEqual([B.POLYHEDRA.octa.faces.length, B.POLYHEDRA.rhombdod.faces.length], [8, 12]);
  assert.ok(B.POLYHEDRA.octa.faces.every(f=> f.loop.length === 3) && B.POLYHEDRA.rhombdod.faces.every(f=> f.loop.length === 4));
  // every edge 1
  for (const base of ['octa', 'rhombdod']) for (const f of B.POLYHEDRA[base].faces) f.loop.forEach((p, i)=> near(Math.hypot(...p.map((x, k)=> x - f.loop[(i + 1) % f.loop.length][k])), 1, 1e-14, base + '\'s edge'));
  // exact: the cube's K_β (Langford & Wilson 1978), the octahedron's along a vertex and an edge, the rhombic
  // dodecahedron's along a threefold vertex
  const L = (base, w) => R.columnLengthV(base, w);
  const exact = [['cube', [1, 0, 0], 1], ['cube', [1, 1, 0], 2*Math.SQRT2/3], ['cube', [1, 1, 1], Math.sqrt(3)/2], ['octa', [0, 0, 1], Math.SQRT1_2], ['octa', [1, 1, 0], 0.75], ['rhombdod', [1, -1, 1], 1.375]];
  for (const [base, w, want] of exact) near(L(base, w), want, 1e-12, `${base} along [${w}]`);
  // against the rays, along directions where no face is within 3° of edge-on (the chord then drops
  // to 0 gradually at the shadow's edge, which the grid's cells integrate to O(h²); within 1° the
  // grid of 400 is 5·10⁻⁴ off): [321], [531] and random ones
  const ls = [0.15, 0.45, 0.8, 1.2], awayFrom = base => { let w; do w = randomDir(); while (facesOf(base).some(f=> Math.abs(dot(f.n, w)) < 0.05)); return w; };
  let worstL = 0, worstA = 0;
  for (const base of ['cube', 'octa', 'rhombdod']) for (const w of [unit([3, 2, 1]), unit([5, 3, 1]), ...Array.from({ length: 5 }, ()=> awayFrom(base))]){
    const ray = rays(base, w, ls), A = covOf(base, w);
    worstL = Math.max(worstL, Math.abs(L(base, w)/ray.LV - 1));
    ls.forEach((l, k)=> { worstA = Math.max(worstA, Math.abs(A(l) - ray.A[k])); });
  }
  assert.ok(worstL < 1e-4, 'the column lengths against the rays: ' + worstL);
  assert.ok(worstA < 1e-4, 'the common-volume functions against the rays: ' + worstA);
  // the octahedron's A against its closed form, over random directions and shifts
  let worstO = 0;
  for (let i = 0; i < 300; i++){ const w = randomDir(), A = covOf('octa', w); for (let k = 0; k < 5; k++){ const l = 1.5*rnd(); worstO = Math.max(worstO, Math.abs(A(l) - octaA(w, l))); } }
  assert.ok(worstO < 1e-12, 'the octahedron\'s A against its closed form: ' + worstO);
  // the cube's 48 operations; A(0) = 1, 0 at the support's end, 2∫A = ⟨L⟩_V (Simpson's rule, each
  // interval of its knots exact for a cubic)
  const ops = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].flatMap(p=> [0, 1, 2, 3, 4, 5, 6, 7].map(sgn=> v => p.map((j, i)=> (sgn >> i & 1 ? -1 : 1)*v[j])));
  for (const base of ['octa', 'rhombdod']) for (let i = 0; i < 20; i++){
    const w = randomDir(), l0 = L(base, w), pr = B.polyProfile(base, w);
    for (const op of ops) near(L(base, op(w)), l0, 1e-12, base + ' under the cube\'s operations');
    near(B.covBase(base, 0, pr), 1, 1e-14, 'A(0)'); assert.equal(B.covBase(base, pr.T, pr), 0);
    let s = 0;
    for (let m = 0; m + 1 < pr.K; m++){ const a = pr.k[m], b = pr.k[m + 1]; s += (b - a)/6*(B.covBase(base, a, pr) + 4*B.covBase(base, (a + b)/2, pr) + B.covBase(base, b - 1e-15*(b - a), pr)); }
    near(2*s, pr.LV, 1e-9, base + ': 2∫A');
    near(pr.LV, l0, 1e-14, base + ': the profile\'s ⟨L⟩_V');
  }
});

/* ---- The searches ---- */
// A pattern drawn at P (the engine's names) with the phase as `shape` by WPPM: the strongest point
// at `counts` over a background of 200, Gaussian noise of √counts from a fixed seed; over xs (X by
// default), with junk below 29° where asked (a foreign peak at 26.6° and a hump).
function draw(shape, P, { counts = 2e4, Q = SRT, xs = X, junk = false } = {}){
  let s = 12345;
  const u = ()=> { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0)/4294967296; };
  const nrm = ()=> Math.sqrt(-2*Math.log(u() || 1e-300))*Math.cos(2*Math.PI*u());
  const m = R.buildModel({ x: xs, y: xs.map(()=> 1), instr: INSTR, phases: [phase(shape, { profile: 'wppm' }, Q)] });
  const prof = Object.fromEntries(['U', 'V', 'W', 'X', 'Y', 'asym', 'zero', 'transp'].map(k=> [k, IRF[k]]));
  const yc = R.calc(m, { ...R.getParams(m), ...prof, bg0: 0, 'p1.scale': 1, ...P }).yc, S = counts/Math.max(...yc);
  return xs.map((t, i)=> { const l = yc[i]*S + 200 + (junk && t < 29 ? 9000*Math.exp(-(((t - 26.6)/0.1)**2)) + 600*Math.exp(-(((t - 19)/3)**2)) : 0);
    return Math.max(0, Math.round(l + Math.sqrt(l)*nrm())); });
}
// A solid of edge D (nm) turned by the quaternion q (none: its axes on the cell's).
const solidAt = (type, D, q = [1, 0, 0, 0]) => ({ ['p1.' + WIDTH[type]]: widthOf(D), ...Object.fromEntries(unit(q).map((x, i)=> ['p1.Q' + i, x])) });
const EXACT = { shapeLine: 'exact' };
const refineAs = (y, shape, { fit = EXACT, Q = SRT, family } = {}) => {
  const model = R.buildModel({ x: X, y, instr: INSTR, phases: [phase(shape, {}, Q)], ...(fit.shapeLine ? { shapeLine: fit.shapeLine } : null) });
  return { model, res: R.autoRefine(model, { standard: false, irf: IRF, fit, ...(family ? { family } : null) }) };
};
// The worker, its module run in Node: `self` a stand-in that keeps what it posts.
let posted = null, handler = null;
globalThis.self = { addEventListener: (t, f)=> { if (t === 'message') handler = f; }, postMessage: m => posted.push(structuredClone(m)) };
await import('../xrd-rietveld.worker.js');
const worker = data => { posted = []; handler({ data }); return posted.at(-1); };
const TRUE = { cube: 5, octahedron: 5, rhombdod: 4 };
const HABIT = { cube: '⟨100⟩', octahedron: '⟨111⟩', rhombdod: '⟨110⟩' };
const EXTENTS = { cube: [], octahedron: [['vertex to vertex', Math.SQRT2]], rhombdod: [['long diagonal', 4/Math.sqrt(3)], ['face to face', 2*Math.sqrt(2/3)]] };
// Each solid on its habit refined through the worker, once (read again by the size chart's test).
const habit = new Map();
const onHabit = type => habit.get(type) || habit.set(type, worker({ id: 1, x: X, y: draw(type, solidAt(type, TRUE[type])), varMul: null, instr: INSTR, phases: [phase(type)],
  opts: { standard: false, irf: IRF, fit: EXACT } })).get(type);

test('each on its cubic habit (fourfold axes on ⟨100⟩): kept, held, its faces on {100}, {111}, {110}, its edge within its esd; the card\'s lines and rows, the solid drawn', ()=>{
  for (const type of ['cube', 'octahedron', 'rhombdod']){
    const D = TRUE[type], out = onHabit(type);
    assert.equal(out.type, 'result', type + ': ' + (out.message || ''));
    const res = out.res, info = res.shapes && res.shapes[1];
    assert.ok(info, type + ': the shape kept: ' + (res.warnings || []).map(m=> m.text).join(' | '));
    assert.equal(info.type, type);
    assert.ok(info.keep.kept && info.keep.G > info.keep.need, type + ': the keep test');
    assert.equal(info.held, true, type + ': held on the lattice');
    // the card's lines
    const ph = res.phaseResults.find(g=> g.phase), line = lab => ph.lines.find(l=> l.label === lab);
    assert.equal(line('shape').value, `${NAMES[type]}, faces ⟂ ${HABIT[type]}, held on the lattice`);
    const rows = Object.fromEntries(res.table.filter(t=> /^shape_/.test(t.name)).map(t=> [t.name, t]));
    const edge = rows.shape_edge_nm;
    assert.ok(Math.abs(edge.value - D) <= 2*edge.esd, `${type}: the edge ${edge.value} ± ${edge.esd} against ${D}`);
    assert.ok(edge.esd > 0 && edge.esd < 0.02*D, type + ': its esd');
    assert.match(line('edge').value, /^\d\.\d{3}\(\d+\) nm$/);
    for (const [nm, k] of EXTENTS[type]){
      const r = rows[`shape_${nm.replace(/ /g, '_')}_nm`];
      near(r.value, k*edge.value, 1e-9, `${type}: ${nm}`); near(r.esd, k*edge.esd, 1e-9, `${type}: ${nm}'s esd`);
      assert.ok(line(nm), `${type}: its ${nm} said`);
    }
    // its three fourfold axes, each held on a ⟨100⟩, with its angular esd
    const axes = ph.lines.filter(l=> /^fourfold axis ∥ /.test(l.label));
    assert.deepEqual(axes.map(l=> l.label).sort(), ['fourfold axis ∥ [001]', 'fourfold axis ∥ [010]', 'fourfold axis ∥ [100]']);
    assert.ok(axes.every(l=> /^held ±\d/.test(l.value)), type + ': ' + axes.map(l=> l.value));
    const offs = Object.keys(rows).filter(k=> /_axis_.*_deg_off$/.test(k));
    assert.equal(offs.length, 3);
    assert.ok(offs.every(k=> rows[k].value === 0 && rows[k].esd > 0 && rows[k].esd < 5), type + ': the axes\' angles and esds');
    assert.equal(rows.shape_held_on_lattice.value, 1);
    // the solid the 3D view draws, its caption
    const s = res.solids[0];
    assert.deepEqual([s.type, s.kind, s.edge, s.extents.map(e=> e[0])], [type, 'regular', edge.value, EXTENTS[type].map(e=> e[0])]);
    s.dims.forEach(d=> near(d, (EXTENTS[type][0] ? EXTENTS[type][0][1] : 1)*edge.value, 1e-9, type + ': its extent along each fourfold axis'));
    assert.equal(s.dirs.length, 3);
    assert.ok(s.dirs.every(d=> d.esd > 0 && d.off === 0));
    const n = v => v < 10 ? v.toFixed(1) : v.toFixed(0);
    assert.equal(H.solidCaption(s), `${NAMES[type]}: edge ${n(edge.value)} nm${EXTENTS[type].map(([nm, k])=> `, ${nm} ${n(k*edge.value)} nm`).join('')}`);
  }
});

// A pattern's result as the card keeps it (xrd-rv-model.js resultRecord), and its CSV of results.
const LIST = [{ id: 1, color: '#888', prep: SRT }], FILE = { name: 's.xrdml', label: 's', x: X };
const kept = out => M.resultRecord({ ...out.res, irfRefused: false }, LIST, false, 1);
const resultsCsv = r => M.csvTables('', [{ ...FILE, y: X }], { [FILE.name]: r }, { curves: ()=> ({ c: { yc: X, bg: X } }), stale: ()=> false },
  { data: (v, d)=> v.toFixed(d), line: q => q.join(';') + '\n', decimal: '.' }).find(e=> e.name === 'rietveld_results.csv').text;

test('the Results\' size chart (v602): a regular solid by its one size, its edge, alone; the extents beside it in its lines and the CSV; the other solids each dimension', ()=>{
  for (const type of ['cube', 'octahedron', 'rhombdod']){
    const out = onHabit(type), r = kept(out), edge = r.table.find(t=> t.name === 'shape_edge_nm');
    assert.deepEqual([...M.sizesOf(r)], [[SRT.name, [{ v: edge.value, e: edge.esd, shape: true, kind: 'shape' }]]], type + ': the edge alone');
    const { marks, series } = M.sizeMarks([FILE], { [FILE.name]: r }, 'sample', ()=> '#888');
    assert.deepEqual(marks.filter(m=> m.v != null).map(m=> [m.v, m.e]), [[edge.value, edge.esd]], type + ': one point');
    assert.deepEqual([marks.filter(m=> m.label).map(m=> m.label), series.map(q=> q.name)], [[`${edge.value.toFixed(1)}±${edge.esd.toFixed(1)}`], [`${SRT.name}: free shape's dimensions`]]);
    // the extents beside it, the edge's scaled: in its lines and the CSV's rows
    const lines = out.res.phaseResults.find(g=> g.phase).lines.map(l=> l.label), csv = resultsCsv(r);
    for (const [nm, k] of EXTENTS[type]){
      const row = r.table.find(t=> t.name === `shape_${nm.replace(/ /g, '_')}_nm`);
      near(row.value, k*edge.value, 1e-9, `${type}: ${nm}`);
      assert.ok(lines.includes(nm), `${type}: its ${nm} said`);
      assert.ok(csv.includes(`s;${SRT.name};${row.name};${row.value.toFixed(8)};${row.esd.toFixed(8)};`), `${type}: its ${nm} in the CSV`);
    }
  }
  // The other solids keep each dimension measured (the worker's rows): a box's three edges, a
  // cylinder's diameter and height, a square box's sides' mean and its height.
  const rows = (...ns)=> ({ table: ns.map((name, i)=> ({ phase: 'P', name, value: 10 + i, esd: 0.5 })) });
  for (const ns of [['shape_edge_a_nm', 'shape_edge_b_nm', 'shape_edge_c_nm'], ['shape_height_axis_nm', 'shape_diameter_nm'], ['shape_side_a_b_mean_nm', 'shape_height_axis_nm']])
    assert.deepEqual(M.sizesOf(rows(...ns)).get('P').map(q=> q.v), ns.map((_, i)=> 10 + i), ns.join());
});

// The largest angle (°) of a frame's axes from the truth's, modulo the cubic class and the solid's own
// 24 rotations (the axes as a set, each up to its sign).
function misorientation(frame, q){
  const [w, x, y, z] = unit(q), Rt = [[1 - 2*(y*y + z*z), 2*(x*y + z*w), 2*(x*z - y*w)], [2*(x*y - z*w), 1 - 2*(x*x + z*z), 2*(y*z + x*w)], [2*(x*z + y*w), 2*(y*z - x*w), 1 - 2*(x*x + y*y)]];
  let best = 180;
  for (const p of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]]) for (let sgn = 0; sgn < 8; sgn++){
    const C = v => p.map((j, i)=> (sgn >> i & 1 ? -1 : 1)*v[j]);
    best = Math.min(best, Math.max(...frame.map(f=> Math.min(...Rt.map(t=> Math.acos(Math.min(1, Math.abs(dot(C(f), t))))*180/Math.PI)))));
  }
  return best;
}
const TURNED = [Math.cos(10*Math.PI/180), ...unit([1, 2, 3]).map(x=> x*Math.sin(10*Math.PI/180))];

test('each turned 20° about [123]: free, its orientation found within its 95 % radius, its edge within its esd and its interval', ()=>{
  for (const type of ['cube', 'octahedron', 'rhombdod']){
    const D = 4, { model, res } = refineAs(draw(type, solidAt(type, D, TURNED), { counts: 5e4 }), type), info = res.shapes[1];
    assert.ok(info, type + ': the shape kept: ' + res.warnings.map(m=> m.text).join(' | '));
    assert.equal(info.held, false, type + ': its orientation free');
    const sh = R.shapeOf(model, res.params, 0, res), [e] = sh.dims;
    assert.deepEqual([sh.type, sh.kind, e.name, sh.sets.length, sh.sets[0].axes], [type, 'regular', 'edge', 1, [0, 1, 2]]);
    assert.ok(Math.abs(e.D - D) <= 2*e.Desd && e.lo <= D && D <= e.hi, `${type}: the edge ${e.D} ± ${e.Desd} [${e.lo}, ${e.hi}] against ${D}`);
    const off = misorientation(sh.solid.frame, TURNED);
    assert.ok(off <= sh.sets[0].radius, `${type}: ${off.toFixed(2)}° from the truth, its radius ${sh.sets[0].radius.toFixed(2)}°`);
    assert.ok(off < 2, `${type}: ${off}°`);
    // the axes' esds read within the 45° a fourfold axis's turn can mean
    assert.ok(sh.axes.every(a=> a.resolved && a.esdAngle > 0 && a.esdAngle < 45), type + ': ' + sh.axes.map(a=> a.esdAngle));
    // the turn's profile followed to 45° at most
    assert.ok(sh.axes.length === 3 && info.starts >= 3);
  }
});

test('the octahedron on a tetragonal cell: held, its vertices on [001] and ⟨100⟩; the cube by the Lorentzian line (the default): kept, held, its edge read long', ()=>{
  const { model, res } = refineAs(draw('octahedron', solidAt('octahedron', 5), { Q: TET }), 'octahedron', { Q: TET }), info = res.shapes[1];
  assert.ok(info && info.held, 'held: ' + res.warnings.map(m=> m.text).join(' | '));
  const sh = R.shapeOf(model, res.params, 0, res);
  assert.deepEqual(sh.axes.map(a=> a.label).sort(), ['[001]', '⟨100⟩', '⟨100⟩']);
  assert.ok(sh.axes.every(a=> a.angle < 1e-6));
  assert.ok(Math.abs(sh.dims[0].D - 5) <= 2*sh.dims[0].Desd, `the edge ${sh.dims[0].D} ± ${sh.dims[0].Desd}`);
  // The Lorentzian line: Scherrer's reading, ⟨L⟩_V 13–25 % long (RIETVELD.md §10.3).
  const lz = refineAs(draw('cube', solidAt('cube', 5)), 'cube', { fit: {} });
  assert.ok(lz.res.shapes[1] && lz.res.shapes[1].held, 'kept and held: ' + lz.res.warnings.map(m=> m.text).join(' | '));
  assert.equal(lz.res.models[1].profile, 'lorentz');
  const D = R.shapeOf(lz.model, lz.res.params, 0, lz.res).dims[0].D;
  assert.ok(D > 5.2 && D < 7, 'the Lorentzian edge ' + D);
});

test('on a Partial window (v600): an octahedron refined on 30–100° of a pattern with junk below: kept, held, its edge within its esd, the result\'s range', ()=>{
  // The card's run (xrd-rv-model.js payloadFor): the window's points alone, refined as the worker refines them.
  const XW = Array.from({ length: 2251 }, (_, i)=> +(10 + i*0.04).toFixed(6)), y = draw('octahedron', solidAt('octahedron', 5), { xs: XW, junk: true });
  const PH = { id: 1, color: '#888', prep: SRT, ...M.defSettings(), off: {} };
  PH.dep = { ...PH.dep, size: 'octahedron' };
  const f = { name: 's.xrdml', label: 's', x: XW, y, instr: INSTR };
  const pay = M.payloadFor(f, { ph: [PH], std: null, start: 'cif', hold: [], fit: EXACT, win: { on: true, lo: 30, hi: 100 }, irf: IRF, fell: [], bgFreed: [], n: 1, done: 0 }, {}, false);
  assert.deepEqual([pay.x[0], pay.x.at(-1), pay.phases[0].shape], [30, 100, 'octahedron'], 'the window\'s points, the octahedron');
  const fit = R.fitSettings(pay.opts.fit), model = R.buildModel({ x: pay.x, y: pay.y, varMul: pay.varMul, instr: pay.instr, phases: pay.phases, bgDegree: fit.bgDegree, bgInv: fit.bgInv, cellRange: fit.cellRange, shapeLine: fit.shapeLine });
  const res = R.autoRefine(model, { standard: false, irf: pay.opts.irf, fit }), info = res.shapes[1];
  assert.ok(info && info.held, 'kept and held: ' + res.warnings.map(m=> m.text).join(' | '));
  assert.ok(res.stats.chi2 < 1.3, 'the junk outside it: χ²_ν ' + res.stats.chi2);
  const sh = R.shapeOf(model, res.params, 0, res), e = sh.dims[0];
  assert.deepEqual([sh.type, sh.faces.label, sh.axes.map(a=> a.label)], ['octahedron', '⟨111⟩', ['⟨100⟩', '⟨100⟩', '⟨100⟩']]);
  assert.ok(Math.abs(e.D - 5) <= 2*e.Desd, `the edge ${e.D} ± ${e.Desd}`);
  assert.deepEqual(M.resultRecord({ ...res, irfRefused: false }, [PH], false, 1, pay.range).range, [30, 100], 'the result keeps its range');
});

test('the families: the cube the box family\'s most special member; the octahedron and the rhombic dodecahedron families of their own', ()=>{
  // The cube's pattern searched with its family ('general': the square box, its nested partner, and
  // the box, the elliptic cylinder and the ellipsoid): the box family, the cube.
  const { res } = refineAs(draw('cube', solidAt('cube', 5)), 'cube', { family: 'general' }), info = res.shapes[1];
  assert.ok(info && info.family, 'the cube kept, its family compared: ' + res.warnings.map(m=> m.text).join(' | '));
  assert.deepEqual(info.family.fits.map(x=> x.type).sort(), ['box', 'cube', 'ellcyl', 'ellipsoid', 'sqbox']);
  assert.deepEqual([info.family.family, info.family.solid, info.family.determined], ['box', 'cube', true]);
  const f = (type, chi2, flagged = false) => ({ type, chi2, P: 10, flagged });
  // the box family's chain, each step against the 95 % χ² of its extra parameters (1: 3.84, 2: 5.99)
  let v = R.familyVerdict([f('cube', 1000), f('sqbox', 997), f('box', 996), f('ellipsoid', 1100)], { chi2: 1200, P: 8 }, 1);
  assert.deepEqual([v.family, v.solid, v.nested], ['box', 'cube', { general: 'box', special: 'cube', delta: 4, need: 5.99, supported: false }]);
  v = R.familyVerdict([f('cube', 1000), f('sqbox', 990), f('box', 988)], { chi2: 1200, P: 8 }, 1);
  assert.deepEqual([v.solid, v.nested.special, v.nested.supported], ['sqbox', 'sqbox', false]);
  v = R.familyVerdict([f('cube', 1000), f('box', 993)], { chi2: 1200, P: 8 }, 1);
  assert.deepEqual([v.solid, v.nested.need], ['box', 5.99]);
  // the octahedron and the rhombic dodecahedron: families of their own, beside the box's
  v = R.familyVerdict([f('octahedron', 950), f('rhombdod', 990), f('cube', 1000), f('box', 999)], { chi2: 1200, P: 8 }, 1);
  assert.deepEqual([v.family, v.by, v.solid, v.nested, v.determined, v.within], ['oct', 'octahedron', 'octahedron', null, true, ['oct']]);
  assert.deepEqual(Object.keys(v.rivals).sort(), ['ball', 'box', 'oct', 'rd']);
});

/* ---- The settings, the words, the drawing ---- */
test('the settings and the words: the three in the size\'s list, the engine\'s options, what a phase is refined with', ()=>{
  const list = M.MODE.size.list;
  assert.deepEqual(list.slice(-3), [['cube', 'free shape: cube'], ['octahedron', 'free shape: octahedron'], ['rhombdod', 'free shape: rhombic dodecahedron']]);
  for (const type of ['cube', 'octahedron', 'rhombdod']){
    const p = { on: { ...M.defSettings().on }, dep: { ...M.defSettings().dep, size: type } };
    assert.deepEqual(M.cleanSettings(p, M.defSettings()).dep.size, type, type + ': kept');
    const e = M.engineOf(p, false);
    assert.equal(e.shape, type);
    assert.equal(H.modelsLine(e, false), `free shape: ${NAMES[type]} · Lorentzian · microstrain isotropic · B from the CIF`);
    assert.equal(H.modelsLine({ ...e, shape: false }, false, type), `isotropic size (a free ${NAMES[type]} searched, not kept) · Lorentzian · microstrain isotropic · B from the CIF`);
    // the engine takes it: its width, three turns; drawn by the Lorentzian line, by its exact line
    // (WPPM) and over a log-normal distribution of sizes, each line's area the same
    const m = R.buildModel({ x: X, y: X.map(()=> 1), instr: INSTR, phases: [phase(type)] }), q = m.phases[0];
    assert.deepEqual([q.shapeType, q.iW.map(i=> m.par[i].name), q.iR.length], [type, ['p1.' + WIDTH[type]], 3]);
    assert.equal(R.shapeNamed({ ['p1.' + WIDTH[type]]: 0.2, 'p1.R1': 0 }, 'p1.'), type);
    const areas = [{ lorentzShape: true }, { profile: 'wppm' }, { profile: 'lognormal' }].map(o=>{
      const mm = R.buildModel({ x: X, y: X.map(()=> 1), instr: INSTR, phases: [phase(type, o)] });
      const yc = R.calc(mm, { ...R.getParams(mm), bg0: 0, 'p1.scale': 1, 'p1.LS': 0.3, ...solidAt(type, 4, TURNED) }).yc;
      assert.ok(yc.every(Number.isFinite) && Math.max(...yc) > 0, type + ': drawn');
      return yc.reduce((t, v)=> t + v, 0);
    });
    areas.forEach(a=> near(a/areas[0], 1, 0.02, type + ': the lines\' area'));
  }
  assert.match(H.solidCaption({ type: 'rhombdod', kind: 'regular', dims: [9.2, 9.2, 9.2], edge: 4, extents: [['long diagonal', 9.24], ['face to face', 6.53]] }),
    /^rhombic dodecahedron: edge 4\.0 nm, long diagonal 9\.2 nm, face to face 6\.5 nm$/);
});

// Every solid by its name, never its key (v602): the key is the state's and the engine's alone.
const ALL_NAMES = { ellipsoid: 'ellipsoid', spheroid: 'spheroid', cylinder: 'cylinder', ellcyl: 'elliptic cylinder', box: 'box', sqbox: 'square-based box', ...NAMES };
const KEYED = /\b(ellcyl|sqbox|rhombdod)\b/;
test('a free shape said by its name, never its key (v602): the results\' messages, what a phase was refined with, the solid\'s caption, the CSV', ()=>{
  // A 5 nm sphere searched as a square box, an elliptic cylinder, a rhombic dodecahedron: not
  // kept, the engine's message (its words name the key: xrd-rietveld.js, unchanged) said with
  // the solid's name, as what the phase was refined with says it.
  const y = draw(false, { 'p1.Ys': widthOf(5) }), irf = ()=> IRF, stale = ()=> false;
  for (const type of ['sqbox', 'ellcyl', 'rhombdod']){
    const out = worker({ id: 1, x: X, y, varMul: null, instr: INSTR, phases: [phase(type)], opts: { standard: false, irf: IRF, fit: EXACT } });
    assert.equal(out.type, 'result', type + ': ' + (out.message || ''));
    const r = kept(out);
    assert.ok(r.warnings.some(m=> m.text.includes(`the free shape (${type}) is not supported by the data`)), type + ': the engine\'s words');
    const html = H.resultsHtml({ r, std: false, shown: LIST, n: 1, any: 1, irf, stale }), line = H.fitLineHtml(LIST, r, true, M.fitUsed(r), false);
    assert.match(html, new RegExp(`${SRT.name}: the free shape \\(${ALL_NAMES[type]}\\) is not supported by the data \\(`), type + ': said by its name');
    assert.match(line, new RegExp(`isotropic size \\(a free ${ALL_NAMES[type]} searched, not kept\\)`));
    for (const t of [html, line, resultsCsv(r)]) assert.doesNotMatch(t, KEYED, type + ': its key nowhere');
  }
  // Each solid's every message so (the engine's four: carried, kept isotropic, not supported,
  // not refined), after its box's icon; a key not a solid's, and words of no free shape, as they are.
  const said = text => H.resultsHtml({ r: { params: {}, stats: {}, irf: IRF, warnings: [{ kind: 'info', text }] }, std: false, shown: [], n: 1, any: 1, irf, stale });
  for (const [type, name] of Object.entries(ALL_NAMES)){
    for (const t of ['is the last result\'s, held at its values and not searched again.', 'was not supported by the data in the last result, which kept the isotropic size: held so (the shape ticked), not searched again.',
      'is not supported by the data (its gain over the isotropic size, 3.1 χ²_ν, needs over 13.2 for its Laue class): the isotropic size is kept.', 'could not be refined; the isotropic size is kept.'])
      assert.ok(said(`P: the free shape (${type}) ${t}`).includes(`</svg>P: the free shape (${name}) ${t}`), type + ': ' + t);
    assert.ok(H.solidCaption({ type, kind: type in NAMES ? 'regular' : 'plate', dims: [5, 5, 2], edge: 5, extents: [] }).startsWith(name + (type in NAMES ? ':' : ', plate:')), type + ': its caption');
  }
  assert.ok(said('P: the free shape (x) could not be refined.').includes('</svg>P: the free shape (x) could not be refined.'));
  assert.ok(said('Refined from the last result.').includes('</svg>Refined from the last result.'));
  // the settings' list, by name
  assert.deepEqual(M.MODE.size.list.slice(1), Object.entries(ALL_NAMES).map(([k, t])=> [k, 'free shape: ' + t]));
});

test('the drawing: the polyhedra\'s meshes and exact ray test, the cube a box, their directions\' cones; each drawn by the view', async ()=>{
  const I3 = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const dirs = [{ label: '[100]', vec: [1, 0, 0], axis: [1, 0, 0], esd: 0.4, off: 0 }, { label: '[010]', vec: [0, 1, 0], axis: [0, 1, 0], esd: 0.5, off: 0 }, { label: '[001]', vec: [0, 0, 1], axis: [0.05, 0, 0.9987], esd: 2, off: 2.9 }];
  const SOL = { cube: [5, 5, 5], octahedron: [7.07, 7.07, 7.07], rhombdod: [9.24, 9.24, 9.24] };
  const KIND = { cube: 'box', octahedron: 'poly', rhombdod: 'poly' }, FACES = { cube: 6, octahedron: 8, rhombdod: 12 }, VERTS = { cube: 8, octahedron: 6, rhombdod: 14 };
  for (const type of ['cube', 'octahedron', 'rhombdod']){
    assert.equal(V.TYPE_NAMES[type], NAMES[type]);
    const m = V.buildModel({ type, dims: SOL[type], frame: I3, cell: I3, dirs });
    assert.deepEqual([m.type, m.kind, m.open], [type, KIND[type], [false, false, false]]);
    // the mesh: one face a face, closed (Euler: V − E + F = 2), every normal outward
    const { V: vs, F, edges } = m.mesh;
    assert.deepEqual([vs.length, F.length, vs.length - edges.length + F.length], [VERTS[type], FACES[type], 2]);
    assert.ok(F.every(f=> dot(f.n, f.v.map(i=> vs[i]).reduce((c, p)=> c.map((x, k)=> x + p[k]/f.v.length), [0, 0, 0])) > 0));
    assert.ok(edges.every(e=> e.crease), 'every edge a crease');
    // the ray test: from the centre along a fourfold axis to its vertex (the cube's face), along a
    // face normal to the face, and a ray that misses
    const a = SOL[type][0]/2, f = m.kind === 'poly' ? m.poly.faces[0] : { n: [1, 0, 0], h: a };
    near(V.rayExit(m, 0, 0, 0, 1, 0, 0), a, 1e-12, type + ' along x');
    near(V.rayExit(m, 0, 0, 0, ...f.n), f.h, 1e-12, type + ' along a face normal');
    assert.ok(Number.isNaN(V.rayExit(m, 0, 2*a, 0, 1, 0, 0)), type + ': a miss');
    near(m.Rs, type === 'cube' ? a*Math.sqrt(3) : a, 1e-12, type + '\'s radius');
    // the directions with their cones
    assert.deepEqual(m.dirs.map(d=> [d.det, d.cones.length]), [[true, 2], [true, 2], [true, 2]]);
    assert.match(V.describeSolid(m, ''), new RegExp(`^Crystallite shape in 3D: ${NAMES[type]} `));
  }
  // drawn by the view on a page in Node, its caption the solid's
  const { shapeView } = await import('../xrd-shape3d.js');
  for (const type of ['octahedron', 'rhombdod']){
    const page = fakePage();
    install(page, 2);
    const box = page.document.createElement('div');
    box.clientWidth = 300;
    const view = shapeView(box, {}), canvas = box.kids[0].kids[0], cap = box.kids[0].kids[1];
    view.set({ type, dims: SOL[type], frame: I3, cell: I3, dirs, caption: NAMES[type] + ': edge 5.0 nm' });
    page.flush();
    assert.ok(page.log.length > 1000, type + ': drawn');
    assert.equal(cap.textContent, NAMES[type] + ': edge 5.0 nm');
    assert.match(canvas.getAttribute('aria-label'), new RegExp(`^Crystallite shape in 3D: ${NAMES[type]}: edge 5\\.0 nm\\. Directions: \\[100\\] ±0\\.4°`));
    view.destroy();
  }
});

/* ---- Old projects ---- */
test('old projects: the six solids\' settings and names as before; a result of v600\'s engine computed again by this one', ()=>{
  // a result of v600's engine: not this engine's, so computed again as its project opens (xrd-rv-model.js current)
  assert.equal(R.ENGINE_ID, 'rv-2');
  assert.deepEqual([M.current({ params: {}, engine: 'rv-1' }), M.current({ params: {}, engine: R.ENGINE_ID })], [false, true]);
  // the list as v600 had it, the three after it
  assert.equal(M.MODE.size.list.length, 10);
  assert.deepEqual(M.MODE.size.list.slice(0, 7), [['iso', 'isotropic'], ['ellipsoid', 'free shape: ellipsoid'], ['spheroid', 'free shape: spheroid'], ['cylinder', 'free shape: cylinder'],
    ['ellcyl', 'free shape: elliptic cylinder'], ['box', 'free shape: box'], ['sqbox', 'free shape: square-based box']]);
  for (const shape of ['ellipsoid', 'spheroid', 'cylinder', 'ellcyl', 'box', 'sqbox']){
    const p = { on: { ...M.defSettings().on }, dep: { ...M.defSettings().dep, size: shape } };
    assert.equal(M.cleanSettings(p, M.defSettings()).dep.size, shape);
    assert.equal(R.shapeNamed({ ...Object.fromEntries(R.buildModel({ x: X, y: X.map(()=> 1), instr: INSTR, phases: [phase(shape)] }).par.filter(q=> q.kind === 'shape' && /\.[EW]/.test(q.name)).map(q=> [q.name, 0.1])) }, 'p1.'), shape);
  }
  // the box family's verdict as v600 gave it where no cube was searched (its general member against its special one, 3.84)
  const f = (type, chi2) => ({ type, chi2, P: 10, flagged: false }), v = R.familyVerdict([f('sqbox', 1000), f('box', 995)], { chi2: 1200, P: 8 }, 1);
  assert.deepEqual([v.solid, v.nested], ['box', { general: 'box', special: 'sqbox', delta: 5, need: 3.84, supported: true }]);
});
