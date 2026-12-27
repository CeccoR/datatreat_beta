/* =========================================================
   XRPD — the host's words and markup that need no page (xrd.js puts them in the standard's
   two windows and the alerts under the drop zone; tests/xrdmodel.test.mjs reads them in
   Node): a standard's window, the standard's file in it, the alerts of a file dropped
   there, of a drop on the samples' zone, of the files in the list and of a project
   restored. Taken out of v562's xrd.js as they were: the same markup to the byte.
   What they need from the page is handed in, u = { esc, X_SVG, fileAlertHtml, fileLine }
   (utils.js's: xrd.js HU).
========================================================= */
import { heldLine, lineItem, fileLine } from './alerts.js';
import { scanOf } from './xrd-model.js';

/* ---- The instrumental standard's windows ---- */
// The files the file choosers offer (index.html's samples' too): XRDML, and text (v635, xrd-text.js).
const ACCEPT = '.xrdml,.xml,.xy,.xye,.txt,.csv,.dat,.asc,.uxd,.ras';
// A window (its id, its title, its instructions): a head with its ×, what is under it
// scrolling (the instructions, the drop zone of the one file, the alerts, the file, the
// body its card's panel is built in).
export const stdModalHtml = (id, title, info, u)=> `
    <div class="xrd-std-box" role="dialog" aria-modal="true" aria-labelledby="${id}Title" tabindex="-1">
      <div class="xrd-std-head">
        <h3 class="txt-head" id="${id}Title">${title}<button type="button" class="instr-info" aria-label="Toggle instructions" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="11" x2="12" y2="16"/><circle cx="12" cy="7.5" r="0.6" fill="currentColor" stroke="none"/></svg></button></h3>
        <button type="button" class="an-ic xrd-std-x" title="Close" aria-label="Close">${u.X_SVG(15)}</button>
      </div>
      <div class="xrd-std-scroll">
        <div class="instr-block xrd-std-instr" style="display:none">${info}</div>
        <div class="dropzone xrd-std-dz" id="${id}Dz">
          <div class="dz-icon">⤒</div>
          <div class="dz-title">Drag here the standard's file, or click to select it.</div>
          <div class="txt-meta">.xrdml, .xml, or text: .xy, .xye, .csv, .txt… · one file: it replaces the one loaded</div>
          <input type="file" id="${id}Files" accept="${ACCEPT}" style="display:none">
        </div>
        <div class="xrd-std-alerts"></div>
        <div class="xrd-std-file"></div>
        <div class="xrd-std-body"></div>
      </div>
    </div>`;
// The standard's file in both windows: its whole name (the plot under it has no
// caption: it is the one file), and × to take it away; a menu of that × (v585: utils.js STD_ROWS).
export const stdFileHtml = (stdFile, u)=> stdFile
  ? `<div class="xrd-std-row" tabindex="-1" aria-haspopup="menu"><span class="txt-mini">Standard</span><span class="xrd-std-name">${u.esc(stdFile.name)}</span><button type="button" class="peak-del is-danger idle-dim" data-std-del title="Remove the standard">${u.X_SVG(13)}</button></div>` : '';
/* What the reading of the standard's file said (alerts.js notes, v573: worked out from the
   standard in its windows, each until its box's × marks it seen; to v572 the words of the
   drop, gone at the next undo or restore): of a file of several scans, the one taken (its
   `scan`, the first that could be read), the others not used, an info (v567: to v566
   warnings of their own); its scan's notes, to check or how it was read (isReadNote), from
   the scans its bytes were read into (`scans(f)`, xrd-model.js keptScans). What a project
   opened found in it is said with the samples' (fileNotes). */
export function stdNotes(std, scans, u){
  const sc = std && scans(std);
  if (!sc) return [];
  const k = Number.isInteger(std.scan) && std.scan >= 0 ? std.scan : 0, name = std.src || std.name;
  return [...(sc.length > 1 ? [{ what: 'read', line: u.esc(`${name}: ${sc.length} scans: the standard is ${k ? `scan ${k+1}, the first that could be read` : 'the first'}; the others are not used.`), files: [std] }] : []),
    ...(sc[k] && sc[k].notes || []).map(t=> ({ what: isReadNote(t) ? 'read' : 'check', line: u.esc(u.fileLine(std.name, t)), files: [std] }))];
}
// A drop of several files on a window: the first the standard, the others not used (an info
// of the drop's, its box's first line, before the standard's notes: until the next drop, the
// standard removed or a state put back; v574: to v573 after them). '' for one.
export const stdDropLine = (n, name, u)=> n > 1 ? u.esc(`${n} files dropped: the first, ${name}, is the standard; the others are not used.`) : '';

/* ---- The alerts under the samples' drop zone (utils.js FILE ALERTS) ---- */
// A file of several scans: each a pattern (k of them in the list, of n).
export const scansNote = (name, n, k)=> `${name}: ${n} scans, ${k === n ? '' : k + ' of them loaded, '}each a pattern of its own.`;
/* Whether a note of a file loaded (xrd-instr.js readScan's, a file's scans) says how it was
   read, the normal case's choice, nothing to check: a file of several scans, counts over
   unequal times read as counts per second, a time per point estimated from the noise, a text
   file's columns and unit (v635, xrd-text.js). The others (a scan not read, points left out,
   factors or times missing) are to check. */
export const isReadNote = t => /: \d+ scans, |(^|: )counts over unequal counting times|with no counting time: .* estimated from the noise|(^|: )read as text: /.test(t);
/* A drop's alerts (its files refused, items: alerts.js lineItem, "{file}: {what}."; those
   already loaded, their names escaped): the files refused, those already loaded (v567: to v566
   every caveat in one warning, "Loaded, with a caveat:"; what the reading of the files loaded
   said, fileNotes, v572). */
export const dropAlerts = (invalid, already, u)=> ({
  load: u.fileAlertHtml('bad', invalid, 'xrd-dismiss-invalid'),
  upload: u.fileAlertHtml('dup', already, 'xrd-dismiss-upload') });
/* What a project opened found in a pattern, to check, or '': no file kept, or bytes its scan
   cannot be read from (`scans(f)`, xrd-model.js keptScans, scanOf: why, the reader's or a throw's,
   alerts.js thrownWhy), its data those the project holds (U8, as every module says it: v589, to
   v588 a scan of bytes that did not read said as a drop's, "scan 1 not read: …", its data
   unsaid); read again from its bytes (xrd-model.js readAgain), nothing to say. */
export function openedNote(f, scans){
  if (!(f.rawBytes instanceof Uint8Array)) return heldLine(null);
  const sc = scans(f), own = sc && scanOf(sc, f);
  return own && own.error ? heldLine(own.error) : '';
}
/* What the reading of the files said (alerts.js notes, v572: worked out from the patterns in
   the list, each until its box's ×; to v571 the drop's words and the restore's, gone at the
   next undo and left when their file was removed): of each file, from the scans its bytes
   were read into (`scans(f)`, xrd-model.js keptScans), how many it holds, among them the
   patterns in the list, and those not read (about all its patterns) but a pattern's own, which
   a project opened holds (openedNote); of each pattern, its scan's notes, to check or how it
   was read (isReadNote), and what a project opened found in it (openedNote), the standard's
   (`std`) too. Each an item (alerts.js lineItem, v643), its box grouping the files said alike: a
   file's scans, and those not read, by their issue, each its counts (the scan's notes by their
   words). */
export function fileNotes(all, std, scans){
  const out = [], done = new Set(), opened = p =>{ const o = openedNote(p, scans); if (o) out.push({ what: 'opened', ...lineItem(p.label || p.name, o), files: [p] }); };
  for (const p of all){
    const sc = scans(p);
    if (sc && !done.has(p.rawBytes)){
      done.add(p.rawBytes);
      const pats = all.filter(q=> q.rawBytes === p.rawBytes), name = p.src || p.name, held = new Set(pats.map(q=> scanOf(sc, q)));
      if (sc.length > 1) out.push({ what: 'read', ...lineItem(name, 'several scans, each a pattern of its own', { line: scansNote(name, sc.length, pats.length), detail: `${sc.length} scans${pats.length === sc.length ? '' : `, ${pats.length} of them loaded`}` }), files: pats });
      sc.forEach((x, k)=>{ if (x.error && !held.has(x)) out.push({ what: 'check', ...lineItem(name, `scans not read: ${x.error}`, { line: fileLine(name, `scan ${k+1} not read: ${x.error}`), detail: `scan ${k+1}`, of: 'scans' }), files: pats }); });
    }
    const own = sc && scanOf(sc, p);
    for (const t of own && own.notes || []) out.push({ what: isReadNote(t) ? 'read' : 'check', ...lineItem(p.name, t), files: [p] });
    opened(p);
  }
  if (std) opened(std);
  return out;
}
/* The Rietveld results an Import Options change cleared (v635: xrd-model.js withoutResults, refined
   on a reading those options change), in the box Opened, to check: the patterns', the standard's,
   an item each (alerts.js lineItem, v643: grouped; to v638 one line). */
export function clearedLines(ch){
  const why = 'refined on a reading the import options changed (undo brings them back)', one = (item, of)=> lineItem(item, `Rietveld results cleared: ${why}`, { line: `Rietveld results of ${of} cleared: ${why}.`, of: 'patterns' });
  return [...[...ch.names].map(x=> one(x, `pattern "${x}"`)), ...(ch.std ? [one('the standard', 'the standard')] : [])];
}
/* What a project opened left out (no file in the list), beside those notes in its box
   (utils.js notesHtml's `more`): the files with no pattern to show (lost), and the
   standard where the state has one (hasStd) but it was not read (std); '' none. */
export function leftOutLine(lost, hasStd, std, u){
  const gone = hasStd && !std;
  return lost || gone ? u.esc(`${lost ? `${lost} file${lost > 1 ? 's' : ''}` : ''}${lost && gone ? ' and ' : ''}${gone ? 'the standard' : ''} left out: no data in the project.`) : '';
}
