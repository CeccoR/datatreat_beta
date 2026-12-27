/* Import Options (v630), in Node: no browser. The shared part (importopts-model.js: the options
   as a project holds them, read back as they should be, a field changed, a file's own over the
   module's, the key a reading is kept by; importopts-html.js: the window's markup, escaped); the
   text format (textdata.js textReader: the encoding, Windows-1252 where UTF-8 is not valid, the
   delimiter, the decimal mark, the lines skipped); and each module's reading under its options:
   DRS (the Cary's Y Mode line, a JASCO export's YUNITS, a file with no header, headers in
   Italian and German, other units, DataTreat's own export read back, a file's own quantity), GC
   (the dates' order), EPR (the frequency typed where a .DSC has none), Iodometry (the time's
   unit), Custom (the delimiter). The window in the page: tests/importmodal.test.mjs. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as IO from '../importopts-model.js';
import * as IH from '../importopts-html.js';
import { decodeText, textReader, textLines, readColumns, skipLines } from '../textdata.js';
import * as DRS from '../tauc-model.js';
import * as GC from '../gc-model.js';
import * as EPR from '../epr-model.js';
import * as IODO from '../iodo-model.js';
import * as FIG from '../fig-model.js';
import { caryCsv, drsCsv, eprPair } from './fixtures.mjs';
import { PAYLOAD } from './helpers.mjs';

const esc = s => String(s).replace(/[&<>"']/g, c=> ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const u = { esc, X_SVG: ()=> '<svg></svg>' };
const enc = t => new TextEncoder().encode(t);
const SPEC = { text: true, fields: [{ key: 'q', label: 'Quantity', choices: [['', 'Automatic'], ['R%', '%R'], ['F', 'F(R)']] }, { key: 'ghz', label: 'GHz', num: { min: Number.MIN_VALUE }, def: null }],
  per: [{ key: 'q', label: 'Quantity', choices: [['', 'Automatic'], ['R%', '%R'], ['F', 'F(R)']] }] };

test('the options: Automatic by default, a project holds what is not, read back as they should be', ()=>{
  const o = IO.optsIn(SPEC, null);
  assert.deepEqual([o.text, o.mod, [...o.per]], [{ enc: '', sep: '', dec: '', skip: 0 }, { q: '', ghz: null }, []]);
  assert.equal(IO.optsOut(SPEC, o), null, 'a tab of none saves nothing');
  let p = IO.withField(SPEC, o, 'text', 'sep', ';');
  p = IO.withField(SPEC, p, 'mod', 'ghz', 9.4);
  p = IO.withField(SPEC, p, 'a.csv', 'q', 'F');
  const out = IO.optsOut(SPEC, p);
  assert.deepEqual(out, { text: { sep: ';' }, mod: { ghz: 9.4 }, per: [{ name: 'a.csv', q: 'F' }] });
  assert.deepEqual(IO.optsOut(SPEC, IO.optsIn(SPEC, JSON.parse(JSON.stringify(out)))), out, 'read back the same');
  // a file's own back to Automatic: it has none
  assert.equal(IO.withField(SPEC, p, 'a.csv', 'q', '').per.size, 0);
  // what a file is read with: its own over the module's
  assert.deepEqual(IO.optsFor(SPEC, p, 'a.csv'), { text: p.text, q: 'F', ghz: 9.4 });
  assert.deepEqual(IO.optsFor(SPEC, p, 'b.csv'), { text: p.text, q: '', ghz: 9.4 });
  // anything else a project may hold: the defaults (a choice of none, a number its rules refuse, a name that is none)
  const bad = IO.optsIn(SPEC, { text: { enc: 'ebcdic', sep: 7, skip: -1, dec: ',' }, mod: { q: 'Abs', ghz: -2 }, per: [{ name: '', q: 'F' }, { q: 'F' }, { name: '__proto__', q: 'R%' }, 5] });
  assert.deepEqual([bad.text, bad.mod, [...bad.per.keys()]], [{ enc: '', sep: '', dec: ',', skip: 0 }, { q: '', ghz: null }, ['__proto__']]);
  assert.equal(Object.getPrototypeOf({}).q, undefined, 'no prototype written');
  assert.deepEqual(IO.optsIn({ text: false, fields: [] }, { text: { sep: ';' } }).text, { enc: '', sep: '', dec: '', skip: 0 }, 'no text format where the module reads none');
  // the key a reading is kept by: '' for Automatic, two options told apart
  assert.equal(IO.keyOf({ text: null, q: '' }), '');
  assert.equal(IO.keyOf(IO.optsFor(SPEC, o, 'x')), '');
  assert.notEqual(IO.keyOf(IO.optsFor(SPEC, p, 'a.csv')), IO.keyOf(IO.optsFor(SPEC, p, 'b.csv')));
  assert.equal(IO.isAuto({ text: { enc: '', sep: '', dec: '', skip: 0 }, ghz: null }), true);
  // read once a bytes and options
  const kept = IO.readingsBy(), b = enc('x'); let n = 0;
  const read = ()=> ({ n: ++n });
  assert.equal(kept(b, { q: '' }, read), kept(b, { q: '' }, read));
  assert.notEqual(kept(b, { q: 'F' }, read), kept(b, { q: '' }, read));
  assert.equal(n, 2);
});

test('the window\'s markup: its sections, its files with their own fields, every name escaped', ()=>{
  const o = IO.withField(SPEC, IO.optsIn(SPEC, null), PAYLOAD + '.csv', 'q', 'F');
  const box = IH.boxHtml('DRS', u), secs = IH.secsHtml(SPEC, o, 'DRS', u);
  assert.match(box, /role="dialog" aria-modal="true" aria-label="Import Options: DRS"/);
  assert.match(secs, /Text format[\s\S]*data-part="text" data-key="enc"[\s\S]*data-part="text" data-key="skip"[\s\S]*DRS[\s\S]*data-part="mod" data-key="q"/);
  assert.match(secs, /<input type="text" class="pg-field" inputmode="numeric"[^>]*data-key="skip"[^>]*value="0"/);
  assert.match(secs, /inputmode="decimal"[^>]*data-key="ghz"[^>]*value="" placeholder="none"/);
  assert.equal(IH.secsHtml({ text: false, fields: [] }, o, 'XRPD', u), '');
  const files = IH.filesHtml([{ name: PAYLOAD + '.csv', read: `read <b>${PAYLOAD}</b>` }, { name: 'b.csv', read: 'Not loaded: no header.', bad: true, own: [] }], SPEC.per, o, u);
  assert.ok(!files.includes(PAYLOAD), 'escaped');
  assert.match(files, /<div class="io-file is-bad" data-file="b\.csv">/);
  assert.match(files, /<option value="" >|<option value="">As set above<\/option><option value="R%">%R<\/option><option value="F" selected>F\(R\)<\/option>/);
  assert.equal((files.match(/data-key="q"/g) || []).length, 1, 'b.csv shows none of its own (own: [])');
  assert.match(IH.filesHtml([], SPEC.per, o, u), /No file loaded yet: set the options, then drop the files\./);
});

test('the text format: the encoding (Windows-1252 where UTF-8 is not valid), the delimiter, the decimal mark, the lines skipped', ()=>{
  const cp = new Uint8Array([...enc('Wellenl'), 0xe4, ...enc('nge (nm);R (%)\n')]);
  assert.equal(decodeText(cp), 'Wellenlänge (nm);R (%)\n', 'not valid UTF-8: Windows-1252');
  assert.equal(decodeText(cp, 'utf-8'), 'Wellenl\ufffdnge (nm);R (%)\n', 'UTF-8 as set');
  assert.equal(decodeText(enc('µ°±\n')), 'µ°±\n', 'valid UTF-8 as it is');
  assert.equal(decodeText(new Uint8Array([0x61, 0x00, 0x62, 0x00]), 'utf-16le'), 'ab');
  // the decimal mark set: the other only groups thousands
  const P = textReader({ dec: '.' }), C = textReader({ dec: ',' });
  assert.deepEqual([P.parseNum('1,234.5'), P.parseNum('1,234'), P.parseNum('0,5'), P.isNum('0,5'), P.parseNum('350 nm')], [1234.5, 1234, NaN, false, 350]);
  assert.deepEqual([C.parseNum('1.234,5'), C.parseNum('0,5'), C.parseNum('1.5'), C.isNum('1.5'), C.isNum('-2,5e3')], [1234.5, 0.5, NaN, false, true]);
  // '1,234' Automatic: a decimal comma; set '.', a thousand
  assert.deepEqual(readColumns(textLines('a;b\n1;1,234\n2;2,5\n')).rows, [['1', '1,234'], ['2', '2,5']]);
  // the delimiter set: that one only (spaces: a run of two or more, else any)
  assert.deepEqual([textReader({ sep: ';' }).seps, textReader({ sep: ' ' }).seps, textReader().seps.length], [[';'], ['  ', ' '], 5]);
  assert.equal(readColumns(textLines('a,b;c\n1,5;2\n3,5;4\n'), textReader({ sep: ',' })), null, 'under , the lines are no rows');
  // the lines skipped: blank, the others keeping their numbers
  assert.equal(skipLines('a\r\nb\nc\n', 2), '\r\n\nc\n');
  assert.equal(textReader({ skip: 1 }).text(enc('title 1 2\nx,y\n1,2\n')), '\nx,y\n1,2\n');
});

test('DRS: the Cary\'s Y Mode, a JASCO export, no header, other languages and units, its own export read back, a file\'s own quantity', ()=>{
  const X = (o = {})=> ({ text: null, q: '', x: '', ...o });
  const rows = Array.from({ length: 20 }, (_, i)=> [300 + 10*i, 20 + i]), body = (sep = ',', f = r=> r)=> rows.map(r=> f(r).join(sep)).join('\n') + '\n';
  const F = v => (1 - v/100)**2/(2*v/100);
  // the Cary's export with its header's second column not a quantity: its Y Mode line names it
  const cary = caryCsv().buffer.toString('utf8').replace('Wavelength (nm),%R,', 'Wavelength (nm),S1,');
  const c = DRS.readDrs(cary);
  assert.deepEqual([c.read, c.warn, c.how, c.wl.length], ['R%', true, 'its line “Y Mode %R” names the reflectance in %, read as %R', 1201]);
  // the Cary's standard export: its header first, its Y Mode alike
  assert.deepEqual([DRS.readDrs(caryCsv().buffer.toString('utf8')).how, DRS.readDrs(caryCsv().buffer.toString('utf8')).warn], ['its header names the reflectance in % (“%R”), read as %R (the standard format)', false]);
  // a JASCO export: XUNITS and YUNITS over XYDATA
  const j = DRS.readDrs('TITLE,s\nDATA TYPE,UV/VIS\nXUNITS,NANOMETERS\nYUNITS,%R\nFIRSTX,300\nNPOINTS,20\nXYDATA\n' + body());
  assert.deepEqual([j.read, j.wl, j.FR], ['R%', rows.map(r=> r[0]), rows.map(r=> F(r[1]))]);
  assert.equal(j.how, 'its line “YUNITS,%R” names the reflectance in %, read as %R');
  // a YUNITS of an absorbance (v634: to v633 refused), read as log₁₀(1/R), the quantity set over it; of a
  // transmittance (v647: DRS reads reflectance only), refused whatever is set; of another quantity, refused, said
  assert.deepEqual([DRS.readDrs('YUNITS,ABSORBANCE\nXYDATA\n' + body()).read, DRS.readDrs('YUNITS,ABSORBANCE\nXYDATA\n' + body(), X({ q: 'F' })).FR], ['A', rows.map(r=> r[1])]);
  assert.deepEqual(DRS.readDrs('YUNITS,%T\nXYDATA\n' + body(), X({ q: 'F' })), { error: 'its line "YUNITS,%T" names a transmittance: DRS reads reflectance only' });
  assert.deepEqual(DRS.readDrs('YUNITS,LOG(1/T)\nXYDATA\n' + body()), { error: 'its line "YUNITS,LOG(1/T)" names LOG(1/T), not a quantity read (F(R), a reflectance, an absorbance): set the quantity in Import Options' });
  // no header: refused by itself; read as the quantity set, the x in nm (or as set)
  assert.match(DRS.readDrs(body()).error, /set the quantity in Import Options$/);
  const h = DRS.readDrs(body(), X({ q: 'F' })), hu = DRS.readDrs(body(';', r=> [r[0]/1000, String(r[1]/100).replace('.', ',')]), X({ q: 'R', x: 'um' }));
  assert.deepEqual([h.FR, h.how, h.warn], [rows.map(r=> r[1]), 'Import Options set its quantity, read as F(R)', true]);
  hu.wl.forEach((w, i)=> assert.ok(Math.abs(w - rows[i][0]) < 1e-9));
  hu.FR.forEach((v, i)=> assert.ok(Math.abs(v - F(rows[i][1])) < 1e-12));
  // headers in Italian, German, French; units: µm, Å, eV, cm⁻¹
  const cases = [['Lunghezza d\'onda (nm);Riflettanza (%)', ';', r=> r, 'R%'], ['Wellenlänge [nm]\tReflexion (%)', '\t', r=> r, 'R%'],
    ['Longueur d’onde / nm,F(R)', ',', r=> [r[0], r[1]], 'F'], ['Wavelength (µm),R (%)', ',', r=> [r[0]/1000, r[1]], 'R%'], ['λ [Å],%R', ',', r=> [r[0]*10, r[1]], 'R%'],
    ['Energy (eV),%R', ',', r=> [1239.842/r[0], r[1]], 'R%'], ['Wavenumber (cm⁻¹),%R', ',', r=> [1e7/r[0], r[1]], 'R%'], ['Energia [eV];Reflektanz (%)', ';', r=> [1239.842/r[0], r[1]], 'R%']];
  for (const [head, sep, f, q] of cases){
    const d = DRS.readDrs(head + '\n' + body(sep, f));
    assert.ok(!d.error, head + ': ' + d.error);
    assert.equal(d.read || 'F', q, head);
    d.wl.forEach((w, i)=> assert.ok(Math.abs(w - rows[i][0]) < 1e-9, `${head}: ${w} for ${rows[i][0]}`));
  }
  // a reflectance with no unit: by its values, said
  const r1 = DRS.readDrs('Wavelength (nm),Reflectance\n' + body(',', r=> [r[0], r[1]/100]));
  assert.deepEqual([r1.read, r1.how], ['R', 'its header names a reflectance with no unit (“Reflectance”), its values up to 0.39, read as R (0–1)']);
  assert.equal(DRS.readDrs('Wavelength (nm),Reflectance\n' + body()).read, 'R%');
  // R outside 0–1: left out, said
  assert.deepEqual(DRS.readDrs('nm,R\n300,0.5\n310,1.2\n320,0.4\n').left, { r1: 1 });
  // its own export, of one sample, read back the same (reflectance_FR.csv, reflectance_R.csv, FR_vs_energy.csv)
  const s = DRS.withHv({ label: 'S <1>', ...DRS.readDrs(drsCsv({ Eg: 3.2 }).toString('utf8')) });
  const U = { fmtNum: (v, d)=> String(+v.toPrecision(d)), wideCsv: cols => [cols.map(c=> c.h).join(','), ...cols[0].v.map((_, i)=> cols.map(c=> c.v[i]).join(','))].join('\n') + '\n' };
  for (const e of DRS.spectraCsvs(U, [s])){
    const back = DRS.readDrs(e.text);
    assert.ok(!back.error, e.name + ': ' + back.error);
    back.FR.forEach((v, i)=> assert.ok(Math.abs(v - s.FR[i]) <= 1e-5*Math.max(1, s.FR[i]), `${e.name}: F(R) ${v} for ${s.FR[i]}`));
    back.wl.forEach((w, i)=> assert.ok(Math.abs(w - s.wl[i]) <= 1e-5*w, `${e.name}: ${w} nm for ${s.wl[i]}`));
  }
  assert.match(DRS.spectraCsvs(U, [s])[0].text, /^wavelength_nm_S <1>,FR_S <1>\n/);
  // a file's own quantity over the standard format's (the per-file switch)
  const own = DRS.readDrs(caryCsv().buffer.toString('utf8'), X({ q: 'F' }));
  assert.deepEqual([own.read, own.warn, own.how], [undefined, true, 'Import Options set its quantity, read as F(R)']);
  // the readings kept by bytes and options: one each
  const b = enc(body());
  assert.equal(DRS.readingOf(b, X({ q: 'F' })), DRS.readingOf(b, X({ q: 'F' })));
  assert.ok(DRS.readingOf(b).error && !DRS.readingOf(b, X({ q: 'F' })).error);
  // a file that does not read with the options: its spectrum kept, said so
  const rec = { name: 'a.csv', ...DRS.readDrs('Wavelength (nm),%R\n' + body()), rawBytes: enc('Wavelength (nm),%R\n' + body()) }, semi = X({ text: { enc: '', sep: ';', dec: '', skip: 0 } });
  const kept = DRS.restoredFile({ finitePairs: (a, b)=> [a, b], isObj: v => !!v && typeof v === 'object', num: (v, d)=> Number.isFinite(v) ? v : d }, rec, semi);
  assert.deepEqual(kept.wl, rec.wl);
  assert.match(DRS.heldNote(rec, semi), /^not read with these import options: .*: its data are as read before$/);
  assert.deepEqual(DRS.importRow(rec.name, [rec], semi).bad, true);
});

test('GC: the dates\' order set; Iodometry: the time\'s unit set; Custom: the delimiter set', ()=>{
  const gc = 'Injection Date,H2 (B) [%Mol],O2 (B) [%Mol]\n3/4/2026 10:00:00 AM,0.5,0.2\n3/5/2026 10:00:00 AM,0.6,0.3\n';
  const auto = GC.readGc(gc), dm = GC.readGc(gc, false, { text: null, date: 'dm' });
  assert.deepEqual([auto.injDates.map(d=> d.getMonth()), dm.injDates.map(d=> d.getMonth())], [[2, 2], [3, 4]]);
  assert.equal(dm.dayMonth, true);
  assert.deepEqual(GC.readGc('Injection Date,H2 (B) [%Mol]\n13/4/2026 10:00,0.5\n12/4/2026 10:00,0.6\n', false, { text: null, date: 'md' }).badDates, 1);
  const semi = GC.readGc('Injection Date;H2 (B) [%Mol]\n3/4/2026 10:00;1.234\n3/5/2026 10:00;2,5\n', false, { text: { enc: '', sep: ';', dec: '.', skip: 0 }, date: '' });
  assert.deepEqual([semi.gas.h2, semi.emptyRows], [[1.234], 1], "a ',' no decimal mark when '.' is set: a row of no value");
  // Iodometry: Automatic, as the header says; set, as set
  const k = 'a,,\nTime (sec),Abs\n0,0.1\n1,0.2\n2,0.3\n';
  assert.deepEqual([...IODO.readKinetics(k).traces[0].t], [0, 1, 2]);
  assert.deepEqual([...IODO.readKinetics(k, { text: null, time: 'min' }).traces[0].t], [0, 60, 120]);
  assert.deepEqual(IODO.readKinetics(k).time, { unit: 'sec', from: '“Time (sec)”' });
  // Custom: the delimiter set, the file read so (a column of ;-pairs)
  const t = 'x;a,b\n1;2,3\n4;5,6\n';
  assert.deepEqual([FIG.readTableText(t).n, FIG.readTableText(t, { text: { enc: '', sep: ',', dec: '', skip: 0 } })], [2, null]);
  assert.equal(FIG.readTableText('x;a\n1;2,5\n2;3,5\n', { text: { enc: '', sep: ';', dec: '.', skip: 0 } }).nums[1].every(Number.isNaN), true);
});

test('EPR: the frequency typed where a .DSC has none, its field rescaled as the others\'', ()=>{
  const p = eprPair({ title: 'x' }), dsc = p.dsc.toString('latin1').replace(/^MWFQ.*$/m, '');
  const files = [{ name: 'x.DTA', bytes: new Uint8Array(p.dta) }, { name: 'x.DSC', bytes: new Uint8Array(Buffer.from(dsc, 'latin1')) }];
  const none = EPR.readRow(files), typed = EPR.readRow(files, { ghz: 9.5 });
  assert.deepEqual([none.rescaled, typed.rescaled, typed.ghz], [false, true, 9.5]);
  // at 9.5 GHz typed, rescaled to 9.5 GHz: the field as measured
  typed.b.forEach((v, i)=> assert.ok(Math.abs(v - none.b[i]) < 1e-9));
  const t = EPR.readRow(files, { ghz: 9.0 });
  assert.ok(Math.abs(t.b[0] - none.b[0]*9.5/9.0) < 1e-9);
  const rec = { name: 'x', rawFiles: files, b: t.b, a: t.a, rescaled: true, ghz: 9 };
  assert.deepEqual(EPR.readNote(rec), { item: 'x.DSC', issue: 'no microwave frequency (MWFQ): rescaled to 9.5 GHz from the 9 GHz set in Import Options' });
  assert.deepEqual(EPR.importRow(rec, { ghz: 9 }), { name: 'x', own: ['ghz'], read: 'No MWFQ in its .DSC: the field rescaled to 9.5 GHz from 9 GHz, as set here.' });
  // a .DSC with its MWFQ: the frequency typed does not apply
  const own = [{ name: 'y.DTA', bytes: new Uint8Array(p.dta) }, { name: 'y.DSC', bytes: new Uint8Array(p.dsc) }];
  assert.deepEqual(EPR.readRow(own, { ghz: 3 }).b, EPR.readRow(own).b);
  assert.match(EPR.importRow({ name: 'y', rawFiles: own }, { ghz: 3 }).read, /^MWFQ [\d.]+ GHz in its \.DSC: the field rescaled to 9\.5 GHz\.$/);
});
