/* =========================================================
   XRPD — a card's settings window (v608, out of the Rietveld card's): a window over the page
   from the card's Settings… button, its box's markup given (a .modal-box with a [data-done]
   button). The button opens and closes it, marked while it is open; Done, Escape and a click
   beside it close it; the focus goes into its box as it opens and back on the button as it
   closes, when it was in the box. The Rietveld card's (what Refine refines, its window) and
   the Scherrer card's (its window, K and λ).
========================================================= */

/* setModal({ layer, html, button, signal, onOpen }) → { el, isOpen(), open(), close() }:
   layer, the instance's layer it goes in; html, its box; button, the card's Settings…;
   signal, the card's listeners' (off as it goes); onOpen, what the card draws in it as it
   opens. Escape is heard first (capture) and stopped there: a window under this one (the
   standard's) closes on its own. */
export function setModal({ layer, html, button, signal, onOpen }){
  const el = document.createElement('div');
  el.className = 'modal-backdrop';
  el.style.display = 'none';
  el.innerHTML = html;
  layer.appendChild(el);
  const isOpen = ()=> el.style.display === 'flex';
  const onKey = e =>{ if (e.key === 'Escape' && el.isConnected){ e.stopPropagation(); close(); } };
  function open(){
    if (isOpen()) return;
    el.style.display = 'flex'; button.classList.add('is-on');
    if (onOpen) onOpen();
    document.addEventListener('keydown', onKey, { capture: true, signal });
    el.querySelector('.modal-box').focus();
  }
  function close(){
    if (!isOpen()) return;
    const inBox = el.contains(document.activeElement);
    el.style.display = 'none'; button.classList.remove('is-on');
    document.removeEventListener('keydown', onKey, true);
    if (inBox && !button.disabled) button.focus();
  }
  el.addEventListener('click', e=>{ if (e.target === el) close(); }, { signal });
  el.querySelector('[data-done]').addEventListener('click', close, { signal });
  button.addEventListener('click', ()=> isOpen() ? close() : open(), { signal });
  return { el, isOpen, open, close };
}
