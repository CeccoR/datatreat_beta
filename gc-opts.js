import { esc, X_SVG, takeNum, flashFieldInvalid } from './utils.js';
import { modalWindow } from './modal.js';
import { INJECTION, nameTaken, withMethod, withValue, withoutMethod, assigned } from './gc-inj.js';
import * as H from './gc-opts-html.js';

/* =========================================================
   GC — THE INTEGRATION CARD'S OPTIONS WINDOW (v631, the user's request): the settings of the card
   that are not dragged on its plot, in a window of modal.js over the page, from the card's
   Options… button (its markup gc-opts-html.js's, what it changes gc-inj.js's). Methods: Standard,
   today's, and the user's own (+ Method, named by the user; renamed, deleted: their files back on
   Standard), each its injection's four numbers (numeric fields: utils.js takeNum) and its declared
   and real gas, its V/F and τ₁'s centre. Files: each file of the card (its runs' raw chromatograms,
   its standards) on a method; ticked (a click, Shift+click the rows between), several are put on
   one in a single change. Each change is a method of the card's as edited, which the card takes
   as Windows' edges are (gc-integ.js setMethod: pending until Integrate, a step of the history).

   gcOpts({ layer, button, get, rows, set }) → { open(), close(), paint(), isOpen(), destroy() }:
     layer, button   the instance's layer it goes in; the card's Options…
     get()           the card's method as edited (gc-integ.js C.edit)
     rows()          its files (gc-integ-model.js optsFiles, under get()'s)
     set(m)          a method changed: the card takes it, then paints the window (paint)
   paint() draws it as the card's method is (after an undo too), the focus kept on the field it
   was on, the files ticked kept while they are the card's.
========================================================= */
const U = { esc, X_SVG };
// (a control's place, to give it the focus back once the window is drawn again)
const placeOf = el =>{ const f = el.closest('.gco-file'); return el.dataset.m != null ? `m${el.dataset.m}:${el.dataset.k}` : f ? `f${f.dataset.file}:${el.className}` : el.className; };

export function gcOpts(o){
  const W = modalWindow({ layer: o.layer, cls: 'gco-modal', html: H.boxHtml(U), button: o.button });
  const { box, isOpen } = W, body = box.querySelector('.gco-meths tbody'), list = box.querySelector('.gco-files');
  const ticked = new Set();
  let last = null;
  function paint(){
    if (!isOpen()) return;
    const a = document.activeElement, at = a && a !== box && box.contains(a) ? placeOf(a) : null, m = o.get(), rows = o.rows();
    const keys = new Set(rows.map(r=> r.key));
    [...ticked].forEach(k=>{ if (!keys.has(k)) ticked.delete(k); });
    body.innerHTML = H.methodRowsHtml(m, U);
    list.innerHTML = H.filesHtml(m, rows, ticked, U);
    const f = at && [...box.querySelectorAll('input, select, button')].find(x=> placeOf(x) === at);
    if (f) f.focus(); else if (at) box.focus();
  }
  // The files of keys put on method i ('r:' a run's, 's:' a standard's, then its name).
  const put = (keys, i)=> o.set(assigned(o.get(), keys.filter(k=> k[0] === 'r').map(k=> k.slice(2)), keys.filter(k=> k[0] === 's').map(k=> k.slice(2)), i));
  // A name typed: neither empty nor another method's (any case), else refused, as it was.
  function rename(t, i){
    const m = o.get(), v = t.value.trim();
    if (!v || nameTaken(m.methods, v, i)){ flashFieldInvalid(t, v ? 'A name no other method has.' : 'A name, not empty.'); t.value = m.methods[i].name; return; }
    t.value = v;
    if (v !== m.methods[i].name) o.set(withValue(m, i, 'name', v));
  }
  box.addEventListener('change', e=>{
    const t = e.target, m = o.get();
    if (t.dataset.m != null){
      const i = +t.dataset.m, k = t.dataset.k, f = INJECTION.find(x=> x.k === k);
      if (k === 'name') rename(t, i);
      else if (!f) o.set(withValue(m, i, k, t.value));
      else { const v = takeNum(t, { min: f.min, blank: true }); if (v !== undefined) o.set(withValue(m, i, k, v ?? f.none ?? null)); }
    } else if (t.matches('.gco-fmeth')) put([t.closest('.gco-file').dataset.file], +t.value);
    else if (t.matches('.gco-assign') && t.value !== '') put([...ticked], +t.value);
    else if (t.matches('.gco-all')){ o.rows().forEach(r=>{ if (t.checked) ticked.add(r.key); else ticked.delete(r.key); }); last = null; paint(); }
  });
  box.addEventListener('click', e=>{
    const del = e.target.closest('[data-del]'), tick = e.target.closest('.gco-tick');
    if (e.target.closest('.gco-add')){
      o.set(withMethod(o.get()));
      const n = body.querySelector('tr:last-child .gco-name');
      if (n){ n.focus(); n.select(); }
    } else if (del) o.set(withoutMethod(o.get(), +del.dataset.del));
    else if (tick){
      // (Shift+click: the rows between the last ticked and this one alike)
      const keys = o.rows().map(r=> r.key), key = tick.closest('.gco-file').dataset.file, a = keys.indexOf(last), b = keys.indexOf(key);
      (e.shiftKey && a >= 0 ? keys.slice(Math.min(a, b), Math.max(a, b) + 1) : [key]).forEach(k=>{ if (tick.checked) ticked.add(k); else ticked.delete(k); });
      last = key;
      paint();
    }
  });
  function open(){ W.open(); paint(); box.focus(); }
  o.button.addEventListener('click', open);
  return { open, close: W.close, paint, isOpen, destroy(){ W.close(); W.el.remove(); } };
}
