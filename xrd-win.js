/* =========================================================
   XRPD — a card's window (v600): the part of a pattern it works on, the whole pattern
   (Whole) or the points between two 2θ (Partial). The Scherrer card searches its peaks there,
   its smoothing and baseline made on the whole pattern (xrd-peaks-model.js); the Rietveld card
   refines the points there alone (xrd-rv-model.js). Both draw the pattern whole, shaded
   outside the window, its two lines dragged on the plot or its ends typed in two fields.
   Here: a window's values made valid, clamped and placed on a pattern, the points it holds;
   its markup; and, for the page, its controls and its drawing on a plot (winControls,
   winDraw), which touch the page only when called, so that Node's tests read the rest.
   A window is { on, lo, hi }: on, Partial; lo, hi its ends in °2θ, kept while it is Whole
   (a switch back finds them), null before it was ever Partial.
========================================================= */

// The least span of a window (°2θ), half the pattern's at most; Whole, and its ends unset.
const WIN_SPAN = 1;
export const WHOLE = Object.freeze({ on: false, lo: null, hi: null });
const fin = Number.isFinite;
// A window from anything (a state read back may hold anything): its ends where both are
// numbers, lo below hi; Partial only with them.
export function winOf(v){
  const q = v && typeof v === 'object' ? v : {}, ends = fin(q.lo) && fin(q.hi) && q.lo < q.hi;
  return ends ? Object.freeze({ on: q.on === true, lo: q.lo, hi: q.hi }) : WHOLE;
}
// A pattern's 2θ range, low end first (its axis runs either way).
const xRange = x =>{ const a = x[0], b = x[x.length - 1]; return a <= b ? [a, b] : [b, a]; };
const spanOf = (a, b)=> Math.min(WIN_SPAN, (b - a)/2);
// A value as kept and shown: to a thousandth of a degree (a line dragged: a hundredth).
const winRound = (v, d = 3)=> +v.toFixed(d);
export const winNum = v => fin(v) ? String(winRound(v)) : '';
// Its ends placed on a pattern's range, from a to b: within it, the least span apart.
function fitted(lo, hi, a, b){
  const s = spanOf(a, b);
  lo = Math.min(Math.max(lo, a), b - s);
  return [lo, Math.max(Math.min(hi, b), lo + s)];
}
// Partial chosen on a pattern of 2θ x: the first time at 10 % and 90 % of its range, else at its
// ends kept, placed on it.
function winOpened(w, x){
  const [a, b] = xRange(x);
  const [lo, hi] = w.lo == null ? [winRound(a + 0.1*(b - a), 2), winRound(b - 0.1*(b - a), 2)] : fitted(w.lo, w.hi, a, b);
  return Object.freeze({ on: true, lo, hi });
}
/* One end moved to v (side 'lo' or 'hi'), the window placed on the pattern of 2θ x first: within
   the pattern's range, the least span from the other end. */
function winMoved(w, side, v, x){
  const [a, b] = xRange(x), s = spanOf(a, b);
  let [lo, hi] = w.lo == null ? [a, b] : fitted(w.lo, w.hi, a, b);
  if (side === 'lo') lo = Math.min(Math.max(v, a), hi - s);
  else hi = Math.max(Math.min(v, b), lo + s);
  return Object.freeze({ on: true, lo, hi });
}
// Its range on a pattern of 2θ x: null, the whole; else its ends within the pattern's range
// (lo above hi where it lies outside it: no point).
export function winAt(w, x){
  if (!w || !w.on) return null;
  const [a, b] = xRange(x);
  return [Math.max(w.lo, a), Math.min(w.hi, b)];
}
// The points of x within a range (r: winAt's; null, every one), [first, last] (none: first
// past last). The axis runs one way, so they are one run.
export function winIdx(x, r){
  const n = x.length;
  if (!r) return [0, n - 1];
  let i0 = n, i1 = -1;
  for (let i = 0; i < n; i++) if (x[i] >= r[0] && x[i] <= r[1]){ if (i0 === n) i0 = i; i1 = i; }
  return [i0, i1];
}
// A window as a state keeps it (winOf reads it back), and as two keys compare it.
export const winState = w => ({ on: w.on, lo: w.lo, hi: w.hi });
export const winKey = w => w && w.on ? w.lo + '–' + w.hi : 'whole';
// A range as words: "2θ 20–60°".
export const winText = r => `2θ ${winNum(r[0])}–${winNum(r[1])}°`;
// A range a result keeps (xrd-rv-model.js resultRecord's): two numbers, low first; else none.
export const rangeOf = v => Array.isArray(v) && v.length === 2 && fin(v[0]) && fin(v[1]) && v[0] < v[1] ? v : null;

/* ---- The markup: its rows in a .param-grid (the Scherrer card's parameters, the Rietveld
   card's side). p: the ids' prefix; chip: what follows its title (the Scherrer card's all /
   one). Whole and Partial, the fields under them while it is Partial. ---- */
const PICK_TITLE = 'Whole: the whole pattern. Partial: the part between two 2θ, set by dragging its two lines on the plot or typed here';
export const winHtml = (p, chip = '')=> `
              <div class="txt-label pg-title">Window (&#176;2&#952;)${chip ? ' ' + chip : ''}</div>
              <div class="pg-field win-pick" role="group" aria-label="Window" title="${PICK_TITLE}">
                <button type="button" class="mode-chip win-chip is-on" id="${p}WinWhole" aria-pressed="true">Whole</button>
                <button type="button" class="mode-chip win-chip" id="${p}WinPart" aria-pressed="false">Partial</button>
              </div>
              <div class="pg-field win-lims" id="${p}WinLims" hidden>
                <input type="text" inputmode="decimal" id="${p}WinLo" autocomplete="off" aria-label="Window from (°2θ)" title="The window's low end (°2θ)">
                <span class="win-dash" aria-hidden="true">&#8211;</span>
                <input type="text" inputmode="decimal" id="${p}WinHi" autocomplete="off" aria-label="Window to (°2θ)" title="The window's high end (°2θ)">
              </div>`;
// A value typed and clamped (the pattern's range, the least span from the other end), said
// under its field as it flashes (utils.js flashFieldInvalid).
const clampRule = (x, v)=>{ const [a, b] = xRange(x); return `Within the pattern's ${winNum(a)}–${winNum(b)}°, at least ${winNum(spanOf(a, b))}° from the other end: ${winNum(v)} taken.`; };

/* ---- The page ---- */
/* The controls (winHtml's, found by $): Whole and Partial, the two fields. o: { get() → { w,
   x }: the window on show and its pattern's 2θ (x null: no pattern), set(w): a window chosen,
   a step }. u: utils.js's guardNumericInput (a value that is no number shaken and set back)
   and flashFieldInvalid, which need a page to load. Partial chosen opens the window
   (winOpened); a value typed moves its end (winMoved), clamped and said so. → { sync(lock),
   show(w) }: the controls as the window on show is (lock: a run going on, or no pattern),
   the fields alone (a line being dragged). */
export function winControls($, o, u){
  const whole = $('WinWhole'), part = $('WinPart'), lims = $('WinLims'), ends = { lo: $('WinLo'), hi: $('WinHi') };
  const show = w =>{ for (const k in ends){ const t = winNum(w[k]); if (ends[k].value !== t) ends[k].value = t; } };
  const pick = on =>{
    const { w, x } = o.get();
    if (x && w.on !== on) o.set(on ? winOpened(w, x) : Object.freeze({ ...w, on: false }));
  };
  whole.addEventListener('click', ()=> pick(false));
  part.addEventListener('click', ()=> pick(true));
  for (const side in ends){
    const el = ends[side];
    u.guardNumericInput(el, {});
    el.addEventListener('change', ()=>{
      const { w, x } = o.get(), v = parseFloat(String(el.value).trim().replace(',', '.'));
      if (!x || !w.on || !fin(v)) return;
      const nw = winMoved(w, side, winRound(v), x);
      if (nw[side] !== winRound(v)) u.flashFieldInvalid(el, clampRule(x, nw[side]));
      show(nw);
      if (nw.lo !== w.lo || nw.hi !== w.hi) o.set(nw);
    });
    el.addEventListener('keydown', e=>{ if (e.key === 'Enter') el.blur(); });
  }
  return {
    show,
    sync(lock){
      const { w } = o.get();
      [[whole, !w.on], [part, w.on]].forEach(([b, on])=>{ b.classList.toggle('is-on', on); b.setAttribute('aria-pressed', String(on)); b.disabled = lock; });
      lims.hidden = !w.on;
      // (its ends kept while it is Whole, hidden; a field being typed in left as it is)
      for (const k in ends){ ends[k].disabled = lock; if (ends[k] !== document.activeElement) ends[k].value = winNum(w[k]); }
    },
  };
}
/* The window on a plot, drawn after its axes (before its curves: its bands lie under them):
   the pattern shaded outside it, and its two lines (plot.js vline, the Tauc card's), dragged
   unless `fixed`. w: the window; x: the pattern's 2θ. A line dragged moves its end within
   the pattern and the least span from the other (winMoved, to a hundredth of a degree), the
   bands and the line following a frame at a time (the plot drawn again from what it holds,
   as a zoom draws it), drag(w) told; released, drop(w). */
export const WIN_COLOR = '#d050ff';
const SHADE = '#8a95a3', SHADE_ALPHA = 0.18;
export function winDraw(plot, w, x, { fixed, drag, drop }){
  const r = winAt(w, x);
  if (!r) return;
  const [a, b] = xRange(x), last = ()=> plot._stored[plot._stored.length - 1];
  plot.vband(a, r[0], SHADE, SHADE_ALPHA); const left = last();
  plot.vband(r[1], b, SHADE, SHADE_ALPHA); const right = last();
  let cur = w, raf = 0;
  const lines = {};
  const at = side => v =>{
    cur = winMoved(cur, side, winRound(v, 2), x);
    lines.lo.xv = left.x1 = cur.lo; lines.hi.xv = right.x0 = cur.hi;
    drag(cur);
    if (!raf) raf = requestAnimationFrame(()=>{ raf = 0; plot._refresh(); });
  };
  const end = ()=>{ if (raf){ cancelAnimationFrame(raf); raf = 0; } drop(cur); };
  for (const side of ['lo', 'hi']){
    plot.vline(side === 'lo' ? r[0] : r[1], WIN_COLOR, !fixed, fixed ? null : at(side), fixed ? null : end, 'xrd-win');
    lines[side] = last();
  }
}
