/* The candidate changes, each a set of edits to gc-tcd.js's text (lib.mjs loadEngine applies
   them in VARIANTS's order; `needs`: the variants it is written on top of). Each but recip is
   meant to leave every double the engine computes as it is: run.mjs --against checks it on the
   user's data, golden.mjs on synthetic cases. recip is there to measure how far a change of
   rounding alone moves the results (deviation.mjs). */

/* terms: the Jacobian takes each peak's shape at the point from the residuals just evaluated
   there (the solver asks for the Jacobian only at the point it last evaluated), and for each
   finite difference recomputes only the EMG terms whose arguments the step changes (A, fc and w2
   change none; dm, lr2 two of the four; mu, ls, lr1 all four): 16 EMG evaluations a point a peak
   instead of 32. The peak is put together from its terms with peakInto's arithmetic, in its order. */
const TERMS = { name: 'terms', edits: [
  ['// The peak of physical parameters {A, mu, sigma, dmu, fc, tau1, tau2, w2} on t.\n', `/* A peak from its four EMG terms (each tail on each Gaussian) evaluated apart: e[0] (mu, tau1),
   e[1] (mu, tau2), e[2] (mu + dmu, tau1), e[3] (mu + dmu, tau2); peakInto's arithmetic in its
   order, so the same doubles. */
function emgInto(out, t, n, mu, s, tau){ for (let i = 0; i < n; i++) out[i] = emg1(t[i], mu, s, tau); return out; }
// The terms of the peak of physical parameters p, into e: those whose arguments are ref's taken from re (ref's terms).
function termsOf(e, t, n, p, ref = null, re = null){
  const m2 = p.mu + p.dmu, r2 = ref ? ref.mu + ref.dmu : NaN, same = ref && p.sigma === ref.sigma;
  return [
    same && p.mu === ref.mu && p.tau1 === ref.tau1 ? re[0] : emgInto(e[0], t, n, p.mu, p.sigma, p.tau1),
    same && p.mu === ref.mu && p.tau2 === ref.tau2 ? re[1] : emgInto(e[1], t, n, p.mu, p.sigma, p.tau2),
    same && m2 === r2 && p.tau1 === ref.tau1 ? re[2] : emgInto(e[2], t, n, m2, p.sigma, p.tau1),
    same && m2 === r2 && p.tau2 === ref.tau2 ? re[3] : emgInto(e[3], t, n, m2, p.sigma, p.tau2),
  ];
}
function peakFrom(out, n, A, fc, w2, e){
  const a1 = 1.0 - fc, a2 = fc, cw = 1.0 - w2, [e0, e1, e2, e3] = e;
  let any = false;
  if (a1 > 0){ any = true; for (let i = 0; i < n; i++) out[i] = a1*(cw*e0[i] + w2*e1[i]); }
  if (a2 > 0){
    if (any) for (let i = 0; i < n; i++) out[i] = out[i] + a2*(cw*e2[i] + w2*e3[i]);
    else { any = true; for (let i = 0; i < n; i++) out[i] = a2*(cw*e2[i] + w2*e3[i]); }
  }
  if (!any) for (let i = 0; i < n; i++) out[i] = 0;
  if (A !== 1) for (let i = 0; i < n; i++) out[i] = A*out[i];
  return out;
}
// The peak of physical parameters {A, mu, sigma, dmu, fc, tau1, tau2, w2} on t.
`],
  ['function windowModel(p, tw, tc, npk, ng, nb, comp = true){', 'function windowModel(p, tw, tc, npk, ng, nb, comp = true, E = null){'],
  ['    peakInto(c, tw, N, q.A, q.mu, q.sigma, q.dmu, q.fc, q.tau1, q.tau2, q.w2);\n    if (k === 0)',
    '    if (E) peakFrom(c, N, q.A, q.fc, q.w2, termsOf(E[k], tw, N, q));\n    else peakInto(c, tw, N, q.A, q.mu, q.sigma, q.dmu, q.fc, q.tau1, q.tau2, q.w2);\n    if (k === 0)'],
  [`  const residuals = p =>{
    const { total } = windowModel(p, tw, tc, npk, ng, nb, false);`, `  // each peak's terms where the residuals were last evaluated (at), for the Jacobian there
  const terms = Array.from({ length: npk }, ()=> [0, 1, 2, 3].map(()=> new Float64Array(N))), scratch = [0, 1, 2, 3].map(()=> new Float64Array(N));
  let at = null;
  const residuals = p =>{
    const { total } = windowModel(p, tw, tc, npk, ng, nb, false, terms);
    at = p;`],
  [`    const J = new Float64Array(m*nPar);
    for (let k = 0; k < npk; k++){
      const q = Array.from(p.subarray(NP*k, NP*k + NP));
      const ph = physical(q);
      peakInto(forma, tw, N, 1.0, ph.mu, ph.sigma, ph.dmu, ph.fc, ph.tau1, ph.tau2, ph.w2);`, `    const J = new Float64Array(m*nPar);
    if (p !== at){ for (let k = 0; k < npk; k++) termsOf(terms[k], tw, N, physical(p, NP*k)); at = p; }
    for (let k = 0; k < npk; k++){
      const q = Array.from(p.subarray(NP*k, NP*k + NP));
      const ph = physical(q);
      peakFrom(forma, N, 1.0, ph.fc, ph.w2, terms[k]);`],
  ['        peakInto(f2, tw, N, 1.0, p2.mu, p2.sigma, p2.dmu, p2.fc, p2.tau1, p2.tau2, p2.w2);',
    '        peakFrom(f2, N, 1.0, p2.fc, p2.w2, termsOf(scratch, tw, N, p2, ph, terms[k]));'],
] };

/* hoist: an EMG term's constants (0.5/τ, σ/τ, 0.5(σ/τ)²) worked out once a term, not once a
   point; the same expressions, so the same doubles. */
const HOIST = { name: 'hoist', needs: ['terms'], edits: [
  ['function emgInto(out, t, n, mu, s, tau){ for (let i = 0; i < n; i++) out[i] = emg1(t[i], mu, s, tau); return out; }', `function emgInto(out, t, n, mu, s, tau){
  const c = 0.5/tau, r = s/tau, rr = 0.5*(r*r);
  for (let i = 0; i < n; i++){
    const x = (t[i] - mu)/s, z = (r - x)/SQ2;
    out[i] = z >= 0 ? c*Math.exp(-0.5*x*x)*ERFCX(z) : z < 0 ? c*Math.exp(rr - x*s/tau)*ERFC(z) : NaN;
  }
  return out;
}`],
  ['export const erfc = x => calerf(x, 1);', 'export const erfc = x => calerf(x, 1);\nconst ERFC = erfc, ERFCX = x => calerf(x, 2);'],
] };

/* erf: Cody's erfcx for x ≥ 0 and erfc for x < 0 (the only branches the model takes) written
   apart, unrolled, their branches and arithmetic as calerf's. */
const ERF = { name: 'erf', needs: ['hoist'], edits: [
  ['const ERFC = erfc, ERFCX = x => calerf(x, 2);', `// calerf(y, 2) for y ≥ 0
function ERFCX(y){
  let xnum, xden;
  if (y <= THRESH){
    let ysq = 0; if (y > XSMALL) ysq = y*y;
    xnum = CA[4]*ysq; xden = ysq;
    xnum = (xnum + CA[0])*ysq; xden = (xden + CB[0])*ysq;
    xnum = (xnum + CA[1])*ysq; xden = (xden + CB[1])*ysq;
    xnum = (xnum + CA[2])*ysq; xden = (xden + CB[2])*ysq;
    const result = 1 - y*(xnum + CA[3])/(xden + CB[3]);
    return Math.exp(ysq)*result;
  }
  if (y <= 4){
    xnum = CC[8]*y; xden = y;
    xnum = (xnum + CC[0])*y; xden = (xden + CD[0])*y;
    xnum = (xnum + CC[1])*y; xden = (xden + CD[1])*y;
    xnum = (xnum + CC[2])*y; xden = (xden + CD[2])*y;
    xnum = (xnum + CC[3])*y; xden = (xden + CD[3])*y;
    xnum = (xnum + CC[4])*y; xden = (xden + CD[4])*y;
    xnum = (xnum + CC[5])*y; xden = (xden + CD[5])*y;
    xnum = (xnum + CC[6])*y; xden = (xden + CD[6])*y;
    return (xnum + CC[7])/(xden + CD[7]);
  }
  if (y >= XBIG){ if (y >= XMAX) return 0; if (y >= XHUGE) return SQRPI/y; }
  const ysq = 1/(y*y);
  xnum = CP[5]*ysq; xden = ysq;
  xnum = (xnum + CP[0])*ysq; xden = (xden + CQ[0])*ysq;
  xnum = (xnum + CP[1])*ysq; xden = (xden + CQ[1])*ysq;
  xnum = (xnum + CP[2])*ysq; xden = (xden + CQ[2])*ysq;
  xnum = (xnum + CP[3])*ysq; xden = (xden + CQ[3])*ysq;
  const result = ysq*(xnum + CP[4])/(xden + CQ[4]);
  return (SQRPI - result)/y;
}
// calerf(x, 1) for x < 0
function ERFC(x){
  const y = -x;
  let xnum, xden, result;
  if (y <= THRESH){
    let ysq = 0; if (y > XSMALL) ysq = y*y;
    xnum = CA[4]*ysq; xden = ysq;
    xnum = (xnum + CA[0])*ysq; xden = (xden + CB[0])*ysq;
    xnum = (xnum + CA[1])*ysq; xden = (xden + CB[1])*ysq;
    xnum = (xnum + CA[2])*ysq; xden = (xden + CB[2])*ysq;
    return 1 - x*(xnum + CA[3])/(xden + CB[3]);
  }
  if (y <= 4){
    xnum = CC[8]*y; xden = y;
    xnum = (xnum + CC[0])*y; xden = (xden + CD[0])*y;
    xnum = (xnum + CC[1])*y; xden = (xden + CD[1])*y;
    xnum = (xnum + CC[2])*y; xden = (xden + CD[2])*y;
    xnum = (xnum + CC[3])*y; xden = (xden + CD[3])*y;
    xnum = (xnum + CC[4])*y; xden = (xden + CD[4])*y;
    xnum = (xnum + CC[5])*y; xden = (xden + CD[5])*y;
    xnum = (xnum + CC[6])*y; xden = (xden + CD[6])*y;
    result = (xnum + CC[7])/(xden + CD[7]);
  } else {
    if (y >= XBIG) return 2 - 0;
    const ysq = 1/(y*y);
    xnum = CP[5]*ysq; xden = ysq;
    xnum = (xnum + CP[0])*ysq; xden = (xden + CQ[0])*ysq;
    xnum = (xnum + CP[1])*ysq; xden = (xden + CQ[1])*ysq;
    xnum = (xnum + CP[2])*ysq; xden = (xden + CQ[2])*ysq;
    xnum = (xnum + CP[3])*ysq; xden = (xden + CQ[3])*ysq;
    result = ysq*(xnum + CP[4])/(xden + CQ[4]);
    result = (SQRPI - result)/y;
  }
  const ysq = Math.trunc(y*16)/16, del = (y - ysq)*(y + ysq);
  result = Math.exp(-ysq*ysq)*Math.exp(-del)*result;
  return 2 - result;
}`],
] };

/* underflow: a term's Gaussian factor exp(−x²/2) is 0 when −x²/2 < −746 (below fdlibm's
   underflow threshold, −745.13, Math.exp returns +0 at once), and the term then c·0·erfcx(z) = +0
   (c = 0.5/τ finite and positive, erfcx(z) finite for z ≥ 0): written 0 without the two calls. */
const UNDERFLOW = { name: 'underflow', needs: ['hoist'], edits: [
  [`  const c = 0.5/tau, r = s/tau, rr = 0.5*(r*r);
  for (let i = 0; i < n; i++){
    const x = (t[i] - mu)/s, z = (r - x)/SQ2;
    out[i] = z >= 0 ? c*Math.exp(-0.5*x*x)*ERFCX(z) : z < 0 ? c*Math.exp(rr - x*s/tau)*ERFC(z) : NaN;
  }`, `  const c = 0.5/tau, r = s/tau, rr = 0.5*(r*r), fin = c > 0 && c < Infinity;
  for (let i = 0; i < n; i++){
    const x = (t[i] - mu)/s, z = (r - x)/SQ2;
    if (z >= 0){ const a = -0.5*x*x; out[i] = fin && a < -746 ? 0 : c*Math.exp(a)*ERFCX(z); }
    else out[i] = z < 0 ? c*Math.exp(rr - x*s/tau)*ERFC(z) : NaN;
  }`],
] };

/* recip (NOT bit-identical, for scale): the term's divisions by σ, √2 and τ made products by
   their reciprocals, worked out once a term: each double within an ulp or two, the fits' iterates
   then their own. */
const RECIP = { name: 'recip', needs: ['hoist'], edits: [
  [`  const c = 0.5/tau, r = s/tau, rr = 0.5*(r*r);
  for (let i = 0; i < n; i++){
    const x = (t[i] - mu)/s, z = (r - x)/SQ2;
    out[i] = z >= 0 ? c*Math.exp(-0.5*x*x)*ERFCX(z) : z < 0 ? c*Math.exp(rr - x*s/tau)*ERFC(z) : NaN;
  }`, `  const c = 0.5/tau, r = s/tau, rr = 0.5*(r*r), is = 1/s, iq = 1/SQ2;
  for (let i = 0; i < n; i++){
    const x = (t[i] - mu)*is, z = (r - x)*iq;
    out[i] = z >= 0 ? c*Math.exp(-0.5*x*x)*ERFCX(z) : z < 0 ? c*Math.exp(rr - x*r)*ERFC(z) : NaN;
  }`],
] };

/* svd: the SVD works on the augmented system in place (the solver builds it anew each
   iteration and reads it no more), and its Householder steps skip the augmented block's rows
   below the k-th, which hold exact zeros in column k (adding +0 to a sum that starts at +0, or
   taking it from an entry, changes no double). */
const SVD = { name: 'svd', edits: [
  ['function svdThin(A, M, n, b){\n  A = Float64Array.from(A); b = Float64Array.from(b);', `function svdThin(A, M, n, b, m = M - n){`],
  [`    const ck = k*M;
    let nrm = 0;
    for (let i = k; i < M; i++) nrm += A[ck + i]*A[ck + i];`, `    const ck = k*M, e = Math.min(M, m + k + 1);
    let nrm = 0;
    for (let i = k; i < e; i++) nrm += A[ck + i]*A[ck + i];`],
  [`    let vv = 0;
    for (let i = k; i < M; i++) vv += A[ck + i]*A[ck + i];`, `    let vv = 0;
    for (let i = k; i < e; i++) vv += A[ck + i]*A[ck + i];`],
  [`        for (let i = k; i < M; i++) dt += A[ck + i]*A[cj + i];
        const f = 2*dt/vv;
        for (let i = k; i < M; i++) A[cj + i] -= f*A[ck + i];`, `        for (let i = k; i < e; i++) dt += A[ck + i]*A[cj + i];
        const f = 2*dt/vv;
        for (let i = k; i < e; i++) A[cj + i] -= f*A[ck + i];`],
  [`      for (let i = k; i < M; i++) dt += A[ck + i]*b[i];
      const f = 2*dt/vv;
      for (let i = k; i < M; i++) b[i] -= f*A[ck + i];`, `      for (let i = k; i < e; i++) dt += A[ck + i]*b[i];
      const f = 2*dt/vv;
      for (let i = k; i < e; i++) b[i] -= f*A[ck + i];`],
] };

/* qr4: the Householder step's dot products with the columns to its right taken four columns a
   pass (four sums, each in its own order: four chains the processor runs side by side instead
   of one after the other), then their updates four a pass; the vector b with the last ones. */
const QR4 = { name: 'qr4', needs: ['svd'], edits: [
  [`    if (vv > 0){
      for (let j = k + 1; j < n; j++){
        const cj = j*M; let dt = 0;`, `    if (vv > 0){
      let j0 = k + 1;
      for (; j0 + 3 < n; j0 += 4){
        const c0 = j0*M, c1 = c0 + M, c2 = c1 + M, c3 = c2 + M;
        let d0 = 0, d1 = 0, d2 = 0, d3 = 0;
        for (let i = k; i < e; i++){ const v = A[ck + i]; d0 += v*A[c0 + i]; d1 += v*A[c1 + i]; d2 += v*A[c2 + i]; d3 += v*A[c3 + i]; }
        const f0 = 2*d0/vv, f1 = 2*d1/vv, f2 = 2*d2/vv, f3 = 2*d3/vv;
        for (let i = k; i < e; i++){ const v = A[ck + i]; A[c0 + i] -= f0*v; A[c1 + i] -= f1*v; A[c2 + i] -= f2*v; A[c3 + i] -= f3*v; }
      }
      for (let j = j0; j < n; j++){
        const cj = j*M; let dt = 0;`],
] };

// qr8: as qr4, eight columns a pass (instead of qr4).
const QR8 = { name: 'qr8', needs: ['svd'], edits: [
  [`    if (vv > 0){
      for (let j = k + 1; j < n; j++){
        const cj = j*M; let dt = 0;`, `    if (vv > 0){
      let j0 = k + 1;
      for (; j0 + 7 < n; j0 += 8){
        const c0 = j0*M, c1 = c0 + M, c2 = c1 + M, c3 = c2 + M, c4 = c3 + M, c5 = c4 + M, c6 = c5 + M, c7 = c6 + M;
        let d0 = 0, d1 = 0, d2 = 0, d3 = 0, d4 = 0, d5 = 0, d6 = 0, d7 = 0;
        for (let i = k; i < e; i++){
          const v = A[ck + i];
          d0 += v*A[c0 + i]; d1 += v*A[c1 + i]; d2 += v*A[c2 + i]; d3 += v*A[c3 + i];
          d4 += v*A[c4 + i]; d5 += v*A[c5 + i]; d6 += v*A[c6 + i]; d7 += v*A[c7 + i];
        }
        const f0 = 2*d0/vv, f1 = 2*d1/vv, f2 = 2*d2/vv, f3 = 2*d3/vv, f4 = 2*d4/vv, f5 = 2*d5/vv, f6 = 2*d6/vv, f7 = 2*d7/vv;
        for (let i = k; i < e; i++){
          const v = A[ck + i];
          A[c0 + i] -= f0*v; A[c1 + i] -= f1*v; A[c2 + i] -= f2*v; A[c3 + i] -= f3*v;
          A[c4 + i] -= f4*v; A[c5 + i] -= f5*v; A[c6 + i] -= f6*v; A[c7 + i] -= f7*v;
        }
      }
      for (; j0 + 3 < n; j0 += 4){
        const c0 = j0*M, c1 = c0 + M, c2 = c1 + M, c3 = c2 + M;
        let d0 = 0, d1 = 0, d2 = 0, d3 = 0;
        for (let i = k; i < e; i++){ const v = A[ck + i]; d0 += v*A[c0 + i]; d1 += v*A[c1 + i]; d2 += v*A[c2 + i]; d3 += v*A[c3 + i]; }
        const f0 = 2*d0/vv, f1 = 2*d1/vv, f2 = 2*d2/vv, f3 = 2*d3/vv;
        for (let i = k; i < e; i++){ const v = A[ck + i]; A[c0 + i] -= f0*v; A[c1 + i] -= f1*v; A[c2 + i] -= f2*v; A[c3 + i] -= f3*v; }
      }
      for (let j = j0; j < n; j++){
        const cj = j*M; let dt = 0;`],
] };

/* jacobi: the one-sided Jacobi sweeps keep each column's squared norm while the column is not
   rotated (recomputed after, in the same order: the same double), instead of twice a pair. */
const JACOBI = { name: 'jacobi', edits: [
  [`  const W = R, V = new Float64Array(n*n);
  for (let i = 0; i < n; i++) V[i*n + i] = 1;
  for (let sweep = 0; sweep < 80; sweep++){
    let rotated = false;
    for (let p = 0; p < n - 1; p++){
      const cp = p*n;
      for (let q = p + 1; q < n; q++){
        const cq = q*n;
        let al = 0, be = 0, ga = 0;
        for (let i = 0; i < n; i++){ const x = W[cp + i], y = W[cq + i]; al += x*x; be += y*y; ga += x*y; }
        if (ga === 0 || Math.abs(ga) <= EPS*Math.sqrt(al*be)) continue;
        rotated = true;`, `  const W = R, V = new Float64Array(n*n), cn = new Float64Array(n).fill(NaN);
  for (let i = 0; i < n; i++) V[i*n + i] = 1;
  const sq = c =>{ let s = 0; for (let i = 0; i < n; i++){ const x = W[c + i]; s += x*x; } return s; };
  for (let sweep = 0; sweep < 80; sweep++){
    let rotated = false;
    for (let p = 0; p < n - 1; p++){
      const cp = p*n;
      for (let q = p + 1; q < n; q++){
        const cq = q*n;
        if (Number.isNaN(cn[p])) cn[p] = sq(cp);
        if (Number.isNaN(cn[q])) cn[q] = sq(cq);
        const al = cn[p], be = cn[q];
        let ga = 0;
        for (let i = 0; i < n; i++) ga += W[cp + i]*W[cq + i];
        if (ga === 0 || Math.abs(ga) <= EPS*Math.sqrt(al*be)) continue;
        rotated = true; cn[p] = cn[q] = NaN;`],
] };

/* jacobi2: the one-sided Jacobi sweep's rows taken two at a time, as a wavefront: pair (p, q + 1)
   beside pair (p + 1, q), their six sums in one pass (independent chains side by side). Each
   column meets its pairs in the cyclic order as before, so every sum and rotation is the same. */
const JACOBI2 = { name: 'jacobi2', edits: [
  [`  const W = R, V = new Float64Array(n*n);
  for (let i = 0; i < n; i++) V[i*n + i] = 1;
  for (let sweep = 0; sweep < 80; sweep++){
    let rotated = false;
    for (let p = 0; p < n - 1; p++){
      const cp = p*n;
      for (let q = p + 1; q < n; q++){
        const cq = q*n;
        let al = 0, be = 0, ga = 0;
        for (let i = 0; i < n; i++){ const x = W[cp + i], y = W[cq + i]; al += x*x; be += y*y; ga += x*y; }
        if (ga === 0 || Math.abs(ga) <= EPS*Math.sqrt(al*be)) continue;
        rotated = true;
        const zeta = (be - al)/(2*ga);
        const t = zeta >= 0 ? 1/(zeta + Math.sqrt(1 + zeta*zeta)) : -1/(-zeta + Math.sqrt(1 + zeta*zeta));
        const c = 1/Math.sqrt(1 + t*t), s = c*t;
        for (let i = 0; i < n; i++){
          const x = W[cp + i], y = W[cq + i]; W[cp + i] = c*x - s*y; W[cq + i] = s*x + c*y;
          const u = V[cp + i], w = V[cq + i]; V[cp + i] = c*u - s*w; V[cq + i] = s*u + c*w;
        }
      }
    }
`, `  const W = R, V = new Float64Array(n*n);
  for (let i = 0; i < n; i++) V[i*n + i] = 1;
  // a pair of columns (p, q) from its sums: rotated (true) or left as it is
  const rot = (p, q, al, be, ga)=>{
    if (ga === 0 || Math.abs(ga) <= EPS*Math.sqrt(al*be)) return false;
    const cp = p*n, cq = q*n;
    const zeta = (be - al)/(2*ga);
    const t = zeta >= 0 ? 1/(zeta + Math.sqrt(1 + zeta*zeta)) : -1/(-zeta + Math.sqrt(1 + zeta*zeta));
    const c = 1/Math.sqrt(1 + t*t), s = c*t;
    for (let i = 0; i < n; i++){
      const x = W[cp + i], y = W[cq + i]; W[cp + i] = c*x - s*y; W[cq + i] = s*x + c*y;
      const u = V[cp + i], w = V[cq + i]; V[cp + i] = c*u - s*w; V[cq + i] = s*u + c*w;
    }
    return true;
  };
  const one = (p, q)=>{
    const cp = p*n, cq = q*n;
    let al = 0, be = 0, ga = 0;
    for (let i = 0; i < n; i++){ const x = W[cp + i], y = W[cq + i]; al += x*x; be += y*y; ga += x*y; }
    return rot(p, q, al, be, ga);
  };
  // two pairs of four distinct columns: their sums in one pass, then each rotated
  const two = (p, q, p2, q2)=>{
    const cp = p*n, cq = q*n, cp2 = p2*n, cq2 = q2*n;
    let al = 0, be = 0, ga = 0, al2 = 0, be2 = 0, ga2 = 0;
    for (let i = 0; i < n; i++){
      const x = W[cp + i], y = W[cq + i], x2 = W[cp2 + i], y2 = W[cq2 + i];
      al += x*x; be += y*y; ga += x*y; al2 += x2*x2; be2 += y2*y2; ga2 += x2*y2;
    }
    const r1 = rot(p, q, al, be, ga), r2 = rot(p2, q2, al2, be2, ga2);
    return r1 || r2;
  };
  for (let sweep = 0; sweep < 80; sweep++){
    let rotated = false;
    /* rows p and p + 1 of the cyclic order side by side, (p, q + 1) beside (p + 1, q): each
       column still meets its pairs in the cyclic order, so every rotation is the same */
    for (let p = 0; p < n - 1; p += 2){
      if (p + 1 === n - 1){ rotated = one(p, p + 1) || rotated; continue; }
      rotated = one(p, p + 1) || rotated;
      rotated = one(p, p + 2) || rotated;
      for (let q = p + 2; q + 1 < n; q++) rotated = two(p, q + 1, p + 1, q) || rotated;
      rotated = one(p + 1, n - 1) || rotated;
    }
`],
] };

/* nosd: the noise fits leave out the areas' sd (JᵀJ and its pseudo-inverse after the
   least-squares pass), which only their areas are read of. */
const NOSD = { name: 'nosd', edits: [
  ['function fitOnce(t, y, win, fitIn, { loss = \'linear\', excluded = [], p0: pStart = null } = {}){', 'function fitOnce(t, y, win, fitIn, { loss = \'linear\', excluded = [], p0: pStart = null, sd: withSd = true } = {}){'],
  ['  if (!robust){\n    try {\n      const Jf = sol.jac', '  if (!robust && withSd){\n    try {\n      const Jf = sol.jac'],
  ['function fitPeaks(t, y, win, fitIn){', 'function fitPeaks(t, y, win, fitIn, { sd = true } = {}){'],
  ['  let r = fitOnce(t, y, win, fit, { excluded, p0: r0.p });', '  let r = fitOnce(t, y, win, fit, { excluded, p0: r0.p, sd });'],
  ['    const r2 = fitOnce(t, y, win, fit, { excluded });', '    const r2 = fitOnce(t, y, win, fit, { excluded, sd });'],
  ['try { return fitPeaks(tw, yn, win, fit).areas[k]; }', 'try { return fitPeaks(tw, yn, win, fit, { sd: false }).areas[k]; }'],
] };

export const VARIANTS = [TERMS, HOIST, ERF, UNDERFLOW, RECIP, SVD, QR4, QR8, JACOBI, JACOBI2, NOSD];
// The variants named and those they need, in VARIANTS's order (the order their edits apply in).
export function pick(names){
  const want = new Set(), add = n =>{ const v = VARIANTS.find(x=> x.name === n); if (!v) throw new Error(`no variant ${n}`); want.add(v); (v.needs || []).forEach(add); };
  names.forEach(add);
  return VARIANTS.filter(v=> want.has(v));
}
