/* =========================================================
   GC — THE INTEGRATION CARD'S OPTIONS WINDOW (v631): its markup, plain functions with no page
   (gc-opts.js puts it in the instance's layer; tests/gcinj.test.mjs reads it in Node). u = { esc,
   X_SVG } (utils.js's); m, the card's method as edited (gc-integ-model.js setupIn's: its
   injection methods, gc-inj.js).
========================================================= */
import { winHtml } from './modal.js';
import { INJECTION, CARRIERS, DECLARED, REAL, STANDARD, FACTORS_TEXT, vfOf, tauOf } from './gc-inj.js';
import { sig, fin, plural } from './gc-integ-model.js';

/* The window (modal.js winHtml): what it is for; Methods, a row a method, + Method, the gases'
   note; Files, a row a file (its runs', then its standards'). */
const INTRO = 'The GC method each file of this card was run with: the injection\'s numbers and the carrier gas, as the GC method shows them. Every file is on Standard until you put it on a method of your own (+ Method); no method is read from the files. A change waits for Integrate, as the windows do (one that changes no file\'s results, a name or a method with no file, is taken at once); Ctrl+Z undoes it.';
const GAS_NOTE = `The GC software meters the inlet's flow F = column × (1 + split) + purge with a thermal sensor set for the declared gas: the real flow is F × K<sub>real</sub> / K<sub>declared</sub> (K relative to N₂: ${FACTORS_TEXT}). Each gas's τ₁ is drawn to 1.40 × V/F<sub>real</sub>: V/F as shown for N₂ declared with argon real, where the engine's prior was set on this instrument (an inference elsewhere). V/F is the loop's volume over F as shown; τ₁ prior, its centre.`;
const HEAD = `<tr><th>Method</th>${INJECTION.map(f=> `<th title="${f.title}">${f.label} (${f.unit})</th>`).join('')}<th title="The gas the GC software is told">Declared gas</th><th title="The gas that flows">Real gas</th><th title="The loop's volume over the inlet's flow as shown">V/F (s)</th><th title="Where each gas's τ₁ is drawn">τ₁ prior (s)</th><th></th></tr>`;
export const boxHtml = u => winHtml({ cls: 'gco-box', title: 'Options', sub: 'Integration', intro: INTRO, body: `
      <div class="rvs-sec gco-sec"><div class="txt-mini param-head"><span>Methods</span></div>
        <div class="gco-scroll"><table class="gco-meths"><thead>${HEAD}</thead><tbody></tbody></table></div>
        <button type="button" class="btn btn-sm gco-add" title="A method of your own, a copy of Standard to change">+ Method</button>
        <p class="txt-meta gco-note">${GAS_NOTE}</p></div>
      <div class="rvs-sec gco-sec"><div class="txt-mini param-head"><span>Files</span></div><div class="gco-files"></div></div>` }, u);

/* The methods, a row each: Standard's name fixed and never deleted, the user's a field and ×; the
   injection's four numbers (numeric fields: gc-opts.js takes them with utils.js takeNum), the
   declared and the real gas, V/F as shown and τ₁'s centre (—: no prior). */
export function methodRowsHtml(m, u){
  const s3 = v => v ? sig(v, 3) : '—';
  return m.methods.map((x, i)=>{
    const named = what => u.esc(`${x.name}: ${what}`);
    const num = f => `<td><input type="text" class="pg-field gco-num" inputmode="decimal" autocomplete="off" data-m="${i}" data-k="${f.k}" value="${fin(x.injection[f.k]) ? u.esc(String(x.injection[f.k])) : ''}" placeholder="none" aria-label="${named(`${f.title} (${f.unit})`)}"></td>`;
    const pick = (k, list, what)=> `<td><select class="pg-field" data-m="${i}" data-k="${k}" aria-label="${named(what)}">${list.map(g=> `<option value="${g}"${g === x[k] ? ' selected' : ''}>${CARRIERS[g].label}</option>`).join('')}</select></td>`;
    const name = i ? `<input type="text" class="pg-field gco-name" autocomplete="off" data-m="${i}" data-k="name" value="${u.esc(x.name)}" aria-label="The name of method ${i + 1}">` : `<span class="gco-std">${STANDARD}</span>`;
    const del = i ? `<button type="button" class="an-ic gco-del" data-del="${i}" title="${named('deleted, its files back on Standard')}" aria-label="${u.esc(`Delete ${x.name}`)}">${u.X_SVG(12)}</button>` : '';
    return `<tr data-m="${i}"><td class="gco-mname">${name}</td>${INJECTION.map(num).join('')}${pick('decl', DECLARED, 'the gas the GC software is told')}${pick('real', REAL, 'the gas that flows')}<td class="gco-vf">${s3(vfOf(x))}</td><td class="gco-tau">${s3(tauOf(x))}</td><td>${del}</td></tr>`;
  }).join('');
}

/* The files (rows: gc-integ-model.js optsFiles's, { key, label, title, std, m }), each its box, its
   name and its method; over them a box for all and a choice that puts the files ticked (`ticked`,
   their keys) on a method in one change; the standards under their own title. */
export function filesHtml(m, rows, ticked, u){
  if (!rows.length) return `<p class="txt-meta gco-none">No raw chromatograms loaded yet: every file starts on ${STANDARD}.</p>`;
  const opts = on => m.methods.map((x, i)=> `<option value="${i}"${i === on ? ' selected' : ''}>${u.esc(x.name)}</option>`).join('');
  const n = rows.filter(r=> ticked.has(r.key)).length;
  const bar = `<div class="gco-bar"><label class="gco-all-l"><input type="checkbox" class="gco-all"${n === rows.length ? ' checked' : ''}> All</label>`
    + `<select class="pg-field gco-assign" aria-label="Put the files ticked on a method"${n ? '' : ' disabled'}><option value="">${n ? `Put the ${plural(n, 'file')} ticked on…` : 'Tick files to put them on a method'}</option>${opts(-1)}</select></div>`;
  const row = r => `<div class="gco-file${ticked.has(r.key) ? ' is-ticked' : ''}" data-file="${u.esc(r.key)}"><input type="checkbox" class="gco-tick"${ticked.has(r.key) ? ' checked' : ''} aria-label="${u.esc(`Tick ${r.label}`)}">`
    + `<span class="gco-fname" title="${u.esc(r.title)}">${u.esc(r.label)}</span><select class="pg-field gco-fmeth" aria-label="${u.esc(`The method of ${r.label}`)}">${opts(r.m)}</select></div>`;
  const stds = rows.filter(r=> r.std);
  return bar + rows.filter(r=> !r.std).map(row).join('') + (stds.length ? `<div class="txt-mini gco-sub">Standards (Calibration…)</div>${stds.map(row).join('')}` : '');
}
