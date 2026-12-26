import { esc, X_SVG, takeNum } from './utils.js';
import { TEXT_FIELDS } from './importopts-model.js';
import * as H from './importopts-html.js';

/* =========================================================
   IMPORT OPTIONS (v630) — the window, every module's (its markup importopts-html.js's, what it
   sets importopts-model.js's; a module of the module kit gets it from modkit.js, XRPD and SEM,
   which have nothing to set, from importInfo below). It opens from the file list's Import
   Options… button (and from a file's note, on that file: DRS's %R / F(R)), over the page: Done,
   ×, Escape and a click beside it close it; the focus goes into it as it opens, stays in it
   (Tab and Shift+Tab go round its controls) and goes back where it was as it closes.

   importOpts({ layer, button, what, spec, get, set, rows, extra, wide }) → { open(name), close(),
   paint(), isOpen(), el }:
     layer, button   the instance's layer it goes in; the button that opens it
     what            the module's name, its title's
     spec            the module's fields (importopts-model.js); none, nothing to set (importInfo)
     get()           the options as they are (importopts-model.js optsIn's)
     set(part, key, v)  a field changed: the module reads its files again and recomputes, a step
                     of the history, then paints the window (paint)
     rows()          the files as each was read: [{ name, read, bad, own }] (importopts-html.js
                     filesHtml)
     extra           the module's own part (Custom's columns, v630: its Data card to v628):
                     { html, wire(el), paint(el) }, in the window's .io-extra, made and wired
                     as it first opens, painted as it opens (then by the module itself, as
                     its files change); none, nothing
     wide            a wider window (Custom's table)
   A change in it is taken at once (a select's, a numeric field's on Enter or as it is left,
   utils.js takeNum), as XRPD's settings window takes its own. paint() draws it as the options
   and the files are (after an undo too), the focus kept on the field it was on.
========================================================= */
const U = { esc, X_SVG };
const FOCUSABLE = 'button, select, input, textarea, a[href], [tabindex]:not([tabindex="-1"])';

export function importOpts(o){
  const el = document.createElement('div');
  el.className = 'modal-backdrop io-modal';
  el.style.display = 'none';
  el.innerHTML = H.boxHtml(o.what, U, !o.spec);
  o.layer.appendChild(el);
  const box = el.querySelector('.modal-box'), secs = el.querySelector('.io-secs'), list = el.querySelector('.io-files'), extra = el.querySelector('.io-extra');
  if (o.wide) box.classList.add('io-wide');
  const spec = o.spec || { text: false, fields: [], per: [] };
  let from = null;
  const isOpen = ()=> el.style.display === 'flex';
  const defOf = (part, key)=> (part === 'text' ? TEXT_FIELDS : part === 'mod' ? spec.fields || [] : spec.per || []).find(f=> f.key === key);
  function paint(){
    if (!isOpen()) return;
    const a = document.activeElement, at = a && box.contains(a) && a.dataset.key ? [a.dataset.part, a.dataset.key] : null, opts = o.get && o.get();
    if (opts) secs.innerHTML = H.secsHtml(spec, opts, o.what, U);
    list.innerHTML = H.filesHtml(o.rows(), spec.per, opts || { per: new Map() }, U, o.spec ? undefined : 'No file loaded yet.');
    if (at){ const f = [...box.querySelectorAll('[data-key]')].find(e=> e.dataset.part === at[0] && e.dataset.key === at[1]); if (f) f.focus(); }
  }
  // A field changed: a choice as it is; a number as takeNum reads it (refused: shaken, its value back).
  box.addEventListener('change', e=>{
    const t = e.target, f = t.dataset && t.dataset.key ? defOf(t.dataset.part, t.dataset.key) : null;
    if (!f) return;
    const v = f.choices ? t.value : takeNum(t, { ...f.num, blank: f.def == null });
    if (v === undefined) return;
    o.set(t.dataset.part, t.dataset.key, v);
  });
  box.addEventListener('keydown', e=>{ if (e.key === 'Enter' && e.target.matches('input[type="text"][data-key]')){ e.preventDefault(); e.target.blur(); } });
  /* Escape closes it (heard first and stopped: a window under it stays), but in a text field of
     the module's part, which takes it back (Custom's series' names), or in a menu over it (a
     selector's list); Tab goes round its controls. */
  const onKey = e =>{
    if (e.key === 'Escape' && e.target.closest && e.target.closest('.io-extra input[type="text"], .an-menu')) return;
    if (e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    const fs = [...box.querySelectorAll(FOCUSABLE)].filter(x=> !x.disabled && x.offsetParent !== null);
    if (!fs.length) return;
    const i = fs.indexOf(document.activeElement);
    if (i < 0 || (e.shiftKey ? i === 0 : i === fs.length - 1)){ e.preventDefault(); fs[e.shiftKey ? fs.length - 1 : 0].focus(); }
  };
  function open(name){
    // (the module's part made as it first opens: its module is whole by then)
    if (o.extra && !extra.firstChild){ extra.innerHTML = o.extra.html; o.extra.wire(extra); }
    if (!isOpen()){
      from = document.activeElement;
      el.style.display = 'flex';
      document.addEventListener('keydown', onKey, true);
    }
    paint();
    // (the module's part as it opens: after, the module draws it itself as its files change)
    if (o.extra) o.extra.paint(extra);
    const row = name != null && [...list.querySelectorAll('.io-file')].find(r=> r.dataset.file === name);
    const first = row && row.querySelector('[data-key]');
    if (row) row.scrollIntoView({ block: 'nearest' });
    (first || box).focus();
  }
  function close(){
    if (!isOpen()) return;
    el.style.display = 'none';
    document.removeEventListener('keydown', onKey, true);
    const back = from && from.isConnected ? from : o.button;
    from = null;
    if (back && back.focus) back.focus();
  }
  // (a press on the box let go beside it, a text selected, is no click beside it)
  let downOut = false;
  el.addEventListener('mousedown', e=>{ downOut = e.target === el; });
  el.addEventListener('click', e=>{ if ((e.target === el && downOut) || e.target.closest('[data-done]')) close(); });
  o.button.addEventListener('click', ()=> open());
  return { el, open, close, paint, isOpen };
}

/* The window of a module that has nothing to set (XRPD, SEM: their files say how they are read):
   what each file was read as, alone. o: { layer, button, what, rows } */
export const importInfo = o => importOpts({ ...o, spec: null, get: null, set: ()=>{} });
