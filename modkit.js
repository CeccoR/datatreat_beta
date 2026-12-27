import { esc, fileAlertHtml, notesHtml, NOT_READ, bytesOf, includedOf, setIncluded, removeFileAt, moveFileTo, renderUnifiedFileList, setTabLoaded, setupDropzone, registerHistory, registerTabRedraw, registerCsvExport, csvLine, nextColor, colorOf, takeBack } from './utils.js';
import { createDeck } from './cards.js';
import { markSeen, keepSeen, thrownWhy, withBytes, backFix, lineItem } from './alerts.js';
import { dropPart, fileOf, samplesOf } from './filelist-model.js';
import { optsIn, optsOut, optsFor, withField, readerOf } from './importopts-model.js';
import { importOpts } from './importopts.js';

/* =========================================================
   MODULE KIT
   What an analysis module (DRS, GC, EPR) is built on, once for all of them:
   - its files: `all`, every file loaded, in list order, and `files`, the included ones,
     which the analysis sees (utils: INCLUDED FILES). Both arrays stay the same objects,
     changed in place, so a module names them once;
   - the trace list (the file list to v531: a row a file, here, unless `traces` says
     otherwise) and its steps (remove, move, include, label, colour, palette, remove
     all), the per-sample arrays (`slots`) kept aligned with the included files;
   - the alerts under the drop zone: a drop's files not loaded or already loaded, and
     what the reading of the files there are said (o.notes), each box dismissed by its ×;
   - text files dropped, decoded and read (textdata.js), and those not readable or
     already loaded said;
   - the undo history: every file's record and the module's own state;
   - the cards (cards.js), the tab's redraw, the CSV export.
   o: {
     notes()           what the reading of the files in the list said (alerts.js notes:
                       { what, line, files }), drawn under the drop zone (its element
                       "<mod>Alerts") between the files not loaded and those already loaded,
                       each box's × marking its files seen (v572, ALERTS-REVIEW.md R3; to
                       v571 o.alerts drew them, o.dismiss a flag of the module's or a mark
                       in memory); none, nothing
     markIn(s, mark)   a state with the files a box's × marks marked in it (alerts.js
                       markSeen's `put`; GC's a pair's second too, gc-model.js inRows);
                       none, inKeys(['files'])
     slots()           the per-sample arrays (utils: INCLUDED FILES)
     listed(op)        the list changed ('remove', 'reorder', 'include', 'palette',
                       'clear', 'pair'), before refresh: what the module does first
     refresh()         the files changed: the module draws again (it calls showFiles
                       first, and commits)
     redraw(what)      a file's 'label', 'color' or 'note' (noteChange) changed: what is
                       drawn again
     note(f, i)        the file list's note on a file, in the column right of its label
                       (utils renderUnifiedFileList), markup; none: the column left empty
                       (to v501 `cols`, columns of the module's own, a lead one left of
                       the label)
     noteHead          that column's header, plain text (GC: SAMPLE); none: no header
     tip(f, i)         a trace's tooltip over its name, plain text (Iodometry: its metadata)
     traces(cb)        the trace list's rows and callbacks, { rows, cb }, where a file is
                       not one trace (Custom: a row a series): `cb` the kit's, for the
                       module to keep or override; none, a row a file with the kit's
     pairs             where a row may be two files (GC's table and its raw chromatograms,
                       EPR's .DTA and .DSC: v581, out of v580's gc.js), { files(rec) the
                       row's files in order, parts(rec) FILE's lines ([{ name, warn }],
                       utils.js renderUnifiedFileList's callbacks.parts), regroup(rows) the
                       module's records made of the rows given anew (arrays of files), row(rec)
                       the record as the list shows it (none: as it is) }: every row's files
                       in FILE, each with a grip of its own, whatever the rows hold (v581: to
                       v580 GC's only while raw chromatograms or a pair were loaded); a file
                       dragged by its grip onto another pairs or swaps them, off every file it
                       stands alone (filelist-model.js dropPart), a step ('pair'); drop(rows,
                       from, to), where given, takes it instead: { rows, why }, why the words
                       the list says under the file dropped on where it refuses it (GC's
                       counts and kinds: gc-pair.js pairByHand)
     noteChange(i, v, again)  a select in a file's note changed (GC's Sample): file
                       all[i], `v` its value; the module takes it, then the list is drawn
                       again (the other rows' choices may follow) and redraw('note'), a step
                       of the history. `again`: the same select made the choice before and
                       has kept the focus since (a walk through its options, the arrow keys'
                       each a choice): the module takes it as that walk's first choice
                       changed, from where the walk began
     cleared()         every file removed: the module empties what it keeps per sample
     snapshot()        the module's own state, beside its files
     view              the keys of that state that hold the view alone: a step of the
                       history, no change unsaved (utils.js VIEW_KEYS; a card's fold is
                       one in every module)
     file(f)           a file's record as a restore reads it (a project read in may hold
                       anything: RESTORED, below): what it holds taken only as what it
                       should be, or null when it holds nothing to show (left out)
     restore(s, gone)  the module's own state put back (its files are in place); `gone`
                       the places among the included of the files left out, whose entries
                       its per-sample arrays drop (without)
     opened()          what that state held and the module left out or changed besides its
                       files, as a project opens: lines (markup) of the box Opened, to check,
                       after what it found in the files (GC's calibrations of no data, v591, and
                       its pairs that cannot be one, unpaired, v621); none, nothing
     redrawTab()       the tab shown or resized
     csv()             the CSV export's files, [{ name, text }]
     sample(f)         whether a record is a sample of the analysis at all, included or not
                       (GC's files of raw chromatograms with no table are not, v544): one
                       that is not is never among `files` and has no entry in the per-sample
                       arrays; none given, every record is
     rawSample(f)      the same of a record as a state holds it, before the restore takes it
                       (one left out takes its place, and its entries, with it); none: sample
     back(file, x)     a file dropped whose name is loaded, { name, data (what `read` gave),
                       bytes }: x (any object of a state) the record of that file without its
                       bytes, and the same file (alerts.js BYTES BACK, v604), given back with
                       them, a copy; else null. None: such a file is said as loaded already
     backList()        the list, its files' bytes taken back, as the module's rule takes it
                       (GC: a pair its raw chromatograms, read again, no longer fit, unpaired,
                       v622): lines the drop says to check, first; none, nothing
     backState(s)      a state whose files' bytes were taken back, with what the module keeps
                       by those bytes written in (GC's integrations' results the cards use);
                       none: as it is
     root, key, layer  its instance's (utils.js registerModule): its section, where its
                       elements are found (root-scoped, whether or not it is in the page),
                       the key its registries go by, and its layer (the deck's menu goes
                       there)
     importOpts        its Import Options (v630: importopts-model.js, importopts.js), the
                       window its file list's button ("<mod>ImportOpts") opens: { what (its
                       name), text, fields, per (importopts-model.js's spec), rows() (the files
                       as each was read, importopts.js), extra, wide }. The options are the
                       kit's (kit.opts), saved with its state (importOpts, what is not
                       Automatic) and put back first as a state is (the files are read with
                       them); a file is read with optsFor (kit.optsFor(name): its own fields
                       over the module's), handed to `read` (dropText: the text decoded in its
                       format) and to `file`. A change (kit.setField) reads the list again:
                       `reread()` where the module rebuilds its list itself (Iodometry: a
                       trace a pair of columns), else the state as it is put back with them
                       (every file through `file`), then the last drop's files that were not
                       read are tried again (dropText); each a step of the history.
   }
   kit.destroy() lets the kit go with its instance: its deck. */
export function moduleKit(mod, o){
  const { root, key } = o;
  const all = [], files = [], $ = id => root.querySelector('#' + id);
  const parts = { invalid: '', upload: '' };
  const slots = ()=> o.slots ? o.slots() : [];
  const isSample = o.sample || (()=> true);
  const notes = ()=> o.notes ? o.notes() : [];
  const kit = { all, files };
  // Its Import Options (none: every file read as the module reads it by itself).
  const io = o.importOpts;
  kit.opts = io ? optsIn(io, null) : null;
  kit.optsFor = name => io ? optsFor(io, kit.opts, name) : null;

  /* ---- Alerts: each dismiss button (data-action "<mod>-dismiss-<part>") empties its part
     (a drop's: invalid, upload), or marks the files of its notes seen (check, opened,
     read: alerts.js markSeen), the box Opened, to check what a project opened left out with
     them (`opened`, lines after its notes: v591, to v590 a box of their own, one heading
     twice beside the notes'). ---- */
  const pre = mod + '-dismiss-';
  // (refused: the last drop's files the reader refused, with their bytes: dropText)
  let opened = [], paired = [], refused = [];
  kit.drawAlerts = ()=>{ $(mod + 'Alerts').innerHTML = parts.invalid + notesHtml(notes(), w=> pre + w, { opened }, { check: paired }) + parts.upload; };
  const clearAlerts = ()=>{ for (const k in parts) parts[k] = ''; opened = []; paired = []; refused = []; };
  root.addEventListener('click', e=>{
    const btn = e.target.closest('[data-action]'), act = btn && root.contains(btn) ? btn.dataset.action : '';
    if (!act.startsWith(pre)) return;
    const part = act.slice(pre.length);
    if (part in parts){ parts[part] = ''; if (part === 'invalid') refused = []; }
    else { markSeen(hist, notes(), part, { put: o.markIn }); if (part === 'opened') opened = []; if (part === 'check') paired = []; }
    kit.drawAlerts();
  });
  /* A drop's files not loaded, each an item (alerts.js lineItem: the file and why, grouped by
     why, v643), those already loaded (by name), and what the drop left to check (`check`, items
     or markup first in the box to check, before the files' notes, its × taking them too: GC's
     files the drop could not pair, v618): each drop's replace the last drop's, whatever it
     loaded, and what a project opened left out (utils.js FILE ALERTS). */
  kit.said = (bad, dup, check = [])=>{
    parts.invalid = fileAlertHtml('bad', bad, pre + 'invalid');
    parts.upload = fileAlertHtml('dup', dup.map(esc), pre + 'upload');
    paired = check;
    opened = [];
  };

  /* ---- The file list. With no file left, the alert of the files that could not be read
     goes with them. ---- */
  const changed = op =>{ if (o.listed) o.listed(op); o.refresh(); };
  const cb = {
    onRemove(i){ removeFileAt(all, i, slots(), isSample); if (!all.length){ parts.invalid = ''; opened = []; paired = []; refused = []; } changed('remove'); },
    onReorder(from, to){ moveFileTo(all, from, to, slots(), isSample); changed('reorder'); },
    onInclude(i, on){ setIncluded(all, i, on, slots(), isSample); changed('include'); },
    onIncludeAll(on){ all.forEach((_, j)=> setIncluded(all, j, on, slots(), isSample)); changed('include'); },
    onLabelChange(i, v){ all[i].label = v; o.redraw('label'); kit.commit(); },
    tip: o.tip,
    onColorChange(i, v){ all[i].color = v; o.redraw('color'); kit.commit(); },
    onPaletteChange(colors){ all.forEach((f, i)=>{ f.color = colors[i % colors.length]; }); changed('palette'); },
    onRemoveAll(){ all.length = 0; clearAlerts(); if (o.cleared) o.cleared(); changed('clear'); },
  };
  const pairs = o.pairs && { rows: ()=> o.pairs.row ? all.map(o.pairs.row) : all, cb: { ...cb, parts: o.pairs.parts, onPartDrop(from, to){
    const rows = all.map(o.pairs.files), { rows: out, why } = o.pairs.drop ? o.pairs.drop(rows, from, to) : { rows: dropPart(rows, from, to) };
    if (why || out === rows) return why;
    o.pairs.regroup(out);
    changed('pair');
  } } };
  // The files changed: the included ones taken again, the list and the alerts drawn. Until
  // then `files` holds the ones included before the change.
  kit.showFiles = ()=>{
    files.splice(0, files.length, ...includedOf(all, isSample));
    setTabLoaded(key, all.length);
    const list = pairs ? { rows: pairs.rows(), cb: pairs.cb } : o.traces ? o.traces(cb) : { rows: all, cb };
    renderUnifiedFileList($(mod + 'FileTableWrap'), list.rows, list.cb, o.note, o.noteHead);
    kit.drawAlerts();
    if (kit.io) kit.io.paint();
  };
  /* (on the list's box, which stays: the list inside is drawn anew at each change, its
     select given the focus back, which an arrow key changes at once.) `walk`, the select
     given the focus back, until it loses it: a change of its own goes on its walk (a
     change from elsewhere, or after the focus left, is a choice of its own). */
  if (o.noteChange){
    const box = $(mod + 'FileTableWrap');
    let walk = null;
    box.addEventListener('change', e=>{
      const sel = e.target.closest('td.note-cell select[data-i]'), i = sel ? +sel.dataset.i : -1;
      if (!all[i]) return;
      const had = document.activeElement === sel, again = sel === walk;
      walk = null;
      o.noteChange(i, sel.value, again);
      kit.showFiles(); o.redraw('note'); kit.commit();
      const s = had && box.querySelector(`td.note-cell select[data-i="${i}"]`);
      if (s){ s.focus(); walk = s; }
    });
    box.addEventListener('focusout', e=>{ if (e.target === walk) walk = null; });
  }
  // A file read: last in the list and among the included, with its entry in every
  // per-sample array.
  kit.add = f =>{ all.push(f); if (!isSample(f)) return; files.push(f); slots().forEach(s=> s.arr.push(s.make(undefined, f))); };
  /* Text files dropped on the module: each decoded (textdata.js) and read by
     `read(text, bytes, x)` (the bytes too: GC keeps what it read of them; x the options the
     file is read with, kit.optsFor, its text decoded in their format), which gives what
     the file holds, or { error } saying why it cannot (null: `more.none`, the module's
     why). A file whose bytes cannot be read (gone from the disk: utils.js NOT_READ) or
     whose reader throws is left out with why, not the rest of the drop (to v566 a file
     gone from the disk ended the drop with no word, the files read before it unseen). A
     name already loaded (a record's, or the file of its samples: fileOf) is not loaded again,
     but where it is a file of the list without its bytes, the same (o.back): those taken back
     (v604, BYTES BACK below). Each record is { name, label, ...what it holds, color, rawBytes }
     (the file as it came, for its download); a reading of several samples side by side
     ({ samples }, v633: DRS's) a record each, its file in `src` and its place in `k`
     (filelist-model.js samplesOf), the series it left out (`skipped`) said to check; then
     `done(had)`, `had` the files there were. `more`: { names() the names loaded beside the
     records' own and their files' (GC's files paired inside a row), collect(records) to
     place the records read instead of adding each (GC pairs them, Iodometry makes a trace a
     pair of columns), giving the lines the drop leaves to check (kit.said's `check`), none:
     why a file the reader gives null for is not read }.
     The files the reader refused (v630) are kept with their bytes till the next drop, and
     tried again as the Import Options change (kit.retry): those read then are loaded, a
     step of their own, the others said again.
     kit.textDrop(read, done, more), the same for a module that takes its drops itself (v636:
     EPR, whose pairs of files are its own, its text spectra read so): what dropText does with
     a drop's files, but the drop zone, → place(entries, bad, dup), entries [{ name, bytes }]
     its files to read (none loaded), bad and dup the items (alerts.js lineItem) and names it
     has refused itself: those read collected (more.collect), every one said (kit.said), the
     refused kept and tried again as the options change. → { had, any } (place's). */
  let drop = null, unread = [];
  const readOne = (name, bytes)=>{
    const x = kit.optsFor(name);
    try { return drop.read(readerOf(x).text(bytes), bytes, x); } catch(e){ return { error: thrownWhy(e) }; }
  };
  // (the files read, [{ name, bytes, loaded }]: placed, and said with the files not read, `bad`, and those loaded already)
  function place(entries, bad, dup){
    const had = all.length, got = [], back = [], skipped = [];
    refused = [];
    for (const { name, bytes, loaded } of entries){
      const data = readOne(name, bytes);
      if (loaded){ const put = data && !data.error && (x => o.back({ name, data, bytes }, x)); if (put && withBytes(all, put) !== all) back.push(put); else dup.push(name); continue; }
      if (!data || data.error){ refused.push({ name, bytes, why: data ? data.error : drop.more.none || 'not a file this module reads' }); continue; }
      const { skipped: out = [], ...read } = data;
      for (const r of samplesOf(name, read)) got.push({ ...r, color: nextColor([...all, ...got]), rawBytes: bytes });
      skipped.push(...out.map(w=> lineItem(name, w)));
    }
    // (the bytes taken back first: what the tab was saved as, with them, is its state then; what
    // the module says of its list so, first to check: o.backList)
    let check = [...(back.length ? kit.takeBack(back) : []), ...skipped];
    if (drop.more.collect) check = [...check, ...drop.more.collect(got)]; else got.forEach(kit.add);
    kit.said([...bad, ...refused.map(r=> lineItem(r.name, r.why))], dup, check);
    return { had, any: got.length > 0 || back.length > 0 };
  }
  kit.textDrop = (read, done, more = {})=>{
    drop = { read, done, more };
    return (entries, bad, dup)=>{ unread = bad; return place(entries, bad, dup); };
  };
  kit.dropText = (read, done, more = {})=>{
    const put = kit.textDrop(read, done, more);
    setupDropzone($(mod + 'Dropzone'), $(mod + 'Files'), async list=>{
      const names = new Set([...all.map(f=> f.name), ...all.map(fileOf), ...(more.names ? more.names() : [])]), entries = [], dup = [], bad = [];
      for (const f of list){
        const loaded = names.has(f.name);
        if (loaded && !lacking(f.name)){ dup.push(f.name); continue; }
        names.add(f.name);
        const bytes = await bytesOf(f);
        if (bytes) entries.push({ name: f.name, bytes, loaded }); else bad.push(lineItem(f.name, NOT_READ));
      }
      done(put(entries, bad, dup).had);
    });
  };
  // The last drop's files the reader refused, read again (the Import Options changed): those read loaded.
  kit.retry = ()=>{
    if (!drop || !refused.length) return;
    const taken = new Set([...all.map(fileOf), ...(drop.more.names ? drop.more.names() : [])]), was = opened;
    const r = place(refused.filter(e=> !taken.has(e.name)).map(e=> ({ ...e, loaded: false })), unread, []);
    opened = was;
    if (r.any) drop.done(r.had); else kit.drawAlerts();
  };
  // The files not loaded the window lists, after the list's (importopts.js rows).
  const refusedRows = ()=> refused.map(r=> ({ name: r.name, read: 'Not loaded: ' + r.why + '.', bad: true }));
  /* ---- IMPORT OPTIONS (v630): the window (importopts.js), its fields changed (setField) ---- */
  kit.setField = (part, k, v)=>{
    const next = withField(io, kit.opts, part, k, v);
    if (o.reread){ kit.opts = next; o.reread(); o.refresh(); }
    else put({ ...snap(), importOpts: optsOut(io, next) }, true);
    kit.retry();
    if (kit.io) kit.io.paint();
  };
  /* ---- BYTES BACK (v604, alerts.js): a file of the list (a pair's second too) without its
     bytes, the module taking them back (o.back); and the files' bytes taken back, each by its
     put(x) (o.back's for one file): in the list's records, the list then as the module's rule
     takes it (o.backList, v622), then in every state of the history and the project (utils.js
     takeBack, o.backState), none of it a change of the user's; what the module says of it,
     lines. Its done() draws the list again. ---- */
  const lacking = name => !!o.back && all.some(r=> (o.pairs ? o.pairs.files(r) : [r]).some(x=> fileOf(x) === name && !(x.rawBytes instanceof Uint8Array)));
  kit.takeBack = puts =>{
    const fix = backFix(puts), state = o.backState || (s => s);
    all.splice(0, all.length, ...fix(all));
    const said = o.backList ? o.backList() : [];
    takeBack(key, s => state(fix(s)));
    return said;
  };

  /* ---- The undo history: every file's record (its data shared, not copied) and the
     module's own state. A state restored puts its files in place, has the module put its
     own back and draw all again, and leaves no alert of an upload: those belong to the
     upload, not to the state (nor to another tab's). A project read in may hold anything:
     the state, its files and each file's record are taken as RESTORED says, a file with
     nothing to show left out with its entries in the per-sample arrays (`gone`), and an
     alert says how many (to v494 a state or a list of files that was no object or array
     threw, and the tab opened empty). ---- */
  const keptFile = (f, i)=>{
    if (!isObj(f)) return null;
    const name = typeof f.name === 'string' && f.name ? f.name : `file ${i + 1}`;
    const g = { ...f, name, label: typeof f.label === 'string' ? f.label : name.replace(/\.[^.]+$/, ''), color: typeof f.color === 'string' ? f.color : colorOf(i) };
    if (f.included !== false){ delete g.included; delete g.held; }
    else if (!isObj(g.held)) g.held = {};
    // (its marks of what was said of it seen: those that are one, alerts.js seenIn)
    keepSeen(g);
    try { return o.file ? o.file(g, kit.optsFor(fileOf(g))) : g; } catch(e){ return null; }
  };
  const snap = ()=>{ const io0 = io && optsOut(io, kit.opts); return { files: all.map(f=> ({ ...f })), ...o.snapshot(), ...(io0 && { importOpts: io0 }) }; };
  // (`keep`: an Import Options change, the drop's alerts kept)
  const put = (s0, keep)=>{
    const s = isObj(s0) ? s0 : {}, raw = Array.isArray(s.files) ? s.files : [];
    if (io) kit.opts = optsIn(io, s.importOpts);
    const kept = raw.map(keptFile), gone = new Set();
    // (an entry that is no file counts as included: it holds no included:false)
    raw.reduce((j, f, i)=>{ if (isObj(f) && (f.included === false || !(o.rawSample || isSample)(f))) return j; if (!kept[i]) gone.add(j); return j + 1; }, 0);
    all.splice(0, all.length, ...kept.filter(Boolean));
    // (counted before the module's restore, which may make two rows of one: GC's pairs, v621)
    const lost = raw.length - all.length;
    files.splice(0, files.length, ...includedOf(all, isSample));
    o.restore(s, gone);
    o.refresh();
    if (!keep) clearAlerts();
    opened = [...(lost ? [leftOut(lost, keep ? 'not read with these import options' : 'no data in the project')] : []), ...(o.opened ? o.opened() : [])];
    kit.drawAlerts();
  };
  const hist = registerHistory(key, snap, s0=> put(s0), { view: o.view });
  kit.commit = ()=> hist.commit();
  // What a job worked out, written into every state of the history (utils.js UndoStack.patch).
  kit.patch = fn => hist.patch(fn);
  // A job holding the history from the state on show, its mark let go as it ends (UndoStack
  // hold and release, the Rietveld card's: GC's Integrate, v578).
  kit.hold = ()=> hist.hold();
  kit.release = h => hist.release(h);
  // The cards, in the module's list above its "+" bar; each change a step of the history.
  let deck = null;
  kit.deck = d => (deck = createDeck({ list: $(mod + 'Analyses'), addBar: $(mod + 'AddBar'), addBtn: $(mod + 'AddAn'), commit: kit.commit, layer: o.layer, ...d }));
  if (o.redrawTab) registerTabRedraw(key, o.redrawTab);
  if (o.csv) registerCsvExport(key, o.csv);
  /* The Import Options window, from the file list's Import Options… button (index.html,
     "<mod>ImportOpts"); a file's note holding [data-io] (DRS's %R / F(R)) opens it on that file. */
  if (io){
    kit.io = importOpts({ layer: o.layer, button: $(mod + 'ImportOpts'), what: io.what, spec: io, get: ()=> kit.opts, set: kit.setField,
      rows: ()=> [...io.rows(), ...refusedRows()], extra: io.extra, wide: io.wide });
    $(mod + 'FileTableWrap').addEventListener('click', e=>{ const b = e.target.closest('[data-io]'); if (b) kit.io.open(b.dataset.io); });
  }
  kit.destroy = ()=>{ if (deck) deck.destroy(); if (kit.io) kit.io.close(); };
  return kit;
}

// The files a project opened left out, said (utils.js FILE ALERTS, 'opened'): how many, and why.
export const leftOut = (n, why)=> `${n} file${n > 1 ? 's' : ''} left out: ${why}.`;

/* ---- RESTORED: a project read in may hold anything (an imported .json), so a restore
   takes what it reads only as what it should be — an object where one is due, arrays
   where arrays are, numbers through Number.isFinite (a string of digits is none), dates
   valid ones, a choice one of its own, an id a whole number in range — and anything else
   as its default. ---- */
export const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
export const isArr = v => Array.isArray(v) || (ArrayBuffer.isView(v) && !(v instanceof DataView));
// A finite number `ok` takes, or the default.
export const num = (v, d, ok = ()=> true)=> Number.isFinite(v) && ok(v) ? v : d;
// One of `opts`, or the first.
export const oneOf = (v, opts)=> opts.includes(v) ? v : opts[0];
// A key of `o`'s own: 'constructor', 'toString' and the like are none.
export const ownKey = (o, k)=> typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
// A date that is one (a Date, or its time in ms), or null.
export const dateOf = v =>{ const d = v instanceof Date ? v : Number.isFinite(v) ? new Date(v) : null; return d && Number.isFinite(d.getTime()) ? d : null; };
// An array of `n` entries, each `item(v, i)` from the array's own (none: undefined).
export const arrOf = (v, n, item)=> Array.from({ length: n }, (_, i)=> item(Array.isArray(v) ? v[i] : undefined, i));
// A per-sample array without the entries of the files a restore left out (their places).
export const without = (a, gone)=> Array.isArray(a) && gone && gone.size ? a.filter((_, i)=> !gone.has(i)) : a;
/* The cards of a state: objects of a kind the module has (none named: its first), or null;
   an id that is no whole number from 1 to 99999 taken off, for the deck to give one (an
   id of 1e308 is an integer, which made element ids no selector reads, and the next id
   the same). */
export const cardList = (v, kinds)=> Array.isArray(v) ? v.filter(c=> isObj(c) && (c.type == null || ownKey(kinds, c.type)))
  .map(c=> Number.isInteger(c.id) && c.id >= 1 && c.id < 1e5 ? c : (({ id, ...r })=> r)(c)) : null;
/* Two arrays of numbers point by point (an x and its y): the same arrays when every point
   is two finite numbers `ok` takes, else those that are, in arrays of their own; null when
   they are not arrays. */
export function finitePairs(xs, ys, ok = ()=> true){
  if (!isArr(xs) || !isArr(ys)) return null;
  const n = Math.min(xs.length, ys.length), good = i => Number.isFinite(xs[i]) && Number.isFinite(ys[i]) && ok(xs[i], ys[i]);
  let all = xs.length === ys.length;
  for (let i = 0; all && i < n; i++) all = good(i);
  if (all) return [xs, ys];
  const x = [], y = [];
  for (let i = 0; i < n; i++) if (good(i)){ x.push(xs[i]); y.push(ys[i]); }
  return [x, y];
}

/* A "wide" CSV: each column { h: header, v: [values] } beside the others, padded to the
   longest, so that every sample keeps its own columns (no axis shared). */
export function wideCsv(cols){
  const n = Math.max(0, ...cols.map(c=> c.v.length));
  let t = csvLine(cols.map(c=> c.h));
  for (let i = 0; i < n; i++) t += csvLine(cols.map(c=> i < c.v.length ? c.v[i] : ''));
  return t;
}
