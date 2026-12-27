/* =========================================================
   OPEN PROJECT TABS
   The nav shows Home, a separator, then one tab per OPEN PROJECT — Chrome/MATLAB
   style. A tab is a project, and its technique is just the page it shows, so any
   number of projects can be open at once, several on the same technique.

   Every module is made per tab (utils.js registerModule, v518): each tab awake has an
   instance of its own — its elements, state, undo history and view — so its tabs are
   independent and live in one page: a switch only takes one instance's section out of
   the page and puts another's in (its ids then the page's), and a job going on in a tab
   left (a refinement) goes on there, hidden. A tab not on show for settings.sleepMin
   minutes SLEEPS: its instance is let go, its state and its whole undo history parked
   in the tab, the tab staying in the bar; shown again it WAKES, a new instance made of
   what was parked. Till then a tab hidden stays as it was left. A tab busy (a job going
   on) never sleeps: its time hidden is counted from the job's end. Any number of tabs may
   be open (to v517 at most 20); at most settings.awakeMax are awake, the one on show
   among them: beyond, the one shown least lately sleeps, whenever it was opened. A tab of
   SEM (utils.js dropsBytes) asleep lets go of its files' bytes too, which the store holds
   by their hashes: read back as it wakes, the loader on show meanwhile (lighten,
   wakeLater). The tab bar repaints first and the tab is put in the page a paint later, so
   the click feels immediate even when a wake or a redraw takes a moment.
========================================================= */
import { MODULES, MODULE_LABELS, goTab, shownSection, dropHash, getModuleState, restoreModuleState,
         getModuleHistory, setModuleHistory, confirmBanner, moduleHasData, X_SVG,
         onSectionChange, moduleBusy, stopModule, makeInstance, attachInstance,
         detachInstance, dropKey, settings, saveSettings, numField, onBusyChange, onAnyChange, dropsBytes, asleep, vacate, shownOf, showAgain, orderModuleCards, pageArrows, turnPage } from './utils.js';
import { numText } from './textdata.js';
import { allTabStates, readTabRec, readProject, putTabRec, putTabRecNow, patchTabRec, patchTabRecNow, deleteTabRec, deleteTabRecsNow, keepTabRec,
         putConflict, putConflictNow, dropConflict, takeConflicts, onTabLost, uid, encode, park, decode, unload, load, unread, refsIn } from './db.js';

const UNTITLED = 'Untitled project';

/* A module's default state: a new tab restores it, so it starts with empty files and
   default parameters. Taken from the first instance made of the module (wakeTab), or from
   one made for that purpose (defaultState, for isEmpty). */
const DEFAULT_STATE = {};
function defaultState(mod){
  if (!(mod in DEFAULT_STATE)){
    const inst = makeInstance(mod, 'default-' + mod);
    try { DEFAULT_STATE[mod] = encode(getModuleState(inst.key)); }
    finally { try { inst.destroy(); } catch(e){} dropKey(inst.key); }
  }
  return DEFAULT_STATE[mod];
}

/* A tab: { id, module, title, projectId, dirty, state, hist, inst, hidAt, seenAt, view, changed, order, rec, shows, ver, wrote, placing,
   sbase, chain, fresh, trev, pbase, naming, nameBase, nameNow, linking, linkNow, settling, conflict, quiet }
   `state` / `hist` are only meaningful while the tab is NOT live — a live tab's state is
   its instance's (`inst`). `state` is
   park's form (db.js): its files' bytes the module's own arrays, read back from the store
   before a tab is made of a record (v517), or, a tab asleep of a module that lets go of
   them (SEM), references to them by hash, read as it wakes (lighten). `hidAt`: when an
   awake tab was last left (its time hidden, for its sleep; a busy one's moved on to its
   job's end), 0 while it is on show; `seenAt`: when it was last on show (the tabs awake
   past the limit, the least lately first); `waking`, the read of a wake going on ({ st,
   h, p }: wakeLater); `view`, the window its plots were drawn at as it was left (null while
   on show, '' woken behind a fixed section: drawn at none), and `changed`, its history
   changed since (a job's results): an awake tab to draw again as it is shown (redrawn).
   `order`, its place in the bar as its record keeps it (persistMoved); `rec`, what its
   record holds of its place and of its being on show ({ order, active }: as last written,
   or read; null, to be written), and `recShows` of what it shows (JSON); `shows`, what a
   tab asleep showed beside its state (showsOf), given to the instance that wakes it. `ver`,
   the changes made in this window to what its record holds, counted (its state's, its name's,
   its mark's, its project's, and each write of it whole asked for), and `wrote`, the count the
   last write of it whole done holds (owed); `placing`, the writes of its place, its being on
   show and what it shows alone asked for and not done (placeRec). Its record's revisions (db.js,
   v599): `sbase`, the one this window knows stored (read, or of its own last write made), `chain`,
   those of its writes asked for since and not made yet (any of them a base of the next: bases; the
   last, the one it holds: latest), and `fresh`, a change of the user's made since, the next write of
   it whole a new revision (changed: not
   a job's working out while the tab settles as it wakes, `settling`); `trev`, its name's (nameRec:
   `naming` writes of it asked for and not done, the first on `nameBase`); `pbase`, the revision of its
   project its state was saved as or opened from (sessions.js's saves are made on it); `linking`, the
   writes of its mark, its project and pbase alone asked for and not done (linkRec); `nameNow`,
   `linkNow`, those of them written at once as the page went (tabsGoing: once). `conflict`,
   { store, id, by }: a write of its record, or a project's save made from it, not made, another
   window's change made first (conflictOn); `quiet`, a write of what is stored elsewhere to come
   (take, reopenTab): where it is not made, the tab takes what is stored. */
const TABS = [];
let _activeId = null;      // the tab on show (or that a fixed section came over)
let _onFixed = true;       // a fixed section (home / projects / settings) is showing
let _toFixed = 0;          // the fixed sections put on show so far (showLater)
let _restoring = false;    // true while replaying persisted tabs at startup

const tabById = id => TABS.find(t=> t.id === id) || null;
// (a revision as a record holds it: none, null)
const nul = v => v == null ? null : v;
const activeTab = ()=> tabById(_activeId);
const tabIndex = id => TABS.findIndex(t=> t.id === id);
const tabByProject = pid => (pid ? TABS.find(t=> t.projectId === pid) || null : null);
const isRestoring = ()=> _restoring;
// A tab awake: its instance, keyed in the registries (utils.js) by the tab's id.
const isLive = t => !!t && !!t.inst;
// The tab whose instance holds this element (a plot's, for the figure composer), or the
// tab on show.
function tabOf(node){
  return (node && TABS.find(t=> t.inst && (t.inst.root.contains(node) || t.inst.layer.contains(node)))) || activeTab();
}

/* ---- Naming ---------------------------------------------------------------
   New tabs are called "Untitled project", numbered per technique so three new GC
   tabs don't all carry the same label. The save-time clash check against stored
   projects is unaffected — this only keeps the open tabs distinguishable. */
function untitledName(module){
  const taken = new Set(TABS.filter(t=> t.module===module).map(t=> t.title));
  if (!taken.has(UNTITLED)) return UNTITLED;
  for (let n=2; ; n++){ const c = UNTITLED+' '+n; if (!taken.has(c)) return c; }
}

/* ---- Persistence ----------------------------------------------------------
   Every open tab is stored, saved or not: on the next load the app comes back
   with the same tabs and the same unsaved work. A tab awake comes back asleep, woken
   when it is shown (the one on show at once). A record is written when what it holds
   changes, and only then: its state (the autosave), its name, its mark, its being
   on show (a switch, a close), its place (a move), what it shows (showsOf); its state
   only where this window changed it, else those three alone (placeRec, v594). The bar's
   order is each record's `order`, a number of its own that the tabs after it in the bar
   exceed: a tab closed leaves a gap, which sorts as before, a tab opened comes after the
   last, one moved takes a number between its new neighbours'; so a close or a move writes
   one record, not every one (to v517 every tab's again, its place in the bar its index). */
// A tab's state as park gives it: its instance's while it is awake, else the one parked
// (a tab asleep, or chosen and not woken yet: loadTabIfActive).
const stateOf = t => isLive(t) ? park(getModuleState(t.id)) : t.state;
/* What a tab shows beside its state (utils.js shownOf), no step of its history: awake,
   its instance's (its plots' zooms, instructions shown, lists' scroll, and its module's own,
   inst.shows(): `own`); asleep, what it showed as it slept, or as its record holds it. */
function showsOf(t){
  if (!t.inst) return t.shows || null;
  const v = shownOf(t.inst);
  try { const own = t.inst.shows ? t.inst.shows() : null; if (own != null) v.own = own; } catch(e){}
  return Object.keys(v).length ? v : null;
}
function tabRec(t){
  return { id:t.id, module:t.module, title:t.title, trev: t.trev, projectId:t.projectId || null, pbase: t.pbase,
           dirty:!!t.dirty, order: t.order, active: t.id===_activeId,
           state: stateOf(t), shows: showsOf(t), updatedAt: Date.now() };
}
// (a tab asleep whose files' bytes are let go: its record holds its history's too, and this window
// holds both, lighten)
const heldOf = t => !isLive(t) && dropsBytes(t.module) ? [t.state, t.hist && t.hist.states] : null;
/* A tab's record written as it is now; its place and its being on show kept as written
   (rec), or forgotten should the write fail, for the next step to write it again; the tab
   owed till it is done (ver, wrote). On the revision it holds (base), a new one where the user
   changed it since (fresh; v599), this window then based on it, or on the one before should the
   write fail. `now`: the page going, written in this task where it can be (db.js putTabRecNow,
   v591: in the journal, v598), else as ever. A tab in conflict writes its conflict instead (v598:
   its changes kept, its record left as the other window's change made first). */
function writeRec(t, also, now){
  const rec = tabRec(t), v = ++t.ver, quiet = !!t.quiet, fresh = t.fresh, base = bases(t);
  const done = ()=>{ t.wrote = Math.max(t.wrote, v); t.quiet = false; };
  if (t.conflict){
    if (now && putConflictNow(rec, t.conflict, also)){ done(); return Promise.resolve(); }
    return putConflict(rec, t.conflict, also).then(done);
  }
  rec.rev = fresh ? uid() : latest(t);
  if (fresh) t.chain.push(rec.rev);
  t.fresh = false;
  const r = t.rec = { order: rec.order, active: rec.active }, o = { base, also, quiet };
  t.recShows = JSON.stringify(rec.shows);
  // (made: this window's revision stored, those asked for before it with it)
  const made = w =>{ if (w && t.chain.includes(rec.rev)){ t.sbase = rec.rev; t.chain = t.chain.slice(t.chain.indexOf(rec.rev) + 1); } };
  const p = now && putTabRecNow(rec, o);
  if (p){ done(); p.then(made, ()=>{}); return Promise.resolve(); }
  return putTabRec(rec, o).then(w =>{ made(w); done(); }, e=>{
    if (fresh){ t.chain = t.chain.filter(x=> x !== rec.rev); t.fresh = true; }
    if (t.rec === r){ t.rec = null; t.recShows = null; }
    throw e;
  });
}
// (the revisions a write of it is made on: the one known stored, or any this window asked for since; the last of them)
const bases = t => [t.sbase, ...t.chain];
const latest = t => t.chain.length ? t.chain[t.chain.length - 1] : t.sbase;
// (its place or its being on show not as its record holds them, or no record of it written or
// read here: a tab just opened, one whose write failed)
const moved = t =>{ const r = t.rec; return !r || r.order !== t.order || r.active !== (t.id === _activeId); };
/* Its place, its being on show and what it shows, those of them its record does not hold as this
   window has them, written alone (v594: db.js patchTabRec), on the record as it is stored now: a
   state another window wrote since is kept, as are its name and its mark (to v593 the whole
   record was written, the state this window had read put back over the other's newer one at
   each switch, close, move or view: the other window's work, unsaved too, lost). `also`, the
   bytes of a tab asleep's history (heldOf, lighten), put and kept in its refs; `must`, written
   so whatever moved (lighten). The record gone (the tab closed in another window): written
   whole, as this window holds it, as a write ever did. A write that fails leaves the tab as it
   was, for the next step to write again. */
function placeRec(t, also, must){
  // (a tab in conflict whose record is gone: none written till its conflict ends)
  if (t.conflict && !t.rec) return Promise.resolve();
  const f = {}, shows = showsOf(t), js = JSON.stringify(shows), was = t.rec, wasShows = t.recShows;
  if (moved(t)){ f.order = t.order; f.active = t.id === _activeId; }
  if (js !== t.recShows) f.shows = shows;
  if (!must && !Object.keys(f).length) return Promise.resolve();
  const r = t.rec = { order: t.order, active: t.id === _activeId };
  t.recShows = js; t.placing++;
  return patchTabRec(t.id, { ...f, updatedAt: Date.now() }, { also }).then(found =>{
    t.placing--;
    if (found === 'gone' && tabById(t.id)) return writeRec(t, also);
  }, e =>{
    t.placing--;
    if (t.rec === r){ t.rec = was; t.recShows = wasShows; }
    throw e;
  });
}
/* Its state changed in this window since its record was last written or read here (its state's
   change, its name, its mark, its project, a write of it whole asked for and not done yet), or
   no record of it known here (a tab just opened): its record written whole (writeRec); else
   what moved alone (placeRec), an unchanged state never written from this window, which would
   put back what it read over what another window wrote since. (a tab in conflict with no record:
   its conflict written once a change asks for it) */
const stateOwed = t => t.ver > t.wrote || (!t.rec && !t.conflict);
const writeTab = (t, also, must)=> stateOwed(t) ? writeRec(t, also) : placeRec(t, also, must);
function persistTab(t){
  if (_restoring || !t || !tabById(t.id)) return;
  try { writeTab(t, heldOf(t)).catch(()=>{}); } catch(e){}
}
// A change of its state made in this window: owed; one of the user's (not a job's working out while
// the tab settles as it wakes: derived; nor files' bytes taken back, 'bytes', v604), a new revision
// at its next write (v599).
function changed(t, derived){ t.ver++; if (!derived || (derived !== 'bytes' && !t.settling)) t.fresh = true; t.quiet = false; }
/* Its name given in this window (typed, its project renamed in the list): written alone, on its
   name's revision (db.js, v599: to v598 the record whole); not made where another window renamed it
   since, the tab given the stored name; none of its record yet (one opened just now), written with
   it. A tab in conflict keeps it in its conflict. */
function nameRec(t){
  if (_restoring || !tabById(t.id)) return;
  if (t.conflict){ t.ver++; persistTab(t); return; }
  const tbase = t.trev, trev = t.trev = uid();
  if (!t.naming++) t.nameBase = tbase;
  patchTabRec(t.id, { title: t.title, trev }, { kind: 'title', tbase }).then(res =>{
    t.naming--;
    if (res === 'lost' && t.trev === trev) readTabRec(t.id).then(got =>{
      if (!got || t.trev !== trev || !tabById(t.id)) return;
      t.title = got.rec.title || UNTITLED; t.trev = got.rec.trev == null ? null : got.rec.trev;
      renderTabs(); if (t.id === _activeId) syncProjectBar(t);
    }).catch(()=>{});
  }, ()=>{ t.naming--; });
}
/* Its mark, its project and the save it is based on (pbase) changed in this window: written alone
   where its state is as its record holds it, on that revision (not made where another window changed
   it since: what it holds is that window's); else with its state, whole (a change of its state to be
   written, a record not written yet, a conflict). The record gone (the tab closed in another window):
   written whole. */
function linkRec(t){
  if (_restoring || !tabById(t.id)) return;
  if (t.conflict || t.fresh || !t.rec){ t.ver++; persistTab(t); return; }
  t.linking++;
  patchTabRec(t.id, linkOf(t), { kind: 'link', rev: latest(t) }).then(res =>{
    t.linking--;
    if (res === 'gone' && tabById(t.id)){ t.ver++; persistTab(t); }
  }, ()=>{ t.linking--; });
}
const linkOf = t => ({ dirty: !!t.dirty, projectId: t.projectId || null, pbase: t.pbase == null ? null : t.pbase });
/* A tab OWED to its record: changed in this window since its record was last written or read
   here, so that the record lacks what the page holds. Its state changed (utils.js onAnyChange:
   the autosave's write to come), a write of it whole asked for and not done yet (its state, a
   name, a mark; one waiting on its files' hashes or on the writes before it), its place or its
   being on show changed and not written yet (moved: a switch, a move, a close), a
   tab opened here whose record is not in the store yet (one opened in the background from the
   Projects list too); or what it shows moved and not looked at yet (viewMoved) and differing.
   The autosave's trailing write, and the page going or hidden (tabsGoing), write
   those alone: a tab read from its record and unchanged is never written then, which, with two
   windows of the app on one database, would put back over the other window's newer record the
   one this window read (v593: from v591 the tab on show was written at once as its page was
   hidden, from v592 one this window never wrote too, the last window hidden winning); its
   state only where that is owed (stateOwed, v594). */
const owed = t => stateOwed(t) || moved(t) || t.naming > 0 || t.linking > 0 || (!!t.showsT && JSON.stringify(showsOf(t)) !== t.recShows);
/* The records whose place or being on show changed since they were written (a close, a
   move, a reload, the tabs opened while the records were read), or whose write failed:
   those alone written, the others holding what they held. `views(t)`: those of them whose
   view changed too (the database closing for another window's upgrade: its last write, all;
   a load, those whose view the window kept as it went). */
function persistMoved(views){
  if (_restoring) return;
  TABS.forEach(t=>{ if (moved(t) || (views && views(t) && JSON.stringify(showsOf(t)) !== t.recShows)) persistTab(t); });
}
// The order a tab opened last takes: past the last tab's (0, the first).
const nextOrder = ()=> TABS.length ? TABS[TABS.length - 1].order + 1 : 0;
/* What the tab on show shows may have changed (a pointer let go, a key, the wheel, a list
   scrolled: a zoom, a sample stepped, a peak picked): looked at a while after the first such
   event, as the autosave's trailing write (sessions.js), its record written if it differs
   from what that holds; meanwhile any write of the record takes it (a switch, the autosave,
   the page hidden). Neither a step of its history nor a change unsaved. */
const SHOWS_MS = 5000;
function viewMoved(){
  const t = activeTab();
  if (!t || _onFixed || !t.inst || t.showsT || _restoring) return;
  t.showsT = setTimeout(()=>{
    t.showsT = 0;
    if (tabById(t.id) && JSON.stringify(showsOf(t)) !== t.recShows) persistTab(t);
  }, SHOWS_MS);
}
['pointerup', 'keyup', 'wheel', 'scroll'].forEach(ev=> document.addEventListener(ev, viewMoved, { capture: true, passive: true }));
/* The page hidden or going (sessions.js, after the projects'): the records of the tabs closed whose
   delete is not done yet (it waits on the writes before it) deleted, then every tab owed to its record
   written, at once, in the journal (db.js, v598: to v597 the records written over in that task,
   whatever another window had written in them since): its record whole where its state changed here
   (writeRec; a tab in conflict, its conflict), else its place, its being on show and what it shows
   (v594-v597: a write that read the record first, not done before a page gone, kept for this window's
   next load in sessionStorage, WENT_KEY, which the journal replaces). */
function tabsGoing(){
  deleteTabRecsNow();
  if (_restoring) return;
  TABS.forEach(t=>{
    if (!owed(t) && !t.placing) return;
    // (its name and its mark written alone and not done: so, at once, once, v599)
    if (t.naming && t.nameNow !== t.trev && patchTabRecNow(t.id, { title: t.title, trev: t.trev }, { kind: 'title', tbase: t.nameBase })) t.nameNow = t.trev;
    if (stateOwed(t)){ try { writeRec(t, heldOf(t), true).catch(()=>{}); } catch(e){} return; }
    const link = JSON.stringify([linkOf(t), latest(t)]);
    if (t.linking && t.linkNow !== link && patchTabRecNow(t.id, linkOf(t), { kind: 'link', rev: latest(t) })) t.linkNow = link;
    if (t.conflict && !t.rec) return;
    const shows = showsOf(t), active = t.id === _activeId;
    if (patchTabRecNow(t.id, { order: t.order, active, shows, updatedAt: Date.now() })){ t.rec = { order: t.order, active }; t.recShows = JSON.stringify(shows); }
  });
}

/* ---- A tab's instance: shown, hidden, asleep, awake ------------------------ */
// The tab's state could not be read: its instance empty, and a banner says so.
function damaged(t, e){
  console.warn('DataTreat: “' + t.title + '” could not be restored:', e);
  confirmBanner('“' + t.title + '” could not be opened: its ' + (MODULE_LABELS[t.module]||t.module)
    + ' project is damaged. The tab shows an empty module; what is saved stays as it is unless you save over it.', 'OK');
}
// A tab asleep woken (wakeTab). (a promise where the wake waits for the files' bytes:
// wakeLater; a fixed section on show stays, the tab woken behind it)
function loadTab(t){
  if (!isLive(t)) return wakeTab(t, _onFixed);
}
/* The tab's instance in the page, on show (the tab is the active one), in its module's
   place: the instance of that module there before taken out at once (utils.js
   attachInstance). An instance stays in the page while another module's tab shows,
   hidden, until another of its module comes in or it sleeps. */
function showTab(t, stay){
  if (t.inst){
    attachInstance(t.inst);
    t.hidAt = 0;
    t.view = stay ? '' : null; t.changed = false;
  }
  // (stay: put in the page, a fixed section left on show: a wake done meanwhile, its plots
  // drawn as it is shown)
  if (!stay) goTab(t.module);
}
/* The tab left: its time hidden counted from now, and its last show now; the window it was
   left at, where it was on show till now (its view null) and its plots followed the window.
   One not on show since it was last left keeps the window it was drawn at: left before for a
   fixed section (onSectionChange), or chosen and left again before its show two frames on
   (showLater), or woken behind a fixed section. */
function hideTab(t){
  if (t && t.inst){ t.hidAt = t.seenAt = Date.now(); if (t.view == null) t.view = viewNow(); }
}
/* An awake tab shown again draws what changed while it was hidden (its redraw, two frames
   after its show: utils.js goTab): nothing, shown at the size it was left at and unchanged
   (its draw keys: a few ms); all its plots at another size of the window or zoom (an XRPD
   tab of 12 refined patterns 0.15 s, a DRS tab of 10 spectra 0.13 s in two tasks), and its
   results where a job ended meanwhile. So shown: the loader on and a frame drawn first, as
   for a wake, then the tab, the loader off once it is drawn. Its plots follow the window's
   width, not its height. */
const viewNow = ()=> innerWidth + '@' + devicePixelRatio;
const redrawn = t => !!t.inst && (t.changed || (t.view != null && t.view !== viewNow()));
// (a change of its state: the tab owed to its record till a write after it is done)
onAnyChange((k, derived)=>{
  const t = tabById(k);
  if (!t) return;
  changed(t, derived);
  if (t.inst && (t.id !== _activeId || _onFixed)) t.changed = true;
});
function showLater(t, done){
  const n = _toFixed;
  renderTabs(); markOn(t);
  syncProjectBar(t);
  showModuleLoader();
  afterPaint(()=>{
    if (t.id !== _activeId || !t.inst) return;   // (superseded: the newer step has its own)
    // (Home, Projects or Settings chosen since: it stays on show, the tab as it was left, shown
    // from there under the loader)
    if (n !== _toFixed){ if (done) done(); return; }
    showTab(t);
    if (done) done();
    afterPaint(()=> afterPaint(()=>{ if (t.id === _activeId && !t.waking) hideModuleLoader(); }));
  });
}
/* A tab woken: an instance made for it, put in the page and shown (it is the active
   tab), then its parked state restored into it and its whole history put back; the
   parked copies let go (the instance holds them now). A state it cannot read (a damaged
   or hand-edited project): an empty instance, and a banner says so (to v483 the error was
   swallowed, the module left as far as its restore had got). One whose files' bytes were
   let go (lighten) reads them first (wakeLater); every other wakes at once, as here. */
function wakeTab(t, stay){
  if (dropsBytes(t.module) && (unread(t.state) || (t.hist && unread(t.hist.states)))) return wakeLater(t);
  const key = t.id, mod = t.module;
  const inst = makeInstance(mod, key, true);
  if (!(mod in DEFAULT_STATE)){ try { DEFAULT_STATE[mod] = encode(getModuleState(key)); } catch(e){} }
  t.inst = inst;
  if (t.id === _activeId) showTab(t, stay);
  let hist = t.hist;
  // (a new tab, the default restored: every card drawn)
  const st = t.state != null ? t.state : DEFAULT_STATE[mod];
  // (what it showed: its module's to its restore, the rest as it is drawn, utils.js showAgain)
  if (t.shows){ if (inst.showNext){ try { inst.showNext(t.shows.own); } catch(e){} } showAgain(inst, t.shows); }
  // (what its jobs work out as it settles, drawn and an older version's results computed again: no
  // change of the user's, no revision of its own, v599)
  t.settling = true;
  let drawn;
  try { if (st != null) drawn = restoreModuleState(key, decode(st)); }
  catch(e){
    hist = null;
    t.inst = null; detachInstance(inst);
    try { inst.destroy(); } catch(e2){}
    dropKey(key);
    t.inst = makeInstance(mod, key);
    if (t.id === _activeId) showTab(t, stay);
    try { drawn = restoreModuleState(key, decode(DEFAULT_STATE[mod])); } catch(e2){}
    damaged(t, e);
  }
  if (hist) setModuleHistory(key, hist);
  t.state = null; t.hist = null; t.shows = null;
  asleep(mod, key, null);
  const settled = t.inst;
  Promise.resolve(drawn).then(()=> settled.settled ? settled.settled() : null).catch(()=>{}).then(()=>{ if (t.inst === settled) t.settling = false; });
  return loaded(t, drawn);
}
/* sessions.js told a tab is live (what it was saved as); a promise where that is read still
   (a project changed and reloaded: its saved record), or where its instance draws after its
   restore (`drawn`, utils.js restoreModuleState's: XRPD's cards one a task, v591), the load's
   loader on till then. */
function loaded(t, drawn){
  let p;
  if (_onLoaded){ try { p = _onLoaded(t); } catch(e){} }
  const ps = [p, drawn].filter(x=> x && typeof x.then === 'function');
  return ps.length ? Promise.all(ps) : undefined;
}
/* A tab asleep whose files' bytes were let go wakes once they are read back (db.js load:
   an array another tab holds of them, else the store's), the loader on show meanwhile and
   no instance of its module in the page (utils.js vacate: no key reaches another tab's).
   One read a tab, whatever wakes ask for it meanwhile. Given up should the tab be left
   (another tab shown), closed, or woken otherwise by then: it stays asleep as it was, its
   references kept. A fixed section shown meanwhile (Home) stays on show, the tab woken
   behind it. Files whose bytes are not stored any more (cleared, evicted) come back as
   none, as at a reload, said so: the module shows them so (SEM: out of its list, said in
   its alerts; an undo to a state that held one, the same), the rest of the tab as it was.
   A read that fails as a whole (none of the store's read) gives the wake up: the tab stays
   asleep as it was, its references and its record, Home on show, said so, and its next
   show reads again, as a reload keeps the records it could not read. A promise, done once
   the tab is woken or the wake given up. */
function wakeLater(t){
  const st = t.state, h = t.hist, back = vacate(t.module, t.id);
  if (!t.waking || t.waking.st !== st || t.waking.h !== h) t.waking = { st, h, p: load([st, h && h.states]) };
  const w = t.waking;
  return w.p.then(({ v: [s, states], lost, failed })=>{
    if (t.waking === w) t.waking = null;
    if (t.inst || t.state !== st || t.hist !== h || t.id !== _activeId || !tabById(t.id)){ back(); return; }
    const name = '“' + (t.title || UNTITLED) + '”: ';
    if (failed){
      back();
      if (!_onFixed) goTab('home');
      notice(name + 'its files could not be read from this browser\'s storage. The tab stays as it was: show it again to read them again.');
      return;
    }
    t.state = s; t.hist = h && { ...h, states };
    const p = wakeTab(t, _onFixed);
    const n = [...refsIn(st)].filter(x=> lost.has(x)).length;
    if (n) notice(notStored(t.title || UNTITLED, n, 'it comes back'));
    return p;
  });
}
// Its instance let go (a tab closed, one put to sleep), its registries with it.
function dropInst(t){
  const inst = t.inst;
  if (!inst) return;
  t.inst = null;
  detachInstance(inst);
  try { inst.destroy(); } catch(e){ console.warn('DataTreat: an instance did not close cleanly:', e); }
  dropKey(t.id);
}
/* A tab put to sleep: its state and its whole history parked in it (the marks of no job:
   a busy tab never sleeps), its instance let go. Never the tab on show. */
function sleepTab(t){
  if (!t || !t.inst || t.id === _activeId || moduleBusy(t.id)) return false;
  let st;
  try { st = park(getModuleState(t.id)); } catch(e){ return false; }
  t.state = st;
  t.hist = getModuleHistory(t.id, true);
  t.shows = showsOf(t);
  dropInst(t);
  held(t);
  lighten(t);
  return true;
}
// A tab asleep's state and history, told to its module (utils.js asleep: SEM keeps what it
// made of the files they hold).
const held = t => asleep(t.module, t.id, [t.state, t.hist && t.hist.states]);
/* A tab asleep of a module whose tabs asleep let go of their files' bytes (utils.js
   dropsBytes: SEM): its record written, holding with its state's the hashes of its
   history's files (their bytes put in the store where it lacks them: db.js putRec's
   `also`; its state not changed here, those hashes alone, placeRec's `must`, v594), and then,
   the tab still asleep as it was, every array of bytes so stored taken
   out of its state and history, a reference by its hash in its place (db.js unload), read
   back as it wakes (wakeLater). Nothing else holds them then: what SEM keeps by file it
   keeps weakly, or only for the tabs awake. A file whose bytes are not stored (no
   WebCrypto) keeps them, and a write that fails lets go of none. True when it writes the
   tab's record (its caller then need not). */
function lighten(t){
  if (!dropsBytes(t.module) || isLive(t) || !tabById(t.id) || _restoring) return false;
  const st = t.state, h = t.hist;
  writeTab(t, [st, h && h.states], true).then(()=>{
    if (isLive(t) || t.state !== st || t.hist !== h || !tabById(t.id)) return;
    const [s, states] = unload([st, h && h.states]);
    t.state = s;
    if (h) t.hist = { ...h, states };
  }, ()=>{});
  return true;
}
/* The rules, at each switch (before the tab shown wakes, and after), each job's end, each
   change of the settings and at the next time a tab is due: a tab hidden past
   settings.sleepMin sleeps (a busy one's time counted from now: from its job's end, at the
   latest); then, beyond settings.awakeMax tabs awake, the one on show among them (counted
   while it wakes), those shown least lately that are not busy, until none is over: one
   opened first but shown often stays awake. A tab is never refused for them: tabs busy stay
   awake past the limit, the excess put to sleep as their jobs end. `now` given: the time it
   is taken to be (the tests'). */
let _timer = 0;
const hiddenAwake = ()=> TABS.filter(t=> t.inst && t.id !== _activeId);
function keepLimits(now = Date.now()){
  clearTimeout(_timer); _timer = 0;
  const X = settings.sleepMin*60000;
  hiddenAwake().forEach(t=>{
    if (moduleBusy(t.id)) t.hidAt = Math.max(t.hidAt, now);
    else if (now - t.hidAt >= X) sleepTab(t);
  });
  let over = hiddenAwake().length - (settings.awakeMax - (activeTab() ? 1 : 0));
  for (const t of hiddenAwake().filter(t=> !moduleBusy(t.id)).sort((a, b)=> a.seenAt - b.seenAt)){
    if (over <= 0) break;
    if (sleepTab(t)) over--;
  }
  const due = hiddenAwake().filter(t=> !moduleBusy(t.id)).map(t=> t.hidAt + X);
  if (due.length){
    // (a browser holds a hidden page's timers back: the next due one is looked at again then)
    const at = Math.min(...due) - Date.now();
    _timer = setTimeout(()=> keepLimits(), Math.max(1000, Math.min(at + 50, 2147483000)));
  }
}
// A job started or ended in an instance (utils.js busyChanged): one ended in a tab hidden
// starts its time hidden now.
onBusyChange(key=>{
  const t = tabById(key);
  if (t && t.inst && t.id !== _activeId && !moduleBusy(key)) t.hidAt = Date.now();
  if (!_restoring) keepLimits();
});
// What the shell holds now, for the tests: each tab's module, whether it is awake, on show,
// busy, its time hidden and its last show.
const tabsNow = ()=> TABS.map(t=> ({ id: t.id, module: t.module, title: t.title, awake: isLive(t), shown: t.id === _activeId,
  busy: !!moduleBusy(t.id), hidAt: t.hidAt || 0, seenAt: t.seenAt || 0, history: !!t.hist, order: t.order }));

// Whatever reads the active tab's instance (a save, an export, a close that saves) calls
// this first: a tab asleep is woken a paint after the click, and read in between it has no
// instance yet. Up to v468 closing an inactive tab with "Save" saved the tab on show into
// the closed one's project.
// (a promise, to be awaited, where the wake reads its files' bytes first: wakeLater)
function ensureLive(){
  const t = activeTab();
  if (t && !isLive(t)) return loadTab(t);
}
// Deferred loader guarded against fast switching: if the user has already moved on
// to another tab by the time this runs, do nothing — only the final tab loads.
function loadTabIfActive(t){
  if (!t || t.id !== _activeId) return;  // superseded — the newer switch owns the loader
  // (the tabs awake past the limit with this one put to sleep before it wakes, not after)
  keepLimits();
  // (Home, Projects or Settings chosen since its module was put on show: it stays on show, the
  // tab asleep till it is shown from there, woken then under the loader, activateTab)
  const p = _onFixed ? undefined : loadTab(t);
  const done = ()=>{
    // (its record, now on show; the tab left wrote its own at the switch: to v517 every
    // tab's, rewritten at each switch; a reload's, only those whose place or being on show
    // it changed)
    persistMoved();
    keepLimits();
    // Charts finish drawing a frame after the restore; drop the loader once they have.
    requestAnimationFrame(()=> requestAnimationFrame(hideModuleLoader));
  };
  // (a wake reading its files' bytes: the loader on till it is done; given up, the tab
  // shown since has its own)
  if (p) p.then(()=>{ if (t.id === _activeId) done(); }); else done();
}

/* ---- Project bar sync -----------------------------------------------------
   The bar is the tab on show's, so its project-name field always shows the active
   tab's title. sessions.js owns everything else about saving. */
let _onActivate = null, _onLoaded = null;
// sessions.js registers what to do once a tab is activated (name field, save button
// state, dirty markers) — it owns that logic, this module owns the tabs — and once it is
// awake (what it was saved as, to compare later changes with).
function onTabActivated(fn){ _onActivate = fn; }
function onTabLoaded(fn){ _onLoaded = fn; }
function syncProjectBar(t){
  if (_onActivate){ try { _onActivate(t); } catch(e){} }
}

// Run fn only after the browser has painted at least one frame. A tab switch
// toggles .tab.active (shown at once: to v518 a 0.25 s fade, the tab whole only a third
// of a second after the click) and may then have heavy work: a wake, a redraw at a new
// width. In a single rAF that work runs *before* the first paint and freezes the click;
// past one paint the tab, or the loader over it, is on screen first.
function afterPaint(fn){ requestAnimationFrame(()=> requestAnimationFrame(fn)); }

// Module loader: a themed overlay + spinner covering the content below the top bar
// while a tab's charts are (re)built on open / tab switch. Shown synchronously so it
// masks the build; hidden a couple of frames after the restore, once the charts have
// drawn. Never used on resize. The one the page started under where it had tabs to restore
// (boot-body.js) is this one. Its top is set as it comes on, not while it is on show: the
// project bar put on show under it then (a restore's) comes with the tab, the spinner still.
let _loaderEl = null;
function loaderEl(){
  if (!_loaderEl) _loaderEl = document.querySelector('.module-loader');
  if (!_loaderEl){
    _loaderEl = document.createElement('div');
    _loaderEl.className = 'module-loader';
    _loaderEl.innerHTML = '<div class="module-loader-spin"></div>';
    document.body.appendChild(_loaderEl);
  }
  return _loaderEl;
}
function showModuleLoader(){
  const el = loaderEl();
  if (el.classList.contains('show')) return;
  const topbar = document.getElementById('topbar');
  el.style.top = (topbar ? Math.max(0, Math.round(topbar.getBoundingClientRect().bottom)) : 0) + 'px';
  el.classList.add('show');
}
function hideModuleLoader(){ loaderEl().classList.remove('show'); }
/* A step that is no tab's and may take a while (a project written to a file, its bytes as
   base64: some 1.7 s for one of 8 SEM images of 2048², one task with no loader to v517):
   the loader on and a frame drawn first, fn, and the loader off once every such step is
   done. */
let _under = 0;
async function underLoader(fn){
  if (!_under++) showModuleLoader();
  await new Promise(r=> afterPaint(r));
  try { return await fn(); }
  finally { if (!--_under) hideModuleLoader(); }
}

// A banner that asks nothing, shown once none is on show: confirmBanner shows one at a
// time, and a new one would answer a question asked (a delete, a close) with no.
/* A project's files whose bytes are not stored in this browser any more, said one way
   wherever (v567: to v566 five sentences): `then` what happens to it ('it comes back', 'it
   opens', 'the file holds them'); loaded again, they take them back (v604, alerts.js BYTES BACK). */
const takeThem = n => n > 1 ? 'load them again to take their bytes back' : 'load it again to take its bytes back';
function notStored(title, n, then){
  return `“${title}”: ${n} of its files ${n > 1 ? 'are' : 'is'} not stored in this browser any more: ${n > 1 ? then : then.replace(/\bthem$/, 'it')} without ${n > 1 ? 'their' : 'its'} bytes; ${takeThem(n)}.`;
}
// (a question so: its answer, confirmBanner's)
function ask(msg, ok, alt){
  return new Promise(res=>{
    const go = ()=>{ if (document.querySelector('.pwa-confirm')) setTimeout(go, 400); else confirmBanner(msg, ok, alt).then(res); };
    go();
  });
}
function notice(msg){ ask(msg, 'OK'); }

// Fade the app in once its shell is assembled (see index.html head + style.css).
function revealApp(){ document.documentElement.classList.remove('app-booting'); }
/* Tabs to restore: the page starts under the loader where the bar it went with held tabs
   (boot-body.js reads RESTORE_KEY, kept here as the bar changes once the records are read:
   none kept where they could not be read, those records left for the next load), Home never on
   show before them (v614: to v613 Home was revealed as the page loaded, seconds before the
   tab on show where the version check or the records took them). restored(): what the restore
   puts on show decided, that loader the tab's now, or off for the section on show (Home, or
   the one of the address: a fixed section shown as the page went is shown again, v614). */
const RESTORE_KEY = 'datatreat-restore';
let _hint = null;
function keepHint(){
  if (_hint === null || _hint === TABS.length > 0) return;
  _hint = TABS.length > 0;
  try { localStorage.setItem(RESTORE_KEY, _hint ? '1' : '0'); } catch(e){}
}
function restored(){
  const el = document.querySelector('.module-loader[data-boot]');
  if (!el) return;
  el.removeAttribute('data-boot');
  if (_onFixed) goTab(shownSection(), true);
}
// Safety nets so the app can never stay hidden if startup errors out.
window.addEventListener('load', ()=> setTimeout(revealApp, 0));
setTimeout(revealApp, 2500);

/* ---- Open / activate / close --------------------------------------------- */
// Open a project (or a blank technique) in a NEW tab and focus it. Opening a
// project that is already open is a no-op: it never steals focus (the tab given back).
// Any number may be open: only the tabs awake are limited (keepLimits), and one opened in
// the background is asleep. A tab left is left as it is: its job goes on, hidden (to v517
// leaving a tab asked to stop its job). (async: its callers await it)
async function openTab({ module, title, projectId, pbase, state, dirty, focus = true }){
  if (!MODULES.includes(module)) return null;
  if (projectId){
    const existing = tabByProject(projectId);
    if (existing) return existing;   // already open → nothing happens
  }
  // (owed till its record is written: rec null)
  const t = { id: uid(), module, title: title || untitledName(module), projectId: projectId || null, dirty: !!dirty,
              state: state || null, hist: null, inst: null, hidAt: 0, seenAt: 0, order: nextOrder(), rec: null, shows: null, ver: 0, wrote: 0, placing: 0,
              sbase: null, chain: [], fresh: true, trev: null, pbase: pbase == null ? null : pbase, naming: 0, nameBase: null, linking: 0, settling: false, conflict: null, quiet: false };
  TABS.push(t);
  // focus:false opens the tab in the background — opening a project from the
  // Projects list leaves you on that list. (asleep: woken as it is shown)
  if (focus) activateTab(t.id);
  else { renderTabs(); held(t); if (!lighten(t)) persistTab(t); }
  return t;
}

// The bar and the loader first (so the click reads as instant), then the tab put in the
// page, woken where it sleeps, a paint later; shown once drawn. A tab awake (its
// instance) is only put in the page: nothing to restore.
function activateTab(id){
  const t = tabById(id);
  if (!t) return;
  // Already the active tab (we were just off on a fixed section) → only show it back
  // (its wake reading its files' bytes still: under the loader, which its end takes away;
  // one to draw again, under the loader; a wake given up, its files not read: read again).
  if (_activeId === id){
    if (redrawn(t) || (_onFixed && t.inst)) return showLater(t);
    // (the bar its own: a tab put on show behind a fixed section by a close, closeTab)
    syncProjectBar(t);
    showTab(t);
    if (t.waking) showModuleLoader();
    else if (!isLive(t)){ showModuleLoader(); afterPaint(()=> loadTabIfActive(t)); }
    return;
  }
  const was = activeTab();
  hideTab(was);
  _activeId = id;
  // The record of the tab left (its `active` changed), once the tab chosen is painted (to
  // v518 at the click: ~20 ms of the press before the tab was on screen); written whatever
  // step comes next, superseded or not (else two records on show, a reload showing the first).
  afterPaint(()=> persistTab(was));
  // Every switch: the tab marked on and the loader on at the press, so that the press is
  // answered at once, the tab put in the page once they are painted, the loader off once it
  // is drawn (to v520 an awake tab was put in the page at the press, the bar and the tab on
  // screen together 55-75 ms after it, the browser laying out the section meanwhile).
  if (isLive(t)) return showLater(t, ()=>{ persistMoved(); keepLimits(); });
  // (asleep: its module put on show and the tab woken a paint after the press, unless Home,
  // Projects or Settings are chosen meanwhile: woken then when shown from there)
  const n = _toFixed;
  renderTabs(); markOn(t);
  syncProjectBar(t);                    // project bar is cheap + data-independent: build it now
  showModuleLoader();                   // mask the chart build until it's ready
  afterPaint(()=>{ if (t.id !== _activeId || n !== _toFixed) return; goTab(t.module); loadTabIfActive(t); });
}
/* The tab chosen marked on in the bar, and Home, Projects and Settings off, at the press
   (renderTabs marks none while a fixed section is on show, as it still is till the tab's
   module is put on show a paint later), and their address let go: a reload meanwhile shows
   the tab, not the section (initTabs, v614). */
function markOn(t){
  document.querySelectorAll('#tabBar .ptab').forEach(el=>{ const on = el.dataset.id === t.id; el.classList.toggle('is-on', on); el.setAttribute('aria-selected', on ? 'true' : 'false'); });
  document.querySelectorAll('#nav button.is-on').forEach(b=>{ b.classList.remove('is-on'); if (b.hasAttribute('role')) b.setAttribute('aria-selected', 'false'); });
  dropHash();
}

// Home / Projects / Settings belong to no tab, so none is highlighted while one of
// them shows. The live tab is unchanged — clicking it back is instant.
onSectionChange(tab=>{
  const fixed = !MODULES.includes(tab);
  if (fixed){ hideModuleLoader(); _toFixed++; }   // never leave the loader hanging over a fixed section
  // (the tab on show left for it: the window it was left at; one not on show yet keeps its own, hideTab)
  if (fixed && !_onFixed){ const a = activeTab(); if (a && a.inst && a.view == null) a.view = viewNow(); }
  if (_onFixed === fixed) return;
  _onFixed = fixed;
  renderTabs();
});

// Close a tab and land on the one before it; failing that the one after; failing
// that Home. Closing the active tab loads the neighbour's state.
function closeTab(id){
  const i = tabIndex(id);
  if (i < 0) return;
  const t = TABS[i], wasActive = t.id === _activeId;
  // Its job goes with it (a deleted project, a close the user agreed to).
  if (isLive(t) && moduleBusy(t.id)) stopModule(t.id);
  TABS.splice(i, 1);
  deleteTabRec(id, bases(t)).catch(()=>{});
  // (closed: its changes in conflict, kept for it, let go)
  if (t.conflict){ t.conflict = null; dropConflict(id); }
  asleep(t.module, t.id, null);
  // (a gap in the orders, which sorts as before: no other record written)
  clearTimeout(t.showsT); t.showsT = 0;
  if (!wasActive){ dropInst(t); renderTabs(); persistMoved(); keepLimits(); return; }
  _activeId = null;
  const next = TABS[i-1] || TABS[i] || null;
  // (Home, Projects or Settings on show stays so, the tab next on show behind it, shown from there
  // as it is chosen: v598, to v597 the list left as the project of the tab behind it was deleted)
  if (_onFixed){ dropInst(t); _activeId = next ? next.id : null; renderTabs(); persistMoved(); keepLimits(); return; }
  if (!next){ dropInst(t); renderTabs(); goTab('home'); return; }
  _activeId = next.id;
  // (the record of the tab now on show at once: a step superseded within its frames writes
  // nothing after)
  persistMoved();
  // (one awake: shown before the closed one's instance goes, the page's scroll kept; the
  // loader of a wake the closed one was waiting on taken away)
  if (isLive(next) && redrawn(next)){ dropInst(t); showLater(next, keepLimits); return; }
  if (isLive(next)){ hideModuleLoader(); showTab(next); dropInst(t); renderTabs(); syncProjectBar(next); keepLimits(); return; }
  dropInst(t);
  renderTabs();
  goTab(next.module);
  syncProjectBar(next);
  showModuleLoader();
  afterPaint(()=> loadTabIfActive(next));
}

/* A tab closed with its project's delete (sessions.js), kept as it was till that delete is done:
   its state, its history and what it shows parked in it, as a tab asleep holds them (sleepTab), its
   job stopped; given back by reopenTab should the delete be refused (v597: to v596 the tab and its
   unsaved changes were lost with the project kept). */
function closeKept(id){
  const t = tabById(id);
  if (!t) return null;
  const k = { t, shown: t.id === _activeId };
  if (isLive(t)){
    if (moduleBusy(t.id)) stopModule(t.id);
    try { t.state = park(getModuleState(t.id)); t.hist = getModuleHistory(t.id, true); t.shows = showsOf(t); }
    catch(e){ closeTab(id); return null; }
  }
  closeTab(id);
  // (what the close put on show: the tab given back is shown again only where nothing is chosen since)
  k.next = _activeId; k.fixed = _toFixed;
  return k;
}
/* A tab closeKept closed given back as it was, its project's delete refused (sessions.js): in its
   place in the bar, asleep with its state, its history and what it showed, its name and its mark;
   on show again where it was and nothing has been chosen since; its record written whole again
   (the close's delete called off where it has not begun: db.js keepTabRec). */
function reopenTab(k){
  const t = k.t;
  if (tabById(t.id)) return;
  keepTabRec(t.id);
  let i = TABS.findIndex(x=> x.order > t.order);
  if (i < 0) i = TABS.length;
  TABS.splice(i, 0, t);
  // (its order taken since by a tab opened after the close: the bar numbered again, as a move does)
  if (i && !(TABS[i-1].order < t.order)) TABS.forEach((x, n)=>{ x.order = n; });
  // (its record written again, quietly: one another window changed since, later than the close, kept,
  // the tab given it, v598)
  t.rec = null; t.recShows = null; t.quiet = true;
  held(t);
  const back = k.shown && _activeId === k.next && _toFixed === k.fixed;
  // (a fixed section on show: on show behind it again, as it was)
  if (back && _onFixed){ _activeId = t.id; renderTabs(); lighten(t); }
  else if (back) activateTab(t.id);
  else { renderTabs(); lighten(t); }
  persistMoved();
}

// Rename / dirty / project-association updates coming from sessions.js (pbase: the revision of the
// project it is saved as).
function setTabTitle(id, title){
  const t = tabById(id); if (!t) return;
  t.title = title; renderTabs(); nameRec(t);
}
function setTabDirty(id, dirty){
  const t = tabById(id); if (!t || t.dirty === !!dirty) return;
  t.dirty = !!dirty; renderTabs(); linkRec(t);
}
function setTabProject(id, projectId, title, pbase){
  const t = tabById(id); if (!t) return;
  t.projectId = projectId || null; t.pbase = pbase == null ? null : pbase;
  if (title != null && title !== t.title){ t.title = title; nameRec(t); }
  renderTabs(); linkRec(t);
}

/* ---- Rendering ------------------------------------------------------------
   Label is "Technique · Project name": the technique never truncates, the name
   ellipsises. The "*" marks unsaved changes; the close button sits at 50%
   opacity, reaches full opacity on tab hover and lights up on its own hover
   (all in CSS). The native title attribute carries the full label. */
function renderTabs(){
  const bar = document.getElementById('tabBar');
  if (!bar) return;
  bar.innerHTML = '';
  TABS.forEach(t=>{
    const tech = MODULE_LABELS[t.module] || t.module;
    const el = document.createElement('div');
    const on = !_onFixed && t.id === _activeId;
    el.className = 'ptab' + (on ? ' is-on' : '');
    el.dataset.id = t.id;
    el.setAttribute('role', 'tab');
    el.setAttribute('aria-selected', on ? 'true' : 'false');
    el.setAttribute('aria-haspopup', 'menu');   // (its menu: sessions.js, v642)
    el.title = tech + ' · ' + t.title + (t.dirty ? ' *' : '') + (t.conflict ? ' · not saved: ' + conflictWhy(t.conflict) : '');
    const label = document.createElement('span');
    label.className = 'ptab-label';
    const techEl = document.createElement('span');
    techEl.className = 'ptab-tech'; techEl.textContent = tech + ' · ';
    const nameEl = document.createElement('span');
    // An emptied name field still needs a readable tab; the record keeps ''.
    nameEl.className = 'ptab-name'; nameEl.textContent = t.title || UNTITLED;
    label.append(techEl, nameEl);
    if (t.dirty){
      const star = document.createElement('span');
      star.className = 'ptab-star'; star.textContent = '*';
      label.appendChild(star);
    }
    // (in conflict: a small dot, the warning's colour, its reason in the tab's tooltip)
    if (t.conflict){
      const dot = document.createElement('span');
      dot.className = 'ptab-conflict'; dot.setAttribute('aria-label', 'Not saved');
      label.appendChild(dot);
    }
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'ptab-x';
    x.setAttribute('aria-label', 'Close ' + t.title);
    x.innerHTML = X_SVG(14);   // the same X the file list and the banners use
    el.append(label, x);
    blinkOn(el, t, on);
    bar.appendChild(el);
  });
  // A "+" at the tail (or on its own when no tabs are open) is a shortcut to the
  // new-project technique picker. sessions.js handles the click (it owns the modal).
  const add = document.createElement('button');
  add.type = 'button'; add.className = 'ptab-add';
  add.setAttribute('aria-label', 'New project'); add.title = 'New project';
  add.textContent = '+';
  bar.appendChild(add);
  keepHint();
  tabArrows();
  // The tab on show is scrolled into the strip (up to v505 the strip stayed where it was, on
  // the first tab whatever was on).
  const cur = bar.querySelector('.ptab.is-on');
  if (cur) intoStrip(bar, cur);
}
/* The tabs past the strip's width (v641): an arrow at each end (index.html .tab-strip), each
   shown where there is more that way, checked as the bar is drawn, scrolled and the window
   resized; a click turns a page, landing on a tab's edge (utils.js pageArrows, turnPage, as
   SEM's groups). Their room is taken only while the tabs overflow the strip's whole width
   (style.css .tab-page): measured against it, not against the bar the arrows narrow (the tabs
   then at their narrowest, the bar's scroll width theirs), so that tabs that fit without the
   arrows never keep them. */
function tabArrows(){
  const bar = document.getElementById('tabBar'), strip = bar.parentElement;
  strip.classList.toggle('is-over', bar.scrollWidth - strip.clientWidth > 1);
  pageArrows(bar, strip.querySelector('.tab-page-prev'), strip.querySelector('.tab-page-next'));
}
// A tab scrolled into the strip where the strip is narrower than the tabs (a phone), the page
// not moved: its start shown first, a tab wider than the strip showing its technique.
function intoStrip(bar, el){
  if (bar.scrollWidth <= bar.clientWidth) return;
  const b = bar.getBoundingClientRect(), r = el.getBoundingClientRect();
  if (r.left < b.left || r.width > b.width) bar.scrollLeft += r.left - b.left;
  else if (r.right > b.right) bar.scrollLeft += r.right - b.right;
}

/* ---- A tab blinking ------------------------------------------------------------
   A project asked from the Projects list, open already, is not opened again: its tab blinks in
   the bar, so that it is seen where it is (v638: to v637 nothing happened); one opened from the
   list, in the background, blinks so too (v639: to v638 it did not; sessions.js openProjects).
   No other tab blinks: one opened on show is seen already, and those restored at load or given
   back (reopenTab) were asked by no one. Three pulses of the accent over 1.2 s, or one glow
   fading out where the system asks for less motion (style.css .ptab-blink); nothing moves, no
   tab is put on show, the focus stays where it is. Several asked at once blink together; one out
   of the strip's view is scrolled into it. Asked again while it blinks, it starts again; the bar
   drawn anew meanwhile carries it on where it was (blinkOn), the tab put on show stops it. */
const BLINK_MS = 1200;   // (style.css .ptab-blink's length)
const _blinks = new Map();   // (tab id → when its blink began)
function blinkTabs(list){
  const bar = document.getElementById('tabBar');
  if (!bar || !list.length) return;
  const at = performance.now(), ids = new Set(list.map(t=> t.id));
  ids.forEach(id=> _blinks.set(id, at));
  const els = [...bar.querySelectorAll('.ptab:not(.is-on)')].filter(el=> ids.has(el.dataset.id));
  els.forEach(unblink);
  void bar.offsetWidth;   // (restarted: one blinking still begins again from its first pulse)
  els.forEach(el=> el.classList.add('ptab-blink'));
  // (the first of them in the strip, and the last too where both fit)
  if (els.length){ intoStrip(bar, els[els.length - 1]); intoStrip(bar, els[0]); }
}
function unblink(el){ el.classList.remove('ptab-blink'); el.style.animationDelay = ''; }
// A tab drawn anew while it blinks: on from where it was.
function blinkOn(el, t, on){
  const at = _blinks.get(t.id);
  if (at === undefined) return;
  const since = performance.now() - at;
  if (on || since >= BLINK_MS){ _blinks.delete(t.id); return; }
  el.classList.add('ptab-blink');
  el.style.animationDelay = -since + 'ms';
}

// One delegated handler for the whole bar: the close button first, then the tab.
// A drag that actually moved swallows the click that follows it, so a reorder
// never doubles as an activation.
function initBar(){
  const bar = document.getElementById('tabBar');
  if (!bar) return;
  bar.addEventListener('click', e=>{
    const x = e.target.closest('.ptab-x');
    const el = e.target.closest('.ptab');
    if (!el) return;
    if (x){ e.stopPropagation(); requestClose(el.dataset.id); return; }
    if (_dragMoved){ _dragMoved = false; return; }
    // (a tab other than the one on show taken a microtask after the click, as to v521 behind
    // the check of a job in a module's one instance: clicks dispatched in one task each act on
    // the bar they were found in, not on the one the first drew anew)
    const id = el.dataset.id;
    if (id === _activeId) activateTab(id); else queueMicrotask(()=> activateTab(id));
  });
  // (a blink over: the tab as it was, so that nothing plays it again, a change of the system's
  // motion setting included)
  bar.addEventListener('animationend', e=>{
    if (!e.target.classList.contains('ptab-blink')) return;
    _blinks.delete(e.target.dataset.id);
    unblink(e.target);
  });
  bar.addEventListener('scroll', tabArrows, { passive: true });
  window.addEventListener('resize', tabArrows);
  bar.parentElement.addEventListener('click', e=>{ const pg = e.target.closest('.tab-page'); if (pg) turnPage(bar, +pg.dataset.page); });
  // Tabs past the strip's width scroll in it, its scrollbar hidden: the wheel scrolls it
  // sideways too (a mouse had no way along it; a trackpad's sideways swipe is the
  // browser's own), and at its end the page as before.
  bar.addEventListener('wheel', e=>{
    if (e.ctrlKey || bar.scrollWidth <= bar.clientWidth || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
    const was = bar.scrollLeft;
    bar.scrollLeft += e.deltaY*(e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? bar.clientWidth : 1);
    if (bar.scrollLeft !== was) e.preventDefault();
  }, { passive: false });
  initDrag(bar);
}

/* ---- Drag to reorder (Chrome-style) ----------------------------------------
   Pointer-driven: the grabbed tab follows the cursor while the others slide to
   open a gap; on release the array is reordered and persisted. Only reorders
   within the bar — no cross-window drag. */
const TAB_GAP = 6;   // matches .tab-bar gap
let _drag = null;
let _dragMoved = false;
const tabDragged = ()=> !!(_drag && _drag.moved);   // (a tab's menu none meanwhile: sessions.js)
function initDrag(bar){
  bar.addEventListener('pointerdown', e=>{
    if (e.button !== 0) return;
    const el = e.target.closest('.ptab');
    if (!el || e.target.closest('.ptab-x')) return;
    const tabs = [...bar.querySelectorAll('.ptab')];
    const idx = tabs.indexOf(el);
    _drag = { pointerId: e.pointerId, el, startX: e.clientX, tabs,
              rects: tabs.map(t=> t.getBoundingClientRect()), idx, target: idx, moved: false, captured: false };
    _dragMoved = false;
  });
  bar.addEventListener('pointermove', e=>{
    const d = _drag; if (!d) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) < 4) return;
    if (!d.moved){
      d.moved = true;
      d.el.classList.add('ptab-dragging');
      // Capture only once a real drag begins — capturing on pointerdown would
      // redirect the click after a plain tap to the bar, breaking activation.
      try { bar.setPointerCapture(d.pointerId); d.captured = true; } catch(err){}
    }
    d.el.style.transform = `translateX(${dx}px)`;
    const w = d.rects[d.idx].width;
    // Symmetric by construction: a neighbour steps aside as soon as the drag passes
    // half a slot towards it, the same distance left as right (comparing against the
    // neighbours' own centres would instead need a full slot in each direction).
    const slot = w + TAB_GAP;
    const target = Math.max(0, Math.min(d.tabs.length - 1, d.idx + Math.round(dx / slot)));
    d.target = target;
    d.tabs.forEach((t, i)=>{
      if (i === d.idx) return;
      let shift = 0;
      if (target > d.idx && i > d.idx && i <= target) shift = -(w + TAB_GAP);
      else if (target < d.idx && i >= target && i < d.idx) shift = w + TAB_GAP;
      t.style.transition = 'transform .15s';
      t.style.transform = shift ? `translateX(${shift}px)` : '';
    });
  });
  const finish = ()=>{
    const d = _drag; if (!d) return;
    _drag = null;
    if (d.captured){ try { bar.releasePointerCapture(d.pointerId); } catch(err){} }
    // Inline transforms are cleared here directly, so a plain click (no move) needs
    // no re-render — re-rendering would detach the element the click then fires on.
    d.tabs.forEach(t=>{ t.style.transform = ''; t.style.transition = ''; t.classList.remove('ptab-dragging'); });
    if (d.moved && d.target !== d.idx){ _dragMoved = true; moveTab(d.el.dataset.id, d.target); }
  };
  bar.addEventListener('pointerup', finish);
  bar.addEventListener('pointercancel', finish);
}
// Move a tab to a new index in the bar order, then persist the new order: its record alone,
// its order a number between its new neighbours' (should none be left between them, every
// tab numbered by its place again, and those changed written).
function moveTab(id, to){
  const from = tabIndex(id);
  if (from < 0 || to === from){ renderTabs(); return; }
  const [t] = TABS.splice(from, 1);
  TABS.splice(to, 0, t);
  const a = TABS[to-1], b = TABS[to+1], o = a && b ? (a.order + b.order)/2 : a ? a.order + 1 : b ? b.order - 1 : t.order;
  if ((a && !(o > a.order)) || (b && !(o < b.order))) TABS.forEach((x, k)=>{ x.order = k; });
  else t.order = o;
  renderTabs();
  persistMoved();
}

// Is there any work in this tab to lose? For a tab awake its instance answers
// directly; a parked one is empty when its state still matches the pristine
// default (a typed name lives on the record, not in the module state).
function isEmpty(t){
  if (isLive(t)) return !moduleHasData(t.id);
  if (!t.state) return true;
  // (a parked state's bytes are arrays, which JSON would write a key a byte: none in a default)
  try { return JSON.stringify(t.state, (k, x)=> x instanceof Uint8Array ? 0 : x) === JSON.stringify(defaultState(t.module)); }
  catch(e){ return false; }
}

/* Closing prompts to save unless the tab is already saved and unchanged.
   sessions.js supplies the save routine (it owns the project store), which saves the
   tab whether it is on show or not, awake or asleep (to v517 the tab was shown first, its
   state loaded into its module). A job going on in it stops only if the user says so. */
let _saveForClose = null, _closeConflict = null;
function onCloseSave(fn){ _saveForClose = fn; }
// (a tab in conflict with changes not saved, closed: said so by sessions.js, its banner closing it, v598)
function onCloseConflict(fn){ _closeConflict = fn; }
async function requestClose(id){
  const t = tabById(id);
  if (!t) return;
  // (the tab on show a microtask after the click, as to v521: a close of another tab
  // dispatched in the same task still finds its button in the bar)
  if (t.id === _activeId) await null;
  const running = t.inst && moduleBusy(t.id);
  if (running && !await confirmBanner(running + ' is running in “' + (t.title || UNTITLED) + '”: closing this tab stops it.', 'Stop it and close')) return;
  // Nothing to lose: an empty file list (whatever the name says) or a saved project
  // with no pending change closes straight away.
  if (isEmpty(t) || (t.projectId && !t.dirty)){ closeTab(id); return; }
  if (t.conflict && _closeConflict){ _closeConflict(t); return; }
  const res = await confirmBanner('Save “'+t.title+'” before closing?', 'Save', "Don't save");
  if (res === false) return;                               // cancel
  if (res === true){
    if (!_saveForClose) return;
    if (t.id === _activeId){ const w = ensureLive(); if (w) await w; }   // (its deferred load, now)
    if (!await _saveForClose(t)) return;                   // save aborted → keep the tab
    if (t.dirty) return;   // (changed while it was written, v517: the change is kept, unsaved)
  }
  closeTab(id);
}
/* Several tabs closed (a tab's menu: Close others, Close tabs to the right, Close all;
   sessions.js, v642), one after the other, each as its × closes it (requestClose: asked about its
   job and its unsaved changes; one kept by the answer stays, the next asked all the same). The
   tab on show the last, so that none put on show by a close is woken only to be closed: the one
   before it then, one kept. */
async function closeTabs(ids){
  const shown = ids.includes(_activeId) ? _activeId : null;
  for (const id of ids) if (id !== shown) await requestClose(id);
  if (shown) await requestClose(shown);
}

// Home technique cards: each opens a blank project of that technique in a new tab. They,
// and the "+" new project's, in the modules' order (utils.js orderModuleCards: Custom last).
function initHomeCards(){
  orderModuleCards();
  document.querySelectorAll('.home-card[data-go]').forEach(c=>{
    c.addEventListener('click', ()=> openTab({ module: c.dataset.go }));
  });
}

/* ---- Startup restore ------------------------------------------------------ */
async function initTabs(){
  initBar();
  initHomeCards();
  // The records with their files' bytes, read together (v517), once the journal is applied (db.js,
  // v598: what this window, or another, wrote at once as it went); none at all should they not read:
  // the records stay as they are, for the next load. A file whose bytes are not stored any more comes
  // back without them (its module says so where they are needed). The conflicts this window shows
  // (db.js takeConflicts): each its tab's changes, in place of its record's.
  let recs = [], states = [], missing = 0, kept = [];
  // (a tab of SEM not on show comes back asleep holding its files' references, not their
  // bytes: read as it wakes, lighten; its files not stored are said then)
  try {
    ({ recs, states, missing } = await allTabStates(r=> dropsBytes(r.module) && !r.active)); kept = await takeConflicts();
    try { _hint = localStorage.getItem(RESTORE_KEY) === '1'; } catch(e){ _hint = false; }
  }
  catch(e){ notice('Your open tabs could not be read from this browser\'s storage: they are kept as they are for the next load.'); }
  if (missing) notice(`Your open tabs: ${missing} of their files ${missing > 1 ? 'are' : 'is'} not stored in this browser any more: ${missing > 1 ? 'they come back without their' : 'it comes back without its'} bytes; ${takeThem(missing)}.`);
  // (each its order, its being on show and what it showed as its record holds them, and what its
  // record holds of its place, its being on show and what it shows: rec, recShows, the records written
  // again only where those change, those alone (placeRec, v594), or whole where they hold bytes not
  // hashed, written at once as the page went: db.js putRecNow's `inline`, v592)
  const tabOfRec = (r, state)=>{
    const own = r.shows === undefined ? null : r.shows, shows = own && typeof own === 'object' && !Array.isArray(own) ? own : null;
    return { id:r.id, module:r.module, title:r.title || UNTITLED, projectId:r.projectId || null, dirty:!!r.dirty, state, hist:null, inst:null, hidAt:0, seenAt:0,
      order: r.order, shows, recShows: JSON.stringify(own), ver:0, wrote:0, placing:0, conflict: null, quiet: false,
      sbase: nul(r.rev), chain: [], fresh: false, trev: nul(r.trev), pbase: nul(r.pbase), naming: 0, nameBase: null, linking: 0, settling: false,
      rec: r.inline ? null : { order: r.order, active: !!r.active } };
  };
  const made = recs.map((r, i)=> r && MODULES.includes(r.module) ? { r, t: tabOfRec(r, states[i] || null) } : null).filter(Boolean);
  // (a conflict's tab: its changes, its name, its mark and its project; one whose record is gone, a tab
  // of its own past the others, none written till its conflict ends)
  kept.forEach(k=>{
    if (!k.rec || !MODULES.includes(k.rec.module)) return;
    let x = made.find(x=> x.t.id === k.tab);
    if (!x){ x = { r: { id: k.tab, module: k.rec.module, active: false }, t: { ...tabOfRec({ ...k.rec, id: k.tab }, null), order: Infinity, rec: null } }; made.push(x); }
    Object.assign(x.t, { title: k.rec.title || UNTITLED, projectId: k.rec.projectId || null, dirty: !!k.rec.dirty, state: k.state,
      conflict: { store: k.store, id: k.id, by: k.by } });
  });
  const rest = made.filter(x=> !tabById(x.r.id)).sort((a,b)=> (a.t.order||0) - (b.t.order||0));
  if (!rest.length){ renderTabs(); restored(); afterPaint(revealApp); return; }
  // (an order that does not rise from the tab before it, or is no number: one past that tab's,
  // and written; two windows' tabs opened at once, or a record of another hand: v517's rise
  // one by one)
  rest.forEach((x, k)=>{ const o = x.t.order, p = k ? rest[k-1].t.order : 0; if (!Number.isFinite(o) || (k && !(o > p))) x.t.order = k ? p + 1 : 0; });
  // Tabs opened while the records were being read (an upgrade held back by a window of an
  // older version, which can last): they stay as they are, the one on show live, and the
  // tabs restored are put before them, parked. To v516 the restore took the module from
  // the tab on show, whose work was then lost. (theirs numbered past the last restored, and
  // written; a record restored on show, written so no longer)
  if (TABS.length){
    let o = rest[rest.length - 1].t.order;
    TABS.forEach(t=>{ t.order = ++o; });
    TABS.unshift(...rest.map(x=> x.t)); rest.forEach(x=> held(x.t)); renderTabs(); persistMoved(); restored(); afterPaint(revealApp); return;
  }
  _restoring = true;
  rest.forEach(x=>{ TABS.push(x.t); held(x.t); });
  // (two records on show, only of two windows of the app on one database (each writes its own):
  // the one written last, the tab on show last in either, as the window that went last had it,
  // its being on show written at once as it went; one window keeps one)
  const wanted = rest.filter(x=> x.r.active).sort((a, b)=> (b.r.updatedAt||0) - (a.r.updatedAt||0))[0] || rest[0];
  _activeId = wanted.t.id;
  const at = tabById(_activeId);
  renderTabs();                          // tab bar + titles
  // (a fixed section shown as the page went, its address's, shown again, the tab behind it asleep
  // till it is shown from there, loadTabIfActive)
  if (location.hash.slice(1) !== shownSection()){
    goTab(at.module);                    // build the (empty) module shell
    syncProjectBar(at);                  // project bar built now, not piecemeal after
    showModuleLoader();                  // spinner over the content area while it loads
  }
  restored();
  // Reveal the fully-assembled shell in one fade, THEN run the heavy restore a paint
  // later — so the user sees a complete shell appear at once (not built piecemeal),
  // and the charts fill in after, without freezing the boot.
  requestAnimationFrame(()=>{
    revealApp();
    // (then the records whose place or being on show the restore changed, those alone)
    requestAnimationFrame(()=>{ loadTabIfActive(at); _restoring = false; persistMoved(); });
  });
}

/* ---- Conflicts (v598) ----
   Two windows of the app on one database writing one record (db.js: a record a newer version of the
   app wrote is never written over; else the first change saved wins, v599): a write of a tab's
   record not made, another window's change made since it was read here (its autosave, or one made at
   once as the page went), or a project's save made from it so, puts the tab in conflict, saying nothing then: a
   small mark on the tab, its reason in the tab's tooltip; its changes kept, written as its conflict
   in place of its record from then on (writeRec), at a reload too (initTabs). Its next Save, its close
   and the window's close say so (sessions.js), and a Save as or a discard alone ends it. */
// (why, in words)
const conflictWhy = c => c.by === 'version' ? 'saved by a newer version of DataTreat' : 'changed in another window';
function conflictOn(t, c){
  if (t.conflict || !tabById(t.id)) return;
  t.conflict = c; t.ver++;
  renderTabs();
  persistTab(t);
}
// A write of a tab's record not made: in conflict; a write of what is stored elsewhere (quiet), the
// tab takes the record as it is instead, where the user changed nothing since. (its place as the record holds it)
onTabLost((id, r, o)=>{
  const t = tabById(id);
  if (!t) return;
  t.rec = { order: r.order, active: !!r.active }; t.recShows = JSON.stringify(r.shows === undefined ? null : r.shows);
  if (o.quiet){ readTabRec(id).then(got=>{ if (got && tabById(id) && !t.conflict && !t.fresh) take(t, got.state, got.rec, false); }).catch(()=>{}); return; }
  conflictOn(t, o.conflict);
});
/* A tab given what is stored elsewhere (its conflict's changes discarded: discardTab): its state as
   park gives it, and r's name, mark, project and the save it is based on; its history let go (it held
   these changes), its job stopped. `owed`: its record written so, quietly, a change of the user's (a
   project's save taken: where that write is not made, the tab takes the record instead), its name so
   too; else what its record holds, its revisions and its place too. Woken again where it is on show. */
let _onTaken = null;
const onTabTaken = fn =>{ _onTaken = fn; };
function take(t, state, r, owed){
  if (t.inst && moduleBusy(t.id)) stopModule(t.id);
  const shown = t.id === _activeId && !_onFixed && !!t.inst;
  dropInst(t);
  const named = t.title !== (r.title || UNTITLED);
  t.state = state; t.hist = null; t.waking = null;
  t.title = r.title || UNTITLED; t.dirty = !!r.dirty; t.projectId = r.projectId || null; t.pbase = nul(r.pbase);
  if (owed){ t.ver++; t.fresh = true; t.quiet = true; }
  else {
    t.wrote = t.ver; t.sbase = nul(r.rev); t.chain = []; t.trev = nul(r.trev); t.fresh = false;
    t.rec = { order: r.order, active: !!r.active }; t.recShows = JSON.stringify(r.shows === undefined ? null : r.shows);
  }
  held(t);
  if (_onTaken){ try { _onTaken(t); } catch(e){} }
  renderTabs();
  if (t.id === _activeId) syncProjectBar(t);
  if (owed){ persistTab(t); if (named) nameRec(t); }
  if (shown){ showModuleLoader(); afterPaint(()=> loadTabIfActive(t)); }
  else lighten(t);
}
/* A tab's conflict ended, its changes discarded (sessions.js): the tab takes what is stored now: its
   record (a write of its record not made), or the project's save (a save made from it not made: saved
   and unchanged, its record written so, a change of the user's). Where that is gone (closed, or
   the project deleted, in another window), the tab closes. A promise. */
async function discardTab(t){
  const c = t.conflict;
  if (!c) return;
  const tab = c.id === t.id;
  let got;
  try { got = tab ? await readTabRec(t.id) : await readProject(c.id); } catch(e){ return; }
  if (t.conflict !== c || !tabById(t.id)) return;
  t.conflict = null;
  dropConflict(t.id);
  if (!got) closeTab(t.id);
  else if (tab) take(t, got.state, got.rec, false);
  else take(t, got.state, { title: got.rec.title, dirty: false, projectId: c.id, pbase: got.rec.rev }, true);
}

/* ---- Settings › Tabs in the background ---------------------------------------
   The minutes a tab is left awake hidden, and the number of tabs awake at most, the one on
   show among them. A change applies at once. */
(function initTabSettings(){
  const $ = id => document.getElementById(id);
  const min = $('settingSleepMin'), max = $('settingAwakeMax');
  if (!min || !max) return;
  // (numeric fields, utils.js numField: the minutes from 0.1 to 1440, the tabs a whole number
  // from 1 to 1000; else refused, as it was)
  const take = k => v =>{ settings[k] = v; saveSettings(); keepLimits(); };
  numField(min, { min: 0.1, max: 1440 }, take('sleepMin'));
  numField(max, { min: 1, max: 1000, whole: true }, take('awakeMax'));
  min.value = numText(settings.sleepMin); max.value = numText(settings.awakeMax);
})();

export { TABS, UNTITLED, activeTab, tabById, tabByProject, openTab, activateTab, blinkTabs,
         closeTab, closeTabs, tabDragged, closeKept, reopenTab, setTabTitle, setTabDirty, setTabProject, renderTabs,
         onTabActivated, onTabLoaded, onTabTaken, onCloseSave, onCloseConflict, initTabs, persistTab, persistMoved, owed, isRestoring,
         isLive, ensureLive, notice, notStored, tabOf, stateOf, isEmpty, tabsGoing, conflictOn, discardTab, ask,
         keepLimits as sleepTick, tabsNow, underLoader, restored };
