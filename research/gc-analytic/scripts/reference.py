"""High-precision reference for the peak's derivatives (deriv.mjs): the peak model of gc-tcd.js
(A = 1: four EMG terms on two Gaussians, through physical(q)) evaluated with mpmath at 40
digits, and its derivatives by the internal parameters mu, ls, dm, fc, lr1, lr2, w2 taken by
central differences with h = 1e-15 (truncation and rounding errors near 1e-25, far below a
double's). The closed form E = exp(sigma^2/(2 tau^2) - (t - mu)/tau) erfc(z)/(2 tau) is
exact at this precision on every branch. No user data: the points and parameters are
deriv.mjs's.
    python3 reference.py IN.json OUT.json      (needs mpmath)
IN: {"t": [...], "sets": [[A, mu, ls, dm, fc, lr1, lr2, w2], ...]}
OUT: {"F": [[...]], "D": [[[7 x len(t)]], ...]} as doubles."""
import json
import sys
from mpmath import mp, mpf, exp, erfc, sqrt

mp.dps = 40
H = mpf('1e-15')


def emg(t, mu, s, tau):
    x = (t - mu)/s
    return exp(s*s/(2*tau*tau) - (t - mu)/tau)*erfc((s/tau - x)/sqrt(2))/(2*tau)


def peak(t, q):
    _, mu, ls, dm, fc, lr1, lr2, w2 = q
    s = exp(ls)
    t1 = s*exp(lr1)
    t2 = t1 + s*exp(lr2)
    m2 = mu + dm*s
    return (1 - fc)*((1 - w2)*emg(t, mu, s, t1) + w2*emg(t, mu, s, t2)) + fc*((1 - w2)*emg(t, m2, s, t1) + w2*emg(t, m2, s, t2))


def main(src, dst):
    data = json.load(open(src))
    ts = [mpf(v) for v in data['t']]
    out = {'F': [], 'D': []}
    for qs in data['sets']:
        q = [mpf(v) for v in qs]
        out['F'].append([float(peak(t, q)) for t in ts])
        cols = []
        for i in range(1, 8):
            qa, qb = list(q), list(q)
            qa[i] += H
            qb[i] -= H
            cols.append([float((peak(t, qa) - peak(t, qb))/(2*H)) for t in ts])
        out['D'].append(cols)
    json.dump(out, open(dst, 'w'))


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
