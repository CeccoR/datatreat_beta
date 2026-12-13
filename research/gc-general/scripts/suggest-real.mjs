/* The auto-suggestion on the user's runs: each run file (a table with as many injections as
   chromatograms) alone, its peaks detected, aligned and assigned to its table's columns.
     node suggest-real.mjs DATA [k]        prints aggregates: per file, the peaks found with
   their retention, presence and the column proposed (column names are the GC software's). */
import fs from 'node:fs';
import path from 'node:path';
import { readTcd } from '../../../gc-tcd-read.js';
import { decodeText } from '../../../textdata.js';
import { detectPeaks, align, areasOf, spearman, assignPooled } from './suggest.mjs';

/* Every numeric column of a GC table, by its header: the rows with an injection date, in order. */
export function tableColumns(text){
  const lines = text.split(/\r\n|\n|\r/).filter(l=> l.trim());
  const hi = lines.findIndex(l=> /injection date/i.test(l));
  if (hi < 0) return null;
  const sep = lines[hi].includes(';') ? ';' : lines[hi].includes('\t') ? '\t' : ',';
  const cells = l => l.split(sep).map(c=> c.trim().replace(/^"|"$/g, ''));
  const head = cells(lines[hi]), di = head.findIndex(h=> /injection date/i.test(h));
  const rows = lines.slice(hi + 1).map(cells).filter(r=> r[di] && /\d/.test(r[di]));
  const cols = {};
  head.forEach((h, c)=>{
    if (c === di || !h || /total|analysis|name/i.test(h)) return;
    const v = rows.map(r=> { const s = (r[c] || '').replace(',', '.'); return /^[-+]?\d*\.?\d+(e[-+]?\d+)?$/i.test(s) ? Number(s) : NaN; });
    if (v.some(Number.isFinite)) cols[h] = v;
  });
  return { cols, n: rows.length };
}

// A column's name without its unit: "H2 (B) [%Mol]" and "H2 (B) (%Mol)" are one, "H2 (B)".
const colName = h => { const m = h.match(/^\s*([A-Za-z0-9]+)\s*\(([A-Z])\)/); return m ? `${m[1]} (${m[2]})` : h.trim(); };

/* The suggestion over every run file of DATA: per file its peaks (detected, aligned) and their
   ρ with its columns; the files' peaks matched by retention (within `tol` s); assigned once for
   all (pooled ρ, Hungarian, the columns' order within a channel as a hint).
   → { peaks: [{ t, files, share, gas, r, runnerUp, best }], cols, perFile } */
export function suggest(DATA, { k = 6, tol = 2, rMin = 0.5, order = true, only = null } = {}){
  const files = fs.readdirSync(DATA), txt = f => decodeText(new Uint8Array(fs.readFileSync(path.join(DATA, f))));
  const perFile = [];
  for (const f of files.filter(x=> /_TCD\.csv$/i.test(x)).sort()){
    const stem = f.replace(/_TCD\.csv$/i, ''), tab = files.find(x=> x === stem + '.csv' || x === stem + ' (1).csv');
    if (only && stem !== only) continue;
    const d = readTcd(txt(f)), T = tab && tableColumns(txt(tab));
    if (d.error || !T || T.n !== d.cols.length) continue;
    const det = d.cols.map(y=>{ const idx = []; y.forEach((v, i)=> { if (Number.isFinite(v)) idx.push(i); }); const t = idx.map(i=> d.t[i]); return { ...detectPeaks(t, idx.map(i=> y[i]), { k }), tt: t }; });
    const cl = align(det.map(x=> x.peaks));
    perFile.push({ stem, n: d.cols.length, cl, areas: cl.map(c=> det.map(x=> areasOf(c, [x], x.tt)[0])), cols: Object.fromEntries(Object.entries(T.cols).map(([h, v])=> [colName(h), v])), order: Object.keys(T.cols).map(colName) });
  }
  if (!perFile.length) return { cols: [], perFile, peaks: [] };
  // the files' peaks matched by retention: a global list, each with its cluster in each file
  const peaks = [];
  perFile.forEach((F, fi)=> F.cl.forEach((c, ci)=>{
    const g = peaks.find(p=> p.sign === c.sign && Math.abs(p.t - c.t) <= tol && !(fi in p.at));
    if (g){ g.at[fi] = ci; g.ts.push(c.t); g.t = g.ts.reduce((a, v)=> a + v, 0)/g.ts.length; g.shares.push(c.share); } else peaks.push({ t: c.t, ts: [c.t], sign: c.sign, at: { [fi]: ci }, shares: [c.share] });
  }));
  peaks.sort((a, b)=> a.t - b.t);
  const cols = [...new Set(perFile.flatMap(F=> F.order))].filter(c=> perFile.some(F=> F.cols[c] && new Set(F.cols[c].filter(Number.isFinite)).size > 2));
  const rho = perFile.map((F, fi)=> peaks.map(p=> cols.map(c=> p.at[fi] == null || !F.cols[c] ? NaN : spearman(F.areas[p.at[fi]], F.cols[c]))));
  // the order hint: the column's place in its channel against the peak's retention
  const chan = c => (c.match(/\(([A-Z])\)$/) || [])[1], place = c => perFile.map(F=> F.order.indexOf(c)).find(i=> i >= 0);
  const ord = order ? (i, q, col)=>{
    let ok = 0, all = 0;
    col.forEach((q2, i2)=>{ if (i2 === i || q2 < 0 || q2 === q || chan(cols[q2]) !== chan(cols[q])) return; all++; if ((peaks[i].t - peaks[i2].t)*(place(cols[q]) - place(cols[q2])) > 0) ok++; });
    return all ? ok/all : 0;
  } : null;
  const a = assignPooled(rho, perFile.map(F=> F.n), { rMin, order: ord });
  return { cols, perFile, peaks: peaks.map((p, i)=> ({ t: p.t, files: Object.keys(p.at).length, share: p.shares.reduce((s, v)=> s + v, 0)/perFile.length, sign: p.sign,
    gas: a[i].gas >= 0 ? cols[a[i].gas] : null, r: a[i].r, best: a[i].best >= 0 ? cols[a[i].best] : null, runnerUp: a[i].runnerUp })) };
}

const main = ()=>{
  const [DATA, K = '6'] = process.argv.slice(2);
  // each run file alone: is each of the user's known peaks given its column (or system)?
  const want = [[265, null], [287.3, 'H2 (B)'], [302, 'O2 (B)'], [310, null], [332.5, 'N2 (B)'], [340.2, null]];
  const stems = fs.readdirSync(DATA).filter(x=> /_TCD\.csv$/i.test(x)).map(x=> x.replace(/_TCD\.csv$/i, ''));
  const alone = stems.map(st=>{ const S = suggest(DATA, { k: +K, only: st }); if (!S.perFile.length) return null;
    return want.map(([t, g])=>{ const p = S.peaks.filter(q=> q.sign > 0 && Math.abs(q.t - t) <= 2)[0]; return !p ? 'missed' : (p.gas === g || (!g && !p.gas)) ? 'right' : (S.cols.includes(g) || !g ? 'wrong' : 'no column'); }); }).filter(Boolean);
  console.log(`Each run file alone (${alone.length} files): ` + want.map(([t, g], i)=> `${g || 'system'} at ${t} s: ${['right', 'wrong', 'missed', 'no column'].map(o=> `${alone.filter(a=> a[i] === o).length} ${o}`).filter(x=> !x.startsWith('0 ')).join(', ')}`).join('; ') + '.');
  for (const order of [false, true]){
    const S = suggest(DATA, { k: +K, order });
    console.log(`\n${order ? 'With' : 'Without'} the columns' order as a hint: ${S.perFile.length} run files, ${S.peaks.length} peaks (in ≥ 1 file, present in ≥ 20 % of its injections)`);
    for (const p of S.peaks.filter(p=> p.files >= 2)) console.log(`  ${p.t.toFixed(1).padStart(7)} s${p.sign < 0 ? ' (negative)' : ''} in ${p.files} files, present ${(100*p.share).toFixed(0)} %: ${p.gas ? `GAS ${p.gas} (ρ ${p.r.toFixed(2)}, next ${Number.isFinite(p.runnerUp) ? p.runnerUp.toFixed(2) : '—'})` : `system (best ${p.best || '—'} ρ ${Number.isFinite(p.r) ? p.r.toFixed(2) : '—'})`}`);
  }
};
if (process.argv[1] && process.argv[1].endsWith('suggest-real.mjs')) main();
