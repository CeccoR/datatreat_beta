/* The text reader (textdata.js), in Node: no browser. The encodings (UTF-8 with and without
   its mark, UTF-16 LE and BE with and without theirs), the lines, the fields (quotes, runs of
   spaces, a trailing separator), the numbers with either decimal mark, and the separator
   found per file: the DRS spectrum and the GC export of the fixtures written in every dialect
   read back to the same numbers as the files the tests load; a GC export with ',' as both
   separator and decimal mark is not read. The Figure module's tables (readColumns, v527): any
   columns, a header or none, text columns, a title over them; a header's names and units; a
   last cell empty in some rows an empty cell, not a column missing (v582). Several series side
   by side (readSeries, v633: Custom's reading shared): the roles by a module's reading of the
   names, by the titles, by default; the series' names and points, columns of unequal lengths. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textEncoding, decodeText, textLines, splitFields, parseNum, isNum, fieldNum, numText, readXY, readTable, readColumns, nameUnit, textReader, readSeries, firstRoles, columnNums } from '../textdata.js';
import { drsCsv, gcCsv } from './fixtures.mjs';

const utf16 = (s, be, bom)=>{
  const b = Buffer.from(s, 'utf16le');
  if (be) for (let i = 0; i < b.length; i += 2){ const t = b[i]; b[i] = b[i + 1]; b[i + 1] = t; }
  return new Uint8Array(Buffer.concat([bom ? Buffer.from(be ? [0xfe, 0xff] : [0xff, 0xfe]) : Buffer.alloc(0), b]));
};
// A table of the fixture's cells written again: `sep` between the fields, `dec` the decimal
// mark of the numbers, every field in quotes with `q`.
const rows = text => text.trim().split('\n').map(l=> l.split(','));
const write = (rs, sep, dec, q = false)=> rs.map(r=> r.map(c=>{
  const v = /^-?\d+\.\d+$/.test(c) ? c.replace('.', dec) : c;
  return q ? '"' + v.replace(/"/g, '""') + '"' : v;
}).join(sep)).join('\r\n') + '\r\n';
// The same, aligned in columns: each padded with spaces to 3 past its widest cell.
const align = rs => rs.map(r=> r.map((c, j)=> j < r.length - 1 ? c.padEnd(Math.max(...rs.map(x=> (x[j] || '').length)) + 3) : c).join('')).join('\n') + '\n';

test('encodings: UTF-8 with or without its mark, UTF-16 LE and BE by the mark or by the NULs', ()=>{
  const s = 'Wavelength (nm),F(R)\n250,0.5\n';
  assert.equal(textEncoding(new Uint8Array(Buffer.from(s))), 'utf-8');
  assert.equal(decodeText(new Uint8Array(Buffer.from('﻿' + s))), s, 'the UTF-8 mark is taken off');
  for (const be of [false, true]) for (const bom of [false, true]){
    const b = utf16(s, be, bom);
    assert.equal(textEncoding(b), be ? 'utf-16be' : 'utf-16le', `be ${be} bom ${bom}`);
    assert.equal(decodeText(b), s, `be ${be} bom ${bom}`);
    assert.equal(decodeText(b.buffer), s, 'an ArrayBuffer too');
  }
  assert.equal(decodeText(new Uint8Array(0)), '');
  // Latin text in UTF-8 has no NUL: not taken for UTF-16.
  assert.equal(textEncoding(new Uint8Array(Buffer.from('µ°±\n1;2\n'))), 'utf-8');
});

test('lines and fields: line ends, blank lines, quotes, runs of spaces, a trailing separator', ()=>{
  assert.deepEqual(textLines('a\r\nb\n\n  \rc\r'), ['a', 'b', 'c']);
  assert.deepEqual(splitFields('"10/20/2026 9:00:00 AM","0,5089",x', ','), ['10/20/2026 9:00:00 AM', '0,5089', 'x']);
  assert.deepEqual(splitFields('"a ""b"", c";d', ';'), ['a "b", c', 'd']);
  assert.deepEqual(splitFields('350;0,5;', ';'), ['350', '0,5', '']);
  assert.deepEqual(splitFields('  350 \t  0.5  ', ' '), ['350', '0.5']);
  assert.deepEqual(splitFields('"Wavelength (nm)"  "F(R)"', ' '), ['Wavelength (nm)', 'F(R)']);
  // A tab or two spaces and more: the single spaces of a name or a date stay in it.
  assert.deepEqual(splitFields('  Injection Date     H2 (B) [%Mol] \t O2\t\t ', '  '), ['Injection Date', 'H2 (B) [%Mol]', 'O2']);
  assert.deepEqual(splitFields('10/20/2026 9:00:00 AM  0.5 \t0.2', '  '), ['10/20/2026 9:00:00 AM', '0.5', '0.2']);
  assert.deepEqual(splitFields('"a  b"   c', '  '), ['a  b', 'c']);
  // A quote that never closes: the line split as it stands, as utils.splitCSVLine did.
  assert.deepEqual(splitFields('"10/20/2026 9:00:00 AM;0,5', ';'), ['10/20/2026 9:00:00 AM', '0,5']);
  assert.deepEqual(splitFields('', ','), ['']);
});

test('numbers: either decimal mark, "." only ever one, what follows a number not read', ()=>{
  assert.equal(parseNum('0,523'), 0.523);
  assert.equal(parseNum(' 350.5 '), 350.5);
  assert.equal(parseNum('1,234.5'), 1234.5);
  assert.equal(parseNum('-1,5e-3'), -0.0015);
  assert.equal(parseNum('350 nm'), 350);
  for (const v of ['', 'F(R)', undefined, null]) assert.ok(Number.isNaN(parseNum(v)), String(v));
  assert.ok(isNum('0,523') && isNum('-.5') && isNum('1e3') && isNum('1,234.5'));
  assert.ok(!isNum('250 37') && !isNum('350 nm') && !isNum('') && !isNum(undefined));
});

/* A numeric field of the page (v619, CLAUDE.md): either decimal mark, no grouping, a whole
   number with no mark; shown back as String gives it. Fails on v617 (no fieldNum, numText). */
test('numeric fields: either decimal mark, no thousands separator, the value taken shown in one format', ()=>{
  const ok = [['1,5', 1.5], ['1.5', 1.5], ['.2', 0.2], [',2', 0.2], ['-.5', -0.5], ['+3', 3], ['007', 7], ['1.', 1], ['1,', 1],
    [' 2.50 ', 2.5], ['1e3', 1000], ['1,5e-3', 0.0015], ['-0', 0], ['0.0000001', 1e-7]];
  for (const [t, v] of ok) assert.equal(fieldNum(t), v, t);
  assert.ok(Object.is(fieldNum('-0'), 0), '−0 is 0');
  for (const t of ['1.234,5', '1,234.5', '1 234', '1.234.5', '1,2,3', '1e', 'e3', '.', ',', '-', '0x10', 'Infinity', '1e999', 'abc', '12abc', '350 nm', '1_000'])
    assert.equal(fieldNum(t), undefined, t);
  for (const t of ['', '   ', null, undefined]) assert.equal(fieldNum(t), null, String(t));
  // A whole number: no mark at all ('1.000' may be a thousand), whole, an exponent allowed.
  for (const [t, v] of [['25', 25], ['-3', -3], ['1e2', 100], [' 7 ', 7]]) assert.equal(fieldNum(t, true), v, t);
  for (const t of ['2.5', '1.000', '1,000', '25.0', '25,', '1e-1', '1.5e1']) assert.equal(fieldNum(t, true), undefined, t);
  // Shown: what reads back as the number, '.' its mark, nothing added.
  assert.deepEqual([1.5, 0.2, 1000, 7, -0.5, 0.0015, 1e-7, 1e21, 0, -0].map(numText), ['1.5', '0.2', '1000', '7', '-0.5', '0.0015', '1e-7', '1e+21', '0', '0']);
  for (const v of [null, undefined, NaN, Infinity]) assert.equal(numText(v), '', String(v));
  for (const [t] of ok) assert.equal(fieldNum(numText(fieldNum(t))), fieldNum(t), t + ' read back');
});

test('DRS: two columns of numbers read the same in every dialect', ()=>{
  const ref = decodeText(new Uint8Array(drsCsv({ Eg: 3.2 }))), R = rows(ref);
  const want = readXY(textLines(ref));
  assert.equal(want.sep, ',');
  assert.equal(want.x.length, 551);
  assert.deepEqual([want.x[0], want.y[0]], [250, +R[2][1]]);
  const data = R.slice(2);
  const cases = {
    'UTF-16 LE': decodeText(utf16(ref, false, false)),
    'UTF-16 BE, its mark': decodeText(utf16(ref, true, true)),
    "';' fields, ',' decimals": write(R, ';', ','),
    "',' fields, '.' decimals": write(R, ',', '.'),
    "tab, ',' decimals": write(R, '\t', ','),
    'tab': write(R, '\t', '.'),
    'quoted': write(R, ',', '.', true),
    "quoted ',' decimals, ',' fields": write(R, ',', ',', true),
    'spaces': R.map(r=> r.join('   ')).join('\n'),
    "spaces, ',' decimals": data.map(r=> ' ' + r[0] + ' ' + r[1].replace('.', ',')).join('\n'),
    "a header with units, a trailing ';', blank lines": 'Wavelength (nm);F(R) (a.u.);\n\n' + data.map(r=> r[0] + ';' + r[1].replace('.', ',') + ';').join('\n\n'),
  };
  for (const [what, text] of Object.entries(cases)){
    const t = readXY(textLines(text));
    assert.ok(t, what + ': not read');
    assert.deepEqual(t.x, want.x, what);
    assert.deepEqual(t.y, want.y, what);
  }
  assert.equal(readXY(textLines(cases["';' fields, ',' decimals"])).sep, ';');
  // Runs of three spaces: a tie of the two space separators, the runs of two first.
  assert.equal(readXY(textLines(cases['spaces'])).sep, '  ');
  assert.equal(readXY(textLines(cases["spaces, ',' decimals"])).sep, ' ');
});

test("DRS: a ',' is a decimal mark where another separator splits the fields, or splitting on it breaks the columns", ()=>{
  const one = (text, sep, x, y)=>{ const t = readXY(textLines(text)); assert.equal(t.sep, sep, text); assert.deepEqual([t.x, t.y], [x, y], text); };
  one('350,5;0,523\n351,5;0,529', ';', [350.5, 351.5], [0.523, 0.529]);
  one('350,5\t0,523\n351,5\t0,529', '\t', [350.5, 351.5], [0.523, 0.529]);
  one('350,5 0,523\n351,5 0,529', ' ', [350.5, 351.5], [0.523, 0.529]);
  one('350.5,0.523\n351.5,0.529', ',', [350.5, 351.5], [0.523, 0.529]);
  one('350, 0.5\n351, 0.6', ',', [350, 351], [0.5, 0.6]);   // a tie with the spaces: ',' first
  // Three columns are not a spectrum, and text is not one either.
  assert.equal(readXY(textLines('Sample,\nWavelength (nm),R%,F(R)\n250,10,0.5\n251,11,0.6\n')), null);
  assert.equal(readXY(textLines('hello\nworld\n')), null);
  assert.equal(readXY([]), null);
  // A row with an empty cell between its two numbers gives nothing, as to v483.
  one('Sample,\nWavelength (nm),F(R)\n250,,0.5\n251,0.6\n', ',', [251], [0.6]);
});

// The GC export's header and rows, as gc.js reads them.
const DATE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})\s*(AM|PM)$/i;
const head = f =>{ const lo = f.map(h=> h.toLowerCase()), date = lo.findIndex(h=> h.includes('injection date')), h2 = lo.findIndex(h=> /(^|[^a-z0-9])h2([^a-z0-9]|$)/.test(h) && h.includes('%mol'));
  return date >= 0 && h2 >= 0 && h2 !== date ? { date, h2 } : null; };
const gcRead = text =>{ const t = readTable(textLines(text), head, (r, c)=> DATE.test((r[c.date] || '').trim())); return t && { sep: t.sep, dates: t.rows.map(r=> r[t.cols.date]), h2: t.rows.map(r=> parseNum(r[t.cols.h2])) }; };

test('GC: the columns its header names, read the same in every dialect', ()=>{
  const ref = decodeText(new Uint8Array(gcCsv({ h2: [0.05, 0.12], o2: [0.02, 0.05], seed: 7 }))), R = rows(ref);
  const want = gcRead(ref);
  assert.equal(want.sep, ',');
  assert.equal(want.dates.length, 24);
  const cases = {
    'UTF-16 LE, its mark': decodeText(utf16(ref, false, true)),
    'UTF-16 BE': decodeText(utf16(ref, true, false)),
    "';' fields, ',' decimals": write(R, ';', ','),
    "tab, ',' decimals": write(R, '\t', ','),
    // BACKLOG "CSV fields in quotes": H2 read 0 and O2 took the next column (to v483).
    "',' fields, quoted ',' decimals": write(R, ',', ',', true),
    'a title line above the header': 'Run 12, photocatalysis\n' + ref,
    'aligned in columns': align(R),
    "aligned in columns, ',' decimals": align(R.map(r=> r.map(c=> c.replace(/^(-?\d+)\.(\d+)$/, '$1,$2')))),
    'aligned with tabs': R.map(r=> r.join('\t\t')).join('\n'),
  };
  for (const [what, text] of Object.entries(cases)){
    const t = gcRead(text);
    assert.ok(t, what + ': not read');
    assert.deepEqual(t.dates, want.dates, what);
    assert.deepEqual(t.h2, want.h2, what);
  }
  assert.equal(gcRead('Time,H2 [%Mol]\n1,0.5\n'), null, 'no injection date');
  assert.equal(gcRead(align(R)).sep, '  ');
  // Single spaces cut the header's names and the dates: not a GC table.
  assert.equal(gcRead(R.map(r=> r.join(' ')).join('\n')), null);
  // Aligned, a blank cell leaves no field: the O2 after it would read as H2. Not read.
  const blank = R.map(r=> r.slice()); blank[3][1] = '';
  assert.equal(gcRead(align(blank)), null);
  assert.equal(gcRead(write(blank, '\t', '.')).h2[2], NaN, 'under a tab the blank cell stays');
});

test("GC: ',' as both separator and decimal mark is not read; a column the header does not name reads as before", ()=>{
  const H = 'Injection date,H2 (B) [%Mol],O2 (A) [%Mol]\n';
  // 0,5089 | 0,2011 or 0 | 5089,0 | 2011...: to v483 H2 read 0 and O2 5089.
  assert.equal(gcRead(H + '10/20/2026 9:00:00 AM,0,5089,0,2011\n10/20/2026 9:30:00 AM,0,6100,0,2500\n'), null);
  assert.equal(gcRead(H + '10/20/2026 9:00:00 AM,0.5089,0.2011\n10/20/2026 9:30:00 AM,,0,2500\n'), null, 'one line is enough');
  // In quotes, or under ';', the ',' decimals read.
  assert.deepEqual(gcRead(H + '10/20/2026 9:00:00 AM,"0,5089","0,2011"\n').h2, [0.5089]);
  assert.deepEqual(gcRead(H.replace(/,/g, ';') + '10/20/2026 9:00:00 AM;0,5089;0,2011\n').h2, [0.5089]);
  // Wider than the header with no number cut in two, or with a trailing ',': read.
  assert.deepEqual(gcRead(H + '10/20/2026 9:00:00 AM,0.5089,0.2011,run 3\n10/20/2026 9:30:00 AM,0.61,0.25,\n').h2, [0.5089, 0.61]);
  assert.deepEqual(gcRead(H.replace(/,/g, ';') + '10/20/2026 9:00:00 AM;0,5089;0,2011;7;8\n').h2, [0.5089]);
});

test('readTable: the header function given every line and its own place, for a header of several lines (v539)', ()=>{
  // A header whose gas is named on a line under it, a cell to the right, as GC's alternative export.
  const text = 'No.\tTime\tAmount\n\t\t\tHydrogen\n1\t9:00\t50\n2\t9:30\t60\n';
  const seen = [];
  const head = (f, sep, rows, h)=>{
    seen.push([sep, h, rows.length]);
    if (f[1] !== 'Time') return null;
    const gas = rows[h + 1], shift = gas.length - f.length;
    return { t: 1, v: 2, gas: gas[2 + shift] };
  };
  const t = readTable(textLines(text), head, (r, c)=> /^\d+:\d\d$/.test(r[c.t] || ''));
  assert.equal(t.sep, '\t');
  assert.equal(t.cols.gas, 'Hydrogen');
  assert.deepEqual(t.rows.filter(r=> /:/.test(r[1])).map(r=> +r[t.cols.v]), [50, 60]);
  assert.ok(seen.some(([sep, h, n])=> sep === '\t' && h === 0 && n === 4), 'the lines and the header\'s place');
});

test('Figure: a table of columns in each dialect, its header or none, text columns, a title over it; names and units', ()=>{
  const read = t => readColumns(textLines(t));
  const cols = { n: 3, head: ['t (s)', 'a', 'b'], rows: [['1', '2.5', '3'], ['2', '3.5', '4']] };
  for (const [sep, dec] of [[',', '.'], [';', ','], ['\t', ','], ['\t', '.'], ['  ', ',']]){
    const t = read(`t (s)${sep}a${sep}b\n` + cols.rows.map(r=> r.map(c=> c.replace('.', dec)).join(sep)).join('\n'));
    assert.equal(t.sep, sep === '  ' ? '  ' : sep, `${JSON.stringify(sep)} and ${dec}`);
    assert.deepEqual(t.head, cols.head);
    assert.deepEqual(t.rows.map(r=> r.map(parseNum)), cols.rows.map(r=> r.map(Number)));
  }
  // No header; a title of one field over a header; a column of names; a short row padded.
  assert.equal(read('1;2\n3;4\n').head, null);
  assert.deepEqual(read('My run\nSample;Rate;sd\nP25;12,5;1\nCN;15\n'), { sep: ';', n: 3, head: ['Sample', 'Rate', 'sd'], titles: null, rows: [['P25', '12,5', '1'], ['CN', '15', '']] });
  // A line of series' titles over the header (v529): each over its group, blanks between.
  const tt = read('series 1,,,series 2,\nt,a,b,t,c\n1,2,3,1,5\n2,3,4,2,6\n');
  assert.deepEqual([tt.head, tt.titles], [['t', 'a', 'b', 't', 'c'], ['series 1', '', '', 'series 2', '']]);
  assert.deepEqual(read('"S1";;"S2";\nx;y;x;y\n1;2,5;1;3\n').titles, ['S1', '', 'S2', ''], 'in quotes, under ;');
  // None: no header under it; one title; a title on every column; a number; the first field blank.
  for (const t of ['series 1,,series 2\n1,2,3\n', 'My run,,\nt,a,b\n1,2,3\n', 'A,B,C\nt,a,b\n1,2,3\n', 'S1,,2\nt,a,b\n1,2,3\n', ',S1,,S2\nt,a,b,c\n1,2,3,4\n'])
    assert.equal(read(t).titles, null, JSON.stringify(t));
  assert.equal(read('no numbers here\nat all\n'), null);
  assert.deepEqual(['Wavelength (nm)', 'Abs [a.u.]', 'E / eV', 'Abs', '(nm)'].map(nameUnit),
    [{ name: 'Wavelength', unit: 'nm' }, { name: 'Abs', unit: 'a.u.' }, { name: 'E', unit: 'eV' }, { name: 'Abs', unit: '' }, { name: '(nm)', unit: '' }]);
});

/* v582: a row whose last cells are empty ('2,5,') is a row of the columns its fields reach, its
   last cell empty: to v581 the file was as wide as most rows are up to their last cell not empty,
   so 'x,a,b' over '1,5,7', '2,5,', '3,5,' read two columns, its first two lines taken for
   lines over the data (the header lost, the first row with it). A separator ending every line
   still adds no column. */
test('Figure: a last cell empty in the final rows is an empty cell, not a column missing (v582)', ()=>{
  const read = t => readColumns(textLines(t));
  assert.deepEqual(read('x,a,b\n1,5,7\n2,5,\n3,5,'), { sep: ',', n: 3, head: ['x', 'a', 'b'], titles: null, rows: [['1', '5', '7'], ['2', '5', ''], ['3', '5', '']] });
  assert.deepEqual(read('x;a;b\r\n1;5,5;\r\n2;6;\r\n3;7;8\r\n'), { sep: ';', n: 3, head: ['x', 'a', 'b'], titles: null, rows: [['1', '5,5', ''], ['2', '6', ''], ['3', '7', '8']] }, 'the first rows: neither lost nor taken for the header');
  assert.deepEqual(read('t\ty\tz\n1\t2\t\n2\t3\t\n3\t4\t\n4\t5\t9\n'), { sep: '\t', n: 3, head: ['t', 'y', 'z'], titles: null, rows: [['1', '2', ''], ['2', '3', ''], ['3', '4', ''], ['4', '5', '9']] });
  assert.deepEqual(read('x;y;\n1;2;\n3;4;\n'), { sep: ';', n: 2, head: ['x', 'y'], titles: null, rows: [['1', '2'], ['3', '4']] }, 'a separator ending every line: no column');
  assert.deepEqual(read('x,y\n1,2\n3,4,\n5,6\n'), { sep: ',', n: 2, head: ['x', 'y'], titles: null, rows: [['1', '2'], ['3', '4'], ['5', '6']] }, 'one line ending with it: none either');
});

test('series side by side: the roles by the names, the titles or by default; names, points, unequal lengths (v633)', ()=>{
  // The Cary's export of two: a name over each pair, the second shorter, its cells empty; the
  // parameters after the data no points. Its roles by a reading of the names (x the wavelength).
  const cary = 'S1,,S2,,\nWavelength (nm),%R,Wavelength (nm),%R,\n800,90,800,80,\n799,91,799,81,\n798,92,,,\n\nS1\nStart (nm),800.00\nY Mode,%R\n';
  const kind = s => /^wavelength/i.test(s) ? 'x' : /%r/i.test(s) ? 'y' : '';
  const T = readSeries(textLines(cary), undefined, kind);
  assert.deepEqual([T.sep, T.n, T.roles, T.titles], [',', 4, ['x', 'y', 'x', 'y'], ['S1', '', 'S2', '']]);
  assert.deepEqual(T.series.map(s=> [s.col, s.x, s.name, s.xs, s.ys]), [[1, 0, 'S1', [800, 799, 798], [90, 91, 92]], [3, 2, 'S2', [800, 799], [80, 81]]]);
  assert.deepEqual([T.series[0].rows[3], T.series[1].rows.slice(0, 4)], [['Start (nm)', '800.00'], [['800', '80'], ['799', '81'], ['', ''], ['', '']]], 'every row\'s two cells as they stand');
  // No reading of the names: by the titles (Custom's), the same here; none of them: by default.
  assert.deepEqual(readSeries(textLines(cary)).roles, ['x', 'y', 'x', 'y']);
  const plain = readSeries(textLines('t;a;b\n1;2,5;3\n2;3,5;4\n'));
  assert.deepEqual(plain.series.map(s=> [s.x, s.col, s.name, s.ys]), [[0, 1, 'a', [2.5, 3.5]], [0, 2, 'b', [3, 4]]]);
  // A reading that names no x, or no y: the titles' or the defaults' roles.
  assert.deepEqual(firstRoles(readColumns(textLines(cary)), ()=> 'y'), ['x', 'y', 'x', 'y']);
  assert.deepEqual(firstRoles(readColumns(textLines('a,b,c\n1,2,3\n')), s=> s === 'b' ? 'x' : ''), ['x', 'y', 'y']);
  // No x: the row number; a titled group of three: its title with the column's name.
  const rowx = readSeries(textLines('A,B\n5,6\n7,8\n'), undefined, s=> s === 'A' ? 'y' : s === 'B' ? 'x' : '');
  assert.deepEqual(rowx.series.map(s=> [s.x, s.col, s.xs, s.ys, s.rows]), [[-1, 0, [1, 2], [5, 7], [['1', '5'], ['2', '7']]]]);
  const g = readSeries(textLines('run 1,,,run 2,\nt,a,b,t,c\n1,2,3,1,5\n2,3,4,2,6\n'));
  assert.deepEqual(g.series.map(s=> [s.x, s.col, s.name]), [[0, 1, 'run 1 – a'], [0, 2, 'run 1 – b'], [3, 4, 'run 2']]);
  // The columns as numbers, by the format's reader; none: null.
  assert.deepEqual(columnNums(readColumns(textLines('x;y\n1;2,5\n'), textReader({ dec: '.' })), textReader({ dec: '.' })).map(c=> c.map(String)), [['1'], ['NaN']]);
  assert.equal(readSeries(textLines('no numbers\nhere\n')), null);
});
