/* =========================================================
   GC-TCD: THE RAW CHROMATOGRAMS READ (v615)
   A change here that changes the data a file already accepted reads as (its t or cols) must
   give gc-tcd.js a new ENGINE_ID, by hand: a project keeps each result under its file's bytes
   and the engine's id (gc-integ-model.js keyOf), not under the data read from them, and this
   file is outside the engine's hash (tests/golden/tcdengine.json: gc-tcd.js and
   gc-tcd.worker.js alone). Taken out of gc-tcd.js in v615, where to v614 readTcd refused a
   file whose time did not always increase.

   Soprane's <run>_TCD.csv: no header, the time (s, steps of 0.2 s from 0) then one column per
   injection, ';'-separated with a decimal comma, each line ending with ';', a column ending
   early with blanks; ','- or tab-separated with '.' decimals too. The export writes the FIRST
   chromatogram's time column and as many lines as the longest chromatogram has: where another
   is longer, the time of the lines past the first's end is wrong (from 0 again, or zeros
   first), their data right. The time is read by these rules (agreed with the user):
   1. The step dt: the median of the positive steps between consecutive numeric times, over the
      whole file (a fault in its first lines rejects no good file). Two times match within 1 %
      of dt.
   2. The start: the first 3 lines in a row whose times are a step apart. Before it, a line with
      no number for a time (a header) is skipped, unsaid; one with a number, left out, said.
   3. From there a line is expected at the last reliable time + dt: one that is, is reliable.
   4. A line that is not (its time another number, none, or the line empty) is anomalous. With
      no 3 consistent lines in a row from it to the file's end, its time and the rest's are
      rebuilt, the last reliable + n·dt, unsaid: the export's own fault (a time from 0 again
      always goes back, so it always ends here).
   5. Else the first 3 lines in a row on the grid (the last reliable time + a whole number of
      steps, then a step apart) take over, the lines before them left out (all their columns),
      said.
   6. A jump forward to that grid, a whole number of steps: taken, a gap in t, said where the
      points missing are not the lines left out.
   7. In a column, a point no number or blank, with a number after it: NaN, said; a column
      ending early (blank to the end: an injection stopped short), unsaid.
   8. Refused, saying what and where: no number in the first column, no 3 lines in a row a step
      apart, no chromatogram (a column with no number dropped, as to v614).
   → { t, cols } (cols[j][i] NaN where no number), with `notes`, the lines to check (each the
   words after the file's name, ALERTS-REVIEW.md R4, `Loaded, to check:`), where there are any;
   or { error }. A file whose time steps regularly reads as it did to v614, to the bit.
========================================================= */
const TOL = 0.01;       // two times match within this part of dt
const RUN = 3;          // lines in a row a step apart: the time regular there
const MAX_NOTES = 8;    // a file's notes said one by one; past the 7th, a count of the rest

// A number as the notes write it, its whole part's thousands apart (a narrow no-break space).
function fmt(v){
  const [w, f] = String(v).split('.');
  return w.replace(/\B(?=(\d{3})+$)/g, '\u202f') + (f ? '.' + f : '');
}
const sec = v => fmt(+v.toPrecision(10));
const lines = (a, b)=> a === b ? `line ${fmt(a)}` : `lines ${fmt(a)}–${fmt(b)}`;
const clip = s => s.length > 24 ? s.slice(0, 23) + '…' : s;
// A line left out, by its time (one line, several).
const OUT = { step: ['its time out of step', 'their time out of step'], text: ['its time not a number', 'their time not a number'],
  blank: ['its time blank', 'their time blank'], empty: ['empty', 'empty'] };
// What the notes past the 7th count.
const MORE = { line: ['line left out', 'lines left out'], point: ['point left out', 'points left out'], gap: ['gap in the time', 'gaps in the time'] };
function further(rest){
  const parts = Object.keys(MORE).map(u =>{ const n = rest.filter(x=> x.unit === u).reduce((s, x)=> s + x.n, 0); return n ? `${fmt(n)} more ${MORE[u][n > 1 ? 1 : 0]}` : ''; });
  return `further on, from line ${fmt(rest[0].line)}: ${parts.filter(Boolean).join(', ')}.`;
}
// The runs of items 0…n−1 of one kind (none: '') on consecutive lines: [first, last, kind] each.
function runs(n, kind, line){
  const out = [];
  for (let a = 0; a < n; a++){
    const k = kind(a);
    if (!k) continue;
    let b = a;
    while (b + 1 < n && line(b + 1) === line(b) + 1 && kind(b + 1) === k) b++;
    out.push([a, b, k]);
    a = b;
  }
  return out;
}

export function readTcd(text){
  if (typeof text !== 'string') return { error: 'not a text.' };
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const all = text.split(/\r\n|\n|\r/), filled = all.filter(l=> l.trim() !== '');
  if (!filled.length) return { error: 'the file is empty.' };
  const probe = filled.slice(0, 20).join('\n');
  const sep = probe.includes(';') ? ';' : probe.includes('\t') ? '\t' : ',';
  const comma = sep !== ',' && /(^|[;\t])\s*[-+]?\d+,\d/.test(probe);
  const num = s =>{
    s = s.trim();
    if (s === '') return NaN;
    if (comma) s = s.replace(',', '.');
    if (!/^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/.test(s)) return NaN;
    const v = Number(s);
    return Number.isFinite(v) ? v : NaN;
  };
  // Each line to the last with something in it: its number in the file, its cells, its time (NaN: none).
  const rows = all.map((l, k)=>{
    const cells = l.split(sep);
    if (cells.length > 1 && cells[cells.length - 1].trim() === '') cells.pop();
    return { line: k + 1, cells, t: num(cells[0]) };
  });
  const empty = r => !Number.isFinite(r.t) && r.cells.every(c=> c.trim() === '');
  while (rows.length && empty(rows[rows.length - 1])) rows.pop();

  // 1. The step.
  const timed = rows.filter(r=> Number.isFinite(r.t));
  if (!timed.length) return { error: 'no numeric data: no line has a number in its first column, the time.' };
  const where = lines(timed[0].line, timed[timed.length - 1].line), steps = [];
  for (let k = 1; k < timed.length; k++) if (timed[k].t > timed[k - 1].t) steps.push(timed[k].t - timed[k - 1].t);
  if (!steps.length) return { error: timed.length > 1 ? `no regular time: in the first column (${where}) the time never increases from one line to the next.` : `no regular time: only ${where} has a number in its first column, the time.` };
  steps.sort((a, b)=> a - b);
  const h = steps.length >> 1, dt = steps.length % 2 ? steps[h] : (steps[h - 1] + steps[h])/2, tol = TOL*dt;
  const on = (t, want)=> Math.abs(t - want) <= tol;
  // (RUN lines from i on, each a step after the one before)
  const regular = i =>{
    if (i + RUN > rows.length) return false;
    for (let k = i + 1; k < i + RUN; k++) if (!on(rows[k].t, rows[k - 1].t + dt)) return false;
    return true;
  };

  // 2. The start.
  const start = rows.findIndex((_, i)=> regular(i));
  if (start < 0) return { error: `no regular time: no ${RUN} lines in a row whose times, in the first column (${where}), are a step apart (${sec(dt)} s, the median step).` };
  const notes = [], out = rows.slice(0, start).filter(r=> Number.isFinite(r.t));
  // 3–6. Each line after it.
  const kept = [rows[start]], t = [rows[start].t];
  for (let i = start + 1; i < rows.length; i++){
    const T = t[t.length - 1];
    if (on(rows[i].t, T + dt)){ kept.push(rows[i]); t.push(rows[i].t); continue; }
    let j = i, m = 0;
    for (; j < rows.length; j++){ m = Math.round((rows[j].t - T)/dt); if (m >= 1 && on(rows[j].t, T + m*dt) && regular(j)) break; }
    if (j === rows.length){
      for (let k = i; k < rows.length; k++){ kept.push(rows[k]); t.push(+(T + (k - i + 1)*dt).toPrecision(12)); }
      break;
    }
    for (let k = i; k < j; k++) out.push(rows[k]);
    if (m > 1 && m - 1 !== j - i) notes.push({ line: rows[j].line, col: 0, unit: 'gap', n: 1,
      text: `line ${fmt(rows[j].line)}, the time jumps from ${sec(T)} to ${sec(rows[j].t)} s: a gap of ${m - 1} point${m > 2 ? 's' : ''} in every chromatogram.` });
    kept.push(rows[j]); t.push(rows[j].t);
    i = j;
  }
  const kindOf = r => Number.isFinite(r.t) ? 'step' : empty(r) ? 'empty' : r.cells[0].trim() ? 'text' : 'blank';
  for (const [a, b, k] of runs(out.length, q => kindOf(out[q]), q => out[q].line))
    notes.push({ line: out[a].line, col: 0, unit: 'line', n: b - a + 1, text: `${lines(out[a].line, out[b].line)}, ${OUT[k][a === b ? 0 : 1]}: left out.` });

  // 7. The chromatograms, a column each.
  const width = kept.reduce((w, r)=> Math.max(w, r.cells.length), 0), cols = [];
  if (width < 2) return { error: 'no chromatogram: only one column, the time.' };
  for (let c = 1; c < width; c++){
    const cell = q => c < kept[q].cells.length ? kept[q].cells[c].trim() : '';
    const y = kept.map((_, q)=> num(cell(q))), last = y.findLastIndex(Number.isFinite);
    if (last < 0) continue;
    cols.push(y);
    const what = q => Number.isFinite(y[q]) ? '' : cell(q) ? 'text' : q < last ? 'blank' : '';
    for (const [a, b, k] of runs(y.length, what, q => kept[q].line)) notes.push({ line: kept[a].line, col: c + 1, unit: 'point', n: b - a + 1,
      text: `column ${c + 1}, ${lines(kept[a].line, kept[b].line)}: ${k === 'blank' ? 'blank' : a < b ? 'not numbers' : `"${clip(cell(a))}", not a number`}: the point${a < b ? 's' : ''} left out.` });
  }
  if (!cols.length) return { error: `no chromatogram: ${width > 2 ? `columns 2–${fmt(width)}, after the time, hold` : 'column 2, after the time, holds'} no number.` };
  notes.sort((a, b)=> a.line - b.line || a.col - b.col);
  const said = notes.length > MAX_NOTES ? [...notes.slice(0, MAX_NOTES - 1).map(x=> x.text), further(notes.slice(MAX_NOTES - 1))] : notes.map(x=> x.text);
  return said.length ? { t, cols, notes: said } : { t, cols };
}
