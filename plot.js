import { settings, redrawAll, makeCsvButton, fitCsvIcons, fitPlotIcons, zoomAgain, confirmBanner } from './utils.js';

/* =========================================================
   SVG PLOT HELPER (shared)
========================================================= */
function niceStep(rough){
  if (rough <= 0) return 1;
  const exp = Math.floor(Math.log10(rough));
  const f = rough / Math.pow(10, exp);
  const nice = f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10;
  return nice * Math.pow(10, exp);
}
/* The nice ticks of a range, and whether the guard below cut them short (cut: v580, for the
   figure composer to refuse a range by hand that does it, figure-layout.js majorPlan). */
function niceRun(min, max, n){
  if (max <= min) return { ticks: [min], cut: false };
  const step = niceStep((max - min) / n);
  const start = Math.ceil(min / step - 1e-9) * step;
  const ticks = [];
  for (let v = start; v <= max + step * 1e-9; v += step){
    const r = Math.round(v / step) * step;
    if (r >= min - step * 1e-9 && r <= max + step * 1e-9) ticks.push(r);
    // A range a few float spacings wide (1e17 to 1e17 + 16) has a step that leaves v where
    // it is: the ticks so far. To v565 the loop ran on until the array ran out of memory.
    if (v + step === v) return { ticks, cut: true };
  }
  return { ticks, cut: false };
}
function niceTicks(min, max, n){ return niceRun(min, max, n).ticks; }
/* A log axis's range (the log10 of its ends) ticked at its whole decades: 1000 of them at most,
   which no finite numbers span (632), and none 2^52 out, where n++ stops moving n (no logarithm
   of a number either: v592, as the composer's since v580, figure-layout.js axisPlan; to v591
   such a range counted its decades for ever). */
function byDecades(lo, hi){ return hi - lo <= 1000 && Math.max(Math.abs(lo), Math.abs(hi)) < 2 ** 52; }
function fixedTicks(min, max, step){
  // Past 1000 ticks the step does not fit the range (a malformed project's 1e308 nm, say):
  // the nice ticks instead. To v496 the loop ran on until the array ran out of memory.
  if (!(step > 0) || !((max - min) / step <= 1000)) return niceTicks(min, max, 5);
  const ticks = [];
  const start = Math.ceil(min / step - 1e-9) * step;
  for (let v = start; v <= max + step * 1e-9; v += step){
    ticks.push(Math.round(v / step) * step);
    if (v + step === v) break;   // (as in niceTicks)
  }
  return ticks;
}
// A read-out's number: no decimals from 1000 up, three from 1, three significant digits below.
const readoutNum = v =>{ const a = Math.abs(v); return a >= 1000 ? v.toFixed(0) : a >= 1 ? v.toFixed(3) : v.toPrecision(3); };
// "Wavelength (nm)" + 512.3  ->  "Wavelength = 512.3 nm". The unit is whatever sits
// in the label's trailing parentheses; absent parentheses, just "<label> = <value>".
function axisReadout(label, val){
  const s = String(label||'');
  const m = s.match(/^(.*?)\s*\(([^)]*)\)\s*$/);
  const name = (m ? m[1] : s).trim();
  const unit = m ? m[2].trim() : '';
  return `${name} = ${readoutNum(val)}${unit ? ' '+unit : ''}`;
}
function fmtTick(v){
  if (Math.abs(v) < 1e-10) return '0';
  const abs = Math.abs(v);
  if (abs >= 1000) return v.toFixed(0);
  if (abs >= 100)  return parseFloat(v.toFixed(1)) + '';
  if (abs >= 10)   return parseFloat(v.toFixed(2)) + '';
  if (abs >= 1)    return parseFloat(v.toFixed(3)) + '';
  if (abs >= 0.1)  return parseFloat(v.toFixed(4)) + '';
  return parseFloat(v.toPrecision(3)) + '';
}
/* Chrome drops a baseline-shift="sub" run as far as it raises a "super" one, about
   0.4 em, which leaves a subscript hanging well under the line; 0.2 em of the text it
   sits in is where one belongs. Written as a number the drop also survives in exports,
   where it is redone for the export's own label size. */
const SUB_DROP = 0.2;
// How far a tilted label's baseline sits under its pivot for the pivot to fall on the
// middle of its letters (half the x-height and a little: Inter and Arial alike).
const TILT_DY = '0.35em';
function lowerSubs(text, fs){
  text.querySelectorAll('tspan[baseline-shift="sub"]').forEach(t=>{
    t.setAttribute('baseline-shift', (-SUB_DROP * fs).toFixed(2));
    t.classList.add('plot-sub');
  });
}
/* A y-axis title longer than its plot is tall goes onto two lines, split at the space
   nearest its middle (one between words, not inside a sub/superscript); the second
   line sits one line further in, toward the axis, the first where the single line
   was. `src` is the title as given, SVG markup or plain text. */
function wrapYLabel(text, src, isSvg, fs){
  let depth = 0, plain = 0;
  const cands = [];
  for (let i = 0; i < src.length; i++){
    const c = src[i];
    if (isSvg && c === '<'){
      const j = src.indexOf('>', i), tag = src.slice(i, j + 1);
      if (tag.startsWith('</')) depth--; else if (!tag.endsWith('/>')) depth++;
      i = j; continue;
    }
    if (c === ' ' && depth === 0) cands.push({ i, plain });
    plain++;
  }
  if (!cands.length) return;
  const best = cands.reduce((a, b)=> Math.abs(b.plain - plain/2) < Math.abs(a.plain - plain/2) ? b : a);
  text.textContent = '';
  [src.slice(0, best.i), src.slice(best.i + 1)].forEach((part, k)=>{
    const t = svgEl('tspan', { x: text.getAttribute('x'), dy: k ? '1.15em' : '0' });
    if (isSvg) t.innerHTML = part; else t.textContent = part;
    text.appendChild(t);
  });
  if (isSvg) lowerSubs(text, fs);
}
function svgEl(tag, attrs){
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  return e;
}
/* A tick or bar label's text: as it is, or, given runs [[text, over], …] (their texts
   joined are the label's), each a tspan, those with `over` overlined — a negative Miller
   index's bar (xrd-rv-model.js hklRuns). Two overlined side by side are kept 1 px apart, each its own
   bar. Before each overlined run its minus, in a tspan not displayed (no glyph, no
   advance), and the label whole as the text's aria-label: its text, an exported SVG's
   too, and a screen reader read 1-11, not 111. A label without runs is set as it always
   was. */
function labelText(t, text, runs){
  if (!runs){ t.textContent = text; return; }
  t.setAttribute('aria-label', text);
  runs.forEach(([s, over], i)=>{
    if (over){ const m = svgEl('tspan', { display: 'none' }); m.textContent = '-'; t.appendChild(m); }
    const r = svgEl('tspan', over ? { 'text-decoration': 'overline', ...(i && runs[i - 1][1] ? { dx: 1 } : {}) } : {});
    r.textContent = s; t.appendChild(r);
  });
}
// A figure composer is being opened from a plot's toolbar (figBtn, in attachTools).
let _figOpening = false;
/* What a press of a toolbar button came to, said beside it for a moment (its own label is
   an icon): the Copy image's failure, as the composer's Copy PNG says it in its label. */
function sayBeside(btn, text){
  const t = document.createElement('span');
  t.className = 'plot-tool-say'; t.setAttribute('role', 'status'); t.textContent = text;
  btn.classList.add('is-saying'); btn.appendChild(t);
  setTimeout(()=>{ t.remove(); if (!btn.querySelector('.plot-tool-say')) btn.classList.remove('is-saying'); }, 1200);
}
/* An element by its id (a plot's svg, its legend), looked for from `from` outward: in its
   plot's box, its card, its section or window first, then in the page. A module has the
   same ids in each instance, only the one on show in the page: its buttons find their own
   instance's elements, in the page or not. */
function near(from, id){
  if (!id) return null;
  const sel = '#' + CSS.escape(id);
  for (let a = from && from.parentElement; a; a = a.parentElement){ const e = a.querySelector(sel); if (e) return e; }
  return document.getElementById(id);
}
/* ---- A trace picked out (v536; v538; v546) ----
   Hovered, a curve or a scatter is drawn 1.5× as thick (nothing else changes: no other
   trace dimmed, no glow) and named in a small square label by it: in the trace's colour
   where that reads on the plot's background (a luminance contrast of 3 or more), else in
   the background's colour with a border and text that read on it (a white trace on a white
   plot). The crosshair, and its read-out, sit on one of the trace's own data points, never
   between two (v538; to v537 the y was interpolated at the pointer's x): on the trace
   picked (the one under the pointer), the point whose x is nearest the pointer's, its y
   left out but between points as near (to half a pixel), on a line or a scatter alike
   (v546; v538–v545: on a scatter, or on a line with under one point per 6 px across the
   view, the point nearest the pointer on screen, x and y). Clicked, the trace stays so
   (locked): the crosshair takes the lock's colour and follows the pointer's x along the
   trace, and ← and → move it one data point along the trace, stopping at its
   ends (the keys are the lock's only while it holds; else they step the samples as
   before). A click off every trace, or Esc, lets it go. All of it in the crosshair's layer
   (.plot-cross), which nothing exports and nothing keeps: no project change, no step. Not
   where a click is the plot's own already: a tool armed (pan, zoom), a module's pointer of
   its own (svg._suppressReadout: XRPD's Add peak, Iodometry's injection), a plot that says
   so (svg._noPick: XRPD's Scherrer peaks), what lies on the overlay (draggable lines), and
   bar charts (bars are no trace: their crosshair as before). */
const PICK_TOL = 6;                 // px from a line, beyond its half width, that hovers it
const HL_FACTOR = 1.5;              // a picked trace's line width, × its own
const _locked = new Set();          // the svgs with a trace locked, for Esc and the arrows
let _lastLocked = null;             // the one locked last: the arrows' when several are
const pickOff = P => !!(P._mode || P.svg._suppressReadout || P.svg._noPick || P._stored.some(e=> e.type === 'barpx' || e.type === 'box'));
function legendOf(svg){
  const w = svg.closest('.plot-wrap'), d = w && w.querySelector('.plot-dl-btn');
  return d && d.dataset.dlLegend ? near(d, d.dataset.dlLegend) : null;
}
function segDist(x, y, ax, ay, bx, by){
  const dx = bx - ax, dy = by - ay, L = dx*dx + dy*dy;
  const t = L ? Math.max(0, Math.min(1, ((x - ax)*dx + (y - ay)*dy) / L)) : 0;
  return Math.hypot(x - ax - t*dx, y - ay - t*dy);
}
const finitePt = (e, i)=> isFinite(e.xs[i]) && isFinite(e.ys[i]);
/* The index of trace e's data point the pointer at (cx, cy), px, stands for (see above):
   the one whose x is nearest the pointer's, |dx| to the half pixel, then |dy| between
   those as near; the points in the view's x range only, unless it has none. -1: no finite
   point. */
function nearestIndex(P, e, cx, cy){
  const xs = e.xs, inView = i => xs[i] >= P.xmin && xs[i] <= P.xmax;
  let n = 0;
  for (let i = 0; i < xs.length; i++) if (finitePt(e, i) && inView(i)) n++;
  let best = -1, bk = Infinity, bd = Infinity;
  for (let i = 0; i < xs.length; i++){
    if (!finitePt(e, i) || (n && !inView(i))) continue;
    const k = Math.round(Math.abs(P.px(xs[i]) - cx)*2), d = Math.abs(P.py(e.ys[i]) - cy);
    if (k < bk || (k === bk && d < bd)){ bk = k; bd = d; best = i; }
  }
  return best;
}
// The next finite point from i in direction dir (±1); i itself at the trace's end.
function stepIndex(e, i, dir){
  for (let j = i + dir; j >= 0 && j < e.xs.length; j += dir) if (finitePt(e, j)) return j;
  return i;
}
/* Colours, for the label's contrast: a CSS colour as [r, g, b] (what a canvas makes of it;
   null when it cannot read it, a var() say, or it is transparent), its relative luminance
   and the contrast of two (WCAG 2). */
let _cctx;
function rgbOf(c){
  if (c == null) return null;
  if (_cctx === undefined) _cctx = document.createElement('canvas').getContext('2d');
  if (!_cctx) return null;
  _cctx.fillStyle = '#010203'; _cctx.fillStyle = String(c).trim();
  const s = _cctx.fillStyle;
  if (s === '#010203' && !/^#010203$/i.test(String(c).trim())) return null;
  let m = /^#([0-9a-f]{6})$/i.exec(s);
  if (m) return [0, 2, 4].map(i=> parseInt(m[1].slice(i, i + 2), 16));
  m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?/i.exec(s);
  return m && !(m[4] != null && +m[4] < 0.5) ? [m[1], m[2], m[3]].map(Number) : null;
}
const luminance = rgb => { const f = v => (v /= 255) <= 0.03928 ? v/12.92 : ((v + 0.055)/1.055)**2.4; return 0.2126*f(rgb[0]) + 0.7152*f(rgb[1]) + 0.0722*f(rgb[2]); };
const contrastOf = (a, b)=>{ const A = luminance(a), B = luminance(b); return (Math.max(A, B) + 0.05)/(Math.min(A, B) + 0.05); };
const INK_DARK = '#0b0f12', INK_LIGHT = '#ffffff';
// Black or white, whichever reads better on the colour given.
const inkOn = rgb => contrastOf(rgb, [11, 15, 18]) >= contrastOf(rgb, [255, 255, 255]) ? INK_DARK : INK_LIGHT;
// What lies behind the plot: the first of it and its ancestors with an opaque background.
function backgroundOf(el){
  for (let a = el; a && a.nodeType === 1; a = a.parentElement){
    const c = rgbOf(getComputedStyle(a).backgroundColor);
    if (c) return c;
  }
  return [255, 255, 255];
}
// Esc lets every lock go; ← and → move the lock one data point along its trace. Seen first
// (the window, capturing), so that while a lock holds the arrows step it and not the
// samples (utils.js); not from a field, nor under a window open over the plot.
window.addEventListener('keydown', e=>{
  if (!_locked.size) return;
  // (the keys of a menu holding the focus are its own: a selector's list, snav.js; a trace
  // list's row menu, utils.js)
  if (e.target && e.target.closest && e.target.closest('.an-menu')) return;
  if (e.key === 'Escape'){
    const list = [..._locked]; _locked.clear();
    for (const svg of list){ svg._pick = null; if (svg._plot) svg._plot._repaintPick(); }
    return;
  }
  if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  const el = document.activeElement, tag = el && el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (el && el.isContentEditable)) return;
  for (const svg of [..._locked]) if (!svg.isConnected){ _locked.delete(svg); if (_lastLocked === svg) _lastLocked = null; }
  const shown = svg => svg.getClientRects().length > 0 && svg._plot && !pickOff(svg._plot)
    && ![...document.querySelectorAll('.modal-backdrop')].some(b=> b.getClientRects().length > 0 && !b.contains(svg));
  const svg = _lastLocked && _locked.has(_lastLocked) && shown(_lastLocked) ? _lastLocked : [..._locked].reverse().find(shown);
  if (!svg) return;
  const P = svg._plot, st = svg._pick, t = st && P._traces().find(t=> t.id === st.lock);
  if (!t) return;
  e.preventDefault(); e.stopImmediatePropagation();
  // (no point yet, the pointer off the plot since the click: the one at the view's middle)
  const mid = ()=> nearestIndex(P, t.e, P.px((P.xmin + P.xmax)/2), P.py((P.ymin + P.ymax)/2));
  st.i = stepIndex(t.e, st.i >= 0 && st.i < t.e.xs.length ? st.i : mid(), e.key === 'ArrowRight' ? 1 : -1);
  P._paintPick(null, null, true);
}, true);
class Plot{
  constructor(svg, opts){
    this.svg = svg;
    this._opts = opts || {};
    this.margin = this._opts.margin || {l:55,r:20,t:15,b:40};
    this.xlabel = this._opts.xlabel||''; this.ylabel = this._opts.ylabel||''; this.ylabelSvg = this._opts.ylabelSvg||'';
    this.noXTickLabels = this._opts.noXTickLabels || false;
    this.noYTickLabels = this._opts.noYTickLabels || false;
    this.svg.innerHTML='';
    this._clipId = 'pc-' + (svg.id || Math.random().toString(36).slice(2));
    const defs = svgEl('defs',{});
    const cp = svgEl('clipPath',{id: this._clipId});
    this._clipRect = svgEl('rect',{x:0,y:0,width:0,height:0});
    cp.appendChild(this._clipRect); defs.appendChild(cp);
    this.gAxes = svgEl('g',{'class':'plot-gaxes'});
    this.gData = svgEl('g',{'class':'plot-gdata','clip-path':`url(#${this._clipId})`});
    this.gOverlay = svgEl('g',{'class':'plot-goverlay','clip-path':`url(#${this._clipId})`});
    this.gCross = svgEl('g',{'class':'plot-cross','pointer-events':'none'});
    this.svg.appendChild(defs); this.svg.appendChild(this.gAxes); this.svg.appendChild(this.gData); this.svg.appendChild(this.gOverlay); this.svg.appendChild(this.gCross);
    this.svg._plot = this;
    this._stored = [];
    this._mode = null;
    this._onModeChange = null;
    this._initInteraction();
  }
  /* Read once a drawing: a redraw adds an element, then places the next one, and each
     read after an element was added laid the page out again (every tick, box, label and
     line: about 45 ms of an XRPD edit with 12 patterns, to v470). Kept until the task
     ends, or until setRange starts another drawing. */
  size(){
    if (!this._sz){
      const r = this.svg.getBoundingClientRect();
      this._sz = {w: r.width||900, h: r.height||480};
      queueMicrotask(()=>{ this._sz = null; });
    }
    return this._sz;
  }
  setRange(xmin,xmax,ymin,ymax){
    this._sz = null;
    if (xmax===xmin) xmax=xmin+1; if (ymax===ymin) ymax=ymin+1;
    this.xmin=xmin; this.xmax=xmax; this.ymin=ymin; this.ymax=ymax;
    this._origXmin=xmin; this._origXmax=xmax; this._origYmin=ymin; this._origYmax=ymax;
    this._stored=[];
    // (the zoom it had before its tab slept or the page was reloaded, on this same range)
    zoomAgain(this);
  }
  clearData(){
    this._stored=[]; this.gData.innerHTML=''; this.gOverlay.innerHTML='';
    if (this.gFront) this.gFront.innerHTML='';
  }
  /* The vlines of a class (vline's cls) taken off, the others left: the Rietveld card's peaks
     picked beside its window's lines (v602: to v601 its clearOverlay took every one off, the
     window's lines too, as a result's widths marked its peaks, so they were not drawn). */
  clearVlines(cls){
    this._stored = this._stored.filter(e=> e.type !== 'vline' || e.cls !== cls);
    this.gOverlay.querySelectorAll('.' + cls).forEach(el=> el.remove());
  }
  setMode(mode){
    if (mode!=='pan' && mode!=='zoom') mode = null; // enforce a single, valid state
    this._mode = mode;
    const active = mode==='pan' || mode==='zoom';
    this.svg.style.cursor = mode==='pan' ? 'move' : mode==='zoom' ? 'crosshair' : '';
    // Suppress text selection whenever a tool is armed (not just while dragging),
    // on both the SVG and the wrapper, so stray clicks can't select page text.
    this.svg.style.userSelect = this.svg.style.webkitUserSelect = active ? 'none' : '';
    const wrap = this.svg.closest('.plot-wrap');
    if (wrap){ wrap.style.userSelect = wrap.style.webkitUserSelect = active ? 'none' : ''; wrap.classList.toggle('tool-armed', active); }
    if (this._onModeChange) this._onModeChange(mode);
    // (linked panels, linkX: one toolbar arms the tool in each)
    if (this._linked && !this._linking) for (const q of this._linked) if (q !== this){ q._linking = true; try { q.setMode(mode); } finally { q._linking = false; } }
  }
  px(x){ const {w}=this.size(); const m=this.margin; return m.l + (x-this.xmin)/(this.xmax-this.xmin)*(w-m.l-m.r); }
  py(y){ const {h}=this.size(); const m=this.margin; return h-m.b - (y-this.ymin)/(this.ymax-this.ymin)*(h-m.t-m.b); }
  // Precompute the x/y projection ONCE (one getBoundingClientRect for the whole
  // pass). Hot loops (line/point rendering) use this instead of px()/py() per point,
  // which each called size() → a layout read per coordinate (tens of thousands per
  // redraw on large spectra).
  _projector(){
    const {w,h}=this.size(); const m=this.margin;
    const sx=(w-m.l-m.r)/(this.xmax-this.xmin);
    const sy=(h-m.t-m.b)/(this.ymax-this.ymin);
    const xmin=this.xmin, ymin=this.ymin, yb=h-m.b, xl=m.l;
    return { px:x=> xl + (x-xmin)*sx, py:y=> yb - (y-ymin)*sy };
  }
  invX(px){ const {w}=this.size(); const m=this.margin; return this.xmin + (px-m.l)/(w-m.l-m.r)*(this.xmax-this.xmin); }
  invY(py){ const {h}=this.size(); const m=this.margin; return this.ymin + (h-m.b-py)/(h-m.t-m.b)*(this.ymax-this.ymin); }
  drawAxes(){
    this.gAxes.innerHTML='';
    const {w,h} = this.size(); const m=this.margin;
    this._clipRect.setAttribute('x', m.l); this._clipRect.setAttribute('y', m.t);
    this._clipRect.setAttribute('width', Math.max(1,w-m.l-m.r)); this._clipRect.setAttribute('height', Math.max(1,h-m.t-m.b));
    this.gAxes.appendChild(svgEl('rect',{x:m.l,y:m.t,width:Math.max(1,w-m.l-m.r),height:Math.max(1,h-m.t-m.b),fill:'none',stroke:'#3a414c','class':'plot-border'}));
    const xTicks = this._opts.xTickStep ? fixedTicks(this.xmin, this.xmax, this._opts.xTickStep) : niceTicks(this.xmin, this.xmax, 5);
    const drawXTick = (xv, anchor)=>{
      const px = this.px(xv);
      if (!this._opts.noXGrid)
        this.gAxes.appendChild(svgEl('line',{x1:px,x2:px,y1:m.t,y2:h-m.b,stroke:'#262c35','class':'plot-grid'}));
      if (!this.noXTickLabels){
        const t = svgEl('text',{x:px,y:h-m.b+16,'font-size':10,fill:'#93a0b0','text-anchor':anchor||'middle','class':'plot-tick'});
        t.textContent = fmtTick(xv); this.gAxes.appendChild(t);
      }
    };
    for (const xv of xTicks) drawXTick(xv);
    if (this._opts.xTickEdges){
      const span = this.xmax - this.xmin;
      const tol = span * 0.05;
      if (!xTicks.some(v=>Math.abs(v-this.xmin)<tol)) drawXTick(this.xmin, 'start');
      if (!xTicks.some(v=>Math.abs(v-this.xmax)<tol)) drawXTick(this.xmax, 'end');
    }
    /* A second x-axis along the top, for a quantity that is a function of x
       (opts.topAxis = {label, of: x → value, at: value → x}): ticked at nice values of
       its own, wherever they fall — g against the field, say, is not linear in it. */
    const ta = this._opts.topAxis;
    if (ta){
      const a = ta.of(this.xmin), b = ta.of(this.xmax);
      if (isFinite(a) && isFinite(b) && a !== b){
        for (const v of niceTicks(Math.min(a, b), Math.max(a, b), 5)){
          const xv = ta.at(v);
          if (!(xv >= Math.min(this.xmin, this.xmax) && xv <= Math.max(this.xmin, this.xmax))) continue;
          const px = this.px(xv);
          this.gAxes.appendChild(svgEl('line',{x1:px,x2:px,y1:m.t,y2:m.t-4,stroke:'#3a414c','class':'plot-border'}));
          const t = svgEl('text',{x:px,y:m.t-7,'font-size':10,fill:'#93a0b0','text-anchor':'middle','class':'plot-tick'});
          t.textContent = fmtTick(v); this.gAxes.appendChild(t);
        }
      }
      const tl = svgEl('text',{x:w/2,y:m.t-26,'font-size':11,fill:'#c4ccd6','text-anchor':'middle','class':'plot-label'});
      tl.textContent = ta.label || ''; this.gAxes.appendChild(tl);
    }
    if (!this.noYTickLabels || this._opts.yGrid){
      for (const yv of this.yTicksIn(this.ymin, this.ymax)){
        const py = this.py(yv);
        if (this._opts.yGrid)   // horizontal grid line (used by bar charts)
          this.gAxes.appendChild(svgEl('line',{x1:m.l,x2:w-m.r,y1:py,y2:py,stroke:'#262c35','class':'plot-grid'}));
        if (!this.noYTickLabels){
          const t = svgEl('text',{x:m.l-6,y:py+3,'font-size':10,fill:'#93a0b0','text-anchor':'end','class':'plot-tick'});
          this.yTickText(t, yv); this.gAxes.appendChild(t);
        }
      }
    }
    const xl = svgEl('text',{x:w/2,y:h-4,'font-size':11,fill:'#c4ccd6','text-anchor':'middle','class':'plot-label'}); xl.textContent=this.xlabel;
    const yl = svgEl('text',{x:12,y:h/2,'font-size':11,fill:'#c4ccd6','text-anchor':'middle',transform:`rotate(-90 12 ${h/2})`,'class':'plot-label'});
    if(this.ylabelSvg){ yl.innerHTML=this.ylabelSvg; lowerSubs(yl, 11); } else yl.textContent=this.ylabel;
    // (a panel over another, whose x title is the one under it's: noXTitle, v545)
    if (!this._opts.noXTitle) this.gAxes.appendChild(xl);
    this.gAxes.appendChild(yl);
    // Measured in place; a plot out of sight measures 0 and is redrawn when shown.
    if (yl.getComputedTextLength() > h - 10) wrapYLabel(yl, this.ylabelSvg || this.ylabel, !!this.ylabelSvg, 11);
  }
  /* `meta` describes the trace for anything that reads a plot back rather than looks
     at it — today, the figure composer:
       raw   {xs, ys}  the undisplaced data behind a trace drawn offset or rescaled
                       for readability, so a composed figure carries the CSV's numbers
       label string    what this trace is called, for plots whose legend does not
                       name every line (fits, baselines, extensions)
       key   string    what this trace IS, where the label can change under it — the
                       sample's file name rather than the label the user gives it —
                       so settings kept for a trace find it again
     None is ever drawn. */
  line(xs, ys, color, width, dash, meta){
    const entry = {type:'line', xs, ys, color, width, dash,
                   raw: meta && meta.raw, label: meta && meta.label, key: meta && meta.key};
    this._stored.push(entry);
    this._pickSoon();
    return this._renderLine(entry);
  }
  /* Open-circle scatter (unconnected). Only points within the x-view are drawn. `o` (GC's
     Integration card, v544): `shape` 'circle' (the default) or 'cross', `fill` (a filled
     mark), `width` (its stroke), `label` and `key` as line()'s meta. */
  points(xs, ys, color, r, o){
    const entry = {type:'points', xs, ys, color, r:r||2, shape: o && o.shape, fill: !!(o && o.fill), sw: o && o.width, label: o && o.label, key: o && o.key};
    this._stored.push(entry);
    this._pickSoon();
    return this._renderPoints(entry);
  }
  _renderPoints(entry, proj){
    const {px,py} = proj || this._projector();
    const g = svgEl('g',{}); const rr = entry.r, sw = entry.sw || 1;
    const paint = { fill: entry.fill ? entry.color : 'none', stroke: entry.color, 'stroke-width': sw };
    for (let i=0;i<entry.xs.length;i++){
      const xv=entry.xs[i], yv=entry.ys[i];
      if (!isFinite(xv)||!isFinite(yv)) continue;
      if (xv<this.xmin||xv>this.xmax) continue; // cull off-view for speed
      const cxs = px(xv).toFixed(2), cys = py(yv).toFixed(2);
      if (entry.shape !== 'cross'){ g.appendChild(svgEl('circle',{cx:cxs, cy:cys, r:rr, ...paint})); continue; }
      const cx = +cxs, cy = +cys;
      g.appendChild(svgEl('path',{d:`M${cx-rr},${cy-rr}L${cx+rr},${cy+rr}M${cx-rr},${cy+rr}L${cx+rr},${cy-rr}`, fill:'none', stroke:entry.color, 'stroke-width':sw}));
    }
    this.gData.appendChild(g);
    entry._el = g;
    return g;
  }
  _renderLine(entry, proj){
    const {px,py} = proj || this._projector();
    let d='';
    for (let i=0;i<entry.xs.length;i++){
      if (!isFinite(entry.xs[i])||!isFinite(entry.ys[i])) continue;
      d += (d===''?'M':'L') + px(entry.xs[i]).toFixed(2) + ',' + py(entry.ys[i]).toFixed(2) + ' ';
    }
    const p = svgEl('path',{d, fill:'none', stroke:entry.color, 'stroke-width':entry.width||1.5});
    if (entry.dash) p.setAttribute('stroke-dasharray', entry.dash);
    this.gData.appendChild(p);
    entry._el = p;
    return p;
  }
  /* Separate straight segments in data units, pairs of points (xs[2i], ys[2i]) to
     (xs[2i+1], ys[2i+1]), drawn as one path: the tick rows that mark a phase's
     reflections under a refined pattern. A line would join them. meta.front (v631): drawn
     over the overlay's lines (_front), as a Scherrer card's ticks over its peaks' lines. */
  segments(xs, ys, color, width, meta){
    const entry = {type:'segments', xs, ys, color, width, label: meta && meta.label, key: meta && meta.key, front: !!(meta && meta.front)};
    this._stored.push(entry);
    return this._renderSegments(entry);
  }
  /* The layer over the overlay (v631): clipped as the data are, kept in the images (which empty
     the overlay), no pointer on it; made at its first use, so a plot with nothing there draws
     as before. */
  _front(){
    if (!this.gFront){
      this.gFront = svgEl('g',{'class':'plot-gfront','clip-path':`url(#${this._clipId})`,'pointer-events':'none'});
      this.svg.insertBefore(this.gFront, this.gCross);
    }
    return this.gFront;
  }
  _renderSegments(entry, proj){
    const {px,py} = proj || this._projector();
    let d='';
    for (let i=0;i+1<entry.xs.length;i+=2){
      const x0=entry.xs[i], y0=entry.ys[i], x1=entry.xs[i+1], y1=entry.ys[i+1];
      if (![x0,y0,x1,y1].every(isFinite)) continue;
      if (Math.max(x0,x1)<this.xmin || Math.min(x0,x1)>this.xmax) continue; // off-view
      d += 'M'+px(x0).toFixed(2)+','+py(y0).toFixed(2)+' L'+px(x1).toFixed(2)+','+py(y1).toFixed(2)+' ';
    }
    const p = svgEl('path',{d, fill:'none', stroke:entry.color, 'stroke-width':entry.width||1});
    (entry.front ? this._front() : this.gData).appendChild(p);
    return p;
  }
  /* Bar with a fixed PIXEL width, centred at data-x `xc` (+ optional pixel offset `dx`).
     Width stays constant regardless of the sample count or the zoom level — only the
     centre reprojects. `hw` is the half-width in px. */
  // `meta.label` names the bar's series for anything reading the plot back (the
  // figure composer), the way line()'s does; bars carry no series of their own.
  barPx(xc, y0, y1, color, hw, dx, meta){
    const entry = {type:'barpx', xc, y0, y1, color, hw:hw||14, dx:dx||0, label: meta && meta.label};
    this._stored.push(entry);
    return this._renderBarPx(entry);
  }
  _renderBarPx(entry){
    const cx=this.px(entry.xc)+entry.dx;
    const py0=this.py(entry.y0), py1=this.py(entry.y1);
    const r = svgEl('rect',{x:cx-entry.hw, y:Math.min(py0,py1), width:entry.hw*2, height:Math.abs(py0-py1), fill:entry.color});
    this.gData.appendChild(r);
    return r;
  }
  errbar(xc, yval, yerr, dx){
    const entry = {type:'errbar', xc, yval, yerr, dx:dx||0};
    this._stored.push(entry);
    this._renderErrbar(entry);
  }
  _renderErrbar(entry){
    const x=this.px(entry.xc)+(entry.dx||0), y1=this.py(entry.yval-entry.yerr), y2=this.py(entry.yval+entry.yerr);
    this.gData.appendChild(svgEl('line',{x1:x,x2:x,y1,y2,stroke:'#fff','stroke-width':1.2,'class':'plot-errbar'}));
    this.gData.appendChild(svgEl('line',{x1:x-4,x2:x+4,y1,y2:y1,stroke:'#fff','stroke-width':1.2,'class':'plot-errbar'}));
    this.gData.appendChild(svgEl('line',{x1:x-4,x2:x+4,y1:y2,y2,stroke:'#fff','stroke-width':1.2,'class':'plot-errbar'}));
  }
  /* A box-and-whisker mark at data-x `xc` (+ pixel offset `dx`), `hw` px half-wide:
     the box from the first to the third quartile, the median across it, whiskers out
     to the furthest values within 1.5 IQR, each value beyond them a circle, and the
     mean a cross. `st` = {q1, med, q3, lo, hi, mean, err, out[]}; `err`, the ± written
     beside the mean, is carried for whatever reads the plot back. `meta.label` names
     its series; `meta.minBox` (v576, XRPD's crystallite sizes; v577 every box plot's, the
     Custom module's too) draws the box no shorter than the mean's cross, about its middle,
     so that a box of one value (or of values all alike: its quartiles one) shows its
     colour, not its lines alone. */
  box(xc, st, color, hw, dx, meta){
    const entry = {type:'box', xc, q1:st.q1, med:st.med, q3:st.q3, lo:st.lo, hi:st.hi, mean:st.mean, err:st.err,
                   out:(st.out||[]).slice(), color, hw:hw||14, dx:dx||0, label: meta && meta.label, ...(meta && meta.minBox ? { minBox: true } : {})};
    this._stored.push(entry);
    return this._renderBox(entry);
  }
  _renderBox(e){
    const x = this.px(e.xc) + e.dx, Y = v => this.py(v), hw = e.hw, cap = hw*0.5, r = Math.min(3.5, hw*0.4);
    // The lines in the ink error bars are drawn in, which the theme and the export set.
    const ink = { stroke:'#fff', 'stroke-width':1.2, 'class':'plot-errbar' };
    const g = svgEl('g', {});
    const add = (tag, at)=>{ g.appendChild(svgEl(tag, at)); };
    add('line', {x1:x, x2:x, y1:Y(e.lo), y2:Y(e.q1), ...ink});
    add('line', {x1:x, x2:x, y1:Y(e.q3), y2:Y(e.hi), ...ink});
    add('line', {x1:x-cap, x2:x+cap, y1:Y(e.lo), y2:Y(e.lo), ...ink});
    add('line', {x1:x-cap, x2:x+cap, y1:Y(e.hi), y2:Y(e.hi), ...ink});
    const y0 = Math.min(Y(e.q1), Y(e.q3)), h0 = Math.abs(Y(e.q1)-Y(e.q3)), grow = e.minBox ? Math.max(0, 2*r - h0) : 0;
    add('rect', {x:x-hw, y:y0 - grow/2, width:hw*2, height:h0 + grow, fill:e.color});
    add('line', {x1:x-hw, x2:x+hw, y1:Y(e.med), y2:Y(e.med), ...ink, 'stroke-width':2});
    if (isFinite(e.mean)){
      const ym = Y(e.mean);
      add('line', {x1:x-r, x2:x+r, y1:ym-r, y2:ym+r, ...ink});
      add('line', {x1:x-r, x2:x+r, y1:ym+r, y2:ym-r, ...ink});
    }
    for (const v of e.out) add('circle', {cx:x, cy:Y(v), r:2.5, fill:'none', ...ink});
    this.gData.appendChild(g);
    return g;
  }
  /* `full` is the name before it was shortened to fit the axis. The plot draws the
     short one; anything reading the plot back — the figure composer — wants the name
     the sample actually has, and `key` for which sample it is (as line()'s meta.key).
     `runs`, the text in runs with some overlined (labelText); `fullRuns`, the whole
     name's, kept for the composer, which draws that one (to v493 it had no bar there). */
  tickLabel(xv, text, rot, full, key, runs, fullRuns){
    const entry = {type:'ticklabel', xv, text, rot: rot||0, full: full || text, key, runs: runs || null, fullRuns: fullRuns || null};
    this._stored.push(entry);
    return this._renderTickLabel(entry);
  }
  _renderTickLabel(entry){
    const {h}=this.size(); const m=this.margin;
    const x = this.px(entry.xv);
    if (entry.rot){
      // Tilted labels: anchor at the tick's right end so long names don't overlap. The
      // pivot is the middle of the last character, not its baseline: dy brings the
      // glyphs' centre onto it, so that character sits under the tick at any angle.
      const y = h-m.b+14;
      const t = svgEl('text',{x, y, dy:TILT_DY, 'font-size':10, fill:'#93a0b0', 'text-anchor':'end', 'class':'plot-tick', transform:`rotate(-${entry.rot} ${x} ${y})`});
      labelText(t, entry.text, entry.runs);
      this.gAxes.appendChild(t);
      return t;
    }
    const t = svgEl('text',{x, y:h-m.b+28, 'font-size':10, fill:'#93a0b0', 'text-anchor':'middle', 'class':'plot-tick'});
    labelText(t, entry.text, entry.runs);
    this.gAxes.appendChild(t);
    return t;
  }
  // Value label anchored at data coords, drawn rotated (default vertical, reading
  // upward) a few px above the point — used for the numeric value above a bar. Lives
  // in gData so it tracks pan/zoom; colour comes from CSS (.plot-errlabel). opts.runs:
  // the text in runs with some overlined (labelText).
  barLabel(xv, yval, text, opts){
    const entry = Object.assign({type:'barlabel', xv, yval, text}, opts||{});
    this._stored.push(entry);
    return this._renderBarLabel(entry);
  }
  _renderBarLabel(entry){
    const x = this.px(entry.xv) + (entry.dx||0);
    const y = this.py(entry.yval) - (entry.gap!=null ? entry.gap : 6);
    const rot = entry.rot!=null ? entry.rot : 90;   // vertical, reading upward
    const t = svgEl('text',{x, y, 'font-size':entry.size||10, 'text-anchor':'start',
      'dominant-baseline':'central', 'class':'plot-errlabel', 'pointer-events':'none',
      transform:`rotate(-${rot} ${x} ${y})`});
    labelText(t, entry.text, entry.runs);
    this.gData.appendChild(t);
    return t;
  }
  /* A vertical band over the whole plot height from x0 to x1, in data units: a span of
     the x-axis to read the curves against. Drawn with the data (clipped, and kept in
     exports), so it is laid down before the curves it sits behind. */
  vband(x0, x1, color, opacity){
    const entry = {type:'vband', x0, x1, color, opacity};
    this._stored.push(entry);
    return this._renderVband(entry);
  }
  _renderVband(entry){
    const {h}=this.size(); const m=this.margin;
    const a = this.px(Math.min(entry.x0, entry.x1)), b = this.px(Math.max(entry.x0, entry.x1));
    const r = svgEl('rect',{x:a, y:m.t, width:Math.max(0, b-a), height:Math.max(0, h-m.t-m.b), fill:entry.color, 'fill-opacity':entry.opacity, 'pointer-events':'none'});
    this.gData.appendChild(r);
    return r;
  }
  // (cls: a class its elements take, which tells them from the others on the overlay: an
  // XRPD card's window's, v600)
  vline(xv, color, draggable, onDrag, onDragEnd, cls){
    const entry = {type:'vline', xv, color, draggable, onDrag, onDragEnd, cls};
    this._stored.push(entry);
    return this._renderVline(entry);
  }
  _renderVline(entry){
    const {h}=this.size(); const m=this.margin, c = entry.cls ? {'class': entry.cls} : {};
    const x0 = this.px(entry.xv);
    const line = svgEl('line',{x1:x0,x2:x0,y1:m.t,y2:h-m.b,stroke:entry.color,'stroke-width':2,'pointer-events':'none', ...c});
    this.gOverlay.appendChild(line);
    if (entry.draggable){
      const hit = svgEl('line',{x1:x0,x2:x0,y1:m.t,y2:h-m.b,stroke:'transparent','stroke-width':16,'cursor':'ew-resize', ...c});
      this.gOverlay.appendChild(hit);
      // Grip dot near the top for an easy drag target
      const grip = svgEl('circle',{cx:x0, cy:m.t+15, r:7.5, fill:entry.color, 'cursor':'ew-resize', ...c});
      this.gOverlay.appendChild(grip);
      // (the primary button alone, of any pointer, as every drag's: to v569 any, the right one too;
      // v570 a mouse's alone, a pen's barrel button or eraser still dragging, v571)
      const startDrag = e=>{
        if (e.button !== 0) return;
        e.preventDefault(); e.stopPropagation(); this._dragVline(entry, e.pointerId);
      };
      hit.addEventListener('pointerdown', startDrag);
      grip.addEventListener('pointerdown', startDrag);
    }
    line._value = entry.xv;
    return line;
  }
  /* One drag of a vline, from the press on it to its release (or cancel). The move and
     the release are heard on the svg and the window, not on the line, so the drag
     survives the redraws that replace the line under the pointer, and only while it
     lasts: each render of a draggable line added both for good (to v475), and Tauc,
     which redraws its four lines on every drag frame, sample step, parameter change and
     pan, piled them up by the thousand. Only the pointer that pressed moves the line, so
     two fingers on two lines drag one each (both lines took whichever moved last). */
  _dragVline(entry, id){
    const svg = this.svg;
    const move = e=>{
      if (e.pointerId !== id) return;
      const rect = svg.getBoundingClientRect();
      let xv2 = this.invX(e.clientX - rect.left);
      xv2 = Math.max(this.xmin, Math.min(this.xmax, xv2));
      entry.xv = xv2;
      if (entry.onDrag) entry.onDrag(xv2);
    };
    const end = e=>{
      if (e.pointerId !== id) return;
      svg.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      if (entry.onDragEnd) entry.onDragEnd(entry.xv);
    };
    svg.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  }
  _redrawFromStored(){
    this.gData.innerHTML=''; this.gOverlay.innerHTML='';
    if (this.gFront) this.gFront.innerHTML='';
    const proj = this._projector();
    for (const e of this._stored){
      if (e.type==='line') this._renderLine(e, proj);
      else if (e.type==='segments') this._renderSegments(e, proj);
      else if (e.type==='points') this._renderPoints(e, proj);
      else if (e.type==='barpx') this._renderBarPx(e);
      else if (e.type==='errbar') this._renderErrbar(e);
      else if (e.type==='box') this._renderBox(e);
      else if (e.type==='ticklabel') this._renderTickLabel(e);
      else if (e.type==='barlabel') this._renderBarLabel(e);
      else if (e.type==='vline') this._renderVline(e);
      else if (e.type==='vband') this._renderVband(e);
    }
    this._pickSoon();
  }
  _refresh(){ this.drawAxes(); this._redrawFromStored(); if (this._onView) this._onView(); }
  /* The view moved by the pointer (a pan, a zoom, a reset): drawn again, and the panels
     linked to it (linkX) given its x range at once, each keeping its own y. */
  _viewMoved(){
    this._refresh();
    const L = this._linked;
    if (L) for (const q of L) if (q !== this && q.svg._plot === q && (q.xmin !== this.xmin || q.xmax !== this.xmax)){ q.xmin = this.xmin; q.xmax = this.xmax; q._refresh(); }
  }
  /* `o` (v545, linked panels: linkX): { group } the panels the toolbar serves, this one
     first: the images and the composer take them all, the tools arm them all. */
  attachTools(wrapEl, o){
    const group = o && o.group && o.group.length > 1 ? o.group : null;
    const also = group ? group.filter(p=> p !== this).map(p=> p.svg) : null;
    // The previous tool row is dropped at the END of this function, not here: it
    // holds the page's download button (and the CSV button built from it), which
    // are adopted rather than recreated, so removing it first would lose them.
    const old = wrapEl.querySelector('.plot-tool-btns');
    // Group the download button + tool buttons into a single column
    let col = wrapEl.querySelector('.plot-btn-col');
    if (!col){
      col = document.createElement('div');
      col.className = 'plot-btn-col';
      const dlBtn = wrapEl.querySelector('.plot-dl-btn');
      if (dlBtn) wrapEl.insertBefore(col, dlBtn);
      else wrapEl.appendChild(col);
    }
    const div = document.createElement('div');
    div.className = 'plot-tool-btns';
    const panBtn = document.createElement('button');
    panBtn.className = 'btn plot-tool-btn';
    panBtn.title = 'Pan';
    panBtn.innerHTML = `<svg class="plot-btn-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="12" x2="20" y2="12"/><line x1="12" y1="4" x2="12" y2="20"/><path d="M6.5 9.5 4 12l2.5 2.5M17.5 9.5 20 12l-2.5 2.5M9.5 6.5 12 4l2.5 2.5M9.5 17.5 12 20l2.5-2.5"/></svg>`;
    const zoomBtn = document.createElement('button');
    zoomBtn.className = 'btn plot-tool-btn';
    zoomBtn.title = 'Zoom area';
    zoomBtn.innerHTML = `<svg class="plot-btn-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="10.5" cy="10.5" r="6"/><line x1="14.8" y1="14.8" x2="20" y2="20"/><line x1="7.5" y1="10.5" x2="13.5" y2="10.5"/><line x1="10.5" y1="7.5" x2="10.5" y2="13.5"/></svg>`;
    const snapBtn = document.createElement('button');
    snapBtn.className = 'btn plot-tool-btn';
    snapBtn.title = 'Download current view';
    snapBtn.innerHTML = `<svg class="plot-btn-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5a1.5 1.5 0 0 1 1.5-1.5h2l1.2-2h6.6l1.2 2h2A1.5 1.5 0 0 1 20 9.5v7a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 16.5z"/><circle cx="12" cy="12.5" r="3"/></svg>`;
    const viewLeg = ()=>{ const d=col.querySelector('.plot-dl-btn'); return d && d.dataset.dlLegend ? near(d, d.dataset.dlLegend) : null; };
    snapBtn.onclick = ()=>{
      const dlBtn = col.querySelector('.plot-dl-btn');
      const baseName = dlBtn && dlBtn.dataset.dlName ? dlBtn.dataset.dlName.replace(/\.[^.]+$/, '') : 'plot';
      downloadSvgClean(this.svg, baseName+'_current.svg', viewLeg(), true, false, also);
    };
    // Copy current view to the clipboard as a PNG (only where the API is available).
    let copyBtn = null;
    if (navigator.clipboard && window.ClipboardItem && navigator.clipboard.write){
      copyBtn = document.createElement('button');
      copyBtn.className = 'btn plot-tool-btn';
      copyBtn.title = 'Copy image';
      copyBtn.innerHTML = `<svg class="plot-btn-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M6 15H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1"/></svg>`;
      copyBtn.onclick = async ()=>{
        copyBtn.classList.add('is-on');
        try {
          const blob = await downloadSvgClean(this.svg, 'plot.png', viewLeg(), true, true, also);
          await navigator.clipboard.write([new ClipboardItem({'image/png': blob})]);
        } catch(e){ sayBeside(copyBtn, 'Copy failed'); }   // (clipboard denied, unsupported: said, as the composer's Copy PNG says it; to v566 nothing)
        finally { setTimeout(()=>copyBtn.classList.remove('is-on'), 200); }
      };
    }

    const sync = (mode)=>{
      panBtn.classList.toggle('is-on', mode==='pan');
      zoomBtn.classList.toggle('is-on', mode==='zoom');
    };
    panBtn.onclick = ()=>{ this.setMode(this._mode==='pan'?null:'pan'); };
    zoomBtn.onclick = ()=>{ this.setMode(this._mode==='zoom'?null:'zoom'); };
    this._onModeChange = sync;
    // Order (top→bottom): snapshot, copy, pan, zoom.
    // Advanced figure composer — sits with the image buttons. Loaded on demand so
    // the editor's code isn't parsed until someone actually opens it (and so
    // figure.js can import from here without a static import cycle).
    const figBtn = document.createElement('button');
    figBtn.className = 'btn plot-tool-btn';
    figBtn.title = 'Figure composer (advanced export)';
    figBtn.innerHTML = `<svg class="plot-btn-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="12" y1="4" x2="12" y2="20"/><line x1="3" y1="12" x2="21" y2="12"/></svg>`;
    /* One composer at a time. A click while one is loading is ignored, and none opens
       over a composer already open (this one or the SEM figure's: a press of Enter on
       the button, still focused, reaches it under the modal). A double click before
       figure.js had loaded opened two, the first left with no way to close (to v475). */
    // (a plot whose module keeps its figure, plot.figure = { load(), save(snap) }: the
    // composer takes it from there and gives it back there, not to its memory: figure.js
    // recallKept)
    figBtn.onclick = async ()=>{
      if (_figOpening) return;
      _figOpening = true;
      const dlBtn = wrapEl.querySelector('.plot-dl-btn');
      const legId = dlBtn && dlBtn.dataset.dlLegend;
      const name = (dlBtn && dlBtn.dataset.dlName || 'figure').replace(/\.[^.]+$/, '');
      try {
        const mod = await import('./figure.js');
        if (!document.querySelector('.fig-backdrop'))
          mod.openFigureEditor(this, { legendEl: legId ? near(dlBtn, legId) : null, name, ...(this.figure ? { figure: this.figure } : {}), ...(group ? { also: group.filter(p=> p !== this) } : {}) });
      } catch(err){
        // (offline with an old cache, say: said, not only in the console, v567)
        console.error('figure composer failed to load', err);
        confirmBanner('The figure composer could not be loaded: reload the page.', 'OK');
      }
      finally { _figOpening = false; }
    };

    // Order, top to bottom: composer, CSV, download image, snapshot, copy, pan, zoom.
    // The download button belongs to the page, so it is adopted rather than created;
    // the CSV button is built from the descriptors it carries.
    const dlBtn2 = wrapEl.querySelector('.plot-dl-btn');
    let csvBtn = wrapEl.querySelector('.plot-csv-btn');
    if (!csvBtn && dlBtn2 && dlBtn2.dataset.csvMod && dlBtn2.dataset.csvNames)
      csvBtn = makeCsvButton(dlBtn2.dataset.csvMod, dlBtn2.dataset.csvNames);
    if (dlBtn2 && !dlBtn2.title) dlBtn2.title = 'Download image';   // like the others
    div.appendChild(figBtn);
    if (csvBtn) div.appendChild(csvBtn);
    if (dlBtn2) div.appendChild(dlBtn2);
    div.appendChild(snapBtn);
    if (copyBtn) div.appendChild(copyBtn);
    div.appendChild(panBtn);
    div.appendChild(zoomBtn);
    if (old) old.remove();
    col.innerHTML = '';
    col.appendChild(div);
    // The line above the plot that the toolbar shares (style.css: a .plot-nav-row just before
    // the plot's box, or before the block that box opens), told how many buttons it holds:
    // the line keeps clear of them, and no more (a sample selector's name cut only there).
    const prev = wrapEl.previousElementSibling || (wrapEl.parentElement && wrapEl.parentElement.firstElementChild === wrapEl ? wrapEl.parentElement.previousElementSibling : null);
    if (wrapEl.classList.contains('plot-wrap') && prev && prev.classList.contains('plot-nav-row')) prev.style.setProperty('--tb-n', String(div.children.length));
    // Re-assert the current mode onto the freshly built buttons/cursor so a re-run
    // of attachTools (e.g. on data refresh) can't leave a stale/partial state.
    this.setMode(this._mode || null);
    // Normalise every toolbar icon (download, CSV, tools) by the minimum-square rule
    // now the plot and its buttons are on-screen — matching the project-bar icons.
    fitCsvIcons(col);
    fitPlotIcons(col);
  }
  /* A log y-axis (opts.yLog): the values drawn are the log10 of the data, ticked at
     the whole decades in view and labelled as powers of ten. Less than two decades in
     view, it falls back to nice steps of the exponent, labelled with the value; so too
     where it cannot be ticked by its decades (byDecades: to v565 a range with no end, to
     v591 one 2^52 decades out, counted its decades for ever). */
  yTicksIn(lo, hi){
    if (!this._opts.yLog) return niceTicks(lo, hi, 5);
    const dec = [];
    if (byDecades(lo, hi)) for (let n = Math.ceil(lo - 1e-9); n <= Math.floor(hi + 1e-9); n++) dec.push(n);
    return dec.length >= 2 ? dec : niceTicks(lo, hi, 5);
  }
  yTickText(t, yv){
    if (!this._opts.yLog) t.textContent = fmtTick(yv);
    else if (Math.abs(yv - Math.round(yv)) < 1e-9){
      const n = Math.round(yv);
      t.innerHTML = `10<tspan baseline-shift="super" font-size="8">${n < 0 ? '−' + (-n) : n}</tspan>`;
    } else t.textContent = fmtTick(Math.pow(10, yv));
  }
  // (a trace locked keeps its highlight)
  _clearCrosshair(){ if (!this.gCross) return; this.gCross.innerHTML=''; if (this.svg._pick) this._paintPick(null, null); }
  // Draw a thin crosshair + a coordinate readout at the pointer (data coordinates via invX/invY)
  _drawCrosshair(clientX, clientY){
    if (!this.gCross) return;
    const {w,h}=this.size(); const m=this.margin;
    const rect=this.svg.getBoundingClientRect();
    const cx=clientX-rect.left, cy=clientY-rect.top;
    if (cx<m.l || cx>w-m.r || cy<m.t || cy>h-m.b){ this._clearCrosshair(); return; }
    this.gCross.innerHTML='';
    this._crossAt(cx, cy, this.invX(cx), this.invY(cy), false);
  }
  /* The crosshair through (cx, cy), px, and its read-out of (xv, yv); `lock`, in the lock's
     colour and kept to the plot's area, a dot on the trace where the two cross. */
  _crossAt(cx, cy, xv, yv, lock){
    const {w,h}=this.size(); const m=this.margin;
    const add=(tag,at)=>{ const el = svgEl(tag,at); this.gCross.appendChild(el); return el; };
    const ln = lock ? {stroke:'#ff3ea5','stroke-width':1.2,'stroke-dasharray':'4,3','class':'plot-lockcross','clip-path':`url(#${this._clipId})`}
                    : {stroke:'#c4ccd6','stroke-width':1,'stroke-dasharray':'4,3','opacity':0.75,'class':'plot-crosshair'};
    add('line',{x1:cx,x2:cx,y1:m.t,y2:h-m.b,...ln});
    add('line',{x1:m.l,x2:w-m.r,y1:cy,y2:cy,...ln});
    if (lock) add('circle',{cx,cy,r:3.5,fill:'#ff3ea5','class':'plot-lockdot','clip-path':`url(#${this._clipId})`});
    // Readout: pinned to the top-left of the plot area (never follows the pointer),
    // one axis per line — x then y — as "AxisName = value unit" (the unit is pulled
    // out of the axis label's trailing parentheses). Bar plots have a categorical x
    // (no meaningful x coordinate under the pointer), so they show the y line only.
    const ylabTxt = this.ylabel || (this.ylabelSvg ? this.ylabelSvg.replace(/<[^>]*>/g,'') : '') || 'y';
    const isBar = this._stored && this._stored.some(e=>e.type==='barpx' || e.type==='box');
    const tx = m.l+8;
    const t=svgEl('text',{x:tx,y:m.t+14,'font-size':12,'text-anchor':'start',fill:'#f0f4f6',stroke:'#0b0f12','stroke-width':3.5,'paint-order':'stroke','font-family':'monospace','class':'plot-readout'});
    if (!isBar){ const l1=svgEl('tspan',{x:tx}); l1.textContent=axisReadout(this.xlabel||'x', xv); t.appendChild(l1); }
    const ta = this._opts.topAxis;
    if (!isBar && ta){ const l3=svgEl('tspan',{x:tx,dy:16}); l3.textContent=`${ta.label||'x₂'} = ${(ta.fmt||readoutNum)(ta.of(xv))}`; t.appendChild(l3); }
    const l2=svgEl('tspan',{x:tx,dy:isBar?0:16}); l2.textContent=axisReadout(ylabTxt, this._opts.yLog ? Math.pow(10, yv) : yv);
    t.appendChild(l2);
    this.gCross.appendChild(t);
  }
  /* The plot's line and point traces, each with what tells it apart across a redraw (its
     key, else its label, else its place) and its name: its label, else the legend's entry
     in its place, else "Series n" (as the figure composer names them). */
  _traces(){
    const leg = legendOf(this.svg);
    const labels = leg ? [...leg.querySelectorAll('span')].map(s=> s.textContent.trim()) : [];
    const out = [];
    for (const e of this._stored){
      if (e.type !== 'line' && e.type !== 'points') continue;
      if (!e.xs || !e.ys || !e.xs.length) continue;
      const n = out.length;
      out.push({ e, id: e.key || e.label || '#' + n, name: e.label || labels[n] || 'Series ' + (n + 1) });
    }
    return out;
  }
  // The trace under (cx, cy), px: the nearest within reach, the one drawn last on a tie.
  _hit(cx, cy){
    const {px, py} = this._projector();
    let best = null, bd = Infinity;
    for (const t of this._traces()){
      const e = t.e, xs = e.xs, ys = e.ys;
      const tol = e.type === 'points' ? (e.r || 2) + 4 : PICK_TOL + (e.width || 1.5)/2;
      let ax = NaN, ay = NaN;
      for (let i = 0; i < xs.length; i++){
        if (!isFinite(xs[i]) || !isFinite(ys[i])) continue;
        if (e.type === 'points' && (xs[i] < this.xmin || xs[i] > this.xmax)) continue;
        const bx = px(xs[i]), by = py(ys[i]);
        let d = Infinity;
        if (e.type === 'points') d = Math.hypot(bx - cx, by - cy);
        else if (!Number.isNaN(ax) && !((ax < cx - tol && bx < cx - tol) || (ax > cx + tol && bx > cx + tol))) d = segDist(cx, cy, ax, ay, bx, by);
        if (d <= tol && d <= bd){ bd = d; best = t; }
        ax = bx; ay = by;
      }
    }
    return best;
  }
  // The trace drawn again over itself, its line HL_FACTOR× as wide (clipped as the data are).
  _highlight(t){
    const el = t.e._el;
    if (!el || !el.isConnected) return;
    const c = el.cloneNode(true);
    if (t.e.type === 'points') c.querySelectorAll('circle').forEach(ci=> ci.setAttribute('stroke-width', (+ci.getAttribute('stroke-width') || 1)*HL_FACTOR));
    else c.setAttribute('stroke-width', (t.e.width || 1.5)*HL_FACTOR);
    c.setAttribute('class', 'plot-pick-hl');
    c.setAttribute('clip-path', `url(#${this._clipId})`);
    this.gCross.appendChild(c);
  }
  /* The trace's name in a small square label by (x, y) px, kept in the plot: in its colour
     where that reads on the background, else in the background's with a border. */
  _pickLabel(t, x, y){
    const {w,h}=this.size(); const m=this.margin;
    const bg = backgroundOf(this.svg), col = rgbOf(t.e.color), own = col && contrastOf(col, bg) >= 3;
    const ink = inkOn(own ? col : bg);
    const g = svgEl('g', {'class':'plot-pick-label'});
    const r = svgEl('rect', own ? {x:0, y:0, width:0, height:0, fill:t.e.color}
                                : {x:0, y:0, width:0, height:0, fill:`rgb(${bg.join(',')})`, stroke:ink, 'stroke-width':1});
    const tx = svgEl('text', {x:0, y:0, 'font-size':11, fill:ink, 'dominant-baseline':'central'});
    tx.textContent = t.name;
    g.append(r, tx); this.gCross.appendChild(g);
    const bw = (tx.getComputedTextLength() || t.name.length*6) + 10, bh = 17;
    let lx = x + 12, ly = y - 12 - bh;
    if (lx + bw > w - m.r) lx = x - 12 - bw;
    if (lx < m.l) lx = m.l;
    if (ly < m.t) ly = Math.min(y + 12, h - m.b - bh);
    r.setAttribute('x', lx); r.setAttribute('y', ly); r.setAttribute('width', bw); r.setAttribute('height', bh);
    tx.setAttribute('x', lx + 5); tx.setAttribute('y', ly + bh/2);
  }
  /* A label of a few lines by (x, y) px, in a picked trace's label's style (_pickLabel): in
     `color` where that reads on the background, else in the background's with a border; kept
     in the plot. Drawn into `g` (a module's own layer: GC's run overview, a point hovered). */
  tagAt(g, x, y, lines, color){
    const {w,h}=this.size(); const m=this.margin;
    const bg = backgroundOf(this.svg), col = rgbOf(color), own = col && contrastOf(col, bg) >= 3;
    const ink = inkOn(own ? col : bg);
    const box = svgEl('g', {'class':'plot-pick-label', 'pointer-events':'none'});
    const r = svgEl('rect', own ? {x:0, y:0, width:0, height:0, fill:color}
                                : {x:0, y:0, width:0, height:0, fill:`rgb(${bg.join(',')})`, stroke:ink, 'stroke-width':1});
    const tx = svgEl('text', {x:0, y:0, 'font-size':11, fill:ink});
    lines.forEach((l, i)=>{ const s = svgEl('tspan', {x:0, dy: i ? 14 : 0}); s.textContent = l; tx.appendChild(s); });
    box.append(r, tx); g.appendChild(box);
    const tw = Math.max(...[...tx.childNodes].map((s, i)=> s.getComputedTextLength() || lines[i].length*6));
    const bw = tw + 10, bh = 14*lines.length + 4;
    let lx = x + 12, ly = y - 12 - bh;
    if (lx + bw > w - m.r) lx = x - 12 - bw;
    if (lx < m.l) lx = m.l;
    if (ly < m.t) ly = Math.min(y + 12, h - m.b - bh);
    r.setAttribute('x', lx); r.setAttribute('y', ly); r.setAttribute('width', bw); r.setAttribute('height', bh);
    tx.setAttribute('y', ly + 13);
    tx.querySelectorAll('tspan').forEach(s=> s.setAttribute('x', lx + 5));
    return box;
  }
  /* The pointer at (cx, cy), px (null: off the plot): the trace locked or hovered drawn out,
     and the crosshair on its data point (nearestIndex). `keep`: the locked point stays the
     one it was (an arrow key, a redraw), whatever the pointer. */
  _paintPick(cx, cy, keep){
    const g = this.gCross; if (!g) return;
    g.innerHTML = '';
    const {w,h}=this.size(); const m=this.margin;
    const inside = cx != null && cx>=m.l && cx<=w-m.r && cy>=m.t && cy<=h-m.b;
    const st = this.svg._pick, traces = this._traces();
    const lock = st ? traces.find(t=> t.id === st.lock) : null;
    if (st && !lock){ this.svg._pick = null; _locked.delete(this.svg); }
    const hov = !lock && inside && !pickOff(this) ? this._hit(cx, cy) : null;
    if (lock || hov) this._highlight(lock || hov);
    // The crosshair on point i of trace t, when it is in the view.
    const at = (t, i, locked)=>{
      const xv = t.e.xs[i], yv = t.e.ys[i];
      if (!(i >= 0) || !finitePt(t.e, i) || xv < this.xmin || xv > this.xmax || yv < this.ymin || yv > this.ymax) return false;
      const X = this.px(xv), Y = this.py(yv);
      this._crossAt(X, Y, xv, yv, locked);
      this._pickLabel(t, X, Y);
      return true;
    };
    if (lock){
      if ((!keep && inside) || !(st.i >= 0 && st.i < lock.e.xs.length)) st.i = inside ? nearestIndex(this, lock.e, cx, cy) : -1;
      at(lock, st.i, true);
      return;
    }
    if (!inside) return;
    if (!(hov && at(hov, nearestIndex(this, hov.e, cx, cy), false))) this._crossAt(cx, cy, this.invX(cx), this.invY(cy), false);
  }
  // Painted again where the pointer last was (a redraw, a release), a lock on its point.
  _repaintPick(){
    const l = this.svg._pickLast, r = l && this.svg.getBoundingClientRect();
    this._paintPick(l ? l.x - r.left : null, l ? l.y - r.top : null, true);
  }
  // After a drawing, the lock painted again once the drawing is done.
  _pickSoon(){
    if (!this.svg._pick || this._pickQ) return;
    this._pickQ = true;
    requestAnimationFrame(()=>{ this._pickQ = false; if (this.svg._plot === this && this.svg._pick) this._repaintPick(); });
  }
  // A click at (clientX, clientY): the trace there locked on its point there, or the lock let go.
  _pickClick(clientX, clientY){
    const r = this.svg.getBoundingClientRect(), cx = clientX - r.left, cy = clientY - r.top;
    const {w,h}=this.size(); const m=this.margin;
    const t = cx>=m.l && cx<=w-m.r && cy>=m.t && cy<=h-m.b ? this._hit(cx, cy) : null;
    if (t){ this.svg._pick = { lock: t.id, i: nearestIndex(this, t.e, cx, cy) }; _locked.add(this.svg); _lastLocked = this.svg; }
    else if (this.svg._pick){ this.svg._pick = null; _locked.delete(this.svg); }
    else return;
    this._paintPick(cx, cy, true);
  }
  _initInteraction(){
    // View-only plots (e.g. the residual strip) get no pan/zoom interaction at all.
    if (this._opts.noInteraction) return;
    const svg = this.svg;
    // Bind the pointer listeners ONCE per <svg> element. A new Plot on the same svg
    // just becomes svg._plot (updated in the constructor); all handlers act on the
    // current svg._plot. This avoids stacking stale listeners from old instances,
    // which was the source of the pan/zoom ghost-state bugs.
    if (svg._interactionBound) return;
    svg._interactionBound = true;
    let pan = null, zoomStart = null, zoomRect = null;

    svg.addEventListener('pointerdown', e=>{
      const P = svg._plot; if (!P) return;
      if (e.button !== 0) return;
      if (e.target.closest('.plot-goverlay')) return;
      if (P._mode === 'pan'){
        pan = {x:e.clientX, y:e.clientY, xmin:P.xmin, xmax:P.xmax, ymin:P.ymin, ymax:P.ymax};
        svg.setPointerCapture(e.pointerId);
        svg.style.cursor = 'move';
      } else if (P._mode === 'zoom'){
        const svgRect = svg.getBoundingClientRect();
        zoomStart = {cx: e.clientX - svgRect.left, cy: e.clientY - svgRect.top};
        svg.setPointerCapture(e.pointerId);
        zoomRect = svgEl('rect',{x:zoomStart.cx,y:zoomStart.cy,width:0,height:0,fill:'rgba(100,160,255,0.12)',stroke:'rgba(100,160,255,0.7)','stroke-width':1,'pointer-events':'none'});
        P.gOverlay.appendChild(zoomRect);
      }
    });

    svg.addEventListener('pointermove', e=>{
      const P = svg._plot; if (!P) return;
      if (P._mode === 'pan' && pan){
        const {w,h}=P.size(); const m=P.margin;
        const dx=(e.clientX-pan.x)/(w-m.l-m.r)*(pan.xmax-pan.xmin);
        const dy=(e.clientY-pan.y)/(h-m.t-m.b)*(pan.ymax-pan.ymin);
        P.xmin=pan.xmin-dx; P.xmax=pan.xmax-dx;
        P.ymin=pan.ymin+dy; P.ymax=pan.ymax+dy;
        P._viewMoved();
        P._clearCrosshair();
      } else if (P._mode === 'zoom' && zoomStart && zoomRect){
        const svgRect = svg.getBoundingClientRect();
        const cx=e.clientX-svgRect.left, cy=e.clientY-svgRect.top;
        zoomRect.setAttribute('x', Math.min(cx,zoomStart.cx));
        zoomRect.setAttribute('y', Math.min(cy,zoomStart.cy));
        zoomRect.setAttribute('width', Math.abs(cx-zoomStart.cx));
        zoomRect.setAttribute('height', Math.abs(cy-zoomStart.cy));
      } else if (P._mode || svg._suppressReadout){
        P._clearCrosshair(); // pan/zoom tool or add-peak armed → no position readout
      } else if (pickOff(P)){
        P._drawCrosshair(e.clientX, e.clientY); // hover readout (no tool active)
      } else {
        // hover readout, and the trace under the pointer (or the one locked) picked out
        svg._pickLast = {x:e.clientX, y:e.clientY};
        const r = svg.getBoundingClientRect();
        P._paintPick(e.clientX - r.left, e.clientY - r.top);
      }
    });
    svg.addEventListener('pointerleave', ()=>{ svg._pickLast = null; const P = svg._plot; if (P) P._clearCrosshair(); });
    /* A click that locks a trace or lets it go: pressed and released in place, on no
       overlay (a draggable line), with no tool armed and no pointer of the module's own.
       The press is seen in the capture phase: a line's drag stops its propagation. */
    let pickDown = null;
    svg.addEventListener('pointerdown', e=>{
      const P = svg._plot;
      pickDown = P && e.button === 0 && !e.target.closest('.plot-goverlay') && !pickOff(P) ? {x:e.clientX, y:e.clientY} : null;
    }, true);
    svg.addEventListener('click', e=>{
      const P = svg._plot, d = pickDown; pickDown = null;
      if (!P || !d || pickOff(P) || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) return;
      P._pickClick(e.clientX, e.clientY);
    });

    const endDrag = ()=>{ pan=null; zoomStart=null; if (zoomRect){ zoomRect.remove(); zoomRect=null; } };

    svg.addEventListener('pointerup', e=>{
      const P = svg._plot; if (!P){ endDrag(); return; }
      if (P._mode === 'zoom' && zoomStart){
        const svgRect = svg.getBoundingClientRect();
        const cx=e.clientX-svgRect.left, cy=e.clientY-svgRect.top;
        const dw=Math.abs(cx-zoomStart.cx), dh=Math.abs(cy-zoomStart.cy);
        if (zoomRect){ zoomRect.remove(); zoomRect=null; }
        if (dw > 5 && dh > 5){
          const x1=P.invX(Math.min(cx,zoomStart.cx)), x2=P.invX(Math.max(cx,zoomStart.cx));
          const y1=P.invY(Math.min(cy,zoomStart.cy)), y2=P.invY(Math.max(cy,zoomStart.cy));
          P.xmin=Math.min(x1,x2); P.xmax=Math.max(x1,x2);
          P.ymin=Math.min(y1,y2); P.ymax=Math.max(y1,y2);
          P._viewMoved();
        }
      }
      endDrag();
    });

    svg.addEventListener('pointercancel', ()=>{
      const P = svg._plot; endDrag();
      if (P) svg.style.cursor = P._mode==='pan'?'move':P._mode==='zoom'?'crosshair':'';
    });

    svg.addEventListener('dblclick', e=>{
      const P = svg._plot; if (!P || !P._mode || e.target.closest('.plot-goverlay')) return;
      P.xmin=P._origXmin; P.xmax=P._origXmax;
      P.ymin=P._origYmin; P.ymax=P._origYmax;
      P._viewMoved();
    });
  }
}
// Coalesce the burst of resize events fired during a window drag into one redraw
// per animation frame — otherwise each event triggers a full synchronous redraw
// and the drag feels like it hangs for seconds.
// Resize handling has two speeds. Recomputing a module's analysis (Kubelka-Munk,
// smoothing, regression search…) every frame of a window drag is far too heavy on
// large datasets. But the analysis results don't change with the window size — only
// the pixel geometry does — so during the drag we just RE-PROJECT each visible plot
// from its already-computed data (cheap: one getBoundingClientRect per plot, plain
// arithmetic per point). The full recompute runs once, after the resize settles.
let _resizeRAF = null, _resizeSettle = null;
window.addEventListener('resize', ()=>{
  if (!_resizeRAF) _resizeRAF = requestAnimationFrame(()=>{
    _resizeRAF = null;
    document.querySelectorAll('svg.plot').forEach(svg=>{
      const P = svg._plot;
      if (P && svg.getClientRects().length){ try { P._refresh(); } catch(e){} }
    });
  });
  clearTimeout(_resizeSettle);
  _resizeSettle = setTimeout(()=>{
    // Drop any live re-projection still queued so it can't run after (and undo) the
    // full redraw, and do the final recompute a frame later — once the browser has
    // settled the new layout — so plots never end up sized to a transient width.
    if (_resizeRAF){ cancelAnimationFrame(_resizeRAF); _resizeRAF = null; }
    requestAnimationFrame(()=> redrawAll());
  }, 180);
});

// With asBlob=true, resolves to a PNG Blob of the (current-view) plot instead of
// triggering a download — used by the "copy image" button. `also` (v545): the svgs of the
// panels linked to it (linkX), stacked under it in one image, its legend under them all.
function downloadSvgClean(svgNode, filename, legendEl, currentView, asBlob, also){
  const ns = 'http://www.w3.org/2000/svg';
  const parts = [svgNode, ...(also || [])].map(s=> cleanCopy(s, currentView));
  let workSvg, w, h;
  if (parts.length === 1) ({ workSvg, w, h } = parts[0]);
  else {
    w = Math.max(...parts.map(q=> q.w)); h = 0;
    workSvg = document.createElementNS(ns, 'svg');
    workSvg.setAttribute('xmlns', ns);
    workSvg.setAttribute('font-family', 'Arial, sans-serif');
    for (const q of parts){
      q.workSvg.setAttribute('x', 0); q.workSvg.setAttribute('y', h);
      q.workSvg.setAttribute('width', q.w); q.workSvg.setAttribute('height', q.h);
      workSvg.appendChild(q.workSvg); h += q.h;
    }
  }
  return exportSvg(workSvg, w, h, filename, legendEl, asBlob);
}
// A plot's svg as it is exported: cleaned of what the page alone shows, in the export's ink,
// its ticks drawn on every side; at its full range unless `currentView`. → { workSvg, w, h }
function cleanCopy(svgNode, currentView){
  const plotObj = svgNode._plot || null;
  const bbox = svgNode.getBoundingClientRect();
  const w = bbox.width || 900; const h = bbox.height || 480;
  const m = plotObj ? plotObj.margin : {l:55,r:20,t:15,b:40};

  let workSvg;
  if (plotObj && !currentView){
    // Synchronously render the live plot at the original (full) range, clone it,
    // then restore the current range. No repaint happens between, so the user
    // never sees the live plot change.
    const cur = {xmin:plotObj.xmin, xmax:plotObj.xmax, ymin:plotObj.ymin, ymax:plotObj.ymax};
    plotObj.xmin = plotObj._origXmin; plotObj.xmax = plotObj._origXmax;
    plotObj.ymin = plotObj._origYmin; plotObj.ymax = plotObj._origYmax;
    plotObj._refresh();
    workSvg = svgNode.cloneNode(true);
    plotObj.xmin = cur.xmin; plotObj.xmax = cur.xmax;
    plotObj.ymin = cur.ymin; plotObj.ymax = cur.ymax;
    plotObj._refresh();
  } else {
    workSvg = svgNode.cloneNode(true);
  }
  workSvg.querySelectorAll('.plot-goverlay, .plot-cross').forEach(el=>{ while(el.firstChild) el.removeChild(el.firstChild); });

  workSvg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  workSvg.setAttribute('font-family', 'Arial, sans-serif');

  workSvg.querySelectorAll('.plot-grid').forEach(el=>el.remove());
  workSvg.querySelectorAll('.plot-border').forEach(el=>el.setAttribute('stroke','#333333'));
  workSvg.querySelectorAll('.plot-errbar').forEach(el=>el.setAttribute('stroke','#333333'));
  workSvg.querySelectorAll('.plot-tick').forEach(el=>{
    el.setAttribute('fill','#333333');
    el.setAttribute('font-family','Arial, sans-serif');
    el.setAttribute('font-size', Math.round(parseFloat(el.getAttribute('font-size')||10) * 1.6));
    // a log axis's exponent grows with its 10
    el.querySelectorAll('tspan[font-size]').forEach(t=> t.setAttribute('font-size', Math.round(parseFloat(t.getAttribute('font-size')) * 1.6)));
  });
  workSvg.querySelectorAll('.plot-label').forEach(el=>{
    el.setAttribute('fill','#333333');
    el.setAttribute('font-family','Arial, sans-serif');
    const fs = Math.round(parseFloat(el.getAttribute('font-size')||11) * 1.6);
    el.setAttribute('font-size', fs);
    el.querySelectorAll('.plot-sub').forEach(t=> t.setAttribute('baseline-shift', (-SUB_DROP * fs).toFixed(2)));
  });

  // Add tick marks (primary + secondary, inner + outer, mirrored on all sides)
  if (plotObj){
    const gAxes = workSvg.querySelector('.plot-gaxes');
    const PO = 5, PI = 4;   // primary outer/inner length (px)
    const SO = 3, SI = 2.5; // secondary outer/inner length
    const TS = '#333333';
    const rx1 = currentView ? plotObj.xmin : plotObj._origXmin;
    const rx2 = currentView ? plotObj.xmax : plotObj._origXmax;
    const ry1 = currentView ? plotObj.ymin : plotObj._origYmin;
    const ry2 = currentView ? plotObj.ymax : plotObj._origYmax;
    const toSvgX = xv => m.l + (xv-rx1)/(rx2-rx1)*(w-m.l-m.r);
    const toSvgY = yv => h-m.b - (yv-ry1)/(ry2-ry1)*(h-m.t-m.b);
    const addLine = (x1,y1,x2,y2,sw) => gAxes.appendChild(svgEl('line',{x1,y1,x2,y2,stroke:TS,'stroke-width':sw}));

    // (a panel over another, its x labels on the one under it, keeps its ticks: xTickMarks)
    if (!plotObj.noXTickLabels || plotObj._opts.xTickMarks){
      const xTicks = plotObj._opts.xTickStep
        ? fixedTicks(rx1, rx2, plotObj._opts.xTickStep)
        : niceTicks(rx1, rx2, 5);
      // A plot with a second x-axis along the top keeps that side for its ticks.
      const top = !plotObj._opts.topAxis;
      for (const xv of xTicks){
        const px = toSvgX(xv);
        if (px < m.l-1 || px > w-m.r+1) continue;
        addLine(px,h-m.b+PO, px,h-m.b-PI, 1.2); // bottom
        if (top) addLine(px,m.t-PO,   px,m.t+PI,   1.2); // top
      }
      if (xTicks.length >= 2){
        const step = xTicks[1]-xTicks[0];
        // (a step that no longer moves xv stops the loop, as in niceTicks)
        for (let xv = xTicks[0]-step/2; xv <= rx2+step/2 && xv + step > xv; xv += step){
          const px = toSvgX(xv);
          if (px < m.l-1 || px > w-m.r+1) continue;
          addLine(px,h-m.b+SO, px,h-m.b-SI, 0.9);
          if (top) addLine(px,m.t-SO,   px,m.t+SI,   0.9);
        }
      }
    }

    if (!plotObj.noYTickLabels){
      const yTicks = plotObj.yTicksIn(ry1, ry2);
      for (const yv of yTicks){
        const py = toSvgY(yv);
        if (py < m.t-1 || py > h-m.b+1) continue;
        addLine(m.l-PO,   py, m.l+PI,   py, 1.2); // left
        addLine(w-m.r+PO, py, w-m.r-PI, py, 1.2); // right
      }
      // On a log axis ticked by decades the minor ticks are the 2…9 of each.
      const decades = plotObj._opts.yLog && byDecades(ry1, ry2) && yTicks.every(v=> Number.isInteger(v));
      if (decades){
        for (let n = Math.floor(ry1); n <= Math.ceil(ry2); n++) for (let k = 2; k <= 9; k++){
          const py = toSvgY(n + Math.log10(k));
          if (py < m.t-1 || py > h-m.b+1) continue;
          addLine(m.l-SO,   py, m.l+SI,   py, 0.9);
          addLine(w-m.r+SO, py, w-m.r-SI, py, 0.9);
        }
      } else if (yTicks.length >= 2){
        const step = yTicks[1]-yTicks[0];
        for (let yv = yTicks[0]-step/2; yv <= ry2+step/2 && yv + step > yv; yv += step){
          const py = toSvgY(yv);
          if (py < m.t-1 || py > h-m.b+1) continue;
          addLine(m.l-SO,   py, m.l+SI,   py, 0.9);
          addLine(w-m.r+SO, py, w-m.r-SI, py, 0.9);
        }
      }
    }
  }

  return { workSvg, w, h };
}
// The export of `workSvg` (w × h): the legend under it, a white page, then the file (its format
// the settings') or, asBlob, a PNG Blob.
function exportSvg(workSvg, w, h, filename, legendEl, asBlob){
  const ns = 'http://www.w3.org/2000/svg';
  // Parse legend
  const legItems = [];
  if (legendEl) legendEl.querySelectorAll('span').forEach(span=>{
    const col = span.querySelector('i') ? span.querySelector('i').style.background : '#888';
    const txt = span.textContent.trim();
    if (txt) legItems.push({col, txt});
  });
  const fontSize = 15, iH = 13, rowH = 24, legPadT = 12, legMarginL = 56, gap = 22;
  // Measure label widths precisely so legend entries never overlap
  const measCtx = document.createElement('canvas').getContext('2d');
  measCtx.font = `${fontSize}px Arial, sans-serif`;
  const rows = []; let row = [], rx = legMarginL;
  for (const item of legItems){
    const tw = measCtx.measureText(item.txt).width;
    const iw = iH + 5 + tw + gap;
    if (row.length && rx + iw > w-10){ rows.push(row); row=[]; rx=legMarginL; }
    row.push({item, x:rx}); rx+=iw;
  }
  if (row.length) rows.push(row);
  const legH = rows.length ? legPadT + rows.length*rowH + 8 : 0;
  const totalH = h + legH;

  // Slight padding to prevent label clipping at edges
  const padL = 8, padT = 6;
  workSvg.setAttribute('viewBox', `${-padL} ${-padT} ${w+padL} ${totalH+padT}`);
  workSvg.setAttribute('width', w+padL); workSvg.setAttribute('height', totalH+padT);

  const bg = document.createElementNS(ns,'rect');
  bg.setAttribute('x',-padL); bg.setAttribute('y',-padT);
  bg.setAttribute('width',w+padL); bg.setAttribute('height',totalH+padT);
  bg.setAttribute('fill','#ffffff');
  workSvg.insertBefore(bg, workSvg.firstChild);

  if (rows.length){
    const legG = document.createElementNS(ns,'g');
    rows.forEach((r,ri)=>{
      const cy = h + legPadT + ri*rowH + iH;
      r.forEach(({item,x})=>{
        const rect = document.createElementNS(ns,'rect');
        rect.setAttribute('x',x); rect.setAttribute('y',cy-iH+2);
        rect.setAttribute('width',iH); rect.setAttribute('height',iH);
        rect.setAttribute('fill',item.col); rect.setAttribute('rx',2); legG.appendChild(rect);
        const t = document.createElementNS(ns,'text');
        t.setAttribute('x',x+iH+5); t.setAttribute('y',cy+2);
        t.setAttribute('font-size',fontSize); t.setAttribute('fill','#333333');
        t.setAttribute('font-family','Arial, sans-serif'); t.textContent=item.txt;
        legG.appendChild(t);
      });
    });
    workSvg.appendChild(legG);
  }

  const svgStr = new XMLSerializer().serializeToString(workSvg);
  const fmt = asBlob ? 'png' : (settings.plotFmt || 'png');
  const baseName = filename.replace(/\.[^.]+$/, '');
  if (!asBlob && fmt === 'svg'){
    const blob = new Blob([svgStr],{type:'image/svg+xml'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href=url; a.download=baseName+'.svg';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(()=>URL.revokeObjectURL(url), 1000);
    return;
  }
  const mimeMap = {png:'image/png', jpeg:'image/jpeg', webp:'image/webp'};
  const mime = asBlob ? 'image/png' : (mimeMap[fmt] || 'image/png');
  const scale = 2;
  const cW = (w+padL)*scale, cH = (totalH+padT)*scale;
  const canvas = document.createElement('canvas');
  canvas.width = cW; canvas.height = cH;
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const svgBlob = new Blob([svgStr],{type:'image/svg+xml;charset=utf-8'});
  const svgUrl = URL.createObjectURL(svgBlob);
  const run = (resolve, reject)=>{
    const img = new Image();
    img.onload = ()=>{
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(svgUrl);
      if (asBlob){ canvas.toBlob(b=> b ? resolve(b) : reject(new Error('toBlob failed')), 'image/png'); return; }
      const a = document.createElement('a');
      a.download = baseName+'.'+fmt;
      a.href = canvas.toDataURL(mime, fmt==='jpeg'?0.92:undefined);
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      resolve();
    };
    img.onerror = ()=>{ URL.revokeObjectURL(svgUrl); reject(new Error('image load failed')); };
    img.src = svgUrl;
  };
  if (asBlob) return new Promise(run);
  run(()=>{}, ()=>{});
}
document.addEventListener('click', e=>{
  const btn = e.target.closest('[data-dl-svg]');
  if (!btn) return;
  const el = near(btn, btn.dataset.dlSvg);
  const legEl = btn.dataset.dlLegend ? near(btn, btn.dataset.dlLegend) : null;
  // (linked panels: the others' svgs, data-dl-also, stacked under it)
  const also = btn.dataset.dlAlso ? btn.dataset.dlAlso.split(',').map(id=> near(btn, id.trim())).filter(Boolean) : null;
  if (el && also && also.length) downloadSvgClean(el, btn.dataset.dlName || btn.dataset.dlSvg+'.svg', legEl, false, false, also);
  else if (el) downloadSvgClean(el, btn.dataset.dlName || btn.dataset.dlSvg+'.svg', legEl);
});

/* Panels stacked in one box that share their x (v545, GC's chromatogram over its residuals):
   a pan, a zoom or a reset in one of them, the panel under the pointer, gives the others its
   x range at once (Plot._viewMoved), each keeping its own y; a tool armed in one is armed in
   all (setMode). One toolbar serves them (attachTools with { group }): its images stack the
   panels, its composer takes each as a panel of its own. Called again whenever a panel is
   made anew. */
function linkX(plots){ plots.forEach(p=>{ p._linked = plots; }); }


export {
  niceRun, niceTicks, fmtTick, axisReadout, svgEl, SUB_DROP, TILT_DY, Plot, linkX
};
