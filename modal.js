/* =========================================================
   A WINDOW OVER THE PAGE (v631, out of v630's Import Options, importopts.js): the Import
   Options window's and GC's Integration Options window's (gc-opts.js). Its box's markup (winHtml,
   no page: tests read it in Node) and its wiring (modalWindow): Done, ×, Escape and a click beside
   it close it; the focus goes back where it was as it closes; Tab and Shift+Tab go round its
   controls; Enter in a text field takes it as leaving it does.
========================================================= */

/* The box: its head (the title, what it is of, ×), what it is for (`intro`, markup), its body
   (markup), Done at its foot. u = { esc, X_SVG } (utils.js's); `cls` its own classes. */
export const winHtml = ({ cls, title, sub, intro, body }, u)=> `<div class="modal-box dt-win ${cls}" role="dialog" aria-modal="true" aria-label="${u.esc(`${title}: ${sub}`)}" tabindex="-1">
      <div class="confirm-head"><h3 class="txt-head">${u.esc(title)} <span class="txt-meta">${u.esc(sub)}</span></h3><button type="button" class="an-ic confirm-x" data-done aria-label="Close" title="Close">${u.X_SVG(14)}</button></div>
      <p class="txt-meta dt-win-intro">${intro}</p>${body}
      <div class="dt-modal-foot"><button type="button" class="btn primary" data-done>Done</button></div>
    </div>`;

const FOCUSABLE = 'button, select, input, textarea, a[href], [tabindex]:not([tabindex="-1"])';
/* modalWindow({ layer, cls, html, button, keep }) → { el, box, isOpen(), open(), close() }:
   layer, the instance's layer it goes in; cls, its backdrop's class; html, its box (winHtml's);
   button, what opens it (the focus goes back to it as it closes, where what had it is gone);
   keep(e), a key event Escape is left to (a field that takes it back, a menu over the window).
   open() shows it (→ false where it was open already), over every other of its layer (v635: XRPD's
   Import Options from a standard's window); the caller paints and focuses it. Escape is heard
   first (capture) and stopped: a window under it stays. */
export function modalWindow({ layer, cls, html, button, keep }){
  const el = document.createElement('div');
  el.className = 'modal-backdrop ' + cls;
  el.style.display = 'none';
  el.innerHTML = html;
  layer.appendChild(el);
  const box = el.querySelector('.modal-box');
  let from = null;
  const isOpen = ()=> el.style.display === 'flex';
  const onKey = e =>{
    if (e.key === 'Escape' && keep && keep(e)) return;
    if (e.key === 'Escape'){ e.preventDefault(); e.stopPropagation(); close(); return; }
    if (e.key !== 'Tab') return;
    const fs = [...box.querySelectorAll(FOCUSABLE)].filter(x=> !x.disabled && x.offsetParent !== null);
    if (!fs.length) return;
    const i = fs.indexOf(document.activeElement);
    if (i < 0 || (e.shiftKey ? i === 0 : i === fs.length - 1)){ e.preventDefault(); fs[e.shiftKey ? fs.length - 1 : 0].focus(); }
  };
  function open(){
    if (isOpen()) return false;
    from = document.activeElement;
    layer.appendChild(el);
    el.style.display = 'flex';
    document.addEventListener('keydown', onKey, true);
    return true;
  }
  function close(){
    if (!isOpen()) return;
    el.style.display = 'none';
    document.removeEventListener('keydown', onKey, true);
    const back = from && from.isConnected ? from : button;
    from = null;
    if (back && back.focus) back.focus();
  }
  box.addEventListener('keydown', e=>{ if (e.key === 'Enter' && e.target.matches('input[type="text"]')){ e.preventDefault(); e.target.blur(); } });
  // (a press on the box let go beside it, a text selected, is no click beside it)
  let downOut = false;
  el.addEventListener('mousedown', e=>{ downOut = e.target === el; });
  el.addEventListener('click', e=>{ if ((e.target === el && downOut) || e.target.closest('[data-done]')) close(); });
  return { el, box, isOpen, open, close };
}
