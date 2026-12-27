/* =========================================================
   GENERIC UTILITIES
========================================================= */
import { fixed, isFixed } from './db.js';
import { ALERT_ICON, boxHtml, notesFor, esc, fileLine, linesHtml, groupScope, groupToggled } from './alerts.js';
import { listHtml, menuHtml } from './filelist-html.js';
import { fileOf, downloadOf, zipEntries, gapFor, landing, outside, halfAt, movedFrom, rowMenu, menuOrder, menuKey, LONG_PRESS_MS } from './filelist-model.js';
import { menuAt } from './cards-model.js';
import { fieldNum, numText } from './textdata.js';
const COLORS = [
  '#3aa0ff','#ff7a59','#5fcf6a','#d050ff','#ffcc4d','#ff5050','#4dd0e1','#c0ca33','#9575cd','#f06292',
  '#ff9800','#00bcd4','#8bc34a','#e91e63','#00897b','#ff5722','#1565c0','#f9a825','#6a1b9a','#558b2f',
  '#bf360c','#006064','#4527a0','#2e7d32','#ad1457','#0277bd','#6d4c41','#37474f','#e53935','#039be5',
  '#7b1fa2','#43a047','#fb8c00','#00838f','#c62828','#1976d2',
];
function colorOf(i){return COLORS[i % COLORS.length];}
// (esc, which text put into markup goes through: alerts.js, from v643)

/* =========================================================
   CUSTOM COLOR PICKER
========================================================= */
const CP_PRESETS = [
  '#e74c3c','#e67e22','#f39c12','#f1c40f','#2ecc71','#1abc9c',
  '#3498db','#2980b9','#9b59b6','#8e44ad','#e91e63','#c2185b',
  '#ff6b6b','#ffa94d','#ffe066','#8ce99a','#63e6be','#74c0fc',
  '#da77f2','#f783ac','#ffb347','#a5d8ff','#b197fc','#ffd43b',
  '#c0392b','#bf360c','#d35400','#7d3c98','#1565c0','#006064',
  '#ffffff','#bdc3c7','#95a5a6','#7f8c8d','#34495e','#2c3e50',
];
function _hexToRgb(hex){
  hex = hex.replace(/^#/,'');
  if (hex.length===3) hex = hex.split('').map(c=>c+c).join('');
  const n = parseInt(hex,16);
  return {r:(n>>16)&255, g:(n>>8)&255, b:n&255};
}
function _rgbToHex(r,g,b){
  return '#'+[r,g,b].map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');
}
function _rgbToHsv(r,g,b){
  r/=255; g/=255; b/=255;
  const max=Math.max(r,g,b), min=Math.min(r,g,b), d=max-min;
  let h=0, s=max===0?0:d/max, v=max;
  if(d){
    if(max===r) h=((g-b)/d+6)%6;
    else if(max===g) h=(b-r)/d+2;
    else h=(r-g)/d+4;
    h/=6;
  }
  return {h,s,v};
}
function _hsvToRgb(h,s,v){
  const i=Math.floor(h*6), f=h*6-i, p=v*(1-s), q=v*(1-f*s), t=v*(1-(1-f)*s);
  let r,g,b;
  switch(i%6){
    case 0:r=v;g=t;b=p;break; case 1:r=q;g=v;b=p;break;
    case 2:r=p;g=v;b=t;break; case 3:r=p;g=q;b=v;break;
    case 4:r=t;g=p;b=v;break; default:r=v;g=p;b=q;break;
  }
  return {r:Math.round(r*255),g:Math.round(g*255),b:Math.round(b*255)};
}
/* HSV and HSL say the same colours in different words, and the hue is the same word
   in both. Going through these rather than through RGB keeps a hue that RGB cannot
   hold — grey and black have none — so dragging lightness to the ends and back
   returns the colour you started from. */
function _hsvToHsl(h,s,v){
  const l = v * (1 - s/2);
  const d = Math.min(l, 1-l);
  return {h, s: d ? (v - l) / d : 0, l};
}
function _hslToHsv(h,s,l){
  const v = l + s * Math.min(l, 1-l);
  return {h, s: v ? 2 * (1 - l/v) : 0, v};
}

/* Recently picked colours, shared by every colour picker in the app (file list and
   figure composer alike) and kept across sessions. Most recent first, no repeats. */
const CP_RECENT_KEY = 'dt-recent-colors', CP_RECENT_MAX = 12;
let _cpRecent = null;
function recentColors(){
  if (_cpRecent) return _cpRecent;
  try { _cpRecent = JSON.parse(localStorage.getItem(CP_RECENT_KEY)) || []; }
  catch(e){ _cpRecent = []; }
  if (!Array.isArray(_cpRecent)) _cpRecent = [];
  return _cpRecent;
}
function pushRecentColor(hex){
  if (!hex) return;
  const c = String(hex).toLowerCase();
  const list = recentColors().filter(x=>x.toLowerCase() !== c);
  list.unshift(c);
  _cpRecent = list.slice(0, CP_RECENT_MAX);
  try { localStorage.setItem(CP_RECENT_KEY, JSON.stringify(_cpRecent)); } catch(e){}
}

/* A picker opened in a figure composer (inside .fig-box): its top, so that it stands
   centred on its button where it can, and never nearer than 5 px to the composer's
   head (the title) or foot (the buttons). As its button scrolls it follows, centred,
   within that range, and stays 5 px from the head or the foot past it. null when the
   button is not in a composer. */
const COMPOSER_GAP = 5;
/* Opening a picker in a composer: its button's panel scrolled (as far as it goes) to
   bring the button where the popup can stand centred on it, so that it opens centred
   rather than pinned to the foot, a swatch low in the panel being the usual case. */
function centreInComposer(anchor, popup){
  const box = anchor && anchor.closest && anchor.closest('.fig-box');
  if (!box) return;
  let p = anchor.parentElement;
  for (; p && p !== box; p = p.parentElement){ const cs = getComputedStyle(p); if (/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight) break; }
  if (!p || p === box) return;
  const head = box.querySelector('.fig-head'), foot = box.querySelector('.fig-foot'), ph = popup.offsetHeight || 430;
  const lo = (head ? head.getBoundingClientRect().bottom : box.getBoundingClientRect().top) + COMPOSER_GAP + ph/2;
  const hi = (foot ? foot.getBoundingClientRect().top : box.getBoundingClientRect().bottom) - COMPOSER_GAP - ph/2;
  const r = anchor.getBoundingClientRect(), c = r.top + r.height/2;
  // The middle of the range where the popup can stand centred on it: from there it can
  // follow the button as far either way (at an end of it, the first turn of the wheel
  // one way would leave it pinned at once).
  p.scrollTop += c - (lo + hi)/2;
}
/* A popup standing over the panel its button scrolls in (a composer's controls) would
   swallow the wheel: the panel under it stopped scrolling, and the popup with it. The
   wheel over the popup scrolls that panel instead, so the popup keeps following. */
function forwardWheel(popup, anchorOf){
  popup.addEventListener('wheel', e=>{
    const a = anchorOf(); if (!a) return;
    let p = a.parentElement;
    for (; p && p !== document.body; p = p.parentElement){
      const cs = getComputedStyle(p);
      if (/(auto|scroll)/.test(cs.overflowY) && p.scrollHeight > p.clientHeight) break;
    }
    if (!p || p === document.body) return;
    // A popup that scrolls itself keeps the wheel while it can.
    const own = e.target.closest && e.target.closest('.cp-popup, .pp-popup');
    for (let q = e.target; q && q !== own && q !== popup.parentElement; q = q.parentElement){
      const cs = getComputedStyle(q);
      if (/(auto|scroll)/.test(cs.overflowY) && q.scrollHeight > q.clientHeight) return;
    }
    e.preventDefault();
    // In lines or pages (Firefox's mouse wheel: 3 lines a notch), as the browser would.
    p.scrollTop += e.deltaY*(e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? p.clientHeight : 1);
  }, { passive: false });
}
function composerTop(anchor, rect, ph){
  const box = anchor && anchor.closest && anchor.closest('.fig-box');
  if (!box) return null;
  const head = box.querySelector('.fig-head'), foot = box.querySelector('.fig-foot');
  const lo = (head ? head.getBoundingClientRect().bottom : box.getBoundingClientRect().top) + COMPOSER_GAP;
  const hi = (foot ? foot.getBoundingClientRect().top : box.getBoundingClientRect().bottom) - COMPOSER_GAP - ph;
  const centred = rect.top + rect.height/2 - ph/2;
  return hi < lo ? lo : Math.min(hi, Math.max(lo, centred));
}
class ColorPickerUI {
  constructor(){
    this._onChange = null;
    this._hsv = {h:0,s:1,v:1};
    /* Black and white have no saturation to read back, so the HSL row would forget
       it the moment lightness reached an end and hand back grey on the way up. The
       last one that meant something is kept, as HSV keeps a hue through grey. */
    this._hslS = 1;
    this._anchorBtn = null;
    this._build();
    // "On the button" includes what the button holds: a press on an icon inside it
    // must not close the popup only for the click that follows to open it again.
    document.addEventListener('pointerdown', e=>{
      if (this._el.style.display==='none') return;
      if (!this._el.contains(e.target) && !(this._anchorBtn && this._anchorBtn.contains(e.target)))
        this.close();
    }, true);
  }
  _build(){
    const el = document.createElement('div');
    el.className = 'cp-popup';
    el.style.display = 'none';
    el.innerHTML = `
      <div class="cp-map"><div class="cp-cursor"></div></div>
      <div class="cp-hue"><div class="cp-hue-thumb"></div></div>
      <div class="cp-bottom">
        <div class="cp-preview"></div>
        <div class="cp-hex-wrap"><span>#</span><input class="cp-hex" type="text" maxlength="6" spellcheck="false" autocomplete="off"></div>
      </div>
      <div class="cp-rgb">
        <div class="cp-rgb-row"><span>R</span><input type="range" class="cp-slider cp-r-sl" min="0" max="255"><input type="text" inputmode="numeric" class="cp-num" data-max="255" autocomplete="off"></div>
        <div class="cp-rgb-row"><span>G</span><input type="range" class="cp-slider cp-g-sl" min="0" max="255"><input type="text" inputmode="numeric" class="cp-num" data-max="255" autocomplete="off"></div>
        <div class="cp-rgb-row"><span>B</span><input type="range" class="cp-slider cp-b-sl" min="0" max="255"><input type="text" inputmode="numeric" class="cp-num" data-max="255" autocomplete="off"></div>
      </div>
      <div class="cp-hsl">
        <div class="cp-rgb-row"><span>H</span><input type="range" class="cp-slider cp-h-sl" min="0" max="360"><input type="text" inputmode="numeric" class="cp-num" data-max="360" autocomplete="off"></div>
        <div class="cp-rgb-row"><span>S</span><input type="range" class="cp-slider cp-s-sl" min="0" max="100"><input type="text" inputmode="numeric" class="cp-num" data-max="100" autocomplete="off"></div>
        <div class="cp-rgb-row"><span>L</span><input type="range" class="cp-slider cp-l-sl" min="0" max="100"><input type="text" inputmode="numeric" class="cp-num" data-max="100" autocomplete="off"></div>
      </div>
      <div class="cp-presets">${CP_PRESETS.map(c=>`<div class="cp-preset" style="background:${c}" title="${c}" data-color="${c}"></div>`).join('')}</div>
      <div class="cp-recent-head">Recent colors</div>
      <div class="cp-presets cp-recent"></div>`;
    document.body.appendChild(el);
    this._el = el;
    forwardWheel(el, ()=> this._anchorBtn);
    this._map = el.querySelector('.cp-map');
    this._cursor = el.querySelector('.cp-cursor');
    this._hue = el.querySelector('.cp-hue');
    this._hueThumb = el.querySelector('.cp-hue-thumb');
    this._preview = el.querySelector('.cp-preview');
    this._hexIn = el.querySelector('.cp-hex');
    this._rSl = el.querySelector('.cp-r-sl');
    this._gSl = el.querySelector('.cp-g-sl');
    this._bSl = el.querySelector('.cp-b-sl');
    this._hSl = el.querySelector('.cp-h-sl');
    this._sSl = el.querySelector('.cp-s-sl');
    this._lSl = el.querySelector('.cp-l-sl');
    const rgbNums = el.querySelectorAll('.cp-rgb .cp-num');
    this._rNum = rgbNums[0]; this._gNum = rgbNums[1]; this._bNum = rgbNums[2];
    const hslNums = el.querySelectorAll('.cp-hsl .cp-num');
    this._hNum = hslNums[0]; this._sNum = hslNums[1]; this._lNum = hslNums[2];
    this._recentEl = el.querySelector('.cp-recent');

    // 2D map — pointer drag (the primary button alone, of any pointer: a touch's and a pen's
    // tip are 0, a pen's barrel button and eraser are not, v571; to v569 the right one picked a
    // colour too, v570)
    const onMapMove = e=>{
      const r = this._map.getBoundingClientRect();
      this._hsv.s = Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));
      this._hsv.v = Math.max(0,Math.min(1,1-(e.clientY-r.top)/r.height));
      this._emit();
    };
    this._map.addEventListener('pointerdown', e=>{
      if (e.button !== 0) return;
      e.preventDefault(); this._map.setPointerCapture(e.pointerId); onMapMove(e);
      this._map.addEventListener('pointermove', onMapMove);
      this._map.addEventListener('pointerup', ()=>this._map.removeEventListener('pointermove', onMapMove), {once:true});
    });

    // Hue slider — pointer drag (the primary button alone, as the map)
    const onHueMove = e=>{
      const r = this._hue.getBoundingClientRect();
      this._hsv.h = Math.max(0,Math.min(1,(e.clientX-r.left)/r.width));
      this._emit();
    };
    this._hue.addEventListener('pointerdown', e=>{
      if (e.button !== 0) return;
      e.preventDefault(); this._hue.setPointerCapture(e.pointerId); onHueMove(e);
      this._hue.addEventListener('pointermove', onHueMove);
      this._hue.addEventListener('pointerup', ()=>this._hue.removeEventListener('pointermove', onHueMove), {once:true});
    });

    // RGB range sliders
    const onSlider = ()=>{
      this._hsv = _rgbToHsv(+this._rSl.value, +this._gSl.value, +this._bSl.value);
      this._emit();
    };
    [this._rSl, this._gSl, this._bSl].forEach(s=>s.addEventListener('input', onSlider));

    /* The numbers, RGB and HSL: a whole number from 0 to the field's most (numField; to v618
       one out of range was clamped, quietly), the colour read from the field with the other
       two as they stand. HSL is the same colour said the other way: hue, how much of it, how
       light. Its sliders read straight from its fields, so the hue survives a colour dragged
       to black or grey, which going round by RGB would lose. */
    const nums = (els, to)=> els.forEach(n=> numField(n, { min: 0, max: +n.dataset.max, whole: true }, ()=>{
      this._hsv = to(...els.map(e=> fieldNum(e.value, true)));
      this._emit();
    }));
    const hsl = (h, s, l)=> _hslToHsv(h/360, s/100, l/100);
    nums([this._rNum, this._gNum, this._bNum], _rgbToHsv);
    nums([this._hNum, this._sNum, this._lNum], hsl);
    [this._hSl, this._sSl, this._lSl].forEach(s=>
      s.addEventListener('input', ()=>{ this._hsv = hsl(+this._hSl.value, +this._sSl.value, +this._lSl.value); this._emit(); }));

    // Hex input
    this._hexIn.addEventListener('input', ()=>{
      const v = this._hexIn.value.replace(/[^0-9a-fA-F]/g,'');
      if (v.length===6 || v.length===3){
        this._hsv = _rgbToHsv(...Object.values(_hexToRgb('#'+v)));
        this._updateUI(true);
        this._picked = _rgbToHex(...Object.values(_hsvToRgb(this._hsv.h,this._hsv.s,this._hsv.v)));
        if (this._onChange) this._onChange(this._picked);
      }
    });

    // Preset and recent swatches (delegated: the recent row is rebuilt on open).
    el.addEventListener('click', e=>{
      const p = e.target.closest('.cp-preset');
      if (!p) return;
      this._hsv = _rgbToHsv(...Object.values(_hexToRgb(p.dataset.color)));
      this._emit();
    });
  }

  _emit(){
    this._updateUI(false);
    const {r,g,b} = _hsvToRgb(this._hsv.h, this._hsv.s, this._hsv.v);
    this._picked = _rgbToHex(r,g,b);
    if (this._onChange) this._onChange(this._picked);
  }

  _renderRecent(){
    this._recentEl.innerHTML = recentColors().map(c=>
      `<div class="cp-preset" style="background:${esc(c)}" title="${esc(c)}" data-color="${esc(c)}"></div>`).join('')
      || '<span class="cp-recent-empty">none yet</span>';
  }

  _updateUI(skipHex){
    const {h,s,v} = this._hsv;
    const {r,g,b} = _hsvToRgb(h,s,v);
    const hex = _rgbToHex(r,g,b);
    const hueColor = `hsl(${Math.round(h*360)},100%,50%)`;
    this._map.style.background = `linear-gradient(to bottom,transparent,#000),linear-gradient(to right,#fff,${hueColor})`;
    this._cursor.style.left = (s*100)+'%';
    this._cursor.style.top = ((1-v)*100)+'%';
    this._hueThumb.style.left = (h*100)+'%';
    this._preview.style.background = hex;
    if (!skipHex) this._hexIn.value = hex.slice(1).toUpperCase();
    this._rSl.value = r; this._gSl.value = g; this._bSl.value = b;
    this._rNum.value = r; this._gNum.value = g; this._bNum.value = b;
    this._rSl.style.setProperty('--cp-grad',`linear-gradient(to right,rgb(0,${g},${b}),rgb(255,${g},${b}))`);
    this._gSl.style.setProperty('--cp-grad',`linear-gradient(to right,rgb(${r},0,${b}),rgb(${r},255,${b}))`);
    this._bSl.style.setProperty('--cp-grad',`linear-gradient(to right,rgb(${r},${g},0),rgb(${r},${g},255))`);
    const hsl = _hsvToHsl(h, s, v);
    const flat = hsl.l === 0 || hsl.l === 1;
    if (!flat) this._hslS = hsl.s;
    const H = Math.round(hsl.h*360), S = Math.round((flat ? this._hslS : hsl.s)*100), L = Math.round(hsl.l*100);
    this._hSl.value = H; this._sSl.value = S; this._lSl.value = L;
    this._hNum.value = H; this._sNum.value = S; this._lNum.value = L;
    // Each slider shows where it would take the colour, the other two held still.
    this._hSl.style.setProperty('--cp-grad',
      `linear-gradient(to right,${[0,60,120,180,240,300,360].map(d=>`hsl(${d},${S}%,${L}%)`).join(',')})`);
    this._sSl.style.setProperty('--cp-grad',`linear-gradient(to right,hsl(${H},0%,${L}%),hsl(${H},100%,${L}%))`);
    this._lSl.style.setProperty('--cp-grad',`linear-gradient(to right,#000,hsl(${H},${S}%,50%),#fff)`);
  }

  open(anchorBtn, currentColor, onChange){
    // Clicking the same swatch again closes the picker (toggle).
    if (this._anchorBtn === anchorBtn && this._el.style.display !== 'none'){ this.close(); return; }
    if (this._anchorBtn) this._anchorBtn.classList.remove('cp-anchored');
    this._anchorBtn = anchorBtn;
    anchorBtn.classList.add('cp-anchored');   // keep the swatch's border while open
    this._onChange = onChange;
    this._hsv = _rgbToHsv(...Object.values(_hexToRgb(currentColor)));
    this._picked = null;
    this._updateUI(false);
    this._renderRecent();
    this._el.style.display = 'block';
    centreInComposer(anchorBtn, this._el);
    this._reposition();
    // Scroll never bubbles, but a capture-phase listener on the window still sees it
    // fire on any scrollable ancestor, so the popup can follow its button wherever
    // the scroll happened.
    if (!this._onScroll) this._onScroll = ()=> this._reposition();
    window.addEventListener('scroll', this._onScroll, true);
    window.addEventListener('resize', this._onScroll);
  }

  /* Beside its swatch, level with its top; where that would run off the bottom of the
     window, level with its bottom instead, so that it keeps moving with the swatch as
     the page or a panel scrolls (pinned to the window's bottom, it stood still while
     a swatch low in a panel scrolled away under it). It stays open while scrolling.
     In a figure composer its top is composerTop's instead. */
  _reposition(){
    if (!this._anchorBtn) return;
    const rect = this._anchorBtn.getBoundingClientRect();
    const pw = this._el.offsetWidth || 260, ph = this._el.offsetHeight || 430;
    const v = viewport();
    let left = rect.right + 10, top = rect.top - 4;
    if (left + pw > v.w - 8) left = rect.left - pw - 10;
    if (top + ph > v.h - 8) top = rect.bottom + 4 - ph;
    const inBox = composerTop(this._anchorBtn, rect, ph);
    if (inBox != null) top = inBox;
    this._el.style.left = Math.max(8,left)+'px';
    this._el.style.top = Math.max(8,top)+'px';
  }

  close(){
    // Only the colour the user settled on is remembered, not every drag step.
    if (this._picked) pushRecentColor(this._picked);
    this._picked = null;
    this._el.style.display = 'none';
    if (this._anchorBtn) this._anchorBtn.classList.remove('cp-anchored');
    if (this._onScroll){
      window.removeEventListener('scroll', this._onScroll, true);
      window.removeEventListener('resize', this._onScroll);
    }
    this._onChange = null;
    this._anchorBtn = null;
  }
}

const colorPickerUI = new ColorPickerUI();

/* =========================================================
   PALETTE PICKER
========================================================= */
const CP_PALETTES = [
  { name: 'DataTreat',    colors: ['#3aa0ff','#ff7a59','#5fcf6a','#d050ff','#ffcc4d','#ff5050','#4dd0e1','#c0ca33','#9575cd','#f06292'] },
  { name: 'Tableau',      colors: ['#4e79a7','#f28e2b','#e15759','#76b7b2','#59a14f','#edc948','#b07aa1','#ff9da7','#9c755f','#bab0ac'] },
  { name: 'D3 Cat10',     colors: ['#1f77b4','#ff7f0e','#2ca02c','#d62728','#9467bd','#8c564b','#e377c2','#7f7f7f','#bcbd22','#17becf'] },
  { name: 'Okabe-Ito',    colors: ['#e69f00','#56b4e9','#009e73','#f0e442','#0072b2','#d55e00','#cc79a7','#000000'] },
  { name: 'Set1',         colors: ['#e41a1c','#377eb8','#4daf4a','#984ea3','#ff7f00','#a65628','#f781bf','#999999'] },
  { name: 'Set2',         colors: ['#66c2a5','#fc8d62','#8da0cb','#e78ac3','#a6d854','#ffd92f','#e5c494','#b3b3b3'] },
  { name: 'Pastel',       colors: ['#fbb4ae','#b3cde3','#ccebc5','#decbe4','#fed9a6','#ffffcc','#e5d8bd','#fddaec','#f2f2f2'] },
];

/* Palettes the user saved from a set of colours they had already arranged. Kept
   beside the built-in ones and offered the same way; applying either wraps, so three
   colours over seven series run 1,2,3,1,2,3,1. */
const USER_PAL_KEY = 'dt-user-palettes';
// Only well-formed entries: a name and at least one colour the browser reads as one. To
// v483 any array was taken as it was, and one entry without `colors` broke the popup.
const isColor = c => typeof c === 'string' && c.length < 64 && CSS.supports('color', c);
function userPalettes(){
  let a;
  try { a = JSON.parse(localStorage.getItem(USER_PAL_KEY)); } catch(e){ return []; }
  if (!Array.isArray(a)) return [];
  return a.filter(p=> p && typeof p === 'object' && Array.isArray(p.colors))
          .map(p=> ({ name: String(p.name == null ? '' : p.name).slice(0, 80) || 'Palette', colors: p.colors.filter(isColor) }))
          .filter(p=> p.colors.length);
}
function saveUserPalettes(list){
  try { localStorage.setItem(USER_PAL_KEY, JSON.stringify(list)); } catch(e){}
}

/* The palette picker: one popup wherever colours are handed out in bulk — the file
   list and the figure composer alike. The composer passes a scope, which adds the
   by-panel switch at the foot, and on a bar chart a by-division one beside it;
   everything else is the same popup. */
class PalettePickerUI {
  constructor(){
    this._onChange = null;
    this._anchorBtn = null;
    this._opts = {};
    this._el = document.createElement('div');
    this._el.className = 'pp-popup';
    this._el.style.display = 'none';
    document.body.appendChild(this._el);
    forwardWheel(this._el, ()=> this._anchorBtn);
    document.addEventListener('pointerdown', e=>{
      if (this._el.style.display==='none') return;
      if (!this._el.contains(e.target) && !(this._anchorBtn && this._anchorBtn.contains(e.target))) this.close();
    }, true);
  }
  _list(){ return CP_PALETTES.concat(userPalettes()); }
  _render(){
    const mine = userPalettes().length;
    const rows = this._list().map((p,i)=>{
      const swatches = Array.from({length:12}, (_,k)=>
        `<span class="pp-swatch" style="background:${esc(p.colors[k%p.colors.length])}"></span>`).join('');
      const own = i >= CP_PALETTES.length;
      return `<div class="pp-row" data-idx="${i}"><span class="pp-name">${esc(p.name)}</span>
        <div class="pp-swatches">${swatches}</div>
        ${own ? `<button type="button" class="pp-del" data-del="${i - CP_PALETTES.length}" title="Delete this palette">&#10005;</button>` : ''}</div>`;
    }).join('');
    // One box rather than two choices: off is "by series", the only other way there is.
    const scope = this._opts.scope ? `
      <div class="pp-scope">
        <label class="pp-check"><input type="checkbox" class="pp-panel"${
          this._opts.scope === 'panel' ? ' checked' : ''}><span>by panel</span></label>
        ${this._opts.byDiv != null ? `<label class="pp-check"><input type="checkbox" class="pp-bydiv"${
          this._opts.byDiv ? ' checked' : ''}><span>by division</span></label>` : ''}
      </div>` : '';
    this._el.innerHTML = `${rows || ''}${scope}
      <div class="pp-save">
        <input type="text" class="pp-save-name" placeholder="palette name" spellcheck="false">
        <button type="button" class="btn btn-sm primary pp-save-btn">Save palette</button>
      </div>
      <p class="pp-hint">Saves the colours in use now. A palette shorter than the data repeats.</p>`;
    void mine;
  }
  _wire(){
    this._el.querySelectorAll('.pp-row').forEach(row=>{
      row.addEventListener('click', e=>{
        if (e.target.closest('.pp-del')) return;
        const p = this._list()[+row.dataset.idx];
        if (p && this._onChange) this._onChange(p.colors.slice());
        this.close();
      });
    });
    this._el.querySelectorAll('.pp-del').forEach(btn=>{
      btn.addEventListener('click', e=>{
        e.stopPropagation();
        const list = userPalettes();
        list.splice(+btn.dataset.del, 1);
        saveUserPalettes(list);
        this._render(); this._wire(); this._reposition();
      });
    });
    const scopeBox = this._el.querySelector('.pp-panel');
    if (scopeBox) scopeBox.addEventListener('change', ()=>{
      this._opts.scope = scopeBox.checked ? 'panel' : 'series';
      if (this._opts.onScope) this._opts.onScope(this._opts.scope);
    });
    const divBox = this._el.querySelector('.pp-bydiv');
    if (divBox) divBox.addEventListener('change', ()=>{
      this._opts.byDiv = divBox.checked;
      if (this._opts.onByDiv) this._opts.onByDiv(divBox.checked);
    });
    const nameIn = this._el.querySelector('.pp-save-name');
    const saveBtn = this._el.querySelector('.pp-save-btn');
    if (saveBtn) saveBtn.addEventListener('click', async ()=>{
      const colors = (this._opts.colors ? this._opts.colors() : []).filter(Boolean);
      if (!colors.length) return;
      // The combination as it stands, each colour kept once and in the order it is used.
      const seen = new Set(), uniq = [];
      for (const c of colors){ const k = String(c).toLowerCase(); if (!seen.has(k)){ seen.add(k); uniq.push(c); } }
      const name = (nameIn.value || '').trim() || `Palette ${userPalettes().length + 1}`;
      // A palette of that name is replaced only when the answer says so (to v566 with no word).
      if (userPalettes().some(p=> p.name === name) && !await confirmBanner(`A palette named “${name}” exists. Replace it?`, 'Replace')) return;
      const list = userPalettes(), at = list.findIndex(p=> p.name === name);
      if (at >= 0) list[at] = { name, colors: uniq }; else list.push({ name, colors: uniq });
      saveUserPalettes(list);
      nameIn.value = '';
      // (the picker closed meanwhile, by the click on the question: drawn as it opens again)
      if (this._el.style.display !== 'none'){ this._render(); this._wire(); this._reposition(); }
    });
  }
  open(anchorBtn, onChange, opts){
    // Clicking the same palette button again closes the picker (toggle).
    if (this._anchorBtn === anchorBtn && this._el.style.display !== 'none'){ this.close(); return; }
    if (this._anchorBtn) this._anchorBtn.classList.remove('cp-anchored');
    this._anchorBtn = anchorBtn;
    anchorBtn.classList.add('cp-anchored');   // keep the button's border while open
    this._onChange = onChange;
    this._opts = opts || {};
    this._render();
    this._wire();
    this._el.style.display = 'block';
    centreInComposer(anchorBtn, this._el);
    this._reposition();
    if (!this._onScroll) this._onScroll = ()=> this._reposition();
    window.addEventListener('scroll', this._onScroll, true);
    window.addEventListener('resize', this._onScroll);
  }
  /* The caller redrew the button the popup is hanging from — a scope change rebuilds
     the composer's sidebar — so it is pointed at the new one and stays put. */
  reanchor(btn){
    if (!btn || this._el.style.display === 'none') return;
    if (this._anchorBtn) this._anchorBtn.classList.remove('cp-anchored');
    this._anchorBtn = btn;
    btn.classList.add('cp-anchored');
    this._reposition();
  }
  _reposition(){
    if (!this._anchorBtn) return;
    const rect = this._anchorBtn.getBoundingClientRect();
    const pw = this._el.offsetWidth || 236, ph = this._el.offsetHeight || 260;
    const v = viewport();
    let left = rect.right + 10, top = rect.top - 4;
    if (left + pw > v.w - 8) left = rect.left - pw - 10;
    if (top + ph > v.h - 8) top = v.h - ph - 8;
    const inBox = composerTop(this._anchorBtn, rect, ph);
    if (inBox != null) top = inBox;
    this._el.style.left = Math.max(8,left)+'px';
    this._el.style.top = Math.max(8,top)+'px';
  }
  close(){
    this._el.style.display='none';
    if (this._anchorBtn) this._anchorBtn.classList.remove('cp-anchored');
    if (this._onScroll){
      window.removeEventListener('scroll', this._onScroll, true);
      window.removeEventListener('resize', this._onScroll);
    }
    this._onChange=null; this._anchorBtn=null; this._opts={};
  }
}

const palettePickerUI = new PalettePickerUI();

/* =========================================================
   SETTINGS
========================================================= */
const SETTINGS_KEY = 'datatreat-settings';
/* The tabs in the background (tabs.js): a tab not on show sleeps after sleepMin minutes
   (its instance let go, its state and whole history kept); beyond awakeMax tabs awake, the
   one on show among them, the one shown least lately sleeps. */
const TAB_DEF = { sleepMin: 10, awakeMax: 20 };
const settings = { decimal: '.', field: ';', plotFmt: 'png', ...TAB_DEF };
// Settings (image format + CSV decimal/field) persist across sessions, like the theme.
try {
  const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
  if (saved && typeof saved === 'object') Object.assign(settings, saved);
} catch(e){}
// Only the values the selects offer: the decimal separator goes into every number fmtNum
// writes, which the modules put into markup as it is.
if (settings.decimal !== ',') settings.decimal = '.';
if (![';', ',', '\t'].includes(settings.field)) settings.field = ';';
if (!['png', 'svg', 'jpeg', 'webp'].includes(settings.plotFmt)) settings.plotFmt = 'png';
if (settings.decimal === ',' && settings.field === ',') settings.field = ';'; // guard invalid combo
// (the tabs' numbers in their ranges: minutes 0.1–1440, tabs 1–1000)
const inRange = (v, lo, hi, d)=> Number.isFinite(+v) && +v >= lo && +v <= hi ? +v : d;
settings.sleepMin = inRange(settings.sleepMin, 0.1, 1440, TAB_DEF.sleepMin);
settings.awakeMax = Math.round(inRange(settings.awakeMax, 1, 1000, TAB_DEF.awakeMax));
function saveSettings(){ try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch(e){} }

function fmtNum(v, decimals){
  if (!isFinite(v)) return '';
  return v.toFixed(decimals).replace('.', settings.decimal);
}
/* As fmtNum, for measured data of any scale: a value so small that `decimals`
   decimals would keep fewer than three of its digits gets that many significant
   digits instead — 4.7e-7 at six decimals would be written 0.000000. */
function fmtData(v, decimals){
  if (!isFinite(v)) return '';
  const d = Math.max(0, Math.round(decimals) || 0);
  const t = v !== 0 && Math.abs(v) < Math.pow(10, 2 - d) ? String(parseFloat(v.toPrecision(Math.max(3, d)))) : v.toFixed(d);
  return t.replace('.', settings.decimal);
}
// A number as a CSV writes it whole: 12 significant digits, the Settings' decimal mark; '' for none.
const csvNum = v => Number.isFinite(v) ? String(+v.toPrecision(12)).replace('.', settings.decimal) : '';
/* A field holding the separator, a quote or a line break goes in quotes, its quotes
   doubled (RFC 4180): a label with a comma or a semicolon in it shifted every column
   after it, up to v471. */
function csvField(v){
  const s = v == null ? '' : String(v);
  return s.includes(settings.field) || /["\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function csvJoin(vals){ return vals.map(csvField).join(settings.field); }
function csvLine(vals){ return csvJoin(vals) + '\n'; }

(function initSettings(){
  const decSel = document.getElementById('settingDecimal');
  const fldSel = document.getElementById('settingField');
  const fmtSel = document.getElementById('settingPlotFmt');
  // Reflect the (possibly restored) settings in the controls.
  decSel.value = settings.decimal;
  fldSel.value = settings.field;
  fmtSel.value = settings.plotFmt;

  function validate(){
    const d = decSel.value, f = fldSel.value;
    if (d === ',' && f === ','){
      // revert whichever was just changed to a safe default
      if (settings.decimal === ',') decSel.value = '.';
      else fldSel.value = ';';
    }
    settings.decimal = decSel.value;
    settings.field   = fldSel.value;
    saveSettings();
  }

  decSel.addEventListener('change', validate);
  fldSel.addEventListener('change', validate);
  fmtSel.addEventListener('change', ()=>{ settings.plotFmt = fmtSel.value; saveSettings(); });
})();

// A file saved: `data` a Blob, or text or bytes made one of type `mime`; a link to it
// clicked, then let go.
function saveBlob(filename, data, mime){
  const blob = (data instanceof Blob) ? data : new Blob([data], { type: mime || 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click();
  setTimeout(()=>{document.body.removeChild(a); URL.revokeObjectURL(url);}, 200);
}
function downloadBlob(filename, text){ saveBlob(filename, text, 'text/csv'); }
// --- Minimal ZIP writer (store / no compression) -------------------------
// Bundles a list of {name, text} entries into a single .zip Blob. Pure client
// side, no dependencies. Uses the "stored" method so no deflate is needed.
const _CRC_TABLE = (()=>{
  const t = new Uint32Array(256);
  for (let n=0;n<256;n++){ let c=n; for (let k=0;k<8;k++) c = (c&1) ? (0xEDB88320 ^ (c>>>1)) : (c>>>1); t[n]=c>>>0; }
  return t;
})();
function _crc32(bytes){
  let c = 0xFFFFFFFF;
  for (let i=0;i<bytes.length;i++) c = _CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c>>>8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
// Make a filename safe for every OS's zip extractor: strip characters illegal
// on Windows (< > : " / \ | ? *) and control chars, and de-duplicate collisions
// (duplicate names make Windows reject the archive with "incorrect parameter").
function _zipSafeNames(entries){
  const seen = Object.create(null);
  return entries.map(e=>{
    let name = String(e.name == null ? 'file' : e.name)
      .replace(/[\x00-\x1f\x7f<>:"/\\|?*]+/g, '_')
      .replace(/^[.\s]+|[.\s]+$/g, '')      // no leading/trailing dots or spaces
      .slice(0, 200) || 'file';
    const key = name.toLowerCase();
    if (seen[key] !== undefined){
      const n = ++seen[key];
      const dot = name.lastIndexOf('.');
      name = (dot > 0 ? name.slice(0,dot) : name) + '_' + n + (dot > 0 ? name.slice(dot) : '');
    } else seen[key] = 0;
    return { ...e, name };
  });
}
function zipBlob(entries){
  entries = _zipSafeNames(entries);
  const enc = new TextEncoder();
  const chunks = [];   // file-data + local headers, concatenated
  const central = [];  // central-directory records
  let offset = 0;
  const u16 = v => new Uint8Array([v&0xFF, (v>>>8)&0xFF]);
  const u32 = v => new Uint8Array([v&0xFF, (v>>>8)&0xFF, (v>>>16)&0xFF, (v>>>24)&0xFF]);
  // A *valid* DOS date/time — a zero date (day 0/month 0) makes strict
  // extractors (macOS Archive Utility, Windows Explorer) reject the archive.
  const d = new Date();
  const dosTime = ((d.getHours()<<11) | (d.getMinutes()<<5) | (d.getSeconds()>>1)) & 0xFFFF;
  const dosDate = (((d.getFullYear()-1980)<<9) | ((d.getMonth()+1)<<5) | d.getDate()) & 0xFFFF;
  const FLAG = 0x0800; // filenames are UTF-8
  for (const e of entries){
    const nameBytes = enc.encode(e.name);
    // entry carries either text (string) or bytes (Uint8Array / number[])
    const data = e.bytes != null
      ? (e.bytes instanceof Uint8Array ? e.bytes : Uint8Array.from(e.bytes))
      : enc.encode(e.text);
    const crc = _crc32(data);
    const local = [
      u32(0x04034b50), u16(20), u16(FLAG), u16(0), u16(dosTime), u16(dosDate),
      u32(crc), u32(data.length), u32(data.length), u16(nameBytes.length), u16(0),
      nameBytes, data
    ];
    local.forEach(b=>chunks.push(b));
    const localSize = 30 + nameBytes.length + data.length;
    central.push([
      u32(0x02014b50), u16(20), u16(20), u16(FLAG), u16(0), u16(dosTime), u16(dosDate),
      u32(crc), u32(data.length), u32(data.length), u16(nameBytes.length),
      u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset), nameBytes
    ]);
    offset += localSize;
  }
  const centralStart = offset;
  const centralParts = [];
  central.forEach(rec=>{ rec.forEach(b=>centralParts.push(b)); });
  const centralSize = central.reduce((s,rec)=> s + rec.reduce((a,b)=>a+b.length,0), 0);
  const end = [
    u32(0x06054b50), u16(0), u16(0), u16(entries.length), u16(entries.length),
    u32(centralSize), u32(centralStart), u16(0)
  ];
  return new Blob([...chunks, ...centralParts, ...end], {type:'application/zip'});
}
function downloadZip(filename, entries){ saveBlob(filename, zipBlob(entries)); }

// Download raw bytes verbatim (byte-for-byte identical to the original upload).
function downloadBytes(filename, bytes){ saveBlob(filename, bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes), 'application/octet-stream'); }

/* =========================================================
   SHARED FILE DROPZONE
========================================================= */
// (its elements, found in its instance, whose ids are the page's only while it is on show)
function setupDropzone(dropzone, inputEl, onFiles){
  const dz = dropzone, input = inputEl;
  if (!dz || !input) return;

  // Show a "Loading…" state on the dropzone while onFiles (async parsing) runs,
  // so large XRDML files or big batches don't look like a frozen UI. It lasts until the
  // last drop is read: to v491 the first of two drops in a row, ending, cleared it while
  // the second was still being read.
  let pending = 0;
  const runFiles = (files)=>{
    pending++; dz.classList.add('dz-loading');
    let ret;
    try { ret = onFiles(files); } finally {
      Promise.resolve(ret).finally(()=>{ if (--pending === 0) dz.classList.remove('dz-loading'); });
    }
  };

  dz.addEventListener('click', ()=>{ if (!dz.classList.contains('dz-loading')) input.click(); });

  input.addEventListener('change', ()=>{
    if (input.files.length) {
      const fileArr = Array.from(input.files);
      input.value = ''; // reset before async processing so same file can be re-added after removal
      runFiles(fileArr);
    }
  });

  ['dragenter','dragover'].forEach(evt=>{
    dz.addEventListener(evt, e=>{
      e.preventDefault(); e.stopPropagation();
      dz.classList.add('dragover');
    });
  });
  ['dragleave','dragend'].forEach(evt=>{
    dz.addEventListener(evt, e=>{
      e.preventDefault(); e.stopPropagation();
      dz.classList.remove('dragover');
    });
  });
  dz.addEventListener('drop', e=>{
    e.preventDefault(); e.stopPropagation();
    dz.classList.remove('dragover');
    const dt = e.dataTransfer;
    if (dt && dt.files && dt.files.length) runFiles(dt.files);
  });
}

/* =========================================================
   INCLUDED FILES
   A file can be left out of the analysis without being removed. A module keeps every
   file loaded in list order (`all`, what the file list shows) and analyses the ones
   included, with its per-sample arrays (`slots`) aligned to those alone: the analysis
   never meets an excluded file, and needs no test for one anywhere. An excluded file
   takes its entries in those arrays with it (`held`), so including it again gives
   back what it had; a slot it holds nothing for (one added since) starts afresh.
   slots: [{ key, arr, make(held, file), out(entry) }] — make gives the entry to put back,
   from the one held or, given undefined, a new one; out, where a slot has it, the entry as
   the file holds it, taken out (v576: a CIF's that refers to its state's pool of texts,
   written out whole: xrd-model.js keptSlots).
   `isSample` (GC's raw chromatograms, v544): whether a record is a sample of the analysis
   at all, included or not; one that is not (a file of raw chromatograms with no table)
   has no entry in the per-sample arrays, whatever its box. By default every record is.
========================================================= */
const isIncluded = f => f.included !== false;
const anySample = ()=> true;
const includedOf = (all, isSample = anySample)=> all.filter(f=> isIncluded(f) && isSample(f));
// Where all[j] stands, or would stand, among the included files.
function includedIndex(all, j, isSample = anySample){ let n = 0; for (let k = 0; k < j; k++) if (isIncluded(all[k]) && isSample(all[k])) n++; return n; }
function setIncluded(all, j, on, slots, isSample = anySample){
  const f = all[j];
  if (!f || isIncluded(f) === on) return;
  // (no sample: its box alone, no entry to give or take)
  if (!isSample(f)){ if (on){ delete f.held; delete f.included; } else f.included = false; return; }
  const i = includedIndex(all, j, isSample);
  if (on){
    const held = f.held || {};
    // A slot shorter than the files ahead of this one is padded, not appended to,
    // so the entry lands at this file's place.
    slots.forEach(s=>{ while (s.arr.length < i) s.arr.push(s.make()); s.arr.splice(i, 0, s.make(held[s.key], f)); });
    delete f.held; delete f.included;
  } else {
    const held = {};
    slots.forEach(s=>{ if (i < s.arr.length){ const v = s.arr.splice(i, 1)[0]; held[s.key] = s.out ? s.out(v) : v; } });
    f.held = held; f.included = false;
  }
}
function removeFileAt(all, j, slots, isSample = anySample){
  if (isIncluded(all[j]) && isSample(all[j])){ const i = includedIndex(all, j, isSample); slots.forEach(s=>{ if (i < s.arr.length) s.arr.splice(i, 1); }); }
  all.splice(j, 1);
}
// Reorder the list; an included file moves its entries to its new place among the included.
function moveFileTo(all, from, to, slots, isSample = anySample){
  const f = all[from], on = isIncluded(f) && isSample(f), a = includedIndex(all, from, isSample);
  all.splice(from, 1); all.splice(to, 0, f);
  if (!on) return;
  const b = includedIndex(all, to, isSample);
  if (a !== b) slots.forEach(s=>{ if (a < s.arr.length){ const [x] = s.arr.splice(a, 1); s.arr.splice(b, 0, x); } });
}

/* =========================================================
   UNIFIED TRACE LIST RENDERER (the file list to v531)
   Each row is a TRACE: what a module plots and analyses, named (its label) and drawn in
   its colour; its FILE the file it was read from, whose original bytes its download gives.
   A file of several traces (an XRPD file of several scans, a Custom CSV of several series)
   gives a row each, every one showing that file and sharing its bytes (kept once: db.js).
   files: array of objects with at least {name, label} — every trace loaded, included
   or not (see INCLUDED FILES); `src`, when it has one, the name of the file it comes from
   (else `name` is that file's)
   callbacks: {onRemove(i), onReorder(from,to), onRemoveAll(), onLabelChange(i,newLabel)
               (on leaving the field, not while typing),
               onColorChange(i,color), onPaletteChange(colors), onInclude(i,on),
               onIncludeAll(on), tip}
               tip: optional (trace, i) => plain text, the trace's tooltip over its name
               (Iodometry: the wavelength and collection time its file states)
               a trace with no colour (SEM, a Custom file of no series) has none shown:
               the swatch's place stays, empty, so the names keep their places (so does
               the palette's with no colour at all). Custom's series have theirs again
               from v534 (v529–v533 hid them)
   note: optional (file, i) => markup, the trace's note, in the column right of its file
         (DRS: how its second column was read; GC: the sample's select); none, that
         column is left empty
   noteHead: optional, the note column's header, plain text (GC: SAMPLE); none, it has
         none (DRS, the others)
   callbacks.parts: optional (trace, i) => [{ name, warn }] or null: the files a row is made
         of, where it may be more than one (GC's pairs of a table and its raw
         chromatograms, v544), each in FILE on a line of its own with a small grip of its
         own (`warn`, plain text: the file is of a kind its pair cannot use, said in its
         title and marked). null: the row's file, as ever. A file dragged by its grip lights
         the whole file it would land on (none: the dragged file itself, dashed, where it
         has a partner to leave), and callbacks.onPartDrop({ i, p }, { i, p } | null) takes
         the drop: the file p of row i onto file p of row i (null: off every file, to stand
         alone); where it refuses it, it gives why, and the file dropped on is shaken in red
         with why under it, as a value refused (flashFieldInvalid: GC's pairs, v620). The grip answers the pointer only (mouse, pen, touch): no key pairs or swaps.
========================================================= */
// A perfect 1:1 cross with rounded stroke caps (replaces the plain ✕ glyph).
// Inked box 15×15, centred on (12,12) — same size as the download glyph below.
const X_SVG = (size=14)=> `<svg class="x-icon" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="4.5" y1="4.5" x2="19.5" y2="19.5"/><line x1="4.5" y1="19.5" x2="19.5" y2="4.5"/></svg>`;
// Download glyph, inked box 15×15 centred on (12,12) so it matches the X exactly.
const DL_SVG = (size=15)=> `<svg class="dl-icon" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="4.5" x2="12" y2="15"/><polyline points="7 10.5 12 15 17 10.5"/><line x1="4.5" y1="19.5" x2="19.5" y2="19.5"/></svg>`;

/* The list's markup (filelist-html.js) and calculations (filelist-model.js) take these. */
const LIST_U = { esc, X_SVG, DL_SVG, isIncluded, fileOf };
/* The list drawn into its container, then wired (v564: no longer one closure): L the
   list's state (wrap, files, callbacks, nIn the traces included; drag a row dragged, fdrag
   a file by its grip), which the functions below take, in the order they were added; its
   rows' menu (v579, wireRowMenu: a row's menu open on it closes, its rows new). */
function renderUnifiedFileList(container, files, callbacks, note, noteHead){
  const wrap = container;
  if (!wrap) return;
  if (!files.length) wrap.innerHTML='';
  else {
    const L = { wrap, files, callbacks, nIn: files.filter(isIncluded).length, drag: null, fdrag: null, press: null, held: null, eat: false };
    wrap.innerHTML = listHtml(files, callbacks, note, noteHead, L.nIn, LIST_U);
    wireListIncl(L);
    wireListRemoveAll(L);
    wireListColors(L);
    wireListLabels(L);
    wireListRemove(L);
    wireListDownloads(L);
    wireListDrag(L);
    if (callbacks.parts) wirePartDrag(L);
    wireListMenu(L);
  }
}

// The header box: ticked with every trace in, empty with none, the dash with some.
// A press includes them all, or, when all are in already, leaves them all out.
function wireListIncl({ wrap, files, callbacks, nIn }){
  const inclAll = wrap.querySelector('.incl-all');
  inclAll.indeterminate = nIn > 0 && nIn < files.length;
  inclAll.addEventListener('change', ()=>{
    if (callbacks.onIncludeAll) callbacks.onIncludeAll(nIn < files.length);
  });
  wrap.querySelectorAll('.file-incl').forEach(cb=>{
    cb.addEventListener('change', e=>{ if (callbacks.onInclude) callbacks.onInclude(+e.target.dataset.i, e.target.checked); });
  });
}

// Removing files (all or one) is treated as an ordinary edit to the project — it
// updates the draft rather than discarding it — so this only confirms the action.
function wireListRemoveAll({ wrap, callbacks }){
  wrap.querySelector('.remove-all').addEventListener('click', async ()=>{
    if (!await confirmBanner('Are you sure to remove all traces?')) return;
    if (callbacks.onRemoveAll) callbacks.onRemoveAll();
  });
}

// The palette over the list (where a trace has a colour), and each trace's colour.
function wireListColors({ wrap, callbacks }){
  const palBtn = wrap.querySelector('button.palette-pick-btn');
  if (palBtn) palBtn.addEventListener('click', e=>{
    e.stopPropagation();
    palettePickerUI.open(palBtn, colors=>{
      if (callbacks.onPaletteChange) callbacks.onPaletteChange(colors);
    }, {
      // What "save palette" would keep: the colours these files are wearing now.
      colors: ()=> [...wrap.querySelectorAll('button.color-swatch')].map(b=> b.dataset.color),
    });
  });
  wrap.querySelectorAll('button.color-swatch').forEach(btn=>{
    btn.addEventListener('click', e=>{
      e.stopPropagation();
      colorPickerUI.open(btn, btn.dataset.color, color=>{
        btn.style.background = color;
        btn.dataset.color = color;
        if (callbacks.onColorChange) callbacks.onColorChange(+btn.dataset.i, color);
      });
    });
  });
}

/* A label is taken when the field is left (or on Enter), in every module: not at each
   key, where a module redrew its plots and stored a step of the undo history, which made
   typing slow (to v466). Escape puts back the label the field had when entered. */
function wireListLabels({ wrap, callbacks }){
  wrap.querySelectorAll('.file-label').forEach(inp=>{
    inp.addEventListener('focus', ()=>{ inp.dataset.was = inp.value; });
    inp.addEventListener('change', e=>{
      if (e.target.value === inp.dataset.was) return;
      inp.dataset.was = e.target.value;
      if (callbacks.onLabelChange) callbacks.onLabelChange(+e.target.dataset.i, e.target.value);
    });
    inp.addEventListener('keydown', e=>{
      if (e.key === 'Enter'){ e.preventDefault(); inp.blur(); }
      else if (e.key === 'Escape' && inp.dataset.was != null){ e.preventDefault(); e.stopPropagation(); inp.value = inp.dataset.was; inp.blur(); }
    });
  });
}

function wireListRemove({ wrap, callbacks }){
  wrap.querySelectorAll('.row-del').forEach(btn=>{
    // Removing a single file is a plain edit — no confirmation, even for the last one.
    btn.addEventListener('click', e=>{ if (callbacks.onRemove) callbacks.onRemove(+e.currentTarget.dataset.i); });
  });
}

// Per-file download of the original uploaded content, byte-for-byte (filelist-model.js
// downloadOf), and all of them as a single zip (zipEntries).
function wireListDownloads({ wrap, files }){
  wrap.querySelectorAll('.dl-file').forEach(btn=>{
    btn.addEventListener('click', e=>{
      const f = files[+e.currentTarget.dataset.i];
      if (!f) return;
      const d = downloadOf(LIST_U, f);
      // (a banner, as every other word of the page's: to v566 the browser's alert())
      if (d.missing){ confirmBanner('“' + d.name + '”: its original bytes are not stored in this browser any more: it cannot be downloaded; load it again to take its bytes back.', 'OK'); return; }
      if (d.one) downloadBytes(d.one.name, d.one.bytes);
      else downloadZip(d.zip, d.entries);
    });
  });
  const dlAll = wrap.querySelector('.download-all');
  if (dlAll) dlAll.addEventListener('click', ()=>{
    const entries = zipEntries(LIST_U, files);
    if (!entries.length){ confirmBanner('None of these files has its original bytes stored: nothing to download.', 'OK'); return; }
    downloadZip('files.zip', entries);
  });
}

/* Drag-to-reorder via pointer events (works with both mouse and touch): grab the
   handle and drag. What lights is the gap the row would land in (dropGap) — a line
   over the row it would go before, or under the last — and that is where it goes.
   The two gaps beside the dragged row would leave it where it is: they never light,
   and a drop there does nothing (filelist-model.js gapFor). (The line used to be the top
   of the row under the pointer while the row went in that row's place: dragged down, it
   landed under the row the line was over, the gap under the dragged row itself lit, and
   the one under the last row could not be reached.) The primary button alone, of any
   pointer, as a file's own grip (v569: to v568 any button, the right one too, moved the
   row; v571: to v570 a mouse's alone, a pen's barrel button or eraser still moving it), but
   a Ctrl+click on macOS, which is the right button's there (grips). */
function wireListDrag(L){
  L.rows = [...L.wrap.querySelectorAll('.file-row')];
  L.rows.forEach(row=>{
    const handle = row.querySelector('.drag-handle');
    handle.addEventListener('pointerdown', e=>{
      if (!grips(e)) return;
      e.preventDefault();
      L.drag = { from: +row.dataset.i };
      row.classList.add('dragging');
      try { handle.setPointerCapture(e.pointerId); } catch(_){}
    });
    handle.addEventListener('pointermove', e=>{
      if (!L.drag) return;
      markGap(L, gapAt(L, e.clientY));
    });
    handle.addEventListener('pointerup', e=> dropRow(L, e));
    handle.addEventListener('pointercancel', ()=>{ markGap(L, null); L.rows.forEach(r=> r.classList.remove('dragging')); L.drag = null; });
  });
}
/* A press that takes a grip (a row's, a file's): the primary button's, but a Ctrl+click on
   macOS, the right button's there, which comes as the primary's with Ctrl held and then asks
   for the menu: it opens the row's menu (v579) and drags nothing (v582: to v581 the drag
   began, and the row's menu, asked for during a drag, did not open). macOS as the browser
   names its platform (navigator.userAgentData, else navigator.platform). */
const onMac = ()=> /^mac/i.test((navigator.userAgentData && navigator.userAgentData.platform) || navigator.platform || '');
const grips = e => e.button === 0 && !(e.ctrlKey && onMac());
const gapAt = (L, y)=> gapFor(dropGap(L.rows, y), L.drag.from);
const markGap = ({ rows }, g)=> rows.forEach((r, k)=>{
  r.classList.toggle('drop-before', g != null && k === g);
  r.classList.toggle('drop-after', g === rows.length && k === rows.length - 1);
});
function dropRow(L, e){
  if (!L.drag) return;
  const g = gapAt(L, e.clientY), from = L.drag.from;
  markGap(L, null); L.rows.forEach(r=> r.classList.remove('dragging'));
  L.drag = null;
  if (g != null && L.callbacks.onReorder) L.callbacks.onReorder(from, landing(g, from));
}

/* A file dragged by its own grip (callbacks.parts, GC's pairs): what lights is a whole
   file, the one it would land on, never a gap. A row of one file is that file from edge
   to edge; a row of two, each its half, split between their middles. The dragged file
   itself is no target: off every other file, a file with a partner lights itself, dashed,
   and a drop there leaves it alone in a row of its own. */
function wirePartDrag(L){
  L.partEls = [...L.wrap.querySelectorAll('.fpart')];
  L.partEls.forEach(el=>{
    const g = el.querySelector('.fpart-grip');
    g.addEventListener('pointerdown', e=>{
      if (!grips(e)) return;
      e.preventDefault(); e.stopPropagation();
      L.fdrag = { el, from: partOf(el), paired: el.parentElement.querySelectorAll('.fpart').length > 1, x: e.clientX, y: e.clientY, moved: false };
      el.classList.add('fdragging'); L.wrap.classList.add('fdrag-on');
      try { g.setPointerCapture(e.pointerId); } catch(_){}
    });
    // (a press and release in place, no move, is no drop: nothing happens)
    g.addEventListener('pointermove', e=>{ const d = L.fdrag; if (!d) return; if (movedFrom(d.x, d.y, e.clientX, e.clientY)) d.moved = true; if (d.moved) markPart(L, e.clientX, e.clientY); });
    g.addEventListener('pointerup', e=> dropPart(L, e));
    g.addEventListener('pointercancel', ()=> endPart(L));
  });
}
const partOf = el => ({ i: +el.dataset.i, p: +el.dataset.p });
// The file under (x, y) the dragged one would land on: none off every row, on itself or
// on a row of no files.
function partAt(L, x, y){
  for (const r of L.rows){
    if (outside(r.getBoundingClientRect(), x, y)) continue;
    const ps = [...r.querySelectorAll('.fpart')];
    if (!ps.length) return null;
    const el = ps.length > 1 ? ps[halfAt(ps.map(p=> p.getBoundingClientRect()), y)] : ps[0];
    return el === L.fdrag.el ? null : el;
  }
  return null;
}
// The file it would land on lit (x null: none), the dragged one dashed where it would
// stand alone; that file given back.
function markPart(L, x, y){
  const t = x == null ? null : partAt(L, x, y);
  L.partEls.forEach(el=> el.classList.toggle('drop-on', el === t));
  if (L.fdrag) L.fdrag.el.classList.toggle('drop-alone', x != null && !t && L.fdrag.paired);
  return t;
}
function endPart(L){ L.partEls.forEach(el=> el.classList.remove('drop-on', 'drop-alone', 'fdragging')); L.wrap.classList.remove('fdrag-on'); L.fdrag = null; }
function dropPart(L, e){
  const d = L.fdrag, cb = L.callbacks;
  if (!d) return;
  const moved = d.moved || movedFrom(d.x, d.y, e.clientX, e.clientY);
  const t = moved ? markPart(L, e.clientX, e.clientY) : null, from = d.from, paired = d.paired && moved;
  endPart(L);
  // (a drop the module refuses, its why: the file dropped on shaken in red, the why under it, as a value refused: v620)
  if (t){ const why = cb.onPartDrop ? cb.onPartDrop(from, partOf(t)) : ''; if (why) flashFieldInvalid(t, why); }
  else if (paired && cb.onPartDrop) cb.onPartDrop(from, null);
}

/* A row's menu (v579, BACKLOG 25; v585 every list whose rows have actions of their own:
   wireRowMenu): what the row's controls do, made from what they are made from (the trace
   list's: filelist-model.js ROW_ACTS, rowMenu; the others': the controls themselves, ctlMenu;
   its markup filelist-html.js menuHtml), an item pressing its control: it does what the
   control does, through the control's own handler (a step of the history, a download, as
   ever). Opened by a right-click anywhere on the row, by the ContextMenu key or Shift+F10 with
   the focus in it, or by a finger held on it LONG_PRESS_MS (not on a grip, which drags; a
   finger moved more than 4 px, the page scrolled or the finger lifted first: none); on macOS a
   Ctrl+click is the right button's, a grip's too (grips, v582). The browser's own menu is held
   back on the rows alone: on the head, the rest of the page and in a text field already being
   typed in (its cut and paste), it is the browser's. A right-click while a row or a file is
   dragged by its grip does nothing. The look of the app's other menus (`.an-menu`: the kinds',
   cards.js; the sample selector's, snav.js), at the pointer or, from a key, under the row,
   inside the page (cards-model.js menuAt, viewport); its row lit meanwhile (menu-on,
   aria-expanded). ↓ ↑ Home End move along it (menuKey), Enter or Space choose (an item
   disabled does nothing); Escape, Tab, a press elsewhere, a scroll that moves its row, a
   resize or the window left close it, the focus given back to the row from inside it. It
   closes before an undo or a redo (Ctrl/⌘+Z, Y, Shift+Z) acts, and as its row leaves the
   page, its list drawn again (a MutationObserver while it is open, v585: to v584 the trace
   list's renderer closed it), as the kinds' menu does through a step of the history
   (xrdcards 22: cards.js load); an item of a row no longer in the page does nothing. One
   open in the page at a time: rowMenuOn { el, row, L, i, ac, mo }. */
let rowMenuOn = null;
const typingIn = t => t.matches('input[type="text"]') && t === document.activeElement;
const GRIPS = '.drag-handle, .fpart-grip';
/* A list's rows given their menu (v585, out of v579's trace list's own): `box` the element
   they are in (its listeners, delegated: wired once a box, off with o.signal), o.rows their
   selector, o.items(row) a row's items (rowMenu's form, menuHtml's fields; none or empty: no
   menu), o.press(row, ctl) the control an item presses (none: nothing), or o.act(row, ctl) what
   it does where it presses no control of the row (the tab bar's menu, v642), o.label(row) the
   menu's name; o.home the element the rows are looked for in to give the focus back where its
   row is gone (none: box), o.busy() a row or a file dragged by its grip. Its state L: press (a
   press, and whether it began in a text field being typed in: the right button's menu then
   the field's), held (a finger's), eat (the click a held finger ends with: it opened the menu). */
export function wireRowMenu(box, o){
  const L = { box, o, press: null, held: null, eat: false }, signal = o.signal;
  box.addEventListener('pointerdown', e=>{ const typing = typingIn(e.target); L.press = { typing }; L.eat = false; if (!typing) holdRow(L, e); }, { capture: true, signal });
  box.addEventListener('click', e=>{ if (L.eat && e.isTrusted){ e.preventDefault(); e.stopPropagation(); } L.eat = false; }, { capture: true, signal });
  box.addEventListener('contextmenu', e=> rowContext(L, e), { signal });
  box.addEventListener('keydown', e=>{
    L.press = null;
    if (e.key !== 'ContextMenu' && !(e.key === 'F10' && e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey)) return;
    const row = e.target.closest(o.rows);
    if (!row || typingIn(e.target)) return;
    e.preventDefault();
    openRowMenu(L, row, null);
  }, { signal });
}
/* A row's menu read off its own controls (v585: every list's but the trace list's, whose
   controls and menu are both made from ROW_ACTS): `sel` its controls, an item each in the
   order they stand, in their name (aria-label, else their tooltip), their tooltip with it
   where it says something else, a box or a round button ticked as it is, a button's icon its
   own; one disabled or locked (aria-disabled), its item disabled; those red (is-danger) last
   (menuOrder). An item presses its control (`ctl`: its place among them). */
export const ctlMenu = sel => ({
  items: row => menuOrder([...row.querySelectorAll(sel)].map((c, k)=>{
    const label = c.getAttribute('aria-label') || c.title, box = c.type === 'checkbox' || c.type === 'radio';
    return { ctl: String(k), label, ...(c.title && c.title !== label ? { title: c.title } : {}), ...(box ? { checked: c.checked, radio: c.type === 'radio' } : { ic: c.innerHTML }),
      ...(c.disabled || c.getAttribute('aria-disabled') === 'true' ? { disabled: true } : {}), ...(c.classList.contains('is-danger') ? { danger: true } : {}) };
  })),
  press: (row, k)=> row.querySelectorAll(sel)[+k] || null,
});
// The standards' windows' file rows (.xrd-std-row: XRPD's standard's, GC's Calibration's
// standards'), their × their one item, named by their file.
export const STD_ROWS = { rows: '.xrd-std-row', ...ctlMenu('button'), label: r => r.querySelector('.xrd-std-name').textContent };
// The trace list's rows' menu: each its trace's actions (rowMenu), named by its trace.
function wireListMenu(L){
  const fileAt = row => L.files[+row.dataset.i];
  wireRowMenu(L.wrap.querySelector('.table-wrap-box'), { rows: '.file-row', home: L.wrap, busy: ()=> !!(L.drag || L.fdrag),
    items: row => fileAt(row) ? rowMenu(LIST_U, fileAt(row)) : null, press: (row, ctl)=> row.querySelector('.' + ctl),
    label: row => fileAt(row).label || fileOf(fileAt(row)) });
}
// The browser's menu asked for on the list: a pointer's (a press before it), or a key's.
function rowContext(L, e){
  const row = e.target.closest(L.o.rows), press = L.press;
  L.press = null;
  if (!row || (press ? press.typing : typingIn(e.target))) return;
  e.preventDefault();
  // (a finger's: the hold opens it, held LONG_PRESS_MS; a key's, on the row open already: kept)
  if ((L.o.busy && L.o.busy()) || L.held || (!press && rowMenuOn && rowMenuOn.row === row)) return;
  openRowMenu(L, row, press ? { x: e.clientX, y: e.clientY } : null);
}
// A finger on a row, off its grips: the menu at the finger once held LONG_PRESS_MS.
function holdRow(L, e){
  if (e.pointerType !== 'touch') return;
  const row = e.target.closest(L.o.rows);
  if (!row || e.target.closest(GRIPS)) return;
  letGo(L);
  const { pointerId: id, clientX: x, clientY: y } = e, ac = new AbortController(), o = { capture: true, signal: ac.signal };
  const H = L.held = { ac, timer: setTimeout(()=>{ H.timer = null; L.eat = true; openRowMenu(L, row, { x, y }); }, LONG_PRESS_MS) };
  const cancel = ()=>{ clearTimeout(H.timer); H.timer = null; };
  window.addEventListener('pointermove', ev=>{ if (ev.pointerId === id && movedFrom(x, y, ev.clientX, ev.clientY)) cancel(); }, o);
  window.addEventListener('scroll', cancel, o);
  for (const t of ['pointerup', 'pointercancel']) window.addEventListener(t, ev=>{ if (ev.pointerId === id) letGo(L); }, o);
}
function letGo(L){ const H = L.held; if (!H) return; clearTimeout(H.timer); H.ac.abort(); L.held = null; }
// The menu of a row, at a point (a pointer's) or, with none (a key's), under the row.
function openRowMenu(L, row, at){
  closeRowMenu();
  const items = row.isConnected ? L.o.items(row) : null;
  if (!items || !items.length) return;
  const el = document.createElement('div');
  el.className = 'an-menu row-menu';
  el.setAttribute('role', 'menu');
  el.setAttribute('aria-label', L.o.label(row));
  el.innerHTML = menuHtml(items, LIST_U);
  document.body.appendChild(el);
  const r = at ? { left: at.x, top: at.y, bottom: at.y, width: 0 } : row.getBoundingClientRect(), v = viewport();
  const p = menuAt(r, el.offsetWidth, el.offsetHeight, v.w, v.h, false, at ? 0 : 6);
  el.style.left = p.left + 'px';
  el.style.top = p.top + 'px';
  const mo = new MutationObserver(()=>{ if (!row.isConnected) closeRowMenu(); });
  rowMenuOn = { el, row, L, i: [...L.box.querySelectorAll(L.o.rows)].indexOf(row), ac: new AbortController(), mo };
  mo.observe(document.body, { childList: true, subtree: true });
  row.classList.add('menu-on');
  row.setAttribute('aria-expanded', 'true');
  wireOpenMenu(rowMenuOn);
  el.querySelector('[data-ctl]').focus({ preventScroll: true });
}
/* Whether a scroll has moved `el` since this was asked: the page's or a box's it is in (their
   offsets). What hangs from it (a row's menu, a field's rule) goes as a scroll moves it, and
   only then: a scroll event comes a frame after its scroll, so one from before it was shown
   (its row or its field scrolled into view by the press) moved nothing since (v585 the menu,
   then by its box; v587 the rule too, which such an event took away at once). The offsets, not
   its box: a field refused shakes (style.css field-shake), its box moving under no scroll.
   → moved() */
function movedSince(el){
  const at = ()=>{ const o = []; for (let p = el.parentElement; p; p = p.parentElement) o.push(p.scrollLeft, p.scrollTop); return o.join(); };
  const was = at();
  return ()=> at() !== was;
}
/* (its own listeners go with it; those on the document and the window come off with ac; a
   scroll closes it where it moves its row: movedSince) */
function wireOpenMenu({ el, row, ac }){
  const signal = ac.signal, moved = movedSince(row);
  el.addEventListener('click', e=>{ const b = e.target.closest('[data-ctl]'); if (b && b.getAttribute('aria-disabled') !== 'true') pickRowItem(b.dataset.ctl); });
  el.addEventListener('contextmenu', e=> e.preventDefault());
  menuKeys(el, '[data-ctl]', closeRowMenu, signal);
  document.addEventListener('pointerdown', e=>{ if (!el.contains(e.target)) closeRowMenu(); }, { capture: true, signal });
  // (seen first, on the window's capture: the history's keys act once it is closed, utils.js)
  window.addEventListener('keydown', e=>{ if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) closeRowMenu(); }, { capture: true, signal });
  window.addEventListener('scroll', ()=>{ if (moved()) closeRowMenu(); }, { capture: true, signal });
  for (const t of ['resize', 'blur']) window.addEventListener(t, closeRowMenu, { signal });
}
/* The window's room short of its scrollbars ({ w, h }: the page's clientWidth and
   clientHeight), what a menu or a popup is placed inside and a card brought into view
   against: innerWidth and innerHeight take the scrollbars in, a popup at an edge then under
   them (v584 every one of them: the sample selector's list, the composer's pickers, a card
   brought into view; v582 the kinds' menu, v579 the row menu). Short of the gutter a modal
   keeps too (v585): while one is open the page does not scroll and keeps its scrollbar's room
   (style.css, scrollbar-gutter), which Chromium leaves in clientWidth, then innerWidth, and
   out of the page's own box, whose width is the room left (to v584 a picker at the right edge
   then lay over the gutter). */
export function viewport(){
  const p = document.documentElement;
  return { w: Math.min(p.clientWidth, p.getBoundingClientRect().width), h: p.clientHeight };
}
/* A menu's keys (the row menu's, v579; the kinds' menu's too, cards.js, v582): ↓ ↑ Home End
   move the focus along its items shown (`sel`; filelist-model.js menuKey), Enter and Space
   choose (the item's own click); Tab and Escape close it (`close`, which gives the focus back
   to what opened it), Escape while it is shown. Its listeners come off with `signal`. */
export function menuKeys(el, sel, close, signal){
  el.addEventListener('keydown', e=>{
    if (e.key === 'Tab'){ e.preventDefault(); close(); return; }
    const items = [...el.querySelectorAll(sel)].filter(b=> !b.hidden), to = menuKey(e.key, items.indexOf(document.activeElement), items.length);
    if (to == null) return;
    e.preventDefault(); e.stopPropagation();
    items[to].focus({ preventScroll: true });
  }, { signal });
  document.addEventListener('keydown', e=>{ if (e.key === 'Escape' && !el.hidden){ e.preventDefault(); e.stopPropagation(); close(); } }, { capture: true, signal });
}
// The row at i in a list (its last, past its end), given the focus.
function focusRowAt(L, i){
  const rows = (L.o.home || L.box).querySelectorAll(L.o.rows), r = rows[Math.min(i, rows.length - 1)];
  if (r) r.focus({ preventScroll: true });
}
function closeRowMenu(){
  if (!rowMenuOn) return;
  const { el, row, L, i, ac, mo } = rowMenuOn, back = el.contains(document.activeElement);
  rowMenuOn = null;
  ac.abort();
  mo.disconnect();
  el.remove();
  row.classList.remove('menu-on');
  row.removeAttribute('aria-expanded');
  if (!back) return;
  if (row.isConnected) row.focus({ preventScroll: true });
  else focusRowAt(L, i);
}
/* An item chosen: the menu closed, its row's control pressed, or its act done (a row no longer
   in the page: nothing). The list drawn again by it, the focus goes to the row in its place
   (after a removal the next, or the last). */
function pickRowItem(ctl){
  const { row, L, i } = rowMenuOn;
  closeRowMenu();
  if (!row.isConnected) return;
  if (L.o.act) L.o.act(row, ctl);
  else {
    const c = L.o.press(row, ctl);
    if (!c) return;
    c.click();
  }
  if (!row.isConnected && document.activeElement === document.body) focusRowAt(L, i);
}

/* Where a row dragged in a list would land: the gap before rows[g], g = 0 … n (n:
   after the last), taken by the side of each row's middle the pointer is on. The rows
   are in their on-screen order, top to bottom. */
function dropGap(rows, y){
  let g = 0;
  for (const r of rows){ const b = r.getBoundingClientRect(); if (y > (b.top + b.bottom)/2) g++; else break; }
  return g;
}

function linspace(a,b,n){
  if (n<=0) return [];
  if (n===1) return [a];
  const out = new Array(n);
  for (let i=0;i<n;i++) out[i] = a + (b-a)*i/(n-1);
  return out;
}
function interpLinear(xs, ys, xq){
  const n = xs.length;
  // The search below needs xs rising: a scan recorded the other way is read reversed.
  if (n > 1 && xs[0] > xs[n-1]) return interpLinear(xs.slice().reverse(), ys.slice().reverse(), xq);
  const out = new Array(xq.length).fill(NaN);
  for (let i=0;i<xq.length;i++){
    const x = xq[i];
    if (x < xs[0] || x > xs[n-1]) continue;
    let lo=0, hi=n-1;
    while (hi-lo>1){
      const mid=(lo+hi)>>1;
      if (xs[mid] <= x) lo=mid; else hi=mid;
    }
    const x0=xs[lo], x1=xs[hi], y0=ys[lo], y1=ys[hi];
    out[i] = (x1===x0) ? y0 : y0 + (y1-y0)*(x-x0)/(x1-x0);
  }
  return out;
}
/* A centred moving average over N points. An even N has no middle point, so its
   window is N + 1 points with the two ends at half weight: as wide, and centred on
   the point it is for. Taken N points wide it sat half a sample to one side, and
   moved every peak and edge with it. Near the ends the window is cut short. */
function movingAverage(y, N){
  N = Math.max(1, Math.round(N));
  if (N<=1) return y.slice();
  const n = y.length, h = Math.floor(N/2), even = N % 2 === 0;
  const out = new Array(n);
  for (let i=0;i<n;i++){
    const lo = Math.max(0, i-h), hi = Math.min(n-1, i+h);
    let s=0,c=0;
    for (let k=lo;k<=hi;k++){ const w = even && (k === i-h || k === i+h) ? 0.5 : 1; s+=w*y[k]; c+=w; }
    out[i] = s/c;
  }
  return out;
}
function gradientArr(y, x){
  const n = y.length; const out = new Array(n);
  for (let i=0;i<n;i++){
    if (i===0) out[i] = (y[1]-y[0])/(x[1]-x[0]);
    else if (i===n-1) out[i] = (y[n-1]-y[n-2])/(x[n-1]-x[n-2]);
    else out[i] = (y[i+1]-y[i-1])/(x[i+1]-x[i-1]);
  }
  return out;
}
function cumtrapz(x, y){
  const n=x.length; const out=new Array(n); out[0]=0;
  for (let i=1;i<n;i++){
    out[i] = out[i-1] + 0.5*(y[i]+y[i-1])*(x[i]-x[i-1]);
  }
  return out;
}
function meanArr(a){ return a.reduce((s,v)=>s+v,0)/a.length; }
function stdArr(a){
  if (a.length<2) return 0;
  const m = meanArr(a);
  const v = a.reduce((s,x)=>s+(x-m)*(x-m),0)/(a.length-1);
  return Math.sqrt(v);
}
/* Tukey's box of some values: the quartiles (interpolated between order statistics),
   whiskers out to the furthest values within 1.5 IQR of the box, the rest outliers (XRPD's
   crystallite sizes, the Figure module's box plots). */
function boxStats(vals){
  const v = vals.filter(isFinite).sort((a,b)=>a-b), n = v.length;
  if (!n) return null;
  const q = p =>{ const h = (n-1)*p, i = Math.floor(h); return i+1 < n ? v[i] + (h-i)*(v[i+1]-v[i]) : v[i]; };
  const q1 = q(0.25), med = q(0.5), q3 = q(0.75), f = 1.5*(q3 - q1);
  const inside = v.filter(x=> x >= q1 - f && x <= q3 + f);
  return { q1, med, q3, lo: inside[0], hi: inside[inside.length-1], out: v.filter(x=> x < q1 - f || x > q3 + f) };
}
function maxArr(a){ return a.reduce((m,v)=> isFinite(v)&&v>m?v:m, -Infinity); }
/* The stacked plots' normalisation (XRPD's Scherrer and Rietveld Results, EPR): every
   trace divided by the largest of them (global), by its own (local), or by nothing (none:
   the data as they are, the stacking only spacing them by the largest). */
const NORM_OPTIONS = '<option value="global">Global (max of all)</option><option value="local">Local (max of each)</option><option value="none">None (data as they are)</option>';
const normOf = v => v === 'local' || v === 'none' ? v : 'global';
function minArr(a){ return a.reduce((m,v)=> isFinite(v)&&v<m?v:m, Infinity); }

function fitLinear(x,y){
  const n = x.length;
  if (n<2) return {slope:NaN,intercept:NaN,rmse:Infinity,R2:NaN,varM:NaN,varB:NaN,covMB:NaN};
  // Sums about the means: raw moments lose the digits of a narrow x range far from 0.
  let sx=0,sy=0;
  for (let i=0;i<n;i++){ sx+=x[i]; sy+=y[i]; }
  const meanX = sx/n, meanY = sy/n;
  let Sxx=0,Sxy=0,sstot=0;
  for (let i=0;i<n;i++){ const dx=x[i]-meanX, dy=y[i]-meanY; Sxx+=dx*dx; Sxy+=dx*dy; sstot+=dy*dy; }
  const slope = Sxy/Sxx;
  const intercept = meanY - slope*meanX;
  let ssres=0;
  for (let i=0;i<n;i++){ const r = y[i]-(slope*x[i]+intercept); ssres += r*r; }
  const rmse = Math.sqrt(ssres/n);
  const R2 = sstot===0 ? 1 : 1 - ssres/sstot;
  // Two points fix the line exactly and leave nothing to estimate its scatter from:
  // the variances are undefined there, not zero.
  let varM=NaN, varB=NaN, covMB=NaN;
  if (n > 2 && Sxx > 0){
    const sigma2 = ssres/(n-2);
    varM = sigma2/Sxx; varB = sigma2*(1/n + meanX*meanX/Sxx); covMB = -meanX*sigma2/Sxx;
  }
  return {slope, intercept, rmse, R2, varM, varB, covMB};
}

function betacf(x,a,b){
  const MAXIT=200, EPS=3e-16, FPMIN=1e-300;
  let qab=a+b, qap=a+1, qam=a-1;
  let c=1, d=1-qab*x/qap;
  if (Math.abs(d)<FPMIN) d=FPMIN;
  d=1/d; let h=d;
  for (let m=1;m<=MAXIT;m++){
    const m2=2*m;
    let aa=m*(b-m)*x/((qam+m2)*(a+m2));
    d=1+aa*d; if (Math.abs(d)<FPMIN) d=FPMIN;
    c=1+aa/c; if (Math.abs(c)<FPMIN) c=FPMIN;
    d=1/d; h*=d*c;
    aa=-(a+m)*(qab+m)*x/((a+m2)*(qap+m2));
    d=1+aa*d; if (Math.abs(d)<FPMIN) d=FPMIN;
    c=1+aa/c; if (Math.abs(c)<FPMIN) c=FPMIN;
    d=1/d; const del=d*c; h*=del;
    if (Math.abs(del-1)<EPS) break;
  }
  return h;
}
function logGamma(x){
  const g=7, c=[0.99999999999980993,676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,12.507343278686905,-0.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7];
  if (x<0.5) return Math.log(Math.PI/Math.sin(Math.PI*x)) - logGamma(1-x);
  x-=1; let a=c[0]; const t=x+g+0.5;
  for (let i=1;i<g+2;i++) a+=c[i]/(x+i);
  return 0.5*Math.log(2*Math.PI)+(x+0.5)*Math.log(t)-t+Math.log(a);
}
function betainc(x,a,b){
  if (x<=0) return 0; if (x>=1) return 1;
  const bt = Math.exp(logGamma(a+b)-logGamma(a)-logGamma(b)+a*Math.log(x)+b*Math.log(1-x));
  if (x < (a+1)/(a+b+2)) return bt*betacf(x,a,b)/a;
  return 1 - bt*betacf(1-x,b,a)/b;
}
function tcdf(t, df){
  const x = df/(df+t*t);
  const p = betainc(x, df/2, 0.5);
  return t>0 ? 1-0.5*p : 0.5*p;
}
// The p-quantile of Student's t. Below one degree of freedom there is none.
function tinv(p, df){
  if (!(df >= 1) || !(p > 0 && p < 1)) return NaN;
  if (p < 0.5) return -tinv(1-p, df);
  let lo=0, hi=1;
  while (tcdf(hi, df) < p && hi < 1e15) hi *= 2;   // a bracket however heavy the tail
  for (let i=0;i<200 && hi-lo > 1e-13*hi;i++){
    const mid=(lo+hi)/2;
    const cp = tcdf(mid, df);
    if (cp < p) lo=mid; else hi=mid;
  }
  return (lo+hi)/2;
}

/* tab navigation */
document.getElementById('nav').addEventListener('click', e=>{
  const btn = e.target.closest('button[data-tab]');
  if (!btn) return;
  goTab(btn.dataset.tab);
});
// The home action buttons go to their section (Projects, Settings). The home technique
// cards open a new project tab instead: wired in tabs.js, which owns the tab model.
document.querySelectorAll('.home-action-btn[data-tab]').forEach(c=>{
  c.addEventListener('click', ()=>goTab(c.dataset.tab));
});
// Home action mini-tiles: size the logo by the circumscribed-circle rule (container =
// its square icon box), then give both buttons the wider one's width.
requestAnimationFrame(()=>{
  const btns = [...document.querySelectorAll('.home-action-btn')];
  btns.forEach(b=>{ const s = b.querySelector('svg'); if (s) fitIconCircle(s); });
  btns.forEach(b=> b.style.width = '');
  const maxW = Math.max(0, ...btns.map(b=> b.getBoundingClientRect().width));
  if (maxW) btns.forEach(b=> b.style.width = Math.ceil(maxW) + 'px');
});
/* =========================================================
   INSTANCES — the tabs live in one page (v518)
   Every module is made per tab (registerModule: a factory): each open tab that is awake
   has an instance of its own: its own elements, state, undo history and view. Every
   registry of a module's (its history, redraw, busy guard, CSV export, has-data flag) is
   keyed by its instance's key, its tab's id. Where a key is asked for, a module's name
   stands for the instance of it on show, or shown last: a button's data-csv-mod, the
   project bar's data-module, a test's getModuleState('xrd'). The ids belong to the
   instance on show: only its section (made from index.html's, a copy each) and its layer
   (its windows and menus) are in the page, the others' out of it, held by the instances,
   which find their elements in their own section (root-scoped), never in the document.
========================================================= */
const _made = {};      // mod → { make, tpl: a copy of index.html's section, at: where a section goes, spare: the section itself until an instance takes it, on: the instance in the page, dropBytes, asleep }
const _shown = {};     // mod → the key of its instance on show, or shown last
const _modOf = {};     // key → its module
const K = k => (k != null && Object.prototype.hasOwnProperty.call(_shown, k) && _shown[k]) || k;
// (a module's entry; none for a name that is no module's: a stored record's, unchecked)
const madeOf = mod => Object.prototype.hasOwnProperty.call(_made, mod) ? _made[mod] : null;
const modOfKey = k => _modOf[k] || k;
/* registerModule(mod, make, opts), as a module's file loads: how an instance of it is made.
   make(ctx) builds one and gives its object. ctx: { key (its tab's id), mod, root (its
   section: index.html's #tab-<mod> for the first instance made for a tab, a copy of it for
   every other), layer (a box for what it lays over the page: windows, menus, pickers; in
   the page while it is), shown() (it is the instance on show) }. An instance:
   - builds in root and layer, and finds its elements there, never by the document's ids;
   - draws nothing while !shown() (hidden it has no size: a plot drawn so takes 900 × 480,
     plot.js size), and its redraw (registerTabRedraw), which goTab calls whenever it is
     shown, draws all that changed meanwhile, its draw keys keeping that cheap where
     nothing did (a job's results written while hidden are drawn so);
   - calls every registry with ctx.key: registerHistory, registerTabRedraw, registerBusy,
     registerCsvExport, setTabLoaded; a job that may run while its tab is hidden says as it
     starts and ends (busyChanged), holds the history (UndoStack.hold) and writes only into
     its own instance;
   - fixes the arrays of numbers it makes and never changes (fixed, db.js: shared by the
     states, a state parked and the history's key, not copied), and keeps what it works out
     of them by keeper, at module level, shared by the instances;
   - gives { destroy() (all that would outlive it let go: listeners on the document or the
     window, timers, workers, jobs), shows() (what it shows of its own beside its state,
     kept as its tab sleeps and in its record: tabs.js showsOf), showNext(v) (that given
     back before the restore that wakes it) }, the last two optional.
   Until a tab's instance takes it, the section stays in the page as it is (hidden, its
   ids the page's, as up to v517); a copy of it as it loads is the others' template.
   opts.dropBytes: its tabs asleep let go of their files' bytes, read back from the store
   as they wake (tabs.js lighten: SEM). opts.asleep(key, v): the tab of that key is asleep
   holding v (its parked state and its history's states), or, v null, no longer (woken,
   closed), for a module that keeps what it made of a file while a tab asleep holds the
   file (SEM; tabs.js says it: asleep). */
function registerModule(mod, make, opts){
  const spare = document.getElementById('tab-' + mod), at = document.createComment('tab-' + mod);
  spare.before(at);
  const tpl = spare.cloneNode(true);
  tpl.classList.remove('active');
  _made[mod] = { make, tpl, at, spare, on: null, dropBytes: !!(opts && opts.dropBytes), asleep: opts && opts.asleep || null };
}
const dropsBytes = mod => !!madeOf(mod) && madeOf(mod).dropBytes;
function asleep(mod, key, v){ const m = madeOf(mod); if (m && m.asleep){ try { m.asleep(key, v); } catch(e){} } }
// An instance of a module; its key, the tab's id. A tab's (spare): the page's
// section, while no instance has taken it; else, and for one read out of no tab (withState),
// a copy, out of the page.
function makeInstance(mod, key, spare){
  const m = _made[mod];
  let root = spare && m.spare;
  if (root) m.spare = null;
  else root = m.tpl.cloneNode(true);
  const layer = document.createElement('div');
  layer.className = 'inst-layer';
  _modOf[key] = mod;
  // (on show: its module's in the page, on show; one read out of no tab (withState), out of
  // the page, draws nothing, its name standing for it or not)
  let inst = null;
  inst = m.make({ key, mod, root, layer, shown: ()=> shownKey() === key && !!inst && m.on === inst });
  // (its history's baseline, the state it starts with: a new tab's first change undone
  // goes back to it)
  const st = _histories[key];
  if (st && st.index < 0) st.commit(true);
  return Object.assign(inst, { key, mod, root, layer });
}
/* The instance put in the page, in its module's place, the one of its module there before
   taken out, in the same task (no layout between: the page keeps its scroll); that one
   given back. tabs.js shows it with goTab after. In, it is the module's: its name stands
   for it. */
function attachInstance(inst){
  const m = _made[inst.mod], was = m.on && m.on !== inst ? m.on : null;
  if (!inst.root.isConnected) m.at.before(inst.root);
  if (!inst.layer.isConnected) document.body.appendChild(inst.layer);
  m.on = inst;
  _shown[inst.mod] = inst.key;
  if (was) detachInstance(was);
  return was;
}
function detachInstance(inst){
  const m = _made[inst.mod];
  if (m && m.on === inst) m.on = null;
  inst.root.classList.remove('active');
  inst.root.remove(); inst.layer.remove();
}
/* A tab of the module waking while its files' bytes are read (tabs.js): the instance of
   the module in the page taken out, and the module's name standing for the key woken, which
   has no instance yet (the undo keys and the ← → keys find nothing of another tab's under
   the loader), till an instance comes in. Gives what puts the name back, should the wake be
   given up before any instance of the key is made. */
function vacate(mod, key){
  const m = _made[mod], had = Object.prototype.hasOwnProperty.call(_shown, mod), was = _shown[mod];
  if (m.on) detachInstance(m.on);
  _shown[mod] = key;
  return ()=>{ if (_shown[mod] !== key || _modOf[key]) return; if (had && _modOf[was]) _shown[mod] = was; else delete _shown[mod]; };
}
// Every registry's entry of a key let go (an instance destroyed).
function dropKey(key){
  [_histories, _tabRedraw, _busy, _csvExport, _hasData].forEach(r=>{ delete r[key]; });
  const mod = _modOf[key];
  if (mod && _shown[mod] === key) delete _shown[mod];
  delete _modOf[key];
}
// The key of the instance on show (a module's section on show), or null.
const shownKey = ()=> MODULES.includes(_activeTab) ? K(_activeTab) : null;
// (the groups of the alerts' lines open, by the tab they are drawn and opened in: alerts.js groupScope)
groupScope(shownKey);
/* A state put in a module and read out of it (a saved project's CSVs, its saved key): fn
   given the key to read it by, of an instance made for it, out of the page, its module's
   name standing for that one while fn runs; the instances of the tabs are left as they are.
   `settled`: fn once the instance has worked out again what its state holds of an older
   version (inst.settled: XRPD's Rietveld results computed again, GC's chromatograms integrated
   again, in their workers), a promise of what it gives (v591: to v590 a project's CSVs read out
   at once, without those results). */
let _tmp = 0;
function withState(mod, state, fn, settled){
  const inst = makeInstance(mod, 'tmp-' + (++_tmp));
  const end = ()=>{ try { inst.destroy(); } finally { dropKey(inst.key); } };
  const read = ()=>{
    const had = Object.prototype.hasOwnProperty.call(_shown, mod), was = _shown[mod];
    _shown[mod] = inst.key;
    try { return fn(inst.key); } finally { if (had) _shown[mod] = was; else delete _shown[mod]; }
  };
  try { restoreModuleState(inst.key, state); }
  catch(e){ end(); throw e; }
  if (!settled || !inst.settled){ try { return read(); } finally { end(); } }
  return inst.settled().then(read).finally(end);
}

const _tabRedraw = {};
// An instance registers how to redraw its current view; goTab calls it whenever the
// instance is shown.
function registerTabRedraw(key, fn){ _tabRedraw[key] = fn; }
// Redraw only the visible instance's plots (on window resize). Hidden ones render at
// size 0, so redrawing them would be wasted work / could corrupt their view; they
// are redrawn when shown (see goTab).
function redrawAll(){
  const fn = _tabRedraw[shownKey()];
  if (fn){ try{ fn(); }catch(e){} }
}
const VALID_TABS = ['home','tauc','xrd','gc','epr','sem','fig','iodo','projects','settings'];
// The sections that keep a URL hash. Module sections are reached through an open
// project tab, so they are deliberately not addressable.
const HASH_TABS = ['home','projects','settings'];
const TAB_TITLES = { home:'DataTreat', tauc:'DataTreat · UV-Vis DRS', xrd:'DataTreat · XRPD', gc:'DataTreat · GC', epr:'DataTreat · EPR', sem:'DataTreat · SEM', fig:'DataTreat · Custom', iodo:'DataTreat · Iodometry', projects:'DataTreat · Projects', settings:'DataTreat · Settings' };
let _activeTab = 'home';
const shownSection = ()=> _activeTab;
// (the address's section let go: a module's on show, or chosen, tabs.js markOn)
const dropHash = ()=>{ if (location.hash) history.replaceState(null, '', location.pathname + location.search); };
function goTab(tab, fromHash){
  if (!VALID_TABS.includes(tab)) tab = 'home';
  _activeTab = tab;
  document.querySelectorAll('#nav button').forEach(b=>{
    const on = b.dataset.tab===tab;
    b.classList.toggle('is-on', on);
    if (b.hasAttribute('role')) b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  // (its instance on show, the one section of its module in the page)
  document.querySelectorAll('.tab').forEach(t=>t.classList.toggle('active', t.id==='tab-'+tab));
  // Plots drawn while their tab was hidden (background session restore, or any
  // resize/edit while another tab was showing) are sized to 0 or stale; redraw
  // whenever a module tab becomes visible so its charts always fit the viewport.
  const k = MODULES.includes(tab) ? K(tab) : null;
  if (k && _tabRedraw[k]){
    // Double rAF: the tab painted first, then the redraw (a few ms when nothing changed;
    // a tab to draw again at another width is shown under the loader, tabs.js showLater).
    // (by the instance shown then: one let go meanwhile has none; one woken, drawn, shows
    // the rest of what it showed: shownAgain)
    // (only if it is still the one on show: one taken out of the page meanwhile, another tab of
    // its module woken in its place, would draw at no width; to v520 a wake put in the page
    // after this call drew the instance it replaced so, to be drawn whole again when shown)
    requestAnimationFrame(()=> requestAnimationFrame(()=>{ if (shownKey() !== k) return; const f = _tabRedraw[k]; if (f) try { f(); } catch(e){} shownAgain(k); }));
  }
  if (MODULES.includes(tab)) normalizeProjIcons(tab); // size icons now the tab is visible
  // Only the fixed sections are addressable: a module section is shown by activating
  // an open project tab, whose id is per-session and means nothing in a URL.
  if (!fromHash){
    if (HASH_TABS.includes(tab)){ if (location.hash.slice(1) !== tab) location.hash = tab; }
    else dropHash();
  }
  document.title = TAB_TITLES[tab] || 'DataTreat'; // ease finding the right tab among many windows
  if (tab === 'home') requestAnimationFrame(sizeHomeTiles); // re-fit tiles after any resize while away
  _sectionHooks.forEach(fn=>{ try { fn(tab); } catch(e){} });
}
// Listeners fired whenever the visible section changes. The tab manager uses it to
// drop the tab highlight on a fixed section; the project bar uses it to hide. A
// hook list rather than imports, which would be circular.
const _sectionHooks = [];
function onSectionChange(fn){ _sectionHooks.push(fn); }
/* An instance running a long job (a Rietveld refinement, the reading of SEM files) says so:
   busy() gives what runs, as a phrase ("A Rietveld refinement"), or null; stop() ends it.
   The job belongs to its tab: closing the tab asks first (tabs.js). A job holds the
   instance's history from the state on show as it starts (UndoStack.hold): undo stops
   there, silently, and above it undo and redo go as ever; a busy instance whose job holds
   none has neither do anything, silently. Up to v471 a switch left the job running, and its
   result went into whichever project the module held when it ended; up to v508 undo and
   redo waited for the job to end, a banner saying so at each press; up to v517 leaving the
   tab asked to stop it. The job goes on when its tab is left (v518): the instance says when
   a job starts or ends (busyChanged), so that its tab, never let go while busy, counts its
   time hidden from the job's end. */
const _busy = {};
function registerBusy(key, o){ _busy[key] = o; }
function moduleBusy(k){ const o = _busy[K(k)]; try { return (o && o.busy()) || null; } catch(e){ return null; } }
function stopModule(k){ const o = _busy[K(k)]; if (o){ try { o.stop(); } catch(e){} } }
const _busyHooks = [];
function onBusyChange(fn){ _busyHooks.push(fn); }
function busyChanged(key){ _busyHooks.forEach(fn=>{ try { fn(key); } catch(e){} }); }
/* ---- What a tab shows beside its state ----
   What an instance shows that is no part of its state, so no step of its history and no
   change unsaved: its plots' zooms, its instructions shown (its windows' too) and the scroll
   of its lists, here for every module (shownOf), and what its module gives of its own
   (inst.shows(): DRS's sample on show; SEM's image on show and its editor's zoom; XRPD's
   pattern on show, its peaks picked, its phases on show and their cells' and its
   crystallites' turns; GC's samples picked).
   tabs.js keeps it as the tab sleeps and in the tab's record, and gives it to the instance
   that wakes it (inst.showNext, then showAgain), so that a tab woken or reloaded shows what
   it showed (to v517 a tab reloaded showed the first sample of DRS, every plot at its full
   range, the instructions shut, the lists at their top). A zoom is put back as its plot is
   first drawn on the range it was taken on (zoomAgain, plot.js setRange: the same data),
   the rest once the instance is drawn on show (shownAgain, goTab). Not kept: the page's own scroll, the window's, which
   every tab shares (as in v517); a tool armed (pan, zoom, a peak being placed); a window or
   a menu open (modal: no tab is left with one). */
// A list's scroll, as it last moved (a hidden instance's lists read 0), and the instance it
// is in; a zoom to put back, by the plot's svg's id, on its instance's section and layer.
document.addEventListener('scroll', e=>{
  const el = e.target, host = el instanceof Element && el.closest('.tab, .inst-layer');
  if (!host || el === host) return;
  el._at = [el.scrollTop, el.scrollLeft];
  // (a list drawn anew since it scrolled let go: its elements are no longer the instance's)
  const set = host._scrolled || (host._scrolled = new Set());
  if (!set.has(el)){ for (const x of set) if (!host.contains(x)) set.delete(x); set.add(el); }
}, { capture: true, passive: true });
const same4 = (a, b)=> a.every((x, i)=> x === b[i]);
// A list by its class and its place among those of that class in its instance: the same
// state draws the same lists (an id would do, which most lists have none of).
const listKey = (root, el)=> el.className + '#' + [...root.getElementsByClassName(el.classList[0])].filter(x=> x.className === el.className).indexOf(el);
function shownOf(inst){
  const out = {}, zoom = { ...(inst.root._zoomNext || {}) };
  for (const host of [inst.root, inst.layer]) host.querySelectorAll('svg.plot[id]').forEach(svg=>{
    const P = svg._plot;
    if (!P || ![P.xmin, P.xmax, P.ymin, P.ymax].every(Number.isFinite)) return;
    const v = [P.xmin, P.xmax, P.ymin, P.ymax], home = [P._origXmin, P._origXmax, P._origYmin, P._origYmax];
    if (same4(v, home)) delete zoom[svg.id]; else zoom[svg.id] = [...v, ...home];
  });
  if (Object.keys(zoom).length) out.zoom = zoom;
  // (what is still to be put back, the instance not drawn on show since it was woken)
  const a = inst._again;
  // (a window of its own in its layer, its instructions by its id: XRPD's standard's two)
  const instr = a ? a.instr : [...inst.root.querySelectorAll('.instr-info.is-on'), ...inst.layer.querySelectorAll('.modal-backdrop[id] .instr-info.is-on')].map(b=>{
    if (b.dataset.instr != null) return b.dataset.instr;
    const c = b.closest('.an-card[data-an]');
    if (c) return b.closest('.an-head') ? 'an' + c.dataset.an : null;
    const w = !inst.root.contains(b) && b.closest('.modal-backdrop[id]');
    return w && w.querySelector('.instr-info') === b ? '#' + w.id : null;
  }).filter(k=> k != null);
  if (instr && instr.length) out.instr = instr;
  const scroll = a ? a.scroll : {};
  if (!a) for (const el of inst.root._scrolled || []){
    if (!inst.root.contains(el) || !el.className || !(el._at[0] || el._at[1])) continue;
    scroll[listKey(inst.root, el)] = el._at;
  }
  if (scroll && Object.keys(scroll).length) out.scroll = scroll;
  return out;
}
const finite = v => Array.isArray(v) && v.every(Number.isFinite);
function showAgain(inst, v){
  if (!v || typeof v !== 'object') return;
  const z = {};
  if (v.zoom && typeof v.zoom === 'object') for (const [id, q] of Object.entries(v.zoom)) if (finite(q) && q.length === 8) z[id] = q;
  inst.root._zoomNext = inst.layer._zoomNext = z;
  inst._again = { instr: Array.isArray(v.instr) ? v.instr.filter(k=> typeof k === 'string' && /^((an)?\d{1,6}|#[A-Za-z][\w-]{0,60})$/.test(k)) : [],
    scroll: v.scroll && typeof v.scroll === 'object' ? Object.fromEntries(Object.entries(v.scroll).filter(([, q])=> finite(q) && q.length === 2)) : {} };
}
// A plot's range just set (plot.js): the zoom it had, where it is drawn on the same range.
function zoomAgain(P){
  const svg = P.svg, host = svg.id && svg.closest('.tab, .inst-layer'), z = host && host._zoomNext;
  if (!z || !Object.prototype.hasOwnProperty.call(z, svg.id)) return;
  const q = z[svg.id];
  delete z[svg.id];
  if (same4(q.slice(4), [P._origXmin, P._origXmax, P._origYmin, P._origYmax])) [P.xmin, P.xmax, P.ymin, P.ymax] = q;
}
// The instance of a key drawn on show (goTab): its instructions and its lists' scroll put back.
function shownAgain(k){
  const m = _made[_modOf[k]], inst = m && m.on;
  if (!inst || inst.key !== k || !inst._again || shownKey() !== k) return;
  const { instr, scroll } = inst._again, root = inst.root;
  inst._again = null;
  for (const k2 of instr){
    if (k2[0] === '#'){ const w = inst.layer.querySelector(k2), btn = w && w.querySelector('.instr-info'); if (btn && !btn.classList.contains('is-on')) btn.click(); continue; }
    const c = k2.startsWith('an') && root.querySelector('.an-card[data-an="' + k2.slice(2) + '"]');
    const btn = c ? c.querySelector(':scope > .an-head .instr-info') : root.querySelector('.instr-info[data-instr="' + k2 + '"]');
    const block = c ? c.querySelector(':scope > .an-body > .an-instr') : root.querySelector('.instr-block[data-instr="' + k2 + '"]');
    if (!btn || !block || block.style.display !== 'none') continue;
    block.style.display = ''; btn.classList.add('is-on'); btn.setAttribute('aria-expanded', 'true');
  }
  for (const [k2, [top, left]] of Object.entries(scroll)){
    const i = k2.lastIndexOf('#'), cls = k2.slice(0, i), n = +k2.slice(i + 1), first = cls.split(' ')[0];
    const el = first && [...root.getElementsByClassName(first)].filter(x=> x.className === cls)[n];
    if (el){ el.scrollTop = top; el.scrollLeft = left; }
  }
}

/* =========================================================
   UNDO / REDO — per-module snapshot stacks (command pattern)
   A module registers a snapshot()/restore() pair; it calls checkpoint()
   just before a reversible change. Ctrl/⌘+Z undoes, Ctrl/⌘+Y (or ⇧+Z)
   redoes, acting on the module of the currently active tab.
========================================================= */
/* What two module states are compared by (a commit that changes nothing, the "*" of a
   saved project): their JSON, with each byte array (a file's own bytes, kept for its
   download and for reading it again) as its length and a hash of its content, taken
   once per array. Written out, a Uint8Array is an object of index keys, about 12
   characters a byte: with 12 XRPD patterns an edit spent 227 of its 431 ms writing
   them, three times over (to v470). */
const _bytesKey = new WeakMap();
function bytesKey(b){
  let k = _bytesKey.get(b);
  if (k == null){
    let h1 = 0x811c9dc5, h2 = 0x9747b28c;
    for (let i = 0; i < b.length; i++){ h1 = Math.imul(h1 ^ b[i], 0x01000193); h2 = Math.imul(h2 ^ b[i], 0x5bd1e995); h2 ^= h2 >>> 15; }
    k = 'bytes:' + b.length + ':' + (h1 >>> 0).toString(36) + ':' + (h2 >>> 0).toString(36);
    _bytesKey.set(b, k);
  }
  return k;
}
/* An array fixed (db.js: an XRPD pattern's 2θ, intensities and variance factors, fixed
   where the file is read, a spectrum's: nothing changes them after; to v517 XRPD's frozen) is
   written so too, once per array: its length and two hashes of its numbers as JSON has
   them (one not finite is null, −0 is 0); one holding anything else is written out.
   Written out, 12 patterns' arrays took 25 of the 26 ms of the key every XRPD edit takes
   (to v490). */
const _numsKey = new WeakMap(), _f64 = new Float64Array(1), _u32 = new Uint32Array(_f64.buffer);
function numsKey(a){
  let k = _numsKey.get(a);
  if (k === undefined){
    let h1 = 0x811c9dc5, h2 = 0x9747b28c;
    for (let i = 0; i < a.length; i++){
      const v = a[i];
      let lo = 1, hi = 0x7ff80000;     // (null)
      if (typeof v === 'number' && Number.isFinite(v)){ _f64[0] = v || 0; lo = _u32[0]; hi = _u32[1]; }
      else if (v !== null && typeof v !== 'number'){ h1 = null; break; }
      h1 = Math.imul(Math.imul(h1 ^ lo, 0x01000193) ^ hi, 0x01000193);
      h2 = Math.imul(h2 ^ lo, 0x5bd1e995); h2 ^= h2 >>> 15; h2 = Math.imul(h2 ^ hi, 0x5bd1e995); h2 ^= h2 >>> 15;
    }
    k = h1 === null ? null : 'nums:' + a.length + ':' + (h1 >>> 0).toString(36) + ':' + (h2 >>> 0).toString(36);
    _numsKey.set(a, k);
  }
  return k;
}
const stateKey = v => JSON.stringify(v, (k, x)=> x instanceof Uint8Array ? bytesKey(x) : Array.isArray(x) && x.length && isFixed(x) ? numsKey(x) || x : x);
/* ---- What a state holds of the view alone (v528) ----
   Pure visualization in a module's state — a card folded (cards.js `collapsed`, every
   module's), a chart's selector of what it draws (DRS's E_g chips, egSel, and to v535 its E_U ones, urbSel;
   GC's gases, gasSel; XRPD's size chart by sample or by peak, sizeBy) — is a step of the
   history like any change, but no change unsaved: the "*" compares a state's content, its
   key with those keys left out at any depth (contentKey), with the one saved. It is kept all
   the same, silently: in the tab's record, which every change writes, and in the project at
   its next save. A module names its own keys (registerHistory's opts.view). Not so: a card
   closed or moved, a figure composer's state, a normalisation (which the exports and the
   figures take), anything an export or a result reads. (Zooms, the sample on show and the
   like are no part of the state: shownOf, below.) */
const VIEW_KEYS = ['collapsed'];
const contentKey = (v, drop) => JSON.stringify(v, (k, x)=> drop.has(k) ? undefined : x instanceof Uint8Array ? bytesKey(x) : Array.isArray(x) && x.length && isFixed(x) ? numsKey(x) || x : x);
/* ---- What is worked out, kept (v518) ----
   A result a module works out from data that never change (an array fixed, db.js: a
   pattern's intensities, a spectrum) and from its own inputs (widths, parameters, a result
   refined) is kept by that array (keeper's WeakMap): while a state on show, a tab asleep's
   parked state or a history holds the array, it holds its results too, and a tab woken, an
   undo to a state worked out before, a redraw or an export takes them as they were, not made
   again (to v517 the module kept the last ones it drew, and a tab shown again made them all
   again). The key holds every other input, exactly (exactKey, below); an array keeps the
   results of its last `n` keys. An array not fixed keeps none: its results are made each
   time. What is kept is shared: nothing writes into it (the tests freeze it, as they freeze
   the arrays fixed). kept.made and kept.taken count, by name, the results made and those
   taken (for the tests; SEM counts its files' reduced copies and cards made, sem.js). In a
   key an object is a number of its own (objId: the same object, the same number), a value
   as JSON writes it but for numbers JSON has none for (exactKey: a NaN, an infinity, a −0). */
const kept = { made: {}, taken: {} };
const _ids = new WeakMap();
let _nid = 0;
const objId = o => o == null || typeof o !== 'object' ? String(o) : _ids.get(o) || (_ids.set(o, ++_nid), _nid);
const exactKey = v => JSON.stringify(v, (k, x)=> typeof x === 'number' && (!Number.isFinite(x) || Object.is(x, -0)) ? '#' + (Object.is(x, -0) ? '-0' : x) : x);
function freezeDeep(v){
  if (!v || typeof v !== 'object' || ArrayBuffer.isView(v) || Object.isFrozen(v)) return v;
  Object.freeze(v);
  for (const k in v) freezeDeep(v[k]);
  return v;
}
function keeper(name, n = 4){
  const by = new WeakMap();
  return (data, key, make)=>{
    const keep = isFixed(data);
    let m = keep ? by.get(data) : null;
    if (m && m.has(key)){
      const v = m.get(key);
      m.delete(key); m.set(key, v);
      kept.taken[name] = (kept.taken[name] || 0) + 1;
      return v;
    }
    const v = make();
    kept.made[name] = (kept.made[name] || 0) + 1;
    if (keep){
      if (!m) by.set(data, m = new Map());
      m.set(key, globalThis.__freezeFixed ? freezeDeep(v) : v);
      if (m.size > n) m.delete(m.keys().next().value);
    }
    return v;
  };
}
class UndoStack {
  constructor(snapshot, restore, limit=80, view){
    this._snap = snapshot; this._restore = restore; this._limit = limit;
    this.states = []; this.index = -1; this._busy = false;
    this._key = null;       // stateKey of states[index], kept from its commit (null: unknown)
    this._liveKey = null;   // contentKey of the live state, while the listeners of a commit run
    this._view = new Set([...VIEW_KEYS, ...(view || [])]);   // the keys of the view alone (contentKey)
    this._ck = null;        // contentKey of states[index] (null: unknown)
    this.viewOnly = false;  // the change last heard moved the view alone (a step, nothing unsaved)
    this._marks = [];       // the jobs holding the history (hold): { i, the index of the state each began from; redo }
  }
  // Record the CURRENT state (called after a reversible change, and once as baseline).
  // `silent` records the state without firing change listeners — used for the
  // baseline commit after a programmatic restore (not a user edit).
  commit(silent){
    if (this._busy) return;
    const snap = this._snap(), key = stateKey(snap);
    const cur = this.index < 0 ? null : this._key != null ? this._key : stateKey(this.states[this.index]);
    // Skip commits that don't actually change anything (avoids dead undo steps).
    if (cur === key){ this._key = key; return; }
    // Drop any redo branch, then append the new state.
    const was = this.index < 0 ? null : this.contentOf(this.states[this.index]), ck = this.contentOf(snap);
    if (this.index < this.states.length - 1) this.states.length = this.index + 1;
    this.states.push(snap);
    this._trim();
    this.index = this.states.length - 1;
    this._key = key; this._ck = ck;
    if (silent) return;
    this.viewOnly = was === ck;
    // (the listeners of every history: the autosave, the unsaved marker, onAnyChange)
    this._liveKey = ck;
    try { heard(this); } finally { this._liveKey = null; }
  }
  // A state's key without its view (contentKey): states[index]'s kept.
  contentOf(s){ return s === this.states[this.index] && this._ck != null ? this._ck : contentKey(s, this._view); }
  // An undo or redo is a change too: the listeners hear it (autosave, and the unsaved
  // marker, which compares the state with the one last saved).
  // (restore's second argument: a step of the history, which a job running leaves its own to)
  _apply(i){
    const was = this.contentOf(this.states[this.index]);
    this.index = i; this._key = null; this._ck = null; this._busy = true; try { this._restore(this.states[i], true); } finally { this._busy = false; }
    this._ck = contentKey(this.states[i], this._view);
    this.viewOnly = was === this._ck;
    this._hear();
  }
  _hear(derived){ heard(this, derived); }
  /* What a job worked out that is a pure function of what the states hold (GC's
     integrations, v544: a chromatogram's fit under a method), written into every state
     kept and every redo branch set aside, as no step of its own: `patch(state)` gives the
     state with it, or the state itself where it has nothing to add (a copy, never the state
     changed). An undo or a redo then finds it there, and a tab put to sleep keeps it. The
     listeners hear it as a change (the autosave, the unsaved marker), one worked out (derived,
     v599: no revision of its own, tabs.js) but where `how` is true (the user's: a box's ×
     pressed); 'bytes', files' bytes taken back (v604, takeBack: no change of the user's, nor
     unsaved). */
  patch(patch, how){
    let moved = false;
    const take = s =>{ const t = patch(s); if (t !== s) moved = true; return t; };
    this.states = this.states.map(take);
    this._marks.forEach(m=>{ m.redo = m.redo.map(take); });
    if (!moved) return;
    this._key = null; this._ck = null; this.viewOnly = false;
    this._hear(how === true ? false : how || true);
  }
  // (no undo below the state the latest job holding the history started from)
  performUndo(){ if (this.index <= Math.max(0, ...this._marks.map(m=> m.i))) return false; this._apply(this.index - 1); return true; }
  performRedo(){ if (this.index >= this.states.length - 1) return false; this._apply(this.index + 1); return true; }
  reset(){ this.states.length = 0; this.index = -1; this._key = null; this._ck = null; this._marks = []; }
  // The states kept to the limit, the oldest going: the index and the marks move down with
  // them (a mark whose state went is at -1).
  _trim(){ while (this.states.length > this._limit){ this.states.shift(); this.index--; this._marks.forEach(m=>{ if (m.i >= 0) m.i--; }); } }
  /* A job holding the history (a Rietveld refinement, the reading of SEM files): hold() marks
     the state on show as its start and gives the mark. While a mark is open undo stops at
     the highest one (the latest job's start: below a later job's start an undo could change
     what that job uses); above it undo and redo go as ever, over the steps taken meanwhile,
     which the job's locked controls keep off what it uses. A redo branch is set aside (redo),
     as a step would drop it, and put back by a release that leaves the history as it was
     (nothing written, no step since); a job held after it from the same state, with none of
     its own set aside, takes it over then, to put back as it ends so (the standard's run
     and a sample's waiting for it, the standard's held first). A reset, or the history
     parked or put back (a tab's: getModuleHistory's park, setModuleHistory), ends the marks:
     a release after does nothing.
     release(h, patch, quiet) closes the mark; patch(state) gives that state with what the
     job wrote, or the state itself where none of it goes, a copy (a state's own objects, and
     the results the states share, never changed): written into every state above the mark,
     and into the branches the other jobs set aside (those of the jobs held since, saved
     after its start: put back without it, a redo would take its results away), and as a
     step of its own inserted right after the mark's state, that state so, the index with
     it (one at the mark, the live state having the job's results, goes onto it). The open
     marks at or above the mark's state move up one: one on the same state is a job that
     began from it, whose step follows this one, as their results came. A mark whose state
     went to the limit: the job's results written into every state kept, no step. The
     change listeners hear it as an undo (quiet: a commit follows that they hear), so the
     job's own commit at its end, the state on show the one written, adds nothing; as one
     worked out (derived, patch's). */
  hold(){
    const h = { i: this.index, redo: this.states.splice(this.index + 1) };
    this._marks.push(h);
    return h;
  }
  release(h, patch, quiet){
    const k = this._marks.indexOf(h);
    if (k < 0) return;
    this._marks.splice(k, 1);
    if (!patch){
      // (the mark held next after h, if any, the marks being in hold order: on h's state
      // then, as every mark held since, none sitting above the state on show)
      if (h.redo.length && this.index === h.i && this.states.length === h.i + 1){
        const m = this._marks[k];
        if (!m){ this.states.push(...h.redo); this._trim(); }
        else if (!m.redo.length) m.redo = h.redo;
      }
      return;
    }
    this._marks.forEach(m=>{ m.redo = m.redo.map(patch); });
    let moved = false;
    for (let i = Math.max(0, h.i + 1); i < this.states.length; i++){
      const s = patch(this.states[i]);
      if (s !== this.states[i]){ this.states[i] = s; moved = true; }
    }
    const s = h.i >= 0 ? patch(this.states[h.i]) : null;
    if (s && s !== this.states[h.i]){
      // (a job held before h from h's state: the branch it set aside, from before both
      // began, goes, h's step now following that state, as a step drops a redo branch)
      this._marks.slice(0, k).forEach(m=>{ if (m.i === h.i) m.redo = []; });
      this.states.splice(h.i + 1, 0, s);
      if (this.index >= h.i) this.index++;
      this._marks.forEach(m=>{ if (m.i >= h.i) m.i++; });
      this._trim();
      moved = true;
    }
    if (!moved) return;
    this._key = null; this._ck = null; this.viewOnly = false;
    if (!quiet) this._hear(true);
  }
}
const _histories = {};
// (opts.view: the keys of the module's state that hold the view alone, beside VIEW_KEYS)
function registerHistory(key, snapshot, restore, opts){
  const st = new UndoStack(snapshot, restore, 80, opts && opts.view);
  st.key = key;
  _histories[key] = st;
  return st;
}
// Listeners of every history's changes, given its key (sessions.js: the autosave and the
// unsaved marker of the tab whose instance changed, on show or not) and whether it is one
// worked out by a job (derived, true: a patch, a job's release), not made by the user (v599),
// or files' bytes taken back ('bytes', v604: takeBack).
const _heard = [];
function onAnyChange(fn){ _heard.push(fn); }
function heard(st, derived){ if (st.key != null) _heard.forEach(fn=>{ try { fn(st.key, derived || false); } catch(e){} }); }
/* Files' bytes taken back (v604, alerts.js BYTES BACK): a file loaded again whose bytes its
   project no longer stores, the same file, takes them back. fix(state) gives a state with them
   (alerts.js withBytes): written into every state of the instance's history, no step of its own,
   heard as none of the user's ('bytes': its tab's record written on its revision, tabs.js, and
   nothing unsaved); the listeners (sessions.js) given fix too, for the project the tab is saved as.
   The module has put them in its live state first. */
const _back = [];
function onBytesBack(fn){ _back.push(fn); }
function takeBack(k, fix){
  const st = _histories[K(k)];
  if (!st) return;
  st.patch(fix, 'bytes');
  _back.forEach(fn=>{ try { fn(st.key, fix); } catch(e){} });
}
document.addEventListener('keydown', e=>{
  if (!(e.ctrlKey || e.metaKey)) return;
  const k = e.key.toLowerCase();
  const isUndo = k==='z' && !e.shiftKey;
  const isRedo = k==='y' || (k==='z' && e.shiftKey);
  if (!isUndo && !isRedo) return;
  // Let the browser handle native text undo while editing a field: one that holds text. A
  // box, a radio, a colour or a range has no undo of its own, and the history's goes on
  // (up to v499 a box just ticked, which keeps the focus, held Ctrl+Z off until it lost it).
  const el = document.activeElement, tag = el && el.tagName;
  if (tag==='TEXTAREA' || (el && el.isContentEditable) || (tag==='INPUT' && !/^(checkbox|radio|range|color|file|button|submit|reset|image)$/.test(el.type))) return;
  // (the history of the instance on show)
  const on = shownKey(), st = on != null && _histories[on];
  if (!st) return;
  // A job running (registerBusy): undo goes down to the state it started from, if it holds
  // the history (UndoStack.hold), and no further; one that holds none leaves undo and redo
  // doing nothing. Silently, the key taken either way (to v508 both waited for the job's
  // end, a banner saying so).
  const held = st._marks.length > 0;
  if (!held && moduleBusy(on)){ e.preventDefault(); return; }
  const did = isUndo ? st.performUndo() : st.performRedo();
  if (did || held) e.preventDefault();
});
// ← / → navigate samples in the active module (mirror the on-screen ‹ › buttons).
// Selectors: the Tauc cards are built at run time, each with its own pair, and the
// first one on show is the one pressed (every card steps the same sample).
const SAMPLE_NAV = { tauc:['#tab-tauc .an-prev','#tab-tauc .an-next'], xrd:['#tab-xrd .an-prev','#tab-xrd .an-next'], sem:['#semPrev','#semNext'], iodo:['#iodoPrev','#iodoNext'], gc:['#tab-gc .gci-kprev','#tab-gc .gci-knext'] };
document.addEventListener('keydown', e=>{
  if (e.key!=='ArrowLeft' && e.key!=='ArrowRight') return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const el = document.activeElement, tag = el && el.tagName;
  if (tag==='INPUT' || tag==='TEXTAREA' || tag==='SELECT' || (el && el.isContentEditable)) return;
  const nav = SAMPLE_NAV[_activeTab];
  if (!nav) return;
  // A window open over the page (the XRPD standard's, a settings dialog, a figure
  // composer, the calendar) has the keys: any backdrop laid out, however it is shown (to
  // v479 only one with an inline display:flex, which the composers never have).
  if ([...document.querySelectorAll('.modal-backdrop')].some(m=> m.getClientRects().length > 0)) return;
  const btn = [...document.querySelectorAll(e.key==='ArrowLeft' ? nav[0] : nav[1])].find(b=> b.offsetParent!==null);
  if (btn){ btn.click(); e.preventDefault(); }
});
// Sticky "back to top" button — visible only once the page is scrolled down.
(function initScrollTop(){
  const btn = document.getElementById('scrollTopBtn');
  if (!btn) return;
  const onScroll = ()=> btn.classList.toggle('visible', window.scrollY > 280);
  window.addEventListener('scroll', onScroll, { passive:true });
  btn.addEventListener('click', ()=> window.scrollTo({ top:0, behavior:'smooth' }));
  onScroll();
})();
// Record whether a module currently holds data. The nav no longer shows a dot for
// it (the open-tab bar carries the unsaved "*" instead); the flag still drives the
// project bar's button visibility.
const _hasData = {};
// (by its instance's key; the project bar follows the instance on show)
function setTabLoaded(key, has){
  _hasData[key] = !!has;
  const mod = modOfKey(key);
  if (K(mod) === key) refreshProjBar(mod);
}
// Project-bar buttons show when the module has files OR a non-empty project name —
// hidden only when both are empty. (Save/export still refuse an empty file list.)
function refreshProjBar(tab){
  const nameInp = document.querySelector('.project-name-input[data-module="'+tab+'"]');
  const named = !!(nameInp && nameInp.value.trim());
  const has = !!_hasData[K(tab)];
  const show = has || named;
  document.querySelectorAll('.project-bar .proj-btn[data-module="'+tab+'"], '
    + '.project-bar[data-module="'+tab+'"] .proj-del, .project-bar[data-module="'+tab+'"] .proj-new')
    .forEach(b=>{ b.style.visibility = show ? 'visible' : 'hidden'; });
  if (show) normalizeProjIcons(tab);
}

/* THE icon-sizing rule (one rule for every icon button, any container shape):
   the smallest circle circumscribing the inked logo is set to `ratio` of the button's
   MINIMUM dimension — its side for a square button, its diameter for a round one, its
   height for a pill — and centred on the button. So two buttons of the same size show
   an identical circle regardless of the icon's aspect or the svg's own CSS size (the
   transform compensates for both). Each button-creation / normalize site passes its
   ratio EXPLICITLY (see ICON_RATIO); ICON_RATIO.default is the fallback.
   `forceScale` overrides the computed scale with a given one — used so the JSON export
   icon renders its arrow + text at the exact same size as the CSV icon. Returns the
   scale applied, so one icon can be matched to another. */
const ICON_RATIO = {
  default: 0.67,   // nav, save/save-as/delete/new, plot download & tools
  csv: 0.75,       // CSV export buttons (per-table / per-plot / project bar)
};
// The writes before the reads: the icon's paths in one <g> to scale, with no transform.
function iconGroup(svg){
  const NS = 'http://www.w3.org/2000/svg';
  let g = svg.querySelector('g.icon-fit');
  if (!g){
    g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'icon-fit');
    while (svg.firstChild) g.appendChild(svg.firstChild);
    g.querySelectorAll('*').forEach(el=> el.setAttribute('vector-effect', 'non-scaling-stroke'));
    svg.appendChild(g);
  }
  svg.style.overflow = 'visible';                 // don't clip an icon scaled past the viewBox
  g.removeAttribute('transform');
  return g;
}
// The reads: the transform that fits the icon (null when it cannot be measured).
function iconFit(svg, g, ratio, forceScale){
  let bb; try { bb = g.getBBox(); } catch(e){ return null; }
  if (!bb.width || !bb.height) return null;
  const vb = svg.viewBox && svg.viewBox.baseVal;
  const vbW = (vb && vb.width) ? vb.width : 24, vbH = (vb && vb.height) ? vb.height : 24;
  const vcx = (vb ? vb.x : 0) + vbW/2, vcy = (vb ? vb.y : 0) + vbH/2;
  let s = forceScale;
  if (s == null){
    // The container is the svg's own parent — the button for icon-only buttons, or a
    // dedicated square icon box (e.g. the Home action tiles) when one wraps the svg.
    const btn = svg.parentElement;
    if (!btn) return null;
    const cr = btn.getBoundingClientRect(), sr = svg.getBoundingClientRect();
    const cmin = Math.min(cr.width, cr.height);   // container min side (px) — shape-agnostic
    const svgPx = Math.min(sr.width, sr.height);  // svg's own rendered size (px)
    if (!cmin || !svgPx) return null;             // not laid out yet (hidden)
    const D = Math.hypot(bb.width, bb.height);    // circumscribed-circle Ø, viewBox units
    // Rendered circle Ø = (s·D/vbW)·svgPx ; solve for the scale that makes it ratio·cmin.
    s = (ratio * cmin * vbW) / (D * svgPx);
  }
  const cx = bb.x + bb.width/2, cy = bb.y + bb.height/2;
  return { g, s, t: `translate(${vcx} ${vcy}) scale(${s.toFixed(4)}) translate(${(-cx).toFixed(3)} ${(-cy).toFixed(3)})` };
}
function fitIconCircle(svg, ratio, forceScale){
  if (!svg) return null;
  const f = iconFit(svg, iconGroup(svg), ratio || ICON_RATIO.default, forceScale);
  if (!f) return null;
  f.g.setAttribute('transform', f.t);
  return f.s;
}
/* Many icons at once: every write before the reads, then the reads, then the transforms,
   so the page is laid out once for the lot. One at a time, each icon's measurement laid
   the page out again after the last one's transform: a plot's toolbar, rebuilt at every
   redraw, has up to seven (to v470, about 17 ms of an XRPD edit with 12 patterns). */
function fitIconCircles(svgs, ratio){
  const gs = svgs.map(iconGroup);
  const fits = svgs.map((svg, i)=> iconFit(svg, gs[i], ratio || ICON_RATIO.default));
  fits.forEach(f=>{ if (f) f.g.setAttribute('transform', f.t); });
}
function normalizeNavIcons(){
  requestAnimationFrame(()=>{
    document.querySelectorAll('#nav > button.nav-icon > svg').forEach(svg=>{
      if (!svg.getClientRects().length) return;   // hidden (e.g. the off-theme icon) — measures 0
      fitIconCircle(svg);
    });
  });
}
function normalizeProjIcons(mod){
  requestAnimationFrame(()=>{
    const q = cls => document.querySelector('.project-bar .'+cls+'[data-module="'+mod+'"] .proj-svg');
    fitIconCircle(q('proj-save'));                            // default ratio
    fitIconCircle(q('proj-saveas'));                          // default ratio
    const csvScale = fitIconCircle(q('proj-csv'), ICON_RATIO.csv);  // CSV export → 0.75
    fitIconCircle(q('proj-json'), null, csvScale);           // JSON matches CSV's arrow + font
    document.querySelectorAll('.project-bar[data-module="'+mod+'"] .proj-del .proj-svg, .project-bar[data-module="'+mod+'"] .proj-new .proj-svg')
      .forEach(svg=> fitIconCircle(svg));                     // default ratio
  });
}

/* CSV export registry — each module registers a builder returning its list of
   {name,text} CSV entries. The group button zips them all; per-plot/table buttons
   pick a subset by name. */
const _csvExport = {};
function registerCsvExport(key, buildFn){ _csvExport[key] = buildFn; }
function runCsvExport(k){
  const key = K(k), b = _csvExport[key]; if (!b) return;
  const e = b() || []; if (e.length) downloadZip(modOfKey(key)+'_export.zip', e);
}
// Download a subset of a module's CSVs by file name: a single file downloads as a
// .csv, several bundle into a .zip. (a button's data-csv-mod: the instance on show)
function downloadCsvFiles(k, names){
  const key = K(k), b = _csvExport[key]; if (!b) return;
  const all = b() || [];
  const sel = all.filter(e=>names.includes(e.name));
  if (!sel.length) return;
  if (sel.length === 1) downloadBlob(sel[0].name, sel[0].text);
  else downloadZip(modOfKey(key)+'_export.zip', sel);
}
// The project CSV icon, reused on every per-view download button.
const CSV_BTN_ICON = `<svg class="plot-btn-icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><text x="12" y="11" font-size="8.5" font-weight="700" text-anchor="middle" fill="currentColor" stroke="none" style="font-family:sans-serif">CSV</text><line x1="6" y1="18" x2="15" y2="18"/><polyline points="12.5 15.5 16 18 12.5 20.5"/></svg>`;
// Build a toolbar CSV button (same look/size as the other plot tool buttons; icon
// sized by the CSV circle ratio). Downloads `names` for `mod`.
function makeCsvButton(mod, names, title){
  const btn = document.createElement('button');
  btn.className = 'btn plot-tool-btn plot-csv-btn';
  btn.title = title || 'Download CSV';
  btn.dataset.csvMod = mod;
  btn.dataset.csvNames = names;
  btn.innerHTML = CSV_BTN_ICON;
  requestAnimationFrame(()=>fitIconCircle(btn.querySelector('svg'), ICON_RATIO.csv));
  return btn;
}
// CSV export icons (per-plot / per-table) → the CSV ratio (0.75).
function fitCsvIcons(root){
  fitIconCircles([...(root||document).querySelectorAll('.plot-csv-btn svg, .table-csv-btn svg')], ICON_RATIO.csv);
}
// Plot-toolbar download / tool icons → the default ratio.
function fitPlotIcons(root){
  fitIconCircles([...(root||document).querySelectorAll('.plot-dl-btn .plot-btn-icon, .plot-tool-btn .plot-btn-icon')]);
}
// One delegated handler drives every per-view CSV button.
document.addEventListener('click', e=>{
  const btn = e.target.closest('[data-csv-mod]');
  // The image-download button carries data-csv-mod only as the source for building
  // the separate CSV button — it must NOT itself export CSVs (it downloads the image).
  if (!btn || btn.classList.contains('plot-dl-btn')) return;
  const names = (btn.dataset.csvNames||'').split(',').map(s=>s.trim()).filter(Boolean);
  downloadCsvFiles(btn.dataset.csvMod, names);
});
// Does a module currently hold loaded data? Reported by the modules themselves
// through setTabLoaded (it used to be read off the nav button's data dot).
function moduleHasData(k){ return !!_hasData[K(k)]; }

/* =========================================================
   THEME — light / dark, remembered, defaulting to the OS preference.
   The initial attribute is set by an inline <head> script (no flash); here we
   wire the header toggle and the settings selector, and persist the choice.
========================================================= */
const THEME_KEY = 'datatreat-theme';
function currentTheme(){ return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'; }
function applyTheme(theme, persist){
  theme = theme === 'light' ? 'light' : 'dark';
  const root = document.documentElement;
  const changing = persist && root.getAttribute('data-theme') !== theme;
  if (persist){ try { localStorage.setItem(THEME_KEY, theme); } catch(e){} }
  const commit = ()=>{
    root.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f3f5f6' : '#0e1316');
    const sel = document.getElementById('settingTheme');
    if (sel) sel.value = theme;
    normalizeNavIcons();   // the theme toggle swapped which sun/moon svg is visible
  };
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (changing && !reduced && document.startViewTransition){
    // One GPU-composited cross-fade of the whole viewport — uniform and smooth,
    // unlike per-element colour transitions (which repaint hundreds of nodes and
    // stutter at uneven rates). Freeze every element's own transition during the
    // switch so buttons snap to the new colour under the cross-fade instead of
    // briefly flashing it via their 0.14s transition.
    root.classList.add('theme-switching');
    const vt = document.startViewTransition(commit);
    vt.finished.finally(()=> root.classList.remove('theme-switching'));
  } else if (changing && !reduced){
    // Fallback for browsers without View Transitions: scoped per-element cross-fade.
    root.classList.add('theme-anim');
    clearTimeout(applyTheme._t);
    applyTheme._t = setTimeout(()=>root.classList.remove('theme-anim'), 320);
    commit();
  } else {
    commit();
  }
}
(function initTheme(){
  applyTheme(currentTheme(), false); // sync meta + settings select to the pre-painted attribute
  const btn = document.getElementById('themeToggle');
  if (btn) btn.addEventListener('click', ()=> applyTheme(currentTheme()==='light' ? 'dark' : 'light', true));
  document.addEventListener('change', e=>{ if (e.target && e.target.id==='settingTheme') applyTheme(e.target.value, true); });
  // Follow OS changes only while the user hasn't made an explicit choice
  if (window.matchMedia){
    window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', ev=>{
      let saved=null; try { saved = localStorage.getItem(THEME_KEY); } catch(e){}
      if (!saved) applyTheme(ev.matches ? 'light' : 'dark', false);
    });
  }
})();

/* Module state access for the session manager: reuse each module's registered
   undo snapshot()/restore() as the canonical serialize/deserialize. */
/* The modules, in the order they are offered (the home page, the "+" new project's
   chooser, the projects' filter): Custom, the module of no technique, always the last,
   whatever modules come after it is written (v534), by this rule and not by its place in
   a list (customLast; orderModuleCards puts the page's cards in that order). */
const LAST_MODULE = 'fig';
const customLast = mods => mods.map((m, i)=> [m, i]).sort((a, b)=> (a[0] === LAST_MODULE) - (b[0] === LAST_MODULE) || a[1] - b[1]).map(e=> e[0]);
const MODULES = customLast(['tauc','xrd','gc','epr','sem','fig','iodo']);
function orderModuleCards(root = document){
  for (const [sel, key] of [['.home-card[data-go]', 'go'], ['[data-new-module]', 'newModule']]){
    const cards = [...root.querySelectorAll(sel)], last = cards[cards.length - 1];
    const c = cards.find(e=> e.dataset[key] === LAST_MODULE);
    if (c && last && c !== last) last.after(c);
  }
}
const MODULE_LABELS = { tauc:'UV-Vis DRS', xrd:'XRPD', gc:'GC', epr:'EPR', sem:'SEM', fig:'Custom', iodo:'Iodometry' };
// (k: an instance's key, or a module's name for the instance of it on show: K)
function getModuleState(k){
  const st = _histories[K(k)];
  return st ? st._snap() : null;
}
/* A state put in an instance, its history begun anew from it. A promise where the instance
   draws it after (XRPD: its cards one a task, v591), done once it has (v592: to v591 nothing
   said when, a caller reading the page at once found it drawn in part); else nothing. */
function restoreModuleState(k, state){
  const key = K(k), st = _histories[key];
  if (!st) return;
  let drawn;
  st._busy = true;
  try { drawn = st._restore(state); } finally { st._busy = false; }
  st.reset();
  st.commit(true); // fresh baseline (silent: a restore is not a user edit → no autosave)
  // (an instance on show drawn again a frame on; a hidden one draws as it is shown: goTab)
  if (shownKey() === key && _tabRedraw[key]) requestAnimationFrame(()=>{ const f = _tabRedraw[key]; if (f) try { f(); } catch(e){} });
  return drawn;
}
// Undo/redo stack contents: an instance's history, parked so as its tab sleeps and put
// back as it wakes (tabs.js). The history parked (park) or put back ends the marks
// of the jobs holding it (UndoStack.hold), stopped before: as a release of nothing
// written, a redo branch set aside coming back where nothing came since; a release
// after does nothing. A read alone leaves them.
function getModuleHistory(k, park){
  const st = _histories[K(k)];
  if (!st) return null;
  if (park) st._marks.slice().reverse().forEach(m=> st.release(m));
  return { states: st.states.slice(), index: st.index };
}
function setModuleHistory(k, h){
  const st = _histories[K(k)];
  if (!st || !h) return;
  st.states = h.states.slice(); st.index = h.index; st._key = null; st._ck = null; st._marks = [];
}
/* The key of a module's live state as the unsaved marker compares it, its view left out
   (contentKey; v528, to v527 the whole state's stateKey): the one a commit just took while
   its listeners run, else taken now. */
function moduleStateKey(k){
  const st = _histories[K(k)];
  if (!st) return null;
  return st._liveKey != null ? st._liveKey : contentKey(st._snap(), st._view);
}
// Whether the change a module's history last heard (a commit, an undo, a redo) moved its
// view alone: a tab never saved is no more unsaved for it (sessions.js recheckDirty).
function viewOnlyChange(k){ const st = _histories[K(k)]; return !!st && st.viewOnly; }

// Size each home card so its square icon tile spans 90% of the (common) card
// height, centered, with equal top/bottom/left insets. The tile is absolutely
// positioned (so it can't inflate the height); a few passes converge on a shared
// height H that fits the tallest description. A cap keeps it from running away
// when a narrow text column would otherwise grow unbounded.
function sizeHomeTiles(){
  const cards = [...document.querySelectorAll('.home-card')];
  if (!cards.length || cards[0].getBoundingClientRect().height <= 0) return; // hidden
  // On narrow screens a plain CSS layout (small fixed tile) is used instead — clear
  // any inline sizing so those rules apply.
  if (window.innerWidth <= 600){
    cards.forEach(c=>{
      c.style.height = ''; c.style.paddingLeft = '';
      const ic = c.querySelector('.home-card-icon');
      ic.style.left = ''; ic.style.width = ''; ic.style.height = '';
    });
    return;
  }
  const GAP = 16, CAP = 120, B = 1; // B = card border width (kept out of the insets)
  // inset from the padding box so the visible top/bottom (via centering) and left
  // gaps are equal once the 1px border is accounted for.
  const insetOf = (H, tile)=> (H - 2*B - tile) / 2;
  let H = 100;
  for (let pass=0; pass<6; pass++){
    const tile = Math.min(CAP, 0.9*H);
    const padLeft = insetOf(H, tile) + tile + GAP;
    let maxText = 0;
    cards.forEach(c=>{
      c.style.height = 'auto';
      c.style.paddingLeft = padLeft + 'px';
      maxText = Math.max(maxText, c.querySelector('.home-card-text').getBoundingClientRect().height);
    });
    H = Math.max(tile, maxText) / 0.9;
  }
  const tile = Math.min(CAP, 0.9*H), inset = insetOf(H, tile), padLeft = inset + tile + GAP;
  cards.forEach(c=>{
    c.style.height = H.toFixed(2) + 'px';
    c.style.paddingLeft = padLeft.toFixed(2) + 'px';
    const ic = c.querySelector('.home-card-icon');
    ic.style.left = inset.toFixed(2) + 'px';
    ic.style.width = tile.toFixed(2) + 'px';
    ic.style.height = tile.toFixed(2) + 'px';
  });
}
requestAnimationFrame(sizeHomeTiles);
window.addEventListener('load', sizeHomeTiles);
window.addEventListener('resize', ()=>requestAnimationFrame(sizeHomeTiles));
/* Narrow-layout switch. Side-by-side columns stack, and GC's wide strip plots fall
   back to the golden-ratio box, once the window is at most half the screen wide —
   the point where a side-by-side plot has shrunk to about half its full size. That
   threshold depends on the monitor, so it can't be a fixed media query; the class
   below carries it and style.css keys the layout rules off :root.narrow-layout.
   The 820px floor keeps phones and small windows stacked, where the window already
   fills the screen and the half-screen test never fires. */
function updateNarrowLayout(){
  const half = (screen.availWidth || screen.width || 0) / 2;
  const narrow = window.innerWidth <= 820 || (half > 0 && window.innerWidth <= half);
  document.documentElement.classList.toggle('narrow-layout', narrow);
}
updateNarrowLayout();
window.addEventListener('resize', updateNarrowLayout);
// Deep-link support: honour the initial hash and react to hash changes / back-forward
// (a section already on show is left alone: the echo of goTab's own hash would count as one
// chosen anew and give up a tab's show chosen since, tabs.js showLater)
window.addEventListener('hashchange', ()=>{
  const t = location.hash.slice(1);
  if (HASH_TABS.includes(t) && t !== _activeTab) goTab(t, true);
});
(function initHashRoute(){
  const t = location.hash.slice(1);
  if (HASH_TABS.includes(t)) goTab(t, true);
})();

/* A run's button (the Rietveld card's Refine, GC's Integrate, v578): a press within a moment
   of the last, or of the button's turning into its run's Cancel or Stop or back (`turn`, its
   owner's turnT set as its label changes), is not taken: the second click of a double click
   (up to v477 Refine's cancelled the run the first had started). A later click is. `o` holds
   the last press (pressT) and turn (turnT). */
const QUICK = 600;
function quickPress(o, turn){ const t = performance.now(); if (t - o.pressT < QUICK || (turn && t - o.turnT < QUICK)) return true; o.pressT = t; return false; }
// Its progress, a bar under the run's words (.rv-prog, the bar its child): at `frac` (0–1) of
// its width, or hidden (null).
function runProgress(wrap, frac){
  const on = frac != null;
  wrap.style.display = on ? '' : 'none';
  wrap.firstElementChild.style.width = on ? Math.max(0, Math.min(1, frac))*100 + '%' : '0%';
}

/* =========================================================
   NUMERIC INPUT VALIDATION FEEDBACK
   Values out of range are already clamped in the analysis code, but silently.
   These helpers correct the *displayed* value on blur and flash the field
   (reusing the .field-invalid red + shake animation) so the user notices.
========================================================= */
/* A value refused (ALERTS-REVIEW.md C19, v571): the field flashes and, where the rule is
   not obvious (`rule`: what it takes, a sentence), a red line under it says the rule for a
   moment; never a banner or a warning box. The line floats under the field, over what
   follows (fixed, in the page's top layer), so that nothing in its card moves; it goes as
   the field is typed in, at the next press anywhere, as a scroll moves the field (movedSince:
   v587, to v586 any scroll event, one a frame late from the field's own scroll into view too)
   or the window changes, or after 4 s. One at a time. (To v570 the flash alone.) */
let _ruleEl = null;
function dropRule(){ if (_ruleEl){ const r = _ruleEl; _ruleEl = null; r._off(); r.remove(); } }
function flashFieldInvalid(el, rule){
  el.classList.remove('field-invalid');
  void el.offsetWidth;                 // reflow so the shake animation restarts
  el.classList.add('field-invalid');
  clearTimeout(el._flashT);
  el._flashT = setTimeout(()=>el.classList.remove('field-invalid'), 450);
  dropRule();
  if (!rule || !el.isConnected) return;
  const b = el.getBoundingClientRect();
  if (!b.width) return;
  const r = _ruleEl = document.createElement('div');
  r.className = 'field-rule field-rule-float';
  r.setAttribute('role', 'alert');
  r.textContent = rule;
  document.body.appendChild(r);
  r.style.left = Math.max(4, Math.min(b.left, viewport().w - r.offsetWidth - 4)) + 'px';
  r.style.top = (b.bottom + 3) + 'px';
  // (not as the field is left: a value is refused as it is, its change coming just before)
  const gone = ()=>{ if (_ruleEl === r) dropRule(); }, t = setTimeout(gone, 4000), moved = movedSince(el), scrolled = ()=>{ if (moved()) gone(); };
  el.addEventListener('input', gone);
  window.addEventListener('pointerdown', gone, true);
  window.addEventListener('scroll', scrolled, true);
  window.addEventListener('resize', gone);
  r._off = ()=>{ clearTimeout(t); el.removeEventListener('input', gone); window.removeEventListener('pointerdown', gone, true); window.removeEventListener('scroll', scrolled, true); window.removeEventListener('resize', gone); };
}
/* The rule of a numeric field (takeNum's bounds), said under it when a value is refused:
   none where it has no bound (a number: obvious). A least bound under any number written
   (Number.MIN_VALUE: above 0) reads "above 0"; a greatest one past any typed (1e300), none. */
function numRule({ min = null, max = null, integer = false } = {}){
  const lo = min == null ? '' : min > 0 && min < 1e-300 ? 'above 0' : `at least ${min}`;
  const hi = max == null || max >= 1e100 ? '' : `at most ${max}`;
  const b = [lo, hi].filter(Boolean);
  return b.length || integer ? `${integer ? 'A whole number' : 'A number'}${b.length ? ', ' + b.join(' and ') : ''}.` : '';
}
/* ---- Numeric fields (CLAUDE.md, v619) ----
   Every field of the app that takes a number is a text box (inputmode decimal; numeric for a
   whole number), never an <input type="number">, which a browser reads by its own locale (a
   ',' typed dropped) and steps with arrows. It is read by takeNum alone, on Enter or as it is
   left, never while typed in: its text as textdata.js fieldNum reads it (either decimal mark,
   no grouping; a whole number with no mark at all), then its rules, { min, max (inclusive;
   Number.MIN_VALUE: above 0), whole, blank (an empty field taken as none, null), back (the
   text it goes back to; by default the one it had as it was taken into) }. Taken, the field
   shows the value in the app's one format (textdata.js numText: '.2' shows 0.2, '1,5' 1.5);
   refused, it flashes, its bounds said in red under it (flashFieldInvalid, numRule), and
   shows what it had again. → the value (null: a blank), or undefined (refused). To v618 each module read its
   own (parseFloat, a comma swapped for the point), and GC's standards and Iodometry's
   calibration left what was typed as it stood. */
function takeNum(el, { min = null, max = null, whole = false, blank = false, back } = {}){
  const v = fieldNum(el.value, whole);
  if (v === undefined || (v === null ? !blank : (min != null && v < min) || (max != null && v > max))){
    flashFieldInvalid(el, numRule({ min, max, integer: whole }));
    el.value = back ?? el._was ?? el.defaultValue;
    return undefined;
  }
  el.value = el._was = numText(v);
  return v;
}
// The text a numeric field has as it is taken into: what a value refused goes back to.
document.addEventListener('focusin', e=>{ const t = e.target; if (t.matches && t.matches('input[inputmode="decimal"], input[inputmode="numeric"]')) t._was = t.value; }, true);
/* A field wired so (rules: takeNum's): its change taken, the value handed to take(v); refused,
   the change goes no further, to no other listener of the field's nor of a box round it. Enter
   takes it as leaving does. */
function numField(el, rules, take){
  el.addEventListener('change', e=>{
    const v = takeNum(el, rules);
    if (v === undefined) e.stopImmediatePropagation();
    else take(v);
  });
  el.addEventListener('keydown', e=>{ if (e.key === 'Enter') el.blur(); });
}

/* =========================================================
   CUSTOM DATE-TIME FIELD  (GG/MM/AAAA hh:mm, 24h)
   Fully custom so no browser-native picker chrome appears anywhere. The field is
   made of individually focusable segments — Tab/Shift-Tab move one segment at a
   time, digits type in place, ↑/↓ increment. A calendar button opens an in-app
   modal styled like the rest of the UI.
========================================================= */
const DT_SEGS = [
  { key:'day',   len:2, min:1, max:31,   ph:'GG'   },
  { key:'month', len:2, min:1, max:12,   ph:'MM'   },
  { key:'year',  len:4, min:1900, max:2100, ph:'AAAA' },
  { key:'hour',  len:2, min:0, max:23,   ph:'hh'   },
  { key:'min',   len:2, min:0, max:59,   ph:'mm'   },
];
const DT_SEP = { day:'/', month:'/', year:' ', hour:':' }; // separator drawn after each segment
function dtDaysInMonth(y,m){ return new Date(y, m, 0).getDate(); } // m: 1-12
function createDateTimeField(initial, onChange){
  let val = { day:null, month:null, year:null, hour:null, min:null };
  const load = d => { if (d instanceof Date && !isNaN(d)) val = { day:d.getDate(), month:d.getMonth()+1, year:d.getFullYear(), hour:d.getHours(), min:d.getMinutes() }; };
  load(initial);

  const wrap = document.createElement('div');
  wrap.className = 'dt-field';
  const segEls = {};
  DT_SEGS.forEach(s=>{
    const el = document.createElement('span');
    el.className = 'dt-seg'; el.tabIndex = 0; el.dataset.seg = s.key;
    el.setAttribute('role','spinbutton'); el.setAttribute('aria-label', s.key);
    segEls[s.key] = el; wrap.appendChild(el);
    if (DT_SEP[s.key] != null){ const sep = document.createElement('span'); sep.className='dt-sep'; sep.textContent = DT_SEP[s.key]; wrap.appendChild(sep); }
  });
  const calBtn = document.createElement('button');
  calBtn.type='button'; calBtn.className='dt-cal-btn'; calBtn.tabIndex=-1; calBtn.setAttribute('aria-label','Open calendar');
  calBtn.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2.5"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="16" y1="2" x2="16" y2="6"/></svg>';
  wrap.appendChild(calBtn);

  const pad = (n,l)=>String(n).padStart(l,'0');
  function render(){
    DT_SEGS.forEach(s=>{
      const v = val[s.key], el = segEls[s.key];
      if (v==null){ el.textContent = s.ph; el.classList.add('empty'); }
      else { el.textContent = pad(v, s.len); el.classList.remove('empty'); }
    });
  }
  function currentDate(){
    if (DT_SEGS.some(s=>val[s.key]==null)) return null;
    const d = Math.min(val.day, dtDaysInMonth(val.year, val.month));
    return new Date(val.year, val.month-1, d, val.hour, val.min, 0, 0);
  }
  function emit(){ const d = currentDate(); if (d) onChange(d); }

  const idxOf = k => DT_SEGS.findIndex(s=>s.key===k);
  const moveSeg = (k, dir)=>{ const i=idxOf(k)+dir; if (i>=0 && i<DT_SEGS.length) segEls[DT_SEGS[i].key].focus(); };
  let buf = '';
  DT_SEGS.forEach(s=>{
    const el = segEls[s.key];
    el.addEventListener('focus', ()=>{ buf=''; el.classList.add('sel'); });
    el.addEventListener('blur', ()=>{ el.classList.remove('sel'); emit(); });
    el.addEventListener('keydown', e=>{
      if (e.key>='0' && e.key<='9'){
        e.preventDefault();
        buf = (buf.length>=s.len ? e.key : buf + e.key);
        let n = parseInt(buf,10);
        if (n > s.max){ n = parseInt(e.key,10); buf = e.key; }
        val[s.key] = Math.max(s.min, n); render();
        if (buf.length>=s.len || n*10 > s.max){ buf=''; moveSeg(s.key,+1); }
      } else if (e.key==='ArrowUp' || e.key==='ArrowDown'){
        e.preventDefault();
        const step = e.key==='ArrowUp' ? 1 : -1;
        let v = (val[s.key]==null) ? (step>0? s.min : s.max) : val[s.key]+step;
        if (v > s.max) v = s.min; if (v < s.min) v = s.max;
        val[s.key]=v; buf=''; render(); emit();
      } else if (e.key==='ArrowLeft'){ e.preventDefault(); moveSeg(s.key,-1); }
      else if (e.key==='ArrowRight'){ e.preventDefault(); moveSeg(s.key,+1); }
      else if (e.key==='Backspace' || e.key==='Delete'){ e.preventDefault(); val[s.key]=null; buf=''; render(); }
      // Tab falls through to the browser (moves to the next focusable segment)
      e.stopPropagation(); // keep global arrow-nav / undo shortcuts from firing
    });
  });
  calBtn.addEventListener('click', ()=>{
    calBtn.classList.add('is-on');   // stays lit accent while the modal is open
    openDateModal(currentDate() || new Date(), d=>{ load(d); render(); emit(); }, ()=> calBtn.classList.remove('is-on'));
  });

  render();
  return { el: wrap, get: currentDate, set: d=>{ load(d); render(); } };
}

// In-app modal calendar (month grid + time steppers). Calls onPick(Date) on OK.
function openDateModal(baseDate, onPick, onClose){
  const view = new Date(baseDate.getFullYear(), baseDate.getMonth(), 1);
  const sel = new Date(baseDate);
  const backdrop = document.createElement('div'); backdrop.className = 'modal-backdrop dt-modal-backdrop';
  const modal = document.createElement('div'); modal.className = 'modal-box dt-modal'; backdrop.appendChild(modal);
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const WD = ['Mo','Tu','We','Th','Fr','Sa','Su'];
  const p2 = n => String(n).padStart(2,'0');
  function build(){
    const y=view.getFullYear(), m=view.getMonth();
    let cells='';
    const startDow = (new Date(y,m,1).getDay()+6)%7;      // 0 = Monday
    const dim = dtDaysInMonth(y, m+1);
    const today = new Date();
    for (let i=0;i<startDow;i++) cells += '<span class="dt-day empty"></span>';
    for (let d=1; d<=dim; d++){
      const isSel = sel.getFullYear()===y && sel.getMonth()===m && sel.getDate()===d;
      const isToday = today.getFullYear()===y && today.getMonth()===m && today.getDate()===d;
      cells += `<button type="button" class="dt-day${isSel?' sel':''}${isToday?' today':''}" data-day="${d}">${d}</button>`;
    }
    modal.innerHTML = `
      <div class="dt-modal-head">
        <button type="button" class="dt-nav" data-nav="-1" aria-label="Previous month">&#8249;</button>
        <span class="dt-title">${MONTHS[m]} ${y}</span>
        <button type="button" class="dt-nav" data-nav="1" aria-label="Next month">&#8250;</button>
      </div>
      <div class="dt-grid dt-week">${WD.map(d=>`<span class="dt-wd">${d}</span>`).join('')}</div>
      <div class="dt-grid dt-days">${cells}</div>
      <div class="dt-time">
        <span class="dt-time-lbl">Time</span>
        <span class="dt-time-field"><button type="button" class="dt-step" data-t="h" data-d="1">&#9650;</button><b>${p2(sel.getHours())}</b><button type="button" class="dt-step" data-t="h" data-d="-1">&#9660;</button></span>
        <b class="dt-colon">:</b>
        <span class="dt-time-field"><button type="button" class="dt-step" data-t="m" data-d="1">&#9650;</button><b>${p2(sel.getMinutes())}</b><button type="button" class="dt-step" data-t="m" data-d="-1">&#9660;</button></span>
      </div>
      <div class="dt-modal-foot"><button type="button" class="btn dt-cancel">Cancel</button><button type="button" class="btn primary dt-ok">OK</button></div>`;
  }
  function close(){ document.removeEventListener('keydown', onKey); backdrop.remove(); if (onClose) onClose(); }
  function onKey(e){ if (e.key==='Escape') close(); }
  build();
  modal.addEventListener('click', e=>{
    const nav = e.target.closest('.dt-nav');
    if (nav){ view.setMonth(view.getMonth() + (+nav.dataset.nav)); build(); return; }
    const day = e.target.closest('.dt-day');
    if (day && !day.classList.contains('empty')){ sel.setFullYear(view.getFullYear(), view.getMonth(), +day.dataset.day); build(); return; }
    const step = e.target.closest('.dt-step');
    if (step){ const d=+step.dataset.d;
      if (step.dataset.t==='h') sel.setHours((sel.getHours()+d+24)%24);
      else sel.setMinutes((sel.getMinutes()+d+60)%60);
      build(); return; }
    if (e.target.closest('.dt-cancel')){ close(); return; }
    if (e.target.closest('.dt-ok')){ onPick(new Date(sel)); close(); }
  });
  backdrop.addEventListener('click', e=>{ if (e.target===backdrop) close(); });
  document.addEventListener('keydown', onKey);
  document.body.appendChild(backdrop);
}

/* =========================================================
   CONFIRM BANNER (in-site, non-native)
========================================================= */
// In-site replacement for window.confirm(): a top-centered banner reusing the
// PWA-toast styling. Returns a Promise<boolean> (true = confirmed).
// Only one banner is shown at a time; a second call cancels the first.
let _confirmBannerEl = null, _confirmBannerCancel = null;
// Two-button banner by default: resolves true (confirm) / false (cancel or X).
// Passing altLabel adds a middle secondary button and turns it three-way, resolving
// 'alt' when that button is clicked (e.g. Save / Don't save / Cancel).
function confirmBanner(message, confirmLabel, altLabel){
  return new Promise(resolve=>{
    // The banner this one replaces answers "no" and goes. To v483 it was only removed:
    // its question never settled and its Escape listener stayed on the document.
    if (_confirmBannerCancel) _confirmBannerCancel();
    const t = document.createElement('div');
    t.className = 'pwa-toast pwa-confirm';
    t.setAttribute('role', 'alertdialog');
    t.setAttribute('aria-live', 'assertive');
    const msg = document.createElement('span'); msg.textContent = message;
    const ok = document.createElement('button');
    ok.type = 'button'; ok.className = 'btn primary';
    ok.textContent = confirmLabel || 'Remove';
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'pwa-toast-x'; x.setAttribute('aria-label', 'Cancel');
    x.innerHTML = X_SVG(15);   // the same X the file list uses
    t.appendChild(msg);
    let alt = null;
    if (altLabel){
      alt = document.createElement('button');
      alt.type = 'button'; alt.className = 'btn';
      alt.textContent = altLabel;
      t.appendChild(alt);
    }
    t.appendChild(ok); t.appendChild(x);
    document.body.appendChild(t);
    _confirmBannerEl = t;
    requestAnimationFrame(()=> t.classList.add('show'));
    const done = (val, now)=>{
      if (_confirmBannerEl !== t) return;   // already answered
      _confirmBannerEl = null; _confirmBannerCancel = null;
      document.removeEventListener('keydown', onKey);
      if (now) t.remove();
      else { t.classList.remove('show'); setTimeout(()=> t.remove(), 200); }
      resolve(val);
    };
    _confirmBannerCancel = ()=> done(false, true);
    const onKey = e=>{ if (e.key === 'Escape') done(false); };
    ok.addEventListener('click', ()=> done(true));
    if (alt) alt.addEventListener('click', ()=> done('alt'));
    x.addEventListener('click', ()=> done(false));
    document.addEventListener('keydown', onKey);
  });
}
/* confirmBanner's question in a window at the centre of the screen, over the page (the
   app's modal, .modal-backdrop and .modal-box), for one that is not to be missed: the
   same answers, true (the primary), 'alt' (the middle button, with altLabel) or false (×,
   Escape, a click beside the box). The primary has the focus; Tab goes round the window's
   buttons only; Escape is its own (a window under it, the XRPD standard's, does not close
   on it). The focus goes back where it was (o.back, else where it was when it opened)
   before the answer is given. One at a time: a new one answers the last false, as a new
   banner does. o.title: a heading over the message. Text only, never markup. */
let _confirmModalCancel = null, _confirmModalN = 0;
function confirmModal(message, confirmLabel, altLabel, o = {}){
  return new Promise(resolve=>{
    if (_confirmModalCancel) _confirmModalCancel();
    const back = o.back || document.activeElement, id = 'dtConfirm' + (++_confirmModalN);
    const bd = document.createElement('div');
    bd.className = 'modal-backdrop confirm-modal';
    const box = document.createElement('div');
    box.className = 'modal-box confirm-box';
    box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-modal', 'true');
    const head = document.createElement('div'); head.className = 'confirm-head';
    if (o.title){
      const h = document.createElement('h3'); h.className = 'txt-head'; h.id = id + 'T'; h.textContent = o.title;
      head.appendChild(h);
    }
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'an-ic confirm-x'; x.title = 'Cancel'; x.setAttribute('aria-label', 'Cancel');
    x.innerHTML = X_SVG(15);
    head.appendChild(x);
    const msg = document.createElement('p'); msg.className = 'confirm-msg'; msg.id = id + 'M'; msg.textContent = message;
    box.setAttribute('aria-labelledby', o.title ? id + 'T' : id + 'M');
    box.setAttribute('aria-describedby', id + 'M');
    const btns = document.createElement('div'); btns.className = 'confirm-btns';
    let alt = null;
    if (altLabel){ alt = document.createElement('button'); alt.type = 'button'; alt.className = 'btn'; alt.textContent = altLabel; btns.appendChild(alt); }
    const ok = document.createElement('button');
    ok.type = 'button'; ok.className = 'btn primary'; ok.textContent = confirmLabel || 'OK';
    btns.appendChild(ok);
    box.append(head, msg, btns); bd.appendChild(box);
    const keys = [x, alt, ok].filter(Boolean);
    const done = val =>{
      if (_confirmModalCancel !== cancel) return;   // already answered
      _confirmModalCancel = null;
      document.removeEventListener('keydown', onKey, true);
      bd.remove();
      if (back && back.isConnected && back.focus) back.focus({ preventScroll: true });
      resolve(val);
    };
    const cancel = ()=> done(false);
    // (capture, and stopped there: the standard's window, under it, closes on its own Escape)
    const onKey = e=>{
      if (e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); done(false); return; }
      if (e.key !== 'Tab') return;
      const i = keys.indexOf(document.activeElement), n = keys.length;
      e.preventDefault();
      keys[i < 0 ? (e.shiftKey ? n - 1 : 0) : (i + (e.shiftKey ? n - 1 : 1)) % n].focus();
    };
    // (a press on the box let go beside it, a text selected, is no click beside it)
    let downOut = false;
    bd.addEventListener('mousedown', e=>{ downOut = e.target === bd; });
    bd.addEventListener('click', e=>{ if (e.target === bd && downOut) done(false); });
    ok.addEventListener('click', ()=> done(true));
    if (alt) alt.addEventListener('click', ()=> done('alt'));
    x.addEventListener('click', cancel);
    _confirmModalCancel = cancel;
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(bd);
    ok.focus({ preventScroll: true });
  });
}

/* =========================================================
   ALERT HELPERS
========================================================= */
/* ---- The alerts about files (v567, ALERTS-REVIEW.md R4) ----
   One box a kind under the drop zone that took the files, in the order error, warning,
   info, each with its header, the same in every module (to v566 each module its own:
   "Invalid file(s):", "Already loaded file(s):", "Loaded, with a caveat:"…):
     bad     a file not loaded, with why (fileLine)
     check   a file loaded whose reading may be wrong or incomplete, to check
     opened  a project opened whose files changed or were left out, to check
     read    how a file was read, the normal case's choices: nothing to do
     dup     a file already loaded, not loaded again: its name, a full stop given here
   `lines` are markup (the callers escape what they put in them, esc), or items (alerts.js
   groupedLines: a file each, grouped by their issue; v643); `dismissAction` as alertHtml's.
   Nothing to say, ''. A line of them, plain text: alerts.js fileLine. */
const FILE_ALERT = { bad: ['bad', 'Not loaded:'], check: ['warn', 'Loaded, to check:'], opened: ['warn', 'Opened, to check:'],
  read: ['info', 'How these files were read:'], dup: ['info', 'Already loaded, not loaded again:'] };
// (the files already loaded: their names, escaped, an item each, the box's header their issue)
const dupItem = name =>({ line: name + '.', issue: '', item: name });
const fileAlertHtml = (what, lines, dismissAction)=> lines.length ? alertHtml(FILE_ALERT[what][0], FILE_ALERT[what][1], what === 'dup' ? lines.map(dupItem) : lines, dismissAction) : '';
/* The boxes of what the reading of the files said, worked out from the files in the list
   (v572, R3: alerts.js notes, those with a file not marked seen), in the order warning (to
   check, then a project opened), info: `act(what)` the data-action of each box's ×, which
   marks its files (alerts.js markSeen); `more[what]`, lines of a box after its notes (what a
   project opened left out, which is no file in the list); `lead[what]`, before them (what a
   drop on XRPD's standard's window said of the drop, v574: to v573 after its file's notes). */
const notesHtml = (notes, act, more = {}, lead = {})=> ['check', 'opened', 'read'].map(w=> fileAlertHtml(w, [...(lead[w] || []), ...notesFor(notes, w), ...(more[w] || [])], act(w))).join('');
/* A file dropped whose bytes cannot be read: gone from the disk since it was chosen,
   moved, or no permission (the browser's NotFoundError or NotReadableError). To v566 DRS,
   GC, Custom, SEM and Iodometry stopped the drop there with no word, XRPD and EPR said the
   browser's own message. */
const NOT_READ = 'could not be read from the disk (moved, deleted or not accessible)';
// A file's bytes, or null when they cannot be read (NOT_READ).
async function bytesOf(file){
  try { return new Uint8Array(await file.arrayBuffer()); } catch(e){ return null; }
}
/* One alert of a kind: 'bad' (an error, ✕), 'warn' (a warning, ⚠) or 'info' (v539: what
   is worth knowing and needs no check, a circled i, in azure), its header and its lines
   (markup, or items: alerts.js groupedLines, v643, its box the button's action, else its
   header), dismissed by its button: `dismissAction`, a data-action value the owning tab's
   delegated click listener handles, or none, the box removed (the delegated listener under
   this function: no inline handler, which the page's Content-Security-Policy would refuse). The
   same box, place and behaviour for every kind; only the icon and the colours differ
   (style.css .alert.<kind>). */
// (each kind's icon: alerts.js ALERT_ICON, the compact boxes' module too, v571)
function alertHtml(kind, header, lines, dismissAction){
  const x = dismissAction
    ? `<button class="alert-dismiss close-x" data-action="${dismissAction}" title="Dismiss">${X_SVG(15)}</button>`
    : `<button class="alert-dismiss close-x" data-dismiss-alert title="Dismiss">${X_SVG(15)}</button>`;
  return `<div class="alert ${kind}">${ALERT_ICON[kind]}${linesHtml([header, ...lines], dismissAction || header)}${x}</div>`;
}
document.addEventListener('click', e=>{
  const b = e.target.closest && e.target.closest('[data-dismiss-alert]');
  if (b){ const a = b.closest('.alert'); if (a) a.remove(); }
});
// A group of a box's lines opened or closed (alerts.js groupedLines, v643): so, as its box is
// drawn anew. (The event does not bubble: taken on its way down.)
document.addEventListener('toggle', e=>{
  const d = e.target;
  if (d.matches && d.matches('details.alert-group')) groupToggled(d.dataset.group, d.open);
}, true);

function nextColor(existingFiles){
  const used = new Set(existingFiles.map(f=>f.color));
  for (let i=0; i<COLORS.length*2; i++){ const c=colorOf(i); if (!used.has(c)) return c; }
  return colorOf(existingFiles.length);
}

/* ---- A row paged by arrows ----
   A row wider than its box, an arrow at each end outside it (SEM's groups of images; the tab
   bar, v641): an arrow only where there is more to see that way, checked as the row scrolls
   and as the window is resized (pageArrows); a click turns a page, the row sliding by what it
   shows, landing on an item's start: of those that way, the one nearest a whole box on
   (turnPage; what SEM's scroll snap made of a slide by its box, v641: no snap needed). A finger
   can still swipe it. */
export function pageArrows(row, prev, next){
  const more = row.scrollWidth - row.clientWidth;
  prev.hidden = !(more > 1 && row.scrollLeft > 1);
  next.hidden = !(more > 1 && row.scrollLeft < more - 1);
}
export function turnPage(row, dir){
  const at = row.scrollLeft, want = at + dir*row.clientWidth, max = row.scrollWidth - row.clientWidth;
  const o = row.getBoundingClientRect().left + row.clientLeft - at;
  let to = null;
  for (const el of row.children){
    const s = Math.min(Math.max(el.getBoundingClientRect().left - o, 0), max);
    if (dir*(s - at) > 1 && (to === null || Math.abs(s - want) < Math.abs(to - want))) to = s;
  }
  if (to !== null) row.scrollTo({ left: to, behavior: 'smooth' });
}

/* ---- Tilted category names under a bar chart ----
   Every name hangs down-left from its tick and turns about the middle of its last
   letter (Plot's tilted tick labels). On the page no name measures more than
   BAR_NAME_MAX px: a longer one is cut in the middle (start…end) so both ends stay
   readable, each name on its own and only where it has to be. */
const BAR_NAME_MAX = 80;
const TILT_MIN = 30, TILT_MAX = 60, TILT_STEP = 5;

// `text` as it is, or cut in the middle until it measures at most `maxW` px.
function cutToWidth(mctx, text, maxW){
  if (mctx.measureText(text).width <= maxW) return text;
  for (let keep = text.length - 1; keep >= 2; keep--){
    const front = Math.ceil(keep / 2), back = keep - front;
    const cut = text.slice(0, front) + '…' + text.slice(text.length - back);
    if (mctx.measureText(cut).width <= maxW) return cut;
  }
  return text.slice(0, 1) + '…';
}

/* Whether names `ws` px long, on ticks at `qs` px (ascending), tilted by `rot` degrees,
   stay within [lo, hi] (unless `sides` is false) and clear of one another. A name is a
   band `h` thick along its line: down-left it reaches w·cos + h/2·sin past its tick,
   rightwards h/2·sin. Two bands overlap when they lie under h apart (d·sin, d the
   ticks' distance) and the later name reaches back past the earlier's tick (w > d·cos).
   A width of 0 is a name not drawn. */
function tiltFits(ws, qs, lo, hi, h, rot, sides = true){
  const r = rot * Math.PI / 180, sn = Math.sin(r), cs = Math.cos(r);
  for (let i = 0; i < qs.length; i++){
    if (!ws[i]) continue;
    if (sides && (qs[i] - ws[i] * cs - h / 2 * sn < lo - 0.5 || qs[i] + h / 2 * sn > hi + 0.5)) return false;
    for (let j = i + 1; j < qs.length; j++){
      if (!ws[j]) continue;
      const d = qs[j] - qs[i];
      if (d * sn < h && ws[j] > d * cs) return false;
    }
  }
  return true;
}
// The least tilt from TILT_MIN to TILT_MAX degrees, in 5° steps, that tiltFits; null if none.
function tiltFor(ws, qs, lo, hi, h){
  for (let rot = TILT_MIN; rot <= TILT_MAX; rot += TILT_STEP) if (tiltFits(ws, qs, lo, hi, h, rot)) return rot;
  return null;
}

/* The names under a page bar chart of n categories, standing at x = 1..n of a range
   fixed at [0, n+1] over a plot `plotW` px wide that starts `ml` px in. Each is kept
   whole up to BAR_NAME_MAX, then all are tilted by the least angle (30–60°) that keeps
   them between the plot's sides and apart. If no angle does, the first that keeps them
   apart going down from 60° to 30° is taken (60° if none), the steep end first so that
   as little as possible has to go, and only the names that would still cross the left
   side are cut back to it. `shown[k]` false is a category with no bar, whose name is not
   drawn. Returns { rot, labels, sin }. */
function barNames(mctx, names, plotW, ml, shown){
  const n = names.length, h = 12;   // a 10 px line
  const qs = names.map((_, k)=> ml + (k + 1) * plotW / (n + 1));
  let labels = names.map(t=> cutToWidth(mctx, t, BAR_NAME_MAX));
  const ws = ()=> labels.map((t, k)=> (!shown || shown[k]) ? mctx.measureText(t).width : 0);
  let rot = tiltFor(ws(), qs, ml, ml + plotW, h);
  if (rot == null){
    rot = TILT_MAX;
    for (let r = TILT_MAX; r >= TILT_MIN; r -= TILT_STEP) if (tiltFits(ws(), qs, ml, ml + plotW, h, r, false)){ rot = r; break; }
    const r = rot * Math.PI / 180;
    labels = labels.map((t, k)=> cutToWidth(mctx, t, Math.max(0, (qs[k] - ml - h / 2 * Math.sin(r)) / Math.cos(r))));
  }
  return { rot, labels, sin: Math.sin(rot * Math.PI / 180) };
}

/* The y-range a bar chart needs so that no value label runs up under the series chips
   laid on its data area, top right (GC's gases, Tauc's Eg methods). Only the bars
   standing under the chips count, so a chart whose bars keep clear of them is drawn
   exactly as without. `bars` are {x, dx, top, w}: category x, pixel offset in the
   slot, top of the bar (error included) and length of its vertical label, in px; `g`
   is the chart's geometry {W, ml, mr, mTop, plotH, gap, x0, x1}. 0 if none needs it. */
function barChipYmax(chips, svg, bars, g){
  if (!chips || !chips.offsetWidth) return 0;
  const s = svg.getBoundingClientRect(), c = chips.getBoundingClientRect();
  const left = c.left - s.left, below = c.bottom - s.top + 4;   // the chips' box, in the svg's px
  const px = x => g.ml + (x - g.x0) / (g.x1 - g.x0) * (g.W - g.ml - g.mr);
  let ymax = 0;
  for (const b of bars){
    if (px(b.x) + (b.dx || 0) + 6 < left) continue;             // a vertical label is ~12 px across
    // Its top, at mTop + plotH·(1 − top/ymax) − gap − w, has to end below the chips.
    const room = g.mTop + g.plotH - g.gap - b.w - below;
    if (room > 0) ymax = Math.max(ymax, b.top * g.plotH / room);
  }
  return ymax;
}

/* =========================================================
   COLLAPSIBLE INSTRUCTIONS
   Each .instr-block is toggled by a small info icon placed next to the card's
   title. Each starts collapsed as the page loads; a tab woken or reloaded opens again
   those it showed (shownOf, shownAgain).
========================================================= */
(function initInstrCollapse(){
  const INFO_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="11" x2="12" y2="16"/><circle cx="12" cy="7.5" r="0.6" fill="currentColor" stroke="none"/></svg>';
  // The project bar's technique panel is an .instr-block too, but it has its own
  // toggle (the bar's info button) — skip it here.
  document.querySelectorAll('.instr-block:not(.pbar-info-panel)').forEach((block, i)=>{
    // Attach the toggle to the nearest preceding heading; fall back to inline.
    // The heading may be wrapped (e.g. in a .section-head flex row), so also
    // look for a heading nested inside a preceding sibling.
    let heading = null, prev = block.previousElementSibling;
    while (prev){
      if (/^H[1-3]$/.test(prev.tagName)){ heading = prev; break; }
      const inner = prev.querySelector && prev.querySelector('h1,h2,h3');
      if (inner){ heading = inner; break; }
      prev = prev.previousElementSibling;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'instr-info';
    btn.setAttribute('aria-label', 'Toggle instructions');
    btn.innerHTML = INFO_SVG;
    // (the button and its block marked alike: an instance's section is a copy of the page's,
    // these with it, and the one click handler below finds the block in the copy)
    btn.dataset.instr = block.dataset.instr = String(i);
    if (heading) heading.appendChild(btn);
    else block.parentNode.insertBefore(btn, block);
    // (closed as the page loads; a tab's own shown again as it wakes or is reloaded: shownAgain)
    block.style.display = 'none';
    btn.setAttribute('aria-expanded', 'false');
  });
  document.addEventListener('click', e=>{
    const btn = e.target.closest && e.target.closest('.instr-info[data-instr]');
    if (!btn) return;
    const box = btn.closest('section, .modal-backdrop') || document;
    const block = box.querySelector('.instr-block[data-instr="' + btn.dataset.instr + '"]');
    if (!block) return;
    const open = block.style.display === 'none';
    block.style.display = open ? '' : 'none';
    btn.classList.toggle('is-on', open); // highlighted while instructions are shown
    btn.setAttribute('aria-expanded', String(open));
  });
})();

// Normalise the nav icons once they can be measured (and again after full load, in
// case the webfont/layout shifted the boxes).
normalizeNavIcons();
window.addEventListener('load', normalizeNavIcons);

export {
  colorOf, esc, stateKey, bytesKey, moduleStateKey, viewOnlyChange, registerBusy, moduleBusy, stopModule, colorPickerUI, CP_PALETTES, palettePickerUI, settings, fmtNum, fmtData, csvNum, csvLine, saveBlob, downloadBytes,
  X_SVG, DL_SVG, setupDropzone, renderUnifiedFileList, dropGap, includedOf, setIncluded, removeFileAt, moveFileTo, linspace, interpLinear, movingAverage, gradientArr, cumtrapz, meanArr, stdArr, boxStats,
  maxArr, minArr, NORM_OPTIONS, normOf, fitLinear, tinv, goTab, shownSection, dropHash, setTabLoaded, moduleHasData, registerHistory, alertHtml, boxHtml, fileAlertHtml, fileLine, notesHtml, NOT_READ, bytesOf, nextColor, MODULES, MODULE_LABELS, getModuleState, restoreModuleState,
  getModuleHistory, setModuleHistory, onSectionChange, registerTabRedraw, redrawAll, registerCsvExport, runCsvExport, makeCsvButton, fitCsvIcons, fitPlotIcons, applyTheme, takeNum, numField, quickPress, runProgress,
  createDateTimeField, flashFieldInvalid, tiltFits, barNames, barChipYmax, confirmBanner, confirmModal, normalizeProjIcons, refreshProjBar, saveSettings, registerModule,
  makeInstance, attachInstance, detachInstance, dropKey, withState, onAnyChange, onBytesBack, takeBack, onBusyChange, busyChanged, shownOf, showAgain, zoomAgain, keeper, kept, objId, exactKey, dropsBytes, asleep, vacate,
  fixed, isColor, customLast, orderModuleCards
};
