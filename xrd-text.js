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
   No DOM: the tests run it in Node. xrd.js hands an XML file to xrd-instr.js, any other here
   (scansOf).
========================================================= */
import { textReader, textLines, readBlock, keyValues, nameUnit, parseNum } from './textdata.js';
import { colChoices, keyOf } from './importopts-model.js';
import { ANODE_LINES, decodeXml, noiseCountScale, readXrdmlInstrumentText } from './xrd-instr.js';
import { MSG } from './xrd-math.js';

/* ---- Import Options (importopts-model.js): the "Text files" sections. An XRDML file says all
   its reading needs and takes none of them ---- */
const COLS = 'Text files: columns and intensities', INS = 'Text files: the instrument, where the file does not say';
const AUTO_NUM = { def: null, empty: 'automatic' };
const TT = { key: 'tt', sec: COLS, label: '2θ column', title: 'The column of 2θ, in degrees. Automatic: the one the header names (2θ, 2Theta, Angle, Pos.), else the first', choices: colChoices('Automatic') };
const Y = { key: 'y', sec: COLS, label: 'Intensity column', title: 'The column of the intensities. Automatic: the one the header names (Intensity, Counts, cps), else the first after 2θ', choices: colChoices('Automatic') };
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
  fields: [TT, Y, ESD, UNIT, TIME, ANODE, LAM1, LAM2, RATIO, MONO, RADIUS, { ...SOLLER, key: 'sollerI', label: 'Incident Soller (rad)' }, { ...SOLLER, key: 'sollerD', label: 'Diffracted Soller (rad)' }],
  per: [UNIT, TIME, ANODE, LAM1] };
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
   is none of them. → { lam1, lam2, ratio, anode, radius, time, rate, sample, uxdCounts } (those
   found; uxdCounts: a UXD file of counts alone, its 2θ in no column) */
function headOf(top){
  const h = {};
  for (const { key, value } of keyValues(top)){
    const w = key.split('_'), v = parseNum(value), set = k =>{ if (!(k in h) && Number.isFinite(v)) h[k] = v; };
    if (word(w, ['beta', 'kβ', 'kb', 'wl3'])) continue;
    if (word(w, ['ratio', 'wlratio'])) set('ratio');
    else if (word(w, ['wl1', 'alpha1', 'kα1', 'ka1', 'lambda1'])) set('lam1');
    else if (word(w, ['wl2', 'alpha2', 'kα2', 'ka2', 'lambda2'])) set('lam2');
    else if (word(w, ['wavelength', 'lambda', 'λ'])) set('lam1');
    else if (word(w, ['anode', 'target'])){ const m = /\b(Cu|Co|Mo|Cr|Fe|Ag|W|Rh)\b/i.exec(value); if (m && !h.anode) h.anode = m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(); }
    else if (w.includes('radius')) set('radius');
    else if (/steptime|timeperstep|countingtime|timestep/.test(w.join(''))){ if (!('time' in h) && v > 0) h.time = /\bms\b/i.test(value) ? v/1000 : v; }
    else if (w.includes('sample') && !word(w, ['mode', 'spinning', 'spinner', 'stage', 'holder', 'changer', 'position'])){ if (!h.sample) h.sample = value; }
    else if (w.includes('unit') && word(w, ['y', 'intensity', 'int'])) h.rate = RATE.test(value);
  }
  for (const l of top){
    const m = /^\s*_(2THETA)?(CPS|COUNTS)\s*$/i.exec(l);
    if (m){ h.rate = /cps/i.test(m[2]); if (!m[1]) h.uxdCounts = true; }
  }
  return h;
}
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
   lines; one line alone, Kα₂ = Kα₁ with a ratio of 0. An incident-beam Ge(111) passes Kα₁ alone. */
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
  return { text: true, lam1, lam2, ratio, anode, radius, soller, divergence: { type: null }, filter: null,
    monochromator: monos.length > 0, monoSide: monos.length ? monos[0].side : null, monoK: monos.length ? monos[0].K : undefined, monochromators: monos, warnings };
}

/* ---- The columns ---- */
const NAMED = { tt: /^(2\s*-?\s*(θ|theta|th)|two[\s-]*theta|angle|pos)/i, y: /^(int|counts?$|cts$|cps$|i$|y$|yobs|iobs|signal)/i, esd: /^(esd|e\.s\.d|sigma|σ|s\.?u\.?$|err|uncert|std|d(i|y)$)/i };
/* The columns read (0 the first): Import Options' choice (x: '1'…'6', 'none' for no esd), else
   the one the header names (NAMED), else 2θ the first, the intensities the first after it that is
   no esd, the esd a .xye file's third (`xye`). → { tt, y, esd (−1: none), named: which the header
   named } or { error } */
function columnsOf(head, n, x, xye){
  const names = head ? head.map(c=> nameUnit(c).name) : [], find = k => names.findIndex(s=> NAMED[k].test(s));
  const named = { tt: !x.tt && find('tt') >= 0, y: !x.y && find('y') >= 0, esd: !x.esd && find('esd') >= 0 };
  const tt = x.tt ? x.tt - 1 : named.tt ? find('tt') : 0;
  let esd = x.esd === 'none' ? -1 : x.esd ? x.esd - 1 : named.esd ? find('esd') : xye && n >= 3 ? 2 : -1;
  const y = x.y ? x.y - 1 : named.y && find('y') !== tt ? find('y') : [...Array(n).keys()].find(i=> i !== tt && i !== esd) ?? -1;
  if (y === tt) return { error: `2θ and the intensities in one column (column ${tt + 1})` };
  if (esd === tt || esd === y){ if (x.esd) return { error: `the esd in column ${esd + 1}, which holds ${esd === tt ? '2θ' : 'the intensities'}` }; esd = -1; }
  for (const [k, i] of [['2θ', tt], ['intensities', y], ['esd', esd]]) if (!(i < n && (i >= 0 || k === 'esd'))) return { error: `no column ${i + 1} for the ${k}: the file has ${n}` };
  return { tt, y, esd, named: { ...named, y: named.y && y === find('y'), esd: named.esd && esd === find('esd') } };
}
// A column's name in what is said: its number, and the header's name where it has one.
const colName = (head, i)=> `column ${i + 1}${head && head[i] ? ` (${head[i]})` : ''}`;
// (the median of a list of numbers, NaN for none)
const median = v =>{ const s = v.slice().sort((a, b)=> a - b); return s.length ? s[s.length >> 1] : NaN; };

/* A text file's pattern (its text: decoded, its lines skipped, textdata.js textReader): the
   block of numbers (textdata.js readBlock) and the header over it; its columns (columnsOf); the
   points whose 2θ and intensity are numbers (the others left out, said); each point's variance
   factor, var(y) = y·varMul as the XRDML reader gives it: esd²/y from an esd column (a point of
   no positive intensity or esd taking the others' median), 1/t for counts per second counted t
   seconds each (the time typed, else the file's, else estimated from the noise, said, as an XRDML
   file's; none to estimate, refused), none for counts; the instrument (instrumentOf). x: the
   options the file is read with (importopts-model.js optsFor's); name: the file's (a .xye's
   third column its esd). → [{ x, y, varMul, unit, rate, notes, dropped, instr, sample, text:
   true, how }] (one scan, as xrd-instr.js readScans gives an XRDML file's) or [{ error, text:
   true }]. A file of several intensity columns gives its chosen one, the others said. */
export function readXrdText(text, x, name = ''){
  const R = textReader(x.text), lines = textLines(text), b = readBlock(lines, 2, R);
  if (!b) return [{ error: 'neither XRDML nor columns of numbers (2θ and intensity) as text', text: true }];
  const h = headOf(b.top), n = Math.max(...b.rows.map(r=> r.length));
  if (h.uxdCounts) return [{ error: "a Bruker UXD file of counts alone, its 2θ in no column (export it with _2THETACOUNTS)", text: true }];
  const c = columnsOf(b.head, n, x, /\.xye$/i.test(name));
  if (c.error) return [{ error: c.error, text: true }];
  const xs = [], y = [], e = [];
  for (const r of b.rows){
    const a = R.parseNum(r[c.tt]), v = R.parseNum(r[c.y]);
    if (Number.isFinite(a) && Number.isFinite(v)){ xs.push(a); y.push(v); e.push(c.esd >= 0 ? R.parseNum(r[c.esd]) : NaN); }
  }
  const dropped = b.rows.length - y.length;
  if (y.length < 2) return [{ error: `fewer than two points with a number for 2θ and the intensity (${colName(b.head, c.tt)}, ${colName(b.head, c.y)})`, text: true }];
  // The intensities' unit: Import Options', else the column's (its name or its unit), else the header's, else counts.
  const yName = b.head && b.head[c.y] ? nameUnit(b.head[c.y]) : null, own = yName ? (RATE.test(yName.unit) || RATE.test(yName.name) ? 'cps' : /count|cts/i.test(yName.unit + ' ' + yName.name) ? 'counts' : '') : '';
  const unit = x.unit || own || (h.rate === true ? 'cps' : h.rate === false ? 'counts' : ''), rate = unit === 'cps', notes = [];
  let m = null, weights = 'the weights from the counts';
  if (c.esd >= 0){
    const mi = y.map((v, i)=> v > 0 && e[i] > 0 ? e[i]*e[i]/v : NaN), fine = mi.filter(Number.isFinite), med = median(fine);
    if (fine.length){ m = mi.map(v=> Number.isFinite(v) ? v : med); weights = `the weights from the esd in ${colName(b.head, c.esd)}`; }
    else weights = `no positive esd in ${colName(b.head, c.esd)}: the weights from the ${rate ? 'counting time' : 'counts'}`;
  }
  if (!m && rate){
    const t = x.time ?? h.time;
    if (t > 0){ m = y.map(()=> 1/t); weights = `the weights from ${t} s a point${has(x.time) ? ', as set' : ''}`; }
    else {
      const s = noiseCountScale(y);
      if (!(s > 0)) return [{ error: 'intensities in counts per second with no counting time, and none could be estimated (Import Options… sets it)', text: true }];
      m = y.map(()=> s);
      notes.push(`intensities in counts per second with no counting time: ${+(1/s).toPrecision(3)} s per point estimated from the noise, for the weights`);
      weights = 'the weights from the noise';
    }
  }
  const more = [...Array(n).keys()].filter(i=> ![c.tt, c.y, c.esd].includes(i) && b.rows.some(r=> R.isNum(r[i])));
  const how = `2θ (°) ${colName(b.head, c.tt)}, intensities ${colName(b.head, c.y)} in ${rate ? 'counts per second' : 'counts'}${x.unit ? ', as set' : unit ? '' : ' (not said by the file)'}, ${weights}`
    + (more.length ? `; ${more.length > 1 ? 'columns' : 'column'} ${more.map(i=> i + 1).join(', ')} not read (Import Options… chooses the intensity column)` : '');
  notes.unshift(`read as text: ${how}`);
  if (dropped) notes.push(`${dropped} of ${b.rows.length} lines left out, their 2θ or intensity not a number`);
  return [{ x: xs, y, varMul: m && m.some(v=> v !== 1) ? m : null, unit: rate ? 'counts per second' : 'counts', rate, mode: null, notes, dropped, instr: instrumentOf(h, x), sample: h.sample || '', text: true, how }];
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
