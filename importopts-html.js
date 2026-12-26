/* =========================================================
   IMPORT OPTIONS (v630) — the window's markup, plain functions with no page (importopts.js
   puts it in the instance's layer; tests/importopts.test.mjs reads it in Node). u = { esc,
   X_SVG } (utils.js's). The fields are importopts-model.js's descriptions ({ key, label, title,
   choices } or { …, num, def }).
========================================================= */
import { TEXT_FIELDS } from './importopts-model.js';

/* The window: its head (the title, ×), what it is for, the sections (the text format, the
   module's fields), the module's own part (Custom's columns), the files as each was read with
   their own fields, Done. Its title is the module's (`what`); `info`, a module with nothing to
   set (XRPD, SEM: importopts.js importInfo). */
const INTRO = "How this tab's files are read. Automatic is the reading the module does by itself. A change reads every file of the list again from its original bytes, and recomputes; Ctrl+Z undoes it.";
const INFO = 'How each file was read: its format says all the module needs, and there is nothing to set.';
export const boxHtml = (what, u, info)=> `<div class="modal-box io-box" role="dialog" aria-modal="true" aria-label="${u.esc(`Import Options: ${what}`)}" tabindex="-1">
      <div class="confirm-head"><h3 class="txt-head">Import Options <span class="txt-meta">${u.esc(what)}</span></h3><button type="button" class="an-ic confirm-x" data-done aria-label="Close" title="Close">${u.X_SVG(14)}</button></div>
      <p class="txt-meta io-intro">${info ? INFO : INTRO}</p>
      <div class="io-secs"></div>
      <div class="io-extra"></div>
      <div class="rvs-sec io-files-sec"><div class="txt-mini param-head"><span>Files</span></div><div class="io-files"></div></div>
      <div class="dt-modal-foot"><button type="button" class="btn primary" data-done>Done</button></div>
    </div>`;

/* A field: a select of its choices or a numeric field (utils.js takeNum reads it, the
   window's listener), its value `v`; `part` where it goes ('text', 'mod' or a file's name),
   `blank` the words of a file's own Automatic (as set for all files). */
export function fieldHtml(f, v, part, u, blank){
  const at = `data-part="${u.esc(part)}" data-key="${f.key}" title="${u.esc(f.title || '')}" aria-label="${u.esc(f.label)}"`;
  if (f.choices) return `<select class="pg-field" ${at}>${f.choices.map(([k, l], i)=> `<option value="${u.esc(k)}"${k === v ? ' selected' : ''}>${u.esc(i || !blank ? l : blank)}</option>`).join('')}</select>`;
  return `<input type="text" class="pg-field" inputmode="${f.num.whole ? 'numeric' : 'decimal'}" autocomplete="off" ${at} value="${v == null ? '' : u.esc(String(v))}" placeholder="${u.esc(blank && f.def == null ? 'as set above' : 'none')}">`;
}
// A section: its title over its fields, a row each (the name, the field).
const secHtml = (title, defs, vals, part, u)=> `<div class="rvs-sec io-sec"><div class="txt-mini param-head"><span>${u.esc(title)}</span></div><div class="param-grid">${defs.map(f=>
  `<span class="txt-label" title="${u.esc(f.title || '')}">${u.esc(f.label)}</span>${fieldHtml(f, vals[f.key], part, u)}`).join('')}</div></div>`;
// The sections: the text format where the module reads text, then the module's own fields (titled `what`).
export const secsHtml = (spec, o, what, u)=> (spec.text ? secHtml('Text format', TEXT_FIELDS, o.text, 'text', u) : '')
  + (spec.fields && spec.fields.length ? secHtml(what, spec.fields, o.mod, 'mod', u) : '');

/* The files, a block each (a list, not a table: it wraps at a phone's width): its name, what it
   was read as (`read`, plain text; `bad`, not read with these options: in the warning colour),
   and its own fields where it has them (`own`, the keys: EPR's frequency only where its .DSC has
   none). rows: [{ name, read, bad, own }]; none, why (`none`). */
export function filesHtml(rows, defs, o, u, none = 'No file loaded yet: set the options, then drop the files.'){
  if (!rows.length) return `<p class="txt-meta io-none">${u.esc(none)}</p>`;
  return rows.map(r=>{
    const own = (defs || []).filter(f=> !r.own || r.own.includes(f.key)), v = o.per.get(r.name) || {};
    return `<div class="io-file${r.bad ? ' is-bad' : ''}" data-file="${u.esc(r.name)}">
          <div class="io-fname" title="${u.esc(r.name)}">${u.esc(r.name)}</div>
          <div class="io-read">${u.esc(r.read)}</div>${own.length ? `
          <div class="param-grid io-own">${own.map(f=> `<span class="txt-label">${u.esc(f.label)}</span>${fieldHtml(f, v[f.key] ?? (f.choices ? '' : null), r.name, u, 'As set above')}`).join('')}</div>` : ''}
        </div>`;
  }).join('');
}
