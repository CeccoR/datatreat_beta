/* Round 5: the series-pooled threshold against its budget (noise fits a series), from the pools
   of r5-pools.mjs. Per budget and kind of series, over many random draws of the noise windows:
   the false detections at a true 0 (on the series' own test areas, and against the pool's
   windows not drawn), their spread, the threshold and its CV, the power at 10, 15, 20 and 30,
   the bias at 0, 10 and 15, the time a series; the knee by a stated criterion.
     node r5-budget.mjs OUT3 OUT [svg]          prints the tables (aggregates); svg: the curves */
import fs from 'node:fs';
import path from 'node:path';
import { load, mean, sd, med, rng, fmt } from './lib.mjs';
import { threshold } from './r3-lib.mjs';

const [OUT3, OUT, SVG] = process.argv.slice(2);
const BUDGETS = [19, 50, 100, 200, 300, 500, 750, 1000, 1500, 2000], LV = [10, 15, 20, 30], REPS = 200;
const R = rng(5150);
// the user's series: round 3's test areas with round 5's pools; the colour series
const T3 = new Map(load(path.join(OUT3, 'r3-transplant.json')).recs.map(r=> [`${r.fi}|${r.j}`, r]));
const U = load(path.join(OUT, 'r5-pools-user.json')).recs.map(r=>{ const t = T3.get(`${r.fi}|${r.j}`); return { g: r.fi, A: Object.fromEntries(t.levels.map(l=> [l.L, l.A])), pool: r.null, ms: r.ms }; });
const CF = path.join(OUT, 'r5-pools-colour.json');
const C = !fs.existsSync(CF) ? [] : load(CF).recs.map(r=> ({ g: r.noise, A: Object.fromEntries(r.levels.map(l=> [l.L, l.A])), pool: r.null, ms: r.ms }));
const groups = X => [...new Set(X.map(x=> x.g))].map(g=> X.filter(x=> x.g === g));
const SETS = [
  ['the user\'s runs, whole (25–50 a series)', groups(U), null],
  ['the user\'s runs, 20 a series', groups(U), 20],
  ['the user\'s runs, 10 a series', groups(U), 10],
  ...['white', 'smooth', 'ar', 'wander'].map(nz=> [`synthetic, ${nz} noise (30 a series)`, groups(C).filter(G=> G[0].g === nz), null]),
];
const pick = (a, k)=>{ const idx = a.map((_, i)=> i); for (let i = 0; i < k; i++){ const j = i + Math.floor(R.u()*(idx.length - i)); [idx[i], idx[j]] = [idx[j], idx[i]]; } return idx.slice(0, k); };

function study(series, n){
  return BUDGETS.map(B=>{
    const acc = { fd: [], ex: [], T: [], cvT: [], pw: Object.fromEntries(LV.map(L=> [L, []])), b0: [], b10: [], b15: [], beff: [], ms: [] };
    for (const G0 of series){
      const Ts = [], exs = [], fpc = [];
      for (let k = 0; k < REPS; k++){
        const G = n ? pick(G0, Math.min(n, G0.length)).map(i=> G0[i]) : G0, per = Math.ceil(B/G.length), drawn = [], rest = [];
        G.forEach(x=>{ const s = new Set(pick(x.pool, Math.min(per, x.pool.length))); x.pool.forEach((v, i)=> (s.has(i) ? drawn : rest).push(v)); });
        const T = Math.max(0, threshold(drawn, 0.95)), val = (A, L)=> (A > T ? A : 0) - L;
        Ts.push(T); exs.push(rest.length ? rest.filter(v=> v > T).length/rest.length : NaN);
        acc.fd.push(G.filter(x=> x.A[0] > T).length/G.length);
        LV.forEach(L=> acc.pw[L].push(G.filter(x=> x.A[L] > T).length/G.length));
        acc.b0.push(mean(G.map(x=> val(x.A[0], 0)))); acc.b10.push(mean(G.map(x=> val(x.A[10], 10)))); acc.b15.push(mean(G.map(x=> val(x.A[15], 15))));
        acc.beff.push(drawn.length); acc.ms.push(drawn.length*mean(G.map(x=> x.ms)));
        fpc.push(drawn.length/(drawn.length + rest.length));       // the share of the pool drawn
      }
      // the spread across draws, corrected for the pool's finite size (draws of a large share of it overlap)
      acc.T.push(mean(Ts)); acc.cvT.push(sd(Ts)/mean(Ts)); acc.ex.push({ m: mean(exs), s: sd(exs)/Math.sqrt(Math.max(1e-9, 1 - mean(fpc))) }); acc.share = Math.max(acc.share || 0, mean(fpc));
    }
    // past half of the pool drawn, the draws overlap too much to measure a spread: `sat`
    return { B, sat: acc.share > 0.55, beff: med(acc.beff), fd: mean(acc.fd), ex: mean(acc.ex.map(e=> e.m)), exSd: mean(acc.ex.map(e=> e.s)), T: mean(acc.T), cvT: mean(acc.cvT),
      pw: Object.fromEntries(LV.map(L=> [L, mean(acc.pw[L])])), b0: mean(acc.b0), b10: mean(acc.b10), b15: mean(acc.b15), sec: mean(acc.ms)/1000 };
  });
}
/* The knee: the smallest budget past which every further step adds less than 0.5 point of power
   at 15 area per 100 fits and narrows the false detections' spread by less than 0.1 point per
   100 fits (over the budgets that leave at least half of the pool undrawn). */
function knee(all){
  const rows = all.filter(r=> !r.sat);
  for (let i = 0; i < rows.length; i++){
    const later = rows.slice(i + 1);
    const ok = later.every((r, q)=>{ const p = q ? later[q - 1] : rows[i], d = (r.beff - p.beff)/100;
      return d <= 0 || ((r.pw[15] - p.pw[15])*100/d < 0.5 && (p.exSd - r.exSd)*100/d < 0.1); });
    if (ok) return rows[i];
  }
  return rows[rows.length - 1];
}
const pc = v => `${(100*v).toFixed(1)}`;
const curves = [];
console.log(`# Round 5: the series-pooled threshold against its budget (${REPS} draws of the noise windows a series and budget)\n`);
for (const [name, series, n] of SETS){
  if (!series.length) continue;
  const rows = study(series, n), k = knee(rows);
  curves.push({ name, rows });
  console.log(`## ${name}: ${series.length} series\n`);
  console.log('| budget | drawn | false detections at 0 (%) | against the pool (%) ± spread | threshold (area), CV | detected at 10 / 15 / 20 / 30 (%) | bias at 0 / 10 / 15 (area) | time a series |');
  console.log('|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const r of rows) console.log(`| ${r.B}${r === k ? ' **(knee)**' : ''} | ${fmt(r.beff, 0)} | ${pc(r.fd)} | ${r.sat ? `${pc(r.ex)} (pool exhausted)` : `${pc(r.ex)} ± ${pc(r.exSd)}`} | ${fmt(r.T, 1)}, ${r.sat ? '—' : pc(r.cvT) + ' %'} | ${LV.map(L=> pc(r.pw[L])).join(' / ')} | ${fmt(r.b0, 2)} / ${fmt(r.b10, 2)} / ${fmt(r.b15, 2)} | ${fmt(r.sec, 0)} s |`);
  console.log(`\nKnee: ${k.B} noise fits a series (drawn ${fmt(k.beff, 0)}).\n`);
}
if (SVG){
  // two panels: power at 15 area, and the spread of the false detections, against the budget
  const W = 760, H = 300, pad = 46, pw = (W - 3*pad)/2, x = B => pad + pw*Math.log(B/19)/Math.log(2000/19);
  const col = ['#2b6cb0', '#5a9bd5', '#9cc3e6', '#c05621', '#2f855a', '#805ad5', '#b83280'];
  const panel = (ox, title, f, lo, hi, unit)=>{
    const y = v => 20 + (H - 70)*(1 - (v - lo)/(hi - lo));
    let s = `<text x="${ox + pw/2}" y="14" text-anchor="middle" font-size="12">${title}</text><rect x="${ox}" y="20" width="${pw}" height="${H - 70}" fill="none" stroke="#999"/>`;
    for (const B of [19, 50, 100, 200, 500, 1000, 2000]) s += `<text x="${ox + x(B) - pad}" y="${H - 34}" text-anchor="middle" font-size="10">${B}</text>`;
    for (let v = lo; v <= hi + 1e-9; v += (hi - lo)/4) s += `<text x="${ox - 4}" y="${y(v) + 3}" text-anchor="end" font-size="10">${v.toFixed(1)}${unit}</text>`;
    curves.forEach((c, i)=>{ s += `<polyline fill="none" stroke="${col[i % col.length]}" stroke-width="1.6" points="${c.rows.filter(r=> !r.sat).map(r=> `${(ox + x(r.beff) - pad).toFixed(1)},${y(f(r)).toFixed(1)}`).join(' ')}"/>`; });
    return s;
  };
  const leg = curves.map((c, i)=> `<text x="${pad + (i % 4)*180}" y="${H - 14 + Math.floor(i/4)*12}" font-size="10" fill="${col[i % col.length]}">${c.name.replace(/ \(.*\)/, '').replace('the user\'s runs, ', 'user, ')}</text>`).join('');
  fs.writeFileSync(SVG, `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H + 12}" font-family="sans-serif">${panel(pad, 'detected at 15 area (%) against noise fits a series', r=> 100*r.pw[15], 0, 100, '')}${panel(2*pad + pw, 'spread of the false detections (points)', r=> 100*r.exSd, 0, 5, '')}<text x="${W/2}" y="${H - 22}" text-anchor="middle" font-size="10">noise fits a series (log)</text>${leg}</svg>\n`);
}
