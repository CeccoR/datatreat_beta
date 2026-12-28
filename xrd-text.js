/* =========================================================
   XRPD — a pattern in a text file (v635, the user's request: "an import of text files, above all
   for XRPD, which today reads only XML"): .xy, .xye, .txt, .csv, .dat, .asc and the like, its 2θ
   and intensities in columns under whatever header lines come first, read through textdata.js
   (the encoding, delimiter, decimal mark and lines skipped found from the file or set in Import
   Options); the columns its header names, or those Import Options set. What an XRDML header
   describes and such a file does not, the instrument (wavelengths and their ratio, the goniometer,
   the monochromator, the Soller slits) and the intensities' unit with the counting time, from the
   settings the file's header writes where it writes them (the PANalytical CSV's, Bruker's UXD,
   Rigaku's RAS), else from Import Options (the "Text files" sections), else assumed: each
   assumption said under the Rietveld card's pattern (xrd-math.js MSG), as an XRDML file's are.
   From v646 (the user's request, BACKLOG's leftovers of v635): a Bruker UXD file of counts alone,
   its 2θ built from its header; a Rigaku RAS file's third column, its attenuator's factor,
   applied; an x in d (Å) or Q (Å⁻¹), made 2θ at the instrument's Kα₁.
   No DOM: the tests run it in Node. xrd.js hands an XML file to xrd-instr.js, any other here
   (scansOf).
========================================================= */
import { textReader, textLines, readBlock, keyValues, nameUnit, parseNum, readSeries, splitFields } from './textdata.js';
import { colChoices, keyOf } from './importopts-model.js';
import { ANODE_LINES, decodeXml, noiseCountScale, readXrdmlInstrumentText } from './xrd-instr.js';
import { MSG } from './xrd-math.js';

/* ---- Import Options (importopts-model.js): the "Text files" sections. An XRDML file says all
   its reading needs and takes none of them ---- */
const COLS = 'Text files: columns and intensities', INS = 'Text files: the instrument, where the file does not say';
const AUTO_NUM = { def: null, empty: 'automatic' };
const TT = { key: 'tt', sec: COLS, label: 'x column', title: 'The column of the x: 2θ in degrees, or d or Q (the x quantity). Automatic: the one the header names (2θ, 2Theta, Angle, Pos.; d, d-spacing; Q), else the first', choices: colChoices('Automatic') };
const XQ = { key: 'xq', sec: COLS, label: 'x quantity', title: "What the x column holds: 2θ, or d or Q, made 2θ at the instrument's Kα₁ (the one typed or the anode's below, else the file's, else Cu's, assumed and said); points at 2θ = 180° or past it left out, said. Automatic: as the column's header names it (d, d-spacing; Q, q; in nm or nm⁻¹ where its unit says so), else 2θ", choices: [['', 'Automatic'], ['tt', '2θ (°)'], ['d', 'd (Å)'], ['q', 'Q (Å⁻¹)']] };
const Y = { key: 'y', sec: COLS, label: 'Intensity column', title: 'The column of the intensities. Automatic: the one the header names (Intensity, Counts, cps), else the first after the x', choices: colChoices('Automatic') };
const ESD = { key: 'esd', sec: COLS, label: 'esd column', title: "The column of each intensity's standard deviation, which the Rietveld weights take (its variance esd²). Automatic: the one the header names (esd, σ, error), else a .xye file's third; None: the weights from the counts", choices: colChoices('Automatic', [['none', 'None']]) };
const UNIT = { key: 'unit', sec: COLS, label: 'Intensities', title: "Counts, or counts per second (a rate, whose weights need the time each point was counted). Automatic: as the file says (a header's cps or counts/s, UXD's _2THETACPS), else counts", choices: [['', 'Automatic'], ['counts', 'Counts'], ['cps', 'Counts per second']] };
const TIME = { key: 'time', sec: COLS, label: 'Counting time per step (s)', title: "The time each point was counted, for the weights of intensities in counts per second. Empty: the file's (UXD's _STEPTIME, a header's Time per step), else estimated from the noise", num: { min: Number.MIN_VALUE, max: 1e6 }, ...AUTO_NUM };
const ANODE = { key: 'anode', sec: INS, label: 'Anode', title: "The tube's anode: its tabulated Kα₁ and Kα₂ (Bearden), their ratio 0.5. Automatic: the wavelengths the file gives, else its anode's, else Cu", choices: [['', 'Automatic'], ...Object.keys(ANODE_LINES).map(a=> [a, a])] };
const LAM1 = { key: 'lam1', sec: INS, label: 'Kα₁ (Å)', title: "A wavelength typed, over the anode's and the file's: alone, a single wavelength (a synchrotron's, behind a Kα₁ monochromator), with Kα₂ the two lines. Empty: the file's, else the anode's", num: { min: 0.01, max: 10 }, ...AUTO_NUM };
const LAM2 = { key: 'lam2', sec: INS, label: 'Kα₂ (Å)', title: "The second line's wavelength, over the anode's and the file's. Empty: the file's, else the anode's (none beside a Kα₁ typed)", num: { min: 0.01, max: 10 }, ...AUTO_NUM };
const RATIO = { key: 'ratio', sec: INS, label: 'Kα₂/Kα₁ ratio', title: "The second line's intensity over the first's (0: Kα₁ alone). Empty: the file's, else 0.5 with two lines", num: { min: 0, max: 1 }, ...AUTO_NUM };
const MONO = { key: 'mono', sec: INS, label: 'Monochromator', title: "For the polarisation factor; an incident-beam Ge(111) passes Kα₁ alone. Automatic: none", choices: [['', 'Automatic'], ['none', 'None'], ['graphite', 'Diffracted-beam graphite (002)'], ['Ge', 'Incident-beam Ge(111), Kα₁ alone']] };
const RADIUS = { key: 'radius', sec: INS, label: 'Goniometer radius (mm)', title: "The specimen displacement in mm is read through it. Empty: the file's, else 240 mm", num: { min: 1, max: 2000 }, ...AUTO_NUM };
const SOLLER = { sec: INS, title: "The Soller slits' openings, both given: the standard's axial divergence by Cheary–Coelho's full model (typically 0.02–0.04 rad). Empty: Finger–Cox–Jephcoat's one parameter", num: { min: Number.MIN_VALUE, max: 0.3 }, def: null };
export const IMPORT = { text: true,
  fields: [TT, XQ, Y, ESD, UNIT, TIME, ANODE, LAM1, LAM2, RATIO, MONO, RADIUS, { ...SOLLER, key: 'sollerI', label: 'Incident Soller (rad)' }, { ...SOLLER, key: 'sollerD', label: 'Diffracted Soller (rad)' }],
  per: [XQ, UNIT, TIME, ANODE, LAM1] };
// The fields a text file's own row offers (importopts.js rows' own; an XRDML file's, none).
export const OWN = IMPORT.per.map(f=> f.key);

/* ---- The file's header ---- */
const word = (w, list)=> list.some(t=> w.includes(t));
/* The settings an instrument's text export writes in its header (textdata.js keyValues) that
   the reading takes: the wavelengths and their ratio, the anode, the goniometer's radius, the
   counting time per step, the intensities' unit, the sample's name. The PANalytical CSV
   ('K-Alpha1 wavelength,1.540598', 'Ratio K-Alpha2/K-Alpha1,0.5', 'Anode material,Cu',
   'Goniometer radius,240.00'), Bruker's UXD ('_WL1=1.540600', '_WLRATIO=0.5', '_STEPTIME=1',
   "_SAMPLE='ZnO'", a line _2THETACPS over the data), Rigaku's RAS ('*HW_XG_WAVE_LENGTH_ALPHA1
   "1.540593"', '*HW_XG_TARGET_NAME "Cu"'), a line '# Wavelength: 0.7293' (one wavelength). A Kβ
   is none of them. A wavelength in Å, or in nm or m where its value says so (v646: pyFAI's
   '# Wavelength: 1.0e-10 m', its integration's 'Distance Sample to Detector' no sample's name).
   The scan of a UXD file of counts alone (v646, uxdPoints): '_START=10.000000' (else
   '_2THETA=10.000000'), '_STEPSIZE=0.020000', '_STEPCOUNT=3501'. → { lam1, lam2, ratio, anode,
   radius, time, rate, sample, start, tt0, step, steps } (those found) */
function headOf(top){
  const h = {};
  for (const { key, value } of keyValues(top)){
    const w = key.split('_'), v = parseNum(value), set = (k, val = v)=>{ if (!(k in h) && Number.isFinite(val)) h[k] = val; };
    if (word(w, ['beta', 'kβ', 'kb', 'wl3'])) continue;
    if (word(w, ['ratio', 'wlratio'])) set('ratio');
    else if (word(w, ['wl1', 'alpha1', 'kα1', 'ka1', 'lambda1'])) set('lam1', angstrom(v, value));
    else if (word(w, ['wl2', 'alpha2', 'kα2', 'ka2', 'lambda2'])) set('lam2', angstrom(v, value));
    else if (word(w, ['wavelength', 'lambda', 'λ'])) set('lam1', angstrom(v, value));
    else if (word(w, ['anode', 'target'])){ const m = /\b(Cu|Co|Mo|Cr|Fe|Ag|W|Rh)\b/i.exec(value); if (m && !h.anode) h.anode = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(); }
    else if (w.includes('radius')) set('radius');
    else if (/steptime|timeperstep|countingtime|timestep/.test(w.join(''))){ if (!('time' in h) && v > 0) h.time = /\bms\b/i.test(value) ? v/1000 : v; }
    else if (w.includes('sample') && !word(w, ['mode', 'spinning', 'spinner', 'stage', 'holder', 'changer', 'position', 'distance', 'detector'])){ if (!h.sample) h.sample = value; }
    else if (w.includes('unit') && word(w, ['y', 'intensity', 'int'])) h.rate = RATE.test(value);
    else if (UXD_SCAN[key]) set(UXD_SCAN[key]);
  }
  for (const l of top){
    const m = /^\s*_(2THETA)?(CPS|COUNTS)\s*$/i.exec(l);
    if (m) h.rate = /cps/i.test(m[2]);
  }
  return h;
}
// A wavelength's value v in Å: as written, or from nm or m where its unit says so (its last word).
const LAM_UNIT = { nm: 10, m: 1e10 };
const angstrom = (v, value)=>{ const u = /\b(nm|m)\s*$/i.exec(value); return u ? +(v*LAM_UNIT[u[1].toLowerCase()]).toPrecision(12) : v; };
// The scan a UXD header writes, by its settings' keys (keyValues'): its start, else its 2θ there; its step and steps.
const UXD_SCAN = { start: 'start', '2theta': 'tt0', stepsize: 'step', stepcount: 'steps' };
// Intensities per second, as a unit or a column's name writes them: cps, counts/s, c/s, 1/s, per s.
const RATE = /cps|c(ounts|ts)?\s*\/\s*s(ec)?\b|\b1\s*\/\s*s\b|per\s*s(ec(ond)?)?\b/i;

/* ---- The instrument ---- */
// (a number of Import Options, set: not null)
const has = v => v != null;
/* A monochromator Import Options name ('graphite', diffracted; 'Ge(111)', incident), read as an
   XRDML header naming it is (xrd-instr.js: its crystal, reflection and polarisation ratio K at
   λ₁), so that the two are one reading. */
function monoOf(crystal, side, lam1){
  const path = side + 'BeamPath';
  return readXrdmlInstrumentText(`<xrdMeasurement><usedWavelength><kAlpha1 unit="Angstrom">${lam1}</kAlpha1></usedWavelength><${path}><monochromator name="${crystal}"/></${path}></xrdMeasurement>`).monochromators[0];
}
/* What the refinement takes of the instrument (xrd-instr.js readInstrument's object, its
   `text` true): the header's settings (h) and Import Options' (x) over them, each assumption a
   message (xrd-math.js MSG) as an XRDML file's. The wavelengths, in this order: a Kα₁ typed (with
   the Kα₂ typed, else alone), the anode chosen (its Kα₁ and Kα₂, a Kα₂ typed over its own), the
   file's (its Kα₂ where it gives one, else alone), the anode the file names, Cu (warned, as an
   XRDML file without its wavelengths is); the ratio typed, else the file's, else 0.5 with two
   lines; one line alone, Kα₂ = Kα₁ with a ratio of 0. An incident-beam Ge(111) passes Kα₁ alone.
   Cu's lines assumed for want of any (no wavelength, no anode typed or named): lamAssumed, which a
   Scherrer card does not take for the file's (v649). */
function instrumentOf(h, x){
  const warnings = [], fileAnode = ANODE_LINES[h.anode] ? h.anode : null, byTable = !has(x.lam1) && (!!x.anode || !(h.lam1 > 0));
  const anode = x.anode || fileAnode || (byTable ? 'Cu' : null), table = byTable ? ANODE_LINES[anode] : null;
  let lam1 = has(x.lam1) ? x.lam1 : table ? table[0] : h.lam1;
  let lam2 = has(x.lam2) ? x.lam2 : has(x.lam1) ? NaN : table ? table[1] : h.lam2 > 0 ? h.lam2 : NaN;
  let ratio = has(x.ratio) ? x.ratio : h.ratio >= 0 && h.ratio <= 1 ? h.ratio : 0.5;
  if (byTable && !x.anode) warnings.push(MSG.warn(`No wavelength in the file: ${fileAnode ? `${anode} Kα assumed, its anode's` : 'Cu Kα assumed'} (Kα₁ ${table[0]} Å, Kα₂ ${table[1]} Å, Kα₂/Kα₁ ${ratio})${h.anode && !fileAnode ? ` (no line table for a ${h.anode} anode)` : ''}`));
  const monos = x.mono === 'graphite' ? [monoOf('graphite', 'diffracted', lam1)] : x.mono === 'Ge' ? [monoOf('Ge(111)', 'incident', lam1)] : [];
  if (x.mono === 'Ge' && lam2 > 0 && ratio > 0) warnings.push(MSG.info(`Incident-beam Ge(111) monochromator: it passes Kα₁ alone, so the Kα₂/Kα₁ ratio of ${ratio} is not used`));
  if (!(lam2 > 0) || x.mono === 'Ge' || !(ratio > 0)){ lam2 = lam1; ratio = 0; }
  const radius = has(x.radius) ? x.radius : h.radius > 0 ? h.radius : 240, soller = { incident: x.sollerI ?? undefined, diffracted: x.sollerD ?? undefined };
  const assumed = [!(has(x.radius) || h.radius > 0) && 'a 240 mm goniometer', !x.mono && 'no monochromator',
    !(has(x.sollerI) && has(x.sollerD)) && "no Soller slits (the axial divergence by Finger–Cox–Jephcoat's one parameter)", 'a fixed divergence slit', 'Bragg–Brentano reflection with a coupled θ–2θ scan'].filter(Boolean);
  warnings.push(MSG.info(`Not in a text file, assumed: ${assumed.join(', ')} (Import Options… sets the instrument)`));
  return { text: true, lam1, lam2, ratio, anode, lamAssumed: byTable && !x.anode && !fileAnode, radius, soller, divergence: { type: null }, filter: null,
    monochromator: monos.length > 0, monoSide: monos.length ? monos[0].side : null, monoK: monos.length ? monos[0].K : undefined, monochromators: monos, warnings };
}

/* ---- The columns: the shared series reader's (textdata.js readSeries, v633's, DRS's too) ---- */
const NAMED = { tt: /^(2\s*-?\s*(θ|theta|th)|two[\s-]*theta|angle|pos)/i, y: /^(int|counts?$|cts$|cps$|i$|y$|yobs|iobs|signal)/i, esd: /^(esd|e\.s\.d|sigma|σ|s\.?u\.?$|err|uncert|std|d(i|y)$)/i };
// A column's role by its header's name (readSeries' `kind`): 2θ an x (d or Q too, v646), an
// intensity a y, an esd its error.
const kindOf = s =>{ const n = nameUnit(s).name; return NAMED.tt.test(n) || qtyOf(s).q ? 'x' : NAMED.esd.test(n) ? 'ey' : NAMED.y.test(n) ? 'y' : ''; };
/* The x quantity a column's header names (v646): d (d, d-spacing, d-value), or Q (Q, q, the
   scattering vector); in Å or Å⁻¹, else in nm or nm⁻¹ where its unit says so ('d (nm)', 'Q
   [1/nm]', pyFAI's 'q_nm^-1'). → { q: 'd', 'q' or '' (none: 2θ), nm } */
const QTY = { d: /^d([\s_-]*(spacings?|values?))?$/i, q: /^(q|scattering[\s_-]*vector|momentum[\s_-]*transfer)$/i };
function qtyOf(s){
  const nu = nameUnit(s), m = !nu.unit && /^([dq])_(.+)$/i.exec(nu.name), name = m ? m[1] : nu.name;
  return { q: QTY.d.test(name) ? 'd' : QTY.q.test(name) ? 'q' : '', nm: /nm/i.test(m ? m[2] : nu.unit) };
}
/* The columns' roles (readSeries' rolesOf; t its table, first the roles it found: those the
   header names, where it names an x and an intensity, else the x the first column and every
   other an intensity, a pattern each): of x columns the header names of two quantities ('2θ d
   I', v646), those of the x quantity set, else 2θ's; a .xye's third column its esd, where no
   header names them; then Import Options' (x: '1'…'6'; 'none' no esd): the x column, the esd
   column, the intensity column alone; last, a RAS file's third column where none of them took
   it and no esd is read (v646; to v645 not read): its attenuator's factor (`att`, its index),
   read through the esd's role (readSeries' es, a value at each point) and taken for no esd
   (columnPoints). → { roles, att (-1: none) }, or { error }. */
function rolesOf(t, first, x, xye, ras){
  for (const [k, c] of [['2θ', x.tt], ['intensities', x.y], ['esd', x.esd === 'none' ? '' : x.esd]]) if (c > t.n) return { error: `no column ${c} for the ${k}: the file has ${t.n}` };
  if (x.tt && x.tt === x.y) return { error: `2θ and the intensities in one column (column ${x.tt})` };
  if (x.esd && (x.esd === x.tt || x.esd === x.y)) return { error: `the esd in column ${x.esd}, which holds ${x.esd === x.tt ? '2θ' : 'the intensities'}` };
  let r = first.slice();
  const named = !!t.head && t.head.some(c=> kindOf(c) === 'x') && t.head.some(c=> kindOf(c) === 'y');
  if (named){
    const qs = r.map((v, i)=> v === 'x' ? qtyOf(t.head[i]).q || 'tt' : null), want = x.xq || (qs.includes('tt') ? 'tt' : qs.find(Boolean));
    if (qs.includes(want)) r = r.map((v, i)=> v === 'x' && qs[i] !== want ? '' : v);
  }
  if (!named && t.n >= 3 && (xye || ras)) r[2] = xye ? 'ey' : '';
  if (x.tt){ r = r.map(v=> v === 'x' ? '' : v); r[x.tt - 1] = 'x'; }
  if (x.esd){ r = r.map(v=> v === 'ey' ? '' : v); if (x.esd !== 'none') r[x.esd - 1] = 'ey'; }
  if (x.y){ r = r.map(v=> v === 'y' ? '' : v); r[x.y - 1] = 'y'; }
  if (x.esd && x.esd !== 'none' && !r.slice(0, x.esd - 1).includes('y')) return { error: `the esd in column ${x.esd}, before any intensity column` };
  const att = ras && !named && r[2] === '' && !r.includes('ey') ? 2 : -1;
  if (att >= 0) r[att] = 'ey';
  return { roles: r, att };
}
// A column's name in what is said: its number, and the header's name where it has one.
const colName = (head, i)=> `column ${i + 1}${head && head[i] ? ` (${head[i]})` : ''}`;
// (the median of a list of numbers, NaN for none)
const median = v =>{ const s = v.slice().sort((a, b)=> a - b); return s.length ? s[s.length >> 1] : NaN; };

/* A text file's patterns (its text: decoded, its lines skipped, textdata.js textReader): a
   Bruker UXD file of counts alone by its own reading (uxdPatterns, v646); any other, the block
   of numbers (textdata.js readBlock) and the header over it, its series (readSeries: the roles
   rolesOf gives), a pattern each, several side by side as several patterns (v635: the shared
   reader's, DRS's files of several samples; xrd-model.js patternsOf names them), each one's
   points as columnPoints reads them (its 2θ, from d or Q too; a RAS file's attenuator), its
   unit and weights (patternOf); the instrument (instrumentOf), one for the file. x: the options
   the file is read with (importopts-model.js optsFor's); name: the file's (a .xye's third column
   its esd). → [{ x, y, varMul, unit, rate, notes, dropped, instr, sample, name (its series' name,
   where it has one of its own among several; a UXD range's), text: true, how }] (a scan each, as
   xrd-instr.js readScans gives an XRDML file's) or [{ error, text: true }]. */
export function readXrdText(text, x, name = ''){
  const R = textReader(x.text), lines = textLines(text);
  if (lines.some(l=> UXD_DATA.test(l))) return uxdPatterns(lines, R, x);
  const b = readBlock(lines, 2, R);
  if (!b) return [{ error: 'neither XRDML nor columns of numbers (2θ and intensity) as text', text: true }];
  const h = headOf(b.top);
  let bad = null, att = -1;
  const t = readSeries(b.body, R, kindOf, (tb, first)=>{ const r = rolesOf(tb, first, x, /\.xye$/i.test(name), b.top.some(l=> /^\*RAS_/.test(l))); if (r.error){ bad = r.error; return []; } att = r.att; return r.roles; });
  if (bad) return [{ error: bad, text: true }];
  if (!t || !t.series.length) return [{ error: 'no column of intensities', text: true }];
  const instr = instrumentOf(h, x), several = t.series.length > 1;
  return t.series.map(s => patternOf(columnPoints(s, t, x, instr, att, several), h, x, instr));
}

/* A series of a text file's columns (readSeries') as a pattern's points (patternOf's p): those
   whose x and intensity are numbers (the others left out, said); their 2θ, its column's, or
   (v646) made from its d or Q, where the x quantity is one (Import Options', else the one its
   header names: qtyOf), at the instrument's Kα₁ (instr.lam1: the one typed, the anode's, the
   file's or Cu's, assumed and warned so, instrumentOf), the λ the pattern is refined at, so that
   a d is that d whatever λ it takes: 2θ = 2·asin(λ/2d), or 2·asin(Qλ/4π); a point at 2θ = 180°
   or past it (d at most λ/2, Q at least 4π/λ) or of no positive d or Q left out, said; the
   points in 2θ's order (d runs down as 2θ runs up), each one's intensity and esd (or factor)
   with it. Its esd, or a RAS file's attenuator's factors (v646; att, their column: rolesOf), a
   point of no positive factor left out, said. → { xs, ys, es, esName, f, fName, own (the unit
   its column's header names, '' for none), dropped, xWhat, yWhat, more, notes, name } or
   { error } */
function columnPoints(s, t, x, instr, att, several){
  const head = t.head, rows = s.rows.length, n = s.ys.length, xc = qtyOf(head ? head[s.x] : '');
  const q = x.xq || xc.q || 'tt', what = q === 'tt' ? '2θ' : q === 'd' ? 'd' : 'Q', notes = [];
  if (n < 2) return { error: `fewer than two points with a number for ${what} and the intensity (${colName(head, s.x)}, ${colName(head, s.col)})` };
  if (n < rows) notes.push(`${rows - n} of ${rows} lines left out, their ${what} or intensity not a number`);
  const f = s.ey >= 0 && s.ey === att ? s.es : null;
  let keep = s.ys.map((_, i)=> i), xs = s.xs, xWhat = `2θ (°) ${colName(head, s.x)}`;
  if (f){
    keep = keep.filter(i=> f[i] > 0);
    if (keep.length < n) notes.push(`${n - keep.length} of ${n} points left out, their attenuator factor not a positive number`);
  }
  if (q !== 'tt'){
    const lam = instr.lam1, sc = xc.nm ? (q === 'd' ? 10 : 0.1) : 1, unit = q === 'd' ? (xc.nm ? 'nm' : 'Å') : xc.nm ? 'nm⁻¹' : 'Å⁻¹';
    const sin = xs.map(v=> q === 'd' ? lam/(2*v*sc) : v*sc*lam/(4*Math.PI)), past = keep.filter(i=> sin[i] >= 1).length, none = keep.filter(i=> !(sin[i] > 0)).length;
    if (past) notes.push(`${past} of ${n} points left out, at 2θ = 180° or past it: their ${what} ${q === 'd' ? `at most λ/2 = ${+(lam/2/sc).toPrecision(6)}` : `at least 4π/λ = ${+(4*Math.PI/lam/sc).toPrecision(6)}`} ${unit}`);
    if (none) notes.push(`${none} of ${n} points left out, their ${what} not positive`);
    xs = sin.map(v=> 2*Math.asin(v)*180/Math.PI);
    keep = keep.filter(i=> sin[i] > 0 && sin[i] < 1).sort((a, b)=> xs[a] - xs[b]);
    if (keep.length < 2) return { error: `fewer than two points with a 2θ under 180° from their ${what} at λ ${lam} Å` };
    xWhat = `2θ (°) from ${what} (${unit}) ${colName(head, s.x)}${x.xq ? ', as set,' : ''} at λ ${lam} Å`;
  }
  const pick = a => a && keep.map(i=> a[i]), more = t.roles.map((v, i)=> v === '' ? i + 1 : 0).filter(Boolean);
  const yName = head && head[s.col] ? nameUnit(head[s.col]) : null, own = yName ? (RATE.test(yName.unit) || RATE.test(yName.name) ? 'cps' : /count|cts/i.test(yName.unit + ' ' + yName.name) ? 'counts' : '') : '';
  const es = f || s.ey < 0 ? null : pick(s.es);
  return { xs: pick(xs), ys: pick(s.ys), es, esName: es ? colName(head, s.ey) : '', f: pick(f), fName: f ? colName(head, att) : '', own, dropped: rows - n,
    xWhat, yWhat: colName(head, s.col), more: more.length ? `; ${more.length > 1 ? 'columns' : 'column'} ${more.join(', ')} not read (Import Options… chooses the columns)` : '',
    notes, name: several && s.name ? s.name : '' };
}

/* ---- A Bruker UXD file of counts alone (v646, the user's request; refused to v645) ----
   Its counts under a line _COUNTS (or _CPS, per second), as many to a line as UXD writes them,
   one or several, up to a line that is not all numbers; its 2θ in no column, built from its
   header as UXD writes the scan: from _START (else _2THETA) by _STEPSIZE, a count each; a
   _STEPCOUNT that says another number of steps than the counts read, said. A file of several
   ranges (a scan and a block of counts each) a pattern each, "range k", its settings those
   written since the range before over those above the first (the file's, its instrument's). A
   range whose header lacks its start or its step is refused, what it lacks said. */
const UXD_DATA = /^\s*_(CPS|COUNTS)\s*$/i;
function uxdPatterns(lines, R, x){
  const at = lines.flatMap((l, i)=> UXD_DATA.test(l) ? [i] : []), file = lines.slice(0, at[0]), instr = instrumentOf(headOf(file), x), ranges = [];
  for (let k = 0, from = 0; k < at.length; k++){
    const y = [];
    let i = at[k] + 1;
    for (; i < lines.length; i++){
      const f = splitFields(lines[i], ' ');
      if (!f.every(R.isNum)) break;
      for (const c of f) y.push(R.parseNum(c));
    }
    ranges.push({ h: headOf(k ? [...lines.slice(from, at[k] + 1), ...file] : lines.slice(0, at[k] + 1)), y, mark: lines[at[k]].trim().toUpperCase() });
    from = i;
  }
  return ranges.map((r, k)=> patternOf(uxdPoints(r, ranges.length > 1 ? `range ${k + 1}` : ''), r.h, x, instr));
}
// A UXD range's counts as a pattern's points (patternOf's p; columnPoints' for columns): h its
// settings (headOf), y its counts, mark the line over them; name its own. → the points or { error }
function uxdPoints({ h, y, mark }, name){
  const start = h.start ?? h.tt0, miss = [!Number.isFinite(start) && '_START (or _2THETA)', !h.step && '_STEPSIZE'].filter(Boolean);
  if (miss.length) return { error: `a Bruker UXD file of counts alone, its 2θ in no column, and no ${miss.join(' nor ')} in its header to build it from` };
  if (y.length < 2) return { error: `fewer than two counts under its ${mark}` };
  return { xs: y.map((_, i)=> start + i*h.step), ys: y, es: null, f: null, own: '', dropped: 0,
    xWhat: `2θ (°) from ${'start' in h ? '_START' : '_2THETA'} ${start} by _STEPSIZE ${h.step}`, yWhat: `its ${mark}`, more: '',
    notes: h.steps > 0 && h.steps !== y.length ? [`its _STEPCOUNT ${h.steps}, ${y.length} counts read`] : [], name };
}

/* ---- A pattern ---- */
/* The weights of intensities y (patternOf): esd²/y from an esd at each point (es, esName its
   column's name; a point of no positive intensity or esd taking the others' median), else 1/t for
   counts per second (rate) counted t seconds each (the time typed, else the file's, else
   estimated from the noise, said in `notes`, as an XRDML file's; none to estimate, refused), else
   none (counts). → { m (variance factors, or null), weights (what is said) } or { error } */
function weightsOf(y, es, esName, rate, h, x, notes){
  let m = null, weights = 'the weights from the counts';
  if (es){
    const mi = y.map((v, i)=> v > 0 && es[i] > 0 ? es[i]*es[i]/v : NaN), fine = mi.filter(Number.isFinite), med = median(fine);
    if (fine.length){ m = mi.map(v=> Number.isFinite(v) ? v : med); weights = `the weights from the esd in ${esName}`; }
    else weights = `no positive esd in ${esName}: the weights from the ${rate ? 'counting time' : 'counts'}`;
  }
  if (!m && rate){
    const tm = x.time ?? h.time;
    if (tm > 0){ m = y.map(()=> 1/tm); weights = `the weights from ${tm} s a point${has(x.time) ? ', as set' : ''}`; }
    else {
      const sc = noiseCountScale(y);
      if (!(sc > 0)) return { error: 'intensities in counts per second with no counting time, and none could be estimated (Import Options… sets it)' };
      m = y.map(()=> sc);
      notes.push(`intensities in counts per second with no counting time: ${+(1/sc).toPrecision(3)} s per point estimated from the noise, for the weights`);
      weights = 'the weights from the noise';
    }
  }
  return { m, weights };
}
/* A pattern of a text file (readXrdText), from its points p (columnPoints', uxdPoints'): its
   intensities' unit (Import Options', else its column's, else the header's, else counts); its
   weights (weightsOf), as each point's variance factor, var(y) = y·varMul as the XRDML reader
   gives it; what is said of its reading (`how`, the first note) and what was left out. A RAS
   file's intensity (v646; to v645 its third column not read): Rigaku's RAS writes a point as its
   angle, the counts measured and the factor of the attenuator in the beam then (1 with none, more
   where the automatic attenuator cut the beam), the intensity the counts c times the factor f. No
   Rigaku document at hand says so; the readers that apply the factor multiply (NIST's reductus,
   reflred/rigaku.py: y = I·scale, its error √I·scale; GenX's Rigaku loader: y·atten, e·atten;
   xrdconv's, with apply_attenuation), GSAS-II's and xrayutilities' keep the counts as they are,
   as a scan of factors all 1 reads here. Its variance so: var(c·f) = f²·var(c) = (c·f)·f, the
   counts' variance factor times f. h: the header's settings (headOf), x: the options, instr: the
   file's instrument. → the scan, or { error, text: true } */
function patternOf(p, h, x, instr){
  if (p.error) return { error: p.error, text: true };
  const unit = x.unit || p.own || (h.rate === true ? 'cps' : h.rate === false ? 'counts' : ''), rate = unit === 'cps', notes = [];
  const w = weightsOf(p.ys, p.es, p.esName, rate, h, x, notes);
  if (w.error) return { error: w.error, text: true };
  const f = p.f, y = f ? p.ys.map((v, i)=> v*f[i]) : p.ys, m = f ? f.map((v, i)=> v*(w.m ? w.m[i] : 1)) : w.m;
  const how = `${p.xWhat}, intensities ${p.yWhat} in ${rate ? 'counts per second' : 'counts'}${x.unit ? ', as set' : unit ? '' : ' (not said by the file)'}${f ? `, each times its attenuator factor (${p.fName})` : ''}, ${w.weights}${p.more}`;
  notes.unshift(`read as text: ${how}`);
  return { x: p.xs, y, varMul: m && m.some(v=> v !== 1) ? m : null, unit: rate ? 'counts per second' : 'counts', rate, mode: null, notes: [...notes, ...p.notes], dropped: p.dropped, instr, sample: h.sample || '',
    ...(p.name ? { name: p.name } : {}), text: true, how };
}
// Whether a file's bytes are XML (an XRDML file, whatever its name), not a text file's columns:
// its first character, in its encoding (xrd-instr.js decodeXml), '<'.
export const looksXml = b => /^\s*</.test(decodeXml(b.subarray(0, 512)));
/* A file's bytes read as XRPD reads them (xrd.js, xrd-model.js readingOf): XML, an XRDML file,
   by `xml(bytes)` (xrd-instr.js readXrdmlScans through the page's parser); any other as text with
   the options x (readXrdText). */
export const scansOf = (b, x, name, xml)=> looksXml(b) ? xml(b) : readXrdText(textReader(x && x.text).text(b), x || {}, name);
// The key a text file's reading is kept by: its options' and whether it is a .xye (its third column).
// (never '', an XRDML file's: xrd-model.js readingOf)
export const readKey = (x, name)=> 'text' + keyOf(x || {}) + (/\.xye$/i.test(name || '') ? '|xye' : '');
