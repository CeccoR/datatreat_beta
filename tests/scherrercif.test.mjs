/* XRPD's Scherrer card: each sample's CIF (v575), one or none, in place of v574's peaks
   matched across samples; (v606, the user's request) chosen in the card's list of CIFs, the
   Rietveld card's phases' list (xrd-phases.js), in place of v605's selector.
   - CIFs read by the list's drop zone and + CIF (the file chooser opened by a click): (v617) the
     fixture's SrTiO₃ into the empty list every sample's, the tetragonal one into the list holding
     it none's, then s01's by its round button, s02 None by its own (to v616 the first CIF read the
     sample on show's);
     the first's peaks named (100) to (310), the second's with (101)/(110) where two reflections
     fall within 1.5 FWHM (v613; to v612 half a FWHM), the third's listed with no hkl; the rule in grey under the table;
     the size chart by sample, a series a species (two), the third not charted and said so; by
     peak, a box per species' reflection; the CSVs with the species and hkl;
   - each sample its own round button, the one on show's; s02 given s00's CIF by its round
     button; None by its own (v617: to v616 the one chosen clicked again), a round button clicked
     again still on; a click on a row, its round button, None's too;
   - the tab's other CIFs: a Rietveld card's phase offered by + CIF's menu, beside files,
     taken as a file read is (into a list holding some: none's);
   - choices undone and redone, the list, the table and the state with them;
   - the project exported and opened again: the CIFs, the list, the table, the chart as they
     were;
   - a project of an older version (no CIFs: its peaks were matched across samples): opened
     with no error, no CIF, its peaks not grouped, nothing said but the chart's "Not charted, no
     CIF" (v586: to v585 an info box in the card until a CIF was chosen); a CIF added, every
     sample charted (v617), undone; one that is no CIF said under the list;
   - the right column's first title level with the plot frame's top (CLAUDE.md), the list under
     the parameters, the note under it;
   - (v576) by peak, each reflection by its hkl alone, whole (to v575 its species before it, cut
     in the middle), each box of one sample seen in its colour (to v575 its lines alone);
   - (v576) the CIFs' texts saved once (a pool in the card's state, the samples referring to
     it), undone, redone, exported and opened again as before; a project of v575 (each sample
     its text), one of v605 (no list) and one of v616 opened as they were, the list the samples'
     CIFs, None the choice of the sample with none (v617); a card
     switched to Rietveld and back, a sample left out and taken back in meanwhile, its CIF kept;
   - (v603) a pattern whose Kα2 peaks are resolved (115° to 140°): each peak as any other, here
     unassigned (v576 to v602 named "(hkl) Kα2"), out of the sizes and the chart, the rule in
     grey saying how many; one removed by its ×;
   - (v577) a sample left out holding its CIF by the card's pool in the project (to v576 its
     text whole, once more), with the card a Scherrer and a Rietveld one, the text in the pool
     though no sample in use has it; the project opened again, the sample taken back in with
     its CIF, undone and redone;
   - (v606) the list the Rietveld card's, row for row, None at its top (v617): CIFs dropped on it,
     several at once, into the empty list the first every sample's, the others none's, into a
     list holding some none's; a row's download (its text as read) and its × (gone from the
     samples that had it, None theirs; undone); its menu; the keyboard; every file removed, the
     list kept.
   No page error, no CSP violation. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { start, openModule, loadFiles, settle, moduleState, undo, download, readZip, parseCsv, exportProject, importProject, projectFile, openProject, firstTop, answer } from './helpers.mjs';
import { xrdml, PEROV_HI } from './fixtures.mjs';

let env;
before(async ()=>{ env = await start(); });
after(()=> env && env.close());

const P = '#xrdA1';
// The table's head and its rows' cells; the card's state.
const table = page => page.$eval(P + 'PeakTableWrap', w=> ({ head: [...w.querySelectorAll('th')].map(t=> t.textContent), rows: [...w.querySelectorAll('.peak-row')].map(r=> [...r.cells].map(c=> c.textContent)),
  rule: (w.querySelector('.xrd-hkl-rule') || {}).textContent || null, ka2: [...w.querySelectorAll('.xrd-ka2')].map(c=> c.textContent) }));
/* The card's CIFs (v606): its rows, each its formula (v617, None first), "●" after it where its
   round button is on (the sample on show's), "(off)" where it is disabled; which of the list, the
   drop zone and + CIF are on show. */
const cifs = page => page.evaluate(p=>{
  const on = id =>{ const e = document.querySelector(p + id); return !!e && !e.hidden && e.getBoundingClientRect().height > 0; };
  return { rows: [...document.querySelectorAll(p + 'PhaseList .rv-cif')].map(r=>{ const b = r.querySelector('input[type="radio"]'); return r.querySelector('.rv-cif-f').textContent + (b.checked ? ' ●' : '') + (b.disabled ? ' (off)' : ''); }),
    list: on('PhaseList'), zone: on('CifDz'), mini: on('AddCif') };
}, P);
const shown = async page => ((await cifs(page)).rows.find(r=> r.endsWith(' ●')) || '').replace(' ●', '');
const scherrer = async page => (await moduleState(page, 'xrd')).cards[0].states.scherrer;
const cifFiles = async page => (await scherrer(page)).cif.map(q=> q && q.file);
// The size chart: its legend, its names under it, its boxes' colours and least height (px), the note under it.
// (v649: each species' series without and with Rachinger, the fixture's XRDML naming its Kα₂)
const TWO = ['SrTiO3, without Rachinger', 'SrTiO3, with Rachinger (Kα₁)', 'BaTiO3, without Rachinger', 'BaTiO3, with Rachinger (Kα₁)'];
const chart = page => page.evaluate(p=>{
  const svg = document.querySelector(p + 'SizeBarSvg'), wrap = svg.closest('.plot-wrap'), rects = [...svg.querySelectorAll('rect')].filter(r=> /^#/.test(r.getAttribute('fill')));
  return { shown: wrap.style.display !== 'none', legend: [...document.querySelectorAll(p + 'SizeBarLegend span')].map(s=> s.textContent),
    names: [...svg.querySelectorAll('.plot-tick')].map(t=> t.textContent).filter(t=> !/^[\d.]+$/.test(t)),
    boxes: rects.map(r=> r.getAttribute('fill')), least: Math.min(...rects.map(r=> r.getBoundingClientRect().height)), note: document.querySelector(p + 'SizeByNote').textContent,
    chips: [...document.querySelectorAll(p + 'SizeBy [data-size-by]')].map(b=> b.dataset.sizeBy + (b.disabled ? ':off' : '')) };
}, P);
const step = async page =>{ await page.click(P + 'Next'); await settle(page); };
// A row of the list by its formula; its round button pressed (a click on it, or on its row).
const row = (page, f)=> page.locator(P + 'PhaseList .rv-cif').filter({ has: page.locator('.rv-cif-f', { hasText: new RegExp('^' + f + '$') }) });
async function choose(page, f, on = 'input'){ await row(page, f).locator(on).click(); await settle(page); }
// The items of the menu + CIF opens (where the tab's other cards have CIFs this one has not).
const menu = page => page.locator('.an-menu:not([hidden]) [data-kind]').allTextContents();
/* CIFs read, as a person reads them: the drop zone (no CIF yet) or + CIF clicked (a gesture: the
   file chooser opens), its menu's "CIF files…" chosen where it opens one, the files given to the
   chooser. */
async function addCif(page, files){
  const zone = (await cifs(page)).zone ? P + 'CifDz' : P + 'AddCif';
  const fc = page.waitForEvent('filechooser');
  await page.click(zone);
  if ((await menu(page)).length) await page.click('.an-menu:not([hidden]) [data-kind="files"]');
  const chooser = await fc;
  assert.equal(chooser.isMultiple(), true, 'several CIFs at once');
  await chooser.setFiles(files);
  await settle(page);
}
// The card made another kind; a file left out or taken back in (what: its box ticked after).
async function kindOf(page, k){ await page.click('#tab-xrd .an-card[data-an="1"] .an-type'); await page.click(`.an-menu:not([hidden]) [data-kind="${k}"]`); await settle(page); }
async function leave(page, i, what){ await page.locator('#xrdFileTableWrap .file-incl').nth(i).click(); await settle(page); assert.ok(what === await page.locator('#xrdFileTableWrap .file-incl').nth(i).isChecked()); }
// (v613: at 1.5 times the FWHM the tetragonal CIF's pairs of lines 1 % apart both within each
// peak's tolerance; to v612 at half of it (100), (200), (211), (220) alone)
const TET = ['(001)/(100)', '(101)/(110)', '(111)', '(002)/(200)', '(112)/(211)', '(202)/(220)', '(103)/(301)/(310)'];
const HKL = ['(100)', '(110)', '(111)', '(200)', '(211)', '(220)', '(310)'];
const filesOf = d => Object.fromEntries(readZip(d.buf).map(e=> [e.name.replace(/^.* - /, ''), parseCsv(e.data.toString('utf8').replace(/^﻿/, ''), ';')]));
const CU = "data_Cu\n_cell_length_a 3.615\n_cell_length_b 3.615\n_cell_length_c 3.615\n_cell_angle_alpha 90\n_cell_angle_beta 90\n_cell_angle_gamma 90\n_chemical_formula_sum 'Cu4'\n"
  + "loop_\n_symmetry_equiv_pos_as_xyz\n'x, y, z'\nloop_\n_atom_site_label\n_atom_site_type_symbol\n_atom_site_fract_x\n_atom_site_fract_y\n_atom_site_fract_z\nCu1 Cu 0 0 0\nCu2 Cu 0.5 0.5 0\nCu3 Cu 0.5 0 0.5\nCu4 Cu 0 0.5 0.5\n";

test('a CIF a sample, chosen in the card\'s list (v606), None at its top (v617): the first CIF into an empty list every sample\'s, one into a list holding some none\'s; the hkl, the species\' series, the tab\'s other CIFs, the CSVs, undo and redo, the project opened again', async ()=>{
  const { page, errors, csp, close } = await env.page({ viewport: { width: 1400, height: 1000 } });
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd);
    assert.deepEqual(await cifs(page), { rows: [], list: false, zone: true, mini: false }, 'no CIF: the drop zone');
    assert.deepEqual((await chart(page)).shown, false, 'no CIF: nothing charted');
    assert.equal((await chart(page)).note, 'Not charted, no CIF: s00, s01, s02.');
    // The fixture's SrTiO₃, read by the drop zone into the empty list: every sample's (v617).
    await addCif(page, env.fx.cif);
    let t = await table(page);
    assert.deepEqual(t.head.slice(0, 4), ['#', '2θ (°)', 'hkl', 'Relative Intensity']);
    assert.deepEqual(t.rows.map(r=> r[2]), HKL);
    assert.equal(t.rule, 'hkl: the reflections of SrTiO3 at λ 1.540598 Å within 1.5 FWHM of a peak\'s 2θ, 0.1° at least.');
    assert.deepEqual([await cifs(page), await cifFiles(page), (await chart(page)).note], [{ rows: ['None', 'SrTiO₃ ●'], list: true, zone: false, mini: true }, ['SrTiO3.cif', 'SrTiO3.cif', 'SrTiO3.cif'], '']);
    // s01: SrTiO₃ too; the tetragonal one read by + CIF into a list holding one: none's; then
    // chosen for s01 by its round button.
    await step(page);
    assert.deepEqual((await cifs(page)).rows, ['None', 'SrTiO₃ ●']);
    await addCif(page, env.fx.tetra);
    assert.deepEqual([(await cifs(page)).rows, await cifFiles(page)], [['None', 'SrTiO₃ ●', 'BaTiO₃'], ['SrTiO3.cif', 'SrTiO3.cif', 'SrTiO3.cif']]);
    await choose(page, 'BaTiO₃');
    t = await table(page);
    assert.deepEqual([t.rows.map(r=> r[2]), (await cifs(page)).rows], [TET, ['None', 'SrTiO₃', 'BaTiO₃ ●']]);
    // s02: None by its round button: its peaks listed, no hkl, not charted.
    await step(page);
    await choose(page, 'None');
    t = await table(page);
    assert.deepEqual([t.head.includes('hkl'), t.rows.length, t.rule, await shown(page)], [false, 7, null, 'None']);
    assert.deepEqual(await cifFiles(page), ['SrTiO3.cif', 'BaTiO3_tetra.cif', null]);
    let c = await chart(page);
    // (v649: the fixture's XRDML naming its Kα₂, each sample two boxes, without and with Rachinger,
    // the second lighter)
    assert.deepEqual([c.shown, c.legend, c.names, c.boxes, c.note, c.chips], [true, TWO, ['s00', 's01'], ['#e05f8a', '#eea7bf', '#2bb5a8', '#8ad6cf'], 'Not charted, no CIF: s02.', ['sample', 'peak']]);
    assert.ok(c.least >= 6.5, `a box of several sizes, at least the mean's cross tall: ${c.least}`);
    // By peak: a box per species' reflection, over its samples (one each here): each seen in
    // its colour, its name its hkl alone, whole (v576); its species its colour's, in the legend.
    await page.click(P + 'SizeBy [data-size-by="peak"]'); await settle(page);
    c = await chart(page);
    const TET_HKL = TET, byPeak = [...HKL.map(h=> 'SrTiO3 ' + h), ...TET_HKL.map(h=> 'BaTiO3 ' + h)];
    // (v649: the tetragonal CIF on s01's cubic pattern, its last peak's Kα₁ 2θ and narrower width
    // name (301)/(310) alone, where its doublet's top and width take (103) too: a row each, a box
    // each, the doublet's and the Kα₁'s; 15 rows of pairs, narrower boxes, the mean's cross a
    // box of one size is as tall as smaller with them, 5 px at least)
    assert.deepEqual(c.names, [...HKL, ...TET_HKL, '(301)/(310)']);
    assert.deepEqual([c.legend, c.boxes, c.least >= 5], [TWO, [...HKL.flatMap(()=> ['#e05f8a', '#eea7bf']), ...TET_HKL.slice(0, -1).flatMap(()=> ['#2bb5a8', '#8ad6cf']), '#2bb5a8', '#8ad6cf'], true], `one sample two boxes, seen: ${c.least} px`);
    // The CSVs: the species and hkl of each peak, the sizes by species and hkl.
    const z = filesOf(await download(page, ()=> page.click('.proj-csv')));
    const pk = z['peaks.csv'], colOf = h => pk.slice(1).map(r=> r[pk[0].indexOf(h)]).filter(v=> v !== '');
    assert.deepEqual([colOf('Peak_hkl_s00'), colOf('Peak_hkl_s01').slice(0, 2), colOf('Peak_Species_s01')[0], colOf('Peak_hkl_s02'), colOf('Peak_Species_s02')], [HKL, TET.slice(0, 2), 'BaTiO3', [], []]);
    assert.deepEqual(z['crystallite_size.csv'].map(r=> r.slice(0, 2)), [['Sample', 'Species'], ['s00', 'SrTiO3'], ['s01', 'BaTiO3'], ['s02', '']]);
    const bp = z['crystallite_size_by_peak.csv'];
    // (v649: each sample's Kα₁ size after its doublet's, the Kα₁ peaks' own row among them)
    assert.deepEqual([bp[0].slice(0, 3), bp[0].slice(-4), bp.slice(1).map(r=> r[0] + ' ' + r[1])], [['Species', 'hkl', 'Crystallite_size_nm'], ['Crystallite_size_nm_s00', 'Crystallite_size_nm_s01', 'Crystallite_size_Ka1_nm_s00', 'Crystallite_size_Ka1_nm_s01'], [...byPeak, 'BaTiO3 (301)/(310)']]);
    // s02 given s00's CIF by its round button.
    await choose(page, 'SrTiO₃');
    assert.deepEqual([(await table(page)).rows.map(r=> r[2]).filter(h=> h !== 'unassigned').length > 0, await cifFiles(page), (await cifs(page)).rows], [true, ['SrTiO3.cif', 'BaTiO3_tetra.cif', 'SrTiO3.cif'], ['None', 'SrTiO₃ ●', 'BaTiO₃']]);
    // Its text saved once (v576): the state's pool, two texts for three samples and the list.
    const sc = await scherrer(page);
    assert.deepEqual([sc.cif.map(q=> q.ref), sc.cifList, sc.cifTexts.length, JSON.stringify(sc).split('data_SrTiO3').length - 1],
      [[0, 1, 0], [{ file: 'SrTiO3.cif', ref: 0 }, { file: 'BaTiO3_tetra.cif', ref: 1 }], 2, 1]);
    assert.deepEqual((await chart(page)).note, '');
    // A Rietveld card's phase: + CIF offers it, beside files; taken into the list holding two:
    // none's, every sample's choice kept.
    await page.setInputFiles('#xrdR2CifInput', env.fx.put('Cu_fcc.cif', CU));
    await page.waitForSelector('#xrdR2PhaseList input[data-on]'); await settle(page);
    assert.deepEqual((await cifs(page)).rows, ['None', 'SrTiO₃ ●', 'BaTiO₃'], 'the list the card\'s own');
    await page.click(P + 'AddCif');
    assert.deepEqual(await menu(page), ['CIF files…', 'Cu4'], 'the tab\'s CIFs this card has not, each once');
    await page.click('.an-menu:not([hidden]) [data-kind="c0"]'); await settle(page);
    assert.deepEqual([(await cifs(page)).rows, await cifFiles(page)], [['None', 'SrTiO₃ ●', 'BaTiO₃', 'Cu'], ['SrTiO3.cif', 'BaTiO3_tetra.cif', 'SrTiO3.cif']]);
    const fc = page.waitForEvent('filechooser');
    await page.click(P + 'AddCif'); await fc;
    assert.deepEqual(await menu(page), [], 'none left to offer: the file chooser, no menu');
    // Undo and redo, a step each: Cu₄ taken, then the Rietveld card's phase, then s02's CIF.
    await undo(page);
    assert.deepEqual([(await cifs(page)).rows, await cifFiles(page)], [['None', 'SrTiO₃ ●', 'BaTiO₃'], ['SrTiO3.cif', 'BaTiO3_tetra.cif', 'SrTiO3.cif']]);
    await undo(page);
    assert.equal(await page.locator('#xrdR2PhaseList .rv-cif').count(), 0);
    await undo(page);
    assert.deepEqual([await cifFiles(page), await shown(page), (await table(page)).head.includes('hkl'), (await chart(page)).note], [['SrTiO3.cif', 'BaTiO3_tetra.cif', null], 'None', false, 'Not charted, no CIF: s02.']);
    await undo(page, true);
    assert.deepEqual([await cifFiles(page), await shown(page), (await table(page)).head.includes('hkl')], [['SrTiO3.cif', 'BaTiO3_tetra.cif', 'SrTiO3.cif'], 'SrTiO₃', true]);
    // None by its round button (a step), the CIF kept in the list; SrTiO₃ clicked again, still chosen.
    await choose(page, 'None');
    assert.deepEqual([await cifFiles(page), (await cifs(page)).rows, (await table(page)).head.includes('hkl')], [['SrTiO3.cif', 'BaTiO3_tetra.cif', null], ['None ●', 'SrTiO₃', 'BaTiO₃'], false]);
    await undo(page);
    assert.deepEqual(await shown(page), 'SrTiO₃');
    await choose(page, 'SrTiO₃');
    assert.deepEqual(await shown(page), 'SrTiO₃', 'a round button: clicked again, still on');
    await undo(page, true);
    assert.deepEqual(await shown(page), 'None');
    // A click on a row: its round button, None's too.
    await choose(page, 'BaTiO₃', '.rv-cif-f');
    assert.deepEqual([await cifFiles(page), await shown(page)], [['SrTiO3.cif', 'BaTiO3_tetra.cif', 'BaTiO3_tetra.cif'], 'BaTiO₃']);
    await choose(page, 'None', '.rv-cif-f');
    assert.deepEqual(await shown(page), 'None');
    // The project exported and opened again from its file.
    const { obj } = await exportProject(page);
    await importProject(page, projectFile(env, 'cifs.datatreat', { ...obj, title: 'CIFs again' }));
    await openProject(page, 'xrd', 'CIFs again');
    assert.deepEqual([await cifFiles(page), (await cifs(page)).rows], [['SrTiO3.cif', 'BaTiO3_tetra.cif', null], ['None ●', 'SrTiO₃', 'BaTiO₃']]);
    assert.equal((await table(page)).head.includes('hkl'), false, 's02 on show, as it was saved');
    for (const [want, on] of [[HKL, 'SrTiO₃'], [TET, 'BaTiO₃']]){
      await step(page);
      assert.deepEqual([(await table(page)).rows.map(r=> r[2]), await shown(page)], [want, on]);
    }
    c = await chart(page);
    assert.deepEqual([c.legend, c.note, c.chips, c.names.length], [TWO, 'Not charted, no CIF: s02.', ['sample', 'peak'], 15], 'by peak, as it was left');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

test('an older version\'s project: no CIF, its peaks not grouped, not charted, nothing else said (v586); the tops aligned, the list under the parameters (CLAUDE.md)', async ()=>{
  const { page, errors, csp, close } = await env.page({ viewport: { width: 1400, height: 1000 } });
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd);
    // As v574 saved it: no samples' CIFs, the chart by peak (its peaks matched across samples).
    const { obj } = await exportProject(page), st = obj.state;
    const cards = st.cards.map(a=> a.type !== 'scherrer' ? a : { ...a, states: { ...a.states, scherrer: (({ cif, ...s })=> ({ ...s, sizeBy: 'peak' }))(a.states.scherrer) } });
    assert.ok(!('cif' in cards[0].states.scherrer));
    await importProject(page, projectFile(env, 'v574.datatreat', { ...obj, title: 'Old XRPD', appVersion: 'v574', state: { ...st, cards } }, { sign: true }));
    await openProject(page, 'xrd', 'Old XRPD');
    const note = page => page.$eval(P + 'CifNote', n=> [...n.querySelectorAll('.alert')].map(a=> a.className + ': ' + a.textContent));
    assert.deepEqual(await note(page), [], 'no box in the card: the chart says why the sizes are not charted');
    assert.deepEqual([await cifFiles(page), 'oldGroups' in (await scherrer(page)), (await table(page)).head.includes('hkl'), (await table(page)).rows.length], [[null, null, null], false, false, 7]);
    assert.deepEqual(await cifs(page), { rows: [], list: false, zone: true, mini: false });
    let c = await chart(page);
    assert.deepEqual([c.shown, c.chips, c.note], [false, [], 'Not charted, no CIF: s00, s01, s02.']);
    // The right column's first title on the plot frame's top; the list under the parameters, in
    // the column, the note under it, the buttons under that.
    const top = await firstTop(page, '#tab-xrd .an-card:nth-child(1)', { frame: 'svg.plot', head: ':scope .col.mw280 > .param-head' });
    assert.ok(Math.abs(top.top - top.frame) <= 1, `the title ${top.text}'s top ${top.top}, the plot frame's ${top.frame}`);
    const order = await page.$eval(P + 'Cifs', b=>{ const col = b.closest('.col'), at = e => e.getBoundingClientRect();
      return { under: at(b).top >= at(col.querySelector('.param-grid')).bottom, inCol: at(b).left >= at(col).left - 0.5 && at(b).right <= at(col).right + 0.5,
        note: at(col.querySelector('[id$="CifNote"]')).top >= at(b).bottom, btns: at(col.querySelector('.xrd-pk-btns')).top >= at(b).bottom }; });
    assert.deepEqual(order, { under: true, inCol: true, note: true, btns: true });
    // A CIF added into the empty list: every sample's, charted (v617); undone, none.
    await addCif(page, env.fx.cif);
    c = await chart(page);
    assert.deepEqual([await note(page), c.shown, c.legend, c.note, await cifFiles(page)], [[], true, TWO.slice(0, 2), '', ['SrTiO3.cif', 'SrTiO3.cif', 'SrTiO3.cif']]);
    await undo(page);
    assert.deepEqual([await cifFiles(page), (await chart(page)).note, await note(page), (await cifs(page)).rows], [[null, null, null], 'Not charted, no CIF: s00, s01, s02.', [], []]);
    // A CIF that cannot be read: said under the list, nothing chosen.
    await addCif(page, env.fx.put('bad.cif', 'nothing here'));
    await page.waitForSelector(P + 'CifNote .alert.bad');
    assert.deepEqual((await note(page)).pop(), 'alert bad compact: ✕ Not added: bad.cif: not a CIF: no data_ block found.');
    assert.deepEqual([await cifFiles(page), (await cifs(page)).rows], [[null, null, null], []]);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v576: the CIFs' texts saved once. A project of v575 (each sample its CIF's text in its entry)
   opened as it was, saved anew with the pool; so one of v605 (no list: v606's list the samples'
   CIFs, each sample's chosen as it was); the card switched to Rietveld (its Scherrer
   settings kept, the samples referring to the pool), a sample left out, the card a Scherrer one
   again, the sample taken back in: its CIF with it (held whole, as the pool it comes back to
   may be another); undone and redone. */
test('the CIFs\' texts once: a project of v575 and one of v605 opened as they were; a card switched to Rietveld and back, a sample left out meanwhile, its CIF kept (v576)', async ()=>{
  const { page, errors, csp, close } = await env.page({ viewport: { width: 1400, height: 1000 } });
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd);
    await addCif(page, env.fx.cif);
    await step(page); await step(page);
    await choose(page, 'None');
    await step(page); await step(page);
    const rows = (await table(page)).rows.map(r=> r[2]);
    const { obj } = await exportProject(page), st = obj.state, sc = st.cards[0].states.scherrer;
    assert.deepEqual([sc.cif, sc.cifTexts.length, JSON.stringify(obj).split('data_SrTiO3').length - 1], [[{ file: 'SrTiO3.cif', ref: 0 }, { file: 'SrTiO3.cif', ref: 0 }, null], 1, 1], 'the text once in the project');
    // As v575 saved it: each sample its text.
    const inline = (({ cifTexts, cifList, ...s })=> ({ ...s, cif: s.cif.map(q=> q && { file: q.file, cif: cifTexts[q.ref] }) }))(sc);
    const cards = st.cards.map((a, i)=> i ? a : { ...a, states: { ...a.states, scherrer: inline } });
    await importProject(page, projectFile(env, 'v575cifs.datatreat', { ...obj, title: 'Inline CIFs', appVersion: 'v575', state: { ...st, cards } }, { sign: true }));
    await openProject(page, 'xrd', 'Inline CIFs');
    assert.deepEqual([await cifFiles(page), (await cifs(page)).rows, (await table(page)).rows.map(r=> r[2])], [['SrTiO3.cif', 'SrTiO3.cif', null], ['None', 'SrTiO₃ ●'], rows], 'opened as it was');
    const again = await scherrer(page);
    assert.deepEqual([again.cif, again.cifList, again.cifTexts], [sc.cif, sc.cifList, sc.cifTexts], 'saved with the pool and the list');
    // As v605 saved it: the pool, no list (v606's the samples' CIFs, each sample's chosen as it was).
    const v605 = st.cards.map((a, i)=> i ? a : { ...a, states: { ...a.states, scherrer: (({ cifList, ...s })=> s)(sc) } });
    await importProject(page, projectFile(env, 'v605cifs.datatreat', { ...obj, title: 'No list', appVersion: 'v605', state: { ...st, cards: v605 } }, { sign: true }));
    await openProject(page, 'xrd', 'No list');
    assert.deepEqual([await cifFiles(page), (await cifs(page)).rows, (await table(page)).rows.map(r=> r[2]), (await scherrer(page)).cifList], [['SrTiO3.cif', 'SrTiO3.cif', null], ['None', 'SrTiO₃ ●'], rows, sc.cifList], 'opened as it was');
    await step(page);
    assert.deepEqual([(await cifs(page)).rows, (await table(page)).head.includes('hkl')], [['None ●', 'SrTiO₃'], false], 's02: None');
    // As v616 saved it (the samples' CIFs and the list): each sample's CIF as saved, None s02's (v617).
    await importProject(page, projectFile(env, 'v616cifs.datatreat', { ...obj, title: 'v616 CIFs', appVersion: 'v616' }, { sign: true }));
    await openProject(page, 'xrd', 'v616 CIFs');
    assert.deepEqual([await cifFiles(page), (await cifs(page)).rows, (await table(page)).rows.map(r=> r[2])], [['SrTiO3.cif', 'SrTiO3.cif', null], ['None', 'SrTiO₃ ●'], rows], 'opened as it was');
    for (const want of ['None', 'SrTiO₃']){ await step(page); assert.deepEqual(await shown(page), want); }
    // The card a Rietveld one, s00 left out, the card a Scherrer one again, s00 back in: its CIF kept.
    await kindOf(page, 'rietveld');
    assert.deepEqual([(await scherrer(page)).cif, (await scherrer(page)).cifTexts.length], [sc.cif, 1], 'kept with the pool');
    await leave(page, 0, false);
    await kindOf(page, 'scherrer');
    assert.deepEqual(await cifFiles(page), ['SrTiO3.cif', null]);
    await leave(page, 0, true);
    assert.deepEqual(await cifFiles(page), ['SrTiO3.cif', 'SrTiO3.cif', null]);
    assert.deepEqual([(await scherrer(page)).cif, (await scherrer(page)).cifTexts.length], [sc.cif, 1]);
    await undo(page);
    assert.deepEqual(await cifFiles(page), ['SrTiO3.cif', null]);
    await undo(page, true);
    assert.deepEqual(await cifFiles(page), ['SrTiO3.cif', 'SrTiO3.cif', null]);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v577: a sample left out holds its CIF by the pool of its card's settings in the state saved,
   as a sample in use does (to v576 its text whole, once more in the project for each such
   sample): s00 and s01 given SrTiO3, s00 left out (the card a Scherrer one), s01 given none
   (the text in the pool for s00's alone), the card a Rietveld one: the text once in the project
   each time. The project opened again, the card a Scherrer one, s00 taken back in: its CIF
   with it; undone and redone. */
test('a sample left out holds its CIF by the card\'s pool in the project, its text once; opened again, taken back in with it (v577)', async ()=>{
  const { page, errors, csp, close } = await env.page({ viewport: { width: 1400, height: 1000 } });
  // The project as exported: s00's held CIF, the pool of the card's Scherrer settings, the text's count.
  const saved = async ()=>{ const { obj } = await exportProject(page), s = obj.state.cards[0].states.scherrer;
    return { obj, held: obj.state.files[0].held['A1:cif'], cif: s.cif, texts: s.cifTexts.length, n: JSON.stringify(obj).split('data_SrTiO3').length - 1 }; };
  const REF = { file: 'SrTiO3.cif', ref: 0 };
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd);
    await addCif(page, env.fx.cif);
    await step(page); await step(page);
    await choose(page, 'None');
    await step(page); await step(page);
    await leave(page, 0, false);
    let o = await saved();
    assert.deepEqual([o.held, o.cif, o.texts, o.n], [REF, [REF, null], 1, 1], 'left out: by the pool, the text once');
    await choose(page, 'None');
    assert.deepEqual(await cifFiles(page), [null, null]);
    o = await saved();
    assert.deepEqual([o.held, o.cif, o.texts, o.n], [REF, [null, null], 1, 1], 'its text in the pool for it alone');
    await kindOf(page, 'rietveld');
    o = await saved();
    assert.deepEqual([o.held, o.cif, o.texts, o.n], [REF, [null, null], 1, 1], 'the card a Rietveld one');
    // Opened again: the card a Scherrer one, s00 taken back in with its CIF; undone, redone.
    await importProject(page, projectFile(env, 'leftout.datatreat', { ...o.obj, title: 'Left out CIF' }, { sign: true }));
    await openProject(page, 'xrd', 'Left out CIF');
    await kindOf(page, 'scherrer');
    assert.deepEqual(await cifFiles(page), [null, null]);
    await leave(page, 0, true);
    assert.deepEqual(await cifFiles(page), ['SrTiO3.cif', null, null]);
    await undo(page);
    assert.deepEqual(await cifFiles(page), [null, null]);
    await undo(page, true);
    assert.deepEqual(await cifFiles(page), ['SrTiO3.cif', null, null]);
    for (let k = 0; k < 3 && !(await page.textContent(P + 'CurrentLabel')).includes('s00'); k++) await step(page);
    assert.deepEqual([await shown(page), (await table(page)).rows.map(r=> r[2])], ['SrTiO₃', HKL], 's00 shown, its peaks named');
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v603: the fixture's perovskite from 115° to 140°, its Kα2 peaks resolved: no Kα2 rule (to
   v602 each named "(hkl) Kα2" and left out of the sizes): each peak takes the reflections within
   its tolerance at λ, a Kα2 peak as any other, here none, unassigned, in the table and
   peaks.csv, out of the sizes (the mean, the chart by peak), the rule in grey saying how many.
   The peaks are the user's: a Kα2 peak removed by its ×, the table and the rule without it. */
test('Kα2 peaks resolved: each peak as any other, unassigned where no line at λ is within its tolerance; out of the sizes; removed by its × (v603)', async ()=>{
  const { page, errors, csp, close } = await env.page({ viewport: { width: 1400, height: 1000 } });
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', [env.fx.put('hi.xrdml', xrdml(0, { lo: 115, hi: 140, n: 1924, refl: PEROV_HI }))]);
    await addCif(page, env.fx.cif);
    // (v613: at 1.5 times the FWHM each Kα2 peak but (332)'s, read wide over its Kα1 peak, takes its line too)
    const HI = ['(331)', '(331)', '(420)', '(420)', '(421)', '(421)', '(332)', 'unassigned'];
    let t = await table(page);
    assert.deepEqual(t.rows.map(r=> r[2]), HI);
    assert.equal(t.rule, 'hkl: the reflections of SrTiO3 at λ 1.540598 Å within 1.5 FWHM of a peak\'s 2θ, 0.1° at least; 1 of 8 peaks unassigned, left out of its sizes.');
    // The mean over the assigned peaks' sizes alone (the table's own).
    const sizes = t.rows.filter(r=> r[2] !== 'unassigned').map(r=> +r[5]), mean = sizes.reduce((a, v)=> a + v, 0)/sizes.length;
    const said = await page.$eval(P + 'PeakTableWrap .size-summary b', b=> parseFloat(b.textContent));
    assert.ok(Math.abs(said - mean) < 0.1, `the mean ${said}, the assigned peaks' ${mean}`);
    await page.click(P + 'SizeBy [data-size-by="peak"]'); await settle(page);
    const c = await chart(page);
    // (v649: two boxes a reflection, without and with Rachinger; the Kα₂ peaks, marked, in neither Kα₁ box)
    assert.deepEqual([c.names, c.boxes.length, c.least >= 6.5], [['(331)', '(420)', '(421)', '(332)'], 8, true]);
    assert.deepEqual(t.ka2, ['Kα₂ of (331)', 'Kα₂ of (420)', 'Kα₂ of (421)', 'Kα₂ of (332)'], 'the Kα₂ peaks marked in the Kα₁ columns');
    const z = filesOf(await download(page, ()=> page.click('.proj-csv')));
    const pk = z['peaks.csv'];
    assert.deepEqual(pk.slice(1).map(r=> r[pk[0].indexOf('Peak_hkl_hi')]).filter(v=> v !== ''), HI);
    assert.deepEqual(z['crystallite_size_by_peak.csv'].slice(1).map(r=> r[1]), ['(331)', '(420)', '(421)', '(332)']);
    // (331)'s Kα2 peak removed by its ×: the table and the rule without it.
    await page.locator(P + 'PeakTableWrap .peak-row').nth(1).locator('.peak-del').click(); await settle(page);
    t = await table(page);
    assert.deepEqual([t.rows.map(r=> r[2]), t.rule.endsWith('; 1 of 7 peaks unassigned, left out of its sizes.')], [HI.slice(0, 1).concat(HI.slice(2)), true]);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});

/* v606: the card's list the Rietveld card's (xrd-phases.js), row for row: the same box, rows and
   zones as the Rietveld card's beside it (its tick a round button, no key: the Scherrer plot
   draws no phase; v617 a None row at its top, its round button, no download, no ×), the box lit
   while CIFs are dragged over it; (v617) two CIFs dropped at once into the empty list, the first
   every sample's, the other none's; two more into a list holding some, none's; a row's
   download (its CIF as read) and its × (the CIF gone from the list and from the samples that had
   it, None theirs; undone); its menu (its round button, the download, the × in red, last; the
   None row's its round button alone); the round buttons a group the arrow keys move along, the
   focus kept; every file removed, the list kept, none to choose, as the Rietveld card's phases. */
test('the Rietveld card\'s list, row for row, None at its top: CIFs dropped into an empty list and into one holding some, the download, the × (None), the menu, the keyboard; every file removed (v617)', async ()=>{
  const { page, errors, csp, close } = await env.page({ viewport: { width: 1400, height: 1000 } });
  // Files dragged and dropped on the Phases box at once, as from the desktop.
  const drop = files => page.evaluate(([sel, files])=>{
    const el = document.querySelector(sel), dt = new DataTransfer();
    files.forEach(f=> dt.items.add(new File([f.text], f.name)));
    const ev = t =>{ const e = new DragEvent(t, { dataTransfer: dt, bubbles: true, cancelable: true }); el.dispatchEvent(e); return e; };
    ev('dragenter');
    const over = ev('dragover'), lit = el.classList.contains('dragover');
    ev('drop');
    return { taken: over.defaultPrevented, lit, after: el.classList.contains('dragover') };
  }, [P + 'Cifs', files]);
  // (the CIFs' rows, None's aside)
  const rowsAre = n => page.waitForFunction(([p, n])=> document.querySelectorAll(p + 'PhaseList .rv-cif:not(.rv-cif-none)').length === n, [P, n]);
  const SRT = fs.readFileSync(env.fx.cif, 'utf8'), TETRA = fs.readFileSync(env.fx.tetra, 'utf8');
  try {
    await openModule(page, 'xrd');
    await loadFiles(page, 'xrd', env.fx.files.xrd);
    // Two CIFs dropped at once into the empty list: the first every sample's, the other none's.
    assert.deepEqual(await drop([{ name: 'SrTiO3.cif', text: SRT }, { name: 'BaTiO3_tetra.cif', text: TETRA }]), { taken: true, lit: true, after: false });
    await rowsAre(2); await settle(page);
    assert.deepEqual([(await cifs(page)).rows, await cifFiles(page)], [['None', 'SrTiO₃ ●', 'BaTiO₃'], ['SrTiO3.cif', 'SrTiO3.cif', 'SrTiO3.cif']]);
    // The Rietveld card's box beside it, the same CIF in each: the same parts, the same rows (but
    // the None row, the tick, the key and the row whose structure is on show).
    await page.setInputFiles('#xrdR2CifInput', env.fx.cif); await settle(page);
    const shape = pre => page.$eval(pre + 'Cifs', b=> [...b.querySelectorAll('*')].filter(e=> !e.matches('.rv-key, .rv-cif-none, .rv-cif-none *') && !e.closest('.rv-cif:nth-child(n+3)'))
      .map(e=> e.tagName + [...e.classList].filter(c=> c !== 'is-sel').map(c=> '.' + c).join('')).join(' '));
    const look = pre => page.$eval(pre + 'PhaseList .rv-cif:not(.rv-cif-none)', r=> [r.getBoundingClientRect().height, getComputedStyle(r).fontSize, r.querySelector('input').type, r.querySelector('.rv-cif-f').textContent,
      r.querySelector('.rv-cif-sg').textContent, [...r.querySelectorAll('button')].map(b=> b.getAttribute('aria-label'))]);
    assert.equal(await shape(P), await shape('#xrdR2'));
    const both = ['SrTiO₃', 'Pm-3m', ['Download the CIF of SrTiO3', 'Remove SrTiO3']];
    assert.deepEqual([await look(P), await look('#xrdR2')], [[28, '13px', 'radio', ...both], [28, '13px', 'checkbox', ...both]]);
    const none = await page.$eval(P + 'PhaseList .rv-cif-none', r=> [r === r.parentElement.firstElementChild, r.getBoundingClientRect().height, r.querySelector('input').type, r.textContent, r.querySelectorAll('button').length]);
    assert.deepEqual(none, [true, 28, 'radio', 'None', 0], 'None: the first row, a round button, no download, no ×');
    assert.equal(await page.locator('#xrdR2 .rv-cif-none, #xrdStdR .rv-cif-none').count(), 0, 'the Rietveld card\'s lists have no None row');
    // Two more dropped into the list holding some: none's, every sample's choice kept.
    await drop([{ name: 'Cu_fcc.cif', text: CU }, { name: 'SrTiO3.cif', text: SRT }]);
    await rowsAre(3); await settle(page);
    assert.deepEqual([(await cifs(page)).rows, await cifFiles(page)], [['None', 'SrTiO₃ ●', 'BaTiO₃', 'Cu'], ['SrTiO3.cif', 'SrTiO3.cif', 'SrTiO3.cif']], 'SrTiO₃ not twice');
    // s00 given BaTiO₃; s02 on show, its row's download: its CIF as read, under its file's name, nothing changed.
    await choose(page, 'BaTiO₃'); await step(page); await step(page);
    assert.deepEqual([await cifFiles(page), await shown(page)], [['BaTiO3_tetra.cif', 'SrTiO3.cif', 'SrTiO3.cif'], 'SrTiO₃']);
    const d = await download(page, ()=> row(page, 'SrTiO₃').locator('[data-dl]').click());
    assert.deepEqual([d.name, d.buf.toString('utf8') === SRT, await cifFiles(page), (await cifs(page)).rows], ['SrTiO3.cif', true, ['BaTiO3_tetra.cif', 'SrTiO3.cif', 'SrTiO3.cif'], ['None', 'SrTiO₃ ●', 'BaTiO₃', 'Cu']]);
    // Its ×: gone from the list and from s01 and s02, None theirs; undone, back (s00 on show, as
    // the step before it was taken).
    await row(page, 'SrTiO₃').locator('[data-del]').click(); await settle(page);
    assert.deepEqual([(await cifs(page)).rows, await cifFiles(page), (await table(page)).head.includes('hkl')], [['None ●', 'BaTiO₃', 'Cu'], ['BaTiO3_tetra.cif', null, null], false]);
    await undo(page);
    assert.deepEqual([(await cifs(page)).rows, await cifFiles(page), (await table(page)).rows.map(r=> r[2])], [['None', 'SrTiO₃', 'BaTiO₃ ●', 'Cu'], ['BaTiO3_tetra.cif', 'SrTiO3.cif', 'SrTiO3.cif'], TET]);
    // A row's menu: its round button, its download, its × in red, last; its round button pressed
    // from it. None's: its round button alone.
    const items = ()=> page.$$eval('.row-menu [data-ctl]', bs=> bs.map(b=> (b.getAttribute('aria-checked') === 'true' ? '✓ ' : '') + b.textContent + (b.classList.contains('is-danger') ? ' (red)' : '')));
    await row(page, 'Cu').click({ button: 'right' });
    assert.deepEqual(await items(), ['This sample\'s CIF: Cu4', 'Download the CIF of Cu4', 'Remove Cu4 (red)']);
    await page.click('.row-menu [data-ctl="0"]'); await settle(page);
    assert.deepEqual(await shown(page), 'Cu');
    await row(page, 'None').click({ button: 'right' });
    assert.deepEqual(await items(), ['This sample\'s CIF: None']);
    await page.keyboard.press('Escape');
    // The keyboard: the round buttons a group, ↑ and ↓ choosing along it (the focus kept as the
    // rows are written anew); None among them.
    await row(page, 'Cu').locator('input').focus();
    for (const [key, want] of [['ArrowUp', 'BaTiO₃'], ['ArrowUp', 'SrTiO₃'], ['ArrowUp', 'None'], ['ArrowDown', 'SrTiO₃']]){
      await page.keyboard.press(key); await settle(page);
      assert.deepEqual([await shown(page), await page.evaluate(()=> document.activeElement.getAttribute('aria-label'))], [want, 'This sample\'s CIF: ' + want.replace('₃', '3')]);
    }
    assert.deepEqual(await cifFiles(page), ['SrTiO3.cif', 'SrTiO3.cif', 'SrTiO3.cif']);
    // Every file removed: the list kept (none to choose: the card is on show again with a file), as
    // the Rietveld card's phases.
    await page.click('#xrdFileTableWrap .remove-all'); await answer(page, 'ok');
    assert.deepEqual([(await cifs(page)).rows, (await scherrer(page)).cif], [['None ● (off)', 'SrTiO₃ (off)', 'BaTiO₃ (off)', 'Cu (off)'], []]);
    await undo(page);
    assert.deepEqual([(await cifs(page)).rows, await cifFiles(page)], [['None', 'SrTiO₃ ●', 'BaTiO₃', 'Cu'], ['SrTiO3.cif', 'SrTiO3.cif', 'SrTiO3.cif']]);
    assert.deepEqual(errors, []); assert.deepEqual(await csp(), []);
  } finally { await close(); }
});
