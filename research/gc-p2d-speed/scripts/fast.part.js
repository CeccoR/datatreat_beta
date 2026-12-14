/* research/gc-p2d-speed: the speed-ups of engine.mjs's options. Not a module: engine.mjs splices
   this text into gc-starts' engine after the shapes' tables (SHAPES, TERMS), and each option's
   edits wire in what it uses. Every function here gives the doubles of the code it replaces.

   p2dShape: pwlShape's 'p2d' (the two-slope pulse ending at 0, gc-fragile load.md §5.1) with its
   special functions kept between calls. A point's terms, for each of the pulse's three knots k
   and each tail j, are those of pwlShape: x = (t − μ − s_k)/σ, E = exp(−x²/2), Φ (erfcx·E), the
   Gaussian G, Ψ₂, the tail's EMG density f (emgE) and the ramp's C and R. They depend on μ, σ, W,
   the joint u and the two tails (slots 1–6), not on the heights q0, q2 nor on w2, and are kept
   in e (p2dCache: G, C, R, f by knot and tail) with those six slots. The solver asks for the
   Jacobian where it last asked for the residuals, so the derivatives there take no exponential
   nor erfcx. F and D are then summed from the kept terms with pwlShape's expressions, in its
   order, less the terms the pulse makes exact zeros (the joint's step is 0; only the joint moves,
   with u): each such term an exact ±0 added to a sum that starts at +0, and so never holds −0. The
   same doubles, in pwlShape's derivatives' layout. */
export function p2dCache(n){
  return { key: null, G: new Float64Array(3*n), C: new Float64Array(6*n), R: new Float64Array(6*n), f: new Float64Array(6*n) };
}
// the kept terms of the points not skipped (pwlShape's test at the first knot), at knots S
function p2dTerms(e, t, n, mu, s, S, taus){
  const is = 1/s, [t1, t2] = taus, r1 = s/t1, r2 = s/t2, c1 = 0.5/t1, c2 = 0.5/t2, { G: eG, C: eC, R: eR, f: eF } = e;
  for (let i = 0; i < n; i++){
    const z = t[i] - mu;
    if ((z - S[0])*is < -SKIP) continue;
    for (let k = 0; k < 3; k++){
      const u = z - S[k], x = u*is, E = x > SKIP || x < -SKIP ? 0 : Math.exp(-0.5*x*x), Ph = 0.5*erfcE(-x, E), Ps = x*Ph + E/SQ2PI, q = 2*k*n + i;
      eG[k*n + i] = E*is/SQ2PI;
      const X1 = x > r1 ? Math.exp(0.5*r1*r1 - x*r1) : 0, f1 = emgE(x, E, c1, r1, X1), C1 = Ph - t1*f1;
      eF[q] = f1; eC[q] = C1; eR[q] = s*Ps - t1*C1;
      const X2 = x > r2 ? Math.exp(0.5*r2*r2 - x*r2) : 0, f2 = emgE(x, E, c2, r2, X2), C2 = Ph - t2*f2;
      eF[q + n] = f2; eC[q + n] = C2; eR[q + n] = s*Ps - t2*C2;
    }
  }
}
export function p2dShape(F, D, t, n, p, o, e){
  const mu = p[o + 1], s = Math.exp(p[o + 2]), W = s*Math.exp(p[o + 3]), t1 = s*Math.exp(p[o + 5]), t2 = t1 + s*Math.exp(p[o + 6]), w2 = p[o + 7];
  const at = pwlAtoms('p2d', W, p, o), S = at.s, c = at.c, d = at.d, [U, Q0, Q2] = at.dp, taus = [t1, t2], s2 = s*s, is = 1/s, k = e.key;
  if (!k || k[0] !== p[o + 1] || k[1] !== p[o + 2] || k[2] !== p[o + 3] || k[3] !== p[o + 4] || k[4] !== p[o + 5] || k[5] !== p[o + 6]){
    p2dTerms(e, t, n, mu, s, S, taus);
    e.key = [p[o + 1], p[o + 2], p[o + 3], p[o + 4], p[o + 5], p[o + 6]];
  }
  // each tail's weight, −τ, −σ²/τ; the heights' and the joint's coefficients by knot (pwlAtoms')
  const cw = [1 - w2, w2], ntau = [-t1, -t2], nst = [-(s2/t1), -(s2/t2)], dT = t2 - t1, { G: eG, C: eC, R: eR, f: eF } = e;
  for (let i = 0; i < n; i++){
    const z = t[i] - mu;
    if ((z - S[0])*is < -SKIP){ F[i] = 0; if (D) for (const v of D) v[i] = 0; continue; }
    let g0 = 0, g1 = 0, d1 = 0, d3 = 0, d5 = 0, d6 = 0, a0 = 0, a1 = 0, a2 = 0;
    for (let kk = 0; kk < 3; kk++){
      const ck = c[kk], dk = d[kk], sk = S[kk], u = z - sk, G = eG[kk*n + i], joint = kk === 1;
      const r0 = U.dc[kk], r1 = Q0.dc[kk], r2 = Q2.dc[kk], h0 = U.dd[kk], h1 = Q0.dd[kk], h2 = Q2.dd[kk];
      for (let j = 0; j < 2; j++){
        const q = (2*kk + j)*n + i, C = eC[q], R = eR[q], ckR = ck*R;
        if (joint){ if (j) g1 += ckR; else g0 += ckR; } else { const vR = ckR + dk*C; if (j) g1 += vR; else g0 += vR; }
        if (!D) continue;
        const tau = taus[j], wj = cw[j], fe = eF[q];
        d1 -= wj*ck*C;
        d3 += wj*(-ck*C*sk - 2*ckR);
        let tg = ck*(ntau[j]*C + s2*(G - fe) + tau*u*fe);
        if (joint){ a0 += wj*(-ck*C*W + R*r0); a1 += wj*(R*r1); a2 += wj*(R*r2); }
        else {
          a0 += wj*(R*r0); a1 += wj*(R*r1); a2 += wj*(R*r2);
          d1 -= wj*dk*fe;
          d3 += wj*(-dk*fe*sk - dk*C);
          a0 += wj*(C*h0); a1 += wj*(C*h1); a2 += wj*(C*h2);
          tg += dk*(nst[j]*(G - fe) - u*fe);
        }
        d5 += wj*tg*t1/tau;
        if (j) d6 += wj*tg*dT/tau;
      }
    }
    const f = (1 - w2)*g0 + w2*g1;
    F[i] = f;
    if (!D) continue;
    D[0][i] = f; D[1][i] = d1; D[2][i] = -f + z*d1; D[3][i] = d3; D[5][i] = d5; D[6][i] = d6; D[7][i] = g1 - g0;
    D[U.slot][i] = a0; D[Q0.slot][i] = a1; D[Q2.slot][i] = a2;
  }
  return F;
}

/* The reduced problem (fit-core's reduction) where each kept parameter of the window (first[c], the c-th column's) is its own column
   and each kept row (rows) its own row: the window's vector the start's with the solver's values put in, the residuals and the
   Jacobian copied by index; J's entry 0 + v, as reduction's v·1 added to its 0. J in one array for the pass, each entry written
   anew each time (the solver holds one Jacobian at a time and reads the last after its loop). */
function plainReduction(P, rows, first, n){
  const { residuals, jacobian, x0, nPar } = P, m = rows.length, src = Int32Array.from(first), rowI = Int32Array.from(rows), J = new Float64Array(m*n);
  const full = x =>{ const p = Float64Array.from(x0); for (let c = 0; c < n; c++) p[src[c]] = x[c]; return p; };
  return {
    f: x =>{ const r = residuals(full(x)), out = new Float64Array(m); for (let q = 0; q < m; q++) out[q] = r[rowI[q]]; return out; },
    J: x =>{
      const Jf = jacobian(full(x));
      for (let q = 0; q < m; q++){ const a = rowI[q]*nPar, b = q*n; for (let c = 0; c < n; c++) J[b + c] = 0 + Jf[a + src[c]]; }
      return J;
    },
  };
}
