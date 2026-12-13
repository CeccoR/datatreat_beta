/* Where an integration's time goes: the engine with timers put around its parts (the same
   arithmetic, so the same results), on one thread, the chromatograms of the files given one
   after the other with the plans the app makes.
     node profile.mjs DATA OUT [--files=REGEX] [--limit=K] [--variant=a,b]
   Split by fit (free, noise, refit: the fitPeaks calls of integrateChromatogram, noiseAreas and
   heldFits), by pass (the robust pass, the least-squares pass, the restart), and inside the
   solver (residuals and their model, the Jacobian and its model, the SVD, the trust-region
   step, the rest). Prints aggregates only. */
import path from 'node:path';
import { listFiles, readFile, planOf, loadEngine, now, fmt } from './lib.mjs';
import { pick } from './variants.mjs';

const arg = (k, d)=>{ const a = process.argv.find(s=> s.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const [DATA, OUT] = process.argv.slice(2).filter(s=> !s.startsWith('--'));
if (!DATA || !OUT){ console.error('node profile.mjs DATA OUT [--files=REGEX] [--limit=K] [--variant=a,b]'); process.exit(1); }

/* The timers: P.t[key] ms and P.n[key] calls, the key the phase (free, noise, refit, …; a pass
   within it: /robust, /ls, /restart) and the part after '|'. A wrapper only times the call it wraps. */
const PROBE = { name: 'probe', edits: [
  ['const EPS = 2.220446049250313e-16;      // np.finfo(float).eps\n', `const EPS = 2.220446049250313e-16;      // np.finfo(float).eps
const P = globalThis.__P = { t: {}, n: {}, phase: '' };
const add = (k, dt)=>{ P.t[k] = (P.t[k] || 0) + dt; P.n[k] = (P.n[k] || 0) + 1; };
const T = (k, f)=> (...a)=>{ const t0 = performance.now(); try { return f(...a); } finally { add(P.phase + '|' + k, performance.now() - t0); } };
const PH = (ph, f)=> (...a)=>{ const was = P.phase, t0 = performance.now(); P.phase = ph[0] === '/' ? was + ph : ph; try { return f(...a); } finally { add(P.phase, performance.now() - t0); P.phase = was; } };
`],
  ['try { r = fitPeaks(t, y, win, fit); }', 'try { r = PH(\'free\', fitPeaks)(t, y, win, fit); }'],
  ['try { return fitPeaks(tw, yn, win, fit).areas[k]; }', 'try { return PH(\'noise\', fitPeaks)(tw, yn, win, fit).areas[k]; }'],
  ['windowEntry(win, fit, fitPeaks(t, y, {', 'windowEntry(win, fit, PH(\'refit\', fitPeaks)(t, y, {'],
  ['clean = K ? cleanStretches(t, y) : null', 'clean = K ? PH(\'clean\', cleanStretches)(t, y) : null'],
  ['windows.push(windowEntry(win, fit, r));', 'windows.push(PH(\'entry\', windowEntry)(win, fit, r));'],
  ['if (starts.length) noiseAreas(', 'if (starts.length) PH(\'noiseAll\', noiseAreas)('],
  ['const r0 = fitOnce(t, y, win, fit, { loss: fit.robustLoss });', 'const r0 = PH(\'/robust\', fitOnce)(t, y, win, fit, { loss: fit.robustLoss });'],
  ['let r = fitOnce(t, y, win, fit, { excluded, p0: r0.p });', 'let r = PH(\'/ls\', fitOnce)(t, y, win, fit, { excluded, p0: r0.p });'],
  ['const r2 = fitOnce(t, y, win, fit, { excluded });', 'const r2 = PH(\'/restart\', fitOnce)(t, y, win, fit, { excluded });'],
  ['const sol = leastSquaresTrf(residuals, jacobian, x0, lo, hi,', 'const sol = T(\'trf\', leastSquaresTrf)(T(\'fun\', residuals), T(\'jac\', jacobian), x0, lo, hi,'],
  // (the model's calls as the app makes them, or as the variant terms does: whichever is there)
  ['const { total } = windowModel(p, tw, tc, npk, ng, nb, false);\n    const r = new Float64Array(m);', 'const { total } = T(\'fun.model\', windowModel)(p, tw, tc, npk, ng, nb, false);\n    const r = new Float64Array(m);', true],
  ['peakInto(forma, tw, N, 1.0, ph.mu,', 'T(\'jac.model\', peakInto)(forma, tw, N, 1.0, ph.mu,', true],
  ['peakInto(f2, tw, N, 1.0, p2.mu,', 'T(\'jac.model\', peakInto)(f2, tw, N, 1.0, p2.mu,', true],
  ['const { total } = windowModel(p, tw, tc, npk, ng, nb, false, terms);', 'const { total } = T(\'fun.model\', windowModel)(p, tw, tc, npk, ng, nb, false, terms);', true],
  ['for (let k = 0; k < npk; k++) termsOf(terms[k], tw, N, physical(p, NP*k));', 'for (let k = 0; k < npk; k++) T(\'jac.model\', termsOf)(terms[k], tw, N, physical(p, NP*k));', true],
  ['peakFrom(forma, N, 1.0, ph.fc, ph.w2, terms[k]);', 'T(\'jac.model\', peakFrom)(forma, N, 1.0, ph.fc, ph.w2, terms[k]);', true],
  ['peakFrom(f2, N, 1.0, p2.fc, p2.w2, termsOf(scratch, tw, N, p2, ph, terms[k]));', 'T(\'jac.model\', peakFrom)(f2, N, 1.0, p2.fc, p2.w2, T(\'jac.model\', termsOf)(scratch, tw, N, p2, ph, terms[k]));', true],
  ['const { s, V, ub: uf } = svdThin(Jaug, M, n, fAug);', 'const { s, V, ub: uf } = T(\'svd\', svdThin)(Jaug, M, n, fAug);'],
  ['const [pH0, al] = solveLsqTrustRegion(', 'const [pH0, al] = T(\'tr\', solveLsqTrustRegion)('],
  ['const [st, stH, predicted] = selectStep(', 'const [st, stH, predicted] = T(\'select\', selectStep)('],
  ['const dg = pinvDiagSym(G, nPar);', 'const dg = T(\'pinv\', pinvDiagSym)(G, nPar);'],
  ['  // one-sided Jacobi on the columns of R (column-major W), V accumulated (column-major)\n', '  const tJ = performance.now();\n'],
  ['    if (!rotated) break;\n  }\n  const sv = new Float64Array(n), u = new Float64Array(n);', '    P.sweeps = (P.sweeps || 0) + 1;\n    if (!rotated) break;\n  }\n  add(P.phase + \'|svd.jacobi\', performance.now() - tJ);\n  const sv = new Float64Array(n), u = new Float64Array(n);'],
] };

const names = arg('variant', '').split(',').filter(Boolean);
const { E } = await loadEngine([...pick(names), PROBE], path.join(OUT, 'engines'));
const P = globalThis.__P, limit = Number(arg('limit', 0)), re = new RegExp(arg('files', '.'));
let total = 0, n = 0;
for (const f of listFiles(DATA).filter(x=> re.test(x.name))){
  const d = readFile(DATA, f.file), plan = planOf(E, d, f.std), cols = limit ? d.cols.slice(0, limit) : d.cols;
  const t0 = now();
  cols.forEach((y, c)=> E.integrateChromatogram(d.t, y, E.DEFAULT_METHOD, plan[c]));
  total += now() - t0; n += cols.length;
  console.log(`${f.name}: ${cols.length} chromatograms, ${fmt((now() - t0)/1000)} s`);
}
// Sums over keys: by the phase's head (free, noise, refit), by pass, by part.
const sum = test => Object.entries(P.t).reduce((s, [k, v])=> test(k) ? s + v : s, 0);
const cnt = test => Object.entries(P.n).reduce((s, [k, v])=> test(k) ? s + v : s, 0);
const line = (what, ms, calls)=> console.log(`${what.padEnd(34)} ${fmt(ms/1000, 2).padStart(8)} s ${fmt(100*ms/total).padStart(6)} %${calls != null ? `  ${String(calls).padStart(8)} calls  ${fmt(ms/calls, 3).padStart(8)} ms each` : ''}`);
console.log(`\n${n} chromatograms, ${fmt(total/1000)} s on one thread, ${fmt(total/n/1000, 2)} s each`);
for (const k of ['free', 'noise', 'refit', 'noiseAll', 'clean', 'entry']) line(`${k}${k === 'noiseAll' ? ' (noise fits + set-up)' : ''}`, sum(x=> x === k), cnt(x=> x === k));
line('other', total - sum(x=> ['free', 'noiseAll', 'refit', 'clean', 'entry'].includes(x)));
console.log('\nby pass');
for (const ph of ['free', 'noise', 'refit']) for (const ps of ['robust', 'ls', 'restart']) line(`${ph}/${ps}`, sum(x=> x === `${ph}/${ps}`), cnt(x=> x === `${ph}/${ps}`));
console.log('\ninside fitOnce (all fits)');
const part = p => sum(x=> x.endsWith('|' + p)), parts = ['trf', 'fun', 'fun.model', 'jac', 'jac.model', 'svd', 'svd.jacobi', 'tr', 'select', 'pinv'];
const once = sum(x=> /\/(robust|ls|restart)$/.test(x));
line('fitOnce', once, cnt(x=> /\/(robust|ls|restart)$/.test(x)));
parts.forEach(p=> line(`  ${p}`, part(p), cnt(x=> x.endsWith('|' + p))));
line('  fun − model (residual vector)', part('fun') - part('fun.model'));
line('  jac − model (fill, steps, base)', part('jac') - part('jac.model'));
line('  svd − jacobi (Householder QR, copies, sort)', part('svd') - part('svd.jacobi'));
console.log(`  Jacobi sweeps per SVD: ${fmt(P.sweeps/cnt(x=> x.endsWith('|svd')), 2)}`);
line('  trf − fun − jac − svd − tr − select', part('trf') - part('fun') - part('jac') - part('svd') - part('tr') - part('select'));
line('  fitOnce − trf (set-up, sd, model)', once - part('trf'));
console.log('\nevaluations per fit: nfev (residuals) and njev (Jacobians)');
for (const ph of ['free', 'noise', 'refit']){
  const fits = cnt(x=> x === ph);
  console.log(`${ph.padEnd(6)} ${String(fits).padStart(6)} fits  nfev ${fmt(cnt(x=> x.startsWith(ph + '/') && x.endsWith('|fun'))/fits)}  njev ${fmt(cnt(x=> x.startsWith(ph + '/') && x.endsWith('|jac'))/fits)}  ${fmt(sum(x=> x === ph)/fits, 1)} ms a fit`);
}
