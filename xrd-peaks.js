/* =========================================================
   XRPD — the peak analysis (Scherrer).
   A panel of its own on some files: the raw pattern, its smoothing (smooth.js),
   the SNIP baseline and the peaks found on what is left, with their FWHM and, for
   the samples, the Scherrer crystallite size of each. Made for a card (the samples,
   several cards each with its own parameters) or for the instrumental standard (one
   file, its own parameters, and the Caglioti fit of its widths that corrects the
   samples' sizes for the instrument's).
   SPLIT (v552, v561): its calculations, and what its wiring works out (its fields read
   and written, what the plot and the Results draw, the changes to its state), are
   xrd-peaks-model.js's; its words and markup xrd-peaks-html.js's (both tested in Node).
   Here the page: the instance's state (S), its fields, plots, table and add-peak mode, and
   their listeners. Each is a function at module level of S, not a closure inside
   createPeakAnalysis (to v560 one of 908 lines): what a listener holds is what it is handed.
   (v575) Each sample's CIF, chosen among the tab's or read here, names its peaks by its
   phase's reflections, and the Results chart the sizes by species. (v576) The boxes of one
   size seen, the reflections by their hkl.
   (v600) Its window (xrd-win.js): the peaks searched in a part of the pattern alone, under its
   all / one as the other settings. (v606) The card's CIFs in the Rietveld card's phases' list
   (xrd-phases.js), each sample's one of them or none. (v649) Kα₂ taken off by Rachinger where a
   pattern's lines are known with one (xrd-peaks-model.js linesOf): the curve less it drawn, each
   peak's Kα₁ read beside its doublet's, and the sizes, the hkl, the cell's shift, the Results and
   the CSVs twice, the doublet's and the Kα₁'s; the standard's too, its Kα₁ widths fitted apart
   for the samples' Kα₁ sizes. The baseline is always taken off (its box gone).
========================================================= */
import { esc, fmtNum, csvLine, linspace, interpLinear, meanArr, stdArr, boxStats, maxArr, X_SVG, numField, flashFieldInvalid, fitCsvIcons, barNames, barChipYmax, NORM_OPTIONS, normOf, keeper, boxHtml, wireRowMenu, ctlMenu } from './utils.js';
import { svgEl, Plot, axisReadout } from './plot.js';
import { meanStep } from './smooth.js';
import { PLOT_DL_ICON, CSV_ICON } from './modcharts.js';
import { snavHtml, snav } from './snav.js';
import { readCifs, notAddedLines, phaseReflections, drawTicks, instrRead } from './xrd-rv-model.js';
import { phaseList } from './xrd-phases.js';
import { NONE_ID, legendHtml } from './xrd-rv-html.js';
import { winControls, winDraw, winAt, winIdx } from './xrd-win.js';
import { setModal } from './xrd-setmodal.js';
import * as M from './xrd-peaks-model.js';
import * as H from './xrd-peaks-html.js';
import { numText } from './textdata.js';

/* A view (a plot, a table, a chart, a legend) is drawn again only when what it is drawn
   from changed: each keeps the key of its inputs as last drawn, the objects among them by
   a number of their own (idOf: the same object, the same number; a pattern's arrays and a
   processing kept, below, stay the same objects), and its size on the page (sizeOf: 0 when
   out of sight, so that a view drawn hidden is drawn again when shown). Up to v490 every
   edit drew every view of the card again, and a label changed or the standard's peaks did
   so in every card: with 12 patterns, 90 ms for a K changed, 160 for a label. A value
   that is no object is there as itself (a WeakMap takes no such key). */
const ids = new WeakMap();
let nid = 0;
const idOf = o => o == null ? '-' : typeof o !== 'object' && typeof o !== 'function' ? typeof o + ':' + String(o) : ids.get(o) || (ids.set(o, ++nid), nid);
const sizeOf = el => { if (!el) return '-'; const r = el.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); };
// (a plot at the range it was drawn with: not zoomed nor panned)
const atOrigin = P => P.xmin === P._origXmin && P.xmax === P._origXmax && P.ymin === P._origYmin && P.ymax === P._origYmax;
/* A pattern's processing (reprocessOne), kept by its intensities (utils.js keeper): its
   smoothing and baseline by their widths (k1), its peaks by those and the peak search and
   the peaks added and removed by hand (k2); and the standard's instrumental model by its
   processing (modelOf). A tab woken, an undo to widths used before, a card made again
   take them as made (to v517 a card kept its own, and a tab shown again made all again). */
const smoothKept = keeper('xrd-smoothing'), procKept = keeper('xrd-peaks', 8), modelOf = new WeakMap();
/* (v575) A phase's reflections over a pattern's range at a wavelength (xrd-rv-model.js
   phaseReflections), kept by the phase (one object for one CIF: prepOf) for each (v631: the
   range's own and the range widened for a shifted cell, two a pattern); and a sample's assignment
   (xrd-peaks-model.js refinedAssign), by its processing, under its CIF, λ and 2θ (assignOf). */
const reflKept = new WeakMap(), asgKept = new WeakMap();
function reflOf(prep, lam, x0, x1){
  let m = reflKept.get(prep);
  if (!m) reflKept.set(prep, m = new Map());
  const k = lam + '|' + x0 + '|' + x1;
  if (!m.has(k)) m.set(k, phaseReflections(prep, lam, x0, x1));
  return m.get(k);
}
/* utils.js's, modcharts.js's and snav.js's helpers, which need a page to load, as the
   calculations and the markup take them (xrd-peaks-model.js, xrd-peaks-html.js: no page,
   imported by Node's tests too). */
const U = { maxArr, meanArr, stdArr, boxStats, fmtNum, csvLine, esc, X_SVG, linspace, interpLinear, NORM_OPTIONS, PLOT_DL_ICON, CSV_ICON, snavHtml };

// The instructions (xrd-peaks-html.js), over the cards and in the standard's window.
export const PEAKS_INFO = H.PEAKS_INFO;
export const STD_INFO = H.STD_INFO;

/* host: {
     files()          the files analysed (the included samples; the standard's one)
     idx(), step(d)   the sample on show, shared by the cards, and stepping it (samples)
     commit()         a step of the undo history
     instr()          the standard's model { pts, fit } or null (samples)
     changed()        its peaks or sizes changed: the standard's, every card's sizes follow;
                      a card's, its Results section is redrawn by itself
     openStd()        open the standard's modal (samples)
     hidden()         the card is folded: nothing is drawn
     unseen()         its module's instance not on show (a card's; the standard's none): its
                      table and Results not drawn either, the tab's redraw draws them
     cifs()           the tab's CIFs, { file, cif } (samples: every Rietveld card's phases'
                      and every Scherrer card's list's, v575)
     layer            where its settings window and + CIF's menu go (the instance's layer)
   }
   o: { prefix, standard } */
export function createPeakAnalysis(host, root, o){
  const S = makeState(host, root, o);
  wireNotes(S);
  wireModes(S);
  wireFields(S);
  wireWin(S);
  wireNav(S);
  wireCif(S);
  wirePeaks(S);
  return apiOf(S);
}

/* =========================================================
   THE INSTANCE: a card's (the samples') or the standard's; its state S, which every
   function below takes:
     host, root, res, p, std   its host (above), its element, its section of the Results
                          (a card's; the standard's none), its ids' prefix, whether it is
                          the standard's
     $(id)                an element by its id's end, found in the card or its section
                          whether or not they are in the page
     fields               the decimal fields: a setting's key → its input's id's end
     processed            per file: {smoothed, baseline, subtracted, peaks, lines, ka1,
                          ka1Proc (v649: Rachinger's, xrd-peaks-model.js processingOf), k1, k2}
     manualPeaks          per file: array of manually added 2θ positions
     removedPeaks         per file: array of removed peaks' detected 2θ positions
     paramMode            per-field mode: 'shared' | 'per' (xrd-peaks-model.js modeDef:
                          peak-search fields per-sample, the rest shared; the standard's
                          all shared)
     shared               shared param values (xrd-peaks-model.js FIELD_DEF; the
                          standard's own start unsmoothed: sharedDef)
     perParams            per-sample param overrides (indexed by file idx): {smoothPts,
                          snipPts, pkHeight, pkProm, pkDist, K, lambda, win}
     cifs                 per file: its CIF, { file, cif }, or null (v575: its species, whose
                          reflections name its peaks)
     list                 the card's CIFs, { file, cif } (v606: its phases' list, xrd-phases.js,
                          with every sample's: xrd-peaks-model.js cifList)
     sizeBy               what the crystallite-size box plot is by: each sample's peaks of its
                          species ('sample'), or each reflection of a species, over its
                          samples ('peak'; to v574 each reflection the samples shared)
     norm                 the Results' normalisation
     panel                selection/hover state of the peak table and plot: { sel, hov }
     ana, stack           the plot (the pattern on show) and the Results' stacked patterns
     fullView             the plot's next drawing at its full range: the sample on show
                          changed while the card was folded (show), as it is drawn when
                          that happens unfolded (v568; to v567 the card unfolded drew the
                          new sample at the zoom it had on the other); so too a file left
                          out, taken in or removed, or a state loaded (refresh: v569)
     K                    each view's key or markup as last drawn (ana: the plot's, table,
                          cag: the Caglioti box's, stack, stackLeg: its legend's, size: the
                          size chart's, chips, note: its note's; cifNote: the note under the
                          CIFs' list)
     cardName             the card's name, its downloads'
     cifBox, cifSaid      its CIFs' list (xrd-phases.js), and what the last CIFs read said
                          (their refusal), under it
     hoverRaf             the frame a mark's hover is cleared in
     winC                 its window's controls (xrd-win.js winControls), in its settings window
     set                  its settings window (Settings…, xrd-setmodal.js: v608; the standard's v609)
     nav                  its sample selector (snav.js; none on the standard's)
     A                    its add-peak mode: { on, idx (the guide's index on the pattern),
                          btn, svg, onKey (its document listener) }
     ac                   the listeners of its CIFs' list (+ CIF's menu among them), off as it goes
========================================================= */
function makeState(host, root, o){
  const p = o.prefix, std = !!o.standard;
  root.innerHTML = H.cardHtml(p, std, U);
  // A card's section of the Results: the patterns stacked, and the crystallite sizes.
  const res = std ? null : document.createElement('div');
  if (res){
    res.className = 'res-an';
    res.innerHTML = H.resHtml(p, U);
  }
  const S = {
    host, root, res, p, std,
    $: id => root.querySelector('#' + p + id) || (res && res.querySelector('#' + p + id)) || (S.set && S.set.el.querySelector('#' + p + id)),
    fields: M.fieldInputs(std),
    processed: [], manualPeaks: [], removedPeaks: [], perParams: [], cifs: [], list: [],
    paramMode: { ...M.modeDef(std) }, shared: { ...M.sharedDef(std) },
    sizeBy: 'sample', norm: 'global',
    panel: { sel:null, hov:null }, ana: null, stack: null, fullView: false,
    K: { ana: '', table: '', cag: '', stack: '', stackLeg: '', size: '', chips: '', note: '', cifNote: '' },
    cardName: '', cifBox: null, cifSaid: '', hoverRaf: null, winC: null, nav: null, A: null, ac: new AbortController(), set: null,
  };
  // The settings window (Settings…, v608): the samples' window, K and λ, each with its chip; the
  // standard's window (v609).
  S.set = setModal({ layer: host.layer, html: H.setModalHtml(p, std), button: S.$('Settings'), signal: S.ac.signal });
  return S;
}
// What it gives xrd.js.
function apiOf(S){
  return {
    res: S.res,
    // The per-sample arrays, for the file list to keep aligned with the included files.
    slots: key => M.slotsOf(S, key),
    addFile(){ M.addEntry(S); },
    // The standard's file replaced or taken away: its own peaks go with it.
    resetFile(){ M.freshEntries(S, files(S)); },
    clear(){ M.clearEntries(S); },
    refresh: preserveView => refresh(S, preserveView),
    // Another sample on show (the cards share it).
    show(){ setAddMode(S, false); S.panel.sel = S.panel.hov = null; writeStoreToInputs(S); updateView(S); renderTable(S); },
    /* The card folded by its arrow, the standard's window closed: a peak being placed is
       left, as by + Add peak again (its button off, the guide gone). Up to v499 it stayed
       on, unseen, until the next key dropped it: a card unfolded again had it still on. */
    disarm(){ setAddMode(S, false); },
    // The standard changed: the corrected sizes, here and in the Results.
    sizesChanged(){ if (files(S).length){ renderTable(S); renderResults(S); } },
    // A label or a colour changed, the card unfolded, the tab on show again or resized: each
    // view drawn again where what it shows changed.
    redraw(){ if (files(S).length){ updateView(S, true); renderTable(S); renderResults(S); } },
    // What it shows beside its state (xrd.js shows; xrd-peaks-model.js showsOf).
    shows: ()=> M.showsOf(S.panel),
    showNext: v => M.showNext(S.panel, v),
    instrModel: ()=> instrModel(S),
    // Its CIFs, for the tab's other cards' + CIF (xrd.js cifPool; v575, v606 its list's).
    cifs: ()=> M.cifList(S.list, S.cifs),
    // The downloads named after the card ("<name> - peaks.csv"), the size chart's by what it shows.
    setName: n => setName(S, n),
    csvEntries: pre => csvEntries(S, pre),
    destroy: ()=> destroy(S),
    snapshot: ()=> M.stateOf(S),
    restore: s => restore(S, s),
  };
}
const files = S => S.host.files();
const curIdx = S => S.std ? 0 : S.host.idx();
// Get params for a specific file index (respects per-field shared/per mode)
const paramsOf = (S, i)=> M.fileParams(S.perParams[i] || {}, S.paramMode, S.shared);
// Every file's, in order.
const paramsAll = S => files(S).map((_, k)=> paramsOf(S, k));

/* ---- The fields ----
   With no file a field, the box, the chips and the λ preset set the stored values all the
   same, for the files to come, as a step of the history (up to v484 a field and the box
   were not kept: the next refresh put the stored values back in them). */
// The widths' hints as they are typed (and as they are left: a value refused is set back
// with no input event); the size chart's chips.
function wireNotes(S){
  for (const id of ['Smooth', 'BlWin']) ['input', 'blur'].forEach(t=> S.$(id).addEventListener(t, ()=> syncHints(S)));
  if (S.res) S.res.addEventListener('click', e=> onSizeBy(S, e));
}
function onSizeBy(S, e){
  const b = e.target.closest('[data-size-by]');
  if (!b || b.disabled || b.dataset.sizeBy === S.sizeBy) return;
  S.sizeBy = b.dataset.sizeBy;
  renderSizeChart(S);
  S.host.commit();
}
// Per-field shared/per-sample toggles (one segmented control per editable field), and
// the Results' normalisation.
function wireModes(S){
  if (S.std) return;
  Object.entries(M.TOGGLES).forEach(([tid, key])=> S.$('Mode' + tid).addEventListener('click', ()=> onMode(S, tid, key)));
  S.$('Norm').addEventListener('change', e=> onNorm(S, e));
}
function syncModeButtons(S){
  if (S.std) return;
  Object.entries(M.TOGGLES).forEach(([tid, key])=>{ const c = S.$('Mode' + tid); if (c) c.textContent = S.paramMode[key]==='shared' ? 'all' : 'one'; });
}
// A chip switched (xrd-peaks-model.js switchMode), from the value currently displayed on
// the graph for its field (the baseline's width with its box: one chip for both).
function onMode(S, tid, key){
  const cur = paramsOf(S, curIdx(S));
  const mode = M.switchMode(S, key, cur, files(S).length);
  S.$('Mode' + tid).textContent = mode==='shared' ? 'all' : 'one';
  writeStoreToInputs(S);
  if (files(S).length){
    if (!M.SIZE_ONLY.has(key)){
      if (mode==='shared') reprocessAll(S); else reprocessOne(S, curIdx(S));
    }
    // (λ's chip too: the sample on show's λ may change, and its ticks with it)
    updateView(S, true);
    renderTable(S); renderResults(S);
  }
  S.host.commit();
}
function onNorm(S, e){
  S.norm = normOf(e.target.value);
  if (files(S).length) renderResults(S);
  S.host.commit();
}
// Each field, a numeric one (utils.js numField: a number, at least its least, else refused and
// set back).
function wireFields(S){
  Object.entries(S.fields).forEach(([key, id])=> numField(S.$(id), { min: M.FIELD_MIN[key] }, ()=> onField(S, key)));
}
function onField(S, key){
  readInputsToStore(S);
  writeStoreToInputs(S);
  if (!files(S).length){ S.host.commit(); return; }
  // (only the Scherrer size changes, K's; λ processes, kept where the lines Rachinger takes off
  // are the same, its ticks and sizes drawn again)
  if (M.SIZE_ONLY.has(key)){ updateView(S, true); renderTable(S); renderResults(S); S.host.commit(); return; }
  // Peak deletions reset only when this peak-search field changes
  if (M.PEAK_SEARCH.has(key)) M.clearRemoved(S, key, curIdx(S));
  rerun(S, M.modeOf(key));
}
// A field's change processed (m: its chip): every sample's under "all", else the one on
// show's; the analysis is live.
function rerun(S, m){
  if (S.paramMode[m]==='shared') reprocessAll(S); else reprocessOne(S, curIdx(S));
  updateView(S, true);
  renderTable(S); renderResults(S);
  S.host.changed();
  S.host.commit();
}
// Read inputs into the appropriate store for the sample on show; with no file, every
// value into the shared ones, those a file loaded starts from (xrd-peaks-model.js
// fieldIn, takeInputs).
function readInputsToStore(S){
  const k = curIdx(S), vals = {};
  for (const key in S.fields){
    const el = S.$(S.fields[key]);
    vals[key] = M.fieldIn(key, el.value);
  }
  M.takeInputs(S, k, vals, files(S).length);
}
// Push stored values for the sample on show into the input fields
function writeStoreToInputs(S){
  const pr = paramsOf(S, curIdx(S));
  for (const key in S.fields) S.$(S.fields[key]).value = numText(pr[key]);
  if (!S.std){ S.$('Norm').value = S.norm; syncLambdaSelect(S); renderCifs(S); syncSetWho(S); }
  syncHints(S);
  syncWin(S);
}
// Whose a value under one is, over the settings window's fields: the sample on show (its name
// and place, as its selector says them); with no file, every sample's to come.
function syncSetWho(S){
  const fs = files(S), k = curIdx(S), el = S.$('SetWho');
  const t = fs.length ? `Under one, the values are the sample on show's: ${fs[k].label} (${k + 1} of ${fs.length}). Under all, every sample's.` : 'No sample yet: the values every sample loaded starts from.';
  if (el.textContent !== t) el.textContent = t;
}
/* The window (xrd-win.js): Whole or Partial, its ends typed or its lines dragged, for the
   sample on show (its own under one, every sample's under all), a step; the peaks searched
   again where it applies, as a field's change does. With no file it is not chosen: Partial
   opens on a pattern's range. */
function wireWin(S){
  S.winC = winControls(S.$, {
    get: ()=>{ const k = curIdx(S), f = files(S)[k]; return { w: paramsOf(S, k).win, x: f ? f.x : null }; },
    set: w => winChosen(S, w),
  }, { numField, flashFieldInvalid });
}
const syncWin = S => S.winC.sync(!files(S).length);
function winChosen(S, w){
  M.setWin(S, curIdx(S), w, files(S).length);
  syncWin(S);
  rerun(S, 'win');
}
// What each width spans in °2θ of the pattern on show (the standard's: its file), in its
// field after its points (xrd-peaks-model.js widthHint).
function syncHints(S){
  const fs = files(S), f = fs[Math.min(curIdx(S), fs.length - 1)], st = f ? meanStep(f.x) : NaN;
  for (const id of ['Smooth', 'BlWin']){
    const el = S.$(id), out = S.$(id + 'Deg');
    const { t, tip } = M.widthHint(id, el.value, st, f && f.label);
    if (out.textContent !== t) out.textContent = t;
    if (out.title !== tip) out.title = tip;
  }
}
// Keep the wavelength preset selector in step with the numeric λ value: pick the
// matching source preset (else "Custom"), and lock the value field unless Custom.
function syncLambdaSelect(S){
  const inp = S.$('Lambda'), sel = S.$('LambdaSel');
  if (!inp || !sel) return;
  const matched = M.presetOf(inp.value, [...sel.options].map(q=> q.value));
  sel.value = matched;
  inp.readOnly = (matched !== 'custom');
}
// The samples' wavelength preset, the arrows, the standard's button and the selector.
function wireNav(S){
  if (S.std) return;
  const sel = S.$('LambdaSel'), inp = S.$('Lambda');
  sel.addEventListener('change', ()=> onPreset(sel, inp));
  syncLambdaSelect(S);
  S.$('Prev').onclick = ()=> S.host.step(-1);
  S.$('Next').onclick = ()=> S.host.step(1);
  S.$('Std').onclick = ()=> S.host.openStd();
  // (its list: any sample, straight; snav.js)
  S.nav = snav(S.$('Prev').closest('.snav'), { count: ()=> files(S).length, index: ()=> curIdx(S), label: i=> files(S)[i].label, go: i=> S.host.step(i - curIdx(S)) });
}
// Wavelength preset selector: choosing a source fills + locks the λ value and
// recomputes (the field's change: taken and shown as one typed is); "Custom" unlocks the
// field for a free value.
function onPreset(sel, inp){
  if (sel.value === 'custom'){ inp.readOnly = false; inp.focus(); if (inp.select) inp.select(); }
  else { inp.readOnly = true; inp.value = sel.value; inp.dispatchEvent(new Event('change', { bubbles:true })); }
}

/* ---- The processing ----
   A pattern's processing is kept while what it is made from is the same (its arrays
   never change: xrd.js), so that what is drawn from it is not drawn again: the smoothing
   and the baseline by the 2θ, the intensities and their widths (k1), the peaks by those,
   the variance factors, the peak search and the peaks added and removed by hand (k2:
   xrd-peaks-model.js procKeys).
   Up to v490 every edit made both anew for every pattern it touched or not (a shared
   field, a restore), and a peak-search field the smoothing and the baseline too. */
function reprocessOne(S, i){
  const f = files(S)[i], L = linesOf(S, i), { k1, k2 } = M.procKeys(f, paramsOf(S, i), S.manualPeaks[i], S.removedPeaks[i], idOf, L);
  S.processed[i] = procKept(f.y, k2, ()=> processOf(S, i, f, k1, k2, L));
}
// (xrd-peaks-model.js: the smoothing and the baseline, kept by k1, then the peaks; v649, their
// Kα₁ where a Kα₂ is taken off)
function processOf(S, i, f, k1, k2, L){
  const pr = paramsOf(S, i);
  const sm = smoothKept(f.y, k1, ()=> M.smoothingOf(f.x, f.y, pr));
  return { ...M.processingOf(f, sm, pr, S.manualPeaks[i], S.removedPeaks[i], U, L), k1, k2 };
}
/* (v649) The lines Rachinger takes off file i's pattern (xrd-peaks-model.js linesOf): its file's
   (xrd-rv-model.js instrRead: an XRDML file's header, a text file's reading with its Import
   Options; not kept on its record), else a sample's λ's tube's; the standard has no λ, its file's
   alone. */
const linesOf = (S, i)=> M.linesOf(instrRead(files(S)[i]), S.std ? NaN : paramsOf(S, i).lambda);
function reprocessAll(S){
  S.processed = [];
  for (let i=0; i<files(S).length; i++) reprocessOne(S, i);
}
// The standard's peaks the instrumental width is taken from, in 2θ order, and the
// Caglioti fit to them (null with fewer than 3), its doublets' and (v649) its Kα₁ widths'
// (xrd-peaks-model.js stdModelOf). Null with no file. Kept by the standard's processing
// (modelOf): one object, which the samples' views take among their inputs (up to v490 made
// anew for each size read, a fit each time).
function instrModel(S){
  if (!S.std || !files(S).length || !S.processed[0]) return null;
  let m = modelOf.get(S.processed[0]);
  if (m) return m;
  modelOf.set(S.processed[0], m = M.stdModelOf(S.processed[0]));
  return m;
}
// The samples' correction, from the standard's model (host.instr).
const instrOf = S => S.std ? null : S.host.instr();
/* Sample k's assignment (xrd-peaks-model.js refinedAssign, its cell's shift refined from its peaks,
   v631: null with no CIF), kept (asgKept, by its processing); (v649, k1) its Kα₁ peaks' (its
   processing's ka1Proc, at λ₁, each a line alone), kept by those (null where no Kα₂ is taken off). */
function assignOf(S, k, k1 = false){
  const pr = S.processed[k], q = S.cifs[k], f = files(S)[k], on = pr && (k1 ? pr.ka1Proc : pr);
  if (S.std || !on || !q || !f) return null;
  const lam = k1 ? pr.lines.l1 : paramsOf(S, k).lambda, key = [idOf(q), lam, idOf(f.x)].join('|'), c = asgKept.get(on);
  if (c && c.key === key) return c.A;
  const A = M.refinedAssign(f, on, lam, q, reflOf, k1);
  asgKept.set(on, { key, A });
  return A;
}
// Sample k's readings (xrd-peaks-model.js pipesOf: the doublet's and, where a Kα₂ is taken off,
// the Kα₁'s, each with the standard's model and its assignment); every sample's.
const pipesOf = (S, k)=> M.pipesOf(S.processed[k], paramsOf(S, k), instrOf(S), assignOf(S, k), assignOf(S, k, true));
const pipesAll = S => files(S).map((_, k)=> pipesOf(S, k));
// Re-derive everything downstream of a peak edit (add/remove/reset) on file `idx`.
function refreshAfterPeakEdit(S, idx){
  reprocessOne(S, idx);
  updateView(S, true);
  renderTable(S);
  renderResults(S);
  S.host.changed();
  S.host.commit();
}
// Everything again from the files: after a change to them (added, removed, left out,
// reordered, read again), or a state loaded. A peak being placed is dropped: its index
// may be on another pattern than the one now on show (to v473 kept while there were
// files: a standard replaced by a shorter one left it past the end, and Enter threw).
function refresh(S, preserveView){
  setAddMode(S, false);
  // (with no file the fields and the chips too: they show what a file loaded will take)
  if (!files(S).length){ S.processed = []; S.panel.sel = S.panel.hov = null; writeStoreToInputs(S); syncModeButtons(S); updateView(S); renderTable(S); return; }
  reprocessAll(S);
  writeStoreToInputs(S);
  syncModeButtons(S);
  updateView(S, preserveView);
  // (its tab not on show, or its turn after a project opened not come: its table and Results
  // drawn as it is, redraw; v591, to v590 drawn unseen)
  if (S.host.unseen && S.host.unseen()) return;
  renderTable(S);
  renderResults(S);
}

/* ---- The plot: raw, smoothed, SNIP baseline, peaks (no fit). Each pattern is
   normalised to its own smoothed max (= 1). (v629) Under it, a sample with a CIF has its
   phase's ticks, as the Rietveld card's before a refinement (xrd-rv-model.js drawTicks), where
   its assignment puts its reflections (xrd-peaks-model.js anaTicks). ---- */
// The plot drawn from the pattern, its processing (v649: its Kα₁ curve where a Kα₂ is taken off,
// dashed over the smoothing, its legend's entry shown then) and its ticks (its assignment and its
// CIF's colour), as last drawn: the same again, it stays as it is (kept in view, as preserveView
// keeps it; else only where not zoomed). Kept in view, its height follows what is drawn where the ticks
// change it (a CIF given or taken away), as the Rietveld card's does; else its zoom too.
function drawAnalysisInto(S, idx, preserveView){
  const f  = files(S)[idx];
  const pr = S.processed[idx];
  if (!f || !pr) return;
  const svgNode = S.$('Svg'), A = assignOf(S, idx), color = M.cifColor(S.list, S.cifs, S.cifs[idx]);
  const key = [idx, idOf(f.x), idOf(f.y), idOf(pr), idOf(A), color, sizeOf(svgNode)].join('|');
  if (S.ana && key === S.K.ana && (preserveView || atOrigin(S.ana))){ highlightPanel(S); return; }
  S.K.ana = '';
  const prevPlot = S.ana, T = M.anaTicks(f, A, color);
  const prev = (preserveView && prevPlot) ? {xmin:prevPlot.xmin, xmax:prevPlot.xmax, ymin:prevPlot.ymin, ymax:prevPlot.ymax, y0:prevPlot._origYmin} : null;
  const D = M.anaOf(f, pr, U);
  const plot  = new Plot(svgNode, {xlabel:'2θ (°)', ylabel:'Intensity (a. u.)', noYTickLabels:true});
  plot.attachTools(svgNode.closest('.plot-wrap'));
  plot.setRange(...T.range);
  if (prev){ plot.xmin=prev.xmin; plot.xmax=prev.xmax; if (prev.y0 === T.range[2]){ plot.ymin=prev.ymin; plot.ymax=prev.ymax; } }
  plot.drawAxes();
  // (its window, Partial: the pattern shaded outside it, its lines dragged, v600)
  const w = paramsOf(S, idx).win;
  winDraw(plot, w, f.x, { fixed: false, drag: nw => S.winC.show(nw), drop: nw =>{ if (nw !== w) winChosen(S, nw); } });
  S.root.querySelectorAll('.lg-win').forEach(e=>{ e.hidden = !w.on; });
  plot.line(f.x, D.raw,      '#6a7585', 1);
  plot.line(f.x, D.smoothed, '#3aa0ff', 1.4);
  plot.line(D.dense, D.base, '#ff9933', 1.2);
  if (D.ka1) plot.line(f.x, D.ka1, M.KA1_COLOR, 1.3, '5,3');
  S.root.querySelectorAll('.lg-ka1').forEach(e=>{ e.hidden = !D.ka1; });
  D.peakMarks.forEach(mk=> plot.vline(mk.pos, M.PEAK_BASE, false));
  // (over the peaks' lines, v631, the user's request: a named peak's line hid its tick)
  drawTicks(plot, T.groups, T.fr, true);
  const lg = S.root.querySelector('.lg-ticks'), lh = legendHtml(T.groups.map(g=> [g.color, g.name]));
  if (lg.innerHTML !== lh) lg.innerHTML = lh;
  lg.hidden = !T.groups.length;
  S.ana = plot;
  plot._peakMarks = D.peakMarks;
  plot._fwhmMarks = D.fwhmMarks;
  plot._onView = ()=>{ buildInteractiveMarks(S, plot); highlightPanel(S); };
  buildInteractiveMarks(S, plot);
  highlightPanel(S);
  S.K.ana = key;
}
// The sample on show (the standard's file), its plot and its label. Folded, not drawn: a
// drawing that keeps no zoom (another sample, the files changed, a state loaded) is owed at
// the full range when it unfolds (fullView).
function updateView(S, preserveView){
  const fs = files(S);
  // (the selector: none on the standard's, its window names it)
  if (S.nav) S.nav.update();
  if (!preserveView && S.host.hidden()) S.fullView = true;
  if (!fs.length || !S.processed.length) return;
  const k = Math.min(curIdx(S), fs.length - 1);
  if (S.host.hidden()) return;
  drawAnalysisInto(S, k, preserveView && !S.fullView);
  S.fullView = false;
}
// Recolour the plot's peak vlines AND their FWHM markers from the selection/hover
// (matched by shared _value = peak position: xrd-peaks-model.js markStyles).
function highlightPanel(S){
  const plot = S.ana; if (!plot) return;
  const all = [...plot.gOverlay.querySelectorAll('line:not(.xrd-win)')];
  const peakLines = all.filter(el=>el._value!==undefined && !el._fwhm && !el._hit);
  const fwhmSegs  = all.filter(el=>el._fwhm && !el._hit);
  const st = M.markStyles(peakLines.map(el=> el._value), fwhmSegs.map(el=> el._value), S.panel.sel, S.panel.hov);
  peakLines.forEach((el, i)=>{ el.setAttribute('stroke', st.peaks[i][0]); el.setAttribute('stroke-width', st.peaks[i][1]); });
  fwhmSegs.forEach((el, i)=>{ el.setAttribute('stroke', st.fwhm[i][0]); el.setAttribute('stroke-width', st.fwhm[i][1]); });
}
// (Re)build the interactive overlay marks for a plot: visible FWHM segments plus the
// invisible thick hit lines for both peaks and FWHM markers. Called after every
// axis redraw (via _onView) since gOverlay is cleared on each refresh.
function buildInteractiveMarks(S, plot){
  if (!plot) return;
  const g = plot.gOverlay;
  g.querySelectorAll('.xrd-mark').forEach(e=>e.remove());
  const xlo = Math.min(plot.xmin, plot.xmax), xhi = Math.max(plot.xmin, plot.xmax);
  // FWHM markers (visible dark-red segment + horizontal hit line)
  (plot._fwhmMarks || []).forEach(mk=>{
    const y  = plot.py(mk.y);
    const xa = plot.px(mk.x0), xb = plot.px(mk.x1);
    const seg = svgEl('line',{x1:xa,x2:xb,y1:y,y2:y,stroke:M.FWHM_BASE,'stroke-width':2.2,'stroke-linecap':'round','pointer-events':'none','class':'xrd-mark'});
    seg._fwhm = true; seg._value = mk.pos;
    g.appendChild(seg);
    const hit = svgEl('line',{x1:xa,x2:xb,y1:y,y2:y,stroke:'transparent','stroke-width':16,'cursor':'pointer','class':'xrd-mark'});
    hit._hit = true;
    addMarkHover(S, hit, mk.pos);
    g.appendChild(hit);
  });
  // Peak hit lines (invisible, full-height, vertical)
  const {h} = plot.size(); const m = plot.margin;
  (plot._peakMarks || []).forEach(mk=>{
    if (mk.pos < xlo || mk.pos > xhi) return;
    const px = plot.px(mk.pos);
    const hit = svgEl('line',{x1:px,x2:px,y1:m.t,y2:h-m.b,stroke:'transparent','stroke-width':16,'cursor':'pointer','class':'xrd-mark'});
    hit._hit = true;
    addMarkHover(S, hit, mk.pos);
    g.appendChild(hit);
  });
}
// Twin invisible thick "hit" line as a hover listener (à la Tauc draggable bars),
// so peaks and FWHM markers have a fat, responsive target. Scheduled clear on leave
// is cancelled by any enter within the same frame, avoiding flicker when the pointer
// slides between a peak's vertical hit line and its horizontal FWHM hit line.
function addMarkHover(S, el, pos){
  el.addEventListener('pointerenter', ()=>{
    const plot = S.ana;
    if (!plot || plot._mode) return;            // pan/zoom armed
    if (S.A.on) return;                         // placing a manual peak
    if (S.hoverRaf){ cancelAnimationFrame(S.hoverRaf); S.hoverRaf=null; }
    setHover(S, pos);
  });
  el.addEventListener('pointerleave', ()=>{
    if (S.hoverRaf) cancelAnimationFrame(S.hoverRaf);
    S.hoverRaf = requestAnimationFrame(()=>{ S.hoverRaf=null; setHover(S, null); });
  });
}
// Toggle the transient 'hovering' class on the row nearest the hover pos.
function updateRowHover(S){
  const wrap = S.$('PeakTableWrap'); if (!wrap) return;
  const rows = [...wrap.querySelectorAll('.peak-row')];
  const best = M.nearestOf(rows.map(r=> parseFloat(r.dataset.pos)), S.panel.hov);
  rows.forEach((r, i)=>r.classList.toggle('hovering', i === best));
}
// Transient hover (peak + associated row), distinct from selection.
function setHover(S, pos){
  if (pos===S.panel.hov) return;
  S.panel.hov = pos;
  highlightPanel(S);
  updateRowHover(S);
}
// Permanent selection toggle.
function selectPeak(S, pos){
  S.panel.sel = M.toggled(S.panel.sel, pos);
  renderTable(S); highlightPanel(S);
}
function clearSelection(S){ if (S.panel.sel!=null){ S.panel.sel=null; renderTable(S); highlightPanel(S); } }

/* ---- The peak table ---- */
// Classic (peak-search) table (xrd-peaks-html.js peakTableHtml): 2θ, rel intensity,
// classic FWHM, size (corrected for the instrument where a standard is in use); v649, each
// peak's Kα₁ beside where a Kα₂ is taken off.
// (as last drawn: the sample, its processing, its K and λ, the standard's model, the peak
// picked, and whether it was laid out, for its CSV icon, fitted only on the page; the same
// again, the rows and their handlers stay)
function renderTable(S){
  const wrap = S.$('PeakTableWrap');
  if (!wrap) return;
  if (S.std) renderCaglioti(S);
  const fs = files(S), idx = Math.min(curIdx(S), fs.length - 1);
  const kp = fs.length && S.processed[idx] && !S.std ? paramsOf(S, idx) : null;
  const key = !fs.length || !S.processed[idx] ? 'none' : [idx, idOf(S.processed[idx]), ...(kp ? [kp.K, kp.lambda, idOf(instrOf(S)), idOf(assignOf(S, idx)), idOf(assignOf(S, idx, true))] : []), S.panel.sel, wrap.getClientRects().length > 0].join('|');
  if (key === S.K.table) return;
  S.K.table = key;
  if (!fs.length || !S.processed[idx]){ wrap.innerHTML=''; const rb = S.$('PkReset'); if (rb) rb.style.display = 'none'; fitCsvIcons(S.root); return; }
  paintTable(S, wrap, idx);
}
// The table of file idx's kept peaks (its reset button shown where it has peaks added or
// removed by hand), its rows' listeners.
function paintTable(S, wrap, idx){
  const resetBtn = S.$('PkReset');
  const hasManual = (S.manualPeaks[idx]||[]).length > 0;
  const hasRemoved = (S.removedPeaks[idx]||[]).length > 0;
  if (resetBtn) resetBtn.style.display = (hasRemoved || hasManual) ? '' : 'none';
  const pks = S.processed[idx].peaks.filter(pk=>!pk.removed);
  if (!pks.length){ wrap.innerHTML = H.NO_PEAKS; return; }
  const pr = S.processed[idx], P = pipesOf(S, idx), { dbl: d, ka1: q } = P;
  wrap.innerHTML = H.peakTableHtml(pks, { std: S.std, fp: d.fp, picked: S.panel.sel, A: d.A, pr, P,
    st: S.std ? null : M.sampleSizes(pr, d.fp, d.m, false, U, d.A), st1: S.std || !q ? null : M.sampleSizes(q.pr, q.fp, q.m, false, U, q.A, 'ka1') }, U);
  wireRows(S, wrap, idx);
  fitCsvIcons(S.root);
}
// A row hovered and picked; a peak's × (xrd-peaks-model.js dropPeak).
function wireRows(S, wrap, idx){
  wrap.querySelectorAll('.peak-row').forEach(row=>{
    const pos = parseFloat(row.dataset.pos);
    row.addEventListener('mouseenter', ()=> setHover(S, pos));
    row.addEventListener('mouseleave', ()=> setHover(S, null));
    row.addEventListener('click', e=>{
      if (e.target.closest('.peak-del')) return;
      selectPeak(S, pos);
    });
  });
  wrap.querySelectorAll('.peak-del').forEach(btn=>{
    btn.addEventListener('click', e=>{
      e.stopPropagation();
      M.dropPeak(S, idx, parseFloat(btn.dataset.det), btn.dataset.manual === '1');
      refreshAfterPeakEdit(S, idx);
    });
  });
}
// The standard's Caglioti fit, in the right-hand column, a curve not physical flagged
// under it (xrd-peaks-html.js stdFitsHtml: v649, its Kα₁ widths' too).
function renderCaglioti(S){
  const box = S.$('Cag'), alert = S.$('CagAlert');
  if (!box || !alert) return;
  const m = instrModel(S), key = files(S).length + '|' + idOf(m);
  if (key === S.K.cag) return;
  S.K.cag = key;
  const c = H.stdFitsHtml(m, files(S).length);
  alert.innerHTML = '';
  box.innerHTML = c.box;
  if (c.alert) alert.innerHTML = c.alert;
}

/* ---- Results (a card's): the patterns stacked, and the crystallite sizes ---- */
function renderResults(S){
  if (!S.res || !files(S).length || !S.processed.length) return;
  // Analysis: smoothed − SNIP baseline
  drawStackedResults(S, S.processed.map(pr=>pr.subtracted));
  renderSizeChart(S);
}
// Stacked, baseline-subtracted overview. `curves[k]` holds each sample's raw
// (un-offset) trace on its own x axis; null entries (e.g. no fit) are skipped.
// The plot as last drawn: the patterns, their curves and colours, the normalisation, its
// size. A label is no part of it: the legend's (written again alone), and the name the
// figure composer gives its trace (set in place).
function drawStackedResults(S, curves){
  const fs = files(S), shown = M.stackShown(fs, curves);
  const svg = S.$('ResSvg'), legend = S.$('ResLegend');
  const leg = H.stackLegendHtml(fs, shown, U);
  if (leg !== S.K.stackLeg){ S.K.stackLeg = leg; legend.innerHTML = leg; }
  const key = [S.norm, sizeOf(svg), ...shown.map(k=> [fs[k].name, fs[k].color, idOf(fs[k].x), idOf(curves[k])].join(':'))].join('|');
  if (S.stack && key === S.K.stack){
    const lab = new Map(shown.map(k=> [fs[k].name, fs[k].label]));
    S.stack._stored.forEach(e=>{ if (lab.has(e.key)) e.label = lab.get(e.key); });
    return;
  }
  S.K.stack = '';
  const St = M.stackOf(fs, curves, shown, S.norm, U);
  const plot = S.stack = new Plot(svg, {xlabel:'2θ (°)', ylabel:'Intensity (a. u.)', noYTickLabels:true});
  plot.attachTools(plot.svg.closest('.plot-wrap'));
  plot.setRange(...St.range);
  plot.drawAxes();
  // Draw the stacked trace, but hand the composer the un-offset CSV values.
  St.traces.forEach(({ k, y, norm1 })=> plot.line(fs[k].x, y, fs[k].color, 1.3, undefined,
    { raw: { xs: fs[k].x, ys: norm1 }, label: fs[k].label, key: fs[k].name }));
  S.K.stack = key;
}
/* What the size chart shows (v575; to v574 every sample, and by peak the reflections the
   samples shared, matched by position): the samples' assignments (A) and how many have a
   CIF (n), its rows by what the chips ask (by peak where a peak is assigned: ok), the
   species and the series (xrd-peaks-model.js sizeRows, speciesOf, sizeSeries), each in its
   species' colour in the list (cifColors, v631). */
function sizeView(S){
  const fs = files(S), P = pipesAll(S), A = P.map(p=> p.dbl.A);
  const byPeak = M.sizeRows('peak', fs, P, U), ok = byPeak.length > 0, by = ok ? S.sizeBy : 'sample';
  const rows = by === 'peak' ? byPeak : M.sizeRows('sample', fs, P, U);
  // (each species in its colour in the card's list, v631)
  const col = M.cifColors(M.cifPhases(S.list, S.cifs));
  return { A, n: A.filter(Boolean).length, ok, by, rows, SER: M.sizeSeries(rows, M.speciesOf(A), name => col.get(name)) };
}
// The chart as last drawn: what it draws (its rows, series, the chips in its corner) and its
// size; the chips and the note under it as last written.
function renderSizeChart(S){
  const chips = S.$('SizeBy'), note = S.$('SizeByNote'), svg = S.$('SizeBarSvg');
  const V = sizeView(S);
  // Two chips, one at a time; with no sample with a CIF, none.
  const ch = H.sizeChipsHtml(V.n, V.ok, V.by);
  if (chips && ch !== S.K.chips){ S.K.chips = ch; chips.innerHTML = ch; }
  // (shown before it is measured: one hidden measures nothing)
  const hide = !files(S).length || !S.processed.length || !M.sizeTops(V.rows, V.SER).length;
  if (svg && !hide){ svg.style.display = ''; svg.closest('.plot-wrap').style.display = ''; }
  const key = hide ? 'none' : JSON.stringify([V.rows, V.SER, ch, sizeOf(svg)]);
  if (key !== S.K.size){ S.K.size = ''; drawSizeBarChart(S, V.rows, V.SER, chips); S.K.size = key; }
  // What it leaves out: the samples with no CIF.
  const nt = H.sizeNoteHtml(files(S).filter((_, k)=> !V.A[k]).map(f=> f.label), U);
  if (note && nt !== S.K.note){ S.K.note = nt; note.innerHTML = nt; }
  sizeNames(S, V.by);
}
/* The crystallite sizes as box plots — by sample, a box per sample with a CIF over its
   assigned peaks' sizes; by peak, a box per reflection of a species over its samples' — each
   species a series, two boxes side by side when a standard is in use (size, and
   corrected), with the mean ± the standard deviation written above (its series and their
   tops: xrd-peaks-model.js sizeSeries, sizeTops; its layout: barLayout). */
function drawSizeBarChart(S, rows, SER, chips){
  const svg = S.$('SizeBarSvg'); if (!svg) return;
  const wrap = svg.closest('.plot-wrap'), legend = S.$('SizeBarLegend');
  const tops = M.sizeTops(rows, SER);
  if (!files(S).length || !S.processed.length || !tops.length){
    svg.style.display='none'; if(wrap)wrap.style.display='none'; if(legend)legend.innerHTML=''; return;
  }
  svg.style.display=''; if(wrap)wrap.style.display='';
  const mctx = document.createElement('canvas').getContext('2d');
  mctx.font = "10px 'Inter', -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif";
  const brect = svg.getBoundingClientRect();
  const svgW = brect.width || 640, svgH = brect.height || 420;
  // How the names are cut and tilted — see barNames.
  const fit = barNames(mctx, rows.map(r=> r.label), Math.max(60, svgW - 75), 55);
  const L = M.barLayout(rows, SER, fit, t=> mctx.measureText(t).width, svgW, svgH);
  // The labels kept clear of the chips in the corner, as on the other bar charts.
  const ymax = M.barYmax(tops, L.frac, barChipYmax(chips, svg, L.under, { W:svgW, ml:55, mr:20, mTop:L.mTop, plotH:L.plotH, gap:L.gap, x0:0, x1:L.n+1 }));
  const plot = new Plot(svg, {xlabel:'', ylabel:'Crystallite size (nm)', noXTickLabels:true, noXGrid:true, yGrid:true, margin:{l:55,r:20,t:L.mTop,b:L.bottom}});
  // Fixed at [0, n+1]: the names are made to fit it, not the other way round.
  plot.setRange(0, L.n+1, 0, ymax||1);
  plot.drawAxes();
  drawBoxes(plot, rows, SER, L, fit);
  plot.attachTools(wrap);
  if (legend) legend.innerHTML = H.sizeLegendHtml(SER, U);
}
// Each row's boxes (its species' series, a pair: size and corrected), their labels, and its
// name under them. A box no shorter than its mean's cross (v576: plot.js minBox), so that one
// of a single size, as a reflection of one sample by peak, shows its series' colour.
function drawBoxes(plot, rows, SER, L, fit){
  for (let k=0;k<L.n;k++){
    const xc=k+1, r = rows[k];
    M.seriesOf(SER, r).forEach((m, mi)=>{
      const b = r[m.k+'Box'];
      if (!b) return;
      const off = L.offOf(mi);
      plot.box(xc, { ...b, mean: r[m.k+'Mean'], err: r[m.k+'Std'] }, m.color, L.hw, off, { label: m.name, minBox: true });
      plot.barLabel(xc, M.boxTop(b), M.sizeLab(r[m.k+'Mean'], r[m.k+'Std']), {gap:L.gap, dx:off});
    });
    plot.tickLabel(xc, fit.labels[k], fit.rot, r.label, r.name);
  }
}
// The chart's image follows what it shows (by: sizeView's), its CSVs never
// (xrd-peaks-model.js sizeDlNames). Both named after the card.
function sizeNames(S, by){
  const N = M.sizeDlNames(S.cardName ? S.cardName + ' - ' : '', by);
  const wrap = S.$('SizeBarSvg').closest('.plot-wrap');
  wrap.querySelectorAll('.plot-dl-btn, .plot-csv-btn').forEach(b=>{
    b.dataset.csvNames = N.csv;
    if (b.classList.contains('plot-dl-btn')) b.dataset.dlName = N.svg;
  });
}
// The downloads named after the card ("<name> - peaks.csv"), the size chart's by what it shows.
function setName(S, n){
  S.cardName = n;
  const pre = n ? n + ' - ' : '';
  [S.root, S.res].filter(Boolean).forEach(el=>{
    el.querySelectorAll('[data-csv-base]').forEach(b=>{ b.dataset.csvNames = b.dataset.csvBase.split(',').map(x=> pre + x).join(','); });
    el.querySelectorAll('[data-dl-base]').forEach(b=>{ b.dataset.dlName = pre + b.dataset.dlBase; });
    el.querySelectorAll('.plot-wrap').forEach(w=>{ const d = w.querySelector('.plot-dl-btn[data-csv-base]'), c = w.querySelector('.plot-csv-btn'); if (d && c) c.dataset.csvNames = d.dataset.csvNames; });
  });
  if (S.res) sizeNames(S, sizeView(S).by);
}
// The CSVs, each named after the card (pre: "<name> - "); the standard's in one file
// (xrd-peaks-model.js csvTables).
const csvEntries = (S, pre)=> M.csvTables(pre, { files: files(S), procs: S.processed, fps: paramsAll(S), pipes: S.std ? [] : pipesAll(S), norm: S.norm, std: S.std }, U);

/* ---- The card's CIFs (v575; v606 in the Rietveld card's phases' list, xrd-phases.js) ----
   Its list: its CIFs and every sample's (xrd-peaks-model.js cifList), each by its formula and
   space group, its download and its ×, under None (v617); the sample on show's choice, one
   CIF or None, by its round button (to v616 the CIF chosen clicked again gave none). CIFs
   dropped on it or selected by its zones are read as the Rietveld card reads its phases
   (xrd-rv-model.js readCifs): into an empty list, the first given to every sample, the others
   to none; into a list holding some, each to none (v617: to v616 the first to the sample on
   show). Where the tab's other cards have CIFs it has not (host.cifs: every Rietveld card's
   phases' and every Scherrer card's list's, each once: xrd-peaks-model.js cifPool), + CIF
   offers them first in a menu, one taken as a file read is. A CIF removed goes from the samples
   that had it, None theirs. Under the list, what the last CIFs read said (their refusal, until
   the next CIF chosen or read, or a state put back). To v605 a selector under the parameters:
   none, the tab's CIFs, and Add CIF…, which read one. */
function wireCif(S){
  if (S.std) return;
  S.cifBox = phaseList(S.$, { p: S.p, list: ()=> M.cifPhases(S.list, S.cifs), rows: ()=> H.cifRows(S.cifs[curIdx(S)], files(S).length),
    locked: ()=> false, add: fl => addCifs(S, fl), offers: ()=> offersOf(S), layer: S.host.layer,
    pick: id => pickCif(S, id), drop: id =>{ M.dropCif(S, id); S.cifSaid = ''; cifChanged(S); }, signal: S.ac.signal });
}
function renderCifs(S){
  S.cifBox.render();
  if (S.cifSaid !== S.K.cifNote){ S.K.cifNote = S.cifSaid; S.$('CifNote').innerHTML = S.cifSaid; }
}
// The sample on show given the list's CIF i, or None (NONE_ID).
function pickCif(S, i){
  const k = curIdx(S), q = i === NONE_ID ? null : M.cifList(S.list, S.cifs)[i];
  if (!files(S)[k] || q === undefined) return;
  M.setCif(S, k, q);
  S.cifSaid = '';
  cifChanged(S);
}
// The tab's other cards' CIFs this one has not, by their names (cifPool), each taken as a file
// read is (takeCifs).
function offersOf(S){
  const own = M.cifList(S.list, S.cifs);
  return M.cifPool(S.host.cifs()).filter(q=> !own.some(o=> M.sameCif(o, q))).map(q=> ({ text: q.text, take: ()=>{ S.cifSaid = ''; takeCifs(S, [q]); } }));
}
// CIFs read (one not read said in a compact box under the list, "Not added: …", as the Rietveld
// card says it).
async function addCifs(S, fl){
  const { got, errs } = await readCifs(fl);
  S.cifSaid = errs.length ? boxHtml('bad', notAddedLines(errs)) : '';
  if (got.length) takeCifs(S, got.map(c=> ({ file: c.file, cif: c.text })));
  else renderCifs(S);
}
// CIFs added: into the list, into an empty one the first given to every sample
// (xrd-peaks-model.js takeCifs), a step of the history.
function takeCifs(S, qs){ M.takeCifs(S, qs); cifChanged(S); }
// A sample's CIF changed, or the list: the views that show it (the plot's ticks, v629), a step of
// the history.
function cifChanged(S){ renderCifs(S); updateView(S, true); renderTable(S); renderResults(S); S.host.commit(); }

/* ---- The peaks by hand: reset, the add-peak mode, the plot's and the table's clicks ---- */
function wirePeaks(S){
  // Reset peaks: drop manual + removed peaks and re-run the search for the file on show
  S.$('PkReset').onclick = ()=> resetPeaks(S);
  wireAdd(S);
  // Plot-side peak click-to-select (mirror of the table interaction), acting only when
  // no pan/zoom tool is armed and no peak is being placed; the hover is the marks' own.
  // (a click here is the peaks': no trace is picked out on this plot, plot.js pickOff)
  S.$('Svg')._noPick = true;
  S.$('Svg').addEventListener('click', ()=> onPlotClick(S));
  // Deselect when clicking anywhere in the table's box that isn't a peak row
  S.$('PeakBox').addEventListener('click', e=>{ if (!e.target.closest('.peak-row')) clearSelection(S); });
  // A peak's row: a menu of its × (v587, utils.js wireRowMenu), named by its place and 2θ.
  wireRowMenu(S.$('PeakTableWrap'), { rows: 'tr.peak-row', ...ctlMenu('.peak-del'), label: r => `Peak ${r.cells[0].textContent} at ${r.cells[1].textContent}°` });
}
function resetPeaks(S){
  const idx = curIdx(S);
  if (!files(S)[idx]) return;
  S.manualPeaks[idx] = [];
  S.removedPeaks[idx] = [];
  refreshAfterPeakEdit(S, idx);
}
function onPlotClick(S){
  const plot = S.ana; if (!plot || plot._mode || S.A.on) return;
  if (S.panel.hov!=null) selectPeak(S, S.panel.hov);  // clicked a peak/FWHM → (de)select it
  else clearSelection(S);                             // clicked empty area → deselect
}
/* ---------- Add-peak mode (S.A) ---------- */
function wireAdd(S){
  const A = S.A = { on: false, idx: null, btn: S.$('AddPeak'), svg: S.$('Svg'), onKey: null };
  A.btn.onclick = ()=>{ if (files(S).length && curIdx(S)>=0) setAddMode(S, !A.on); };
  A.svg.addEventListener('pointermove', e=>{
    if (!A.on || !S.ana || !S.processed[curIdx(S)]) return;
    A.idx = pointToIdx(S, e); drawGuide(S);
  });
  A.svg.addEventListener('pointerleave', ()=>{ if (A.on) clearGuide(A); });
  A.svg.addEventListener('pointerdown', e=>{
    if (!A.on || !S.ana || e.button!==0) return;
    e.preventDefault(); e.stopPropagation();
    A.idx = pointToIdx(S, e); confirmAdd(S);
  }, true);
  // Capture phase + stopImmediatePropagation so that while add-peak is armed
  // it claims the arrow keys before the document-level sample-nav handler
  // (utils.js) can fire (onAddKey).
  A.onKey = e=> onAddKey(S, e);
  document.addEventListener('keydown', A.onKey, true);
}
const clearGuide = A => A.svg.querySelectorAll('.add-guide').forEach(e=>e.remove());
function drawGuide(S){
  const A = S.A;
  clearGuide(A);
  const plot = S.ana, idx = curIdx(S);
  if (!A.on || !plot || !S.processed[idx] || A.idx==null) return;
  const m = plot.margin; const {w,h} = plot.size();
  const pr = S.processed[idx];
  const mxv = maxArr(pr.smoothed) || 1;
  const xv = files(S)[idx].x[A.idx];
  const yval = pr.smoothed[A.idx] / mxv;
  const px = plot.px(xv), py = plot.py(yval);
  plot.svg.appendChild(svgEl('line',{x1:px,x2:px,y1:m.t,y2:h-m.b,stroke:'#ffd24a','stroke-width':1.5,'stroke-dasharray':'4,3','pointer-events':'none','class':'add-guide'}));
  plot.svg.appendChild(svgEl('circle',{cx:px,cy:py,r:3.5,fill:'#ffd24a','pointer-events':'none','class':'add-guide'}));
  // Readout follows the drawn vertical guide (flips to the left near the right
  // edge), two lines using the plot's axis names + units:
  // "2θ = 45.123 °" / "Intensity = 0.520 a. u.".
  const flip = px > w - m.r - 130;
  const tx = px + (flip ? -8 : 8);
  const t = svgEl('text',{x:tx,y:m.t+14,'font-size':12,fill:'#ffd24a',stroke:'#0b0f12','stroke-width':3.5,'paint-order':'stroke','font-family':'monospace','text-anchor':flip?'end':'start','pointer-events':'none','class':'add-guide'});
  const l1=svgEl('tspan',{x:tx}); l1.textContent=axisReadout(plot.xlabel||'2θ', xv);
  const l2=svgEl('tspan',{x:tx,dy:16}); l2.textContent=axisReadout(plot.ylabel||'Intensity', yval);
  t.appendChild(l1); t.appendChild(l2);
  plot.svg.appendChild(t);
}
function setAddMode(S, on){
  const A = S.A;
  A.on = !!on;
  A.btn.classList.toggle('is-on', A.on);
  // Drop focus once armed so the arrow keys (which nudge the guide) don't put
  // the button into :focus-visible and paint a white selection outline.
  if (A.on) A.btn.blur();
  A.svg.style.cursor = A.on ? 'crosshair' : '';
  // While armed, suppress the plot's x/y hover readout + crosshair (same as pan/zoom).
  A.svg._suppressReadout = A.on;
  const plot = S.ana;
  if (A.on && plot){ plot.setMode(null); plot._clearCrosshair(); }
  if (!A.on){ A.idx = null; clearGuide(A); }
}
function confirmAdd(S){
  const A = S.A;
  if (A.idx==null) return;
  const idx = curIdx(S), x = files(S)[idx] && files(S)[idx].x;
  // (an index past the end of the pattern on show, as a stale one could be, adds nothing)
  if (!x || !Number.isFinite(x[A.idx])){ setAddMode(S, false); return; }
  // (none outside the window, v600: refused, the mode left on)
  const r = winAt(paramsOf(S, idx).win, x);
  if (r && (x[A.idx] < r[0] || x[A.idx] > r[1])) return;
  if (!S.manualPeaks[idx]) S.manualPeaks[idx] = [];
  S.manualPeaks[idx].push(x[A.idx]);
  setAddMode(S, false);
  refreshAfterPeakEdit(S, idx);
}
/* The point a peak is placed at, under the pointer: within the window (v600; a peak placed by
   hand outside it is refused: none there, the guide gone, the mode on); null outside it. */
function pointToIdx(S, e){
  const plot = S.ana, k = curIdx(S), x = files(S)[k].x, r = winAt(paramsOf(S, k).win, x);
  const rect = plot.svg.getBoundingClientRect();
  let xv = plot.invX(e.clientX - rect.left);
  xv = Math.max(plot.xmin, Math.min(plot.xmax, xv));
  if (r && (xv < r[0] || xv > r[1])) return null;
  const [i0, i1] = winIdx(x, r);
  return Math.min(i1, Math.max(i0, M.nearestIdx(x, xv)));
}
// The span the arrows move the guide in: the plot's view, within the window.
function addSpan(S, plot, f){
  const r = winAt(paramsOf(S, curIdx(S)).win, f.x);
  return r ? [Math.max(plot.xmin, r[0]), Math.min(plot.xmax, r[1])] : [plot.xmin, plot.xmax];
}
/* On show: the panel in the page (a card closed, switched to the other kind or rebuilt
   by an undo is out of it), laid out (its tab on show, the standard's window open, the
   card unfolded) and under no window (the standard's over the cards, a figure composer,
   the calendar, a settings window): a window is any backdrop laid out, as the composers
   and the calendar have no inline display to read. */
const onShow = S => S.root.isConnected && S.root.getClientRects().length > 0 && !S.host.hidden()
  && ![...document.querySelectorAll('.modal-backdrop')].some(m=> m.getClientRects().length > 0 && !m.contains(S.root));
// While add-peak is armed, ← / → nudge the guide instead of changing sample (otherwise
// the document-level sample-nav handler would). Only while the panel is on show: off show
// the mode is dropped and the key goes on (to v473 a card closed, or the standard's
// window, kept ← / → and Enter page-wide, and Enter added a peak where it was no longer
// seen).
function onAddKey(S, e){
  const A = S.A;
  if (!A.on) return;
  const plot = S.ana, idx = curIdx(S), f = files(S)[idx];
  if (!onShow(S) || !plot || !f){ setAddMode(S, false); return; }
  // A key typed in a field is the field's: Enter applies it, the arrows move the caret
  // (up to v484 the armed mode took them there too: Enter placed the peak, the field
  // was not applied).
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
  // Enter on a button is the button's: the fold arrow reached by Tab folds the card, and
  // the fold leaves the mode (to v499 Enter placed the peak there, and the card stayed
  // open). The arrows move the guide and take the focus off a button, so a button clicked
  // meanwhile does not keep Enter: it places the peak.
  const onBtn = t && t.closest && t.closest('button, a[href], [role="button"], [role="menuitem"]');
  if (e.key==='Enter' && onBtn) return;
  if (e.key==='Escape'){ e.stopImmediatePropagation(); setAddMode(S, false); return; }
  if (e.key==='ArrowLeft' || e.key==='ArrowRight'){
    e.preventDefault(); e.stopImmediatePropagation();
    if (onBtn) t.blur();
    A.idx = M.nudge(f.x, ...addSpan(S, plot, f), A.idx, e.key==='ArrowRight'?1:-1);
    drawGuide(S);
  } else if (e.key==='Enter'){ e.preventDefault(); e.stopImmediatePropagation(); confirmAdd(S); }
}

/* ---- The state ---- */
// The card closed, switched to the other kind or rebuilt (xrd.js): its document
// listener goes, and the add mode with it (to v473 it stayed, and kept the card's
// closure, its arrays with it, for as long as the page).
function destroy(S){
  document.removeEventListener('keydown', S.A.onKey, true); setAddMode(S, false); S.ac.abort();
  S.set.close(); S.set.el.remove();
  if (S.hoverRaf){ cancelAnimationFrame(S.hoverRaf); S.hoverRaf = null; }
}
/* Every setting from the state (xrd-peaks-model.js readState: each set whether the state
   holds it or not, a value that is no number the default), the normalisation made valid;
   nothing picked. */
function restore(S, s){
  M.takeState(S, M.readState(s, S.std, files(S).length), normOf(M.objOf(s).norm));
  S.cifSaid = '';
  writeStoreToInputs(S); syncModeButtons(S);
}
