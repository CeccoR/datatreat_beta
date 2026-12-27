/* The alerts' lines grouped by their issue (v643, the user's request: "le lunghe liste dei warning
   ed errors e info che elencano file e/o serie … raggruppale per tipo di warning e falle spawnare
   collassate, ma apribili per avere la lista completa di file/serie").
   - alerts.js groupedLines, in Node: the items of one issue, two or more, one closed group in place
     of the first, its summary the issue (its first letter a capital) and how many, the list of them
     opened, each with its detail; an item alone its own line; any other line as it is; a <br>
     between two lines, none beside a group; the groups opened kept by tab, box and issue, a group
     closed so, drawn anew; lineItem's escaping; the files already loaded one item each.
   - In a page: 14 files of GC raw chromatograms with no table, dropped: under the drop zone one
     closed group (its summary only on show), the 14 names inside; opened, it stays open as the box
     is drawn anew (an undo and a redo, the files included again), and closed it stays closed; × still
     takes the box away, marking the files. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, openModule, loadFiles, settle, undo, moduleState } from './helpers.mjs';
import { groupedLines, linesHtml, lineItem, groupScope, groupToggled, boxHtml, fileLine, ALERT_ICON } from '../alerts.js';

const SUM = /<summary>([^<]*)<\/summary>/g;
const summaries = html => [...html.matchAll(SUM)].map(m=> m[1]);
const keyOf = html => /data-group="([^"]*)"/.exec(html)[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'");

test('groupedLines: an issue of two items or more one closed group in place of the first, each item\'s detail beside it; one item its own line; other lines as they are', ()=>{
  const no = n => lineItem(n, 'raw chromatograms with no table'), rows = (n, k)=> lineItem(n, 'rows left out', { line: `${n}: ${k} rows left out.`, detail: `${k} rows` });
  const out = groupedLines(['Loaded, to check:', no('a.csv'), rows('t.csv', 3), 'plain <b>line</b>', no('b.csv'), rows('u.csv', 1), no('c.csv'), lineItem('z.csv', 'alone here'), { line: 'a note with no issue' }], 'box');
  assert.equal(out.length, 6, 'the header, two groups, the plain line, the item alone, the note');
  assert.equal(out[0], 'Loaded, to check:');
  assert.match(out[1], /^<details class="alert-group" data-group="[^"]*"><summary>Raw chromatograms with no table \(3 files\)\.<\/summary><ul class="alert-group-list"><li>a\.csv<\/li><li>b\.csv<\/li><li>c\.csv<\/li><\/ul><\/details>$/, 'in place of its first item, closed');
  assert.match(out[2], /<summary>Rows left out \(2 files\)\.<\/summary><ul class="alert-group-list"><li>t\.csv: 3 rows<\/li><li>u\.csv: 1 rows<\/li><\/ul>/, 'each its detail');
  assert.deepEqual(out.slice(3), ['plain <b>line</b>', 'z.csv: alone here.', 'a note with no issue'], 'a line, an item alone (its own line), a note with no issue (its line)');
  // one item of an issue: its line as before, never a group
  assert.deepEqual(groupedLines([rows('t.csv', 3), no('a.csv')]), ['t.csv: 3 rows left out.', 'a.csv: raw chromatograms with no table.']);
  // what the items are: `of`; an issue of none (the box's header says it): their count alone
  assert.deepEqual(summaries(groupedLines([lineItem('S1', 'negative', { of: 'samples' }), lineItem('S2', 'negative', { of: 'samples' })]).join('')), ['Negative (2 samples).']);
  assert.deepEqual(summaries(groupedLines(['x.', 'y.'].map(l=> ({ line: l, issue: '', item: l }))).join('')), ['2 files.']);
  // a trailing full stop of the issue not doubled; none and empty lines dropped
  assert.deepEqual(summaries(groupedLines([lineItem('a', 'not text.'), lineItem('b', 'not text.'), '', null]).join('')), ['Not text (2 files).']);
  assert.deepEqual(groupedLines(['', null, undefined]), []);
});

test('linesHtml and the boxes: a <br> between two lines, none beside a group; the files already loaded and the boxes\' markup', ()=>{
  const no = n => lineItem(n, 'no table');
  const html = linesHtml(['Head:', no('a'), no('b'), 'after', 'last'], 'b');
  assert.match(html, /^Head:<details class="alert-group"[^>]*>.*<\/details>after<br>last$/, 'the group a block of its own');
  assert.equal(linesHtml(['one', 'two', no('a')], 'b'), 'one<br>two<br>a: no table.');
  // the compact box: its icon, its lines so; one item alone, as before v643
  assert.equal(boxHtml('warn', ['Head:', no('a')]), `<div class="alert warn compact">${ALERT_ICON.warn}Head:<br>a: no table.</div>`);
  assert.match(boxHtml('bad', ['Head:', no('a'), no('b')]), /^<div class="alert bad compact">✕ Head:<details class="alert-group"/);
  assert.equal(boxHtml('info', []), '');
  // lineItem: plain text in, markup out; its line fileLine's unless given
  assert.deepEqual(lineItem('a<b>.csv', 'why "x" & <y>'), { line: 'a&lt;b&gt;.csv: why &quot;x&quot; &amp; &lt;y&gt;.', issue: 'why &quot;x&quot; &amp; &lt;y&gt;', item: 'a&lt;b&gt;.csv' });
  assert.deepEqual(lineItem('f', 'rows left out', { line: 'f: 2 rows left out.', detail: '2 <rows>', of: 'tables' }), { line: 'f: 2 rows left out.', issue: 'rows left out', item: 'f', detail: '2 &lt;rows&gt;', of: 'tables' });
  assert.equal(fileLine('a', 'why?'), 'a: why?');
});

test('a group opened stays open drawn anew, by its tab, its box and its issue; one closed stays closed', ()=>{
  let tab = 'tab-1';
  groupScope(()=> tab);
  const draw = (box, issue = 'no table')=> linesHtml(['a', 'b'].map(n=> lineItem(n, issue)), box);
  const first = draw('gc-dismiss-check');
  assert.ok(!first.includes(' open>'), 'closed at first');
  const key = keyOf(first);
  assert.deepEqual(key.split('\n'), ['tab-1', 'gc-dismiss-check', 'no table'], 'by tab, box and issue');
  groupToggled(key, true);
  assert.ok(draw('gc-dismiss-check').includes(' open>'), 'drawn anew: open');
  assert.ok(!draw('gc-dismiss-read').includes(' open>'), 'another box: closed');
  assert.ok(!draw('gc-dismiss-check', 'another issue').includes(' open>'), 'another issue: closed');
  tab = 'tab-2';
  assert.ok(!draw('gc-dismiss-check').includes(' open>'), 'another tab: closed');
  tab = 'tab-1';
  groupToggled(key, false);
  assert.ok(!draw('gc-dismiss-check').includes(' open>'), 'closed: drawn anew closed');
  groupScope(()=> '');
});

/* ---- In a page ---- */
let env;
before(async ()=>{ env = await start(); });
after(()=> env && env.close());

// Raw chromatograms (no header: the time, then a column a chromatogram), one chromatogram each.
const T = Array.from({ length: 200 }, (_, i)=> 250 + 0.5*i);
const tcd = (name, k)=> ({ name, mimeType: 'text/csv', buffer: Buffer.from(T.map(t=> `${t};${(100*Math.exp(-(((t - 287)/1.5)**2))*(k + 1) + 50*Math.exp(-(((t - 302)/1.5)**2))).toFixed(4)};`).join('\r\n') + '\r\n') });
const NO_TABLE = 'Raw chromatograms with no table: shown in Integration, left out of Analysis, with no injection times';

test('GC: 14 raw chromatograms with no table, one closed group under the drop zone and one in the Integration card, the 14 inside; opened, it stays open drawn anew, closed it stays closed; × takes the box', async ()=>{
  const { page, errors, close } = await env.page();
  try {
    await openModule(page, 'gc');
    const names = Array.from({ length: 14 }, (_, k)=> `run ${String(k + 1).padStart(2, '0')}_TCD.csv`);
    await loadFiles(page, 'gc', names.map((n, k)=> tcd(n, k)));
    const box = page.locator('#gcAlerts .alert.warn'), group = box.locator('details.alert-group');
    // what shows: the header and the group's summary, closed; the names inside, not on show
    assert.deepEqual(await box.evaluate(e=> e.innerText.split('\n').map(s=> s.trim()).filter(Boolean)), ['⚠ Loaded, to check:', `${NO_TABLE} (14 files).`]);
    assert.equal(await group.count(), 1, 'one group');
    assert.equal(await group.evaluate(d=> d.open), false, 'closed');
    assert.deepEqual(await group.locator('li').allTextContents(), names, 'the full list inside');
    assert.equal(await group.locator('ul').isVisible(), false);
    // the Integration card's "to check" too (v645: to v644 a grey line each): one closed group, the
    // 14 by their labels inside
    const card = page.locator('#tab-gc .an-card .gci-alerts .alert.warn');
    await card.waitFor();
    assert.deepEqual(await card.evaluate(e=> e.innerText.split('\n').map(s=> s.trim()).filter(Boolean)), ['⚠ Raw chromatograms to check:', 'No GC table: shown here, left out of Analysis, with no injection times (14 files).']);
    assert.deepEqual([await card.locator('details.alert-group').evaluateAll(ds=> ds.map(d=> d.open)), await card.locator('li').allTextContents()], [[false], names.map(n=> n.replace(/\.csv$/, ''))], 'closed, the labels inside');
    // opened by its summary: the list on show; drawn anew (an undo and a redo of the drop, the
    // files included again): a new element, open
    await group.locator('summary').click(); await settle(page);
    assert.equal(await group.locator('ul').isVisible(), true, 'opened: the list on show');
    await group.evaluate(d=>{ d._old = true; });
    await undo(page); await undo(page, true);
    assert.equal(await group.evaluate(d=> [d.open, !!d._old].join()), 'true,false', 'drawn anew: open');
    await page.locator('#gcFileTableWrap .file-incl').first().uncheck(); await settle(page);
    await page.locator('#gcFileTableWrap .file-incl').first().check(); await settle(page);
    assert.equal(await group.evaluate(d=> d.open), true, 'drawn anew again: open');
    // closed: drawn anew, closed
    await group.locator('summary').click(); await settle(page);
    await undo(page); await undo(page, true);
    assert.equal(await group.evaluate(d=> d.open), false, 'closed: drawn anew closed');
    // opened by the keyboard too
    await group.locator('summary').focus(); await page.keyboard.press('Enter'); await settle(page);
    assert.equal(await group.evaluate(d=> d.open), true, 'Enter opens it');
    // × takes the box away, the files marked as seen
    await page.click('#gcAlerts [data-action="gc-dismiss-check"]'); await settle(page);
    assert.equal(await page.locator('#gcAlerts .alert').count(), 0, 'dismissed');
    const st = await moduleState(page, 'gc');
    assert.ok(st.files.every(f=> Array.isArray(f.seen) && f.seen.includes('check:alone')), 'every file marked');
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
