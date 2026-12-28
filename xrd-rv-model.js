/* =========================================================
   XRPD — the Rietveld card's calculations, which touch no page (xrd-rv.js wires them to
   the card; tests/rvmodel.test.mjs calls them in Node): a phase read from its CIF; its
   fitting modes, the start and the Refinement settings, made valid, and the card's state
   saved and read back; what a run sends the worker and what the card keeps of its answer;
   what a result is drawn with (its phases, curves, ticks and sizes), and what one of another
   engine is computed again with (v590); the CSVs. The ticks' rows are drawn on a plot handed in
   (drawTicks: v629, the Rietveld card's and a Scherrer card's, one code), which touches the page
   only when called. And (v559,
   out of createRietveld) the card's state S as xrd-rv.js keeps it: its phases, a phase
   added and removed, the Refinement entries taken or refused, a run's start and its words,
   the keys its views are kept under and what they are drawn from (the pattern's frame, the
   stacked plot, the sizes' points, Williamson–Hall's), the state saved and put back, what it
   shows beside it. (v600) Its window (xrd-win.js): the points a refinement takes, those a
   result was refined on.
========================================================= */
import { parseCif, expandAtoms, structureCell, checkComposition, cellMass, metric, reflections } from './xrd-cryst.js';
import { readXrdmlInstrumentText } from './xrd-instr.js';
import { ENGINE_ID, buildModel, calc, fitSettings, phaseSites, bgInvOn, shapeNamed, tickLabels, axialOffWith, SHAPE_NAME } from './xrd-rietveld.js';
import { spaceGroupName, spaceGroupSymbol } from './xrd-sg.js';
import { fixed, isFixed, isObj, own, setOwn } from './db.js';
import { MSG } from './xrd-math.js';
import { decodeText, fieldNum } from './textdata.js';
import { lineItem } from './alerts.js';
import { WHOLE, winOf, winAt, winIdx, winKey, winText, winNum, winState, rangeOf } from './xrd-win.js';

const PHASE_COLORS = ['#d4a72c', '#c77dff', '#ff8a65', '#7cc4ff', '#e05f8a', '#9ccc65'];

/* A phase from a CIF: the atoms of the whole cell, and the symmetry the structure has.
   A file in P1 (as Materials Project gives them) lists every atom with no symmetry, so
   the symmetry is found from the atoms (findSymmetry): it decides how the cell is
   refined — a cubic cell by a alone, not by six free lengths and angles. The atoms are
   taken as that symmetry places them (within the rounding of the file), and a structure
   whose lattice is finer than the file's cell (a supercell, a hexagonal structure in its
   orthohexagonal cell) is refined in its own cell (structureCell). A file with its own
   operations is expanded with them, and checked against its formula and Z, which catches
   the commonest mistake, coordinates of one origin choice with the operations of the
   other. */
function prepPhase(text, fileName){
  const cif = parseCif(text);
  if (!cif || !cif.cell || !cif.sites || !cif.sites.length) throw new Error('No cell or no atom sites in this CIF.');
  const own = cif.ops && cif.ops.length > 1;
  const atoms = expandAtoms(own ? cif.ops : [], cif.sites);
  const sc = structureCell(cif.cell, atoms), sym = sc.sym;
  const comp = checkComposition(atoms, cif.formulaSum, cif.Z, { structural: cif.formulaStructural, sumAsCell: true });
  // (cautions, v571: what the Structure box says as a warning, ALERTS-REVIEW.md X13: to v570
  // a grey note among the others)
  const notes = [], warnings = [...(cif.warnings || [])], cautions = [];
  if (sc.basis){
    const c = sc.cell, r = v => +v.toFixed(4), V = metric(c).V/metric(cif.cell).V;
    notes.push(`the structure repeats on a lattice finer than the file's cell: refined in its own cell, a ${r(c.a)}, b ${r(c.b)}, c ${r(c.c)} Å, α ${r(c.alpha)}, β ${r(c.beta)}, γ ${r(c.gamma)}° (${+V.toFixed(4)}× the file's volume; the same pattern)`);
  }
  // (a file without operations: its symmetry found from the atoms is in the structure's
  // details, "from the atoms" and its operations, not a note)
  if (own && (sym.order !== cif.ops.length || sc.basis)) notes.push(`${cif.ops.length} operations in the file; the structure has ${sym.order}${sc.basis ? ' in its own cell' : ''}`);
  // A cell refined by one common scale (no conventional setting found): its axial ratios
  // and angles stay the file's, which the user should know.
  if (sym.constraint && sym.constraint.kind === 'isotropic' && sym.constraint.note) notes.push(sym.constraint.note);
  if (sym.bSpread > 0.01) notes.push(`the B of atoms the symmetry makes equivalent differed (by up to ${+sym.bSpread.toFixed(2)} Å² from their mean): each takes its site's mean`);
  if (sym.group === false) warnings.push(MSG.warn('The symmetry found from the atoms does not close into a group at any tolerance tried (atoms of one kind within 0.01 Å of each other?): the operations used may be incomplete.'));
  if (comp && !comp.ok && comp.message) warnings.push(MSG.warn(comp.message));
  else if (comp && comp.note) cautions.push(comp.note);
  // The sites, named as the engine names them (phaseSites): what Site occupancy offers.
  const sites = phaseSites(sc.cell, sc.atoms, sym.ops).sites.map(st=> ({ label: st.label, element: st.element, n: st.members.length }));
  // The space group the file names, else the one its atoms have (xrd-sg.js).
  const named = spaceGroupName(cif.hm);
  let sg = named;
  if (!sg){ try { sg = spaceGroupSymbol(sc.cell, sym.ops, sym.constraint); } catch(e){ sg = null; } }
  return {
    name: cif.name || (fileName || '').replace(/\.cif$/i, ''), file: fileName || '', formula: cif.formulaSum || '', sites,
    cell: sc.cell, ops: sym.ops, atoms: sc.atoms, system: sym.system, constraint: sym.constraint, order: sym.order,
    mass: cellMass(sc.atoms), notes, cautions, warnings, ownCell: !!sc.basis, Z: cif.Z || null,
    sg: sg || null, sgFrom: named ? 'cif' : sg ? 'atoms' : null, src: textKey(text),
  };
}
// A text's content as a short key: FNV-1a over its characters, and its length.
function textKey(s){
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36) + '.' + s.length;
}
/* prepPhase by the CIF's text and the file's name (which names a phase whose CIF has none):
   an undo, a redo or a tab switch restores every phase, and each was read again there (to
   v483), its CIF parsed and its symmetry found anew. What it gives is shared by the phases
   of that text, every card's, and nothing changes it. The last 32 read are kept. */
const PREPS = new Map();
function prepOf(text, fileName){
  const k = (fileName || '') + '\n' + text;
  let q = PREPS.get(k);
  if (q){ PREPS.delete(k); PREPS.set(k, q); return q; }
  q = prepPhase(text, fileName);
  PREPS.set(k, q);
  if (PREPS.size > 32) PREPS.delete(PREPS.keys().next().value);
  return q;
}
/* CIF files read (fileList: File objects): each one's text, its encoding found as the text
   files' are (textdata.js: UTF-16 too, which file.text(), UTF-8 alone, read as no CIF to
   v493), and its phase (prepOf); one that cannot be read, its name and why. A file dropped
   may be any (the pickers offer .cif alone): one not named so is read all the same, a CIF
   under another name taken and anything else said (parseCif: "Not a CIF: …"), but not one
   larger than any CIF of a phase, a pattern or an image. The Rietveld card's phases and,
   from v575, a Scherrer card's samples' CIFs (to v574 the Rietveld card's own loop).
   → { got: [{ text, file, prep }], errs: [[file, why]] } */
async function readCifs(fileList){
  const got = [], errs = [];
  for (const file of fileList){
    try {
      if (!/\.cif$/i.test(file.name) && file.size > 4e6) throw new Error('not a CIF file (.cif).');
      const text = decodeText(new Uint8Array(await file.arrayBuffer()));
      got.push({ text, file: file.name, prep: prepOf(text, file.name) });
    } catch(e){ errs.push([file.name, e.message]); }
  }
  return { got, errs };
}
// The cell a phase is refined in, as a key: a result refined in another (the file's, before
// v426 re-expressed supercells and orthohexagonal cells) does not belong to the phase now.
const cellKey = c => [c.a, c.b, c.c, c.alpha, c.beta, c.gamma].map(v=> +(+v).toFixed(6)).join();
/* A result is never changed once written (a new one replaces it): frozen, deep, it is shared
   by the undo states it is in and by the curves drawn from it; its lists of numbers or
   names fixed instead (db.js: shared by a state parked; a double frozen takes twice the
   memory). (A typed array cannot be frozen; a result holds none.) */
function frozen(v){
  if (Array.isArray(v) && (isFixed(v) || !v.some(isObj))) return fixed(v);
  if (v && typeof v === 'object' && !ArrayBuffer.isView(v) && !Object.isFrozen(v)){ Object.freeze(v); for (const k in v) frozen(v[k]); }
  return v;
}

// The texture's axes, and a result's models as the engine takes them (curvesOf). (The
// crystallite shapes by their names: xrd-rietveld.js SHAPE_NAME.)
const TEXTURE_AXES = ['100', '010', '001', '110', '111'];
const profileOpt = v => v === 'wppm' || v === 'lognormal' ? v : 'lorentz';
const strainOpt = v => v === 'aniso' ? 'aniso' : 'iso';
// Planar faults: the planes' family and the displacement (conventional indices), the
// common kinds named.
const FAULTS = [['111:1/6<112>', '{111} ⅙⟨112⟩, fcc stacking'], ['001:1/3<1-10>', '(001) ⅓⟨1-10⟩, hexagonal stacking'], ['100:1/2<111>', '{100} ½⟨111⟩, Ruddlesden–Popper'],
  ['100:1/2<110>', '{100} ½⟨110⟩, antiphase'], ['111:1/2<110>', '{111} ½⟨110⟩, antiphase'], ['110:1/2<110>', '{110} ½⟨110⟩']];
const adpOpt = v => v === 'overall' || v === 'site' || v === 'aniso' ? v : 'cif';

/* The fitting modes of a phase (the settings modal, a row each): each switched on or off
   and, when on, refined at a depth. The engine's options follow from them (engineOf): a
   mode off is the engine's "none" — no size or strain broadening (size false, strain
   'off'), the Lorentzian profile, no faults, the CIF's B, no texture. The defaults are
   v428's: an isotropic size and strain, the rest off. */
const MODES = [
  { k: 'size', label: 'Crystallite size', on: true, list: [['iso', 'isotropic'], ...Object.entries(SHAPE_NAME).map(([k, t])=> [k, 'free shape: ' + t])],
    title: "The crystallites' size broadening, Y_s/cosθ above the instrument's. Off: none (Y_s held at 0). Isotropic: one size. Free shape: a solid of any proportions and orientation (a cube, an octahedron or a rhombic dodecahedron: of one size, its edge), each reflection of a family with its own width, drawn by the size line the Refinement settings choose (Shape size line: a Lorentzian by default, or its exact line, WPPM, the more accurate; WPPM always under the WPPM profile); it tries several starting shapes (tens of seconds a sample, minutes with many reflections or log-normal sizes) and is kept only when its gain over the isotropic size is over what noise gives a sphere in the phase's Laue class. Size models need the standard's profile" },
  { k: 'wppm', label: 'WPPM (size profile)', on: false, list: [['wppm', 'one size'], ['lognormal', 'log-normal sizes']],
    title: "The size broadening's profile. Off: a Lorentzian, the size read with Scherrer's K = 0.9 (an apparent size: spheres of one size read 1.0–1.7 times theirs); a free shape is drawn so too unless the Refinement settings ask for its exact line (Shape size line). On: Whole Powder Pattern Modelling, each line the Fourier transform of the crystallites' own common-volume function with the instrument's, the strain's and the faults' coefficients: the true dimensions, of one size or over a log-normal distribution of sizes (σ refined). Needs the crystallite size and the standard's profile" },
  { k: 'strain', label: 'Microstrain', on: true, list: [['iso', 'isotropic'], ['aniso', 'anisotropic (Stephens)']],
    title: "Off: none (X_s held at 0). Isotropic: one microstrain, the Lorentzian 4ε·tanθ. Anisotropic (Stephens): ε² a quartic form of the reflection's direction that the Laue group leaves unchanged (1 more term for a cubic phase, up to 14 for a triclinic one): a strain that depends on hkl. Anisotropic needs the standard's profile" },
  { k: 'faults', label: 'Planar faults', on: false, list: FAULTS,
    title: "Planar faults (after Warren) on the planes of a family, each displacing the crystal beyond it by a vector of the family: a reflection whose h·R is not an integer broadens (by parity, not by order). Refined: the probability per plane. Needs the standard's profile" },
  { k: 'adp', label: 'Displacement parameters', on: false, list: [['overall', 'one ΔB'], ['site', 'B per site'], ['aniso', 'U per site, anisotropic']],
    title: "Off: the CIF's B, held (0.5 Å² for every atom where the CIF gives none; a B 0.5 Å² off goes into the strain and the size, 10–20 % in the size). On: one ΔB added to every atom's B; one B per crystallographic site; or Uⁱʲ per site, those its symmetry leaves free. Each is strongly correlated with the scale, the background and, on broad peaks, the widths: they want data to high angle. On nanocrystalline patterns they can come out unphysical (negative, or on their bound), whatever the size model, taking up what the model lacks rather than vibrations" },
  // Its depth is a site of the phase's own (siteList): the list is the phase's.
  { k: 'occ', label: 'Site occupancy', on: false, list: [], sites: true,
    title: "Off: the CIF's occupancies, held. On: the occupancy of the site chosen refined: the share of it its species fills, read from how strongly it scatters at every angle alike (a B lowers it more the higher the angle). Under 1, atoms missing (vacancies, a depleted surface) or a lighter species beside them; over 1, a heavier one. On a nanocrystalline SrTiO₃ whose Sr site scatters 0.7 of a full one, the CIF's full site had been read as a negative B, a texture and B per site of +4 and −2 Å². Correlated with the scale and the displacement parameters: on data to 80° hold B or refine one ΔB beside it" },
  { k: 'po', label: 'Preferred orientation', on: false, list: [['auto', 'best axis'], ...TEXTURE_AXES.map(a=> [a, `(${a})`])],
    title: "March–Dollase: the crystallites' planes (hkl) lie preferentially parallel to the surface (r under 1, plates) or across it (r over 1, needles), which changes the intensities, not the widths. Best axis: the lowest χ² of the low-index planes" },
];
const MODE = Object.fromEntries(MODES.map(m=> [m.k, m]));
// The rows that do not apply to the standard: its widths are the instrumental profile,
// refined as U, V, W, X, Y (autoRefine refines it without an irf, so a size, strain or
// fault model of its own would be refused anyway), and its structure is certified. Its
// settings, its own since v460, do not show them (to v493 shown, disabled).
const STD_NA = ['size', 'wppm', 'strain', 'faults', 'occ'];
// A mode's depths for a phase: its own sites for the occupancy, else the mode's list.
const siteList = p => ((p && p.prep && p.prep.sites) || []).map(st=> [st.label, `${st.label} (${st.element}${st.n > 1 ? ', ×' + st.n : ''})`]);
const listOf = (p, m) => m.sites ? siteList(p) : m.list;
// The depth in force: for the occupancy a site of the phase's (the first when the one
// saved is not, or none was chosen yet).
const depOf = (p, k) => { const v = p.dep[k], l = listOf(p, MODE[k]); return l.some(([x])=> x === v) ? v : (l[0] || [''])[0]; };
const defSettings = () => ({ on: Object.fromEntries(MODES.map(m=> [m.k, m.on])), dep: Object.fromEntries(MODES.map(m=> [m.k, m.sites ? '' : m.list[0][0]])) });
// The standard's: one ΔB, as the built-in LaB6 had before v429 (lab6.adp); no texture.
const stdSettings = () => { const s = defSettings(); STD_NA.forEach(k=> { s.on[k] = false; }); s.on.adp = true; return s; };
// Settings as saved, made valid: a flag not a boolean, or a depth not offered, takes the default.
const cleanSettings = (s, def) => ({
  on: Object.fromEntries(MODES.map(m=> [m.k, s && s.on && typeof s.on[m.k] === 'boolean' ? s.on[m.k] : def.on[m.k]])),
  // (a site is the phase's to check: depOf)
  dep: Object.fromEntries(MODES.map(m=> [m.k, s && s.dep && (m.sites ? typeof s.dep[m.k] === 'string' : m.list.some(([v])=> v === s.dep[m.k])) ? s.dep[m.k] : def.dep[m.k]])) });
// The engine's options of a phase (phaseData) from its settings.
function engineOf(p, std){
  const on = p.on, d = p.dep, adp = on.adp ? d.adp : 'cif', po = on.po ? d.po : null;
  // The standard: no broadening model of its own (STD_NA); the fields as before v429.
  if (std) return { size: true, shape: false, profile: 'lorentz', strain: 'iso', faults: null, adp, po, occ: null };
  const occ = on.occ && siteList(p).length > 1 && depOf(p, 'occ') ? [depOf(p, 'occ')] : null;
  return { size: on.size, shape: on.size && d.size !== 'iso' ? d.size : false, profile: on.size && on.wppm ? d.wppm : 'lorentz',
    strain: on.strain ? d.strain : 'off', faults: on.faults ? d.faults : null, adp, po, occ };
}
/* Where a refinement starts (the settings' Start section): from the CIF (the full staged
   refinement) or from the pattern's last result, with these groups of parameters held at
   it (xrd-rietveld autoRefine's opts.hold; the engine's rule decides what is held). */
const HOLDS = [
  ['linear', 'Scales, background', 'The phases\' scales and the background (refined, not held, when the background\'s degree or its 1/2θ term changed since: Refinement)'],
  ['cell', 'Cell, displacement', 'The lattice parameters and the specimen displacement; on the standard, the zero and the displacement'],
  ['instrument', 'Instrument profile', 'U, V, W, X, Y and the asymmetry, where they are refined: on the standard, or on a sample refined without the standard\'s profile (with it they are always the standard\'s)'],
  ['sizestrain', 'Size and strain', 'Y_s, X_s, Stephens\' S_j and the log-normal σ'],
  ['shape', 'Free shape', 'The free solid\'s widths and orientation (a solid kept is then not searched again)'],
  ['faults', 'Planar faults', 'The fault probability'],
  ['adp', 'Displacement (B)', 'ΔB, the B per site or the Uⁱʲ per site'],
  ['occ', 'Occupancy', 'The refined site occupancy'],
  ['texture', 'Texture', 'The preferred orientation\'s r and its axis'],
];
const HOLD_KEYS = HOLDS.map(([k])=> k), HOLD_DEFAULT = HOLD_KEYS.filter(k=> k !== 'linear');
// The groups of the models the standard has none of (STD_NA, no free shape): its settings
// do not show them (to v493 shown, ticked, holding nothing there); kept as they are.
const STD_HOLD_NA = ['sizestrain', 'shape', 'faults', 'occ'];
const START_RULE = 'Each pattern starts from its own last refinement. A group ticked is held at its values there, but only the parameters that refinement refined with the same model: whatever is new or changed since (an option switched on, a depth changed, a shape type changed) is refined, from its usual start. Everything not held is refined from the last values. A pattern with no last result, or one refined with other phases or another cell, is refined from the CIF.';
/* The Refinement settings (card-wide, the settings' last section): the least squares' and
   the searches' hyperparameters, sent as opts.fit (xrd-rietveld fitSettings). Only the
   keys changed are kept, absent is the engine's default. The defaults and ranges are
   fitSettings' own (it clamps ±∞ to the ends), so the page refuses what the engine would
   clamp. pct: shown in per cent, kept as a fraction; role: the only role it acts in;
   shape: used by the free shape's search alone. */
const FIT_DEF = fitSettings({});
const FITS = [
  { k: 'maxIter', label: 'Max iterations', int: true, said: v => `max ${v} iterations`,
    title: "Levenberg–Marquardt iterations allowed in each refinement: each stage, each trial (the size distribution's, the texture's), the free shape's (its full refinements 1.5 times as many, its brief trials 8, or this when fewer). A refinement stopped by it is said under the results." },
  { k: 'shiftTol', label: 'Shift tolerance (esd)', said: v => `shift tolerance ${v} esd`,
    title: 'A refinement has converged when no parameter moves by more than this fraction of its esd in an iteration (or χ² stops falling). Smaller: more iterations, the values settled further.' },
  { k: 'lambda', label: 'Starting damping λ', said: v => `starting λ ${v}`,
    title: "Marquardt's damping at the start of each refinement: larger, shorter first steps down the gradient. The convergence test allows for it, so from 1e-8 to 1000 the refinements reach the same minimum, in more or fewer iterations." },
  { k: 'bgDegree', label: 'Background degree', int: true, said: v => `background degree ${v}`,
    title: "The background's Chebyshev terms T₀…Tₙ over the pattern. More take a broader hump (an amorphous part), but also the lines' tails where their shape is not fully modelled, which moves the sizes. A result is drawn with its own." },
  { k: 'bgInv', label: '1/2θ background term', bool: true, said: v => `1/2θ term ${v ? 'on' : 'off'}`,
    title: 'A term c/2θ in the background, for the air scatter that rises at low angles. Automatic: on when the scan starts below 20° (never when it reaches 0°).' },
  { k: 'cellRange', label: 'Cell search range (%)', pct: true, role: 'sample', said: v => `cell search ±${fitTxt(v*100)} %`,
    title: "How far the cell search scales the CIF's cell lengths, ± this: a sample's cell may be a few per cent off the file's (doping, a DFT cell, temperature). A lone phase not found is searched again over twice it. Wider: slower, and more room for a false minimum. Samples only." },
  { k: 'zeroRange', label: 'Zero scan range (°)', role: 'std', said: v => `zero scan ±${v}°`,
    title: "The standard's zero is scanned over ± this before its refinement (the zero and the specimen's displacement together). Beyond 1° its bounds widen with it. The standard only." },
  { k: 'shapeFull', label: 'Shape full refinements', int: true, shape: true, said: v => `${v} shape starts refined fully`,
    title: "The free shape's search starts from the sphere-like shape and from plates and needles along the low-index directions and on the lines the isotropic fit leaves most and least broadened, each refined briefly: this many of the best are refined to convergence, before every minimum they fall into is refined to the same level. More: slower, less likely to miss the best solid." },
  { k: 'shapeTiltSets', label: 'Shape extra tilt sets', int: true, shape: true, said: v => `${v} extra shape tilt set${v === 1 ? '' : 's'}`,
    title: "The free shape's starts are each tilted 6° in one fixed direction, so that no symmetry holds their axes where they start. Each set adds the same starts again, tilted in another fixed direction, their best refined fully and every minimum they fall into refined with the search's: about one more search each (its time again), less likely to miss a solid that only some tilts reach. The directions are fixed (no random number): the same data and settings give the same result." },
  // (v528: a choice, its values and their names; the engine's p.lorentzShape)
  { k: 'shapeLine', label: 'Shape size line', choice: [['lorentz', 'Lorentzian'], ['exact', 'exact, from the solid']], shape: true,
    said: v => v === 'exact' ? "the shape's exact size line" : "the shape's Lorentzian size line",
    title: "The free shape's size line, where a phase's size profile is the Lorentzian: a Lorentzian of the solid's width along each member (Scherrer's calibration, as the isotropic size reads it), or the exact line, the transform of the solid's own common-volume function along it (WPPM). The exact line is the more accurate one: the Lorentzian reads a solid's extents 13–25 % long and pulls solids toward equant (the free-shape research, rounds 2 and 3), and the search's thresholds were tuned on the exact line. Under the Lorentzian the isotropic size is the Scherrer reading. A phase whose size profile is WPPM is drawn by its exact line either way. A result keeps the line it was refined with; refined from it with the other, its solid is searched again." },
];
const FIT = Object.fromEntries(FITS.map(m=> [m.k, m]));
// A setting as shown (twelve significant digits: 7.3 % is 0.073, not 0.07300000000000001).
const fitTxt = v => String(+(+v).toPrecision(12));
FITS.forEach(m=>{ if (m.bool) return;
  if (m.choice){ m.full = `${m.title} Default: ${m.choice.find(([v])=> v === FIT_DEF[m.k])[1]}.`; return; }
  m.lo = fitSettings({ [m.k]: -Infinity })[m.k]; m.hi = fitSettings({ [m.k]: Infinity })[m.k];
  const s = v => fitTxt(m.pct ? v*100 : v), u = m.pct ? ' %' : m.k === 'zeroRange' ? '°' : '';
  m.range = `${s(m.lo)}–${s(m.hi)}`;
  m.rule = `${m.int ? 'a whole number' : 'a number'} from ${s(m.lo)} to ${s(m.hi)}${u}`;
  m.full = `${m.title} Default ${s(FIT_DEF[m.k])}${u}; ${m.rule}.`;
});
// A setting as the engine takes it, from the field's text, or null when not allowed: a
// numeric field's (textdata.js fieldNum: either decimal mark, no grouping, an exponent allowed,
// 1e-6; not hex nor Infinity; a whole number with no point or comma, "1.000" or "1,000" may
// mean a thousand), in its range.
function readFit(m, raw){
  let v = fieldNum(raw, m.int);
  if (v == null) return null;
  if (m.pct) v = +(v/100).toPrecision(12);
  return v >= m.lo && v <= m.hi ? v : null;
}
// Settings as saved, made valid: a key unknown (shapeStarts, the free shape's random starts, a
// setting to v523), out of range or at its default is dropped.
function cleanFit(s){
  const out = {};
  if (s && typeof s === 'object') FITS.forEach(m=>{
    const v = s[m.k];
    if (m.bool ? v === true || v === false : m.choice ? m.choice.some(([c])=> c === v) && v !== FIT_DEF[m.k]
      : typeof v === 'number' && readFit({ ...m, pct: false }, v) === v && v !== FIT_DEF[m.k]) out[m.k] = v;
  });
  return out;
}

// A phase's formula from the atoms of its cell, reduced ('Sr1 Ti1 O3' or eight-formula-unit
// cells alike give SrTiO3); the CIF's own where the counts are not whole (a mixed site).
function formulaOf(prep){
  const n = {};
  for (const a of prep.atoms) n[a.element] = (n[a.element] || 0) + (a.occ ?? 1);
  const els = Object.keys(n), ints = els.map(e => Math.round(n[e]));
  const whole = els.length && els.every((e, i) => Math.abs(n[e] - ints[i]) < 1e-3 && ints[i] > 0);
  if (!whole){
    const f = String(prep.formula || '').trim();
    return f ? f.replace(/([A-Za-z])1(?![\d.])/g, '$1').replace(/\s+/g, '') : els.join('');
  }
  const gcd = (a, b) => b ? gcd(b, a % b) : a, g = ints.reduce(gcd);
  // Electropositive first, oxygen and the halogens last, as formulae are written.
  const last = ['N', 'P', 'As', 'S', 'Se', 'Te', 'O', 'F', 'Cl', 'Br', 'I'];
  const order = els.map((e, i) => [e, ints[i]/g]).sort((a, b) => (last.indexOf(a[0]) - last.indexOf(b[0])) || 0);
  return order.map(([e, c]) => e + (c === 1 ? '' : c)).join('');
}
/* The sizes the Results chart by sample (sizesOf): a result's rows, and what each is — in
   the legend by its phase's name, how it is read in the note under the chart, and by the
   value where a phase has sizes of several kinds. */
const SIZE_ROWS = { crystallite_size_nm: 'scherrer', sphere_diameter_nm: 'sphere', size_volume_mean_nm: 'volume' };
const SIZE_KINDS = {
  scherrer: ['Scherrer size', "Scherrer size: the Lorentzian's, K = 0.9, an apparent size (spheres of one size read 1.0–1.7 times their diameter).", 'Scherrer'],
  sphere: ['sphere diameter (WPPM)', 'Sphere diameter (WPPM): the true diameter of spheres of one size.', 'sphere'],
  volume: ['volume-weighted mean diameter (WPPM)', 'Volume-weighted mean diameter (WPPM, log-normal sizes): what the breadth measures; the median and the number-weighted mean are in the results.', 'volume mean'],
  shape: ["free shape's dimensions", "Free shape: its dimensions, each measured one with its esd (dimensions not told apart, their mean; a cube, an octahedron or a rhombic dodecahedron, its edge): with WPPM the solid's own, else read as the Scherrer size is.", 'shape'],
};
/* Reflections at one 2θ (a cubic phase's 300 and 221: the same h² + k² + l²) are one peak,
   the sum of both: written "300 + 221" (up to v462 "300/221", which read as a division).
   The widths keep "300/221" as the peak's name, which matches it across patterns and
   saved results; only what is shown and exported is written so. */
const hklShow = lab => String(lab).split('/').join(' + ');
const hklPlain = t => String(t).split(' / ').join(' + ');
/* A negative Miller index has a bar over it where the text is rich: the results, the
   settings' line by their title, the widths' table and tests, the plots' labels (plot.js
   runs) and the 3D views (xrd-shape3d). Plain text keeps the minus hklText writes (the
   CSVs, the tooltips); an <option>, which takes no markup, has a combining overline after
   each digit (optBars). To v486 the minus was shown everywhere (v480 had made it one sign).
   hklRuns: an index label ('1-10', '1 -1 11', '300 + 221' as hklShow writes it, '−' as the
   results' lines may write it) as [text, barred] runs, each negative index's digits barred
   and its minus dropped. Without spaces every index is one digit (hklText); with them, each
   number is one index. */
function hklRuns(t){
  const out = [], add = (s, bar) => { const l = out[out.length - 1]; if (l && !l[1] && !bar) l[0] += s; else out.push([s, bar]); };
  String(t).split(' + ').forEach((part, i)=>{
    if (i) add(' + ', false);
    const spaced = part.includes(' ');
    for (let j = 0; j < part.length; j++){
      const ch = part[j];
      if ((ch === '-' || ch === '−') && /\d/.test(part[j + 1] || '')){
        let e = j + 2;
        if (spaced) while (/\d/.test(part[e] || '')) e++;
        add(part.slice(j + 1, e), true); j = e - 1;
      } else add(ch, false);
    }
  });
  return out;
}
// A label's runs for a plot (plot.js tickLabel, barLabel), as shown (cut to fit, its index
// at its end: whole), or null where nothing is barred: the label drawn as it always was.
function plotRuns(shown, hkl){
  if (!shown.endsWith(hkl)) return null;
  const r = hklRuns(hkl), pre = shown.slice(0, shown.length - hkl.length);
  return r.some(x=> x[1]) ? (pre ? [[pre, false], ...r] : r) : null;
}

// ---- the instrument, read from the file's own header ----
/* A pattern's instrument: its file's header, read from the file's bytes, whatever a project
   holds of it; a pattern of a later <xrdMeasurement> of its file (f.meas, its index, v485)
   takes that measurement's header, kept with its index (meas: to v493 every pattern took the
   first measurement's, a scan measured otherwise refined with the first's wavelengths). Read
   once, kept by the bytes and the measurement (an undo, a tab woken read none again), and on
   the file (f.instr), so that a state holds it as it holds the pattern's arrays: a file whose
   bytes are not held has the instrument its record holds (none: null). A text file's (v635) is
   its reading's (xrd-text.js: the file's own header and Import Options; `text` true), on its
   record as xrd-model.js reads it. */
const instrs = new WeakMap();
// A pattern's file's bytes (none: a project of no bytes, or opened without them, not stored
// in this browser any more), or null; whether it is held.
const bytesIn = f => f.rawBytes instanceof Uint8Array && f.rawBytes.length ? f.rawBytes : null;
const bytesHeld = f => !!bytesIn(f);
function instrOf(f){
  const ins = instrRead(f);
  if (bytesIn(f) && !(isObj(f.instr) && f.instr.text)) f.instr = ins;
  return ins;
}
/* The same, kept by the bytes alone, the file's record left as it is (v649: the Scherrer card's
   lines, xrd-peaks.js, which change no record: a file the Rietveld card never showed holds no
   instrument, as before). */
function instrRead(f){
  const b = bytesIn(f);
  if (!b || (isObj(f.instr) && f.instr.text)) return f.instr || null;
  const k = Number.isInteger(f.meas) && f.meas > 0 ? f.meas : 0;
  let m = instrs.get(b);
  if (!m) instrs.set(b, m = new Map());
  if (!m.has(k)){
    let ins;
    // the bytes as they are: the reader finds their encoding (UTF-16 too)
    try { ins = readXrdmlInstrumentText(b, k); } catch(e){ ins = null; }
    if (ins && k) ins.meas = k;
    m.set(k, ins || null);
  }
  return m.get(k);
}
/* A message of a reading or of a result as the page says it: { kind, text } (xrd-math.js MSG,
   v572), and a key where the results say it apart (xrd-rv-html.js). A project read in may hold
   anything: what is no message, null; a kind not one of the three, a warning. */
const KINDS_SAID = ['info', 'warn', 'bad'];
const msgOf = m => isObj(m) && typeof m.text === 'string' ? { ...m, kind: KINDS_SAID.includes(m.kind) ? m.kind : 'warn' } : null;
// The instrument's assumptions (its reading's warnings, xrd-instr.js readInstrument), each said
// under the pattern in its box (xrd-rv-html.js instrNotesHtml, v571, ALERTS-REVIEW.md X05, U6),
// of the kind its reading gives (v572).
const instrMsgs = ins => (Array.isArray(ins.warnings) ? ins.warnings : []).map(msgOf).filter(Boolean);
// No instrument description at all (bytes not stored, a file of no header): what the model
// assumes, the engine's words (xrd-rietveld.js), said under the pattern at once (v571, X06: to
// v570 only after a refinement, among its warnings).
const NO_INSTR = 'No instrument description could be read from the file: Cu Kα₁/Kα₂ (ratio 0.5), a 240 mm goniometer and no monochromator are assumed.';
// The built-in LaB6's id (the standard's card: lab6).
const LAB6_ID = 0;
/* The built-in LaB6: NIST SRM 660 in the lot chosen in the standard's Settings… (v612, the
   user's request: 660b by default, 660a and 660c beside it; to v611 660c alone, xrd-rv.js
   LAB6_CIF). Pm-3m, a certified at 22.5 °C with its uncertainty (the certificates; 660b's and
   660c's, the Powder Diffraction certification papers); B on 6f (x, ½, ½), x = 0.1992 (Eliseev
   et al., Acta Cryst. C42 (1986) 1263), the same in every lot (660b's ¹¹B changes nothing for
   X-rays). The displacement parameters are typical values, the start of one ΔB refined with the
   profile (the standard's settings' default, stdSettings): held, a B 0.1 Å² off had moved X by
   10 esd and the FWHM at 80° by 0.7 % (0.2 Å²: 21 esd, 1.4 %), the profile taking up the
   intensities' fall with angle; refined, the profile comes out within 1 esd whatever the B, its
   esds 10 % wider. */
const LAB6_LOTS = [{ lot: '660a', a: 4.1569162, u: 0.0000097 }, { lot: '660b', a: 4.15691, u: 0.00008 }, { lot: '660c', a: 4.156826, u: 0.00008 }];
const LOT_DEF = '660b';
// A lot as saved, made valid: one not among them (a project of v611 or older has none), the default.
const lotOf = v => LAB6_LOTS.some(l=> l.lot === v) ? v : LOT_DEF;
const lotData = lot => LAB6_LOTS.find(l=> l.lot === lot);
// Its certified a, its uncertainty in brackets in the last digits: 4.15691(8).
const lotCell = lot =>{ const { a, u } = lotData(lot); return `${a}(${Math.round(u*10**String(a).split('.')[1].length)})`; };
// Its CIF, written in P1 only to be short (the symmetry found from the atoms: cubic, order
// 48), its name and the name its CIF is downloaded under (the list's download button).
const lab6Cif = lot =>{ const a = lotData(lot).a; return `data_LaB6_SRM${lot}
_cell_length_a ${a}
_cell_length_b ${a}
_cell_length_c ${a}
_cell_angle_alpha 90
_cell_angle_beta 90
_cell_angle_gamma 90
_chemical_formula_sum 'La1 B6'
_cell_formula_units_Z 1
loop_
_symmetry_equiv_pos_as_xyz
'x, y, z'
loop_
_atom_site_label
_atom_site_type_symbol
_atom_site_fract_x
_atom_site_fract_y
_atom_site_fract_z
_atom_site_B_iso_or_equiv
La1 La 0 0 0 0.25
B1 B 0.1992 0.5 0.5 0.35
B2 B -0.1992 0.5 0.5 0.35
B3 B 0.5 0.1992 0.5 0.35
B4 B 0.5 -0.1992 0.5 0.35
B5 B 0.5 0.5 0.1992 0.35
B6 B 0.5 0.5 -0.1992 0.35
`; };
const lab6Name = lot => `LaB₆ (NIST SRM ${lot})`;
const lab6File = lot => `LaB6_NIST-SRM-${lot}.cif`;
// Its phase as read, one for the page per lot (its curves' key holds it by identity; nothing
// to report of a P1 written so).
const LAB6_PREPS = new Map();
function lab6Prep(lot){
  if (!LAB6_PREPS.has(lot)) LAB6_PREPS.set(lot, { ...prepPhase(lab6Cif(lot), `LaB6 (NIST SRM ${lot})`), name: lab6Name(lot), notes: [] });
  return LAB6_PREPS.get(lot);
}
// What of the standard's LaB6 (xrd-rv.js lab6) its lot decides.
const lab6Of = lot => ({ lot, cif: lab6Cif(lot), prep: lab6Prep(lot) });
// The built-in LaB6 q in the lot whose cell is k, a result's (refined on another lot than the
// one chosen now: kept, and drawn with its own, as a result keeps its settings); else q.
function lab6At(q, k){
  if (!q.lot || k === cellKey(q.prep.cell)) return q;
  const l = LAB6_LOTS.find(x=> cellKey(lab6Prep(x.lot).cell) === k);
  return l ? { ...q, ...lab6Of(l.lot) } : q;
}
/* A result of this engine (its stamp: resultRecord), which the card shows as it is kept; one
   of another engine, or of none (saved to v589), is computed again at its parameters as its
   project opens (xrd-rv.js recompute), and shown only then. */
const current = r => isObj(r) && r.engine === ENGINE_ID;
// r the same result of another engine as was, still to be computed again: of another engine,
// written as was (its time: resultRecord's at).
const sameStale = (r, was) => isObj(r) && !current(r) && r.at === was.at;
// The status while results of another engine are computed again: left of n.
const recomputingText = (left, n) => n > 1 ? `Recomputing ${n} saved results at their saved parameters by the current engine: ${n - left} of ${n} done…`
  : 'Recomputing a saved result at its saved parameters by the current engine…';
/* The instrumental profile a standard's refinement gives the samples (the standard's
   card: its own, from its file f, refined as the standard; a sample's: the standard's,
   host.irf). */
function irfOf(f, results){
  const r = f ? own(results, f.name) : null;
  if (!current(r) || !r.standard || !r.params) return null;
  // axL: the Soller model's length, where the standard's file gives its Sollers (with their
  // acceptances), else FCJ's asym. λ1 and the radius: the profile is in degrees on that
  // tube and goniometer (autoRefine does not apply it to a pattern of another λ1).
  const ins = instrOf(f) || {}, sol = ins.soller || {}, P = r.params;
  return { U: P.U, V: P.V, W: P.W, X: P.X, Y: P.Y, asym: P.asym || 0, zero: P.zero,
    ...(Number.isFinite(P.transp) ? { transp: P.transp } : {}),
    ...(Number.isFinite(P.axL) ? { axL: P.axL, axP1: sol.incident, axP2: sol.diffracted } : {}),
    ...(Number.isFinite(ins.lam1) ? { lam1: ins.lam1 } : {}), ...(Number.isFinite(ins.radius) ? { radius: ins.radius } : {}) };
}
// A result's profile against the standard's now: the same refinement of it, or not (the
// standard refined again since, or cleared): U … zero decide.
const IRF_KEYS = ['U', 'V', 'W', 'X', 'Y', 'asym', 'zero', 'axL', 'transp'];
const sameIrf = (a, b) => !!a && !!b && IRF_KEYS.every(k=> (a[k] || 0) === (b[k] || 0));
// The phases as the engine takes them: their structure, and the options their settings
// give (engineOf; the standard's its own).
const phaseData = (list, std) => list.map(q=> ({ id: q.id, name: q.prep.name, cell: q.prep.cell, constraint: q.prep.constraint, ops: q.prep.ops, atoms: q.prep.atoms, mass: q.prep.mass, color: q.color,
  ...engineOf(q, std) }));
// The solid a result was refined with, from its parameters' names (each solid has its
// own), and only when they are in use (any width ≠ 0): the engine's shapeNamed.
const shapeOfParams = (P, id) => shapeNamed(P, 'p' + id + '.');
/* Why a pattern's last result cannot be started from — it must be of this engine (one of
   another, not yet computed again, is not shown either), of this pattern in this role, with
   these phases in these cells (autoRefine checks the parameters too) — or '' when it can. */
function lastUnusable(f, r, list, std){
  if (!current(r) || !r.params) return 'not refined yet';
  if (r.phases.length !== list.length || list.some(q=> !r.phases.includes(q.id))) return 'refined with other phases';
  if (!!r.standard !== std) return 'refined in the other role';
  if (list.some(q=> r.cells[q.id] !== cellKey(q.prep.cell))) return 'a phase refined in another cell since';
  return '';
}
/* The points a refinement takes of pattern f (v600): those within the range r of the card's
   window (xrd-win.js winAt's; null, every one), as the engine takes them (plain arrays), with
   the place of the first in the pattern (i0); and the lowest 2θ among them (lowAt: where the
   engine's 1/2θ rule reads the scan's start, model.x0). */
function partOf(f, r){
  const [i0, i1] = winIdx(f.x, r), sl = a => Array.from(a).slice(i0, i1 + 1);
  return { i0, x: sl(f.x), y: sl(f.y), varMul: f.varMul ? sl(f.varMul) : null };
}
const lowAt = (f, r)=>{ const [i0, i1] = winIdx(f.x, r); return i0 <= i1 ? Math.min(f.x[i0], f.x[i1]) : NaN; };
// A pattern's background terms under fit settings, on the range r of its window: the Chebyshev
// degree, whether the 1/2θ term is used (the engine's rule, bgInvOn: 'auto' is on from below
// 20°, never from 0°) and the range the series is mapped on.
const bgTerms = (fs, f, r) => fs.bgDegree + (bgInvOn(lowAt(f, r), fs.bgInv) ? '+inv' : '') + (r ? '@' + r.join() : '');
// run (refine's, xrd-rv.js): the phases, the start and the standard's profile as they
// were when the run started, the same for all its files (an undo during a run would
// otherwise change them between files; up to v477 the profile was read per file, and the
// standard refined during a batch gave the patterns after it another); run.fell collects
// the patterns refined from the CIF instead, run.bgFreed those whose scales and
// background are refined rather than held. The points within its window alone (v600: range,
// which the card keeps with the result; a window outside the pattern's range refused).
function payloadFor(f, run, results, std){
  const list = std ? [run.std] : run.ph.filter(q=> !own(q.off, f.name)), opts = { standard: std, irf: run.irf, fit: { ...run.fit } };
  const range = winAt(run.win, f.x), part = partOf(f, range);
  if (range && !(range[1] > range[0])) throw new Error(outsideText(run.win, f));
  if (run.start === 'last'){
    const r = own(results, f.name), why = lastUnusable(f, r, list, std);
    if (why) run.fell.push(`${f.label} (${why})`);
    // What autoRefine's start takes: the values, what was refined and held, the models,
    // the phases detected, the shapes kept with their isotropic fit, the profile used.
    else { opts.start = { params: r.params, free: r.free, held: r.held, models: r.models, textures: r.textures, shapes: r.shapes, isoParams: r.isoParams, detected: r.detected, irf: r.irf };
      /* The background's terms changed since (its degree, or the 1/2θ term): the scales and
         background are a changed group, refined. Held, the terms kept would keep values
         fitted beside those dropped. */
      const bgMoved = bgTerms(fitSettings(r.fit), f, rangeOf(r.range)) !== bgTerms(fitSettings(run.fit), f, range);
      if (bgMoved && run.hold.includes('linear')) run.bgFreed.push(f.label);
      opts.hold = run.hold.filter(k=> k !== 'linear' || !bgMoved); }
  }
  return { x: part.x, y: part.y, varMul: part.varMul, instr: instrOf(f), phases: phaseData(list, std), opts, list, ...(range ? { range } : {}) };
}
// A window that holds none of pattern f (payloadFor; failText says it).
const outsideText = (w, f)=>{ const [a, b] = scanRange(f); return `The window, ${winText([w.lo, w.hi])}, lies outside ${f.label}, from ${winNum(a)} to ${winNum(b)}°`; };
// A result as the card keeps it (refine), frozen: the phases it was refined with (a CIF
// added meanwhile is not among them), the standard's profile as the worker used it (kept
// to tell when the standard changes); free, held, detected, shapes, isoParams: what the
// next start from it needs; the engine's stamp (current); the range of the window it was
// refined on (v600: payloadFor's; none, the whole pattern).
const resultRecord = (res, ph, std, at, range = null) => frozen({ ...res, standard: std, phases: ph.map(q=> q.id), irf: std ? null : res.irf || null, at,
  cells: Object.fromEntries(ph.map(q=> [q.id, cellKey(q.prep.cell)])), engine: ENGINE_ID, ...(range ? { range: range.slice() } : {}) });
// A result of another engine (r) computed again at its parameters (res, the worker's), as the
// card keeps it: in its role, with its phases and cells, on its window, stamped, and marked so
// (the card says it has no record of its run: xrd-rv-html.js resultsHtml).
const recomputedRecord = (res, r, at) => frozen({ ...res, standard: !!r.standard, phases: r.phases, irf: r.standard ? null : res.irf || null, at, cells: r.cells, engine: ENGINE_ID,
  ...(rangeOf(r.range) ? { range: r.range.slice() } : {}), recomputed: true });

/* The phases as the result was refined: those it was refined with (a phase added
   since, or one unticked, would draw its default scale in the curve), in the cells it
   was refined in (else it throws; the built-in LaB6 in the lot it was refined on, lab6At).
   all: the card's phases. */
function resultPhases(r, all){
  if (!Array.isArray(r.phases) || !isObj(r.cells)) throw new Error('No phases kept with this result.');
  const list = all.filter(q=> r.phases.includes(q.id)).map(q=> lab6At(q, r.cells[q.id]));
  if (list.length !== r.phases.length) throw new Error('The phases changed since this refinement.');
  if (list.some(q=> r.cells[q.id] !== cellKey(q.prep.cell))) throw new Error('A phase is refined in another cell since this refinement.');
  return list;
}
// The phases as the engine takes them for a result (its curves, its computation again): with
// the free shape when its parameters are there and the models the result used (a size or
// strain switched off among them), whatever the settings say now. From v528 the Lorentzian
// line is the setting shapeLine's default: a result refined under it says so (its models'
// profile 'lorentz', lorentzShape), and is drawn by it whatever the setting now.
const resultPhaseData = (r, list, std) => phaseData(list, std).map(q=>{
  const md = r.models[q.id] || {}, shape = shapeOfParams(r.params, q.id), profile = profileOpt(md.profile);
  return { ...q, shape, lorentzShape: !!shape && profile === 'lorentz', po: r.textures && r.textures[q.id] ? r.textures[q.id].hkl : null, size: md.size !== false,
    profile, strain: md.strain === 'off' ? 'off' : strainOpt(md.strain), faults: md.faults || null, adp: adpOpt(md.adp),
    occ: Array.isArray(md.occ) ? md.occ : null };
});
// The curves themselves, built as the result's model was: its background terms and
// reflection list are those of the fit settings it was refined with (r.fit), not the
// settings now — a background of degree 12 drawn with 6 terms is wrong; its axial divergence
// as the standard's profile it used had it (to v589 a pattern whose file gives its Sollers,
// refined with the profile of a standard refined with FCJ's, was drawn by the Soller model);
// on the window it was refined on (v600: its range), the curves over the whole pattern none
// (NaN) outside it.
function curvesFrom(f, r, list, std){
  const fs = fitSettings(r.fit), range = rangeOf(r.range), p = range ? partOf(f, range) : { x: f.x, y: f.y, varMul: f.varMul || null };
  const model = buildModel({ x: p.x, y: p.y, varMul: p.varMul, instr: instrOf(f), phases: resultPhaseData(r, list, std), bgDegree: fs.bgDegree, bgInv: fs.bgInv, cellRange: fs.cellRange });
  model.axialOff = axialOffWith(model, std ? null : r.irf);
  const c = calc(model, r.params);
  if (!range) return c;
  const pad = a =>{ const o = new Float64Array(f.x.length).fill(NaN); o.set(a, p.i0); return o; };
  return { ...c, yc: pad(c.yc), bg: pad(c.bg), perPhase: c.perPhase.map(pad) };
}
/* What the worker computes a result of another engine again from (its message 'evaluate',
   xrd-rietveld.js resultAt): the pattern (within the window it was refined on, v600), its
   instrument, the phases as the result was refined (resultPhaseData), the standard, the
   profile and the fit settings it used, and its parameters kept (at). One that cannot be
   computed again throws: no parameters or what they were refined with, its phases changed or
   refined in other cells since (resultPhases), no pattern. all: the card's phases. */
function evalPayload(f, r, all, std){
  if (!isObj(r) || !isObj(r.params) || !Array.isArray(r.free) || !isObj(r.models) || !isObj(r.fit) || !Array.isArray(r.detected)) throw new Error('Not a result to compute again.');
  if (!(f.x && f.x.length && f.y && f.y.length === f.x.length)) throw new Error('No pattern.');
  const list = resultPhases(r, all);
  if (!list.length) throw new Error('No phase.');
  const arr = v => Array.isArray(v) ? v : [], p = partOf(f, rangeOf(r.range));
  return { type: 'evaluate', x: p.x, y: p.y, varMul: p.varMul, instr: instrOf(f), phases: resultPhaseData(r, list, std),
    opts: { standard: std, irf: std || !isObj(r.irf) ? null : r.irf, fit: r.fit },
    at: { params: r.params, free: r.free, held: arr(r.held), detected: r.detected, models: r.models, textures: isObj(r.textures) ? r.textures : {}, shapes: isObj(r.shapes) ? r.shapes : {},
      isoParams: isObj(r.isoParams) ? r.isoParams : null, irfRefused: !!r.irfRefused } };
}
/* A value as JSON, exactly: a NaN is not a null, nor −0 0 (what the curves take from a
   result and its instrument, in the key their kept curves are kept under: xrd-rv.js
   curveKey). */
const exactJson = v => JSON.stringify(v, (k, x)=> typeof x === 'number' && (!Number.isFinite(x) || Object.is(x, -0)) ? '#' + (Object.is(x, -0) ? '-0' : x) : x);
// The scan's 2θ range, low end first (the host turns a scan run downwards round, and
// the engine takes either order).
const scanRange = f => { const a = f.x[0], b = f.x[f.x.length-1]; return a <= b ? [a, b] : [b, a]; };
/* A phase's reflections (prep: prepPhase's) over 2θ from x0 to x1 at the wavelength lam (Å),
   in 2θ order, each its 2θ and its hkl: from the cell and the symmetry its CIF gives, each
   orbit of the Laue group once, those systematically absent left out (xrd-cryst.js
   reflections), named by the conventional cell's indices as the engine's ticks are
   (xrd-rietveld.js tickLabels). The ticks before a refinement (tickRows) and, from v575, the
   reflections a Scherrer card assigns a sample's peaks to (xrd-peaks-model.js). */
function phaseReflections(prep, lam, x0, x1){
  const dmin = lam/(2*Math.sin(Math.min(89.9, x1/2)*Math.PI/180));
  const list = reflections(prep.cell, prep.ops, dmin), lab = tickLabels(list, prep.ops, prep.constraint && prep.constraint.basis);
  return list.map((r, i)=> ({ tt: 2*Math.asin(lam/(2*r.d))*180/Math.PI, hkl: lab ? [lab[3*i], lab[3*i + 1], lab[3*i + 2]] : [r.h, r.k, r.l] }))
    .filter(r=> r.tt >= x0 && r.tt <= x1);
}
function tickRows(f, list){
  // Before a refinement the ticks sit where the file's cells put them, at Kα1 (over the
  // scan's range, whichever way it ran).
  const ins = instrOf(f) || {}, lam = ins.lam1 || 1.540598, [x0, x1] = scanRange(f);
  return list.map(q=> ({ color: q.color, name: q.prep.name, tt: phaseReflections(q.prep, lam, x0, x1).map(r=> r.tt) }));
}
// The engine's ticks (each reflection at Kα1 where the refined cell puts it), one
// row per phase in the phases' order.
function groupTicks(ticks, list){
  return list.map(q=> ({ name: q.prep.name, color: q.color, tt: ticks.filter(t=> t.phase === q.id).map(t=> t.tt) }));
}

/* A pattern's sizes, by phase: the isotropic size — the Lorentzian's Scherrer size, WPPM's
   sphere diameter, or over a log-normal distribution its volume-weighted mean diameter,
   what the Results give first (the median and the number mean beside it are not
   charted) — or the free shape's dimensions that were measured (those with an esd: a
   mean of dimensions not told apart, not each; of a regular solid its one size, its edge,
   alone: the extents the results give beside it, an octahedron's vertex to vertex, a rhombic
   dodecahedron's long diagonal and face to face, are the edge's scaled, charted beside it to
   v601). Each with its kind (SIZE_KINDS). Up to v483 WPPM's sizes were left out: a WPPM phase
   had no point. */
const REG_EDGE = 'shape_edge_nm';
function sizesOf(r){
  const by = new Map(), rows = r.table || [];
  const regular = new Set(rows.filter(q=> q.name === REG_EDGE).map(q=> q.phase));
  rows.forEach(q=>{
    if (!q.phase || !Number.isFinite(q.value) || !Number.isFinite(q.esd)) return;
    const shape = /^shape_.*_nm$/.test(q.name) && !/_min_nm$/.test(q.name);
    if (shape && regular.has(q.phase) && q.name !== REG_EDGE) return;
    const kind = shape ? 'shape' : SIZE_ROWS[q.name];
    if (!kind) return;
    if (!by.has(q.phase)) by.set(q.phase, []);
    by.get(q.phase).push({ v: q.value, e: q.esd, shape, kind });
  });
  return by;
}
// The kinds of size charted by sample, of one phase or of all, in SIZE_KINDS' order.
const sizeKinds = (fs, results, name) => { const on = new Set(fs.flatMap(f=> [...sizesOf(own(results, f.name))].filter(([n])=> name == null || n === name).flatMap(([, v])=> v.map(q=> q.kind))));
  return Object.keys(SIZE_KINDS).filter(k=> on.has(k)); };
/* The sizes charted (drawSizes): its columns, its points with their esds and the values
   written above them (marks), and the legend's series; by sample, each phase in its colour
   (colorOf, by its name). */
function sizeMarks(fs, results, sizeBy, colorOf){
  const cols = [], marks = [];     // marks: { x, v, e, color, dx, label }
  let series;
  if (sizeBy === 'peak'){
    // The reflections the tests use, in any pattern: a column each, by phase and 2θ.
    const refl = new Map();
    fs.forEach(f=>{ const wd = own(results, f.name).widths; if (!wd) return;
      wd.phases.forEach(ph=> ph.rows.forEach(w=>{
        if (w.overlapped || w.edge || w.weak || w.flat || w.unread || !Number.isFinite(w.D)) return;
        // (by its indices as numbers)
        const key = ph.name + '|' + w.plain;
        if (!refl.has(key)) refl.set(key, { ph: ph.name, label: w.label, tt: w.tt, by: new Map() });
        refl.get(key).by.set(f.name, w);
      })); });
    const list = [...refl.values()].sort((a, b)=> a.ph === b.ph ? a.tt - b.tt : a.ph < b.ph ? -1 : 1);
    const many = new Set(list.map(c=> c.ph)).size > 1;
    series = fs.map(f=> ({ name: f.label, color: f.color }));
    const step = fs.length > 1 ? Math.min(10, 40/(fs.length - 1)) : 0;
    list.forEach((c, i)=>{
      cols.push({ label: many ? `${c.ph} ${hklShow(c.label)}` : hklShow(c.label), name: `${c.ph} (${hklShow(c.label)})`, hkl: hklShow(c.label) });
      fs.forEach((f, si)=>{ const w = c.by.get(f.name); if (w) marks.push({ x: i + 1, v: w.D, e: w.Desd, color: f.color, dx: (si - (fs.length - 1)/2)*step }); });
    });
  } else {
    const names = [...new Set(fs.flatMap(f=> [...sizesOf(own(results, f.name)).keys()]))];
    // Each phase with the sizes it has; one with sizes of several kinds (a pattern refined
    // with WPPM, another without) has its kind written by each value too.
    const kinds = new Map(names.map(n=> [n, sizeKinds(fs, results, n)]));
    series = names.map(n=> ({ name: `${n}: ${kinds.get(n).map(k=> SIZE_KINDS[k][0]).join(' / ')}`, color: colorOf(n) }));
    const step = names.length > 1 ? 18 : 0;
    fs.forEach((f, i)=>{
      cols.push({ label: f.label, name: f.name });
      const by = sizesOf(own(results, f.name));
      names.forEach((n, si)=>{
        const vs = by.get(n) || [], dx = (si - (names.length - 1)/2)*step;
        vs.forEach(q=> marks.push({ x: i + 1, v: q.v, e: q.e, color: colorOf(n), dx }));
        if (vs.length) marks.push({ x: i + 1, top: Math.max(...vs.map(q=> q.v + (q.e || 0))), dx, label: vs.map(q=> `${q.v.toFixed(1)}±${q.e.toFixed(1)}`).join(' / ') + (kinds.get(n).length > 1 ? ' ' + SIZE_KINDS[vs[0].kind][2] : '') });
      });
    });
  }
  return { cols, marks, series };
}

// The Refinement settings a result was refined with that are not the defaults (r.fit,
// the worker's), those that acted on it: the cell search's range on a sample, the zero
// scan's on the standard, the shape's with a shape; first, the range of its window (v600).
function fitUsed(r){
  const fs = fitSettings(r.fit), isS = !!r.standard, shaped = Object.values(r.models || {}).some(m=> m && m.shape), w = rangeOf(r.range);
  return [...(w ? [{ k: 'window', v: w, said: 'window ' + winText(w) }] : []),
    ...FITS.filter(m=> fs[m.k] !== FIT_DEF[m.k] && (m.role !== 'std' || isS) && (m.role !== 'sample' || !isS) && (!m.shape || shaped))
      .map(m=> ({ k: m.k, v: fs[m.k], said: m.said(fs[m.k]) }))];
}
// The CSVs (the card's csvEntries): every refined pattern's curves (curves: the card's
// curvesOf), one row per pattern and phase (stale: the card's staleOf), and the peak
// widths. data, line: utils.js fmtData and csvLine; decimal: the export's decimal mark.
function csvTables(pre, files, results, { curves, stale }, { data: fmtData, line: csvLine, decimal }){
  const out = [], fs = files.filter(f=> current(own(results, f.name)) && own(results, f.name).params);
  if (!fs.length) return out;
  const cols = [];
  fs.forEach(f=>{
    let c; try { c = curves(f, own(results, f.name)).c; } catch(e){ return; }
    cols.push({ h: '2Theta_' + f.label, v: Array.from(f.x, v=> fmtData(v, 5)) },
      { h: 'Observed_' + f.label, v: Array.from(f.y, v=> fmtData(v, 3)) },
      { h: 'Calculated_' + f.label, v: Array.from(c.yc, v=> fmtData(v, 3)) },
      { h: 'Background_' + f.label, v: Array.from(c.bg, v=> fmtData(v, 3)) },
      { h: 'Difference_' + f.label, v: Array.from(f.y, (v, i)=> fmtData(v - c.yc[i], 3)) });
  });
  const n = Math.max(0, ...cols.map(c=> c.v.length));
  let t = csvLine(cols.map(c=> c.h));
  for (let i = 0; i < n; i++) t += csvLine(cols.map(c=> i < c.v.length ? c.v[i] : ''));
  out.push({ name: pre + 'rietveld_pattern.csv', text: t });
  let s = csvLine(['Pattern', 'Phase', 'Quantity', 'Value', 'Esd', 'Rwp', 'Rexp', 'chi2']);
  fs.forEach(f=>{
    const r = own(results, f.name), st = r.stats || {};
    // Number.isFinite: a NaN that went through JSON (undo, a saved project) comes back as
    // null, which the global isFinite takes for 0 and fmtData cannot format. fmtData: a
    // value too small for its fixed decimals keeps three significant digits or more (an
    // esd of 3·10⁻⁷ at eight decimals read 0.00000030, a Δd* esd of 10⁻⁶ at six 0.000001).
    const num = (v, d)=> Number.isFinite(v) ? fmtData(v, d) : '';
    (r.table || []).forEach(q=> s += csvLine([f.label, q.phase || '', q.name, num(q.value, 8), num(q.esd, 8), num(st.Rwp*100, 3), num(st.Rexp*100, 3), num(st.chi2, 3)]));
    // A sample refined with an earlier refinement of the standard (the card's warning).
    if (stale(f, r)) s += csvLine([f.label, '', 'standard_changed_since', '1', '', num(st.Rwp*100, 3), num(st.Rexp*100, 3), num(st.chi2, 3)]);
    // The Refinement settings it was refined with, those not the defaults (as the card
    // says them): the engine's values and units (cellRange a fraction, bgInv 1 or 0), in
    // full, with the export's decimal mark; its window's ends, in °2θ (v600).
    const row = (k, v)=> csvLine([f.label, '', k, v, '', num(st.Rwp*100, 3), num(st.Rexp*100, 3), num(st.chi2, 3)]);
    fitUsed(r).forEach(u=> s += u.k === 'window' ? row('window_from_deg', fitTxt(u.v[0]).replace('.', decimal)) + row('window_to_deg', fitTxt(u.v[1]).replace('.', decimal))
      : row('fit_' + u.k, typeof u.v === 'boolean' ? (u.v ? '1' : '0') : typeof u.v === 'string' ? u.v : fitTxt(u.v).replace('.', decimal)));
  });
  out.push({ name: pre + 'rietveld_results.csv', text: s });
  // The peak widths of every refined sample.
  const num = (v, d)=> Number.isFinite(v) ? fmtData(v, d) : '';
  let pk = csvLine(['Pattern', 'Phase', 'hkl', '2Theta_deg', 'Relative_intensity', 'FWHM_deg', 'FWHM_esd_deg', 'eta', 'FWHM_corr_deg', 'FWHM_corr_esd_deg', 'Size_corr_nm', 'Size_corr_esd_nm', 'Delta_dstar_invA', 'Delta_dstar_esd_invA', 'Model_isotropic_FWHM_corr_deg', 'Model_free_shape_FWHM_corr_deg', 'Used_by_tests', 'Note']);
  let anyPk = false;
  fs.forEach(f=>{
    const wd = own(results, f.name).widths, refused = !!own(results, f.name).irfRefused;
    if (!wd) return;
    wd.phases.forEach(ph=> ph.rows.forEach(w=>{
      anyPk = true;
      const skip = [w.unread && 'not read: ' + w.unread, w.overlapped && 'overlapped', w.edge && 'edge', w.weak && 'weak', w.flat && 'no broadening above the instrument (the corrected FWHM an upper limit, 2 esd)'].filter(Boolean).join(' ');
      // Without a standard (or with one of another wavelength) the corr columns hold the
      // whole widths, the instrument's in.
      const note = [skip, !wd.corrected && (refused ? 'not corrected: the standard is of another wavelength' : 'not corrected: no instrumental standard'),
        !skip && w.HsEsdFit > 0 && `esds widened from the fit's ${num(w.HsEsdFit, 5)} deg by what a misfitting phase's reflections could do to it`].filter(Boolean).join('; ');
      const lim = w.flat && Number.isFinite(w.HsMax);
      pk += csvLine([f.label, ph.name, hklPlain(w.plain), num(w.tt, 5), num(w.rel, 4), num(w.H, 5), num(w.Hesd, 5), num(w.eta, 3), lim ? num(w.HsMax, 5) : num(w.Hs, 5), lim ? '' : num(w.HsEsd, 5), num(w.D, 4), num(w.Desd, 4), w.flat ? '' : num(w.dd, 6), w.flat ? '' : num(w.ddEsd, 6), num(w.model.iso, 5), ph.shaped ? num(w.model.shape, 5) : '', skip ? 'no' : 'yes', note]);
    }));
  });
  if (anyPk) out.push({ name: pre + 'rietveld_peaks.csv', text: pk });
  return out;
}

// The rows the settings window shows a card.
function rowsFor(std){
  // The settings that apply to this card: the samples' (a cell search), the standard's (a
  // zero scan; no free shape's, which it has none of: to v493 shown there).
  const fits = FITS.filter(m=> (!m.role || m.role === (std ? 'std' : 'sample')) && !(std && m.shape));
  // The modes and the start's groups shown: the standard's, those that apply to it (its
  // displacement parameters and its texture; STD_NA's and STD_HOLD_NA's are not there).
  const modes = std ? MODES.filter(m=> !STD_NA.includes(m.k)) : MODES;
  const holds = std ? HOLDS.filter(([k])=> !STD_HOLD_NA.includes(k)) : HOLDS;
  return { fits, modes, holds };
}
// A Refinement setting not at its default (what Defaults sets back): on the standard one it
// shows (to v493 any key kept, a free shape's hidden there too); a sample's reads as before.
const fitShown = (fit, std, fits) => std ? fits.some(m=> m.k in fit) : !!Object.keys(fit).length;
// Why a mode does not apply to a phase (its checkbox and depth disabled), or ''. (The
// standard's rows that never apply are not shown: to v493 they were, disabled, said so.)
const naOf = (q, k) => k === 'wppm' && !q.on.size ? 'WPPM is a profile of the crystallite size: switch the size on first'
  : k === 'occ' && siteList(q).length < 2 ? "A phase of one site: its occupancy is the scale, which the pattern cannot tell from it" : '';
// What the automatic 1/2θ term gives for the pattern on show (the engine's rule, bgInvOn),
// on the card's window w (v600: where it starts).
function autoInvOf(f, w = WHOLE){
  if (!f) return { on: false, why: '' };
  const r = winAt(w, f.x), x0 = lowAt(f, r), on = bgInvOn(x0, 'auto'), at = Number.isFinite(x0) ? `starts at ${fitTxt(+x0.toFixed(2))}°` : 'holds none of its points';
  return { on, why: ` Here automatic gives ${on ? 'on' : 'off'}: ${f.label}${r ? '\'s window' : ''} ${at}.` };
}
// A Refinement entry not taken (commitFit), said in red under its field (v571, ALERTS-REVIEW.md
// C19, X17: to v570 in amber in the section's note, its name first): what is allowed, the
// entry, the value kept.
function fitRefusal(m, value, shown){
  const raw = String(value).trim(), rule = m.rule.charAt(0).toUpperCase() + m.rule.slice(1);
  return `${rule}${m.int && /[.,]/.test(raw) ? ', without a point or comma' : ''}${raw ? `: “${raw.length > 12 ? raw.slice(0, 12) + '…' : raw}” not taken` : ''}; ${shown} kept.`;
}

/* The card's state as saved (snapshot). Each phase's settings (on, dep) and the patterns it
   is not refined on. c: the card's phases, std, lab6 (its settings and, v612, its lot), pick,
   start, hold, fit, win (its window, v600: kept once it was Partial, as the Refinement settings
   only where changed), nextId, sel and results, and view: a sample card's { sizeBy, resNorm }. */
function stateOf(c){
  const { phases, std, lab6, pick, hold, fit, win, nextId, sel, results } = c;
  return { phases: phases.map(q=> ({ id: q.id, cif: q.cif, file: q.file, color: q.color, on: { ...q.on }, dep: { ...q.dep }, off: { ...q.off } })),
  ...(std ? { std: { on: { ...lab6.on }, dep: { ...lab6.dep } }, pick, lot: lab6.lot } : {}), start: c.start, hold: hold.slice(), fit: { ...fit }, ...(winOf(win).lo != null ? { win: winState(winOf(win)) } : {}),
  // (the results as they are: each frozen, shared by the states it is in; up to v486
  // every commit copied them all through JSON)
  nextId, sel, results: { ...results }, ...(c.view || {}) };
}
/* A state read back (restore, unless a step during a run keeps the card's): the phases,
   each with its settings made valid (a flag or depth missing, its default) and its CIF read
   (one that is not read is left out), the standard's own settings, the
   phase chosen and its LaB6's lot (v612: a project before it, 660b), the start, the Refinement settings, the window (v600: none, a project before
   it, Whole) and the next id. Phases that are no list are none (v568; to v567 they threw, and
   a project holding them stopped halfway through its restore). */
function readState(s, std){
  const phases = (Array.isArray(s.phases) ? s.phases : []).flatMap(q=>{ try { return [{ id: q.id, cif: q.cif, file: q.file, color: q.color,
    ...cleanSettings(q, std ? stdSettings() : defSettings()), prep: prepOf(q.cif, q.file),
    off: q.off && typeof q.off === 'object' ? Object.fromEntries(Object.keys(q.off).filter(k=> q.off[k]).map(k=> [k, true])) : {} }]; } catch(e){ return []; } });
  const out = { phases };
  if (std){
    // (the rows that do not apply to the standard stay off, whatever a file says)
    out.std = s.std ? cleanSettings(s.std, stdSettings()) : stdSettings();
    [out.std, ...phases].forEach(q=> STD_NA.forEach(k=> { q.on[k] = false; }));
    out.pick = phases.some(q=> q.id === s.pick) ? s.pick : 0;
    out.lot = lotOf(s.lot);
  }
  out.start = s.start === 'last' ? 'last' : 'cif';
  out.hold = Array.isArray(s.hold) ? HOLD_KEYS.filter(k=> s.hold.includes(k)) : HOLD_DEFAULT.slice();
  out.fit = cleanFit(s.fit);
  out.win = winOf(s.win);
  out.nextId = s.nextId || phases.reduce((m, q)=> Math.max(m, q.id + 1), 1);
  return out;
}
// A state's results, frozen as they come (the standard's the state's own, shared with the
// history; a sample card's a JSON copy xrd.js xrdRestore makes; up to v486 copied again
// in the restore).
function resultsOf(s){
  const results = {};
  if (s.results && typeof s.results === 'object') Object.keys(s.results).forEach(k=>{ setOwn(results, k, frozen(s.results[k])); });
  return results;
}

/* ---- The card's state (v559, out of xrd-rv.js's createRietveld) ----
   S: the card's instance as xrd-rv.js keeps it (cardState there): its phases, the standard's
   LaB6 (lab6) and the phase chosen for it (pick), its results, the settings, the run going
   on (busy, cur) or waiting for the standard's (waiting), and what its views show. The
   functions below read and set it, and touch no page. */
/* A view (the pattern's plot, the widths' table and plot, the Results' charts, a list, a
   box of text) is drawn again only when what it is drawn from changed: a plot keeps the
   key of its inputs as last drawn, a box of markup the markup it was given. In a key an
   object is a number of its own (idOf: the same object, the same number; a pattern's
   arrays never change, xrd.js), a result is when it was refined (resKey: an undo gives
   back the same as a copy), and a plot's size on the page is there (xrd-rv.js sizeOf: 0 out
   of sight, so one drawn hidden is drawn again when shown). Up to v490 every edit drew the
   whole card again (a setting changed: its plots, tables and 3D cell, 55 ms with 12
   patterns), and a label changed every card. A value that is no object, which a project
   read in may hold where one should be (a result or a file's instrument a number), is
   there as itself: a WeakMap takes no such key (it threw in the restore, which drew such
   a project before). */
const ids = new WeakMap();
let nid = 0;
const idOf = o => o == null ? '-' : typeof o !== 'object' && typeof o !== 'function' ? typeof o + ':' + String(o) : ids.get(o) || (ids.set(o, ++nid), nid);
const resKey = r => !r ? '-' : Number.isFinite(r.at) ? 'at' + r.at : 'r' + idOf(r);
// The key a refined pattern's curves are kept under (xrd-rv.js curvesKept): all they are made
// from — the 2θ and variance factors, the instrument, what they take from the result
// (exactly: exactJson; its window's range, v600), each phase's structure (its prep, one object
// for one CIF text) and colour, and the role.
const curveKey = (f, r, list, std) => exactJson([idOf(f.x), idOf(f.varMul), instrOf(f), [r.params, r.models, r.textures, r.fit, r.phases, r.cells, rangeOf(r.range)],
  list.map(q=> [q.id, idOf(q.prep), q.color]), !!std]);
// The card's phases (the standard's: the built-in LaB6 first); the one the standard is refined
// with; those refined on a pattern f (the standard's the one chosen; a sample's those ticked
// for it). locked: a run going on, or a sample's waiting for the standard's (what it takes as
// it starts locked).
const allPhases = S => S.std ? [S.lab6, ...S.phases] : S.phases;
const stdPhase = S => allPhases(S).find(q=> q.id === S.pick) || S.lab6;
const phasesFor = (S, f) => S.std ? [stdPhase(S)] : S.phases.filter(q=> !(f && own(q.off, f.name)));
const locked = S => S.busy || !!S.waiting;
/* A phase added from a CIF (addCifs), its id the next: the default settings, an isotropic
   size and strain, the rest off — the CIF's B held, also for a CIF that gives none (v428:
   one ΔB on nanocrystalline samples came out negative, taking up what the model lacks;
   RIETVELD.md §8.1). The standard's: its own (the instrument's widths, one ΔB). Its colour by
   the phases there before it (n). */
const newPhase = (id, text, file, prep, n, std) => ({ id, cif: text, file, color: PHASE_COLORS[n % PHASE_COLORS.length], prep, ...(std ? stdSettings() : defSettings()), off: {} });
// A phase removed (its row's ×): the standard's choice of it, and every result refined with it
// (no longer the model's), go with it.
function dropPhase(S, id){
  S.phases = S.phases.filter(q=> q.id !== id);
  if (S.pick === id) S.pick = 0;
  Object.keys(S.results).forEach(k=>{ if ((S.results[k].phases || []).includes(id)) delete S.results[k]; });
}
// The results of files no longer loaded go (all: every file loaded, those left out too).
function keepLoaded(results, all){
  const names = new Set(all.map(f=> f.name));
  Object.keys(results).forEach(k=>{ if (!names.has(k)) delete results[k]; });
}
// A start's groups held (the settings' Start): one ticked or not, in HOLDS' order.
const holdWith = (hold, k, on) => HOLD_KEYS.filter(x=> x === k ? on : hold.includes(x));
// The settings' Refinement section's note: an entry not taken (fitRefusal), else what it does.
const fitNoteText = note => note || 'For every pattern, from the next refinement. A result refined with other than the defaults says which, under its statistics.';
// A mode's row's title in the settings (why it does not apply, na; on the standard, why one ΔB
// is its default — the built-in LaB6's numbers, LAB6_LOTS' note).
const modeTitle = (m, na, std) => na || (std && m.k === 'adp' ? m.title + ". On the standard, one ΔB is the default: held, a B 0.1 Å² off moved the profile's X by 10 esd, the profile taking up the intensities' fall with angle" : m.title);
// The settings' body is built again only when the phases on show change (their key).
const settingsKeyOf = list => list.map(q=> [q.id, q.color, q.prep.name].join()).join('|');
/* A Refinement setting entered (xrd-rv.js commitFit, on change or Enter): e, the field's
   { auto (its 'automatic' box), checked, value, shown (the value it showed) }, autoOn() what
   automatic gives the pattern on show. Gives { fit }, the settings as taken (a value back at
   its default dropped; in FITS' order, as restore gives it: the undo history compares states
   as text); { refused }, the note on a value not allowed; { same }, a value as it was (Enter,
   then the change on leaving: one step); or null, nothing to take. */
function fitEntry(fit, m, e, autoOn){
  const k = m.k, f = { ...fit };
  if (e.auto){ if (e.checked) delete f[k]; else f[k] = autoOn(); }
  else if (m.bool) f[k] = e.checked;
  else if (m.choice){
    if (!m.choice.some(([v])=> v === e.value) || e.value === fitSettings(fit)[k]) return null;
    if (e.value === FIT_DEF[k]) delete f[k]; else f[k] = e.value;
  } else {
    const was = fitSettings(fit)[k], v = readFit(m, e.value);
    if (v === null) return { refused: fitRefusal(m, e.value, e.shown) };
    if (v === was) return { same: true };
    if (v === FIT_DEF[k]) delete f[k]; else f[k] = v;
  }
  return { fit: cleanFit(f) };
}

/* ---- A run (xrd-rv.js refine) ----
   What it takes as it starts, the same for all its files (an undo during a run would
   otherwise change them between files): copies of the phases with their settings and
   ticks, of the standard's phase, the start, the groups held, the Refinement settings, the
   window (v600), and the standard's profile (irf: none for the standard; up to v477 read per file, and the
   standard refined during a batch gave the patterns after it another); fell and bgFreed, the
   patterns refined from the CIF instead and those whose scales and background are refined
   rather than held (payloadFor); n patterns, done so far; tell, the standard's run's
   progress for a sample waiting on it. */
function runOf(S, irf, n, tell){
  const copy = q => ({ ...q, on: { ...q.on }, dep: { ...q.dep }, off: { ...q.off } });
  return { ph: S.phases.map(copy), std: copy(stdPhase(S)), start: S.startFrom, hold: S.hold.slice(), fit: { ...S.fit }, win: S.win, irf,
    fell: [], bgFreed: [], n, done: 0, tell };
}
// Why Refine has nothing to refine (no pattern with a phase): the standard's, a sample's (the
// words the results under the pattern say too, v571: to v570 two sentences, ALERTS-REVIEW.md X08).
const NO_TICK = 'No phase ticked for this pattern: tick one in the list, or add one from a CIF.';
const nothingText = (std, n) => std ? 'Load the standard\'s file to refine it.' : n ? NO_TICK : 'Add a phase from a CIF to refine.';
/* What a run that failed says, an error in the status's place (xrd-rv.js setStatus, v571,
   ALERTS-REVIEW.md X07: to v570 "⚠ {message}", grey): "Refinement failed: {why}.", the
   engine's or the worker's message as its why, its first word not capitalised where it is a
   plain one (The, A, …: a phase's name keeps its case); a message that says so already, as
   it is. */
const lowerFirst = t => /^(The|A|An|No|None|Not|Two|Too)\b/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t;
const bareWhy = t => String(t == null ? '' : t).replace(/^⚠\s*/, '').trim().replace(/[.\s]+$/, '');
function failText(msg){
  const m = bareWhy(msg);
  if (!m || /^refinement failed$/i.test(m)) return 'Refinement failed.';
  if (/^(the )?refinement (worker )?failed\b/i.test(m)) return m.charAt(0).toUpperCase() + m.slice(1) + '.';
  return `Refinement failed: ${lowerFirst(m)}.`;
}
// A result of another engine its workers failed to compute again, twice (xrd-rv.js recJob): a
// warning in its pattern's results, with why (v591).
const recFailText = why => `Its saved result could not be computed again: ${lowerFirst(bareWhy(why)) || 'its workers gave no reason'}. Refine again.`;
/* The CIFs a drop could not add ([file, its reader's message] each), an error in the status's
   place: "Not added: {file}: {why}." (several: an item each under "Not added:", grouped by why:
   alerts.js lineItem, v643), markup. */
function notAddedLines(errs){
  const ls = errs.map(([f, m])=> lineItem(f, lowerFirst(bareWhy(m))));
  return ls.length === 1 ? ['Not added: ' + ls[0].line] : ls.length ? ['Not added:', ...ls] : [];
}
// A run ended: the patterns refined from the CIF though asked from their last result, and
// those whose scales and background were refined rather than held.
const runEndText = run => [run.fell.length && `From the CIF, no last result to start from: ${run.fell.join('; ')}.`,
  run.bgFreed.length && `Scales and background refined, not held: the background's terms changed since the last result (${run.bgFreed.join(', ')}).`].filter(Boolean).join(' ');
/* A run's progress (xrd-rv-pool.js lanes' progress): one pattern under way, as its lane says
   it, its stages; several, their names and how many are done. The status's words, or null
   for none new (lbl: a pattern's label by its index; from: ' from its last result' where it
   starts so). */
function progressStatus(run, on, k, stage, what, lbl, from){
  if (on.length > 1) return what !== 'progress' || stage ? `Refining ${on.map(lbl).join(', ')}… (${run.done} of ${run.n} done)` : null;
  if (what === 'start') return `Refining ${lbl(k)}${from[k]}…`;
  if (what === 'done' && on.length) return `Refining ${lbl(on[0])}…`;
  return stage ? `Refining ${lbl(k)}: ${stage}…` : null;
}
// What the standard's run tells a sample waiting on it (the stages say the rest: a start from
// the last result has its own).
const progressTell = (on, k, stage, lbl) => stage ? `${lbl(k)}: ${stage}` : on.map(lbl).join(', ');
// Stopped (cancel): a wait for the standard's run (own: the standard's run started by it, which
// stops with it); a run, the patterns done kept.
const waitStopText = own => own ? 'Stopped, the standard\'s refinement with it: nothing refined.' : 'Stopped waiting for the standard\'s refinement: nothing refined.';
const stoppedText = (run, std) => run.n > 1 ? `Stopped after ${run.done} of ${run.n} patterns: the others keep what they had.` : `Stopped: ${std ? 'the standard' : 'the pattern'} keeps what it had.`;
// The question Refine asks with no refined standard (xrd-rv.js press, utils.js confirmModal's
// message, primary and other answer): refine the standard first, or load one.
const stdQuestion = loaded => [loaded
  ? 'The instrumental standard is not refined: without its profile the widths, and the sizes from them, include the instrument\'s. Refine it first, with the settings of its window?'
  : 'No instrumental standard is loaded: without its profile the widths, and the sizes from them, include the instrument\'s.',
  loaded ? 'Refine the standard first' : 'Load a standard…', 'Refine without the standard'];
// The standard's run, refined first, gave no profile (r: its { ok, why }): stopped, said in the
// status (grey); else an error there (xrd-rv.js stdFirst; v571: to v570 grey, its why in brackets).
const stdFailText = r => r.ok ? 'The standard\'s refinement gave no profile (its file changed meanwhile?): nothing refined.'
  : r.why === 'stopped' ? 'The standard\'s refinement was stopped: nothing refined.' : `The standard's refinement failed: ${lowerFirst(bareWhy(r.why)) || 'no reason given'}; nothing refined.`;
// Refine's title: a wait for the standard's run (one the standard's window started: Cancel
// ends the wait, not that run), else why it cannot run now (why).
const refineTitle = (waiting, why) => waiting ? (waiting.own ? 'The standard is refined first: Cancel stops it' : 'Waiting for the standard\'s refinement: Cancel stops waiting (the standard goes on)') : why;
/* The standard's run as a sample's Instrumental standard… shows it (run: host.stdRun, null
   when none runs, else { frac }, not known before the worker's first word): the key it is
   shown under, its name, its progress along the button's foot and its title. */
function stdRunView(run){
  const pct = run && Number.isFinite(run.frac) ? Math.round(Math.max(0, Math.min(1, run.frac))*100) : null;
  const t = pct == null ? 'refining' : `refining, ${pct} %`;
  return { key: run ? 'run:' + pct : '', label: `Instrumental standard… (${t})`, prog: pct == null ? '0' : String(pct/100),
    title: `The instrumental standard is being refined${pct == null ? '' : ` (${pct} %)`}: its window, this button, shows the run and can stop it` };
}
// A row's × and tick (the standard's: its choice) while a run goes on or waits (lock): the
// × disabled, a tick with no pattern on show (f) disabled, as ever; each titled why.
const ROW_TITLES = { del: ['Remove phase', 'the phase stays until it ends'], on: ['Refined on this pattern (each pattern its own)', 'the tick stays as it is until it ends'],
  pick: ['The phase the standard is refined with', 'the phase chosen stays until it ends'] };
const rowLock = (k, lock, f) => ({ off: k === 'del' ? lock : k === 'on' && !f, title: lock ? 'A refinement is running: ' + ROW_TITLES[k][1] : ROW_TITLES[k][0] });

/* ---- What the card's views are drawn from ---- */
// The pattern's plot (xrd-rv.js drawPlot): the pattern, its instrument, its result, the phases
// (each one's structure, colour and tick on it, the standard's chosen), the window and whether
// its lines are dragged (v600: not while a run goes on), and the plot's size.
const plotKeyOf = (S, f, r, size) => [f.name, idOf(f.x), idOf(f.y), idOf(f.varMul), idOf(instrOf(f)), winKey(S.win), locked(S), resKey(r), S.std ? S.pick : '',
  allPhases(S).map(q=> [q.id, q.color, idOf(q.prep), own(q.off, f.name) ? 0 : 1].join(':')).join(), size].join('|');
/* The rows of ticks, a phase's each (nRows), under a pattern drawn from lo to hi (its span A, 1
   where it is flat): each row's height and the gap above it (rowH, rowGap), the first row's top
   (tickTop) and, a gap under the last row, the frame's foot (bottom). The Rietveld card's pattern
   (patternFrame) and, from v629, a Scherrer card's sample with a CIF (xrd-peaks-model.js anaTicks). */
function tickFrame(lo, hi, nRows){
  const A = (hi - lo) || 1, rowH = 0.045*A, rowGap = 0.02*A, tickTop = lo - rowGap;
  return { A, rowH, rowGap, tickTop, bottom: tickTop - nRows*(rowH + rowGap) - rowGap };
}
/* The pattern's plot's frame (drawPattern): from the pattern's lowest to its highest count,
   a row of ticks a phase (nRows) under it and, with a fit, the difference (diff) under them;
   range: the plot's [x0, x1, y0, y1] over the scan (xs); off: the difference's shift. */
function patternFrame(ys, nRows, diff, [xa, xb]){
  const hi = Math.max(...ys), { A, rowH, rowGap, tickTop, bottom } = tickFrame(Math.min(...ys), hi, nRows);
  let off = 0, range;
  if (diff){
    // (a window's, v600: none outside it)
    const d = Array.from(diff).filter(Number.isFinite), dHi = Math.max(...d), dLo = Math.min(...d);
    off = bottom - dHi;
    range = [xa, xb, off + dLo - 0.03*A, hi + 0.05*A];
  } else range = [xa, xb, bottom, hi + 0.05*A];
  return { rowH, rowGap, tickTop, off, range };
}
// A phase's row of ticks (its k-th), as segments: each reflection's 2θ from the row's foot to
// its top.
function tickSegs(g, k, { rowH, rowGap, tickTop }){
  const y1 = tickTop - k*(rowH + rowGap), y0 = y1 - rowH, xs = [], yv = [];
  g.tt.forEach(t=>{ xs.push(t, t); yv.push(y0, y1); });
  return { xs, yv };
}
/* The rows of ticks drawn on a plot (plot.js segments, redrawn as it is zoomed or panned), in
   tickFrame's frame fr: a phase's (groups: { name, color, tt }) in its colour, named by it; front,
   over the plot's overlay lines (v631: a Scherrer card's, over its peaks' lines; the Rietveld
   card's with the data, as before). The Rietveld card's pattern and, from v629, a Scherrer card's
   sample with a CIF: one code for both. */
function drawTicks(plot, groups, fr, front = false){
  groups.forEach((g, k)=>{ const { xs, yv } = tickSegs(g, k, fr); plot.segments(xs, yv, g.color, 1.2, { label: g.name, key: 'ticks/' + g.name, front }); });
}
/* The Results' stacked plot (drawStacked): shown, the patterns with their observed less the
   background (y); its key (a label no part of it), its range and each line, normalised as
   Settings… say (global: each divided by the largest; local: by its own; none: as they are,
   the largest spacing them, the plot's unit). U: { maxArr } (utils.js). */
const stackKeyOf = (resNorm, size, shown) => [resNorm, size, ...shown.map(({ f, y })=> [f.name, f.color, idOf(f.x), idOf(y)].join(':'))].join('|');
function stackOf(U, shown, resNorm){
  const gmax = Math.max(1e-12, ...shown.map(({ y })=> U.maxArr(y)));
  const unit = resNorm === 'none' ? gmax : 1, n = shown.length, baseOf = j => -j*1.1*unit;
  let lo = Infinity, hi = -Infinity;
  shown.forEach(({ f })=>{ const [a, b] = scanRange(f); lo = Math.min(lo, a); hi = Math.max(hi, b); });
  if (!isFinite(lo)){ lo = 0; hi = 1; }
  return { range: [lo, hi, baseOf(Math.max(0, n - 1)), baseOf(0) + 1.1*unit], lines: shown.map(({ f, y }, j)=>{
    const mx = resNorm === 'local' ? (U.maxArr(y) || 1) : resNorm === 'none' ? 1 : gmax, norm = y.map(v=> v/mx);
    return { f, norm, ys: norm.map(v=> v + baseOf(j) + 0.05*unit) };
  }) };
}
// The note under the size chart (drawSizes; any: a size to chart).
const sizeNoteOf = (sizeBy, fs, results, any) => !any ? (sizeBy === 'peak' ? 'No peak the tests use.' : 'No size refined: the size is off, or every phase was refined without one.')
  : sizeBy === 'peak' ? "Each reflection's own size (Scherrer, K = 0.9, on its FWHM less the instrument's), the peaks the tests use." : sizeKinds(fs, results).map(k=> SIZE_KINDS[k][1]).join(' ');
// The size chart's points, a colour and an offset each (beside its column's centre by its
// offset, in the plot's units: svgW the chart's width, n its columns).
function pointGroups(pts, svgW, n){
  const groups = new Map();
  pts.forEach(m=>{ const k = m.color + '|' + m.dx; if (!groups.has(k)) groups.set(k, { color: m.color, dx: m.dx, xs: [], ys: [] }); const g = groups.get(k); g.xs.push(m.x + m.dx/((svgW - 75)/(n + 1))); g.ys.push(m.v); });
  return groups;
}
// A solid's views: the solids of a pattern as last drawn; how one was turned, by pattern and
// solid; its PNG's name.
const solidsKeyOf = (f, list) => (f ? f.name : '') + JSON.stringify(list);
const turnKeyOf = (f, s) => f.name + '|' + s.id + '|' + JSON.stringify([s.type, s.dims, s.frame]);
const solidPngName = (f, s) => `XRPD_shape_${f.label}_${s.name}.png`.replace(/[^\w.-]+/g, '_');
// The widths' table, Williamson–Hall plot and tests as last drawn: the pattern, its result,
// the phases' colours and the plot's size.
const widthsKeyOf = (f, r, all, size) => [f.name, resKey(r), all.map(q=> q.id + ':' + q.color).join(), size].join('|');
// A peak of the widths' table (its row's data, d), of the pattern file; two the same; the
// picked one and the one under the pointer, each once (marked on the pattern and on the
// Williamson–Hall plot).
const pkOf = (file, d, colorOf) => ({ file, tt: +d.tt, lab: d.lab, ph: +d.ph, color: colorOf(+d.ph) });
const samePk = (a, b) => !!a && !!b && a.file === b.file && a.lab === b.lab && a.ph === b.ph;
const markedOf = (sel, hov) => [sel, hov].filter((k, i, a)=> k && (i === 0 || !a[0] || a[0].lab !== k.lab || a[0].ph !== k.ph));
/* Williamson–Hall (drawWH): H·cosθ (10⁻³ rad; H the corrected FWHM, not the integral
   breadth β) against 4·sinθ for the peaks the tests use, each with its esd and hkl (pts),
   and the models' own points beside them (mods: the isotropic model's and the free
   shape's); the range from 4·sinθ = 0, where a line meets the axis at Kλ/D, and from 0 up,
   or from below the lowest error bar or line where one goes under 0 (a negative intercept:
   no size). */
function whPoints(phs, colorOf){
  const D2R = Math.PI/180, pts = [], mods = [];
  phs.forEach(ph=> ph.rows.forEach(w=>{
    if (w.overlapped || w.edge || w.weak || w.flat || !(w.W > 0)) return;
    const x = 4*w.sin, k = 1e3*D2R*w.cos;
    pts.push({ x, y: w.W*k, e: (w.Wesd || 0)*k, label: w.label, ph: ph.id, color: colorOf(ph.id) });
    if (Number.isFinite(w.model.iso)) mods.push({ x, y: w.model.iso*k, kind: 'iso' });
    if (ph.shaped && Number.isFinite(w.model.shape)) mods.push({ x, y: w.model.shape*k, kind: 'shape' });
  }));
  return { pts, mods };
}
function whRange(pts, mods, phs){
  const xb = 1.12*Math.max(...pts.map(q=> q.x)) || 1;
  const ys = pts.flatMap(q=> [q.y - q.e, q.y + q.e]).concat(mods.map(m=> m.y),
    phs.flatMap(ph=> Number.isFinite(ph.wh.a) ? [1e3*ph.wh.a, 1e3*(ph.wh.a + ph.wh.b*xb)] : []));
  const y0 = Math.min(0, ...ys), y1 = Math.max(...ys), dy = (y1 - y0) || 1;
  return [0, xb, y0 < 0 ? y0 - 0.08*dy : 0, y1 + 0.12*dy];
}
// The title by the results' box's title (renderFitSet): a result's, or what Refine will refine.
const fitSetTitle = (done, n) => done ? 'What this result was refined with' : n ? 'What Refine will refine: Settings… changes it' : '';
// The 3D cell's key (renderCell): by the CIF's content too (ids start again at 1 in each
// project and after an undo, so another CIF of the same cell kept the atoms shown before, the
// details the new ones, to v486) and by its name, which a CIF without one takes from its file's.
const cellKeyOf = q => q.id + '|' + cellKey(q.prep.cell) + '|' + q.prep.src + '|' + q.prep.name;

/* ---- The card's state saved and read back ---- */
// As saved (stateOf), with its view: a sample card's { sizeBy, resNorm }.
const snapshotOf = S => stateOf({ phases: S.phases, std: S.std, lab6: S.lab6, pick: S.pick, start: S.startFrom, hold: S.hold, fit: S.fit, win: S.win, nextId: S.nextId, sel: S.sel,
  results: S.results, view: S.res ? { sizeBy: S.sizeBy, resNorm: S.resNorm } : null });
/* A state put back into the card (xrd-rv.js restore; keep: a step of the history while a run
   goes on here or waits, which keeps what the run takes as it starts and the patterns it has
   written over the state's results). U: { normOf } (utils.js). */
function restoreInto(U, S, s, keep){
  if (!keep){
    const t = readState(s, S.std);
    S.phases = t.phases;
    if (S.std){ Object.assign(S.lab6, t.std, lab6Of(t.lot)); S.pick = t.pick; }
    S.startFrom = t.start; S.hold = t.hold;
    // (a note on an entry not taken is about the settings before)
    S.fit = t.fit; S.fitNote = null; S.win = t.win;
    S.nextId = t.nextId;
    // (the settings' body built anew: to v567 '', the key of no phase, which left a body
    // open on the phases undone)
    S.setKey = null;
  }
  S.sel = Number.isInteger(s.sel) ? s.sel : null;
  S.results = resultsOf(s);
  if (keep && S.wrote) S.results = { ...S.results, ...S.wrote };
  S.sizeBy = s.sizeBy === 'peak' ? 'peak' : 'sample'; S.resNorm = U.normOf(s.resNorm);
}
/* What the card shows beside its state (xrd.js shows): the peak picked in its table of
   widths, how each crystallite's solid was turned (by pattern and solid, as S.solidTurns),
   the phase on show (by its id and name) and how its unit cell was turned (by the cell's
   key), given back (nextInto) as its tab wakes or the page is reloaded, the state restored,
   for its next drawing. */
function showsOf(S){
  const turns = new Map(S.solidTurns);
  S.solidViews.forEach(({ view, turnKey })=>{ if (view.getView) turns.set(turnKey, view.getView()); });
  const v = {}, q = allPhases(S).find(x=> x.id === S.sel), cell = S.cellV && S.cellKeyShown ? S.cellV.getView() : null;
  if (S.pkSel) v.pk = { ...S.pkSel };
  if (turns.size) v.turns = [...turns];
  if (q) v.sel = { id: q.id, name: q.prep.name };
  if (cell) v.cell = { key: S.cellKeyShown, R: cell.R };
  else if (S.cellNext) v.cell = S.cellNext;
  return Object.keys(v).length ? v : null;
}
function nextInto(S, v){
  const p = v && v.pk;
  if (p && typeof p.file === 'string' && typeof p.lab === 'string' && Number.isFinite(p.tt) && Number.isFinite(p.ph))
    S.pkSel = { file: p.file, tt: p.tt, lab: p.lab, ph: p.ph, color: typeof p.color === 'string' ? p.color : '#888' };
  if (v && Array.isArray(v.turns)) v.turns.slice(-50).forEach(e=>{ if (Array.isArray(e) && typeof e[0] === 'string' && e[1] && typeof e[1] === 'object') S.solidTurns.set(e[0], e[1]); });
  // (the phase where it is still there under its name; the cell's turn at its next drawing)
  const s = v && v.sel, q = s && allPhases(S).find(x=> x.id === s.id);
  if (q && q.prep.name === s.name) S.sel = q.id;
  const c = v && v.cell;
  S.cellNext = c && typeof c.key === 'string' && Array.isArray(c.R) ? { key: c.key, R: c.R } : null;
}

export { PHASE_COLORS, prepPhase, textKey, prepOf, readCifs, cellKey, MODES, MODE, siteList, listOf, depOf, defSettings, stdSettings, cleanSettings, engineOf,
  HOLD_KEYS, HOLD_DEFAULT, START_RULE, FIT_DEF, FITS, FIT, fitTxt, readFit, cleanFit, formulaOf,
  SIZE_KINDS, hklShow, hklPlain, hklRuns, plotRuns,
  instrOf, instrRead, bytesHeld, LAB6_ID, LAB6_LOTS, LOT_DEF, lotOf, lotCell, lab6Cif, lab6Name, lab6File, lab6Prep, lab6Of, current, sameStale, recomputingText, irfOf, sameIrf, lastUnusable, payloadFor, resultRecord, recomputedRecord,
  resultPhases, curvesFrom, evalPayload, exactJson, scanRange, phaseReflections, tickRows, groupTicks,
  sizesOf, sizeKinds, sizeMarks, fitUsed, csvTables, rowsFor, fitShown, naOf, autoInvOf, fitRefusal, stateOf, readState, resultsOf,
  idOf, resKey, curveKey, allPhases, stdPhase, phasesFor, locked, newPhase, dropPhase, keepLoaded, holdWith, fitNoteText, modeTitle, settingsKeyOf, fitEntry,
  runOf, NO_TICK, nothingText, failText, recFailText, notAddedLines, msgOf, instrMsgs, NO_INSTR, runEndText, progressStatus, progressTell, waitStopText, stoppedText, stdQuestion, stdFailText, refineTitle, stdRunView, ROW_TITLES, rowLock,
  plotKeyOf, tickFrame, patternFrame, tickSegs, drawTicks, stackKeyOf, stackOf, sizeNoteOf, pointGroups, solidsKeyOf, turnKeyOf, solidPngName, widthsKeyOf, pkOf, samePk, markedOf,
  whPoints, whRange, fitSetTitle, cellKeyOf, snapshotOf, restoreInto, showsOf, nextInto };
