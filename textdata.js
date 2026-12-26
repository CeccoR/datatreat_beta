/* =========================================================
   TEXT DATA
   Reading a table of text as instruments and spreadsheets write it, for every module
   that takes one (DRS, GC, Figure; XRPD's text files from v635, readBlock):
   - the bytes decoded: UTF-8 with or without its byte-order mark, UTF-16 LE or BE by its
     mark or, without one, by the NUL byte beside each character of ASCII text (as
     xrd-instr.js decodeXml finds an XML file's). Blob.text() decodes UTF-8 alone (Chromium
     honours a UTF-16 mark as well): a UTF-16 file without its mark, in every browser, read
     as characters with a NUL between them and was refused (to v489);
   - the lines, the blank ones left out, whatever ends them (\r\n, \n, \r);
   - each line's fields under a separator, ';', a tab, ',' or a run of spaces (of two or
     more first: a table aligned in columns): a field in double quotes is taken whole
     (RFC 4180: the separator inside it is text, "" a quote);
   - the separator of each file found from its lines: the one under which the most of
     them read as the module expects (DRS's standard format two columns of numbers, any
     other DRS file and GC the columns its header names), on a tie the first of ';',
     tab, ',', spaces. A ',' is a decimal mark wherever it is not the separator:
     '350,5;0,523' is two fields, and on ',' it would be three, which two columns of
     numbers are not; a GC line wider than its header, a number cut in two
     (0,5089,0,2011 under three names), is not read on ',' either. Under
     spaces a GC line has all its header's fields (a blank cell leaves none);
   - numbers with either decimal mark: '.' only ever is one (a ',' beside it groups the
     thousands, 1,234.5), and a ',' is one in a number without a '.' (0,523).
   To v489 DRS took ';' if its first two lines had one, else a tab, else ','; GC the first
   of ';', ',', tab in its header line, and took off the quotes at a field's ends but split
   on a separator inside them ("0,5089" in a ','-file); DRS read no quotes; neither read a
   run of spaces.
   What a module's Import Options set (v630, importopts-model.js): the encoding, the separator,
   the decimal mark and the lines skipped at the top, each Automatic by default (all of the
   above); textReader gives the reader of a format, readXY, readTable and readColumns take it.
   Several series side by side in one table (v633, Custom's reading shared): readSeries, below.
   No DOM here: the tests run it in Node.
========================================================= */

// The encoding of a text file's bytes.
export function textEncoding(b){
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return 'utf-8';
  if (b[0] === 0xff && b[1] === 0xfe) return 'utf-16le';
  if (b[0] === 0xfe && b[1] === 0xff) return 'utf-16be';
  // No mark: ASCII in UTF-16 has a NUL after each character (LE) or before it (BE), in
  // most pairs of bytes; UTF-8 text has none.
  const n = Math.min(b.length, 4096) >> 1;
  let even = 0, odd = 0;
  for (let i = 0; i < n; i++){ if (!b[2*i]) even++; if (!b[2*i + 1]) odd++; }
  if (odd > n/2 && even < n/8) return 'utf-16le';
  if (even > n/2 && odd < n/8) return 'utf-16be';
  return 'utf-8';
}
/* A file's text from its bytes, the mark of its encoding taken off: in `enc` where it is given
   (Import Options: utf-8, utf-16le, utf-16be, windows-1252), else in the one textEncoding finds;
   UTF-8 that is not valid UTF-8, as Windows-1252 (v630: an instrument's file written in the
   system's 8-bit code page, "Wellenlänge" or "µm" in it, was read with U+FFFD in their place). */
export function decodeText(bytes, enc = ''){
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), e = enc || textEncoding(b);
  if (enc || e !== 'utf-8') return new TextDecoder(e).decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch(err){ return new TextDecoder('windows-1252').decode(b); }
}
// The text with its first n lines made blank (Import Options' lines skipped): the lines after
// them keep their numbers, and textLines leaves the blank ones out.
export function skipLines(text, n){
  if (!(n > 0)) return text;
  const parts = text.split(/(\r\n|\r|\n)/);
  for (let i = 0; i < parts.length && i < 2*n; i += 2) parts[i] = '';
  return parts.join('');
}
export const textLines = text => text.split(/\r\n|\r|\n/).filter(l=> l.trim());

/* The separators tried, in the order a tie goes to. '  ' is a tab or a run of two spaces
   or more, as in a table aligned in columns, whose names and dates keep their single
   spaces ('Injection Date', '10/20/2026 9:00:00 AM'); ' ' is any run of spaces or tabs. */
export const SEPS = [';', '\t', ',', '  ', ' '];
const RUN = { '  ': /[ \t]{2,}|\t/y, ' ': /[ \t]+/y };
/* A line's fields under `sep`, each trimmed. A field that opens with a double quote runs
   to the quote that closes it, the separator inside it text and "" a quote; a quote at the
   end of a field without one is dropped, and a line whose quote never closes is split as
   it stands, a quote at either end of a field dropped (as utils.splitCSVLine did, to v491). */
export function splitFields(line, sep){
  const run = RUN[sep], s = run ? line.trim() : line, out = [];
  // Whether a separator starts at i; a run of spaces is gone past (lastIndex).
  const isSep = i => run ? (run.lastIndex = i, run.test(s)) : s[i] === sep;
  let f = '', q = false, quoted = false;
  const push = ()=>{ out.push(quoted ? f.trim() : f.trim().replace(/"$/, '')); f = ''; quoted = false; };
  for (let i = 0; i < s.length; i++){
    const c = s[i];
    if (q){ if (c !== '"') f += c; else if (s[i + 1] === '"'){ f += '"'; i++; } else q = false; }
    else if (c === '"' && !f.trim()){ q = quoted = true; f = ''; }
    else if (isSep(i)){ push(); if (run) i = run.lastIndex - 1; }
    else f += c;
  }
  if (q) return s.split(run ? new RegExp(run.source) : sep).map(x=> x.trim().replace(/^"|"$/g, ''));
  push();
  return out;
}
// A number with either decimal mark ('.' or ','), NaN for none. As parseFloat, what
// follows the number is not read ('350 nm' is 350).
const GROUPED = /^[+-]?\d{1,3}(,\d{3})+\.\d*([eE][+-]?\d+)?$/, NUM = /^[+-]?(\d+([.,]\d*)?|[.,]\d+)([eE][+-]?\d+)?$/;
export function parseNum(s){
  if (s == null) return NaN;
  s = String(s).trim();
  return parseFloat(GROUPED.test(s) ? s.replace(/,/g, '') : s.replace(',', '.'));
}
// A field that is a number and nothing else: what the separators are told apart by
// ('250 37,5' split on ',' gives '250 37', which parseNum would take for 250).
export const isNum = s => s != null && (NUM.test(s = String(s).trim()) || GROUPED.test(s));
/* The same with the decimal mark given (Import Options, v630): '.' or ','; the other mark then
   only ever groups the thousands (1,234.5 and 1.234,5; 1,234 is 1234 under '.'), and a number
   holding it otherwise is none ('0,5' under '.'). */
const DEC_NUM = { '.': /^[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?$/, ',': /^[+-]?(\d+(,\d*)?|,\d+)([eE][+-]?\d+)?$/ };
const DEC_GROUPED = { '.': /^[+-]?\d{1,3}(,\d{3})+(\.\d*)?([eE][+-]?\d+)?$/, ',': /^[+-]?\d{1,3}(\.\d{3})+(,\d*)?([eE][+-]?\d+)?$/ };
function parseDec(s, dec){
  if (s == null) return NaN;
  s = String(s).trim();
  const g = dec === '.' ? ',' : '.', t = DEC_GROUPED[dec].test(s) ? s.split(g).join('') : s;
  return t.includes(g) ? NaN : parseFloat(dec === ',' ? t.replace(',', '.') : t);
}
const isDec = (s, dec)=> s != null && (DEC_NUM[dec].test(s = String(s).trim()) || DEC_GROUPED[dec].test(s));

/* ---- A numeric field of the page (CLAUDE.md, v619: every one reads and shows so, through
   utils.js takeNum and numField) ----
   What is typed: a number with either decimal mark, '.' or ',', and no grouping ('1.234,5',
   '1,234.5' and '1 234' are none, where parseNum, for the files, takes a grouped one), an
   exponent allowed (1e-3); a whole number (whole) with no mark at all ('1.000' and '1,000'
   may mean a thousand). → the number (−0 is 0); null for a blank; undefined for anything
   else (Infinity, '0x10', '1e' included). */
export function fieldNum(s, whole = false){
  s = String(s ?? '').trim();
  if (!s) return null;
  if (!NUM.test(s) || (whole && /[.,]/.test(s))) return undefined;
  const v = parseFloat(s.replace(',', '.')) + 0;
  return Number.isFinite(v) && (!whole || Number.isInteger(v)) ? v : undefined;
}
/* A number as a field shows it, the app's one format: the shortest text that reads back as
   that number (String), '.' its decimal mark, no grouping, no zero added ('.2' typed shows
   0.2, '1,50' 1.5, '1e3' 1000; an exponent only where JavaScript writes one, under 1e-6 and
   from 1e21); none (null, NaN) an empty field. */
export const numText = v => Number.isFinite(v) ? String(v) : '';

/* ---- A text format (Import Options, v630: importopts-model.js) ----
   { enc, sep, dec, skip }: the encoding (decodeText), the separator (one of SEPS; ' ' a run of
   spaces, of two or more first: '  ' then ' '), the decimal mark ('.' or ','), the lines skipped
   at the top (skipLines); '' and 0 Automatic. Its reader: { seps (the separators tried), sep and
   dec (the format's, '' Automatic), parseNum, isNum, text(bytes) (decoded, its lines skipped) }.
   The Automatic one (AUTO) is the reading above, which every function here takes by default. */
export function textReader(fmt){
  const { enc = '', sep = '', dec = '', skip = 0 } = fmt || {};
  return {
    seps: !sep ? SEPS : sep === ' ' ? ['  ', ' '] : [sep], sep, dec,
    parseNum: dec ? s => parseDec(s, dec) : parseNum, isNum: dec ? s => isDec(s, dec) : isNum,
    text: bytes => skipLines(decodeText(bytes, enc), skip),
  };
}
export const AUTO = textReader();

/* The separator a file is written with: the one under which `fit(rows, sep)`, its lines
   split into fields, takes the most, on a tie the first of SEPS. `fit` gives { score,
   ...what it read } or null (none, or not this separator); `seps` those tried (a reader's).
   → { sep, rows, ...that } or null. */
function bestSep(lines, fit, seps = SEPS){
  let best = null;
  for (const sep of seps){
    const rows = lines.map(l=> splitFields(l, sep)), r = fit(rows, sep);
    if (r && r.score > 0 && (!best || r.score > best.score)) best = { sep, rows, ...r };
  }
  return best;
}

/* Two columns of numbers, x and y, under whatever lines come before them (a title, a
   header with units): how DRS reads its standard format. A line is data when its first
   two fields that are not empty are numbers; a separator under which a data line has a
   third is not the file's (three columns). Numbers there are fields that are nothing
   else (isNum), so that a ',' that is a decimal mark breaks the columns it is split on
   ('350,5 0,523' on ',': 350 | 5 0 | 523); with no line of those under any separator,
   any field parseNum reads (to v489 the only test). Each line gives its first two
   fields, as they stand (one empty: nothing).
   R: the reader (textReader) of the file's format, Automatic by default.
   → { sep, rows, x, y } or null. */
export function readXY(lines, R = AUTO){
  const fit = num => rows =>{
    let score = 0;
    for (const r of rows){
      const v = r.filter(c=> c !== '');
      if (!num(v[0]) || !num(v[1])) continue;
      if (v.length > 2) return null;
      score++;
    }
    return { score };
  };
  const t = bestSep(lines, fit(R.isNum), R.seps) || bestSep(lines, fit(s=> isFinite(R.parseNum(s))), R.seps);
  if (!t) return null;
  const x = [], y = [];
  for (const r of t.rows){ const a = R.parseNum(r[0]), b = R.parseNum(r[1]); if (isFinite(a) && isFinite(b)){ x.push(a); y.push(b); } }
  return x.length ? { sep: t.sep, rows: t.rows, x, y } : null;
}

// A line's fields up to the last that is not empty (a trailing separator adds none).
export const width = r =>{ let n = r.length; while (n && r[n - 1] === '') n--; return n; };
// Whether a line is a row of n columns: n fields or more, none past the n-th but empty
// cells (v582: '2,5,' is a row of three as well as of two, its last cell empty).
const fits = (r, n)=> width(r) <= n && n <= r.length;
/* The width most of `rows` have, on a tie the wider: of the widths they reach (width), the
   one the most of them are rows of (fits). A line whose last fields are empty counts for the
   wider widths its fields reach too (v582: '1,5,7' over '2,5,' and '3,5,' is three columns;
   to v581 the most common width alone, two, the first line then no row), but a width no line
   reaches past its empty cells is none: a separator ending every line adds no column. 0 for
   no rows. */
export function commonWidth(rows){
  let n = 0, most = 0;
  for (const w of new Set(rows.map(width))){
    const k = rows.filter(r=> fits(r, w)).length;
    if (k > most || (k === most && w > n)){ n = w; most = k; }
  }
  return n;
}
// A whole number, then digits: the halves of a number its decimal ',' cut in two.
const cut = (a, b)=> /^[+-]?\d+$/.test(a) && /^\d+([eE][+-]?\d+)?$/.test(b || '');
/* A table under a header the module knows: `head(fields, sep)` gives the columns a line
   names (null for any other line), `isRow(fields, cols)` whether a line under it is data.
   Under each separator the first line `head` takes is the header, and the separator under
   which the most lines below it are data is the file's. Not ',' when a data line is wider
   than the header with a number cut in two: the ',' is the decimal mark too, and which
   fields go together cannot be told ('0,0,2011' is 0,0 | 2011 or 0 | 0,2011), so the file
   is not read (to v489 GC read the halves as values: 0,5089 gave 0 and the next gas 5089).
   A line wider than its header with no number cut (a column it does not name) reads as
   it did. Not a run of spaces when a data line has other than the header's fields: a
   cell left blank leaves none there, and the cells after it would slip into its column.
   The header's fields are its columns, unless `head` says how many it names (cols.n: DRS,
   whose names a run of single spaces splits, 'Wavelength (nm) R (%)' two columns in four
   fields; GC gives none, and reads as it did to v509). `head` is given the lines' fields
   and the line's place too (rows, h), for a header of several lines (GC's alternative
   export, v539: its gases named on a line under it). R: the reader of the file's format (its
   separators; under a decimal '.' a ',' never cuts a number).
   → { sep, cols, rows (those lines) } or null. */
export function readTable(lines, head, isRow, R = AUTO){
  return bestSep(lines, (rows, sep)=>{
    for (let h = 0; h < rows.length; h++){
      const cols = head(rows[h], sep, rows, h);
      if (!cols) continue;
      const n = cols.n || width(rows[h]), body = rows.slice(h + 1), data = body.filter(r=> isRow(r, cols));
      if (sep === ',' && R.dec !== '.' && data.some(r=> width(r) > n && r.some((c, i)=> cut(c, r[i + 1])))) return null;
      if (sep[0] === ' ' && data.some(r=> r.length !== (cols.n || rows[h].length))) return null;
      return { score: data.length, cols, rows: body };
    }
    return null;
  }, R.seps);
}

/* A table of columns, as the Figure module reads any file: under whatever lines come
   before it (a title), a header naming the columns or none, then rows of fields, some of
   them numbers (a column of names, as a bar chart's categories, is read as text). The
   separator is the one under which the rows of the file's usual width (commonWidth: the
   most common among the lines holding a number, a line ending in empty cells a row of the
   wider widths its fields reach too; on a tie the wider) hold the most numbers, on a tie
   the first of SEPS: '350,5;0,523' holds two under ';' and under ',' two as well, 350 and
   523, so ';' (first); a field that is two numbers with a ';', a tab or spaces between
   them is a line read under the wrong separator, no row ('5;0' under ','). The data are
   the lines from the first such row on that hold a number; the header, the line just
   before them, if it is not all numbers and names two columns at least (a title of one
   field over them is none). Over a header, a line of the series' titles (v529): its first
   field one, two of them at least, none a number, and a blank between some (a title over
   each group of columns: "series 1",,,"series 2" over x,y,y,x,y), as Origin and the
   spreadsheets write several series side by side.
   → { sep, n (columns), head (the header's fields, or null), titles (that line's fields,
   or null), rows (the data's fields, each n long) } or null. R: the reader of its format.
   */
const TWO = /^[+-]?[\d.,]+(e[+-]?\d+)?(;|\t| +)[+-]?[\d.,]+/i;
export function readColumns(lines, R = AUTO){
  const isN = R.isNum, t = bestSep(lines, rows =>{
    const ok = rows.map(r=> r.some(isN) && !r.some(c=> TWO.test(c))), n = commonWidth(rows.filter((_, i)=> ok[i]));
    if (!n) return null;
    let score = 0, first = -1;
    rows.forEach((r, i)=>{ if (ok[i] && fits(r, n)){ score += r.filter(isN).length; if (first < 0) first = i; } });
    return { score, n, first, ok };
  }, R.seps);
  if (!t) return null;
  const { n, first, ok } = t, pad = r => Array.from({ length: n }, (_, c)=> r[c] == null ? '' : r[c]);
  const h = first > 0 ? t.rows[first - 1] : null;
  const head = h && width(h) <= n && width(h) >= Math.min(n, 2) && h.some(c=> c !== '' && !isN(c)) ? pad(h) : null;
  const rows = t.rows.slice(first).filter((r, i)=> ok[first + i]).map(pad);
  const tl = head && first > 1 ? t.rows[first - 2] : null, named = tl ? tl.slice(0, n).filter(c=> c !== '') : [];
  const titles = tl && width(tl) <= n && tl[0] !== '' && named.length >= 2 && named.length < n && !named.some(isN) ? pad(tl) : null;
  return { sep: t.sep, n, head, titles, rows };
}
/* A column's name as a header writes it, and its unit: 'Wavelength (nm)', 'Wavelength
   [nm]' and 'Wavelength / nm' are Wavelength in nm; a name with none, its unit ''. */
export function nameUnit(s){
  s = String(s == null ? '' : s).trim();
  const m = /^(.*?)\s*(?:\(([^()]*)\)|\[([^[\]]*)\])$/.exec(s) || /^(.+?)\s+\/\s+(\S.*)$/.exec(s);
  if (!m || !m[1].trim()) return { name: s, unit: '' };
  return { name: m[1].trim(), unit: (m[2] ?? m[3] ?? '').trim() };
}

/* ---- SERIES SIDE BY SIDE (Custom's, v529; shared from v633) ----
   A table readColumns reads holds one series or several side by side: Origin's and the
   spreadsheets' tables, an instrument's export of several samples (the Cary's: each sample's
   name over its pair of columns), DataTreat's own exports of several samples. Each series is a
   y column read against an x column, by the columns' roles: 'x', 'y', 'ex' (an error of x), 'ey'
   (an error of y) or '' (not read). Each y belongs to the x before it (none: the row number is
   its x), each error of y to the y before it, each error of x to the x before it; one error at
   most a column. Custom sets the roles by hand (fig-model.js: its Data table), DRS reads its
   files of several samples so (tauc-model.js); any module may: readSeries does it all, from a
   file's lines to its series' points. */
// The roles by default: the first column the x, the others y.
export const defRoles = n => Array.from({ length: n }, (_, i)=> i ? 'y' : 'x');
/* Roles made to hold: an error with no column of its own before it, or one past the first
   of its column, a y. */
export function fixRoles(r){
  const out = r.slice();
  let hasX = false, hasY = false, exUsed = false, eyUsed = false;
  out.forEach((v, i)=>{
    if (v === 'x'){ hasX = true; exUsed = false; }
    else if (v === 'y'){ hasY = true; eyUsed = false; }
    else if (v === 'ey'){ if (!hasY || eyUsed){ out[i] = 'y'; hasY = true; eyUsed = false; } else eyUsed = true; }
    else if (v === 'ex'){ if (!hasX || exUsed){ out[i] = 'y'; hasY = true; eyUsed = false; } else exUsed = true; }
  });
  return out;
}
/* The series of some roles, one a y: its column (col), its x's (x; -1: the row number) and its
   errors' (ey, ex; -1: none). (an x's error is its own wherever it stands after it, before the
   next x) */
export function seriesCols(roles){
  const out = [], exOf = new Map();
  let x = -1, last = null;
  roles.forEach((v, i)=>{
    if (v === 'x') x = i;
    else if (v === 'ex'){ if (x >= 0) exOf.set(x, i); }
    else if (v === 'y') out.push(last = { col: i, x, ey: -1 });
    else if (v === 'ey' && last) last.ey = i;
  });
  return out.map(s=> ({ ...s, ex: exOf.has(s.x) ? exOf.get(s.x) : -1 }));
}
/* A table's first roles (t: readColumns'): where `kind`, a module's reading of a column's name
   ('x', 'y' or '': DRS's wavelength, and F(R) or a reflectance), names an x and a y in its
   header, each column as it names it; else, with a line of series' titles over its header, each
   title opening a group, its first column the x and the others, up to the next title, its y
   ("series 1",,,"series 2": x y y x); else the defaults. */
export function firstRoles(t, kind){
  const k = kind && t.head ? t.head.map(s=> kind(s) || '') : [];
  if (k.includes('x') && k.includes('y')) return k;
  return t.titles ? fixRoles(t.titles.map(v=> v !== '' ? 'x' : 'y')) : defRoles(t.n);
}
/* A column's name from the titles: its group's title, with the column's own name (its
   header's, nameUnit) when the group has several columns past its x ('' with no titles). */
export function titleName(t, c){
  if (!t.titles) return '';
  let g = c;
  while (g >= 0 && t.titles[g] === '') g--;
  if (g < 0) return '';
  let end = g + 1;
  while (end < t.n && t.titles[end] === '') end++;
  const h = t.head && t.head[c] ? nameUnit(t.head[c]).name : '';
  return end - g > 2 ? `${t.titles[g]} – ${h || 'column ' + (c + 1)}` : t.titles[g];
}
// A table's columns as numbers, each cell as the reader R's parseNum reads it (NaN: none).
export const columnNums = (t, R = AUTO)=> Array.from({ length: t.n }, (_, c)=> t.rows.map(r=> R.parseNum(r[c])));
/* A file's series side by side, from its lines (textLines'): its table (readColumns, the reader
   R of its format), its roles (firstRoles, `kind` the module's reading of a column's name; none:
   the titles', else the defaults), and each series (seriesCols): its columns, its name (its
   title, titleName; else its header's name; else '') and its points, the rows whose x and y both
   read as numbers (`xs`, `ys`; the row number its x where it has none), with every row's two
   cells as they stand (`rows`: a module that says what it left out reads them), and its error's
   at each point where it has one (`es`, v635: NaN where its cell is none). Columns of unequal
   lengths are read as such: a series ends where its cells do (a trailing empty cell, a shorter
   column's, is none). rolesOf(t, roles), where given, the roles a module takes of the table and
   of those found (v635: XRPD's and EPR's, a column Import Options set, a .xye's esd, an index).
   → { sep, n, head, titles, roles, series: [{ col, x, ey, ex, name, rows, xs, ys, es? }] } or
   null (no table). */
export function readSeries(lines, R = AUTO, kind, rolesOf){
  const t = readColumns(lines, R);
  if (!t) return null;
  const first = firstRoles(t, kind), roles = rolesOf ? rolesOf(t, first) : first, nums = columnNums(t, R);
  const series = seriesCols(roles).map(s=>{
    const xs = [], ys = [], es = [], X = s.x >= 0 ? nums[s.x] : null, Y = nums[s.col], E = s.ey >= 0 ? nums[s.ey] : null;
    Y.forEach((y, i)=>{ const x = X ? X[i] : i + 1; if (Number.isFinite(x) && Number.isFinite(y)){ xs.push(x); ys.push(y); if (E) es.push(E[i]); } });
    return { ...s, name: titleName(t, s.col) || (t.head ? nameUnit(t.head[s.col]).name : ''),
      rows: t.rows.map((r, i)=> [s.x >= 0 ? r[s.x] : String(i + 1), r[s.col]]), xs, ys, ...(E ? { es } : {}) };
  });
  return { sep: t.sep, n: t.n, head: t.head, titles: t.titles, roles, series };
}

/* A block of numbers (v635: how XRPD and EPR read a text file, a pattern or a spectrum): the
   longest run of lines in a row whose first `need` fields are numbers and nothing else (isNum),
   under the separator that gives the longest, on a tie the first of the reader's (a ',' that is
   a decimal mark breaks the numbers it splits: '10,5 123' on ',' is 10 | 5 123). A line between
   two of them whose first fields hold a number and something else ('10.04 -', '10.04 NaN') is
   in the block, for the module to leave out and say; any other line ends it. The line just
   before it is the columns' header where it names two at least, holds no number and is no
   setting ('Anode: Cu', 'X=1'), a comment's marks before it left out ('# 2Theta Intensity';
   under a run of spaces, its names split at single spaces where the run gives fewer fields than
   the data have: '2Theta Intensity' over columns aligned by several). The lines above the block,
   as they are, the header's too (the file's own: an instrument's settings, keyValues).
   R: the reader of the file's format.
   → { sep, rows (the block's fields), head (the header's fields, or null), top (lines), body (the
   header's line, its marks left out, and the block's: readSeries reads its series from them) }
   or null */
export function readBlock(lines, need = 2, R = AUTO){
  const t = bestSep(lines, rows =>{
    let best = 0, at = -1, end = -1, start = -1, n = 0;
    rows.forEach((r, i)=>{
      const first = r.length >= need ? r.slice(0, need) : [];
      if (!first.some(R.isNum)){ start = -1; n = 0; return; }
      if (!first.every(R.isNum)) return;
      if (start < 0) start = i;
      if (++n > best){ best = n; at = start; end = i; }
    });
    return best ? { score: best, at, end } : null;
  }, R.seps);
  if (!t) return null;
  const rows = t.rows.slice(t.at, t.end + 1), l = t.at > 0 ? lines[t.at - 1].replace(/^[\s#;%!*]+/, '') : '';
  let h = l && !/=|:\s/.test(l) ? splitFields(l, t.sep) : null;
  if (h && t.sep === '  ' && width(h) < width(rows[0])) h = splitFields(l, ' ');
  const head = h && width(h) >= 2 && !h.some(R.isNum) ? h : null;
  return { sep: t.sep, rows, head, top: lines.slice(0, t.at), body: [...(head ? [l] : []), ...lines.slice(t.at, t.end + 1)] };
}
/* The settings a file's header writes, a name and its value a line (keyValues): 'K-Alpha1
   wavelength,1.540598', '_WL1=1.540600', '*HW_XG_WAVE_LENGTH_ALPHA1 "1.540593"', '# Frequency:
   9.43 GHz', 'MWFQ 9.4e9'; a comment's marks before the name (# ; % ! *) left out, the value's
   quotes and a separator after it too. The name, lower case, its words joined by '_' (key: 'K-Alpha1
   wavelength' is k_alpha1_wavelength), for a module to match its own. A line of one word (a title)
   or in brackets ('[Scan points]', a section's) gives none. → [{ key, value }] */
export function keyValues(lines){
  const out = [];
  for (const l of lines){
    const s = l.replace(/^[\s#;%!*]+/, '').trim(), m = !/^\[.*\]$/.test(s) && (/^([^=:,;\t]+?)\s*[=:,;\t]\s*(.+)$/.exec(s) || /^(\S+)\s+(.+)$/.exec(s));
    const key = m ? m[1].toLowerCase().split(/[^a-z0-9α-ω]+/).filter(Boolean).join('_') : '';
    const value = m ? m[2].replace(/[,;\s]+$/, '').replace(/^(["'])(.*)\1$/, '$2').trim() : '';
    if (key && value) out.push({ key, value });
  }
  return out;
}
