/* =========================================================
   XRPD — the phases' list (v606, out of xrd-rv.js; the user's request: the Scherrer card's
   CIFs chosen as the Rietveld card's phases are, by the same code). A box of CIFs, a row a
   phase: its tick or round button, its formula and space group, its CIF's download and its
   ×; with none, a drop zone in the list's place, then + CIF, a zone of one line, at its foot;
   CIFs dropped anywhere on it, several at once. Its markup is xrd-rv-html.js's
   (phasesBoxHtml, phaseRowsHtml); what its rows mean is the card's:
   - the Rietveld card's: its phases, each ticked for the pattern on show; the standard's
     window's, one chosen by its round button among the built-in LaB6 and the CIFs; a click
     on a row shows its structure (xrd-rv.js);
   - the Scherrer card's: its CIFs, one chosen for the sample on show by its round button (the
     species its peaks are named by), or none, the one chosen clicked again; a click on a row
     presses its round button; + CIF offers the CIFs of the tab's other cards beside files
     (xrd-peaks.js).
========================================================= */
import { X_SVG, DL_SVG, downloadBytes, wireRowMenu, ctlMenu } from './utils.js';
import { fileSafe, kindMenu } from './cards.js';
import { phaseRowsHtml } from './xrd-rv-html.js';

/* $: the card's elements by their ids' end (phasesBoxHtml's). o: {
     p             the ids' prefix
     list()        the phases, each { id, cif (its text), file, prep (xrd-rv-model.js prepOf's),
                   color (its key; none, no key) }
     rows()        how its rows are drawn (phaseRowsHtml's: radio, on, label, sel, builtIn,
                   off, titles)
     none          the round button chosen, clicked again: none chosen
     select(id)    a row clicked (its structure on show); none: the click presses its tick or
                   round button
     file(q)       its CIF's download's name, where it is not its file's (else its name's)
     locked()      a run going on: no CIF taken in, no tick, choice or × pressed
     add(files)    CIF files taken in, dropped or selected
     offers()      the CIFs + CIF offers beside files: [{ text, take() }] (none: the file chooser
                   at once)
     layer         where its menu goes (offers)
     pick(id, on)  a tick changed; a round button chosen (on) or left with none chosen
     drop(id)      its × pressed
     drawn()       after its rows are drawn (the Rietveld card's lock: lockRows)
     signal        its listeners' (the card's)
   } → { render() its rows and zones, sync() its zones as a run going on leaves them } */
export function phaseList($, o){
  const L = { $, o, el: $('PhaseList'), shown: null, menu: null };
  wireZones(L);
  wireRows(L);
  o.signal.addEventListener('abort', ()=>{ if (L.menu) L.menu.destroy(); });
  return { render: ()=> render(L), sync: ()=> sync(L) };
}
const find = (L, id)=> L.o.list().find(q=> q.id === id);
/* The rows, written again only when their markup changed (up to v490 at every draw); no
   phase, the drop zone in the list's place; with one, the list and + CIF at the box's foot
   (to v498 "No phase yet: + CIF adds one…" and + CIF, a button, in the box's head). A zone
   hidden with the focus in it gives it to the other. The rows written anew, the control or
   row that had the focus has it again (v606: a key's choice keeps it, the next key its own;
   to v605 the focus went to the page). */
const FOCUS_KEYS = ['pick', 'on', 'dl', 'del', 'sel'];
const focusKey = a =>{ const k = FOCUS_KEYS.find(x=> a.dataset[x] != null); return k ? `[data-${k}="${a.dataset[k]}"]` : null; };
function render(L){
  const { $, o, el } = L, list = o.list();
  const html = phaseRowsHtml(list, { p: o.p, ...o.rows(), dlIcon: DL_SVG, xIcon: X_SVG });
  if (html !== L.shown){
    const a = document.activeElement, back = el.contains(a) && focusKey(a);
    L.shown = html; el.innerHTML = html;
    const f = back && el.querySelector(back);
    if (f) f.focus({ preventScroll: true });
  }
  if (o.drawn) o.drawn();
  const none = !list.length, dz = $('CifDz'), mini = $('AddCif'), had = [dz, mini].find(z=> z.contains(document.activeElement));
  if (el.hidden !== none) el.hidden = none;
  if (dz.hidden === none) dz.hidden = !none;
  if (mini.hidden !== none) mini.hidden = none;
  if (had && had.hidden) (none ? dz : mini).focus({ preventScroll: true });
}
// The zones as + CIF was, a button disabled while a run goes on (the phases are read when a
// run starts: one added meanwhile would not be in it); the box refuses a drop then (dragged).
function sync(L){
  const off = String(!!L.o.locked());
  [L.$('CifDz'), L.$('AddCif')].forEach(z=>{ if (z.getAttribute('aria-disabled') !== off) z.setAttribute('aria-disabled', off); });
}

/* CIFs in: a click, Enter or Space on the drop zone (no phase yet) or on + CIF selects them
   (where the card offers other CIFs, a menu first: the files, then those); files dropped
   anywhere on the box are taken, several at once, the box lit while they are dragged over
   it. While a run goes on neither selects, and a drop is refused (the pointer says so).
   Up to v498 only + CIF, a button, took CIFs in. */
function wireZones(L){
  const { $, o } = L, sig = { signal: o.signal }, box = $('Cifs'), input = $('CifInput');
  [$('CifDz'), $('AddCif')].forEach(z=>{
    z.addEventListener('click', ()=> take(L, z), sig);
    z.addEventListener('keydown', e=>{ if ((e.key === 'Enter' || e.key === ' ') && !e.altKey && !e.ctrlKey && !e.metaKey){ e.preventDefault(); if (!e.repeat) take(L, z); } }, sig);
  });
  ['dragenter', 'dragover'].forEach(t=> box.addEventListener(t, e=> dragged(L, box, e), sig));
  box.addEventListener('dragleave', e=>{ if (!box.contains(e.relatedTarget)) box.classList.remove('dragover'); }, sig);
  box.addEventListener('drop', e=> dropped(L, box, e), sig);
  input.addEventListener('change', e=>{ const fl = [...e.target.files]; e.target.value = ''; if (fl.length) o.add(fl); }, sig);
}
// (the menu made anew each time from the CIFs offered then, kindMenu's items being fixed; its
// zone pressed again while it is open closes it)
function take(L, zone){
  const { o } = L;
  if (o.locked()) return;
  if (L.menu && !L.menu.el.hidden){ L.menu.close(); return; }
  const offers = o.offers ? o.offers() : [];
  if (!offers.length){ L.$('CifInput').click(); return; }
  if (L.menu) L.menu.destroy();
  L.menu = kindMenu({ files: 'CIF files…', ...Object.fromEntries(offers.map((c, i)=> ['c' + i, c.text])) }, o.layer);
  L.menu.open(zone, k =>{ if (k === 'files') L.$('CifInput').click(); else offers[+k.slice(1)].take(); });
}
const withFiles = e => !!e.dataTransfer && [...e.dataTransfer.types].includes('Files');
function dragged(L, box, e){
  if (!withFiles(e)) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = L.o.locked() ? 'none' : 'copy';
  box.classList.toggle('dragover', !L.o.locked());
}
function dropped(L, box, e){
  if (!withFiles(e)) return;
  e.preventDefault();
  box.classList.remove('dragover');
  const fl = [...e.dataTransfer.files];
  if (!L.o.locked() && fl.length) L.o.add(fl);
}

/* The rows' clicks and changes, and (v585, utils.js wireRowMenu) a row's menu: its tick or
   round button, its download and its × in red, read off the row's own controls (locked while
   a run goes on, as they are), named by its phase. */
function wireRows(L){
  const { o, el } = L, sig = { signal: o.signal };
  el.addEventListener('click', e=> clicked(L, e), sig);
  el.addEventListener('change', e=> changed(L, e), sig);
  el.addEventListener('keydown', e=> keyed(L, e), sig);
  wireRowMenu(el, { rows: '.rv-cif', ...ctlMenu('input, button'), signal: o.signal,
    label: r =>{ const q = find(L, +r.dataset.sel); return q ? q.prep.name : ''; } });
}
/* A phase's CIF downloaded (its button left of its ×; up to v502 none): its text as the
   card read it, which is the file's in UTF-8 whatever its encoding (decodeText: a UTF-16
   file comes out in UTF-8, a UTF-8 one's mark dropped), under its file's name, else its
   name's (the card's own, o.file: the built-in LaB6's). As bytes, as the file list gives
   a file's: as text (downloadBlob, typed CSV) the browser adds '.csv' to a name with no
   extension. Nothing changes: no step of the history, a run going on or not; the row is
   not selected. */
const cifName = (o, q)=> (o.file && o.file(q)) || q.file || fileSafe(q.prep.name || 'phase') + '.cif';
function clicked(L, e){
  const { o } = L, dl = e.target.closest('[data-dl]');
  if (dl){ const q = find(L, +dl.dataset.dl); if (q && typeof q.cif === 'string') downloadBytes(cifName(o, q), new TextEncoder().encode(q.cif)); return; }
  const del = e.target.closest('[data-del]');
  if (del){ if (!o.locked() && !del.disabled) o.drop(+del.dataset.del); return; }
  /* A tick or choice locked (the card's lock): its click cancelled, which puts its state
     back, a click's, Space's or an arrow key's between the choices, and no change follows.
     The round button chosen clicked again (o.none): none chosen, as no change event comes. */
  const box = e.target.closest('input');
  if (box){
    if (o.locked()) e.preventDefault();
    else if (o.none && box.dataset.pick != null){ const q = find(L, +box.dataset.pick); if (q && o.rows().on(q)) o.pick(q.id, false); }
    return;
  }
  const row = e.target.closest('[data-sel]');
  if (!row) return;
  if (o.select) o.select(+row.dataset.sel);
  else row.querySelector('input').click();
}
// Space on the round button chosen (o.none): none, as a click on it gives (the browser presses
// no round button already on, so no click comes).
function keyed(L, e){
  const { o } = L, b = e.target;
  if (e.key !== ' ' || !o.none || b.dataset.pick == null || o.locked()) return;
  const q = find(L, +b.dataset.pick);
  if (!q || !o.rows().on(q)) return;
  e.preventDefault();
  o.pick(q.id, false);
}
// A tick changed for the pattern on show; a round button chosen.
function changed(L, e){
  const t = e.target, { o } = L;
  if (o.locked()) return;
  if (t.dataset.pick != null) o.pick(+t.dataset.pick, true);
  else if (t.dataset.on != null) o.pick(+t.dataset.on, t.checked);
}
