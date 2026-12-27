/* =========================================================
   GC-TCD: THE RAW CHROMATOGRAMS READ (v615; v616)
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
   2. The restart (v616), by its signature: on the line after the first chromatogram's last
      value (its last cell not blank), a time that does not go forward. From there to the end,
      the tail: the last reliable time + n·dt, unsaid, never searched for a way back (to v615 a
      first chromatogram shorter than half the longest had its restarted time climb back to the
      grid and the lines after it misread). The lines before it, the head, read as below.
   3. The start: the first 3 lines in a row whose times are a step apart (with a restart, a
      head too short for 3, a first chromatogram of 1 or 2 points: its first time). Before it, a
      line with no number for a time (a header) is skipped, unsaid; one with a number, left out,
      said.
   4. From there a line is expected at the last reliable time + dt: one that is, is reliable.
   5. A line that is not (its time another number, none, or the line empty) is anomalous: the
      first 3 lines in a row from it (before a restart) a step apart decide. On the grid (the
      last reliable time + a whole number of steps): they take over, the lines before them left
      out (all their columns), said, and a jump forward to it taken, a gap in t, said where the
      points missing are not the lines left out. Off the grid, a second time sequence the export
      is not known to write (v616): refused, naming its line. None to the file's end: its time
      and the rest's rebuilt as the tail's, unsaid.
   6. In a column, a point no number, or blank with a number after it: NaN, said; a column
      ending early (blank to the end: an injection stopped short), unsaid.
   7. Refused, saying what and where: no number in the first column, no 3 lines in a row a step
      apart, a second time sequence, no chromatogram (a column with no number dropped, as to
      v614).
   → { t, cols } (cols[j][i] NaN where no number), with `note`, what to check in one line (the
   words after the file's name, ALERTS-REVIEW.md R4, `Loaded, to check:`; v616: to v615 a note
   each, 8 at most) where there is any; or { error }. A file whose time steps regularly reads as
   it did to v614, to the bit.
========================================================= */
// What the alerts group the files of a note by, each's note its own (v643: alerts.js groupedLines).
export const NOTE_ISSUE = 'lines left out, gaps in the time or points left out';
const TOL = 0.01;       // two times match within this part of dt
const RUN = 3;          // lines in a row a step apart: the time regular there
const SHOWN = 3;        // the places of a kind the note names; past them, how many more

// A number as the note writes it, its whole part's thousands apart (a narrow no-break space).
function fmt(v){
  const [w, f] = String(v).split('.');
  return w.replace(/\B(?=(\d{3})+$)/g, '\u202f') + (f ? '.' + f : '');
}
const sec = v => fmt(+v.toPrecision(10));
const lines = (a, b)=> a === b ? `line ${fmt(a)}` : `lines ${fmt(a)}–${fmt(b)}`;
const span = (a, b)=> a === b ? fmt(a) : `${fmt(a)}–${fmt(b)}`;
const count = (n, w)=> `${fmt(n)} ${w}${n === 1 ? '' : 's'}`;
const places = (list, sep)=> list.length > SHOWN ? `${list.slice(0, SHOWN).join(sep)}${sep}and ${list.length - SHOWN} more` : list.join(sep);
// The runs of items 0…n−1 that are `on`, on consecutive lines: [first, last] each.
function runs(n, on, line){
  const out = [];
  for (let a = 0; a < n; a++){
    if (!on(a)) continue;
    let b = a;
    while (b + 1 < n && line(b + 1) === line(b) + 1 && on(b + 1)) b++;
    out.push([a, b]);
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
  // 2. The restart: the line after the first chromatogram's last value, its time not going forward.
  const r1 = rows.findLastIndex(r=> r.cells.length > 1 && r.cells[1].trim() !== '');
  const end = r1 >= 0 && r1 + 1 < rows.length && rows[r1 + 1].t <= rows[r1].t + tol ? r1 + 1 : rows.length;
  // (RUN lines from i on, before the restart, each a step after the one before)
  const regular = i =>{
    if (i + RUN > end) return false;
    for (let k = i + 1; k < i + RUN; k++) if (!on(rows[k].t, rows[k - 1].t + dt)) return false;
    return true;
  };

  // 3. The start.
  let start = rows.findIndex((_, i)=> regular(i));
  if (start < 0 && end < rows.length) start = rows.findIndex((r, i)=> i < end && Number.isFinite(r.t));
  if (start < 0) return { error: `no regular time: no ${RUN} lines in a row whose times, in the first column (${where}), are a step apart (${sec(dt)} s, the median step).` };
  const out = rows.slice(0, start).filter(r=> Number.isFinite(r.t)), gaps = [];
  // 4–5. Each line after it.
  const kept = [rows[start]], t = [rows[start].t];
  for (let i = start + 1; i < rows.length; i++){
    const T = t[t.length - 1];
    if (i < end && on(rows[i].t, T + dt)){ kept.push(rows[i]); t.push(rows[i].t); continue; }
    let j = i;
    while (j < end && !regular(j)) j++;
    if (j === end || i >= end){
      for (let k = i; k < rows.length; k++){ kept.push(rows[k]); t.push(+(T + (k - i + 1)*dt).toPrecision(12)); }
      break;
    }
    const m = Math.round((rows[j].t - T)/dt);
    if (!(m >= 1 && on(rows[j].t, T + m*dt))) return { error: `a second time sequence from line ${fmt(rows[j].line)} (${sec(rows[j].t)} s after ${sec(T)} s), not where the first chromatogram ends: an export this reader does not know.` };
    for (let k = i; k < j; k++) out.push(rows[k]);
    if (m > 1 && m - 1 !== j - i) gaps.push({ line: rows[j].line, n: m - 1 });
    kept.push(rows[j]); t.push(rows[j].t);
    i = j;
  }

  // 6. The chromatograms, a column each, and their points left out.
  const width = kept.reduce((w, r)=> Math.max(w, r.cells.length), 0), cols = [], bad = [];
  if (width < 2) return { error: 'no chromatogram: only one column, the time.' };
  for (let c = 1; c < width; c++){
    const cell = q => c < kept[q].cells.length ? kept[q].cells[c].trim() : '';
    const y = kept.map((_, q)=> num(cell(q))), last = y.findLastIndex(Number.isFinite);
    if (last < 0) continue;
    cols.push(y);
    const left = q => !Number.isFinite(y[q]) && (q < last || cell(q) !== '');
    const at = runs(y.length, left, q => kept[q].line);
    if (at.length) bad.push({ n: cols.length, col: c + 1, k: at.reduce((s, [a, b])=> s + b - a + 1, 0), at: at.map(([a, b])=> span(kept[a].line, kept[b].line)) });
  }
  if (!cols.length) return { error: `no chromatogram: ${width > 2 ? `columns 2–${fmt(width)}, after the time, hold` : 'column 2, after the time, holds'} no number.` };
  // What to check, in one line: the lines left out, the gaps, the points left out; each kind's first places.
  const k = bad.reduce((s, b)=> s + b.k, 0), parts = [
    out.length ? `${count(out.length, 'line')} left out (${places(runs(out.length, ()=> true, q => out[q].line).map(([a, b])=> span(out[a].line, out[b].line)), ', ')})` : '',
    gaps.length ? `${count(gaps.length, 'gap')} in the time (${places(gaps.map(g=> `line ${fmt(g.line)}, ${count(g.n, 'point')}`), '; ')})` : '',
    k ? `${count(k, 'point')} left out (${places(bad.map(b=> `chromatogram ${b.n} (column ${b.col}): ${b.k > 1 ? 'lines' : 'line'} ${places(b.at, ', ')}`), '; ')})` : ''].filter(Boolean);
  return parts.length ? { t, cols, note: parts.join(', ') + '.' } : { t, cols };
}
