/* =========================================================
   INDEXEDDB + STATE ENCODING
   Shared by the tab manager (open project tabs) and the project manager (saved
   projects). Kept in its own module so neither has to import the other.

   Stores
     sessions — saved projects, keyed by id.
     tabs     — the open project tabs, keyed by id: the working state that comes
                back on the next load.
     bytes    — the files' own bytes (v517): a Uint8Array each, keyed by its SHA-256 in
                hex, written once whatever number of projects and tabs hold it. A record
                of sessions or tabs holds the hashes in its state, and in refs (indexed:
                what the sweep keeps), and is written in one transaction with the bytes
                the store lacks. To v516 every record held its files' bytes as base64,
                written whole at each autosave, tab switch and save: 92 MB, some 550 ms of
                the page's thread, for eight 2048² 16-bit SEM images.
     journal — the writes and deletes made at once as a page goes or is hidden (v598), under keys
                of their own, applied to the records by the rule (below) as a page loads or as
                another window hears of them; and the conflicts, the changes a window could not
                save (a tab's), kept till its user saves them as a new project or discards them.
     held     — the hashes a window open now holds in the page with their bytes let go (a SEM tab
                asleep), under its id: the sweep keeps them while that window is open (v598).
   Only putRec, putRecNow and rehashProject write a state holding hashes, its refs with it (patchRec keeps a
   record's state and refs as stored, adding to its refs): a record put any other way with
   {__t:'u8'|'b64', h} in it and no refs loses those bytes at the next sweep. A tab
   asleep may hold such references in the page too, its bytes let go (v518: unload, load). A
   file's bytes are never changed once read (the modules only read them, as utils.js
   bytesKey takes for granted too): their hash is taken once per array and kept.
   Two windows writing one record (v599, the user's rule): each record carries its revision (rev),
   a new one at each change the user makes to what it holds (not at a write of what a job worked
   out, of the same by its hashes, of a tab's place or of what it shows), and the version of the app
   that wrote it (appVer). A window remembers of each record the revision it is based on, the one it
   read or its own last write made, and writes or deletes only on that revision (or where there is no
   record: a creation): the first to save wins, the window that started from a copy superseded since
   is told (onTabLost, onProjectLost: its tab in conflict). A record a newer version of the app wrote
   is never written over by an older one. A name has a revision of its own (trev), written alone (a
   rename), which a write of the rest keeps; a tab's mark, its project and the save it is based on
   (dirty, projectId, pbase) go with the revision they were set on (to v598 the later change won,
   whatever copy it was made on). A record of an older DataTreat, with none, is of revision null,
   version 0.
========================================================= */
const DB_NAME = 'datatreat', STORE = 'sessions', TABS_STORE = 'tabs', BYTES = 'bytes', JOURNAL = 'journal', HELD = 'held', DB_VER = 5;
const inPage = typeof document !== 'undefined';
// The app's version, its footer's number (v598: 598); 0 where there is none (Node).
const APP_VER = (()=>{ try { return +/\d+/.exec(document.querySelector('.app-version').textContent)[0] || 0; } catch(e){ return 0; } })();
const uid = ()=> Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
/* A write's footing on the record as stored, op { rev, base } (a delete's of no rev; base: the
   revision it is made on, or those this window asked to write since the one it read, any of them):
   'newer' (the record written by a newer version of the app: never written over), 'made' (no record,
   or one of its bases, or this very revision: made), 'kept' (a write of no change of the user's, its
   rev the one it read, its first base, on a record changed since: not made, nothing lost), 'lost' (a change made on a
   copy superseded since: not made, its window in conflict). `ver`: the version it is written by. */
const basesOf = op => (Array.isArray(op.base) ? op.base : [op.base]).map(b=> b == null ? null : b);
function footing(op, r, ver = APP_VER){
  if (!r) return 'made';
  if ((+r.appVer || 0) > ver) return 'newer';
  const now = r.rev == null ? null : r.rev, bases = basesOf(op);
  if (bases.includes(now) || (op.rev != null && now === op.rev)) return 'made';
  return op.rev !== undefined && (op.rev == null ? null : op.rev) === bases[0] ? 'kept' : 'lost';
}
// (what a record that won did it by: a newer version of the app, or a change of another window's)
const byWhat = r => (+r.appVer || 0) > APP_VER ? 'version' : 'changed';

/* The origin's storage asked to be kept (v518), once a load, as this module loads, where it
   is not so already: without it a browser short of disk space may clear the origin's
   IndexedDB, the projects saved, the open tabs and, since v518, the only copy of a SEM tab
   asleep's files. Nothing is said either way: Chrome and Edge grant it or not by their own
   measures (an app installed, a site bookmarked or much used), asking nothing; Firefox may
   ask the user, in its own words. A browser without the API (a page not served over https
   or localhost has none) is left as it is. */
function keepStorage(){
  try {
    const s = globalThis.navigator && navigator.storage;
    if (s && typeof s.persisted === 'function' && typeof s.persist === 'function')
      s.persisted().then(p=> p || s.persist()).catch(()=>{});
  } catch(e){}
}
keepStorage();

/* One connection, opened once and kept (to v516 each call opened one of its own, never
   closed, which held back any upgrade until they were collected). Its upgrade waits while
   a window of an older version keeps a connection (onDbBlocked tells this window so); a
   window of a newer version asking for its own has this one write out what it holds
   (onDbClosing: the open tabs; two seconds at most) and close it (onDbClosed). DB_VER is
   one way: an older DataTreat cannot open the database once a newer one has (VersionError:
   it shows no tab and no project, and writes nothing). */
let _db = null, _conn = null, _blocked = false;
const _on = {};
const tell = k =>{ if (_on[k]){ try { _on[k](); } catch(e){} } };
function idb(){
  if (_db) return _db;
  const p = new Promise((resolve, reject)=>{
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = (ev)=>{
      const db = req.result, t = ev.target.transaction;
      if (!db.objectStoreNames.contains(STORE)){
        const os = db.createObjectStore(STORE, { keyPath:'id' });
        os.createIndex('module', 'module', { unique:false });
      }
      if (!db.objectStoreNames.contains(TABS_STORE)) db.createObjectStore(TABS_STORE, { keyPath:'id' });
      // (v4: the bytes, and the hashes each record holds indexed; the records already
      // stored are left as they are, read in their own form, written in the new at their
      // next write)
      if (!db.objectStoreNames.contains(BYTES)) db.createObjectStore(BYTES);
      // (v5: the journal, its keys given, and the hashes held by the windows open)
      if (!db.objectStoreNames.contains(JOURNAL)) db.createObjectStore(JOURNAL);
      if (!db.objectStoreNames.contains(HELD)) db.createObjectStore(HELD, { keyPath:'id' });
      for (const s of [STORE, TABS_STORE, HELD]){
        const os = t.objectStore(s);
        if (!os.indexNames.contains('refs')) os.createIndex('refs', 'refs', { unique:false, multiEntry:true });
      }
    };
    req.onblocked = ()=>{ _blocked = true; tell('blocked'); };
    req.onsuccess = ()=>{
      const db = req.result;
      _blocked = false; _conn = db;
      let going = false;
      db.onversionchange = ()=>{
        if (going) return;
        going = true;
        tell('closing');
        Promise.race([_queue, new Promise(r=> setTimeout(r, 2000))]).then(()=>{
          db.close(); if (_conn === db){ _conn = null; _db = null; } tell('closed');
        });
      };
      db.onclose = ()=>{ if (_conn === db){ _conn = null; _db = null; } };
      resolve(db);
    };
    req.onerror = ()=>{ _blocked = false; if (_db === p) _db = null; reject(req.error); };
  });
  _db = p;
  return p;
}
// (the database is opened as this module loads, to apply the journal: held back before its window listens, told then)
const onDbBlocked = fn =>{ _on.blocked = fn; if (_blocked) tell('blocked'); };
const onDbClosing = fn =>{ _on.closing = fn; };
const onDbClosed = fn =>{ _on.closed = fn; };
// The upgrade still waits on a window of an older version: nothing reads or writes yet.
const dbBlocked = ()=> _blocked;

async function txRun(stores, mode, fn, again = true){
  const db = await idb();
  let t;
  try { t = db.transaction(stores, mode); }
  catch(e){
    // (a connection the browser closed without a word, as WebKit's after a while in the
    // background: let go, and one opened again, once)
    if (again && e && e.name === 'InvalidStateError'){ if (_conn === db){ _conn = null; _db = null; } return txRun(stores, mode, fn, false); }
    throw e;
  }
  return new Promise((resolve, reject)=>{
    let out;
    t.oncomplete = ()=> resolve(out);
    t.onerror = ()=> reject(t.failed || t.error);
    t.onabort = ()=> reject(t.failed || t.error);
    try { Promise.resolve(fn(t)).then(v=>{ out = v; }, ()=>{}); }   // (a request's error fails the transaction too)
    catch(e){ try { t.abort(); } catch(e2){} reject(e); }
  });
}
// A request's callback in transaction t: should it throw (a store refusing a write), the transaction
// aborted, its promise rejected with that error (as one thrown as the transaction begins).
const step = (t, fn)=> ()=>{ try { fn(); } catch(e){ t.failed = e; try { t.abort(); } catch(e2){} } };
const reqP = r => new Promise((res, rej)=>{ r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); });
/* Every write, delete and sweep in the order called: a write whose bytes are still being
   hashed is not overtaken by a later one of the same record, nor a tab's last write by the
   delete of its close (to v516 each was a transaction of its own at once). Reads are not
   queued: one that must see a write awaits it, as before. */
let _queue = Promise.resolve();
function queued(fn){ const p = _queue.then(fn); _queue = p.catch(()=>{}); return p; }

/* ---- This window, the others (v598) ----
   WIN, this page's id; PREV, that of the page this window showed before it (a reload, the browser's
   restore): its conflicts and what it kept as it went are this one's (sessionStorage), but where that
   page's window is still open (a window duplicated, its sessionStorage copied: dup, v599). Each page
   holds a Web Lock of its id while it is open, let go by the browser as it goes however it goes, or by
   the page as it is about to (unlock): the sweep tells by them the windows open now (liveWindows),
   whose held hashes it keeps; a browser without Web Locks writes no held entry. A BroadcastChannel
   tells the other windows of the journal's entries written (applied there: reconcile) and of the
   bytes swept (no longer stored: _have). Nothing is read or written before the app's version is
   checked (boot-body.js dtFresh: a newer one taken first, the page reloaded into it, v599). */
const WIN = uid(), WIN_KEY = 'datatreat-window', LOCK = 'datatreat-window ', CONFLICT = 'conflict';
const PREV = (()=>{
  if (!inPage) return null;
  try { const p = window.sessionStorage.getItem(WIN_KEY); window.sessionStorage.setItem(WIN_KEY, WIN); return p; } catch(e){ return null; }
})();
const fresh = inPage && window.dtFresh && typeof window.dtFresh.then === 'function' ? window.dtFresh : Promise.resolve();
const lockable = (()=>{ try { return !!(inPage && navigator.locks && typeof navigator.locks.request === 'function'); } catch(e){ return false; } })();
let _unlock = null;
// (this page's lock asked for: true once held)
const lockOn = ()=> new Promise(ok=>{ navigator.locks.request(LOCK + WIN, ()=>{ ok(true); return new Promise(r=>{ _unlock = r; }); }).catch(()=> ok(false)); });
let _alive = lockable ? fresh.then(lockOn) : null;
/* The lock let go as the page is about to go (beforeunload): Chromium ends then the writes a page that
   holds one makes at once as it goes, a tab just opened lost at a reload one time in three (measured
   for v598). Taken again three seconds on should the page still be there (the user stayed, or the
   navigation was given up: v599, to v598 at its next press or key), or back from the back-forward
   cache; till then it writes no held entry, and the sweep of another window may take it for closed. */
const RELOCK_MS = 3000;
function unlock(){
  if (!_unlock) return;
  _unlock(); _unlock = null; _alive = null;
  setTimeout(relock, RELOCK_MS);
}
function relock(){ if (!_alive) _alive = lockOn(); }
if (lockable){ window.addEventListener('beforeunload', unlock); window.addEventListener('pageshow', e=>{ if (e.persisted) relock(); }); }
// (this window's lock held: its held entries can be written)
const holding = async ()=> !!_alive && await _alive;
// The ids of the windows of the app open now, this one's among them; null where the browser cannot tell.
async function liveWindows(){
  if (!lockable) return null;
  try {
    const q = await navigator.locks.query(), out = new Set((q.held || []).map(l=> l.name || '').filter(n=> n.startsWith(LOCK)).map(n=> n.slice(LOCK.length)));
    return out.add(WIN);
  } catch(e){ return null; }
}
// (the window this one was before still open, a second on: this one a duplicate of it)
async function prevOpen(){
  if (!PREV || !lockable) return false;
  for (let i = 0; i < 20; i++){
    const live = await liveWindows();
    if (!live || !live.has(PREV)) return false;
    await new Promise(r=> setTimeout(r, 50));
  }
  return true;
}
let dup = false;
const _bc = (()=>{ try { return inPage && typeof BroadcastChannel === 'function' ? new BroadcastChannel('datatreat') : null; } catch(e){ return null; } })();
const tellOthers = m =>{ try { if (_bc) _bc.postMessage(m); } catch(e){} };
if (_bc) _bc.onmessage = e =>{
  const m = e.data || {};
  if (m.k === 'journal') reconcile().catch(()=>{});
  else if (m.k === 'swept' && Array.isArray(m.hs)) m.hs.forEach(h=> _have.delete(h));
};
/* The hashes this window knows the bytes store holds (v598): all of them as the page loads (read with
   the journal applied), those it puts, finds or reads since, less those swept here or, as it is told,
   in another window. A write made at once as the page goes puts only the bytes not among them (to
   v597 all those of a record this window had not written: megabytes for a SEM project opened from the
   list, copied in that task). */
const _have = new Set();
// (a tab's hashes held by this window in the page, kept from the sweep while it is open: written with its record)
const holdIn = (t, id, refs)=> t.objectStore(HELD).put({ id: WIN + ' ' + id, win: WIN, refs, at: Date.now() });

/* What this window writes at once as its page goes, kept in its sessionStorage too, in that task
   (v599: to v598 only where the database could not be written, a delete or some fields): its next load
   applies it with the journal's entries, one entry once (by its key), so that a reload no longer
   depends on the database's transaction being done in time (a page going under a busy CPU), nor a
   database closed as it went (WebKit in the background) on the fields alone. Within about 3 MB of the
   window's own storage: an entry past it is the journal's alone, and, where that could not be written
   either, its tab's name kept, for the next load to say its latest changes were lost (lostAsWent).
   Let go as the write asked for after each is made, or as the next load has applied them. */
const CARRY_KEY = 'datatreat-journal', LOST_KEY = 'datatreat-lost', CARRY_MAX = 3e6;
const keyOf = k => JSON.stringify(k);
let _carry = (()=>{
  if (!inPage) return [];
  try {
    const v = JSON.parse(window.sessionStorage.getItem(CARRY_KEY));
    return Array.isArray(v) ? v.filter(c=> c && Array.isArray(c.k) && c.e && (c.e.store === STORE || c.e.store === TABS_STORE) && typeof c.e.id === 'string'
      && ['put', 'patch', 'delete', 'conflict'].includes(c.e.op)) : [];
  } catch(e){ return []; }
})();
function keepCarry(){
  try { if (_carry.length) window.sessionStorage.setItem(CARRY_KEY, JSON.stringify(_carry)); else window.sessionStorage.removeItem(CARRY_KEY); return true; }
  catch(e){ return false; }
}
function carry(es, journaled){
  if (!es.length) return true;
  const ks = new Set(es.map(([k])=> keyOf(k)));
  _carry = _carry.filter(c=> !ks.has(keyOf(c.k)));
  let size = _carry.reduce((n, c)=> n + JSON.stringify(c).length, 0), all = true;
  const lost = [];
  es.forEach(([k, e])=>{
    const c = { k, e }, n = JSON.stringify(c).length;
    if (size + n <= CARRY_MAX){ _carry.push(c); size += n; }
    else { all = false; if (!journaled && e.rec && e.op !== 'patch') lost.push(e.rec.title || ''); }
  });
  if (!keepCarry()){ _carry = _carry.filter(c=> !ks.has(keyOf(c.k))); keepCarry(); all = false; if (!journaled) es.forEach(([, e])=>{ if (e.rec) lost.push(e.rec.title || ''); }); }
  if (lost.length) try { window.sessionStorage.setItem(LOST_KEY, JSON.stringify([...lostKept(), ...lost])); } catch(e){}
  return all;
}
const lostKept = ()=>{ try { const v = JSON.parse(window.sessionStorage.getItem(LOST_KEY)); return Array.isArray(v) ? v.filter(x=> typeof x === 'string') : []; } catch(e){ return []; } };
// (those applied, or written after: let go)
function uncarry(ks){
  if (!ks.length || !_carry.length) return;
  const s = new Set(ks.map(keyOf)), n = _carry.length;
  _carry = _carry.filter(c=> !s.has(keyOf(c.k)));
  if (_carry.length !== n) keepCarry();
}
// The names of the tabs and projects whose latest changes this window's last page lost as it went (said once), let go.
async function lostAsWent(){
  await _loaded;
  const l = dup ? [] : lostKept();
  try { window.sessionStorage.removeItem(LOST_KEY); } catch(e){}
  return l;
}
// (the page come back as it was, from the browser's back-forward cache: what it kept is its own to make still)
if (inPage) window.addEventListener('pageshow', e=>{ if (e.persisted) uncarry(_carry.map(c=> c.k)); });

/* Entries written at once as the page goes or is hidden (v598): in the journal, each under a key of its
   own ([this window's id, its number]; a conflict under its tab's), never over a record, so that nothing
   is read first (a read's answer would come after a page gone) and nothing another window wrote since
   is put over; their bytes that the store is not known to hold (_have) in them, as encode writes them
   (storedNow's `have`), written by their hashes after, as a record's not hashed yet. In one transaction
   of the journal alone, begun and committed in the event's task, and in sessionStorage (carry); the
   other windows told. Applied by the rule as the next page loads, as another window hears of them, or
   by the write asked for after each (made if the page stays), which takes it out after (reconcile;
   unjournal). True where they are kept so, either way.
   A transaction of the journal is ever made whole as it begins (its requests asked for there, and
   committed: journalTx), never one that waits on a request's answer: a page that goes ends those
   (forced closed, aborted), and one of the journal's waiting behind it would end with it, a write
   made at once as the page went lost (seen with the bytes store in it, to a first draft of v598). */
function journalTx(mode, fn){ return txRun(JOURNAL, mode, t=>{ const out = fn(t.objectStore(JOURNAL)); if (t.commit) t.commit(); return out; }); }
function journalNow(es){
  let put = false;
  try {
    if (_conn){
      const t = _conn.transaction(JOURNAL, 'readwrite'), j = t.objectStore(JOURNAL);
      es.forEach(([k, e])=> j.put(e, k));
      if (t.commit) t.commit();
      put = true;
    }
  } catch(e){}
  const kept = carry(es, put);
  if (put) tellOthers({ k: 'journal' });
  return put || kept;
}
// (an entry of the journal: its key, and what it holds)
const entry = (store, id, op, n, o)=> [[WIN, n], { win: WIN, n, store, id, op, appVer: APP_VER, ...o }];
// (entries taken out, and others put: conflicts; in the order of the writes, or from one of them: unjournalTx)
const unjournalTx = (ks, puts)=> journalTx('readwrite', j=>{ ks.forEach(k=> j.delete(k)); puts.forEach(([k, e])=> j.put(e, k)); });
const unjournal = (ks, puts = [])=>{ uncarry(ks); return queued(()=> unjournalTx(ks, puts)).catch(()=>{}); };

/* A record as a write made on `r` (the record as stored, made: footing) writes it: its version this
   app's (`ver`), but where it changes nothing of the user's (that of the record, v599: a newer window's
   write by hashes does not keep an older one from writing it); its name the stored one, a rename being
   its own write, but a save's (o.retitle) where the name it was saved over (o.was) is still stored. */
function merged(w, r, o, ver = APP_VER){
  const out = { ...w, appVer: r && (w.rev == null ? null : w.rev) === basesOf(o)[0] ? (+r.appVer || 0) : ver };
  if (r && !(o.retitle && r.title === o.was)){ out.title = r.title; out.trev = r.trev; }
  return out;
}
/* Some fields put on `r` (o.kind): a name ('title': where its own revision is still the one it was
   renamed from, o.tbase, else 'lost'), a tab's mark, its project and the save it is based on ('link':
   where the record is still of the revision they were set on, o.rev, else 'kept'), a tab's place and
   what it shows (none asked). A record of a newer version: not written ('lost' for a rename, said).
   The record so, or why not. */
function patched(r, fields, o, ver = APP_VER){
  if ((+r.appVer || 0) > ver) return o.kind === 'title' ? 'lost' : 'kept';
  const now = k => r[k] == null ? null : r[k];
  if (o.kind === 'title' && now('trev') !== (o.tbase == null ? null : o.tbase) && now('trev') !== fields.trev) return 'lost';
  if (o.kind === 'link' && now('rev') !== (o.rev == null ? null : o.rev)) return 'kept';
  return { ...r, ...fields };
}

/* The journal's entries applied to the records (v598), each by the rule as its write would be, in the
   order each window made them: a whole record written, some fields put on the record as stored, a
   record deleted. One the record beats is not made; a whole record of a tab, or of a project with the
   tab it was saved from, is kept as that tab's conflict instead, its changes for its window to save as
   a new project or discard (takeConflicts). Read, applied in one transaction of both stores, then taken
   out (journalTx); applied again should the page go between (the same, by the rule). `extra`: what this
   window kept in sessionStorage as its last page went, one entry once with the journal's. Those of
   that page written as by this one (its version: a page that went for a newer version, v599). As this
   module loads (the records read after it: _loaded, with the keys of the bytes stored, _have), and as
   another window says it wrote some. */
const order = ([, a], [, b])=> a.win < b.win ? -1 : a.win > b.win ? 1 : a.n - b.n;
async function reconcileIn(extra){
  const got = [];
  await journalTx('readonly', j=>{ const q = j.getAll(), k = j.getAllKeys(); q.onsuccess = ()=>{ k.onsuccess = ()=> q.result.forEach((e, i)=> got.push([k.result[i], e])); }; });
  const seen = new Set(got.map(([k])=> keyOf(k)));
  const add = extra.filter(c=> !seen.has(keyOf(c.k))).map(c=> [c.k, c.e]);
  const es = [...got, ...add].filter(([, e])=> e.op !== 'conflict').sort(order);
  const kept = add.filter(([, e])=> e.op === 'conflict');
  if (es.length) await txRun([STORE, TABS_STORE], 'readwrite', t=>{
    const next = i =>{
      if (i === es.length) return;
      const e = es[i][1], ver = e.win === PREV && !dup ? Math.max(APP_VER, +e.appVer || 0) : +e.appVer || 0;
      const os = t.objectStore(e.store), g = os.get(e.id);
      g.onsuccess = step(t, ()=>{
        const r = g.result;
        if (e.op === 'put'){
          const f = footing({ rev: e.rec.rev, base: e.base }, r, ver);
          if (f === 'made') os.put(merged(e.rec, r, e, ver));
          else if ((f === 'lost' || f === 'newer') && !e.quiet){ const k = keptOf(e, r); if (k) kept.push([[CONFLICT, k.tab], k]); }
        } else if (r && e.op === 'patch'){
          const p = patched(r, e.fields, e, ver);
          if (typeof p === 'object') os.put(p);
        } else if (r && e.op === 'delete' && footing({ base: e.base }, r, ver) === 'made') os.delete(e.id);
        next(i + 1);
      });
    };
    next(0);
  });
  await unjournalTx(got.filter(([, e])=> e.op !== 'conflict').map(([k])=> k), kept);
}
const reconcile = ()=> queued(()=> reconcileIn([]));
// (a whole record of the journal beaten by r, as the conflict of its tab: that tab's record, or a project saved from it)
function keptOf(e, r){
  const k = { op: 'conflict', win: e.win, appVer: e.appVer, at: Date.now(), by: (+r.appVer || 0) > (+e.appVer || 0) ? 'version' : 'changed', store: e.store, id: e.id, refs: e.refs || [] };
  if (e.store === TABS_STORE) return { ...k, tab: e.id, rec: e.rec };
  if (!e.tab) return null;
  const { module, title, state } = e.rec;
  return { ...k, tab: e.tab, rec: { id: e.tab, module, title, projectId: e.id, dirty: true, state } };
}
/* As this module loads, once the app's version is checked (fresh), first of all the writes: whether
   this window is a duplicate of one still open (prevOpen: what it inherited of it let go, not made);
   the journal applied, with what this window kept as it went (the records read after it); the bytes
   stored known. */
const _loaded = inPage ? queued(async ()=>{
  await fresh;
  dup = await prevOpen();
  const was = dup ? [] : _carry;
  if (dup) uncarry(_carry.map(c=> c.k));
  await reconcileIn(was);
  uncarry(was.map(c=> c.k));
  await txRun(BYTES, 'readonly', t=>{ const k = t.objectStore(BYTES).getAllKeys(); k.onsuccess = ()=> k.result.forEach(h=> _have.add(h)); });
}).catch(()=>{}) : Promise.resolve();

/* ---- Conflicts (v598) ----
   A tab's changes that its window could not save: a write of its record that lost (its autosave, or a
   write made at once as the page went, applied after another window's change), or a project's save
   made from it that lost. Kept in the journal under its tab's id as long as the conflict lasts,
   written as the tab is (tabs.js writeRec, in place of its record, which keeps what won), so that none
   is lost before its user saves them as a new project or discards them, a reload of the window in
   between too; a window closed leaves them, let go a minute on by the sweep (v599: to v598 taken by the
   next window to load). c: { store, id, by } of the write that lost (by 'version': the record was
   written by a newer version of the app; 'changed': changed in another window since this one read
   it). */
const conflictRec = (rec, c, s)=> ({ op: 'conflict', win: WIN, appVer: APP_VER, at: Date.now(), by: c.by, store: c.store, id: c.id, tab: rec.id,
  rec: { ...unmarked(rec), state: s.state, refs: s.refs }, refs: s.refs });
// (its bytes put first, then the conflict: journalTx)
function putConflict(rec, c, also){
  const k = 'conflict ' + rec.id, n = ++_asked;
  return queued(async ()=>{
    let s = await stored(rec.state);
    if (also) s = withAlso(s, await stored(also));
    if ((_atOnce.get(k) || 0) > n) return;
    (await txRun(BYTES, 'readwrite', t=> putBytes(t, s.put))).forEach(h=> _have.add(h));
    await journalTx('readwrite', j=>{ j.put(conflictRec(rec, c, s), [CONFLICT, rec.id]); });
    uncarry([[CONFLICT, rec.id]]);
  });
}
// (as the page goes or is hidden: at once, as putRecNow)
function putConflictNow(rec, c, also){
  let s = storedNow(rec.state, true, _have);
  if (also) s = withAlso(s, storedNow(also, true, _have));
  if (!journalNow([[[CONFLICT, rec.id], conflictRec(rec, c, s)]])) return false;
  _atOnce.set('conflict ' + rec.id, ++_asked);
  return true;
}
// (saved as a new project, or discarded)
const dropConflict = id => unjournal([[CONFLICT, id]]);
/* The conflicts this page shows: its own, and those of the page this window showed before (a reload,
   the browser's restore; not of a window still open, duplicated), marked this page's; each its tab's
   record with its changes, its state as park gives it: { tab, store, id, by, rec, state, appVer }. */
async function takeConflicts(){
  await _loaded;
  const all = [];
  await journalTx('readonly', j=>{ const q = j.getAll(IDBKeyRange.bound([CONFLICT], [CONFLICT, []])); q.onsuccess = ()=> all.push(...q.result); });
  const out = all.filter(e=> e.win === WIN || (e.win === PREV && !dup));
  if (!out.length) return [];
  await unjournal([], out.map(e=> [[CONFLICT, e.tab], { ...e, win: WIN, at: Date.now() }]));
  const hs = new Set();
  out.forEach(e=> refsIn(e.rec.state, hs));
  const got = await readBytes(hs);
  return out.map(e=> ({ ...e, state: fill(e.rec.state, got) }));
}

/* ---- Saved projects ---- */
async function allProjects(){ await _loaded; return txRun(STORE, 'readonly', t=> reqP(t.objectStore(STORE).getAll())); }
/* A project's writes asked for and not done yet (a save, an import, a rename in the list: each
   waiting on the writes asked for before it, a file's bytes being hashed), by its id, in the order
   asked: { n, rec, o }, its record written whole (o: putRec's), or { n, fields, o }, its name
   (patchRec's); made at once as the page goes or is hidden (putProjectsNow, v597). */
const _owed = new Map();
// (w: the write putRec or patchRec has just been asked for, numbered so: _asked)
function owe(id, w, p){
  const l = _owed.get(id) || [];
  w.n = _asked; l.push(w); _owed.set(id, l);
  const done = ()=>{ l.splice(l.indexOf(w), 1); if (!l.length && _owed.get(id) === l) _owed.delete(id); };
  p.then(done, done);
  return p;
}
/* A project saved (rec, its revision a new one), on the revision o.base (none: a new one, or one
   written over by the user's choice: its revision as read), from the tab o.tab; o.retitle, o.was: its
   name given by the save, over the one saved before (merged). The record as written, or false where
   it lost (its tab told, onProjectLost). */
const putProject = (rec, o)=> owe(rec.id, { rec, o }, putRec(STORE, rec, o));
// (on the revision `base`; a delete refused leaves the project as it is: said, its tab back, sessions.js)
const deleteProject = (id, base)=> deleteRec(STORE, id, base, true);
const deleteProjectsNow = ()=> deleteNow(STORE);
/* A project renamed in the list: its name alone, a revision of its own (trev), on the record as
   stored now (to v516 the list's copy was written back whole, over what another window had saved
   since), where its name is still of the revision it was renamed from (tbase; v599). 'made', 'lost'
   (renamed since in another window, or a newer version's), 'gone'. */
const retitleProject = (id, title, updatedAt, tbase)=>{
  const fields = { title, updatedAt, trev: uid() }, o = { kind: 'title', tbase };
  return owe(id, { fields, o }, patchRec(STORE, id, fields, o));
};

/* ---- Open tabs ---- */
const putTabRec = (rec, o)=> putRec(TABS_STORE, rec, o);
const putTabRecNow = (rec, o)=> putRecNow(TABS_STORE, rec, o);
const patchTabRec = (id, fields, o)=> patchRec(TABS_STORE, id, fields, o);
const patchTabRecNow = (id, fields, o)=> patchNow(TABS_STORE, id, fields, o);
const deleteTabRec = (id, base)=> deleteRec(TABS_STORE, id, base);
const deleteTabRecsNow = ()=> deleteNow(TABS_STORE);
// A tab's record whose delete is asked and not done kept: that delete not made where it has not
// begun, nor at once as the page goes (the tab given back, its project's delete refused: tabs.js
// reopenTab, v597).
const keepTabRec = id =>{ _gone[TABS_STORE].delete(id); };

/* What a window does with a write of its that was not made (tabs.js, sessions.js): (id, the record
   stored, { tab, quiet, kept: one of no change on a record changed since, else the conflict:
   { store, id, by } for the tab whose changes it held }). */
const _lost = {};
const onTabLost = fn =>{ _lost[TABS_STORE] = fn; };
const onProjectLost = fn =>{ _lost[STORE] = fn; };
function tellLost(store, id, r, o){
  const f = _lost[store];
  if (f){ try { f(id, r, { ...o, conflict: { store, id, by: byWhat(r) } }); } catch(e){ console.warn('DataTreat:', e); } }
}

/* A record written with its state as stored (stored), in one transaction with the bytes
   it holds that the store lacks, looked for there and then (a sweep, here or in another
   window, may have taken them since): no record is ever left holding bytes not written,
   and a failure writes neither. The bytes go one file after the other, each from the
   callback of the one before: a task each, not megabytes copied in one. The record as stored is
   read first in that transaction: written only on the revision this window's write is based on
   (o.base; v599, the rule above: footing, merged), else not, false, its window told (tellLost; null
   for a write of no change of the user's on a record changed since: o.quiet's told too). `rec.rev`:
   its revision, a new one for a change of the user's, else o.base. `o.also`: a value whose bytes the
   record holds too without holding the value (a tab asleep: its state and its undo history), stored
   with it and kept from the sweep by its refs while it holds them, and by this window's held entry
   while it is open. `o.j`: the journal's entry of the write made at once it follows, taken out once
   it is made or has not been (journalTx). `o.tab`: a project's, the tab it is saved from. The record
   as written. */
const _wrote = new Map();   // store + id → the hashes this window last wrote in that record, or read in it (allTabStates)
// (a record's stored state with the bytes of `x`'s too: a tab asleep's history, `also`)
function withAlso(s, x){
  const put = new Map(s.put);
  x.put.forEach((get, h)=>{ if (!put.get(h)) put.set(h, get); });
  return { state: s.state, refs: [...new Set([...s.refs, ...x.refs])], put, inline: s.inline || x.inline };
}
let _asked = 0;              // the writes and deletes asked for so far, each its number
const _atOnce = new Map();   // store + id → the number of the write or delete of it made at once last (putRecNow, deleteNow); + ' ' + a kind of fields, of those (patchNow)
// (a record as it is written: one read and given back keeps no mark of a write at once, putRecNow's `inline`)
const unmarked = ({ inline, ...r })=> r;
function putRec(store, rec, o = {}){
  const k = store + ' ' + rec.id, n = ++_asked;
  return queued(async ()=>{
    let s = await stored(rec.state);
    if (o.also) s = withAlso(s, await stored(o.also));
    // (one made at once since this was asked for holds a newer state, its own write asked for after it)
    if ((_atOnce.get(k) || 0) > n) return true;
    const hold = !!o.also && await holding();
    let foot = null, out = null;
    const hs = await txRun([store, BYTES, ...(hold ? [HELD] : [])], 'readwrite', t=> new Promise(res=>{
      const os = t.objectStore(store), q = os.get(rec.id);
      q.onsuccess = step(t, ()=>{
        const r = q.result;
        foot = footing({ rev: rec.rev, base: o.base }, r);
        if (foot !== 'made'){ out = r; res([]); return; }
        const got = putBytes(t, s.put);
        out = merged({ ...unmarked(rec), state: s.state, refs: s.refs }, r, o);
        os.put(out);
        if (hold) holdIn(t, rec.id, s.refs);
        res(got);
      });
    }));
    if (o.j) unjournal([o.j]);
    if (foot === 'kept'){ if (o.quiet) tellLost(store, rec.id, out, { ...o, kept: true }); return null; }
    if (foot !== 'made'){ tellLost(store, rec.id, out, o); return false; }
    hs.forEach(h=> _have.add(h));
    wrote(k, s.refs);
    return out;
  });
}
// (the bytes of `put`, hash → what gives them, that the store lacks, looked for there and then:
// put in transaction t one file after the other, each from the callback of the one before; the
// hashes found or put, as they are, for _have once it is done)
function putBytes(t, put){
  const bs = t.objectStore(BYTES), todo = [...put], got = [];
  const next = ()=>{
    const it = todo.shift(); if (!it) return;
    const [h, get] = it, q = bs.getKey(h);
    q.onsuccess = ()=>{
      if (q.result !== undefined){ got.push(h); return next(); }
      const b = get && get();
      if (b) bs.put(exact(b), h).onsuccess = ()=>{ got.push(h); next(); };
      else { console.warn('DataTreat: the bytes ' + h + ' are not stored, and not here to store'); next(); }
    };
  };
  next();
  return got;
}
/* Some fields of a record written on the record as it is stored now, read and written in one
   transaction (v594), the rest of it as it is there (patched, o.kind: a name, a tab's mark, its
   project and the save it is based on, a tab's place, its being on show and what it shows: tabs.js
   placeRec, to v593 written with the state this window held, over the one another window wrote
   since); its revision and its version kept (v599). `o.also`: a value whose bytes the record holds
   too (putRec's), those the store lacks put with it, their hashes added to its refs and held. `o.j`,
   putRec's. In the order of the writes: 'made', 'lost', 'kept' (patched), 'gone' (no record). */
function patchRec(store, id, fields, o = {}){
  const k = store + ' ' + id, n = ++_asked;
  return queued(async ()=>{
    const x = o.also ? await stored(o.also) : null;
    // (one made at once since this was asked for holds this window's fields as they are, newer)
    if ((_atOnce.get(k + ' ' + (o.kind || 'place')) || 0) > n) return 'made';
    const hold = !!x && await holding();
    let out = 'gone', refs = null;
    const hs = await txRun([store, ...(x ? [BYTES] : []), ...(hold ? [HELD] : [])], 'readwrite', t=> new Promise(res=>{
      const os = t.objectStore(store), q = os.get(id);
      q.onsuccess = step(t, ()=>{
        const r = q.result;
        if (!r){ res([]); return; }
        const rec = patched(r, fields, o);
        if (typeof rec !== 'object'){ out = rec; res([]); return; }
        let got = [];
        if (x){ got = putBytes(t, x.put); rec.refs = [...new Set([...(r.refs || []), ...x.refs])]; if (hold) holdIn(t, id, x.refs); }
        os.put(rec);
        out = 'made'; refs = rec.refs || [];
        res(got);
      });
    }));
    if (o.j) unjournal([o.j]);
    hs.forEach(h=> _have.add(h));
    if (out === 'made' && x) wrote(k, refs);
    return out;
  });
}
// A file this record held and holds no more (removed, replaced; or not known, at its first
// write here): its bytes may be no record's now, swept a while after (to v516 they went with
// the record's next write).
function wrote(k, refs){
  const was = _wrote.get(k);
  _wrote.set(k, refs);
  if (!was || was.some(h=> !refs.includes(h))) sweepSoon(30000);
}
/* A record written at once, as the page goes (beforeunload, pagehide, or hidden): in the journal and
   in this window's sessionStorage (journalNow, v598-v599: to v597 put over the record whatever another
   window had written in it since), its transaction begun in the task of that event and committed
   then, a write that waits on the queue or on a hash never beginning once the page is gone (v591: to
   v590 a reload within the autosave's 5 s lost what changed since its last write, GC's integrations
   then done again). Any record: else false, the caller's ordinary write to be made. The bytes it holds
   that the store is not known to hold go with it, not looked for, as encode writes them, as do bytes
   not hashed yet (a file dropped within the autosave's 5 s: its hash is taken by the write the
   autosave asks for; an `also`'s not at all: the page holds them still), the record marked `inline`
   (a mark of that write's own, v597: rehashProject tells by it a record not written since): the
   ordinary write of it asked for after (made if the page stays, by the rule, its entry taken out with
   it; its `also`'s too, which a tab asleep lets go of once a write of them is done, lighten) and the
   record written again as the page loads (tabs.js initTabs, a project's rehashProject) take them into
   the bytes store by their hash, the record then holding the hash alone. A write asked for before it
   and not begun yet is not made (its state older). Its caller writes so only a record whose state
   this window changed (tabs.js stateOwed, v593-v594). `o`: putRec's (base, tab, quiet, retitle, was).
   That write's promise (putRec's), or false. */
function putRecNow(store, rec, o = {}){
  const k = store + ' ' + rec.id, n = ++_asked;
  let s = storedNow(rec.state, true, _have);
  if (o.also) s = withAlso(s, storedNow(o.also, true, _have));
  const r = { ...unmarked(rec), state: s.state, refs: s.refs, ...(s.inline ? { inline: uid() } : {}) };
  const { also: _a, j: _j, ...meta } = o;
  const e = entry(store, rec.id, 'put', n, { ...meta, rec: r, refs: s.refs });
  if (!journalNow([e])) return false;
  _atOnce.set(k, n);
  wrote(k, s.refs);
  const p = putRec(store, rec, { ...o, j: e[0] });
  p.catch(()=>{});
  return p;
}
// Some fields of a record so (patchRec's, o: its kind and what it is based on): in the journal, then
// on the record as stored by the write asked for after it. False with no connection.
function patchNow(store, id, fields, o = {}){
  const k = store + ' ' + id + ' ' + (o.kind || 'place'), n = ++_asked, e = entry(store, id, 'patch', n, { ...o, fields });
  if (!journalNow([e])) return false;
  _atOnce.set(k, n);
  patchRec(store, id, fields, { ...o, j: e[0] }).catch(()=>{});
  return true;
}
/* A record deleted (a project, a tab closed): in the order of the writes, behind those asked for
   before it (a tab's last one among them), on the revision this window holds of it (`base`; v599: one
   another window changed since stays, the delete true where made, false where not; v598 by the time);
   till that is done, put in the journal at once as the page goes or is hidden (deleteNow). One called
   off before it begins (keepTabRec) is not made. `stays`: a delete that fails leaves the record for
   good (a project's: said so, its tab given back, sessions.js, v597), its entry in the journal taken
   out; one of another put in the journal is done there. A tab's: this window's held entry for it let
   go too. */
const _gone = { [STORE]: new Map(), [TABS_STORE]: new Map() };   // store → id → its delete asked and not done yet: { n, base }
function deleteRec(store, id, base, stays){
  const gone = _gone[store], k = store + ' ' + id, n = ++_asked, j = [WIN, n];
  _wrote.delete(k);
  gone.set(id, { n, base });
  const mine = ()=>{ const g = gone.get(id); return !!g && g.n === n; };
  const settle = ()=>{ if (mine()) gone.delete(id); };
  const p = queued(async ()=>{
    const hold = store === TABS_STORE && await holding();
    const v = await txRun([store, ...(hold ? [HELD] : [])], 'readwrite', t=> new Promise(res=>{
      if (hold) t.objectStore(HELD).delete(WIN + ' ' + id);
      if (!mine()){ res(true); return; }
      const os = t.objectStore(store), q = os.get(id);
      q.onsuccess = step(t, ()=>{
        const r = q.result;
        if (footing({ base }, r) !== 'made'){ res(false); return; }
        if (r) os.delete(id);
        res(true);
      });
    }));
    // (its entry of the journal, where it was put there, taken out: journalTx)
    if ((_atOnce.get(k) || 0) >= n) unjournal([j]);
    return v;
  }).then(v=>{ settle(); return v; }, e=>{
    if (stays){ settle(); unjournal([j]); throw e; }
    if ((_atOnce.get(k) || 0) >= n){ settle(); return true; }
    throw e;
  });
  sweepSoon(3000);
  return p;
}
/* The deletes of a store not done yet (each waits on the writes asked for before it: a file's bytes
   being hashed) put in the journal at once, as the page goes or is hidden (v595 the tabs closed, v596
   the projects deleted: before, a reload within a few milliseconds of it lost that delete, the tab or
   the project back after it; v598, in the journal, made by the rule, not over a record another window
   changed since). A write of one asked for before its delete and not made yet is never made after it
   (one asked for after it is, as in the queue). The delete waiting in the queue is made too, if the
   page stays, its entry taken out. Their bytes swept as after any delete. */
function deleteNow(store){
  const gone = _gone[store];
  if (!gone.size || !journalNow([...gone].map(([id, g])=> entry(store, id, 'delete', g.n, { base: g.base })))) return;
  gone.forEach((g, id)=>{ const k = store + ' ' + id; _atOnce.set(k, Math.max(_atOnce.get(k) || 0, g.n)); });
}
/* The projects' writes not done yet (_owed) made at once as the page goes or is hidden (v597: to
   v596 a reload within a few milliseconds of a save, of a rename in the list or of an import, its
   write waiting on a file's hash, lost it, the tab of a save back unsaved), after their deletes
   (deleteNow), in the order asked: of each project, the last record asked for, written as putRecNow
   writes (its bytes not hashed yet in it: written again by their hashes as the next page loads,
   rehashProject), and the renames asked after it (patchNow); what was asked for before a write or a
   delete made at once since not made (_atOnce). The records so written, as they were given (for the
   caller to make what their writes do: the tab of a save saved, sessions.js). */
function putProjectsNow(){
  const recs = [];
  _owed.forEach((l, id)=>{
    const g = _gone[STORE].get(id), k = STORE + ' ' + id, past = w => Math.max(_atOnce.get(w.rec ? k : k + ' title') || 0, g ? g.n : 0);
    const todo = l.filter(w=> w.n > past(w)), at = todo.findLastIndex(w=> w.rec);
    if (at >= 0 && putRecNow(STORE, todo[at].rec, todo[at].o)) recs.push(todo[at].rec);
    todo.slice(at + 1).forEach(w=> patchNow(STORE, id, w.fields, w.o));
  });
  return recs;
}
/* A project written at once as the page went with bytes not hashed yet (putProjectsNow: marked
   `inline`) written again by their hashes as the next page reads the projects (sessions.js), as a
   tab so written is as it loads (tabs.js initTabs): in the order of the writes, read with its
   bytes, hashed, and written in one transaction where the record stored is still the one so
   written (its mark that write's own: one made since, here or in another window, is newer), its
   revision and version as they are (no change of the user's: v599), by no older version of the app
   than its own. One asked for once till it is done. */
const _rehash = new Set();
function rehashProject(id){
  if (_rehash.has(id)) return;
  _rehash.add(id);
  queued(async ()=>{
    // (one holding a file whose bytes are not stored any more left as it is: written so, it would hold none)
    const { recs: [r], got, lost } = await readRecs(STORE, id);
    if (!r || !r.inline || lost || (+r.appVer || 0) > APP_VER) return;
    const s = await stored(fill(r.state, got));
    const hs = await txRun([STORE, BYTES], 'readwrite', t=> new Promise(res=>{
      const os = t.objectStore(STORE), q = os.get(id);
      q.onsuccess = step(t, ()=>{
        const now = q.result;
        if (!now || now.inline !== r.inline){ res(null); return; }
        const done = putBytes(t, s.put);
        os.put({ ...unmarked(now), state: s.state, refs: s.refs });
        res(done);
      });
    }));
    if (hs){ hs.forEach(h=> _have.add(h)); wrote(STORE + ' ' + id, s.refs); }
  }).catch(()=>{}).then(()=> _rehash.delete(id));
}
// (the bytes alone, not the whole buffer a view may stand on)
const exact = b => b.byteOffset === 0 && b.byteLength === b.buffer.byteLength ? b : b.slice();

/* The bytes no record holds any more (a project deleted, a tab closed, a file removed and
   saved) deleted, in one transaction with both stores' refs indexes and the held hashes' (no
   record read), the journal's hashes read just before: a record written meanwhile, here or in
   another window, comes either before, and keeps its bytes, or after, and writes again those it
   holds (putRec). The bytes a window open now holds in its page, their bytes let go (a SEM tab
   asleep: its undo history's), are kept while it is open whatever the records hold (v598: to v597 a
   record written whole in another window took them out of its refs, and the sweep their bytes, its
   undo then without them); the held entries of the windows closed since let go first (one written
   since the windows were looked at kept), and their conflicts a minute on (v599: the window's own to
   save, not another's; one reloaded, or brought back by the browser, has taken them by then). A
   while after the page loads, after a delete, and after a write that let go of a file; the other
   windows told of the bytes deleted. */
const STALE_MS = 60000;
let _sweepTimer = 0, _sweepAt = 0;
function sweepSoon(ms = 3000){
  const at = Date.now() + ms;
  if (_sweepTimer && _sweepAt <= at) return;   // (one sooner already set)
  clearTimeout(_sweepTimer); _sweepAt = at;
  _sweepTimer = setTimeout(()=>{ _sweepTimer = 0; sweep(); }, ms);
}
async function sweep(){
  const at = Date.now(), live = await liveWindows();
  return queued(async ()=>{
    // (the journal's hashes read first, as the journal is ever read: journalTx; a closed window's conflicts let go)
    const got = [], kept = new Set();
    await journalTx('readonly', j=>{ const q = j.getAll(), k = j.getAllKeys(); q.onsuccess = ()=>{ k.onsuccess = ()=> q.result.forEach((e, i)=> got.push([k.result[i], e])); }; });
    const stale = got.filter(([, e])=> e.op === 'conflict' && live && !live.has(e.win) && !(e.at > at - STALE_MS));
    got.filter(x=> !stale.includes(x)).forEach(([, e])=> (e.refs || []).forEach(h=> kept.add(h)));
    if (stale.length) await unjournalTx(stale.map(([k])=> k), []);
    return txRun([STORE, TABS_STORE, HELD, BYTES], 'readwrite', t=> sweepIn(t, kept, live, at));
  }).then(gone=>{ gone.forEach(h=> _have.delete(h)); if (gone.length) tellOthers({ k: 'swept', hs: gone }); }).catch(()=>{});   // (a later one tries again)
}
// (in transaction t: the bytes deleted that no record, no hash of `kept` and no held entry of a window open holds; their hashes)
function sweepIn(t, kept, live, at){
  const bs = t.objectStore(BYTES), idx = [STORE, TABS_STORE, HELD].map(s=> t.objectStore(s).index('refs')), gone = [];
  const held = t.objectStore(HELD).openCursor();
  held.onsuccess = ()=>{
    const c = held.result;
    if (c){ if (live && !live.has(c.value.win) && !(c.value.at > at)) c.delete(); c.continue(); return; }
    const q = bs.getAllKeys();
    q.onsuccess = ()=>{
      for (const h of q.result || []){
        if (kept.has(h)) continue;
        const count = i =>{
          if (i === idx.length){ bs.delete(h); gone.push(h); return; }
          const n = idx[i].count(h);
          n.onsuccess = ()=>{ if (!n.result) count(i + 1); };
        };
        count(0);
      }
    };
  };
  return gone;
}

/* ---- helpers ---- */
// Encode module state into a JSON-safe form: bytes (a Uint8Array: a file's own, kept for
// its download) → base64, other typed arrays → plain arrays, Date objects → a tagged
// marker. The form of a project file (from v473 to v483 a .json export wrote bytes as
// plain arrays, for older DataTreats), and of IndexedDB's records to v516. Up to v470
// bytes became plain arrays everywhere, 9 bytes stored for each and read back as an
// Array, not as the Uint8Array the module had; such records still decode, as the arrays
// they hold, which no module takes for a file's bytes (the file has none: it is said so).
const B64_CHUNK = 0x8000;   // String.fromCharCode over megabytes at once overflows the stack
function toB64(b){
  if (b.toBase64) return b.toBase64();   // (the browser's own, where it has one: the same text, sooner)
  let s = '';
  for (let i = 0; i < b.length; i += B64_CHUNK) s += String.fromCharCode.apply(null, b.subarray(i, i + B64_CHUNK));
  return btoa(s);
}
function fromB64(t){
  const s = atob(t), b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b;
}
const fromB64Fast = t => Uint8Array.fromBase64 ? Uint8Array.fromBase64(t) : fromB64(t);
/* A byte array held in several places (the scans of one XRDML file are patterns of their
   own, sharing its bytes) is written once: where it is first met, with an id, and as
   {__t:'u8', ref: id} after that; decode gives back one array for all of them. To v484
   each place wrote its own copy, so a 40-scan file was stored 40 times.
   park is encode for a state kept in the page (a tab parked, a state about to be stored):
   the bytes stay the module's own array, and SEM's RawRef (a file's bytes as base64)
   itself, wherever they are, neither copied nor encoded; decode gives them back as they
   are. To v516 a parked tab held them as base64, copied at each switch. An array fixed
   (below) is the module's own too, in park's form and back from decode: to v517 a tab
   parked held a copy of each, beside its history's, which shares them (a tab asleep keeps
   both). */
/* Arrays of numbers (or of anything but objects) that nothing changes once made, fixed by
   the module that makes them: XRPD's patterns (2θ, intensities, variance factors) and its
   results' lists, DRS's and EPR's spectra, GC's gases. park and decode take one as it is,
   shared, not copied, and utils.js stateKey by a hash kept for it (numsKey). To v517
   XRPD's were frozen, which in Chromium holds each double in 16 bytes, not 8 (measured for
   v518), and DRS's and EPR's copied into every state parked. No module writes into one; the tests have each frozen as it is fixed (window.__freezeFixed), so that a write
   throws. */
const _fixed = new WeakSet();
function fixed(a){
  if (Array.isArray(a) && !_fixed.has(a)){ _fixed.add(a); if (globalThis.__freezeFixed) Object.freeze(a); }
  return a;
}
const isFixed = a => _fixed.has(a);
/* A key of an object's own (v581, bug 23): a map keyed by file names (XRPD's Rietveld results,
   a phase's patterns left out) holds a file named after a property every object has
   (constructor, toString, __proto__) as any other name. own reads it, not the prototype's;
   setOwn writes it, a __proto__ one too (o.__proto__ = v would set the object's prototype:
   its key lost, its value's properties every key's); the copies below write so. */
const own = (o, k)=> o != null && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;
const setOwn = (o, k, v)=>{ if (k === '__proto__') Object.defineProperty(o, k, { value: v, writable: true, enumerable: true, configurable: true }); else o[k] = v; return v; };
function walk(v, keep){
  const met = new Map();   // a Uint8Array → its encoded form
  let ids = 0;
  const enc = x=>{
    if (x instanceof Date) return { __t:'date', v:x.getTime() };
    if (x instanceof Uint8Array){
      if (keep) return x;
      const first = met.get(x);
      if (first){ if (first.id == null) first.id = ids++; return { __t:'u8', ref:first.id }; }
      const o = { __t:'u8', v:toB64(x) }; met.set(x, o); return o;
    }
    if (keep && isText(x)) return x;
    if (!keep && isRaw(x) && x.bytes instanceof Uint8Array) return { id: x.id, b64: toB64(x.bytes) };
    if (ArrayBuffer.isView(x)) return Array.from(x);
    if (Array.isArray(x)) return keep && isFixed(x) ? x : x.map(enc);
    if (x && typeof x === 'object'){ const o = {}; for (const k in x) setOwn(o, k, enc(x[k])); return o; }
    return x;
  };
  return enc(v);
}
const encode = v => walk(v, false);
const park = v => walk(v, true);
const bytesOf = t=>{ try { return fromB64(t); } catch(e){ return new Uint8Array(0); } };
// A stored reference to bytes ({__t:'u8', h}, {__t:'b64', h}): read in its place
// (hydrate, or a record reader) before any restore.
const isRef = x => (x.__t === 'u8' || x.__t === 'b64') && typeof x.h === 'string';
function decode(v){
  const shared = new Map();   // id → the bytes, from where they are written out
  // Decoding walks in the order encoding did, so the bytes come before their references;
  // should a reference come first all the same, the whole state is searched for its id.
  const find = (x, id)=>{
    if (!x || typeof x !== 'object' || x instanceof Uint8Array) return null;
    if (x.__t === 'u8' && x.id === id && typeof x.v === 'string') return x;
    for (const k in x){ const r = find(x[k], id); if (r) return r; }
    return null;
  };
  const dec = x=>{
    if (x instanceof Uint8Array) return x;   // (park's: the array itself)
    if (Array.isArray(x)) return isFixed(x) ? x : x.map(dec);
    if (x && typeof x === 'object'){
      if (isText(x) && Object.getPrototypeOf(x) !== Object.prototype) return x;   // (park's: SEM's RawRef itself)
      if (x.__t === 'date') return new Date(x.v);
      if (x.__t === 'u8' && typeof x.v === 'string'){
        if (x.id != null && shared.has(x.id)) return shared.get(x.id);
        const b = bytesOf(x.v); if (x.id != null) shared.set(x.id, b); return b;
      }
      if (x.__t === 'u8' && x.ref != null){
        if (!shared.has(x.ref)){ const at = find(v, x.ref); shared.set(x.ref, at ? bytesOf(at.v) : new Uint8Array(0)); }
        return shared.get(x.ref);
      }
      // (a reference whose bytes were not read first: a path that missed hydrate)
      if (isRef(x)){ console.error('DataTreat: bytes not read before the restore (' + x.h + ')'); return null; }
      const o = {}; for (const k in x) setOwn(o, k, dec(x[k])); return o;
    }
    return x;
  };
  return dec(v);
}

/* ---- The files' bytes in the bytes store ----
   Each array's SHA-256, taken once and kept by the array (SEM's RawRef, which holds a
   file's bytes as base64, by itself), where the browser has WebCrypto (https, localhost):
   without it, or should anything fail, the bytes stay in the record as encode writes
   them, as to v516. A text holder is hashed only where its text is the very one toB64
   writes back, so that a project file gives the same text; a text the page already holds
   under a hash (read back from the store: the module made a RawRef of it) takes that hash.
   SEM's own id (FNV) and bytesKey are never keys here: the one cache not by identity
   compares the whole text. One file a task. */
const _hash = new WeakMap();   // a Uint8Array or a text holder → its hash (false: kept inline)
const _texts = new Map();      // a hash → WeakRef of a text holder of those bytes
const _arrs = new Map();       // a hash → WeakRef of an array of those bytes the page holds (load)
const isObj = x => x !== null && typeof x === 'object';
// (a text holder: an object of an id and a b64 string alone, as SEM's RawRef and its copies to v517)
const isText = x => !!x && typeof x === 'object' && typeof x.b64 === 'string' && !Array.isArray(x)
  && Object.keys(x).length === 2 && Object.prototype.hasOwnProperty.call(x, 'id');
/* A file's bytes and its id alone: SEM's RawRef since v518, and its copies (park's; unload's,
   its bytes a reference by hash). Written as v517 writes its text holder, { id, b64 }: in a
   record and a project saved (stored) its b64 {__t:'b64', h}, under the bytes' SHA-256 as
   the array is stored (nothing stored twice), in a project file (encode) the base64; read
   back (fill) as { id, bytes }. So v517 reads SEM's tabs and projects as its own (a v517
   window, or the app rolled back, would read { id, bytes } as no file, and write the tab's
   record without it, its bytes swept). */
const isRaw = x => !!x && typeof x === 'object' && !Array.isArray(x) && !ArrayBuffer.isView(x) && typeof x.id === 'string'
  && (x.bytes instanceof Uint8Array || (isObj(x.bytes) && x.bytes.__t === 'u8' && typeof x.bytes.h === 'string'))
  && Object.keys(x).length === 2;
const hasCrypto = ()=> !!(globalThis.crypto && globalThis.crypto.subtle);
const hex = buf => [...new Uint8Array(buf)].map(b=> b.toString(16).padStart(2, '0')).join('');
// (a task of its own; a message, which a hidden page does not hold back as it does timers)
const nextTask = ()=> new Promise(r=>{
  if (typeof MessageChannel !== 'function') return setTimeout(r, 0);
  const c = new MessageChannel(); c.port1.onmessage = ()=>{ c.port1.close(); r(); }; c.port2.postMessage(0);
});
function register(h, x, m = _texts){
  if (typeof WeakRef !== 'function') return;
  try { const r = m.get(h); if (!(r && r.deref())) m.set(h, new WeakRef(x)); } catch(e){}
}
// An array of these bytes the page still holds (another tab's, awake), else null.
function liveOf(h){
  const r = _arrs.get(h), a = r && r.deref();
  if (r && !a) _arrs.delete(h);
  return a || null;
}
function textHash(s){
  for (const [k, r] of _texts){ const o = r.deref(); if (!o){ _texts.delete(k); continue; } if (o.b64 === s) return k; }
  return false;
}
async function hashOf(x){
  if (_hash.has(x)) return _hash.get(x);
  let h = false;
  try {
    const text = isText(x);
    if (text) h = textHash(x.b64);
    if (!h && hasCrypto()){
      let b = x;
      if (text){ b = fromB64Fast(x.b64); if (toB64(b) !== x.b64) b = null; }
      if (b){ await nextTask(); h = hex(await globalThis.crypto.subtle.digest('SHA-256', b)); }
    }
    if (h) register(h, x, text ? _texts : _arrs);
  } catch(e){ h = false; }
  if (_hash.has(x)) return _hash.get(x);
  _hash.set(x, h);
  return h;
}
/* A state as IndexedDB holds it (park's form in): { state, refs (the hashes it holds), put
   (hash → its bytes, from what the page holds) }. Bytes become {__t:'u8', h}, with the id
   of encode's at every place of bytes held in several (the later ones too: {__t:'u8', h,
   id}, never encode's ref, which a DataTreat to v516 would take for bytes it cannot find);
   a text holder's b64 {__t:'b64', h}, its keys in their order; bytes not hashed as encode
   writes them. What holds no bytes is park's own, shared, not copied (nothing changes a
   parked state). Cached by the parked state. It never fails: should anything, the state
   is the record of v516, its bytes in it. */
const _stored = new WeakMap();
// (its bytes and text holders not hashed yet: none, nothing to wait for)
function unhashed(v){
  const todo = new Set();
  (function scan(x){
    if (!x || typeof x !== 'object') return;
    if (x instanceof Uint8Array || isText(x)){ if (!_hash.has(x)) todo.add(x); return; }
    if (Array.isArray(x)){ if (x.some(isObj)) x.forEach(scan); return; }
    for (const k in x) scan(x[k]);
  })(v);
  return todo;
}
async function stored(v){
  if (!v || typeof v !== 'object') return { state: v, refs: [], put: new Map() };
  if (_stored.has(v)) return _stored.get(v);
  try { for (const x of unhashed(v)) await hashOf(x); }
  catch(e){ return failed(e, v); }
  return storedNow(v);
}
/* The same at once, where every one of its bytes is hashed already: null where one is not;
   `inline` (putRecNow), those not hashed yet as encode writes them, `inline` true in what it
   gives, which is not kept (the next is made with their hashes); `have` too (the hashes the
   store is known to hold, _have: a write made at once as the page goes, v598), those not among
   them so. */
function storedNow(v, inline, have){
  if (!v || typeof v !== 'object') return { state: v, refs: [], put: new Map() };
  const was = _stored.get(v);
  if (was && !(have && was.refs.some(h=> !have.has(h)))) return was;
  let out, open, kept = false;
  // (a hash written as such: else its bytes as encode writes them)
  const known = h =>{ const k = typeof h === 'string' && (!have || have.has(h)); if (h && !k) kept = true; return k ? h : null; };
  try {
    open = unhashed(v).size > 0;
    if (open && !inline) return null;
    const refs = new Set(), put = new Map(), met = new Map();
    const want = (h, get)=>{ refs.add(h); if (!put.get(h)) put.set(h, get); };
    let ids = 0;
    const enc = x=>{
      if (x instanceof Uint8Array){
        const first = met.get(x);
        if (first){ if (first.id == null) first.id = ids++; return first.h ? { __t:'u8', h:first.h, id:first.id } : { __t:'u8', ref:first.id }; }
        const h = known(_hash.get(x)), o = h ? { __t:'u8', h } : { __t:'u8', v:toB64(x) };
        if (h) want(h, ()=> x);
        met.set(x, o); return o;
      }
      if (isText(x)){
        const h = known(_hash.get(x)), o = {};
        for (const k in x) setOwn(o, k, k === 'b64' && h ? { __t:'b64', h } : x[k]);
        if (h) want(h, ()=> fromB64Fast(x.b64));
        return o;
      }
      if (isRaw(x)){
        const b = x.bytes, arr = b instanceof Uint8Array, h = arr ? known(_hash.get(b)) : b.h;
        if (typeof h === 'string'){ want(h, arr ? ()=> b : null); return { id: x.id, b64: { __t:'b64', h } }; }
        if (arr) return { id: x.id, b64: toB64(b) };
      }
      if (Array.isArray(x)){
        // (an array of numbers looked at by the browser's own some: a loop of ours reading
        // it has V8 make its small integers doubles, twice the memory, in a parked state)
        if (!x.some(isObj)) return x;
        let o = null;
        for (let i = 0; i < x.length; i++){ const a = x[i], e = a && typeof a === 'object' ? enc(a) : a; if (e !== a && !o) o = x.slice(0, i); if (o) o.push(e); }
        return o || x;
      }
      if (x && typeof x === 'object'){
        if (isRef(x)){ want(x.h, null); return x; }   // (a stored form met again)
        let o = null;
        for (const k in x){ const a = x[k], e = a && typeof a === 'object' ? enc(a) : a; if (e !== a && !o){ o = {}; for (const j in x){ if (j === k) break; setOwn(o, j, x[j]); } } if (o) setOwn(o, k, e); }
        return o || x;
      }
      return x;
    };
    out = { state: enc(v), refs: [...refs], put };
  } catch(e){ return failed(e, v); }
  if (open || kept) out.inline = true;
  else _stored.set(v, out);
  return out;
}
const failed = (e, v)=>{ console.warn('DataTreat: the files kept in the record, as before:', e); return { state: encode(v), refs: [], put: new Map() }; };

/* ---- Reading the bytes back ----
   A hash the store lacks, or whose value cannot be read (a large value's file lost), gives
   null: a file whose bytes the project does not hold, which the modules show so. Only
   the transaction failing as a whole throws: the caller restores nothing then, rather
   than without its bytes. */
function getBytes(bs, hs, got){
  hs.forEach(h=>{
    const q = bs.get(h);
    q.onsuccess = ()=>{ const b = q.result instanceof Uint8Array ? q.result : null; got.set(h, b); if (b) _have.add(h); };
    q.onerror = e=>{ e.preventDefault(); e.stopPropagation(); got.set(h, null); };
  });
}
async function readBytes(hs){
  const got = new Map();
  if (hs.size) await txRun(BYTES, 'readonly', t=> getBytes(t.objectStore(BYTES), hs, got));
  return got;
}
function refsIn(v, set = new Set()){
  if (!v || typeof v !== 'object' || v instanceof Uint8Array) return set;
  if (Array.isArray(v)){ if (v.some(isObj)) v.forEach(x=> refsIn(x, set)); return set; }
  if (isRef(v)){ set.add(v.h); return set; }
  for (const k in v) refsIn(v[k], set);
  return set;
}
// The records of a store (all, or the one of an id) with the bytes they hold, read in one
// transaction: a record and its bytes as they were written together, whatever another
// window writes or sweeps meanwhile; once the journal is applied as the page loads (_loaded).
// lazy(rec): a record whose bytes are not read (a tab that comes back asleep, its bytes read
// as it wakes), its hashes held by this window from then (v598: the sweep keeps them while it
// is open, whatever another window writes in that record). All of them by a cursor, each record
// read in a task of its own (getAll would read 60 XRPD tabs' records in one task of 0.47 s).
async function readRecs(store, id, lazy){
  await _loaded;
  const out = { recs: [], hs: new Set(), got: new Map(), lost: 0 };   // (lost: the files whose bytes could not be read)
  const hold = !!lazy && await holding();
  await txRun([store, BYTES, ...(hold ? [HELD] : [])], hold ? 'readwrite' : 'readonly', t=>{
    const q = id == null ? t.objectStore(store).openCursor() : t.objectStore(store).get(id);
    q.onsuccess = ()=>{
      const r = id == null ? q.result && q.result.value : q.result;
      if (r){
        out.recs.push(r);
        if (!(lazy && lazy(r))) refsIn(r.state, out.hs);
        else if (hold && Array.isArray(r.refs)) holdIn(t, r.id, r.refs);
      }
      if (id == null && q.result){ q.result.continue(); return; }
      getBytes(t.objectStore(BYTES), out.hs, out.got);
    };
  });
  out.hs.forEach(h=>{ if (!out.got.get(h)) out.lost++; });
  return out;
}
/* Stored states (or a project file's: fromFile) as park gives them, their bytes put back:
   before any restore (a tab at startup, a project opened, its CSV, its saved key) and
   before a project file's state is stored. Bytes held in several places come back as one
   array, arrays only alike as arrays of their own (as encode saw them); bytes the store
   lacks as null; bytes inline (a record to v516, a project file) as an array. A project
   file's references are taken as no bytes: a file DataTreat writes holds its bytes. */
async function hydrate(states, fromFile){
  const hs = new Set();
  if (!fromFile) states.forEach(s=> refsIn(s, hs));
  const got = await readBytes(hs);
  return states.map(s=> fill(s, got));
}
// Every open tab's record, with its state as park gives it ({ recs, states, missing: the
// files whose bytes could not be read }); those lazy(rec) names as stored, their bytes not
// read (references load reads). (the hashes each holds whose bytes were read, as this
// window's own: its write at once puts none of them again, putRecNow)
async function allTabStates(lazy){
  const { recs, got, lost } = await readRecs(TABS_STORE, null, lazy);
  recs.forEach(r=>{ if (Array.isArray(r.refs)) _wrote.set(TABS_STORE + ' ' + r.id, r.refs.filter(h=> got.get(h))); });
  return { recs, states: recs.map(r=> lazy && lazy(r) ? r.state || null : fill(r.state || null, got)), missing: lost };
}
// A saved project's record, its state as park gives it ({ rec, state, missing }), or null
// when it is gone; an open tab's so (readTabRec).
async function readRec(store, id){
  const { recs: [rec], got, lost } = await readRecs(store, id);
  return rec ? { rec, state: fill(rec.state, got), missing: lost } : null;
}
const readProject = id => readRec(STORE, id), readTabRec = id => readRec(TABS_STORE, id);
// A saved project's record, its state as a project file holds it ({ rec, state, missing }),
// or null when it is gone.
async function exportedProject(id){
  const { recs: [rec], got, lost } = await readRecs(STORE, id);
  return rec ? { rec, state: expand(rec.state, got), missing: lost } : null;
}
function fill(v, got){
  if (!v || typeof v !== 'object') return v;
  const byId = new Map(), used = new Set();
  const find = (x, id)=>{
    if (!x || typeof x !== 'object' || x instanceof Uint8Array) return null;
    if (x.__t === 'u8' && x.id === id && (typeof x.v === 'string' || typeof x.h === 'string')) return x;
    for (const k in x){ const r = find(x[k], id); if (r) return r; }
    return null;
  };
  // (an array met a second time, not shared: a copy, for encode to write it twice as before)
  const arr = h=>{
    const b = got.get(h);
    if (!b) return null;
    const c = used.has(h) ? b.slice() : b;
    used.add(h); _hash.set(c, h); register(h, c, _arrs);
    return c;
  };
  const one = x => typeof x.h === 'string' ? arr(x.h) : bytesOf(x.v);
  // An object met again gives the one made for it (unload's value shares an object where
  // the value it was made of did: SEM's RawRef in every step of a history that holds its
  // file, one array of bytes, not a copy of the array at every step but the first). A
  // record shares none: park and encode make an object a place.
  const done = new Map();
  const go = x =>{
    if (!x || typeof x !== 'object' || x instanceof Uint8Array) return x;
    if (!done.has(x)) done.set(x, make(x));
    return done.get(x);
  };
  const make = x=>{
    if (Array.isArray(x)) return x.some(isObj) ? x.map(go) : x;   // (an array of numbers as read)
    if (x.__t === 'u8' && (typeof x.h === 'string' || typeof x.v === 'string')){
      if (x.id != null && byId.has(x.id)) return byId.get(x.id);
      const b = one(x); if (x.id != null) byId.set(x.id, b); return b;
    }
    if (x.__t === 'u8' && x.ref != null){
      if (!byId.has(x.ref)){ const at = find(v, x.ref); byId.set(x.ref, at ? one(at) : new Uint8Array(0)); }
      return byId.get(x.ref);
    }
    if (isRef(x)) return null;   // ({__t:'b64'} out of a text holder)
    // a text holder as stored (SEM's RawRef, v517's and since): its bytes back as { id, bytes }
    // (isRaw), the array known by its hash
    const t = x.b64 && typeof x.b64 === 'object' && x.b64.__t === 'b64' && typeof x.b64.h === 'string' ? x.b64.h : null;
    if (t && got.get(t) && typeof x.id === 'string' && Object.keys(x).length === 2) return { id: x.id, bytes: arr(t) };
    const o = Object.create(Object.getPrototypeOf(x));   // (an object of a class, unload's, one again)
    for (const k in x) setOwn(o, k, go(x[k]));
    // (another, none of the app's: its text; bytes not stored, null)
    if (t){
      const b = got.get(t);
      o.b64 = b ? toB64(b) : null;
      if (b){ _hash.set(o, t); register(t, o); }
    }
    return o;
  };
  return go(v);
}
/* A stored state as a project file holds it, byte for byte encode's form: the bytes as
   base64 where encode writes them, ids and refs as encode gives them; those the store
   lacks as null. A state that holds no reference is given back as it is. */
function expand(v, got){
  if (!refsIn(v).size) return v;
  const seen = new Map();
  const go = x=>{
    if (Array.isArray(x)) return x.some(isObj) ? x.map(go) : x;
    if (!x || typeof x !== 'object' || x instanceof Uint8Array) return x;
    if (x.__t === 'u8' && typeof x.h === 'string'){
      if (x.id != null && seen.has(x.id)) return seen.get(x.id) ? { __t:'u8', ref:x.id } : null;
      const b = got.get(x.h);
      if (x.id != null) seen.set(x.id, !!b);
      if (!b) return null;
      const o = { __t:'u8', v:toB64(b) }; if (x.id != null) o.id = x.id; return o;
    }
    if (x.__t === 'b64' && typeof x.h === 'string'){ const b = got.get(x.h); return b ? toB64(b) : null; }
    const o = {}; for (const k in x) setOwn(o, k, go(x[k])); return o;
  };
  return go(v);
}

/* ---- A tab asleep without its files' bytes (tabs.js lighten) ----
   unload: a value the page keeps (a tab asleep: its parked state and its undo history, as
   one value) with each array of bytes this page hashed, and so a write put in the store
   with a record that holds it (putRec), in its place as {__t:'u8', h}: one object for one
   array, with an id where it is met more than once, so that fill gives one array back for
   it; a text holder's text as {__t:'b64', h}. Bytes not hashed (no WebCrypto) stay. What
   holds no bytes is the value's own, not copied; an object met twice is copied once, and
   one of a class as one of its class (SEM's RawRef: its JSON, and so a history's
   comparison of states, the same). */
function unload(v){
  const met = new Map(), done = new Map();
  let ids = 0;
  const go = x=>{
    if (!x || typeof x !== 'object') return x;
    if (x instanceof Uint8Array){
      const h = _hash.get(x);
      if (typeof h !== 'string') return x;
      let o = met.get(x);
      if (o){ if (o.id == null) o.id = ids++; return o; }
      o = { __t:'u8', h }; met.set(x, o); return o;
    }
    if (ArrayBuffer.isView(x)) return x;
    if (done.has(x)) return done.get(x);
    let o = null;
    if (isText(x)){ const h = _hash.get(x); if (typeof h === 'string') o = { ...x, b64: { __t:'b64', h } }; }
    else if (Array.isArray(x)){
      if (x.some(isObj)) for (let i = 0; i < x.length; i++){ const e = go(x[i]); if (e !== x[i] && !o) o = x.slice(0, i); if (o) o.push(e); }
    } else {
      for (const k in x){
        const e = go(x[k]);
        if (e !== x[k] && !o){ o = Object.create(Object.getPrototypeOf(x)); for (const j in x){ if (j === k) break; setOwn(o, j, x[j]); } }
        if (o) setOwn(o, k, e);
      }
    }
    done.set(x, o || x);
    return o || x;
  };
  return go(v);
}
/* load: unload's value with its bytes back, as fill gives them: an array the page still
   holds of a hash (another tab's, awake: one array for both), else the bytes store's, read
   in one transaction. { v, lost: the set of the hashes read as none (not stored any more:
   null in their place, as in a record read), failed: the transaction failed as a whole
   (none of the store's read, all lost) }. */
async function load(v){
  const hs = refsIn(v), got = new Map(), need = new Set();
  hs.forEach(h=>{ const a = liveOf(h); if (a) got.set(h, a); else need.add(h); });
  let failed = false;
  if (need.size){
    try { (await readBytes(need)).forEach((b, h)=> got.set(h, b)); }
    catch(e){ failed = true; console.warn('DataTreat: the files of a tab asleep could not be read:', e); }
  }
  const lost = new Set();
  hs.forEach(h=>{ if (!got.get(h)) lost.add(h); });
  return { v: fill(v, got), lost, failed };
}
// A value holds references to bytes, to be read before it is restored.
const unread = v => refsIn(v).size > 0;

export { allProjects, putProject, deleteProject, deleteProjectsNow, putProjectsNow, rehashProject, retitleProject, readProject, exportedProject,
         allTabStates, readTabRec, putTabRec, putTabRecNow, patchTabRec, patchTabRecNow, deleteTabRec, deleteTabRecsNow, keepTabRec,
         putConflict, putConflictNow, dropConflict, takeConflicts, onTabLost, onProjectLost, lostAsWent, uid, encode, decode, park, stored,
         hydrate, sweep, sweepSoon, dbBlocked, onDbBlocked, onDbClosing, onDbClosed, unload, load, unread, refsIn, fixed, isFixed, isObj, own, setOwn };
