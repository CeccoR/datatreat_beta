/* Text files read by XRPD (v635) and EPR (v636) (the user's request: "an import of text files for
   every module but SEM, above all XRPD, which reads only XML, and EPR, which reads particular
   files"), in Node: no browser. The shared part (textdata.js: a block of numbers under its header and the
   lines above it, readBlock; the settings a header writes, keyValues); XRPD's reading
   (xrd-text.js): two bare columns, a commented header, a .xye's esd, a PANalytical CSV's header
   (its wavelengths, ratio, radius and sample), Bruker's UXD (its wavelengths, ratio, step time and
   cps), Rigaku's RAS, a wavelength alone, a decimal comma under ';', intensities per second (the
   time typed, the file's, estimated from the noise, none to estimate: refused), the columns set,
   the lines left out; the instrument (the anode chosen, a Kα₁ typed alone or with Kα₂, the ratio,
   a monochromator, the radius, the Sollers, each assumption said); xrd-model.js reading a text
   file with its options (read once a bytes and options, an XRDML file whatever they are), the
   patterns whose reading other options change and their Rietveld results cleared, what the
   Import Options window says; v646: a UXD file of counts alone (its 2θ from its header, one or
   several counts a line, _2THETA, _CPS, a _STEPCOUNT unlike, two ranges, refused for want of its
   start or step), a RAS file through its attenuator (its factors applied and weighed, as an esd
   set, a factor not positive), an x in d or Q (named by its header, with and without a wavelength,
   sorted with its esd, past 180°, in nm⁻¹, pyFAI's, set in Import Options); EPR's reading
   (epr-model.js readText): a Bruker-like export, the field in G, mT or T, the frequency from the
   header or typed, no unit refused and read as the unit set, a Bruker-style header, the columns, a
   row of its own, what is said of it, a project's. Every file here is made up. The pages: tests/textimportui.test.mjs. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readBlock, keyValues, textLines, textReader } from '../textdata.js';
import { optsIn, optsFor, withField, optsOut } from '../importopts-model.js';
import { secsHtml, filesHtml } from '../importopts-html.js';
import * as XT from '../xrd-text.js';
import * as M from '../xrd-model.js';
import { readXrdmlScanText } from '../xrd-instr.js';
import * as EPR from '../epr-model.js';
import { xrdml, xyText, eprText, ATT } from './fixtures.mjs';

const esc = s => String(s).replace(/[&<>"']/g, c=> ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enc = t => new TextEncoder().encode(t);
const X0 = optsFor(XT.IMPORT, optsIn(XT.IMPORT, null), 'f');
// The options with fields set (the tab's: 'mod'), as the file is read with them.
const xWith = (o, name = 'f')=>{ let p = optsIn(XT.IMPORT, null); for (const [k, v] of Object.entries(o)) p = withField(XT.IMPORT, p, k === 'text' ? 'text' : 'mod', ...(k === 'text' ? Object.entries(v)[0] : [k, v])); return optsFor(XT.IMPORT, p, name); };
const one = (t, x = X0, name = 'f.xy')=> XT.readXrdText(t, x, name)[0];
const texts = sc => sc.instr.warnings.map(w=> w.kind + ': ' + w.text);
// A noisy pattern of n points from 10°, step 0.02°, a peak at 30° (counts, Poisson-like), as rows.
function rows(n = 400, scale = 1){
  let s = 7;
  const u = ()=> (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff)/0x7fffffff;
  return Array.from({ length: n }, (_, i)=>{ const t = 10 + 0.02*i, mu = 200 + 3000*Math.exp(-(((t - 30)/0.1)**2)), c = Math.max(0, Math.round(mu + Math.sqrt(mu)*Math.sqrt(-2*Math.log(Math.max(u(), 1e-12)))*Math.cos(2*Math.PI*u()))); return [+t.toFixed(2), c*scale]; });
}

test('textdata: a block of numbers under its header, the lines above it, the settings they write', ()=>{
  const L = textLines('[Measurement conditions:]\nAnode material,Cu\nK-Alpha1 wavelength,1.540598\n[Scan points]\nAngle,Intensity\n10.0084,123\n10.0251,130\n');
  const b = readBlock(L);
  assert.deepEqual([b.sep, b.head, b.rows, b.top.length], [',', ['Angle', 'Intensity'], [['10.0084', '123'], ['10.0251', '130']], 5]);
  assert.deepEqual(keyValues(b.top), [{ key: 'anode_material', value: 'Cu' }, { key: 'k_alpha1_wavelength', value: '1.540598' }, { key: 'angle', value: 'Intensity' }], 'a section in brackets gives none');
  // a commented header; names split at single spaces over columns aligned by several
  assert.deepEqual(readBlock(textLines('# 2Theta Intensity esd\n10.00  5  2.2\n10.02  6  2.4\n')).head, ['2Theta', 'Intensity', 'esd']);
  assert.deepEqual(readBlock(textLines('2Theta Intensity\n10.00   123\n10.02   124,5\n')).head, ['2Theta', 'Intensity']);
  // a decimal comma: ';', spaces or a tab, never ','
  for (const [t, sep] of [['10,0;5\n11,0;6', ';'], ['10,0 5\n11,0 6', ' '], ['10,0\t5\n11,0\t6', '\t']]) assert.equal(readBlock(textLines(t)).sep, sep, t);
  // a line of one field, or holding a number, no header; the longest run of numbers the block
  const c = readBlock(textLines('_2THETACPS\n10 1\n11 2\n'));
  assert.deepEqual([c.head, c.top], [null, ['_2THETACPS']]);
  assert.deepEqual(readBlock(textLines('Anode: Cu\n10 1\n11 2\n')).head, null, 'a setting no header');
  assert.equal(readBlock(textLines('1 2\nx\n10 1\n11 2\n12 3\n')).rows.length, 3);
  // a line of a number and something else inside the block, in it; at its ends, not
  assert.deepEqual(readBlock(textLines('9 -\n10 1\n11 NaN\n12 3\n13 -\nend\n')).rows, [['10', '1'], ['11', 'NaN'], ['12', '3']]);
  assert.equal(readBlock(textLines('hello\nworld')), null);
  // the settings: a comment's marks and the value's quotes left out
  assert.deepEqual(keyValues(['_WL1=1.540600', '*HW_XG_WAVE_LENGTH_ALPHA1 "1.540593"', '# Frequency: 9.43 GHz', 'MWFQ 9.4e9', "XUNI 'G'", 'Title']),
    [{ key: 'wl1', value: '1.540600' }, { key: 'hw_xg_wave_length_alpha1', value: '1.540593' }, { key: 'frequency', value: '9.43 GHz' }, { key: 'mwfq', value: '9.4e9' }, { key: 'xuni', value: 'G' }]);
});

test('XRPD: text files of every common form, their columns, unit and weights, what is said', ()=>{
  const R = rows();
  // two bare columns: counts, assumed, said; Cu assumed, warned
  let sc = one(R.map(r=> r.join(' ')).join('\n'));
  assert.deepEqual([sc.x.length, sc.y[0], sc.varMul, sc.rate, sc.text], [400, R[0][1], null, false, true]);
  assert.deepEqual(sc.notes, ['read as text: 2θ (°) column 1, intensities column 2 in counts (not said by the file), the weights from the counts']);
  assert.deepEqual(texts(sc), ['warn: No wavelength in the file: Cu Kα assumed (Kα₁ 1.540598 Å, Kα₂ 1.544426 Å, Kα₂/Kα₁ 0.5)',
    "info: Not in a text file, assumed: a 240 mm goniometer, no monochromator, no Soller slits (the axial divergence by Finger–Cox–Jephcoat's one parameter), a fixed divergence slit, Bragg–Brentano reflection with a coupled θ–2θ scan (Import Options… sets the instrument)"]);
  assert.deepEqual([sc.instr.lam1, sc.instr.lam2, sc.instr.ratio, sc.instr.radius, sc.instr.monochromator, sc.instr.text], [1.540598, 1.544426, 0.5, 240, false, true]);
  // (v649: Cu assumed for want of any, lamAssumed: a Scherrer card takes its λ's tube, not these)
  assert.equal(sc.instr.lamAssumed, true);
  // the fixture's PANalytical CSV: its header's wavelengths, ratio, radius and sample (the Kβ none); its columns named
  sc = one(xyText(0, { form: 'csv', n: 300 }).toString());
  assert.deepEqual([sc.instr.lam1, sc.instr.lam2, sc.instr.ratio, sc.instr.radius, sc.instr.anode, sc.sample, sc.x.length], [1.540598, 1.544426, 0.5, 240, 'Cu', 'perovskite 0', 300]);
  assert.match(sc.notes[0], /column 1 \(Angle\), intensities column 2 \(Intensity\)/);
  assert.deepEqual(texts(sc).map(t=> t.split(':')[0]), ['info'], 'the wavelengths the file\'s: no warning');
  assert.equal(sc.instr.lamAssumed, false);
  assert.match(texts(sc)[0], /assumed: no monochromator, no Soller slits/, 'its radius the file\'s');
  // a .xye: its third column the esd, var = esd² (√counts: one count, 1); the same named in a header; None
  const xye = R.map(([t, c])=> [t, c/4, (Math.sqrt(Math.max(c, 1))/4).toFixed(4)].join(' ')).join('\n');
  sc = one(xye, X0, 'f.xye');
  assert.ok(sc.varMul.every((m, i)=> Math.abs(m - (R[i][1] > 0 ? Math.max(R[i][1], 1)/R[i][1]/4 : sc.varMul[i])) < 1e-3), 'var = esd²: a quarter of a count each');
  assert.match(sc.notes[0], /the weights from the esd in column 3$/);
  // (a .xy's third column no esd: a second pattern, v635)
  assert.deepEqual(XT.readXrdText(xye, X0, 'f.xy').map(sc=> [sc.varMul, sc.y[0]]), [[null, R[0][1]/4], [null, +(Math.sqrt(Math.max(R[0][1], 1))/4).toFixed(4)]]);
  assert.ok(one('2theta I sigma\n' + xye).varMul, 'named in a header');
  assert.equal(one(xye, xWith({ esd: 'none' }), 'f.xye').varMul, null, 'None');
  assert.match(one(xye, xWith({ esd: 'none' }), 'f.xye').notes[0], /column 3 not read \(Import Options… chooses the columns\)$/);
  // Bruker's UXD: wavelengths, ratio and step time; its _2THETACPS a rate, weighed 1/t
  sc = one('; (c) Bruker\n_WL1=1.540600\n_WL2=1.544390\n_WLRATIO=0.500000\n_STEPTIME=2.0\n_SAMPLE=\'ZnO\'\n_2THETACPS\n' + R.map(([t, c])=> `${t} ${c/2}`).join('\n'));
  assert.deepEqual([sc.instr.lam1, sc.instr.lam2, sc.rate, sc.varMul[0], sc.sample], [1.5406, 1.54439, true, 0.5, 'ZnO']);
  assert.match(sc.notes[0], /in counts per second, the weights from 2 s a point$/);
  // (a UXD file of counts alone, v646: below)
  // Rigaku's RAS: its wavelengths and anode, its third column the attenuator's factor (v646; all 1 here: nothing changed)
  sc = one('*RAS_DATA_START\n*RAS_HEADER_START\n*HW_XG_TARGET_NAME "Co"\n*HW_XG_WAVE_LENGTH_ALPHA1 "1.788965"\n*HW_XG_WAVE_LENGTH_ALPHA2 "1.792850"\n*HW_XG_WAVE_LENGTH_BETA "1.620790"\n*RAS_HEADER_END\n*RAS_INT_START\n'
    + R.map(([t, c])=> `${t} ${c} 1.0000`).join('\n') + '\n*RAS_INT_END\n*RAS_DATA_END\n');
  assert.deepEqual([sc.instr.anode, sc.instr.lam1, sc.instr.lam2, sc.x.length, sc.varMul, sc.y], ['Co', 1.788965, 1.79285, 400, null, R.map(r=> r[1])]);
  // a wavelength alone: one line, no Kα₂
  sc = one('# Wavelength: 0.72932\n' + R.map(r=> r.join('\t')).join('\n'));
  assert.deepEqual([sc.instr.lam1, sc.instr.lam2, sc.instr.ratio], [0.72932, 0.72932, 0]);
  // a decimal comma under ';', intensities per second by the header's unit: estimated from the noise, said; the time typed; none to estimate
  const cps = '2Theta;Intensity (cps)\n' + R.map(([t, c])=> `${String(t).replace('.', ',')};${String(c/4).replace('.', ',')}`).join('\n');
  sc = one(cps);
  assert.equal(sc.rate, true);
  assert.ok(Math.abs(1/sc.varMul[0] - 4) < 1.2, `the time estimated from the noise near 4 s (${1/sc.varMul[0]})`);
  assert.match(sc.notes[1], /^intensities in counts per second with no counting time: [\d.]+ s per point estimated from the noise, for the weights$/);
  assert.deepEqual(one(cps, xWith({ time: 4 })).varMul.slice(0, 2), [0.25, 0.25]);
  assert.match(one(cps, xWith({ time: 4 })).notes[0], /the weights from 4 s a point, as set$/);
  const flat = 'x;y (cps)\n' + Array.from({ length: 30 }, (_, i)=> `${i};5`).join('\n');
  assert.match(one(flat).error, /counts per second with no counting time, and none could be estimated/);
  assert.equal(one(flat, xWith({ unit: 'counts' })).rate, false, 'read as counts, as set');
  // the columns set; refused where they cannot be
  const four = 'a b c d\n' + R.map(([t, c])=> `${c} ${t} 1 ${c*2}`).join('\n');
  sc = one(four, xWith({ tt: '2', y: '4' }));
  assert.deepEqual([sc.x[0], sc.y[0], XT.readXrdText(four, xWith({ tt: '2', y: '4' })).length], [R[0][0], R[0][1]*2, 1]);
  assert.match(sc.notes[0], /; columns 1, 3 not read/);
  assert.match(one(four, xWith({ tt: '2', y: '2' })).error, /2θ and the intensities in one column/);
  assert.match(one(four, xWith({ y: '6' })).error, /no column 6 for the intensities: the file has 4/);
  assert.match(one(four, xWith({ esd: '1', tt: '2' })).error, /the esd in column 1, before any intensity column/);
  // several patterns side by side (v635, textdata.js readSeries): named by the header, each its own 2θ where it has one
  const two = XT.readXrdText('2Theta\tS1\tS2\n' + R.map(([t, c])=> `${t}\t${c}\t${c*2}`).join('\n'), X0, 'two.txt');
  assert.deepEqual(two.map(p=> [p.name, p.y[0], p.x.length, p.instr === two[0].instr]), [['S1', R[0][1], 400, true], ['S2', R[0][1]*2, 400, true]]);
  const pairs = XT.readXrdText('2θ,I,2θ,I\n' + R.map(([t, c])=> `${t},${c},${t + 1},${c + 1}`).join('\n'), X0, 'p.csv');
  assert.deepEqual(pairs.map(p=> [p.x[0], p.y[0]]), [[R[0][0], R[0][1]], [R[0][0] + 1, R[0][1] + 1]]);
  assert.equal(XT.readXrdText('2Theta\tS1\tS2\n' + R.map(([t, c])=> `${t}\t${c}\t${c*2}`).join('\n'), xWith({ y: '3' }), 'two.txt').length, 1, 'one intensity column set: one pattern');
  // xrd-model.js patternsOf: each a pattern of its file (shared naming, filelist-model.js samplesOf), its label its series' name
  const pp = M.patternsOf('two.txt', enc('x'), two, '').pats.map(q=> [q.f.name, q.f.label, q.f.src, q.f.scan]);
  assert.deepEqual(pp, [['two.txt · 1', 'S1', 'two.txt', 0], ['two.txt · 2', 'S2', 'two.txt', 1]]);
  assert.deepEqual(M.patternsOf('x.xy', enc('x'), XT.readXrdText(xye, X0, 'x.xy'), '').pats.map(q=> q.f.label), ['x · 1', 'x · 2'], 'no names: the file\'s, numbered');
  // lines whose 2θ or intensity is no number left out, said; fewer than two refused
  sc = one('10 1\n10.02 2\n10.04 -\n10.06 4\n');
  assert.deepEqual([sc.x.length, sc.dropped, sc.notes[1]], [3, 1, '1 of 4 lines left out, their 2θ or intensity not a number']);
  assert.match(one('hello\nworld').error, /neither XRDML nor columns of numbers/);
  // the text format: lines skipped, a decimal mark set
  const bytes = (t, x)=> XT.scansOf(enc(t), x, 'f.xy', ()=> assert.fail('not XML'))[0];
  assert.equal(bytes('1 2\n3 4\n5 6\n', xWith({ text: { skip: 1 } })).x[0], 3);
  assert.equal(bytes('1,5 2\n3,5 4\n', xWith({ text: { dec: ',' } })).x[0], 1.5);
});

test('XRPD: a text file\'s instrument, from Import Options over the file, each assumption said', ()=>{
  const R = rows(200), t = R.map(r=> r.join(' ')).join('\n'), csv = xyText(0, { form: 'csv', n: 200 }).toString();
  // the anode chosen: its lines, over the file's
  let i = one(csv, xWith({ anode: 'Co' })).instr;
  assert.deepEqual([i.anode, i.lam1, i.lam2, i.ratio], ['Co', 1.788965, 1.79285, 0.5]);
  // a Kα₁ typed alone: one line; with Kα₂ and a ratio, two
  i = one(t, xWith({ lam1: 0.8 })).instr;
  assert.deepEqual([i.lam1, i.lam2, i.ratio], [0.8, 0.8, 0]);
  assert.ok(!texts({ instr: i }).some(w=> /No wavelength/.test(w)), 'typed: no warning');
  i = one(t, xWith({ lam1: 1.5406, lam2: 1.5444, ratio: 0.48 })).instr;
  assert.deepEqual([i.lam1, i.lam2, i.ratio], [1.5406, 1.5444, 0.48]);
  // a ratio of 0: Kα₁ alone
  assert.deepEqual([one(t, xWith({ ratio: 0 })).instr.lam2, one(t, xWith({ ratio: 0 })).instr.ratio], [1.544426 * 0 + 1.540598, 0]);
  // a monochromator: graphite's polarisation (cos²2θ_M, mosaic); an incident Ge(111) passes Kα₁ alone, said
  i = one(t, xWith({ mono: 'graphite' })).instr;
  assert.deepEqual([i.monochromator, i.monoSide, i.monochromators[0].crystal], [true, 'diffracted', 'graphite(002)']);
  assert.ok(Math.abs(i.monoK - Math.cos(2*Math.asin(1.540598/(2*3.3539)))**2) < 1e-6);
  i = one(t, xWith({ mono: 'Ge' })).instr;
  assert.deepEqual([i.monoSide, i.ratio, i.lam2], ['incident', 0, i.lam1]);
  assert.ok(texts({ instr: i }).some(w=> /^info: Incident-beam Ge\(111\) monochromator: it passes Kα₁ alone, so the Kα₂\/Kα₁ ratio of 0.5 is not used$/.test(w)));
  assert.ok(!texts({ instr: i }).some(w=> /no monochromator/.test(w)));
  // the radius and the Sollers typed: no longer assumed
  i = one(t, xWith({ radius: 200, sollerI: 0.04, sollerD: 0.04, mono: 'none' })).instr;
  assert.deepEqual([i.radius, i.soller], [200, { incident: 0.04, diffracted: 0.04 }]);
  assert.equal(texts({ instr: i })[1], 'info: Not in a text file, assumed: a fixed divergence slit, Bragg–Brentano reflection with a coupled θ–2θ scan (Import Options… sets the instrument)');
  // the anode the file names alone: its lines, warned so; one with no table: Cu, said
  assert.match(texts(one('Anode: Mo\n' + t))[0], /^warn: No wavelength in the file: Mo Kα assumed, its anode's \(Kα₁ 0.7093 Å, Kα₂ 0.71359 Å/);
  assert.match(texts(one('Target: W\n' + t))[0], /Cu Kα assumed .*\(no line table for a W anode\)$/);
  // (v649) the file's anode's lines, or an anode chosen, the file's; Cu for want of a table, assumed
  assert.deepEqual([one('Anode: Mo\n' + t).instr.lamAssumed, one('Target: W\n' + t).instr.lamAssumed, one(t, xWith({ anode: 'Co' })).instr.lamAssumed, one(t, xWith({ lam1: 0.8 })).instr.lamAssumed], [false, true, false, false]);
});

test('XRPD: a text file read with its options (xrd-model.js), once a bytes and options; its Rietveld results cleared as they change', ()=>{
  const b = new Uint8Array(xyText(0, { n: 300 })), xml = new Uint8Array(xrdml(0, { n: 200 }));
  let reads = 0;
  const U = { isObj: v => !!v && typeof v === 'object' && !Array.isArray(v), colorOf: i => '#' + i, scansOf: (bytes, x, name)=>{ reads++; return XT.scansOf(bytes, x, name, by=> [readXrdmlScanText(by)]); } };
  const co = xWith({ anode: 'Co' }, 's.xy');
  const a = M.readingOf(U, b, X0, 's.xy'), c = M.readingOf(U, b, co, 's.xy');
  assert.equal(M.readingOf(U, b, X0, 's.xy'), a, 'read once');
  assert.notEqual(c, a, 'other options, read again');
  assert.equal(reads, 2);
  assert.equal(M.readingOf(U, xml, co, 's.xrdml'), M.readingOf(U, xml, X0, 's.xrdml'), 'an XRDML file whatever the options');
  assert.equal(reads, 3);
  // its pattern carries its instrument; read again with other options, the other's
  const p = M.patternsOf('s.xy', b, a).pats[0].f;
  assert.equal(p.instr, a[0].instr);
  assert.equal(M.readAgain(U, p, co).instr.anode, 'Co');
  assert.equal(M.keptScans(p, co), c);
  assert.equal(M.keptScans({ rawBytes: xml, name: 's.xrdml' }, co).length, 1);
  // a state's options (importOpts) read its files so; the standard too
  const opts = withField(XT.IMPORT, optsIn(XT.IMPORT, null), 'mod', 'anode', 'Co'), s = { files: [p], std: { ...p, name: 's.xy' }, importOpts: optsOut(XT.IMPORT, opts) };
  const R = M.readsOf(U, s);
  assert.deepEqual([R.reads[0].instr.anode, R.stdRead.instr.anode], ['Co', 'Co']);
  // what the options change: the pattern and the standard; their results cleared, a card's and the standard's
  const ch = M.changedReads(U, s, [p], { ...p });
  assert.deepEqual([[...ch.names], ch.std], [['s.xy'], true]);
  assert.deepEqual(M.changedReads(U, { files: [p], std: null }, [p], null), { names: new Set(), std: false }, 'the same options: nothing');
  const res = { 's.xy': { at: 1 }, other: { at: 2 } }, st = { cards: [{ id: 1, type: 'rietveld', states: { rietveld: { results: res } } }, { id: 2, type: 'scherrer', states: { scherrer: {} } }], stdRv: { results: { 's.xy': { at: 3 } } } };
  const cut = M.withoutResults(st, ch);
  assert.deepEqual([Object.keys(cut.s.cards[0].states.rietveld.results), cut.s.cards[1] === st.cards[1], Object.keys(cut.s.stdRv.results), [...cut.names], cut.std], [['other'], true, [], ['s.xy'], true]);
  assert.deepEqual(M.withoutResults(st, { names: new Set(['none']), std: false }), { s: st, names: new Set(), std: false }, 'nothing to clear: the state itself');
  // what the window says: its reading and its own fields; an XRDML file's none; a file not read with these options, its pattern kept
  const row = M.importRow(p, a);
  assert.deepEqual([row.own, row.bad], [XT.OWN, false]);
  assert.match(row.read, /^2θ 10–80° \(300 points\); read as text: 2θ \(°\) column 1, intensities column 2 in counts \(not said by the file\), the weights from the counts\.$/);
  assert.match(M.importRow(p, [{ error: 'no column 4' }]).read, /^Not read with these options: no column 4; the pattern read before is kept/);
  assert.deepEqual(M.importRow({ name: 'x.xrdml', x: [1, 2] }, null).own, []);
  assert.match(M.importRow(p, a, true).read, /^The instrumental standard\. /);
  // the window's sections: the text format, then XRPD's two; a file's own fields, escaped
  const html = secsHtml(XT.IMPORT, optsIn(XT.IMPORT, null), 'XRPD', { esc });
  assert.deepEqual([...html.matchAll(/param-head"><span>([^<]+)/g)].map(m=> m[1]), ['Text format', 'Text files: columns and intensities', 'Text files: the instrument, where the file does not say']);
  assert.match(html, /data-key="lam1"[^>]*placeholder="automatic"/);
  const files = filesHtml([{ name: 'a<b>.xy', read: 'r', own: XT.OWN }, { name: 'c.xrdml', read: 'r', own: [] }], XT.IMPORT.per, optsIn(XT.IMPORT, null), { esc });
  assert.equal((files.match(/data-part="a&lt;b&gt;.xy"/g) || []).length, XT.OWN.length);
  assert.ok(!files.includes('data-part="c.xrdml"'));
});

test('XRPD (v646): a UXD file of counts alone, its 2θ from its header; a RAS file through its attenuator; an x in d or Q', ()=>{
  const xy = n => one(xyText(0, { n }).toString()), near = (a, b, tol)=> a.length === b.length && a.every((v, i)=> Math.abs(v - b[i]) <= tol);
  // UXD: its 2θ from _START by _STEPSIZE (3501 steps of 0.02° over 10–80°), its counts eight to a line, the fixture's .xy's; its sample, its wavelengths
  const ref = xy(3501), uxd = xyText(0, { form: 'uxd', n: 3501 }).toString();
  let sc = one(uxd, X0, 'f.uxd');
  assert.deepEqual([sc.x.length, sc.y, sc.varMul, sc.rate, sc.sample, sc.instr.lam1, sc.instr.lam2, sc.dropped], [3501, ref.y, null, false, 'perovskite 0', 1.540598, 1.544426, 0]);
  assert.ok(near(sc.x, ref.x, 1e-9), 'the .xy\'s 2θ');
  assert.deepEqual(sc.notes, ['read as text: 2θ (°) from _START 10 by _STEPSIZE 0.02, intensities its _COUNTS in counts, the weights from the counts']);
  // one count a line; _2THETA where there is no _START; per second (_CPS), weighed by _STEPTIME; a _STEPCOUNT unlike the counts, said
  const L = uxd.trim().split('\r\n'), at = L.indexOf('_COUNTS'), head = L.slice(0, at), body = ref.y.slice(0, 40);
  sc = one([...head.filter(l=> !/^_START/.test(l)).map(l=> l.replace('_STEPTIME=1.000000', '_STEPTIME=2')), '_CPS', ...body.map(v=> String(v/2))].join('\n'));
  assert.deepEqual([sc.x.slice(0, 3), sc.y.slice(0, 2), sc.rate, sc.varMul[0]], [[10, 10.02, 10.04], [body[0]/2, body[1]/2], true, 0.5]);
  assert.deepEqual(sc.notes, ['read as text: 2θ (°) from _2THETA 10 by _STEPSIZE 0.02, intensities its _CPS in counts per second, the weights from 2 s a point', 'its _STEPCOUNT 3501, 40 counts read']);
  // refused where its header lacks the start or the step, saying which
  assert.equal(one('_WL1=1.5406\n_STEPSIZE=0.02\n_COUNTS\n1 2 3 4\n').error, 'a Bruker UXD file of counts alone, its 2θ in no column, and no _START (or _2THETA) in its header to build it from');
  assert.equal(one('_WL1=1.5406\n_COUNTS\n1 2 3 4\n5 6 7 8\n').error, 'a Bruker UXD file of counts alone, its 2θ in no column, and no _START (or _2THETA) nor _STEPSIZE in its header to build it from');
  assert.equal(one('_START=10\n_STEPSIZE=0\n_COUNTS\n1 2\n').error, 'a Bruker UXD file of counts alone, its 2θ in no column, and no _STEPSIZE in its header to build it from');
  assert.equal(one('_START=10\n_STEPSIZE=0.02\n_COUNTS\n7\n').error, 'fewer than two counts under its _COUNTS');
  // two ranges: a pattern each, "range k", each its own scan, unit and time over the file's
  const two = XT.readXrdText([...head, '_COUNTS', '1 2 3', '4 5', '; (Data for Range number 2)', '_STEPTIME=4', '_STEPSIZE=0.05', '_START=40', '_CPS', '8 9 10'].join('\n'), X0, 'two.uxd');
  assert.deepEqual(two.map(p=> [p.name, p.x, p.y, p.rate, p.varMul, p.sample, p.instr === two[0].instr]),
    [['range 1', [10, 10.02, 10.04, 10.06, 10.08], [1, 2, 3, 4, 5], false, null, 'perovskite 0', true], ['range 2', [40, 40.05, 40.1], [8, 9, 10], true, [0.25, 0.25, 0.25], 'perovskite 0', true]]);
  assert.deepEqual(M.patternsOf('two.uxd', enc('x'), two, '').pats.map(q=> [q.f.name, q.f.label]), [['two.uxd · 1', 'range 1'], ['two.uxd · 2', 'range 2']]);
  // the text format's decimal mark taken
  assert.deepEqual(one('_START=10,5\n_STEPSIZE=0,5\n_STEPTIME=1\n_CPS\n1,5 2,5\n', xWith({ text: { dec: ',' } })).x, [10.5, 11]);

  // RAS: its counts times the attenuator's factor where it was in the beam (ATT where the counts passed 2000), weighed by it (var = c·f², varMul f)
  const ras = xyText(0, { form: 'ras', n: 3501 }).toString(), rows = ras.split('\r\n').filter(l=> /^\d/.test(l)).map(l=> l.split(' ').map(Number));
  sc = one(ras, X0, 'f.ras');
  assert.ok(rows.some(r=> r[2] === ATT) && rows[0][2] === 1 && rows.at(-1)[2] === 1, 'the attenuator in mid-scan');
  assert.deepEqual([sc.x.length, sc.y, sc.varMul, sc.sample], [3501, rows.map(r=> r[1]*r[2]), rows.map(r=> r[2]), 'perovskite 0']);
  assert.ok(sc.y.every((v, i)=> Math.abs(v - ref.y[i]) <= ATT/2), 'the counts the attenuator cut, back to the .xy\'s');
  assert.equal(sc.notes[0], 'read as text: 2θ (°) column 1, intensities column 2 in counts (not said by the file), each times its attenuator factor (column 3), the weights from the counts');
  // the esd's None: still applied; column 3 set as the esd: an esd, no factor; the intensities column 3: neither
  assert.deepEqual(one(ras, xWith({ esd: 'none' }), 'f.ras').y, sc.y);
  sc = one(ras, xWith({ esd: '3' }), 'f.ras');
  assert.deepEqual([sc.y, sc.notes[0]], [rows.map(r=> r[1]), 'read as text: 2θ (°) column 1, intensities column 2 in counts (not said by the file), the weights from the esd in column 3']);
  assert.match(one(ras, xWith({ y: '3' }), 'f.ras').notes[0], /intensities column 3 in counts \(not said by the file\), the weights from the counts; column 2 not read/);
  // per second as set: weighed by the time and the factor; a point of no positive factor left out, said
  assert.deepEqual(one(ras, xWith({ unit: 'cps', time: 2 }), 'f.ras').varMul, rows.map(r=> r[2]/2));
  sc = one('*RAS_INT_START\n10 5 1\n10.02 6 0\n10.04 7 2\n10.06 8 x\n*RAS_INT_END\n');
  assert.deepEqual([sc.x, sc.y, sc.notes.slice(1)], [[10, 10.04], [5, 14], ['2 of 4 points left out, their attenuator factor not a positive number']]);
  assert.equal(XT.readXrdText(ras, X0, 'f.ras').length, 1, 'one pattern: the third column no intensities');

  // d: its header names it; made 2θ at Cu Kα₁, no wavelength in the file (assumed, warned); by rising d, 2θ sorted, each point's esd with it
  const dRows = xyText(0, { form: 'd', n: 3501 }).toString().split('\r\n').slice(1, -1).map(l=> l.split('\t').map(Number)).reverse();
  sc = one(xyText(0, { form: 'd', n: 3501 }).toString(), X0, 'f.txt');
  assert.deepEqual([sc.x.length, sc.y, sc.instr.lam1, sc.instr.lam2], [3501, ref.y, 1.540598, 1.544426]);
  assert.ok(near(sc.x, ref.x, 1e-4) && sc.x.every((v, i)=> !i || v > sc.x[i - 1]), '2θ the .xy\'s, ascending');
  assert.ok(sc.varMul.every((m, i)=> Math.abs(m - dRows[i][2]**2/dRows[i][1]) < 1e-9), 'each point\'s esd its own');
  assert.equal(sc.notes[0], 'read as text: 2θ (°) from d (Å) column 1 (d (Å)) at λ 1.540598 Å, intensities column 2 (Intensity) in counts (not said by the file), the weights from the esd in column 3 (esd)');
  assert.match(texts(sc)[0], /^warn: No wavelength in the file: Cu Kα assumed/);
  // a wavelength in its header: made 2θ at it, one line, no warning; a d past 180° and one not positive left out, said
  const dLam = xyText(0, { form: 'd', n: 3501, lam: 0.72932 }).toString();
  sc = one(dLam + '0.3\t5\t1\n0.36466\t5\t1\n-2\t5\t1\n', X0, 'f.txt');
  assert.deepEqual([sc.x.length, sc.instr.lam1, sc.instr.lam2, sc.instr.warnings.length], [3501, 0.72932, 0.72932, 1]);
  assert.ok(near(sc.x, ref.x, 1e-4));
  assert.deepEqual(sc.notes.slice(1), ['2 of 3504 points left out, at 2θ = 180° or past it: their d at most λ/2 = 0.36466 Å', '1 of 3504 points left out, their d not positive']);
  // Q: its header names it (with and without a wavelength), by rising Q; in nm⁻¹ where its unit says so
  for (const lam of [0, 0.72932]){
    sc = one(xyText(0, { form: 'q', n: 3501, lam }).toString(), X0, 'f.csv');
    assert.deepEqual([sc.y, sc.instr.lam1], [ref.y, lam || 1.540598]);
    assert.ok(near(sc.x, ref.x, 1e-4), 'Q at ' + lam);
    assert.equal(sc.notes[0], `read as text: 2θ (°) from Q (Å⁻¹) column 1 (Q (1/Å)) at λ ${lam || 1.540598} Å, intensities column 2 (Intensity) in counts (not said by the file), the weights from the counts`);
  }
  const qs = xyText(0, { form: 'q', n: 200 }).toString().split('\r\n').slice(1, -1).map(l=> l.split(',').map(Number));
  sc = one('Q [nm-1];I\n' + qs.map(([q, v])=> `${String(+(q*10).toFixed(5)).replace('.', ',')};${v}`).join('\n'));
  assert.ok(near(sc.x, xy(200).x, 1e-4), 'Q in nm⁻¹');
  assert.match(sc.notes[0], /^read as text: 2θ \(°\) from Q \(nm⁻¹\) column 1 \(Q \[nm-1\]\) at λ 1\.540598 Å/);
  assert.deepEqual(one('Q I\n1 1\n2 2\n9 3\n').notes.slice(1), ['1 of 3 points left out, at 2θ = 180° or past it: their Q at least 4π/λ = 8.15681 Å⁻¹']);
  assert.equal(one('Q I\n10 1\n20 2\n').error, 'fewer than two points with a 2θ under 180° from their Q at λ 1.540598 Å');
  // pyFAI's integration: its wavelength in m, its 'Distance Sample to Detector' no sample's name, its q_nm^-1
  sc = one(['# == pyFAI calibration ==', '# Distance Sample to Detector: 0.1 m', '# Wavelength: 7.2932e-11 m', '#       q_nm^-1             I', ...qs.map(([q, v])=> `${(q*10*1.540598/0.72932).toFixed(6)} ${v}`)].join('\n'));
  assert.deepEqual([sc.instr.lam1, sc.sample], [0.72932, '']);
  assert.ok(near(sc.x, xy(200).x, 1e-4), 'pyFAI\'s Q');
  // the x quantity set (Import Options): d on two bare columns, as set; 2θ on a column its header names d; of 2θ and d named, 2θ, else the one set
  const bare = dRows.slice(0, 300).map(r=> `${r[0]} ${r[1]}`).join('\n');
  sc = one(bare, xWith({ xq: 'd' }));
  assert.deepEqual([sc.x[0] < sc.x[1], sc.y[0]], [true, dRows[0][1]]);
  assert.match(sc.notes[0], /^read as text: 2θ \(°\) from d \(Å\) column 1, as set, at λ 1\.540598 Å, intensities column 2 in counts/);
  assert.equal(one('d I\n1 2\n3 4\n', xWith({ xq: 'tt' })).x[0], 1);
  const both = '2Theta d I\n' + ref.x.slice(0, 50).map((t, i)=> `${t} ${dRows[i][0]} ${ref.y[i]}`).join('\n');
  assert.match(one(both).notes[0], /^read as text: 2θ \(°\) column 1 \(2Theta\), intensities column 3 \(I\) .*; column 2 not read/);
  assert.match(one(both, xWith({ xq: 'd' })).notes[0], /^read as text: 2θ \(°\) from d \(Å\) column 2 \(d\), as set, at λ 1\.540598 Å, intensities column 3 \(I\) .*; column 1 not read/);
  // Import Options: the x quantity among the columns, and a text file's own, first
  assert.deepEqual([XT.IMPORT.fields.slice(0, 3).map(f=> f.key), XT.IMPORT.fields[1].choices.map(c=> c[0]), XT.OWN], [['tt', 'xq', 'y'], ['', 'tt', 'd', 'q'], ['xq', 'unit', 'time', 'anode', 'lam1']]);
  assert.match(secsHtml(XT.IMPORT, optsIn(XT.IMPORT, null), 'XRPD', { esc }), /x quantity<\/span>\s*<select[^>]*data-key="xq"/);
});

test('XRPD: the text reader takes what the text format sets (UTF-16, Windows-1252, a delimiter)', ()=>{
  const t = '2θ;Intensität\n10,0;5\n10,02;6\n10,04;7\n';
  const w1252 = Uint8Array.from([...t].map(ch=> ch === 'θ' ? 0x3f : ch === 'ä' ? 0xe4 : ch.charCodeAt(0)));
  const sc = XT.scansOf(w1252, X0, 'f.csv', ()=> assert.fail('not XML'))[0];
  assert.deepEqual([sc.x, sc.y], [[10, 10.02, 10.04], [5, 6, 7]]);
  const u16 = new Uint8Array([0xff, 0xfe, ...[...'10 5\n11 6\n'].flatMap(ch=> [ch.charCodeAt(0), 0])]);
  assert.deepEqual(XT.scansOf(u16, X0, 'f.xy', ()=> assert.fail('not XML'))[0].y, [5, 6]);
  assert.equal(textReader(xWith({ text: { sep: ';' } }).text).seps[0], ';');
  // an XML file, whatever its name, to the XML reader
  assert.equal(XT.scansOf(enc('\ufeff  <?xml version="1.0"?><x/>'), X0, 'f.txt', ()=> 'xml'), 'xml');
});

test('EPR: a spectrum in a text file, its field\'s unit and frequency from its header, else Import Options; a row of its own', ()=>{
  const X = o => ({ ...optsFor(EPR.IMPORT, optsIn(EPR.IMPORT, null), 'f'), ...o });
  const read = (t, o = {})=> EPR.readingOf(enc(t), X(o));
  // the Bruker-like export: its title, frequency and index column; the field in G rescaled from 9.8 GHz
  let r = read(eprText({ form: 'xepr', ghz: 9.8 }).toString());
  assert.deepEqual([r.title, r.rescaled, r.hasHz, r.hasUnit, r.b.length], ['text one', true, true, true, 512]);
  assert.ok(Math.abs(r.b[0] - 3300*0.1*9.5/9.8) < 1e-9, 'G to mT at 9.5 GHz, as a pair\'s');
  assert.equal(r.how, 'the field column 2 (BField [G]) in G, the intensity column 3 (Intensity []); 9.8 GHz in the file: rescaled to 9.5 GHz');
  // its baseline taken off as a pair's: the line through its ends
  assert.ok(Math.abs(r.a[0]) < 1e-9 && Math.abs(r.a[511]) < 1e-9);
  // in mT under a header, no frequency: the field measured, said; the frequency typed: rescaled, kept
  r = read(eprText({ unit: 'mT' }).toString());
  assert.deepEqual([r.rescaled, r.b[0], r.hasHz], [false, 330, false]);
  assert.match(r.how, /in mT, the intensity column 2 \(Intensity\); no frequency in the file: plotted on the field measured, with no g axis$/);
  r = read(eprText({ unit: 'mT' }).toString(), { ghz: 9.5 });
  assert.deepEqual([r.rescaled, r.ghz, r.b[0]], [true, 9.5, 330]);
  assert.match(r.how, /no frequency in the file: rescaled to 9\.5 GHz from 9\.5 GHz, as set$/);
  // in T; two bare columns: no unit, refused, said; read as the unit set; the header's over the one set
  assert.ok(Math.abs(read(eprText({ unit: 'T' }).toString()).b[0] - 330) < 1e-9);
  const bare = eprText({ form: 'bare' }).toString();
  assert.equal(read(bare).error, "the field's unit is not given (no G, mT or T in its header): Import Options… sets it");
  assert.deepEqual([read(bare, { unit: 'G' }).b[0], read(bare, { unit: 'G' }).hasUnit], [330, false]);
  assert.equal(read(eprText({ unit: 'mT' }).toString(), { unit: 'T' }).b[0], 330, 'the header\'s unit over the one set');
  // a Bruker-style header (MWFQ in Hz, XUNI, TITL); a field running down turned round
  r = read("MWFQ 9.4e9\nXUNI 'G'\nTITL 'cu'\n\n" + bare.split('\n').reverse().join('\n'));
  assert.deepEqual([r.hasHz, r.title, r.b[0] < r.b[1]], [true, 'cu', true]);
  // a second channel side by side, a second spectrum (v636, textdata.js readSeries: a reading of samples, each its column's name);
  // one column set, that one alone; refused where they cannot be
  const ch2 = 'B (G)\tre\tim\n' + bare.trim().split('\n').map(l=> l + '\t0.5').join('\n');
  r = read(ch2);
  assert.deepEqual([r.samples.map(q=> [q.k, q.label, q.b.length]), r.skipped], [[[0, 're', 512], [1, 'im', 512]], []]);
  r = read(ch2, { icol: '3' });
  assert.ok(r.a.every(v=> Math.abs(v) < 1e-9), 'the third column read: flat');
  assert.match(r.how, /the intensity column 3 \(im\); .*; column 2 not read$/);
  r = read('B (G)\tre\tim\n3300\t2\tx\n3301\t3\tx\n3302\t1\tx\n');
  assert.deepEqual([r.samples.length, r.samples[0].b.length, r.skipped], [1, 3, ['spectrum 2 (im) not read: fewer than two points with a number for the field and the intensity']], 'a field of 1 G steps no index; a channel of no number skipped, said');
  assert.match(read(bare, { unit: 'G', icol: '1' }).error, /the field and the intensity in one column/);
  assert.match(read(bare, { unit: 'G', icol: '5' }).error, /no column 5 for the intensity: the file has 2/);
  assert.match(read('hello\n').error, /^neither a \.DTA\/\.DSC pair nor columns of numbers/);
  // read once a bytes and options
  const b = enc(bare);
  assert.equal(EPR.readingOf(b, X({ unit: 'G' })), EPR.readingOf(b, X({ unit: 'G' })));
  // a row of its own: read as a pair's are; with another file, not plotted, why; what the window says
  const t = { name: 'x.txt', bytes: enc(eprText().toString()) };
  assert.equal(EPR.readRow([t], X()).title, '', 'a header of names: no title');
  assert.ok(EPR.readRow([t]).b, 'read by default');
  assert.match(EPR.readRow([t, { name: 'x.DSC', bytes: enc('XPTS 2') }]).why, /^x\.txt is a spectrum of its own: drag the other file off it$/);
  const rec = { name: 'x.txt', rawFiles: [t] }, row = EPR.importRow(rec, X());
  assert.deepEqual([row.own, row.bad], [['ghz'], undefined]);
  assert.match(row.read, /^Read as text: the field column 1 \(Field \[G\]\) in G/);
  assert.deepEqual(EPR.importRow({ name: 'b.txt', rawFiles: [{ name: 'b.txt', bytes: enc(bare) }] }, X()).own, ['ghz', 'unit'], 'not read: its own fields');
  // (what is said: its file and issue, v643, alerts.js groupedLines)
  assert.deepEqual([EPR.readNote(rec, X()).item, EPR.readNote(rec, X()).issue.slice(0, 35)], ['x.txt', 'read as text: the field column 1 (F']);
  assert.deepEqual(EPR.rowNote({ name: 'b.txt', rawFiles: [{ name: 'b.txt', bytes: enc(bare) }] }, X()), { key: 'text', item: 'b.txt', issue: "the field's unit is not given (no G, mT or T in its header): Import Options… sets it: not plotted" });
  // a project's: read again with its options; held where they no longer read (said so); none without bytes or data
  const held = EPR.fileIn({ finitePairs: (x, y)=> [x, y] }, { name: 'b.txt', rawFiles: [{ name: 'b.txt', bytes: enc(bare) }], b: [1, 2], a: [3, 4] }, X());
  assert.deepEqual([held.b, EPR.heldNote(held, X({ fcol: '1' }))], [[1, 2], { item: 'b.txt', issue: "not read with these import options: the field's unit is not given (no G, mT or T in its header): Import Options… sets it: its data are as read before" }]);
  assert.equal(EPR.fileIn({ finitePairs: ()=> null }, { name: 'n', rawFiles: [{ name: 'n.txt' }] }), null);
  // a file of two spectra side by side (v636): a row each, its entry the file and its place, named
  // "<file> · k" as the shared samples are, labelled by its column, its options the file's
  const all = [], xOf = name => X(name === 'two.txt' ? { unit: 'G' } : {}), two = { name: 'two.txt', bytes: enc('B\tre\tim\n' + bare.trim().split('\n').map(l=> l + '\t0.5').join('\n')) };
  EPR.regroup(all, [[{ ...two, k: 0 }], [{ ...two, k: 1 }]], cs => '#' + cs.length, xOf);
  assert.deepEqual(all.map(r=> [r.name, r.label, r.src, r.rawFiles.map(f=> [f.name, f.k]), EPR.isSpectrum(r)]), [['two.txt · 1', 're', 'two.txt', [['two.txt', 0]], true], ['two.txt · 2', 'im', 'two.txt', [['two.txt', 1]], true]]);
  const again = all.slice();
  EPR.regroup(all, all.map(EPR.rowFiles), cs => '#' + cs.length, xOf);
  assert.ok(all.every((r, i)=> r === again[i]), 'the same rows: the same records');
  assert.deepEqual([EPR.importRow(all[0], xOf('two.txt'), 1).name, EPR.importRow(all[0], xOf('two.txt'), 1).read.slice(0, 55)], ['two.txt', 'Read as text (its first spectrum; 1 more side by side):']);
  assert.equal(EPR.readNote(all[1], xOf('two.txt')).item, 'two.txt · 2');
  assert.match(EPR.readNote(all[1], xOf('two.txt')).issue, /^read as text: the field column 1 \(B\) in G, as set, the intensity column 3 \(im\)/);
  assert.equal(EPR.sideOf({ name: 'two.txt', k: 1 }).stem, '\0two.txt · 2');
});
