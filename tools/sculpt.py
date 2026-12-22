"""Sculpts the creatures as signed distance fields and bakes them to skinned meshes.

  python3 tools/sculpt.py [name ...]      (needs numpy, scipy, scikit-image, fast-simplification)

Every body part belongs to a bone. Parts melt together with a smooth union, get wrinkles,
and are turned into one mesh with normals, colours, baked shading and bone weights.
Creatures face -z. Output: assets/creatures/<name>.bin, read by js/creature.js.
"""
import json, struct, sys, os
import numpy as np
from skimage.measure import marching_cubes
import fast_simplification
A = lambda *v: np.array(v, float)

# --- noise -------------------------------------------------------------------------------
_r = np.random.RandomState(7); _g = _r.rand(32, 32, 32).astype(np.float32)
def noise(p, f):
    q = p * f; i = np.floor(q).astype(int); u = q - i; u = u * u * (3 - 2 * u); r = 0
    for dx in (0, 1):
        for dy in (0, 1):
            for dz in (0, 1):
                w = (u[..., 0] if dx else 1 - u[..., 0]) * (u[..., 1] if dy else 1 - u[..., 1]) * (u[..., 2] if dz else 1 - u[..., 2])
                r = r + w * _g[(i[..., 0] + dx) & 31, (i[..., 1] + dy) & 31, (i[..., 2] + dz) & 31]
    return r * 2 - 1
def fbm(p, f, o=4): return sum(noise(p + i * 7.3, f * 2 ** i) / 2 ** i for i in range(o)) / 1.8
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def mix(a, b, t): t = np.asarray(t)[..., None]; return a * (1 - t) + b * t
def col(h): c = np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255; return np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)

# --- shapes --------------------------------------------------------------------------------
def cone(p, a, b, r1, r2, sq=None):  # tapered capsule; sq squashes it along x, y, z
    if sq is not None: p, a, b = p / sq, a / sq, b / sq
    ba = b - a; l2 = ba @ ba; rr = r1 - r2; a2 = l2 - rr * rr; il2 = 1 / l2; pa = p - a; y = pa @ ba; z = y - l2
    x2 = ((pa * l2 - y[..., None] * ba) ** 2).sum(-1); y2 = y * y * l2; z2 = z * z * l2; k = np.sign(rr) * rr * rr * x2
    d = (np.sqrt(x2 * a2 * il2) + y * rr) * il2 - r1
    d = np.where(np.sign(z) * a2 * z2 > k, np.sqrt(x2 + z2) * il2 - r2, np.where(np.sign(y) * a2 * y2 < k, np.sqrt(x2 + y2) * il2 - r1, d))
    return d * (min(sq) if sq is not None else 1)
def ell(p, c, r, rot=None):
    q = p - c
    if rot is not None:
        cx, sx = np.cos(-rot), np.sin(-rot); q = np.stack([q[..., 0], cx * q[..., 1] - sx * q[..., 2], sx * q[..., 1] + cx * q[..., 2]], -1)
    k0 = np.sqrt(((q / r) ** 2).sum(-1)); k1 = np.sqrt(((q / (r * r)) ** 2).sum(-1)); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def smin(a, b, k): h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25

def cut(v, f, phi):
    """Split triangles along the line where phi is zero, so colours can change on a clean edge."""
    h = phi(v); L = np.linalg.norm(v[f[:, 0]] - v[f[:, 1]], axis=1).mean(); g = np.sign(np.where(np.abs(h) < L * .06, 0, h)).astype(int); q = g[f]; todo = (q.min(1) < 0) & (q.max(1) > 0); out, V, mid = [], list(v), {}
    def at(a, b):
        k = (min(a, b), max(a, b))
        if k not in mid: t = h[a] / (h[a] - h[b]); mid[k] = len(V); V.append(v[a] + (v[b] - v[a]) * t)
        return mid[k]
    for a, b, c in f[todo]:
        while True:  # turn it until the corner that stands alone comes first
            if g[a] and g[b] and g[c] and g[b] == g[c]: m, n = at(a, b), at(a, c); out += [(a, m, n), (m, b, c), (m, c, n)]; break
            if g[a] == 0 and g[b] * g[c] < 0: m = at(b, c); out += [(a, b, m), (a, m, c)]; break
            a, b, c = b, c, a
    return np.array(V), np.concatenate([f[~todo], np.array(out, f.dtype).reshape(-1, 3)])

class Sculpt:
    seams = ()
    def __init__(s, name, cell, tris, paint, wrinkle=None, soft=.25, detail=1.0, rough=.62):
        s.name, s.cell, s.tris, s.paint, s.wrinkle, s.soft, s.detail, s.rough = name, cell, tris, paint, wrinkle, soft, detail, rough
        s.bones, s.parts, s.cuts, s.extra, s.eyes, s.lids = [], [], [], [], [], {}
    def bone(s, name, parent, at): s.bones.append((name, parent, A(*at))); return name
    def idx(s, n): return [b[0] for b in s.bones].index(n)
    def cone(s, bone, a, b, r1, r2, k=.4, sq=None, mirror=False):
        for m in ((1, -1) if mirror else (1,)):
            n = bone if m == 1 else bone.replace('R', 'L'); a_, b_ = A(*a) * A(m, 1, 1), A(*b) * A(m, 1, 1); q = None if sq is None else A(*sq); R = max(r1, r2) * (1 if q is None else max(q))
            s.parts.append((s.idx(n), lambda p, a_=a_, b_=b_, q=q: cone(p, a_, b_, r1, r2, q), k, np.minimum(a_, b_) - R, np.maximum(a_, b_) + R))
    def ell(s, bone, c, r, k=.4, rot=None, mirror=False, cut=False):
        for m in ((1, -1) if mirror else (1,)):
            n = bone if m == 1 else bone.replace('R', 'L'); c_ = A(*c) * A(m, 1, 1); r_ = A(*r); R = max(r)
            (s.cuts if cut else s.parts).append((s.idx(n), lambda p, c_=c_, r_=r_: ell(p, c_, r_, rot), k, c_ - R, c_ + R))
    # Hard details added as their own little meshes: teeth, claws, horns, eyes.
    def spike(s, bone, a, b, r, color, bend=(0, 0, 0), n=8, m=6, rough=.35, mirror=False, flat=1.0, tip='#fff8e6', glow=0, power=.75, side=None):
        for sg in ((1, -1) if mirror else (1,)):
            f = A(sg, 1, 1); a_, b_, be = A(*a) * f, A(*b) * f, A(*bend) * f; d = b_ - a_; d = d / np.linalg.norm(d); u = np.cross(d, A(0, 1, 0) if abs(d[1]) < .9 else A(1, 0, 0)); u /= np.linalg.norm(u); v = np.cross(d, u); P, C = [], []
            if side is not None: v = A(*side) * f; v = v - d * (v @ d); v /= np.linalg.norm(v); u = np.cross(v, d)
            for i in range(m + 1):
                t = i / m; c = a_ + (b_ - a_) * t + be * np.sin(t * np.pi / 2) * t; rr = r * (1 - t) ** power
                for j in range(n): an = j / n * 2 * np.pi; P.append(c + (u * np.cos(an) + v * np.sin(an) * flat) * rr); C.append(mix(col(color), col(tip), np.array(t ** 1.3)))
            I = [q for i in range(m) for j in range(n) for q in ((i * n + j, i * n + (j + 1) % n, (i + 1) * n + j), ((i + 1) * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n))]
            s._add(bone if sg == 1 else bone.replace('R', 'L'), P, I, C, rough, glow=glow)
    def surf(s, p, d):
        """Where a line coming in along -d first touches the body, starting beyond p."""
        d = A(*d) / np.linalg.norm(d); q = A(*p) + d * 4
        for _ in range(90):
            h = float(s.field(q[None])[0])
            if h < .004: break
            q = q - d * min(max(h * .7, .004), .5)
        return q
    def eye(s, bone, c, r, look, iris, dark, slit=False, mirror=True, white='#e4ddd2', pupil=.5, iris_r=.82, lid='#5a4a3c', open=52, low=54, out=.42, shine=True, glow=0):
        """An eyeball set into the surface near c, with a lower lid and an upper lid that can blink."""
        d0 = A(*look) / np.linalg.norm(look); c0 = s.surf(c, d0) - d0 * r * (1 - out)
        for sg in ((1, -1) if mirror else (1,)):
            f = A(sg, 1, 1); c_ = c0 * f; d = d0 * f; u = np.cross(A(0, 1, 0), d); u /= np.linalg.norm(u); w = np.cross(d, u); P, C, G = [], [], []; m, n = 26, 28; s.eyes.append((c_, r))
            for i in range(m + 1):
                th = (i / m) ** 1.35 * np.pi
                for j in range(n + 1):
                    an = j / n * 2 * np.pi; x, y = np.sin(th) * np.cos(an), np.sin(th) * np.sin(an); P.append(c_ + (u * x + w * y + d * np.cos(th)) * r * (1.04 if th < .7 else 1)); rad = np.sin(th) if th < 1.57 else 1
                    pr = np.hypot(x / (.3 if slit else 1), y / (1.3 if slit else 1)) / pupil; streak = .7 + .6 * _g[int(j * 2.7) % 32, 3, int(rad * 9)]
                    k = col(iris) * streak * (.6 + .9 * smooth(iris_r, .1, rad)) * (1.25 - .5 * y); k = mix(k, col(dark), smooth(iris_r * .8, iris_r * .98, rad)); k = mix(k, col(white), smooth(iris_r, iris_r * 1.1, rad)); k = k * smooth(.88, 1.1, pr) if th < 1.57 else k
                    hl = smooth(.17, .1, np.hypot(x + .24, y - .3)) * (th < 1.57) * shine; k = mix(k, A(1, 1, 1), hl); C.append(k); G.append(max(hl * .5, glow * float(smooth(iris_r, iris_r * .8, rad)) * (th < 1.57)))
            I = [q for i in range(m) for j in range(n) for q in ((i * (n + 1) + j, (i + 1) * (n + 1) + j, i * (n + 1) + j + 1), ((i + 1) * (n + 1) + j, (i + 1) * (n + 1) + j + 1, i * (n + 1) + j + 1))]
            s._add(bone, P, I, C, .04, glow=np.array(G))
            for k, (h, al) in enumerate(((w, open), (-w, low))):
                a = np.radians(al); h = h * np.cos(a) - d * np.sin(a); q = np.cross(h, u); P, C = [], []; name = bone
                if k == 0: name = f'lid{len(s.lids)}'; s.bone(name, bone, c_); s.lids[name] = [*u.round(4).tolist(), round(np.radians(open + low), 4)]
                for i in range(12):
                    th = np.radians([0, 15, 30, 45, 58, 68, 76, 83, 88, 91, 91, 90][i]); R = r * [1.12, 1.12, 1.12, 1.12, 1.125, 1.135, 1.15, 1.16, 1.15, 1.12, 1.06, .98][i]
                    for j in range(33): ph = j / 32 * 2 * np.pi; P.append(c_ + R * (h * np.cos(th) + (u * np.cos(ph) + q * np.sin(ph)) * np.sin(th))); C.append(col(lid) * (.3 if i > 9 else 1 - .22 * (i > 7)))
                I = np.array([q for i in range(11) for j in range(32) for q in ((i * 33 + j, i * 33 + j + 1, (i + 1) * 33 + j), ((i + 1) * 33 + j, i * 33 + j + 1, (i + 1) * 33 + j + 1))]); P = np.array(P); t = I[33 * 6]; 
                if np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]]) @ (P[t[0]] - c_) < 0: I = I[:, ::-1]
                s._add(name, P, I, C, .5, det=.45, keep=True)
    def sheet(s, bones, P, I, C, W, rough=.6, glow=0, aux=0): s.extra.append(dict(P=np.array(P), I=np.array(I), C=np.array(C), rough=rough, w=W, glow=glow, aux=aux, det=0))
    def _add(s, bone, P, I, C, rough, glow=0, det=0, keep=False): s.extra.append(dict(b=s.idx(bone), P=np.array(P), I=np.array(I), C=np.array(C), rough=rough, w=None, glow=glow, aux=0, det=det, keep=keep))

    def field(s, p, bbox=None):
        d = np.full(p.shape[:-1], 9.0)
        for _, f, k, lo, hi in s.parts:
            if bbox is not None:  # only touch the part of the grid this shape can reach
                o, c, n = bbox; i0 = np.maximum(((lo - k - .3 - o) / c).astype(int), 0); i1 = np.minimum(((hi + k + .3 - o) / c).astype(int) + 2, n); sl = tuple(slice(a, b) for a, b in zip(i0, i1)); d[sl] = smin(d[sl], f(p[sl]), k)
            else: d = smin(d, f(p), k)
        for _, f, k, lo, hi in s.cuts: d = -smin(-d, f(p), k)
        if s.wrinkle: d = d + s.wrinkle(p)
        return d
    def bake(s):
        lo = np.min([q[3] for q in s.parts], 0) - .3; hi = np.max([q[4] for q in s.parts], 0) + .3; n = np.ceil((hi - lo) / s.cell).astype(int) + 1
        ax = [lo[i] + np.arange(n[i]) * s.cell for i in range(3)]; F = np.full(n, 9., np.float32); step = 48
        for z in range(0, n[2], step):  # slabs keep memory small
            g = np.stack(np.meshgrid(ax[0], ax[1], ax[2][z:z + step], indexing='ij'), -1); F[:, :, z:z + step] = s.field(g, (lo + A(0, 0, z * s.cell), s.cell, np.array(g.shape[:3])))
        v, f, _, _ = marching_cubes(F, 0, spacing=(s.cell,) * 3); v = v + lo
        if len(f) > s.tris: v, f = fast_simplification.simplify(v.astype(np.float32), f.astype(np.int32), target_reduction=1 - s.tris / len(f), agg=2); v = v.astype(float)
        for phi in s.seams: v, f = cut(v, f, phi)
        e = s.cell * .7
        def grad(p, h): return np.stack([s.field(p + A(*np.eye(3)[i]) * h) - s.field(p - A(*np.eye(3)[i]) * h) for i in range(3)], -1)
        G = grad(v, e); N = G / np.maximum(np.linalg.norm(G, axis=1, keepdims=True), 1e-6)
        T = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]); flip = (T * N[f[:, 0]]).sum(1).mean() < 0
        if flip: f = f[:, ::-1]
        S = max(.2, s.cell * 9); ao = np.ones(len(v))
        for i, h in enumerate((.15, .4, .9, 1.8)): ao -= np.maximum(h * S - s.field(v + N * h * S), 0) / S * (.34 / (i + 1))
        ao = np.clip(ao, .18, 1)
        if s.seams:  # every triangle keeps its own colour up to the seam
            w = f.ravel(); c = v[f].mean(1).repeat(3, 0); see = v[w] + (c - v[w]) * .06; v, N, ao, f = v[w], N[w], ao[w], np.arange(len(w)).reshape(-1, 3)
        else: see = v
        nb = len(s.bones); D = np.full((len(v), nb), 1e3)
        for b, fn, *_ in s.parts: D[:, b] = np.minimum(D[:, b], fn(v))
        par = [(-1 if b[1] is None else s.idx(b[1])) for b in s.bones]; dom = D.argmin(1); near = np.eye(nb, dtype=bool)
        for i, q in enumerate(par):
            if q >= 0: near[i, q] = near[q, i] = True
        W = np.exp(-(D - D.min(1, keepdims=True)) / s.soft) * near[dom]
        if s.seams: Q = np.full((len(v), nb), 1e3); [np.minimum(Q[:, b], fn(see), out=Q[:, b]) for b, fn, *_ in s.parts]; dom = Q.argmin(1)
        C = s.paint(see, N, ao, dom, [b[0] for b in s.bones]); zero = np.zeros(len(v)); cc, R, det, fur, glow, aux = [*C, *[zero] * (6 - len(C))]
        if s.seams:
            _, one, back = np.unique(np.concatenate([w[:, None], np.round(glow * 255)[:, None], np.round(cc * 90), np.round(R * 20)[:, None]], 1).astype(int), axis=0, return_index=True, return_inverse=True); v, N, cc, ao, R, det, W, fur, glow, aux = [a[one] for a in (v, N, cc, ao, R, det, W, fur, glow, aux)]; f = back.reshape(-1)[f]
        for c, r in s.eyes: q = np.linalg.norm(v - c, axis=1) / r; had = fur > 0; fur = fur * (.12 + .88 * smooth(1.25, 2.4, q)); ao = ao * (.45 + .55 * smooth(1.05, 1.7, q)); cc = cc * (1 - .5 * smooth(2.1, 1.3, q) * had)[:, None]
        out = [(v, N, cc, ao, R, det, W, f)]; FUR, GLOW, AUX = [fur], [glow], [aux]
        for e in s.extra:
            P, I, w = e['P'], e['I'], e['w']; fn = np.zeros_like(P); t = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]])
            for j in range(3): np.add.at(fn, I[:, j], t)
            fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-9); L = len(P)
            if w is None:
                if not e['keep'] and (fn * (P - P.mean(0))).sum() < 0: I, fn = I[:, ::-1], -fn
                w = np.zeros((L, nb)); w[:, e['b']] = 1
            FUR.append(np.zeros(L)); GLOW.append(np.zeros(L) + e['glow']); AUX.append(np.zeros(L) + e['aux']); out.append((P, fn, e['C'], np.ones(L), np.full(L, e['rough']), np.full(L, float(e['det'])), w, I))
        base = np.cumsum([0] + [len(o[0]) for o in out]); cat = lambda i: np.concatenate([o[i] for o in out]); P, N, C, AO, R, DT, W = [cat(i) for i in range(7)]; I = np.concatenate([o[7] + b for o, b in zip(out, base)])
        top = np.argsort(-W, 1)[:, :4]; w = np.take_along_axis(W, top, 1)
        if w.shape[1] < 4: pad = 4 - w.shape[1]; w = np.pad(w, ((0, 0), (0, pad))); top = np.pad(top, ((0, 0), (0, pad)))
        w /= w.sum(1, keepdims=True); wq = np.round(w * 255).astype(int); wq[:, 0] += 255 - wq.sum(1)
        lo, hi = P.min(0), P.max(0); u8 = lambda x: np.clip(np.round(x * 255), 0, 255).astype(np.uint8); enc = np.sqrt(np.clip(C, 0, 1))
        blobs = [np.concatenate([np.round((P - lo) / (hi - lo) * 65535).astype('<u2'), np.round(np.clip(np.concatenate(AUX), 0, 1) * 65535).astype('<u2')[:, None]], 1), np.pad(np.round(N * 127).astype(np.int8), ((0, 0), (0, 1))), np.concatenate([u8(enc), u8(AO)[:, None]], 1), np.stack([u8(R), u8(DT), u8(np.concatenate(FUR)), u8(np.concatenate(GLOW))], 1), top.astype(np.uint8), wq.astype(np.uint8), I.astype('<u4' if len(P) > 65535 else '<u2').ravel()]
        head = json.dumps(dict(n=len(P), i=int(I.size), wide=len(P) > 65535, lo=lo.round(5).tolist(), hi=hi.round(5).tolist(), bones=[dict(name=b[0], parent=b[1], at=(b[2] - (s.bones[s.idx(b[1])][2] if b[1] else 0)).round(5).tolist(), **({'lid': s.lids[b[0]]} if b[0] in s.lids else {})) for b in s.bones])).encode(); head += b' ' * (-len(head) % 4)
        path = os.path.join(os.path.dirname(__file__), '..', 'assets', 'creatures', s.name + '.bin')
        with open(path, 'wb') as o:
            o.write(struct.pack('<I', len(head)) + head)
            for b in blobs: d = b.tobytes(); o.write(d + b'\0' * (-len(d) % 4))
        print(f'{s.name}: {len(P)} verts, {I.size // 3} tris, {os.path.getsize(path) // 1024} KB')

MAKE = {}
def creature(f): MAKE[f.__name__] = f; return f
import creatures, monsters, athletes  # noqa: registers the definitions
if __name__ == '__main__':
    for n in sys.argv[1:] or MAKE: MAKE[n]().bake()
