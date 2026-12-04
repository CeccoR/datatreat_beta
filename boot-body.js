/* Run at the end of <body>, before the modules. A file of its own, not an inline script:
   the page's Content-Security-Policy runs scripts from the app's own files only. */

/* The section in the URL hash shown before the first paint, so a reload lands there
   instead of flashing Home first. Only the fixed sections are addressable; module
   sections are reached through an open project tab. */
(function(){
  try {
    var t = location.hash.slice(1);
    if (['home','projects','settings'].indexOf(t) < 0) return;
    var sec = document.getElementById('tab-'+t);
    var btn = document.querySelector('#nav button[data-tab="'+t+'"]');
    if (sec && btn){
      document.querySelectorAll('.tab.active').forEach(function(e){ e.classList.remove('active'); });
      document.querySelectorAll('#nav button.is-on').forEach(function(e){ e.classList.remove('is-on'); e.setAttribute('aria-selected','false'); });
      sec.classList.add('active'); btn.classList.add('is-on'); btn.setAttribute('aria-selected','true');
    }
  } catch(e){}
})();

/* Tabs to restore (tabs.js keeps RESTORE_KEY as its bar changes): the page starts under the
   module loader, the header on show, Home not on show nor marked (v614: to v613 Home was revealed
   as the page loaded, seconds before the tab on show where the version check or the records took
   them). The restore takes it over (tabs.js restored): the tab on show comes under it, or the
   section of the address (Home, Projects, Settings) at once. Never more than 6 s: Home then, as
   to v613. With none (a first visit, every tab closed), Home as ever, no loader. */
(function(){
  var on = false;
  try { on = localStorage.getItem('datatreat-restore') === '1'; } catch(e){}
  if (!on) return;
  var el = document.createElement('div'), bar = document.getElementById('topbar');
  var home = document.querySelector('#nav button[data-tab="home"]');
  var mark = function(v){ home.classList.toggle('is-on', v); home.setAttribute('aria-selected', v ? 'true' : 'false'); };
  el.className = 'module-loader show';
  el.setAttribute('data-boot', '');
  el.innerHTML = '<div class="module-loader-spin"></div>';
  document.body.appendChild(el);
  el.style.top = (bar ? Math.max(0, Math.round(bar.getBoundingClientRect().bottom)) : 0) + 'px';
  if (home && ['home','projects','settings'].indexOf(location.hash.slice(1)) < 0) mark(false);
  document.documentElement.classList.remove('app-booting');
  setTimeout(function(){
    if (!el.hasAttribute('data-boot')) return;
    el.removeAttribute('data-boot'); el.classList.remove('show');
    if (home && !document.querySelector('#nav button.is-on')) mark(true);
  }, 6000);
})();

/* The service worker, for offline / installable use (secure contexts only), and the
   prompt shown when a new version of it is ready. */
function showPwaUpdate(worker){
  const t = document.getElementById('pwaUpdateToast');
  if (!t || t.classList.contains('show')) return;
  t.classList.add('show');
  document.getElementById('pwaUpdateBtn').onclick = () => {
    worker.postMessage('SKIP_WAITING');   // activate the waiting SW → controllerchange → reload
    t.classList.remove('show');
  };
  document.getElementById('pwaUpdateDismiss').onclick = () => t.classList.remove('show');
}
// (a worker being installed: the prompt once it is installed, where it is an update)
function watchInstall(nw){
  nw.addEventListener('statechange', () => {
    // "installed" + an existing controller ⇒ this is an update, not first install
    if (nw.state === 'installed' && navigator.serviceWorker.controller) showPwaUpdate(nw);
  });
}
/* The app's version checked first, as a window opens or is reloaded (v599: to v598 a few seconds
   after the load, the worker registered on the window's load event, its update the browser's own
   check then): before the app reads or writes any record (db.js waits for dtFresh), a newer version
   of its worker asked for (reg.update) and, ready (installed, or waiting from before), taken and the
   page reloaded into it at once (controllerchange, below), nothing written by this one; but where
   another window of the app is open (Web Locks: db.js's, of the same name), which would reload with
   it: the prompt then, as ever. No more than 3 s held (a slow network: the update goes on, its prompt
   after); offline, or with no worker (a first visit, served by the network), at once. dtFreshMs: the
   time it took. Never asked again while the page is open: no polling. */
window.dtFresh = (function(){
  const sw = navigator.serviceWorker, t0 = performance.now();
  if (!sw || !sw.controller) return Promise.resolve();
  let taking = false, late = false;
  const alone = () => navigator.locks && navigator.locks.query
    ? navigator.locks.query().then(q => !(q.held || []).some(l => (l.name || '').indexOf('datatreat-window ') === 0), () => true) : Promise.resolve(true);
  const ready = w => w.state === 'installed' ? Promise.resolve(true) : new Promise(ok => {
    w.addEventListener('statechange', () => { if (w.state === 'installed') ok(true); else if (w.state === 'redundant') ok(false); });
  });
  const check = sw.getRegistration().then(reg => {
    if (!reg) return;
    return (reg.waiting ? Promise.resolve() : reg.update().catch(() => {})).then(() => {
      const w = reg.waiting || reg.installing;
      if (!w) return;
      return ready(w).then(ok => ok ? alone() : false).then(ok => {
        if (!ok || late) return;   // (past the 3 s: the prompt, below)
        taking = true;
        w.postMessage('SKIP_WAITING');   // → controllerchange → the page reloaded, this one held meanwhile
        return new Promise(() => {});
      });
    });
  }).catch(() => {});
  const cap = new Promise(r => setTimeout(r, 3000)).then(() => { if (taking) return new Promise(() => {}); late = true; });
  return Promise.race([check, cap]).then(() => { window.dtFreshMs = performance.now() - t0; });
})();
if ('serviceWorker' in navigator) {
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return; reloading = true; location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then(reg => {
      // Already-waiting worker (update downloaded on a previous visit, or by the check above
      // past its 3 s), or one being installed by it
      if (reg.waiting && navigator.serviceWorker.controller) showPwaUpdate(reg.waiting);
      else if (reg.installing) watchInstall(reg.installing);
      reg.addEventListener('updatefound', () => { if (reg.installing) watchInstall(reg.installing); });
    }).catch(() => {});
  });
}
