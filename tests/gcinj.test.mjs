/* GC's Integration card's injection methods (v631, gc-inj.js) and its Options window's markup
   (gc-opts-html.js, modal.js), in Node: no browser. The carrier gases' thermal factors and the
   flows the engine is handed for every pair of a declared and a real gas (1 for N₂ declared with
   argon real: v630's injection to the byte; the centre of τ₁'s prior 1.40 × V/F_real, V/F as
   shown × 1.40 × K_declared / K_real); the methods a project holds read back (Standard, the user's,
   their gases and files, everything else its default: a project of v630 Standard alone) and
   written (none where Standard alone holds every file); a method added, renamed, changed and
   deleted (its files back on Standard, the others' kept), files put on one; a file's method; the
   window's rows, every name escaped. The card's keys, calibration and states with methods are
   integmodel.test.mjs's. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as G from '../gc-tcd.js';
import * as I from '../gc-inj.js';
import * as OH from '../gc-opts-html.js';
import { winHtml } from '../modal.js';

// modkit.js's isObj, from its source (modkit.js needs a page to load)
const U = { isObj: new Function(`${/^export const isObj = .*$/m.exec(fs.readFileSync(new URL('../modkit.js', import.meta.url), 'utf8'))[0].replace(/^export /, '')}\nreturn isObj;`)() };
const u = { esc: s => String(s).replace(/[&<>"']/g, c=> ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]), X_SVG: ()=> '<svg/>' };
const STD = I.standard(), at = (decl, real, inj = G.DEFAULT_METHOD.injection)=> ({ name: 'x', injection: { ...inj }, decl, real });
const near = (a, b, tol, what)=> assert.ok(Math.abs(a - b) <= tol*Math.abs(b), `${what}: ${a} for ${b}`);

test('the gases: their thermal factors (MKS; argon 1.40, the physics\' own; Ar/CH₄ by 1/K = Σ x/K), the lists the GC software and the lines offer', ()=>{
  assert.deepEqual(Object.fromEntries(Object.entries(I.CARRIERS).map(([k, g])=> [k, +g.K.toFixed(4)])), { n2: 1, he: 1.454, h2: 1.011, ar: 1.4, arch4: 1.3367 });
  assert.equal(I.CARRIERS.arch4.K, 1/(0.95/1.40 + 0.05/0.719));
  assert.deepEqual([I.DECLARED, I.REAL], [['n2', 'he', 'h2', 'arch4'], ['n2', 'he', 'h2', 'ar', 'arch4']], 'no pure argon to declare');
  assert.deepEqual(Object.values(I.CARRIERS).map(g=> [g.label, g.csv]), [['N₂', 'N2'], ['He', 'He'], ['H₂', 'H2'], ['Ar', 'Ar'], ['Ar/CH₄', 'Ar/CH4']]);
});

test('the injection the engine is handed: v630\'s to the byte for N₂ declared with argon real; τ₁\'s centre at V/F × 1.40 × K_declared / K_real for every other pair', ()=>{
  const e = I.effective(STD);
  assert.equal(JSON.stringify(e), JSON.stringify(G.DEFAULT_METHOD.injection), 'N₂ for argon: the numbers as shown, in their order');
  assert.equal(I.flowScale(STD), 1);
  assert.deepEqual([I.vfOf(STD), I.tauOf(STD)], [15/28, 15/28]);
  // every pair: the flows scaled by K_real / (1.40 K_declared), the loop and the split as shown
  for (const decl of I.DECLARED) for (const real of I.REAL){
    const m = at(decl, real, { loop: 0.25, column: 14, split: 2, purge: 3 }), r = I.CARRIERS[real].K/(1.40*I.CARRIERS[decl].K), x = I.effective(m);
    assert.deepEqual([x.loop, x.split], [0.25, 2], `${decl}/${real}`);
    near(x.column, 14*r, 1e-15, `${decl}/${real} column`); near(x.purge, 3*r, 1e-15, `${decl}/${real} purge`);
    near(I.tauOf(m), I.vfOf(m)*1.40*I.CARRIERS[decl].K/I.CARRIERS[real].K, 1e-12, `${decl}/${real} τ₁'s centre`);
  }
  // the user's instrument: 1; the stirred loop where the gas declared is the one that flows (1.40 V/F); He metered as N₂
  const tau = (decl, real)=> I.tauOf(at(decl, real))/I.vfOf(at(decl, real));
  assert.equal(tau('n2', 'ar'), 1);
  for (const g of ['n2', 'he', 'h2', 'arch4']) near(tau(g, g), 1.40, 1e-12, g + ' declared and real');
  near(tau('n2', 'he'), 1.40/1.454, 1e-12, 'He metered as N₂');
  near(tau('arch4', 'ar'), 1.3367, 1e-4, 'argon metered as Ar/CH₄: 1.40 × 1.3367 / 1.40');
  // a number left empty: empty still (no τ₁ prior), the purge's 0 scaled to 0
  const none = I.effective(at('he', 'n2', { loop: null, column: 14, split: null, purge: 0 }));
  assert.deepEqual([none.loop, none.split, none.purge, I.tauOf(at('he', 'n2', { loop: null, column: 14, split: null, purge: 0 }))], [null, null, 0, null]);
});

test('the methods a project holds: read back as they should be (a project of v630, Standard alone), written only where not Standard alone', ()=>{
  const inj = { loop: 0.3, column: 10, split: 2, purge: 1 };
  for (const old of [undefined, null, 'x', [], {}, { list: 'x', files: [] }])
    assert.deepEqual(I.methodsIn(U, old, inj), { methods: [{ ...STD, injection: inj }], files: {}, stds: {} }, JSON.stringify(old));
  const got = I.methodsIn(U, {
    gas: { decl: 'he', real: 'he' },
    list: [{ name: ' split 2:1 ', injection: { loop: 0.25, column: 14, split: 2, purge: -1 }, decl: 'h2', real: 'ar' }, null, { name: 'standard' }, { name: 'SPLIT 2:1', injection: 'x', decl: 'ar', real: 'xe' }, { name: 5 }],
    files: { 'b_TCD.csv': 1, 'a_TCD.csv': 3, 'c.csv': 4, 'd.csv': 0, 'e.csv': '1', '': 1 }, stds: { 's_TCD.csv': 2 },
  }, inj);
  assert.deepEqual(got.methods.map(m=> [m.name, m.decl, m.real]), [['Standard', 'he', 'he'], ['split 2:1', 'h2', 'ar'], ['Method 3', 'n2', 'ar'], ['Method 4', 'n2', 'ar'], ['Method 5', 'n2', 'ar']],
    'names trimmed; none, Standard\'s or another\'s (any case) taken as the next "Method n"; gases not offered, the defaults');
  assert.deepEqual([got.methods[1].injection, got.methods[3].injection], [{ loop: 0.25, column: 14, split: 2, purge: 0 }, { ...G.DEFAULT_METHOD.injection }]);
  assert.deepEqual([Object.entries(got.files), got.stds], [[['a_TCD.csv', 3], ['b_TCD.csv', 1], ['c.csv', 4]], { 's_TCD.csv': 2 }], 'a file on a method that exists, by name, in order');
  const back = I.methodsOut(got);
  assert.deepEqual(I.methodsIn(U, back, inj), got, 'written and read back the same');
  assert.deepEqual(Object.keys(back), ['gas', 'list', 'files', 'stds']);
  assert.equal(I.methodsOut({ methods: [STD], files: {}, stds: {} }), null, 'Standard alone, N₂ for argon, every file on it: nothing');
  assert.deepEqual(I.methodsOut({ methods: [{ ...STD, real: 'he' }], files: {}, stds: {} }), { gas: { decl: 'n2', real: 'he' } });
  // a file's method: its place, Standard where none or one that is not there
  const s = { methods: got.methods, files: got.files, stds: got.stds };
  assert.deepEqual([I.methodAt(s, { name: 'a_TCD.csv' }), I.methodAt(s, { name: 's_TCD.csv' }), I.methodAt(s, { name: 's_TCD.csv' }, true), I.methodAt(s, { name: 'x' }), I.methodAt({ ...s, files: { x: 9 } }, { name: 'x' })], [3, 0, 2, 0, 0]);
});

test('the Options window\'s changes: a method added (Standard\'s copy, "Method n"), renamed, a number or a gas changed, deleted (its files on Standard, those after kept on theirs), files put on one', ()=>{
  const s0 = { windows: [], methods: [STD], files: {}, stds: {} };
  const s1 = I.withMethod(I.withMethod(s0));
  assert.deepEqual(s1.methods.map(m=> m.name), ['Standard', 'Method 2', 'Method 3']);
  assert.deepEqual([s1.methods[1].injection, s1.methods[1].decl, s1.methods[1].real, s0.methods.length], [STD.injection, 'n2', 'ar', 1], 'Standard\'s copy; the method before left as it was');
  assert.notEqual(s1.methods[1].injection, s1.methods[0].injection);
  const s2 = I.withValue(I.withValue(I.withValue(s1, 1, 'name', 'Method 3b'), 1, 'split', 2), 2, 'real', 'he');
  assert.deepEqual([s2.methods[1].name, s2.methods[1].injection.split, s2.methods[2].real, s1.methods[1].injection.split], ['Method 3b', 2, 'he', 1]);
  assert.equal(I.withMethod(I.withValue(s1, 2, 'name', 'Method 4')).methods[3].name, 'Method 5', 'the next name no method has');
  assert.ok(I.nameTaken(s2.methods, 'standard') && I.nameTaken(s2.methods, 'METHOD 3B') && !I.nameTaken(s2.methods, 'Method 3b', 1), 'any case; its own name not another\'s');
  const s3 = I.assigned(s2, ['a', 'b', 'c'], ['s'], 1), s4 = I.assigned(I.assigned(s3, ['c'], [], 2), ['b'], [], 0);
  assert.deepEqual([s3.files, s3.stds, s4.files], [{ a: 1, b: 1, c: 1 }, { s: 1 }, { a: 1, c: 2 }], 'Standard: none kept');
  const s5 = I.withoutMethod(s4, 1);
  assert.deepEqual([s5.methods.map(m=> m.name), s5.files, s5.stds], [['Standard', 'Method 3'], { c: 1 }, {}], 'its files back on Standard, the next method\'s on it still');
  assert.deepEqual(s4.files, { a: 1, c: 2 }, 'a copy');
});

test('the Options window\'s markup: the methods (Standard\'s name fixed, no ×), their numbers as fields, V/F and τ₁\'s centre; the files ticked, each on its method; every name escaped', ()=>{
  const box = OH.boxHtml(u);
  assert.ok(box.startsWith('<div class="modal-box dt-win gco-box" role="dialog" aria-modal="true" aria-label="Options: Integration" tabindex="-1">') && box.includes('class="btn btn-sm gco-add"'));
  assert.ok(box.includes('He 1.454, H₂ 1.011, Ar 1.4, Ar/CH₄ 1.337'), 'the factors from the table itself');
  assert.equal(winHtml({ cls: 'x', title: 'T<', sub: 'S', intro: 'i', body: '<b>' }, u).match(/data-done/g).length, 2, '× and Done');
  const s = I.withValue(I.withValue(I.withValue(I.withMethod({ methods: [STD], files: {}, stds: {} }), 1, 'name', 'A "<1>"'), 1, 'real', 'he'), 1, 'loop', null);
  const rows = OH.methodRowsHtml(s, u);
  assert.equal((rows.match(/<tr /g) || []).length, 2);
  assert.ok(rows.includes('<td class="gco-mname"><span class="gco-std">Standard</span></td>') && rows.includes('value="A &quot;&lt;1&gt;&quot;"') && !rows.includes('<1>'));
  assert.ok(rows.includes('data-m="0" data-k="loop" value="0.25"') && rows.includes('data-m="1" data-k="loop" value="" placeholder="none"') && rows.includes('inputmode="decimal"'));
  assert.ok(rows.includes('<td class="gco-vf">0.536</td><td class="gco-tau">0.536</td><td></td></tr>') && rows.includes('<td class="gco-vf">—</td><td class="gco-tau">—</td>'), 'V/F and τ₁; none with no loop');
  assert.ok(rows.includes('<option value="he" selected>He</option>') && rows.includes('data-del="1"') && !rows.includes('data-del="0"'));
  assert.equal((rows.match(/data-k="decl"[^>]*>(<option[^>]*>[^<]*<\/option>)+/)[0].match(/<option/g) || []).length, 4, 'four gases to declare');
  const fr = [{ key: 'r:a<1>_TCD.csv', label: 'a<1>', title: 't', std: false, m: 1 }, { key: 'r:b', label: 'b', title: 'b', std: false, m: 0 }, { key: 's:s', label: 'std', title: 's', std: true, m: 0 }];
  const fh = OH.filesHtml(s, fr, new Set(['r:b']), u);
  assert.ok(!fh.includes('a<1>') && fh.includes('data-file="r:a&lt;1&gt;_TCD.csv"') && fh.includes('Put the 1 file ticked on…') && fh.includes('<div class="txt-mini gco-sub">Standards (Calibration…)</div>'));
  assert.ok(fh.includes('<option value="1" selected>A &quot;&lt;1&gt;&quot;</option>') && fh.includes('class="gco-file is-ticked" data-file="r:b"'));
  assert.ok(OH.filesHtml(s, fr, new Set(), u).includes('disabled><option value="">Tick files to put them on a method</option>'));
  assert.ok(OH.filesHtml(s, fr, new Set(fr.map(r=> r.key)), u).includes('class="gco-all" checked'));
  assert.match(OH.filesHtml(s, [], new Set(), u), /No raw chromatograms loaded yet: every file starts on Standard\./);
});
