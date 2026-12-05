/* The raw chromatograms read (gc-tcd-read.js readTcd, v615: out of the engine, gc-tcd.js), in
   Node, no browser; every file made up here. Soprane's _TCD.csv export writes the first
   chromatogram's time column and as many lines as the longest chromatogram has: past the first's
   end the time is wrong, the data right. Its time axis rebuilt by the rules agreed with the user:
   the step the median of the positive steps; the start the first 3 lines a step apart (a header
   before it unsaid, a line with a number left out, said); a time from 0 again, or zeros then
   from 0.2, to the end rebuilt, unsaid (the first chromatogram the shortest, the last line
   "0;;…", the extreme case of three chromatograms of 10 800 points); lines out of step, with no
   number for a time or empty, followed by 3 consistent lines, left out, said; a jump forward
   taken, a gap, said; a point no number or blank inside a column NaN, said; a column ending early
   unsaid; past 8 notes, a count; each refusal saying what and where. A file whose time steps
   regularly reads as it did to v614, to the bit, notes none; ',' and tab with '.' decimals too.
   The cases whose reading changed fail on v614 (DT_ROOT, its gc-tcd.js's readTcd under this
   file's name). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './helpers.mjs';

const { readTcd } = await import(pathToFileURL(path.join(ROOT, 'gc-tcd-read.js')).href);

/* ---- The files ----
   A chromatogram's points (made up: a baseline with a ripple), the time 0.2 s steps from 0 as
   the export writes them, and an export of chromatograms of `lens` points: the first's time
   for as many lines as the longest has, past its end `after(k)` on the k-th line after (from 0
   again by default); ';' with a decimal comma, each line ending with ';', CRLF ('.' decimals
   with `sep` ',' or tab). */
const value = (j, i)=> +(-3326.17 + 25*j + 4*Math.sin(i/9)).toFixed(2);
const grid = n => Array.from({ length: n }, (_, i)=> +(0.2*i).toFixed(1));
const comma = v => String(v).replace('.', ',');
function exportOf(lens, after = k => +(0.2*k).toFixed(1), { sep = ';', dec = comma } = {}){
  const F = lens[0], L = Math.max(...lens), out = [];
  for (let i = 0; i < L; i++) out.push([dec(i < F ? +(0.2*i).toFixed(1) : after(i - F)), ...lens.map((n, j)=> i < n ? dec(value(j, i)) : '')].join(sep) + sep);
  return out.join('\r\n') + '\r\n';
}
// What a file of those chromatograms reads as, every line taken.
const want = lens =>{ const L = Math.max(...lens); return { t: grid(L), cols: lens.map((n, j)=> Array.from({ length: L }, (_, i)=> i < n ? value(j, i) : NaN)) }; };
// A file's lines, some changed: `edit(lines)` the CRLF lines without the final empty one.
const edited = (text, edit)=>{ const l = text.split('\r\n').slice(0, -1); edit(l); return l.join('\r\n') + '\r\n'; };
// The rows a reading keeps of the made-up chromatograms, by their index.
const rowsOf = (lens, keep)=>{ const w = want(lens); return { t: keep.map(i=> w.t[i]), cols: w.cols.map(c=> keep.map(i=> c[i])) }; };
const range = (a, b)=> Array.from({ length: b - a }, (_, k)=> a + k);
/* A reading as wanted (`w`: its t and cols, and its notes where it has any), a refusal said as
   one first: a diff of whole chromatograms against a refusal is too large to make. */
function reads(d, w, what){
  assert.equal(d.error, undefined, what);
  assert.deepEqual(d, w, what);
}

/* ---- The export's own fault: its time rebuilt, unsaid ---- */
test('the first chromatogram the shortest: the time from 0 again past its end rebuilt, the last reliable time + n steps; nothing said', ()=>{
  const lens = [3638, 6900, 6900, 6899], d = readTcd(exportOf(lens));
  reads(d, want(lens), 'every line taken, at its time; the data as they are (to v614 refused: its time does not increase)');
  assert.equal(d.t[d.t.length - 1], 1379.8);
});

test('the last line "0;;…", the first chromatogram a point short: its time rebuilt, its blank the first\'s end; nothing said', ()=>{
  const lens = [6899, 6900, 6900], text = exportOf(lens);
  assert.match(text.split('\r\n').at(-2), /^0;;-[\d,]+;-[\d,]+;$/);
  const d = readTcd(text);
  reads(d, want(lens));
  assert.equal(d.t[6899], 1379.8);
});

test('the extreme case: three chromatograms of 10 800 points, the 3 900 lines past the first\'s end timed zeros then 0.2…559.8: rebuilt, nothing said', ()=>{
  const lens = [6900, 10800, 10800, 10800], after = k => k < 1101 ? 0 : +(0.2*(k - 1100)).toFixed(1), text = exportOf(lens, after);
  const tail = text.split('\r\n').slice(6900, -1).map(l=> l.split(';')[0]);
  assert.deepEqual([tail.length, tail.filter(x=> x === '0').length, tail.at(-1)], [3900, 1101, '559,8'], 'the file as described');
  const d = readTcd(text);
  reads(d, want(lens));
  assert.equal(d.t.at(-1), 2159.8);
});

test('many zero steps: the step the median of the positive ones only', ()=>{
  // (250 lines timed 0 after 50: the median of every step would be 0)
  const lens = [50, 300, 300];
  reads(readTcd(exportOf(lens, ()=> 0)), want(lens));
});

test('the first chromatogram the longest, a column of a few points (an injection stopped short), a column ending early: read as to v614, nothing said', ()=>{
  const lens = [6900, 6000, 6900, 5], d = readTcd(exportOf(lens, ()=> assert.fail('no line past the first\'s end')));
  assert.deepEqual(Object.keys(d), ['t', 'cols'], 'no notes');
  reads(d, want(lens));
});

test('"," and tab with "." decimals: read alike, the time from 0 again rebuilt', ()=>{
  const lens = [40, 60, 55];
  for (const sep of [',', '\t']) reads(readTcd(exportOf(lens, undefined, { sep, dec: String })), want(lens), JSON.stringify(sep));
  assert.deepEqual(readTcd('0,-7.5,12.25\n0.2,-7.25,12.5\n0.4,-7,12.75\n'), { t: [0, 0.2, 0.4], cols: [[-7.5, -7.25, -7], [12.25, 12.5, 12.75]] });
});

test('decimal comma, a trailing ";", a column ending early, one with a value alone, CRLF, a BOM and a header: the data as to v614; the blank before that value said', ()=>{
  const d = readTcd('0;-7,5;12,25;;\r\n0,2;-7,25;12,5;3;\r\n0,4;-7;12,75;;\r\n0,6;-6,75;;;\r\n');
  assert.deepEqual(d.t, [0, 0.2, 0.4, 0.6]);
  assert.equal(d.cols.length, 3, 'the column blank throughout but one value kept; the trailing one dropped');
  assert.deepEqual(d.cols[0], [-7.5, -7.25, -7, -6.75]);
  assert.deepEqual(d.cols[1], [12.25, 12.5, 12.75, NaN], 'a column ending early: NaN after its end');
  assert.deepEqual(d.cols[2], [NaN, 3, NaN, NaN]);
  assert.deepEqual(d.notes, ['column 4, line 1: blank: the point left out.'], 'its blank before its value said');
  assert.deepEqual(readTcd('﻿time\tA\n0\t1.5\n0.2\t2.5\n0.4\t3.5\n'), { t: [0, 0.2, 0.4], cols: [[1.5, 2.5, 3.5]] }, 'a header skipped, unsaid');
});

/* ---- Lines out of step, a jump, points no number: taken as the rules say, said ---- */
test('lines before the start with a number for a time left out, said (the step found all the same); a header unsaid', ()=>{
  const lens = [300, 300], text = 'time;A;B;\r\n7,4;1;2;\r\n3;1;2;\r\n' + exportOf(lens);
  reads(readTcd(text), { ...want(lens), notes: ['lines 2–3, their time out of step: left out.'] });
});

test('lines out of step, with no number for a time, or empty, followed by 3 consistent lines: left out (all their columns), said', ()=>{
  const lens = [400, 400, 380], text = edited(exportOf(lens), l=>{
    l[100] = l[100].replace(/^[^;]*/, '55,5'); l[101] = l[101].replace(/^[^;]*/, '56');     // two times out of step, the next on the grid
    l[200] = l[200].replace(/^[^;]*/, 'abc');                                               // a time no number
    l[250] = l[250].replace(/^[^;]*/, '');                                                  // a time blank
    l.splice(301, 0, '', ';;;');                                                            // two empty lines put in, the time going on
  });
  reads(readTcd(text), { ...rowsOf(lens, range(0, 400).filter(i=> ![100, 101, 200, 250].includes(i))),
    notes: ['lines 101–102, their time out of step: left out.', 'line 201, its time not a number: left out.', 'line 251, its time blank: left out.', 'lines 302–303, empty: left out.'] });
});

test('a jump forward of a whole number of steps followed by 3 consistent lines: taken, a gap in the time, said; where lines left out are the gap, only they are said', ()=>{
  const lens = [500, 500], text = edited(exportOf(lens), l=>{
    l.splice(150, 4);                                         // 30.0–30.6 s missing: from 29.8 to 30.8 s
    l[296] = l[296].replace(/^[^;]*/, 'x');                   // a line whose time is no number, then a jump of 3 steps from it
    l.splice(297, 2);
  });
  reads(readTcd(text), { ...rowsOf(lens, range(0, 500).filter(i=> !(i >= 150 && i < 154) && !(i >= 300 && i < 303))),
    notes: ['line 151, the time jumps from 29.8 to 30.8 s: a gap of 4 points in every chromatogram.',
      'line 297, its time not a number: left out.', 'line 298, the time jumps from 59.8 to 60.6 s: a gap of 3 points in every chromatogram.'] });
});

test('points no number or blank inside a column, a number after them: NaN, said, by column and lines; a column ending early, unsaid', ()=>{
  const lens = [300, 300, 300, 120], cell = (l, i, c, v)=>{ const x = l[i].split(';'); x[c] = v; l[i] = x.join(';'); };
  const text = edited(exportOf(lens), l=>{
    cell(l, 49, 2, 'abc'); cell(l, 79, 2, 'x'); cell(l, 80, 2, 'y');
    for (const i of [59, 60, 61]) cell(l, i, 1, '');
    cell(l, 69, 4, '1,2,3'); cell(l, 200, 4, 'end');
  });
  const w = want(lens);
  [[1, 49], [1, 79], [1, 80], [0, 59], [0, 60], [0, 61], [3, 69]].forEach(([j, i])=> w.cols[j][i] = NaN);
  reads(readTcd(text), { ...w, notes: ['column 3, line 50: "abc", not a number: the point left out.', 'column 2, lines 60–62: blank: the points left out.',
    'column 5, line 70: "1,2,3", not a number: the point left out.', 'column 3, lines 80–81: not numbers: the points left out.',
    'column 5, line 201: "end", not a number: the point left out.'] });
});

test('past 8 notes, 7 said and a count of the rest, from its first line', ()=>{
  const lens = [200, 200], blank = range(1, 11).map(k=> 10*k), text = edited(exportOf(lens), l=>{
    for (const i of blank){ const x = l[i].split(';'); x[1] = ''; l[i] = x.join(';'); }
    l[150] = l[150].replace(/^[^;]*/, '1e3');
  });
  const w = rowsOf(lens, range(0, 200).filter(i=> i !== 150));
  blank.forEach(i=> w.cols[0][i] = NaN);
  reads(readTcd(text), { ...w, notes: [...[11, 21, 31, 41, 51, 61, 71].map(n=> `column 2, line ${n}: blank: the point left out.`), 'further on, from line 81: 1 more line left out, 3 more points left out.'] });
});

test('line numbers past a thousand: their thousands apart', ()=>{
  const lens = [2000, 2000], text = edited(exportOf(lens), l=>{ for (const i of [1199, 1200, 1201]) l[i] = l[i].replace(/^[^;]*/, '0'); });
  reads(readTcd(text), { ...rowsOf(lens, range(0, 2000).filter(i=> i < 1199 || i > 1201)), notes: ['lines 1\u202f200–1\u202f202, their time out of step: left out.'] });
});

/* ---- Refused: what and where ---- */
test('refused, saying what and where: no text, empty, no number for a time, no regular time, no chromatogram', ()=>{
  assert.deepEqual(readTcd(null), { error: 'not a text.' });
  for (const t of ['', '\r\n \r\n', '﻿']) assert.deepEqual(readTcd(t), { error: 'the file is empty.' });
  assert.deepEqual(readTcd('a;b\nc;d\n;;\n'), { error: 'no numeric data: no line has a number in its first column, the time.' });
  assert.deepEqual(readTcd('head\n0;1;\n'), { error: 'no regular time: only line 2 has a number in its first column, the time.' });
  assert.deepEqual(readTcd('1;2;\r\n1;3;\r\n0;4;\r\n'), { error: 'no regular time: in the first column (lines 1–3) the time never increases from one line to the next.' });
  assert.deepEqual(readTcd('0;1,5\n0,2;2,5\n0;3,5\n'), { error: 'no regular time: no 3 lines in a row whose times, in the first column (lines 1–3), are a step apart (0.2 s, the median step).' });
  assert.deepEqual(readTcd('0;1,5\n0,2;2,5\n'), { error: 'no regular time: no 3 lines in a row whose times, in the first column (lines 1–2), are a step apart (0.2 s, the median step).' }, 'two lines: no 3 in a row');
  assert.deepEqual(readTcd('0\n0.2\n0.4\n'), { error: 'no chromatogram: only one column, the time.' });
  assert.deepEqual(readTcd('0;;\n0.2;;\n0.4;x;\n'), { error: 'no chromatogram: column 2, after the time, holds no number.' });
  assert.deepEqual(readTcd('0;;;x\n0.2;;;\n0.4;;;\n'), { error: 'no chromatogram: columns 2–4, after the time, hold no number.' });
});
