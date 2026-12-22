"""The collectable monsters: anatomy, colouring and joints. See sculpt.py.

Joints that the game moves by name: head, jaw, ear, arm, leg, wing, tail0.., trunk0.. (R/L for sides).
"""
from __main__ import A, np, fbm, noise, smooth, mix, col, creature, Sculpt, ell as S_ell

class Paint:
    """Layers of colour. Each layer can also set roughness, skin detail, fur length and glow."""
    def __init__(p, v, n, ao, dom, names, base, seed=0, vary=.25):
        p.v, p.n, p.ao, p.dom, p.names, L = v, n, ao, dom, names, len(v); p.x, p.y, p.z = v.T; p.q = v + seed
        p.c = np.ones((L, 1)) * col(base); p.r = np.full(L, .7); p.d = np.full(L, .7); p.f = np.zeros(L); p.g = np.zeros(L); p.b = np.zeros(L); p.vary = vary
    def lay(p, k, c=None, r=None, d=None, f=None, g=None, b=None):
        k = np.clip(k, 0, 1)
        if c is not None: p.c = mix(p.c, col(c) if isinstance(c, str) else c, k)
        for n, val in (('r', r), ('d', d), ('f', f), ('g', g), ('b', b)):
            if val is not None: setattr(p, n, getattr(p, n) * (1 - k) + val * k)
        return p
    def ball(p, c, r, soft=.3, both=False):
        q = p.v * A(1, 1, 1); 
        if both: q = np.stack([np.abs(q[:, 0]), q[:, 1], q[:, 2]], 1)
        return smooth(1 + soft, 1 - soft, np.linalg.norm((q - A(*c)) / A(*np.broadcast_to(r, 3)), axis=1))
    def on(p, *names): return np.isin(p.dom, [i for i, n in enumerate(p.names) if any(n.startswith(k) for k in names)]).astype(float)
    def blot(p, f, lo=.1, hi=.35, o=3): return smooth(lo, hi, fbm(p.q, f, o))
    def out(p, lo=.5):
        c = p.c * (1 + fbm(p.q, 6, 3)[:, None] * p.vary) * (lo + (1 - lo) * p.ao)[:, None]
        return c, np.clip(p.r, .04, 1), p.d, np.clip(p.f, 0, 1), np.clip(p.g, 0, 1), np.clip(p.b, 0, 1)
up = lambda p, lo=0, hi=.8, w=.3: smooth(lo, hi, p.n[:, 1] + fbm(p.q, .9) * w)
lump = lambda a, f=1.6: lambda p: a * fbm(p, f, 3)
cracks = lambda p, f, w=.12: smooth(w, 0, np.abs(noise(p + 5, f)))

def bones(s, *spec):
    s.bone('body', None, (0, 0, 0))
    for name, parent, at in spec:
        if 'R' in name: s.bone(name, parent, at); s.bone(name.replace('R', 'L'), parent.replace('R', 'L'), (-at[0], at[1], at[2]))
        else: s.bone(name, parent, at)
def tail(s, pts, rad, k=.35, parent='body', name='tail', sq=None):
    for i in range(len(pts) - 1): parent = s.bone(f'{name}{i}', parent, pts[i]); s.cone(parent, pts[i], pts[i + 1], rad[i], rad[i + 1], k, sq)
def smile(s, bone, x, y, z, r=.03, drop=.0, k=.04):  # a groove that curls up at the corners
    for i in range(6): a, b = i / 6, (i + 1) / 6; f = lambda t: A(x * t, y + x * .42 * t ** 2.4 - drop * (1 - t) ** 2, z + x * .75 * t ** 2); p, q = f(a), f(b); s.ell(bone, (p + q) / 2, (x / 9 + r, r, .13), k, mirror=True, cut=True)
def claws(s, bone, x, y, z, w=.16, r=.045, l=.16, c='#3a302a', n=3, mirror=True):
    for i in range(n): t = (i / (n - 1) - .5) * 2; s.spike(bone, (x + t * w, y, z + abs(t) * .06), (x + t * w * 1.15, y - .09, z - l + abs(t) * .06), r, c, mirror=mirror, tip='#8a7a68')
def crystal(s, bone, a, d, h, r, c, tip, glow=.5):  # six flat sides and a point
    a, d = A(*a), A(*d) / np.linalg.norm(d); u = np.cross(d, A(.3, .2, 1)); u /= np.linalg.norm(u); w = np.cross(d, u); ring = lambda t, q: [a + d * h * t + (u * np.cos(i * np.pi / 3) + w * np.sin(i * np.pi / 3)) * r * q for i in range(6)]; R = [ring(-.1, .8), ring(.35, 1.05), ring(.74, .95)]; top = a + d * h; P, C, G = [], [], []
    def tri(*q):
        for p in q: t = float(np.clip((p - a) @ d / h, 0, 1)); P.append(p); C.append(mix(col(c), col(tip), np.array(t))); G.append(glow * .45 * (1 - t * .8))
    for i in range(6):
        j = (i + 1) % 6
        for L in (0, 1): tri(R[L][i], R[L][j], R[L + 1][i]); tri(R[L][j], R[L + 1][j], R[L + 1][i])
        tri(R[2][i], R[2][j], top)
    s._add(bone, P, np.arange(len(P)).reshape(-1, 3), C, .08, glow=np.array(G))
def petals(s, bone, c, d, n, l, r, colr, tip, lift=.4, start=0., glow=0):  # a ring of petals or leaves facing d
    c, d = A(*c), A(*d) / np.linalg.norm(d); u = np.cross(d, A(1, .1, .2)); u /= np.linalg.norm(u); w = np.cross(d, u)
    for i in range(n): a = i / n * 6.283 + start; o = u * np.cos(a) + w * np.sin(a); s.spike(bone, c, c + o * l * np.cos(lift) + d * l * np.sin(lift), r, colr, d * l * -.25, m=7, n=8, flat=.14, side=d, rough=.5, tip=tip, power=.5, glow=glow)
def ears(s, a, b, r, inner=True, flat=.42, tip=.05, k=.2):
    s.cone('earR', a, b, r, tip, k, (1, 1, flat), mirror=True)
    if inner: m, l = A(*a) * .62 + A(*b) * .38, np.linalg.norm(A(*b) - A(*a)); s.ell('earR', m + A(0, 0, -r * flat * 1.15), (r * .5, l * .34, r * flat * .75), .12, mirror=True, cut=True)
def cuthead(s, y, z, w=.86, h=.76, d=.74, cheek=.42, muzzle=.5, mr=(.36, .2), nose=.12, drop=.1):
    """A young mammal's head: domed skull, full cheeks, muzzle, nose and a small mouth."""
    s.ell('head', (0, y, z), (w, h, d), .35); s.ell('head', (w * .5, y - h * .3, z - d * .3), (cheek, cheek * .85, cheek), .3, mirror=True); s.cone('head', (0, y - h * .28, z - d * .7), (0, y - h * .34 - drop, z - d - muzzle), *mr, .28, (1.1, .88, 1))
    tip = z - d - muzzle - mr[1]; s.ell('head', (mr[1] * .55, y - h * .34 - drop - .05, tip + .17), (mr[1] * .8, mr[1] * .7, mr[1] * .85), .12, mirror=True); s.ell('head', (0, y - h * .3 - drop + mr[1] * .55, tip - .01), (nose, nose * .72, nose * .75), .035); smile(s, 'head', mr[1] * 1.15, y - h * .34 - drop - mr[1] * .72, tip + .05, .022); return A(0, y - h * .3 - drop + mr[1] * .55, tip - .01)
def nosepaint(p, at, r=.12, c='#1b1214'): p.lay(smooth(1.25, 1.05, np.linalg.norm((p.v - at) / A(r, r * .75, r * .8), axis=1)), c, r=.22, d=.15, f=0)
def quad(s, by, bz, r, L, legs, lr=(.3, .2), paw=(.24, .15, .32), kf=.3):
    """Four-legged body: chest and hips, legs that taper to paws."""
    s.cone('body', (0, by, bz - L / 2), (0, by - .04, bz + L / 2), r, r * .95, .5, (.92, 1, 1)); s.ell('body', (0, by - r * .15, bz - L * .45), (r * .88, r * .95, r * .8), .4)
    for b, z in (('foreR', bz - L * .52), ('hindR', bz + L * .5)):
        s.cone(b, (legs, by - r * .2, z), (legs * 1.03, .35, z - .03), lr[0] * (1 if b[0] == 'f' else 1.25), lr[1], kf, mirror=True); s.ell(b, (legs * 1.03, .16, z - .1), paw, .15, mirror=True)
quadbones = lambda by, bz, L, legs, hy, hz: (('head', 'body', (0, hy, hz)), ('foreR', 'body', (legs, by, bz - L * .52)), ('hindR', 'body', (legs, by, bz + L * .5)))

# --- fire -----------------------------------------------------------------------------------
@creature
def ember():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#b8561f', 3); p.f[:] = .55; p.lay(up(p), '#7e3212', f=.6); p.lay(p.blot(2.4), '#d97a30'); p.lay(p.ball((0, 1.75, -.85), (.42, .85, .6)), '#f2e2c6', f=.85); p.lay(p.ball((.3, 2.72, -1.25), (.36, .24, .6), .3, True), '#f6ead6', f=.35)
        p.lay(p.on('fore', 'hind') * smooth(.95, .5, p.y), '#22130e', f=.25); p.lay(p.on('head') * smooth(-.75, -1.1, p.z), f=.22); p.lay(p.on('ear') * smooth(3.9, 4.3, p.y), '#1f120e', f=.4); p.lay(p.on('ear') * smooth(-.2, -.6, p.n[:, 2]) * p.ball((.58, 3.8, -.45), (.2, .45, .3), .3, True), '#e6c3a0', f=.3)
        t = p.on('tail'); p.lay(t, f=1); p.lay(t * smooth(1.7, 2.4, p.y + p.blot(1.5) * .3), '#ff9c2a', g=.35); p.lay(t * smooth(2.4, 3.0, p.y + p.blot(1.5) * .3), '#ffe27a', g=.8); nosepaint(p, nose); return p.out()
    s = Sculpt('ember', .036, 15000, paint, lump(.012)); bones(s, ('head', 'body', (0, 2.5, -.3)), ('earR', 'head', (.45, 3.45, -.35)), ('foreR', 'body', (.34, 1.5, -.5)), ('hindR', 'body', (.62, .7, .4)))
    s.cone('body', (0, .95, .5), (0, 1.95, -.2), .84, .6, .5); s.ell('body', (0, 1.75, -.4), (.52, .65, .45), .3); s.ell('hindR', (.62, .72, .42), (.42, .64, .72), .3, mirror=True); s.ell('hindR', (.74, .16, -.18), (.21, .15, .42), .15, mirror=True); s.cone('foreR', (.34, 1.55, -.5), (.33, .3, -.68), .27, .16, .22, mirror=True); s.ell('foreR', (.33, .15, -.8), (.2, .15, .28), .12, mirror=True); s.cone('body', (0, 1.9, -.2), (0, 2.75, -.35), .52, .5, .3)
    nose = cuthead(s, 3.05, -.42, .82, .7, .7, .4, .5, (.33, .16), .1); ears(s, (.46, 3.4, -.3), (.74, 4.5, -.2), .37); tail(s, [(0, .6, 1.1), (.9, .5, 1.6), (1.65, 1.0, 1.25), (1.95, 2.0, .95), (1.75, 3.1, .75)], [.28, .42, .56, .5, .06])
    s.eye('head', (.36, 3.1, -1.05), .185, (.5, .06, -1), '#f09a22', '#1c0c04', lid='#2a140c', slit=True, pupil=.55, white='#3a2010'); claws(s, 'foreR', .33, .1, -1.02, .1, .03, .1); claws(s, 'hindR', .74, .1, -.55, .1, .03, .1); return s
@creature
def magma():
    shell = lambda p: smooth(1.15, 1.45, p[..., 1] - .12 * np.abs(p[..., 2] - .3) + .1) * smooth(-1.75, -1.4, p[..., 2])
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#6f5f4c', 5); p.lay(up(p), '#4a3c30'); p.lay(p.blot(2), '#8d7a5c'); p.lay(smooth(-.2, -.7, p.n[:, 1]), '#c0a67c'); k = shell(v) * p.on('body'); p.lay(k, '#2c2523', r=.85, d=1); p.lay(k * p.blot(2.2, -.1, .3), '#54443c'); c = k * cracks(v, 1.15, .1); p.lay(c, '#ff5a10', g=.9, d=0); p.lay(k * cracks(v, 1.15, .045), '#ffc04a', g=1); p.lay(p.ball((0, 3.55, .35), (.5, .36, .5), .25), '#ffb030', g=1, d=0); return p.out(.4)
    def wr(p): k = shell(p); return k * (cracks(p, 1.15, .13) * .13 - .06 * np.abs(noise(p, 1.9)) + .03 * fbm(p, 4, 2)) + (1 - k) * .015 * fbm(p, 3, 2)
    s = Sculpt('magma', .046, 26000, paint, wr); bones(s, ('head', 'body', (0, 1.5, -1.5)), ('jaw', 'head', (0, 1.5, -2.1)), ('foreR', 'body', (1.0, 1.1, -.9)), ('hindR', 'body', (1.0, 1.1, 1.3)))
    s.ell('body', (0, 1.55, .25), (1.55, 1.2, 1.75), .3); s.ell('body', (0, 1.15, .25), (1.72, .3, 1.95), .2); s.cone('body', (0, 2.5, .35), (0, 3.45, .35), 1.05, .5, .5); s.ell('body', (0, 3.62, .35), (.36, .55, .36), .12, cut=True); s.ell('body', (0, .85, .2), (1.3, .5, 1.5), .3)
    for z, b in ((-1.0, 'foreR'), (1.3, 'hindR')): s.cone(b, (1.0, 1.05, z), (1.25, .3, z - .15), .5, .4, .25, mirror=True); s.ell(b, (1.27, .18, z - .25), (.42, .2, .46), .15, mirror=True); claws(s, b, 1.27, .14, z - .66, .24, .08, .16)
    s.cone('head', (0, 1.35, -1.3), (0, 1.8, -2.0), .5, .5, .4); s.ell('head', (0, 2.0, -2.25), (.68, .6, .66), .3); s.cone('head', (0, 1.9, -2.6), (0, 1.78, -2.95), .46, .3, .25, (1.1, .9, 1)); s.cone('jaw', (0, 1.6, -2.2), (0, 1.54, -2.8), .42, .26, .15, (1.1, .6, 1)); smile(s, 'jaw', .42, 1.7, -2.98, .03); s.ell('head', (.1, 1.95, -3.25), (.035, .03, .05), .03, mirror=True, cut=True)
    s.eye('head', (.42, 2.2, -2.65), .2, (.6, .08, -1), '#ff8a1c', '#2a0c04', lid='#5c4c3c', slit=True, open=42); tail(s, [(0, 1.0, 1.9), (0, .8, 2.5), (0, .75, 3.0)], [.35, .22, .05]); return s

# --- water ----------------------------------------------------------------------------------
@creature
def bubble():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#5aa9c8', 7, .12); p.r[:] = .38; p.d[:] = .4; p.lay(up(p, -.1, .8, .5), '#2a6f9c'); p.lay(smooth(.0, -.6, p.n[:, 2]) * p.ball((0, 1.4, -.6), (.7, 1.1, 1), .3), '#94c4c8'); p.lay(p.ball((0, 2.5, -1.0), (.95, .32, .7)), '#a8d4d8'); p.lay(smooth(.3, .42, noise(p.q, 3.4)) * smooth(-.3, .3, p.n[:, 1] + .3), '#78ccd8'); p.lay(p.ball((.62, 2.62, -1.05), .2, .5, True), '#f08fa8')
        p.lay(p.on('ear') * smooth(1.0, 1.35, np.abs(p.x)), '#e0466e', r=.3, g=.08); p.lay(p.on('tail') * smooth(.16, .05, np.abs(p.x)), '#48b8d8', g=.06); return p.out()
    s = Sculpt('bubble', .036, 17000, paint, lump(.008, 2)); bones(s, ('head', 'body', (0, 2.1, -.1)), ('earR', 'head', (.85, 2.9, .1)), ('armR', 'body', (.55, 1.6, -.3)), ('hindR', 'body', (.5, .6, .1)))
    s.cone('body', (0, .85, .25), (0, 1.9, -.05), .74, .55, .4); s.ell('head', (0, 2.8, -.3), (1.18, .74, .92), .35); s.ell('head', (0, 2.62, -.85), (.88, .46, .6), .3); smile(s, 'head', .55, 2.42, -1.42, .024, .02); s.ell('head', (.13, 2.72, -1.46), (.035, .03, .06), .03, mirror=True, cut=True)
    s.cone('armR', (.52, 1.65, -.25), (.98, 1.25, -.75), .2, .13, .2, mirror=True); s.cone('hindR', (.5, .6, .1), (.85, .2, -.35), .36, .17, .25, mirror=True)
    for b, c, d in (('armR', A(.98, 1.25, -.75), A(.1, -.05, -.24)), ('hindR', A(.85, .18, -.38), A(.02, -.08, -.32))):
        for i in range(4): t = (i - 1.5) * .11; s.cone(b, c, c + d + A(t, 0, abs(t) * .5), .09, .05, .05, mirror=True)
    for y, z, l, r in ((3.25, .05, 1.0, .5), (2.85, .15, 1.25, .1), (2.45, .15, 1.0, -.35)):
        a, b = A(.92, y, z), A(.95 + l, y + r + .2, z + .35); s.cone('earR', a, b, .17, .05, .15, mirror=True)
        for i in range(11):
            t = .18 + i * .082; q = a + (b - a) * t; h = .42 * np.sin((1 - t) * 2.2 + .5)
            for sg in (1, -1): s.spike('earR', q, q + A(.16, sg * h, .1), .035, '#d23a62', (.05, 0, .08), n=5, m=4, mirror=True, tip='#ff9ab0', rough=.3, glow=.1)
    tail(s, [(0, .8, .8), (0, .75, 1.5), (.1, 1.0, 2.2), (.25, 1.5, 2.8)], [.42, .3, .2, .06]); s.cone('tail1', (0, 1.0, 1.0), (.2, 1.9, 2.5), .3, .25, .15, (.18, 1, 1)); s.cone('tail1', (0, .7, 1.6), (.2, .8, 2.6), .25, .2, .15, (.18, 1, 1)); s.cone('head', (0, 3.4, -.1), (0, 3.2, .7), .16, .1, .2, (.3, 1, 1))
    s.eye('head', (.66, 2.98, -.95), .25, (.42, .1, -1), '#1f7fa8', '#04121c', lid='#3f8fb0', pupil=.72, iris_r=.95, open=58, white='#1a4a60'); return s
@creature
def octo():
    arms = []
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#d9653f', 9, .2); p.r[:] = .34; p.d[:] = .55; p.lay(up(p, -.2, .8, .6), '#a83a4a'); p.lay(p.blot(1.7, .1, .3), '#f0935a'); p.lay(p.on('arm') * smooth(-.15, -.6, p.n[:, 1]), '#ffd9c0')
        for i in range(26): a, h = i * 2.4, 1 - i / 30; c = A(np.sin(a) * 1.25 * np.sqrt(1 - (h - .2) ** 2 * .8), 2.0 + h * 2.0, .25 + np.cos(a) * 1.25 * np.sqrt(1 - (h - .2) ** 2 * .8)); d = np.linalg.norm(v - c, axis=1); p.lay((smooth(.24, .19, d) - smooth(.13, .09, d)) * (np.cos(a) > -.35 or h > .75), '#2fb8ff', g=.7)
        return p.out(.45)
    s = Sculpt('octo', .046, 26000, paint, lambda p: fbm(p, 2.2, 3) * .035 + np.maximum(noise(p, 5), .35) * -.03); bones(s, ('head', 'body', (0, 1.7, 0)))
    s.ell('head', (0, 3.0, .35), (1.3, 1.35, 1.35), .4); s.ell('head', (0, 2.0, -.1), (.98, .72, .9), .4); s.ell('body', (0, 1.25, 0), (.95, .5, .95), .35); s.ell('head', (.62, 2.3, -.62), (.36, .36, .34), .25, mirror=True); smile(s, 'head', .32, 1.8, -1.02, .025)
    for i in range(8):
        a = (i + .5) * np.pi / 4; o, t = A(np.sin(a), 0, -np.cos(a)), A(np.cos(a), 0, np.sin(a)) * (1 if i % 2 else -1); P = [o * .55 + A(0, 1.05, 0), o * 1.35 + A(0, .42, 0) + t * .1, o * 2.05 + A(0, .24, 0) + t * .35, o * 2.55 + A(0, .4, 0) + t * .8, o * 2.4 + A(0, .85, 0) + t * 1.15, o * 2.1 + A(0, .8, 0) + t * 1.0]; tail(s, P, [.44, .34, .25, .17, .11, .05], .22, name=f'arm{i}_')
        for j in range(1, 4):
            for q in (.2, .6): c = P[j] * (1 - q) + P[j + 1] * q; s.ell(f'arm{i}_{j}', c + A(0, .3 - j * .06, 0) * .75, (.07, .05, .07), .05)
    s.eye('head', (.62, 2.42, -.9), .25, (.42, .05, -1), '#ffd23c', '#2a0e08', lid='#b84a3e', pupil=.6, iris_r=.92, open=46, white='#c08030'); return s
@creature
def crab():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#d8472a', 11, .2); p.r[:] = .3; p.d[:] = .6; p.lay(up(p, 0, .8, .7), '#a82418'); p.lay(p.blot(2.2, .1, .35), '#f07a3a'); p.lay(smooth(-.2, -.7, p.n[:, 1]), '#f6d8b0'); p.lay(smooth(.38, .46, noise(p.q, 5)) * smooth(0, .4, p.n[:, 1]), '#ffe9c8'); p.lay(p.on('claw') * smooth(3.0, 3.35, p.y), '#2a1414'); return p.out(.45)
    s = Sculpt('crab', .046, 25000, paint, lambda p: fbm(p, 2.4, 3) * .045 - np.maximum(noise(p, 4.5) - .3, 0) * .08 * smooth(-.7, -.2, p[..., 2])); bones(s, ('armR', 'body', (1.3, 1.4, -.6)), ('clawR', 'armR', (2.0, 1.75, -1.5)), ('legaR', 'body', (1.3, 1.0, .1)), ('legbR', 'body', (1.2, 1.0, .6)), ('legcR', 'body', (1.1, 1.0, 1.0)))
    s.ell('body', (0, 1.4, .1), (1.75, .78, 1.25), .3); s.ell('body', (0, 1.65, -.2), (1.4, .62, 1.05), .3); s.ell('body', (0, 1.1, -.75), (.95, .5, .6), .25); smile(s, 'body', .4, 1.12, -1.32, .03); s.cone('body', (.42, 2.0, -.75), (.5, 2.6, -.95), .16, .15, .12, mirror=True); s.ell('body', (.5, 2.72, -.95), (.27, .27, .25), .1, mirror=True)
    for i in range(7): t = (i / 6 - .5) * 2; s.spike('body', (t * 1.35, 1.75 - abs(t) * .25, -.75 + abs(t) * .5), (t * 1.75, 1.95 - abs(t) * .25, -1.05 + abs(t) * .35), .11, '#b02a1a', tip='#ffd9a8')
    s.cone('armR', (1.35, 1.35, -.5), (2.1, 1.35, -1.0), .3, .28, .2, mirror=True); s.cone('armR', (2.1, 1.35, -1.0), (1.95, 1.8, -1.6), .28, .3, .15, mirror=True); s.ell('clawR', (2.0, 2.25, -1.8), (.62, .7, .42), .2, mirror=True); s.cone('clawR', (2.4, 2.6, -1.85), (2.0, 3.6, -2.05), .34, .06, .15, (1, 1, .7), mirror=True); s.cone('clawR', (1.62, 2.6, -1.85), (1.68, 3.3, -2.05), .25, .06, .1, (1, 1, .7), mirror=True)
    for i in range(4): s.ell('clawR', (2.12 - i * .035, 2.85 + i * .17, -1.95), (.07, .07, .07), .04, mirror=True)
    for b, z, d in (('legaR', .1, -.35), ('legbR', .55, .15), ('legcR', .95, .65)): k = A(2.2, 1.35, z + d); s.cone(b, (1.2, 1.05, z), k, .22, .17, .15, mirror=True); s.cone(b, k, (2.65, .5, z + d * 1.5), .16, .11, .08, mirror=True); s.cone(b, (2.65, .5, z + d * 1.5), (2.72, .02, z + d * 1.6), .1, .02, .05, mirror=True)
    for i, (x, z, h) in enumerate(((.1, .55, .7), (-.35, .7, .5), (.45, .75, .45), (-.05, .95, .4))): q = s.surf((x, 2.2, z), (x * .3, 1, .2)); s.spike('body', q, q + A(x * .4, h, .1), .16, '#e86a9a', power=.35, tip='#ffd0e0', rough=.5); [s.spike('body', q + A(x * .2, h * .5, .05), q + A(x * .2 + np.sin(j * 2.1 + i) * .3, h * .85, np.cos(j * 2.1 + i) * .3), .07, '#e86a9a', power=.4, tip='#ffd0e0') for j in range(3)]
    s.eye('body', (.5, 2.74, -1.1), .235, (.25, .05, -1), '#2a5fa0', '#060a14', lid='#b8341f', pupil=.66, iris_r=.94, open=48, white='#e8dcc8'); return s
@creature
def snail():
    C = A(0, 2.05, .75)
    def spiral(p): d = p - C; r = np.hypot(d[..., 1], d[..., 2]); return np.log(np.maximum(r, .06)) / .27 - np.arctan2(d[..., 1], -d[..., 2]) / (2 * np.pi)
    shell = lambda p: smooth(1.62, 1.5, np.linalg.norm((p - C) / A(.85, 1, 1), axis=-1)) * smooth(.85, 1.05, p[..., 1])
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#7fb8a0', 13, .15); p.r[:] = .25; p.d[:] = .5; p.lay(up(p), '#4d8f86'); p.lay(p.blot(2.5), '#b4dcb0'); p.lay(smooth(.45, .2, p.y), '#e8e6b8'); k = shell(v) * p.on('body'); t = (spiral(v) % 1); a = np.arctan2(v[:, 1] - C[1], v[:, 2] - C[2])
        rain = np.stack([col(c) for c in ('#e84a5f', '#f0893a', '#f2cf4a', '#57b86a', '#3f8fd0', '#8a5ac8', '#e84a5f')]); i = np.clip(t * 6, 0, 5.99); j = i.astype(int); p.lay(k, rain[j] * (1 - (i - j))[:, None] + rain[j + 1] * (i - j)[:, None], r=.14, d=.12); p.lay(k * smooth(.55, .95, np.sin(a * 26 + fbm(v, 1) * 2)) * .35, '#fff2d8'); return p.out(.45)
    def wr(p): t = spiral(p) % 1; return shell(p) * (.14 * (np.abs(t - .5) * 2) ** 3) + (1 - shell(p)) * (.02 * fbm(p, 4, 2) + .012 * np.abs(noise(p, 6)))
    s = Sculpt('snail', .042, 24000, paint, wr); bones(s, ('head', 'body', (0, 1.2, -1.3)), ('earR', 'head', (.3, 2.4, -1.7)))
    s.ell('body', C, (1.0, 1.5, 1.5), .15); s.ell('body', (0, 1.0, -.1), (.68, .6, 1.0), .3); s.cone('body', (0, .36, -1.2), (0, .3, 1.6), .55, .5, .3, (1.2, .7, 1)); s.cone('body', (0, .3, 1.6), (0, .12, 3.1), .45, .08, .3, (1.2, .6, 1)); s.cone('head', (0, .6, -1.15), (0, 1.85, -1.65), .62, .6, .4); s.ell('head', (0, 1.95, -1.75), (.74, .66, .68), .3); smile(s, 'head', .36, 1.72, -2.38, .026); s.cone('earR', (.32, 2.4, -1.75), (.52, 3.2, -1.95), .17, .13, .15, mirror=True); s.ell('earR', (.53, 3.36, -1.98), (.29, .29, .27), .1, mirror=True); s.cone('head', (.22, 1.6, -2.3), (.38, 1.42, -2.62), .08, .05, .08, mirror=True)
    s.eye('earR', (.54, 3.38, -2.2), .25, (.2, .02, -1), '#3f9f6a', '#04140c', lid='#6aa890', pupil=.66, iris_r=.94, open=54); return s

# --- electric -------------------------------------------------------------------------------
@creature
def zap():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#5d6b8c', 15); p.f[:] = .5; p.lay(up(p), '#2c3552'); p.lay(p.blot(2.6), '#8492b4'); p.lay(p.ball((0, 1.3, -1.25), (.5, .8, .6)), '#e6eaf2', f=.8); p.lay(p.ball((.24, 2.78, -1.95), (.34, .24, .5), .3, True), '#eef1f6', f=.35); p.lay(smooth(-.1, -.7, p.n[:, 1]) * p.on('body'), '#c8d0e0')
        w = np.abs(np.sin(p.z * 2.9 + np.abs((np.abs(p.y + np.abs(p.x) * .3) * 3.2) % 1 - .5) * 1.8)); p.lay(smooth(.2, .1, w) * p.on('body', 'hind', 'fore') * smooth(.7, 1.2, p.y) * smooth(-1.3, -.8, p.z), '#ffd83a', g=.75); p.lay(p.on('head') * smooth(-1.4, -1.8, p.z), f=.2); p.lay(p.ball((0, 3.5, -1.55), (.1, .4, .4)), '#ffd83a', g=.7)
        p.lay(p.on('ear') * smooth(4.0, 4.5, p.y), '#141a2c', f=.75); p.lay(p.on('ear') * smooth(-.2, -.6, p.n[:, 2]) * p.ball((.62, 3.75, -1.1), (.2, .45, .35), .3, True), '#d8c0c8', f=.3); p.lay(p.on('fore', 'hind') * smooth(.5, .3, p.y), '#e6eaf2', f=.3); nosepaint(p, nose, c='#4a2a34'); return p.out()
    s = Sculpt('zap', .038, 16000, paint, lump(.012)); bones(s, *quadbones(1.35, .1, 1.5, .42, 2.3, -.9), ('earR', 'head', (.5, 3.4, -.95))); quad(s, 1.4, .1, .66, 1.5, .42, (.32, .19)); s.cone('body', (0, 1.6, -.6), (0, 2.5, -1.0), .56, .5, .4); nose = cuthead(s, 3.0, -1.1, .84, .72, .7, .42, .32, (.32, .18), .1)
    ears(s, (.5, 3.4, -1.0), (.82, 4.7, -.75), .38); s.cone('earR', (.8, 4.6, -.77), (.9, 5.15, -.65), .06, .01, .05, mirror=True)
    tail(s, [(0, 1.6, .8), (0, 2.2, 1.6), (0, 3.0, 1.75)], [.22, .24, .26])
    for sg, q in ((1, .55), (-1, .55), (.0, 1.0)): a = A(0, 3.0, 1.75); m1 = a + A(sg * .55, .55 * q + .25, .1); m2 = m1 + A(-sg * .12 - .1 * (sg == 0), .28, .05); s.spike('tail1', a, m1 + A(sg * .1, .08, 0), .2, '#ffc21c', flat=.4, side=(0, 0, 1), glow=.7, tip='#fff2a0', power=.4); s.spike('tail1', m2, m2 + A(sg * .75, .85 * q + .3, .1), .2, '#ffd23c', flat=.4, side=(0, 0, 1), glow=.8, tip='#fffbe0', power=.6)
    s.eye('head', (.37, 3.05, -1.75), .2, (.42, .06, -1), '#ffd92e', '#141420', lid='#2a3048', slit=True, pupil=.6, iris_r=.92, white='#2a2c40', glow=.12); claws(s, 'foreR', .43, .1, -1.02, .1, .03, .1); return s
@creature
def bee():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#f0b01c', 17); b = p.on('body', 'tail'); p.f = .75 * np.maximum(b, p.on('head') * .7); w = np.sin(p.z * 4.6 - .9 + fbm(v, 1.2) * .35); p.lay(b * smooth(-.15, .15, w) * smooth(-.2, .1, p.z), '#17110c', f=.6); p.lay(p.ball((0, 2.5, -.55), (.95, .8, .3)), '#fff0c0', f=1); p.lay(p.on('head'), '#2c2016', f=.45); p.lay(p.ball((0, 2.3, -1.65), (.55, .6, .5)), '#f6cc58', f=.25); p.lay(p.on('leg', 'ear'), '#1c1510', r=.35, f=.1); p.lay(p.on('ear') * smooth(3.9, 4.05, p.y), '#fff2a0', g=1, f=0); p.lay(p.ball((.58, 2.1, -1.6), .17, .4, True), '#f08a5a', f=.15); return p.out()
    s = Sculpt('bee', .042, 13000, paint, lump(.012)); bones(s, ('head', 'body', (0, 2.4, -.9)), ('earR', 'head', (.3, 3.0, -1.3)), ('wingR', 'body', (.45, 3.2, -.1)), ('legR', 'body', (.5, 1.7, -.2)))
    s.ell('body', (0, 2.4, -.1), (.98, .95, .85), .3); s.ell('body', (0, 2.3, 1.0), (1.12, 1.05, 1.25), .3); s.spike('body', (0, 2.0, 2.1), (0, 1.85, 2.75), .15, '#e8b83c', tip='#fffbe0', glow=.4); s.ell('head', (0, 2.45, -1.2), (.82, .76, .62), .15); smile(s, 'head', .3, 2.12, -1.78, .024)
    s.cone('earR', (.28, 3.05, -1.35), (.5, 3.7, -1.55), .06, .05, .05, mirror=True); s.cone('earR', (.5, 3.7, -1.55), (.72, 4.05, -1.85), .05, .05, .04, mirror=True); s.ell('earR', (.74, 4.12, -1.9), (.15, .15, .15), .04, mirror=True)
    for z, d in ((-.5, -.3), (.0, .1), (.5, .5)): s.cone('legR', (.5, 1.7, z), (.9, 1.35, z + d), .1, .08, .08, mirror=True); s.cone('legR', (.9, 1.35, z + d), (.8, .85, z + d * 1.4), .08, .05, .05, mirror=True); s.ell('legR', (.8, .82, z + d * 1.4 - .03), (.1, .07, .13), .05, mirror=True)
    s.eye('head', (.46, 2.62, -1.7), .3, (.5, .08, -1), '#5a3a1c', '#080504', lid='#3a2a18', pupil=.8, iris_r=.96, open=62, low=60, white='#1a100a')
    for sg, d in ((1, 'wingR'), (-1, 'wingL')):  # clear wings with veins
        for z0, l, wd, sw, lift in ((-.15, 2.7, .72, .55, .9), (.35, 1.9, .52, 1.1, .6)):
            P, C, I = [], [], []; n, m = 24, 10
            for i in range(n + 1):
                for j in range(m + 1): t, q = i / n, j / m * 2 - 1; w = wd * np.sin(np.pi * t ** .62) ** .7; x = .45 + l * t * np.cos(lift * .7); P.append(A(sg * x, 3.15 + l * t * np.sin(lift * .7) + .1 * np.sin(t * 3), z0 + sw * t + q * w)); vein = max(smooth(.09, .03, abs(q)), smooth(.09, .03, abs(abs(q) - .55) + t * .05), smooth(.86, .95, abs(q)), float(smooth(.12, .04, abs((t * 5 + abs(q)) % 1 - .5)))); C.append(mix(col('#dff4ff'), col('#5a4a30'), np.array(vein * .8)))
            I = np.array([z for i in range(n) for j in range(m) for z in ((i * (m + 1) + j, (i + 1) * (m + 1) + j, i * (m + 1) + j + 1), ((i + 1) * (m + 1) + j, (i + 1) * (m + 1) + j + 1, i * (m + 1) + j + 1))]); w = np.zeros((len(P), len(s.bones))); w[:, s.idx(d)] = 1; s.wingsheets = getattr(s, 'wingsheets', []) + [(P, I, C, d)]
    bake = s.bake
    def later():
        for P, I, C, d in s.wingsheets:
            w = np.zeros((len(P), len(s.bones))); w[:, s.idx(d)] = 1; s.sheet(None, P, I, C, w, .12, aux=1); s.sheet(None, P, I[:, ::-1], C, w, .12, aux=1)
        bake()
    s.bake = later; return s
@creature
def puff():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#b4b2cc', 19); p.f[:] = .85; p.lay(smooth(.5, -.7, p.n[:, 1] + fbm(v, .8) * .5 + (p.y - 2.4) * .25), '#4a4870'); p.lay(up(p, .2, 1), '#e6e4f2'); p.lay(p.ball((0, 2.2, -1.5), (.95, .7, .7), .3), '#8c89ae', f=.2); p.lay(p.ball((.95, 1.95, -1.6), .24, .4, True), '#c87a9c', f=.2); p.lay(p.blot(1.1, .25, .5) * smooth(0, -.6, p.n[:, 1]), '#8a90ff', g=.35); return p.out()
    s = Sculpt('puff', .055, 15000, paint, lambda p: fbm(p, 1.0, 3) * .17); bones(s, ('head', 'body', (0, 2.6, 0)), ('armR', 'body', (1.7, 2.0, 0)), ('legR', 'body', (.55, 1.1, 0)))
    for b, c, r in (('body', (0, 2.2, .1), 1.55), ('body', (-1.2, 1.95, .2), 1.0), ('body', (1.2, 1.95, .2), 1.0), ('head', (-.7, 3.3, .2), .95), ('head', (.8, 3.2, .3), .85), ('head', (0, 3.75, .3), .75), ('body', (0, 1.4, .2), 1.05), ('body', (0, 2.3, 1.1), 1.0)): s.ell(b, c, (r, r * .9, r), .4)
    s.ell('armR', (2.15, 1.75, -.15), (.55, .48, .5), .3, mirror=True); s.ell('body', (0, 2.1, -1.35), (.75, .5, .4), .3); smile(s, 'body', .34, 1.9, -1.72, .03, -.04)
    s.eye('body', (.52, 2.5, -1.4), .3, (.22, 0, -1), '#8ad0ff', '#0c1030', lid='#6a6890', pupil=.6, iris_r=.93, open=18, low=48, glow=.15)
    for x, z in ((.75, .1), (.25, -.35), (.35, .6)):
        a = A(x, .95, z)
        for i in range(2): sg = 1 if i == 0 else -1; b = a + A(.2 * sg, -.42, 0); s.spike('legR', a, b + A(.04 * sg, -.08, 0), .13, '#ffc828', flat=.5, side=(0, 0, 1), glow=.9, tip='#fff3a8', power=.4, mirror=True); a = b + A(-.16 * sg, .05, 0)
    return s

# --- leaf -----------------------------------------------------------------------------------
@creature
def leaf():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#8a7a3e', 21); p.f[:] = .32; p.lay(up(p, -.1, .8), '#4f6a2a', f=.36); p.lay(p.blot(2.4), '#a89a52'); p.lay(smooth(0, -.6, p.n[:, 1]) * p.on('body'), '#f0e8c8'); p.lay(p.ball((0, 2.1, -1.35), (.36, .7, .5)), '#f0e8c8', f=.5); p.lay(p.ball((0, 3.0, -2.2), (.36, .26, .5)), '#f6efd8', f=.18); p.lay(smooth(.42, .5, noise(p.q, 2.5)) * smooth(-.1, .3, p.n[:, 1] + .2) * p.on('body', 'hind') * (p.z > -.7), '#fff8dc'); p.lay(p.on('fore', 'hind') * smooth(.34, .2, p.y), '#2c2014', r=.35, f=0); p.lay(p.on('head') * smooth(-1.6, -2.0, p.z), f=.15); p.lay(p.on('ear'), '#6f9a3c', f=.25); p.lay(p.on('ear') * smooth(-.1, -.5, p.n[:, 2]), '#c8dc88', f=.12); nosepaint(p, nose, .11); return p.out()
    s = Sculpt('leaf', .038, 15000, paint, lump(.01)); bones(s, *quadbones(1.9, .15, 1.45, .32, 2.6, -1.0), ('earR', 'head', (.6, 3.45, -1.0)))
    s.cone('body', (0, 1.95, -.55), (0, 1.9, .85), .55, .56, .5, (.88, 1, 1))
    for b, z, k in (('foreR', -.6, -.02), ('hindR', .9, .22)): s.cone(b, (.32, 1.75, z), (.36, .95, z + k), .28 if k < 0 else .36, .12, .3, mirror=True); s.cone(b, (.36, .95, z + k), (.36, .25, z), .12, .09, .1, mirror=True); s.cone(b, (.36, .24, z), (.36, .1, z - .06), .13, .15, .08, mirror=True)
    s.cone('body', (0, 2.1, -.7), (0, 2.9, -1.1), .4, .32, .35); nose = cuthead(s, 3.35, -1.2, .66, .6, .62, .32, .5, (.29, .16), .1, .06); s.cone('earR', (.55, 3.6, -1.0), (1.35, 3.85, -.75), .22, .04, .15, (1, 1, .45), mirror=True); s.ell('earR', (.95, 3.68, -1.02), (.32, .12, .1), .1, mirror=True, cut=True); tail(s, [(0, 2.1, 1.3), (0, 2.05, 1.65)], [.18, .1])
    def branch(a, d, l, r, k):
        b = a + d * l; s.spike('head', a, b, r, '#6a4a2a', d * .05, power=.35, mirror=True, tip='#8a6a3c', rough=.8)
        if k: [branch(a + d * l * .72, (d + A(*o)) / np.linalg.norm(d + A(*o)), l * .66, r * .68, k - 1) for o in ((.75, .25, -.3), (-.55, .35, .3))]
        else:
            for sg in (1, -1): q = b * A(sg, 1, 1); petals(s, 'head', q, (sg * .3, .6, -.7), 5, .19, .1, '#f07aa8', '#fff0f6', .3); s.spike('head', q, q + A(0, .05, -.06), .05, '#ffd84a', tip='#ffe88a', power=.3)
            s.spike('head', a + d * l * .3, a + d * l * .3 + A(.2, .16, -.1), .1, '#4f8a2c', flat=.2, side=(0, .5, -1), mirror=True, tip='#a8d85a', power=.5)
    branch(A(.28, 3.85, -1.15), A(.42, .9, .1), .75, .1, 2); s.eye('head', (.42, 3.45, -1.75), .19, (.75, .05, -1), '#6a4a1c', '#0c0804', lid='#4a3c1c', pupil=.72, iris_r=.96, open=54, white='#2a1a0c'); return s
@creature
def shroom():
    under = lambda p: smooth(2.72, 2.6, p[..., 1]) * smooth(.72, .9, np.hypot(p[..., 0], p[..., 2])) * smooth(2.1, 2.3, p[..., 1])
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#b89a74', 23, .18); p.r[:] = .6; p.lay(p.blot(2), '#98784f'); cap = smooth(2.45, 2.6, p.y) * smooth(-.35, 0, p.n[:, 1]) + (p.y > 3); p.lay(cap, '#b8283a', r=.22, d=.3); p.lay(cap * up(p, .2, 1, .6), '#e04a3a'); p.lay(cap * smooth(2.95, 2.6, p.y), '#7a1f58'); p.lay(under(v), '#c8a880', d=0)
        for c, r in dots: p.lay(p.ball(c, r * 1.05, .12), '#e8d8a8', g=.08, r=.6, d=.8)
        p.lay(p.ball((.52, 1.65, -.8), .17, .4, True), '#f0a088'); p.lay(p.on('leg'), '#b8946a'); return p.out(.45)
    s = Sculpt('shroom', .044, 24000, paint, lambda p: under(p) * .03 * np.sin(np.arctan2(p[..., 0], p[..., 2]) * 44) + .02 * fbm(p, 2.4, 3)); bones(s, ('head', 'body', (0, 2.3, 0)), ('armR', 'body', (.7, 1.5, -.2)), ('legR', 'body', (.4, .4, 0)))
    s.cone('body', (0, .85, 0), (0, 2.2, 0), .84, .7, .3); s.ell('head', (0, 3.05, 0), (1.95, 1.15, 1.95), .15); s.cuts.append((0, lambda p: np.maximum(S_ell(p, A(0, 2.18, 0), A(1.72, .5, 1.72)), .86 - np.hypot(p[..., 0], p[..., 2])), .1, A(-2, 1, -2), A(2, 3, 2))); s.cone('body', (0, 1.8, 0), (0, 2.7, 0), .7, .75, .2); s.ell('head', (0, 2.62, 0), (1.05, .18, 1.05), .2); smile(s, 'body', .34, 1.48, -.76, .028); dots = []
    for i in range(17): a = i * 2.4; h = 1 - (i + .6) / 21; d = A(np.sin(a) * np.sqrt(1 - h * h), h, -np.cos(a) * np.sqrt(1 - h * h)); q = s.surf((0, 2.9, 0), d); r = .16 + .16 * ((i * 7) % 5) / 5; dots.append((q, r)); s.ell('head', q, (r, r * .7, r), .06)
    s.cone('armR', (.7, 1.45, -.15), (1.2, 1.1, -.5), .17, .15, .15, mirror=True); s.ell('legR', (.42, .25, -.2), (.36, .27, .5), .2, mirror=True); s.eye('body', (.36, 1.85, -.7), .21, (.3, .02, -1), '#5a3a78', '#0c0614', lid='#cdb48e', pupil=.7, iris_r=.95, open=56)
    for x, z in ((1.15, .4), (-1.0, .75)): s.cone('body', (x, 0, z), (x * 1.05, .5, z), .1, .08, .05); s.ell('body', (x * 1.05, .55, z), (.34, .24, .34), .05); dots.append((A(x * 1.05, .75, z), .1))
    return s
@creature
def hedge():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#d8c09a', 25); p.f[:] = .4; p.lay(p.blot(2.2), '#b8966a'); back = smooth(-.55, -.1, p.z + (p.y - 1.4) * .32) * smooth(.55, .9, p.y); p.lay(back, '#4a3a24', f=0); p.lay(p.on('head') * smooth(-1.3, -1.7, p.z), '#a07a50', f=.18); p.lay(p.ball((.45, 1.35, -1.35), .22, .4, True), '#e8a890'); nosepaint(p, nose, .14); return p.out()
    s = Sculpt('hedge', .038, 11000, paint, lump(.012)); bones(s, ('head', 'body', (0, 1.6, -.7)), ('earR', 'head', (.6, 2.2, -.8)), ('foreR', 'body', (.6, .5, -.6)), ('hindR', 'body', (.7, .5, .8)))
    s.ell('body', (0, 1.5, .25), (1.35, 1.3, 1.55), .4); s.ell('head', (0, 1.5, -.95), (.85, .74, .7), .4); s.cone('head', (0, 1.42, -1.35), (0, 1.5, -2.05), .42, .13, .3); s.ell('head', (0, 1.56, -2.18), (.14, .12, .12), .04); nose = A(0, 1.56, -2.18); smile(s, 'head', .26, 1.24, -1.78, .024); s.ell('earR', (.66, 2.1, -.95), (.27, .3, .12), .1, mirror=True); s.ell('earR', (.67, 2.1, -1.07), (.15, .18, .08), .06, mirror=True, cut=True)
    for b, z in (('foreR', -.75), ('hindR', .85)): s.cone(b, (.6, .6, z), (.68, .2, z - .15), .27, .18, .15, mirror=True); s.ell(b, (.7, .12, z - .28), (.2, .12, .28), .1, mirror=True); claws(s, b, .7, .08, z - .5, .1, .03, .12)
    s.eye('head', (.4, 1.75, -1.5), .19, (.6, .12, -1), '#3a2412', '#080402', lid='#8a6a48', pupil=.8, iris_r=.97, open=58, white='#1a0e06'); R = np.random.RandomState(4)
    for i in range(560):
        h = 1 - 2 * (i + .5) / 560; a = i * 2.39996; d = A(np.sin(a) * np.sqrt(1 - h * h), h, np.cos(a) * np.sqrt(1 - h * h)); q = A(0, 1.5, .25) + d * A(1.33, 1.28, 1.52)
        if q[2] + (q[1] - 1.4) * .32 < -.38 or q[1] < .75: continue
        l = .55 + R.rand() * .25; o = d + A(0, .1, .55) + (R.rand(3) - .5) * .35; o /= np.linalg.norm(o); green = R.rand() < .3; s.spike('body', q - d * .06, q + o * l, .05 if not green else .1, '#3c5a24' if green else '#5a4226', d * -.08, n=4 if not green else 5, m=3, flat=.35 if green else 1, tip='#a8cc58' if green else '#f2e2ba', rough=.5)
    for x, y, z in ((.5, 2.7, -.1), (-.55, 2.6, .3), (.1, 2.75, .7), (-.2, 2.8, -.15), (.75, 2.2, .7), (-.95, 2.0, .6)): q = s.surf((x, y, z), (x, y - 1.4, z - .2)) + A(x, y - 1.4, z) * .28; s.cone('body', q, q + A(0, .16, 0), .17, .1, .03); s.berries = getattr(s, 'berries', []) + [q]; petals(s, 'body', q + A(0, .2, 0), (0, 1, 0), 5, .24, .09, '#3f7a26', '#8fc850', .1)
    old = s.paint
    def withberries(v, n, ao, dom, names):
        c, r, d, f, g, b = old(v, n, ao, dom, names)
        for q in s.berries: k = smooth(.36, .3, np.linalg.norm(v - q - A(0, .05, 0), axis=1)); c = mix(c, col('#d01c30') * (1 + .6 * (noise(v, 9) > .45))[:, None], k); r = r * (1 - k) + .25 * k; f = f * (1 - k)
        return c, r, d, f, g, b
    s.paint = withberries; return s
@creature
def frog():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#57a83a', 27, .15); p.r[:] = .28; p.d[:] = .5; p.lay(up(p, -.1, .8, .5), '#2c7a34'); p.lay(p.blot(1.8, .05, .3), '#8fd04a'); p.lay(smooth(-.05, -.5, p.n[:, 1]) + p.ball((0, 1.1, -1.3), (.9, .6, .6)), '#f4ecb0'); p.lay(smooth(.3, .4, noise(p.q, 2.3)) * smooth(-.1, .3, p.n[:, 1]), '#174a34'); toe = p.on('fore', 'hind') * smooth(.3, .1, p.y); p.lay(toe, '#ff9a3a'); p.lay(p.ball((.85, 1.55, -1.25), .18, .4, True), '#f0907a'); return p.out(.45)
    s = Sculpt('frog', .042, 21000, paint, lambda p: .02 * fbm(p, 3, 3) - .025 * np.maximum(noise(p, 6) - .3, 0)); bones(s, ('head', 'body', (0, 1.6, -.6)), ('foreR', 'body', (.8, 1.0, -.8)), ('hindR', 'body', (1.0, .9, .6)))
    s.cone('body', (0, 1.25, -.5), (0, 1.0, .9), 1.0, .72, .5, (1.1, .95, 1)); s.ell('head', (0, 1.75, -.85), (1.22, .72, .9), .4); s.ell('head', (0, 1.4, -1.05), (1.05, .5, .72), .3); smile(s, 'head', .82, 1.48, -1.78, .028, .03); s.ell('head', (.16, 1.95, -1.7), (.035, .03, .05), .03, mirror=True, cut=True); s.ell('head', (.66, 2.32, -.98), (.42, .42, .42), .2, mirror=True)
    s.cone('foreR', (.75, 1.0, -.7), (1.15, .6, -.95), .28, .2, .25, mirror=True); s.cone('foreR', (1.15, .6, -.95), (1.0, .15, -1.35), .19, .13, .12, mirror=True); s.cone('hindR', (.75, .9, .75), (1.55, .95, -.05), .46, .34, .3, mirror=True); s.cone('hindR', (1.55, .95, -.05), (1.35, .2, .55), .32, .17, .18, mirror=True); s.cone('hindR', (1.35, .18, .5), (1.6, .12, -.4), .16, .14, .1, mirror=True)
    for b, c, l in (('foreR', A(1.0, .12, -1.38), .36), ('hindR', A(1.62, .1, -.45), .48)):
        for i in range(4): t = (i - 1.5) * .42; e = c + A(np.sin(t) * l, 0, -np.cos(t) * l); s.cone(b, c, e, .09, .06, .06, mirror=True); s.ell(b, e, (.1, .07, .1), .04, mirror=True)
    s.eye('head', (.68, 2.38, -1.25), .32, (.4, .06, -1), '#ffb01c', '#1a0c04', lid='#3c8a34', pupil=.62, iris_r=.94, open=56, white='#5a3a10'); top = s.surf((0, 2.4, -.62), (0, 1, .1)) + A(0, .14, 0); petals(s, 'head', top, (0, 1, .1), 9, .9, .28, '#e0609c', '#ffd8ea', .62); petals(s, 'head', top + A(0, .06, 0), (0, 1, .1), 8, .66, .22, '#e87ab0', '#fff0f8', 1.0, .3); petals(s, 'head', top + A(0, .1, 0), (0, 1, .1), 7, .3, .06, '#ffc93a', '#fff0a0', 1.1, .1, .2); petals(s, 'head', top - A(0, .05, 0), (0, 1, .1), 6, 1.0, .34, '#2f7a34', '#8fd05a', -.02, .2); return s

# --- ice ------------------------------------------------------------------------------------
@creature
def yeti():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#c4d2e0', 29, .12); p.f[:] = 1; p.lay(smooth(.2, -.7, p.n[:, 1]), '#86a4c0'); p.lay(p.blot(1.6, .1, .4), '#a8c0d6'); face = p.ball((0, 2.75, -1.05), (.68, .52, .55), .16); p.lay(face, '#5f8fb8', f=.0, r=.5); p.lay(face * p.ball((0, 2.5, -1.25), (.42, .26, .5), .3), '#8fb8d8'); p.lay(p.ball((0, 1.5, -.95), (.55, .7, .4), .3), '#d0e2f0', f=.7); h = np.maximum(p.ball((1.46, .82, -.66), (.52, .44, .52), .12, True), p.ball((.5, .1, -.6), (.5, .16, .5), .2, True)); p.lay(h, '#5f8fb8', f=0, r=.5); return p.out()
    s = Sculpt('yeti', .044, 16000, paint, lump(.02)); bones(s, ('head', 'body', (0, 2.3, -.1)), ('armR', 'body', (.85, 2.0, -.05)), ('legR', 'body', (.5, .8, 0)))
    s.ell('body', (0, 1.45, .1), (1.1, 1.1, .95), .4); s.ell('head', (0, 2.8, -.2), (1.0, .88, .85), .4); s.ell('head', (0, 2.72, -.8), (.7, .52, .38), .2); s.ell('head', (0, 2.5, -1.08), (.36, .22, .24), .15); s.ell('head', (0, 2.68, -1.28), (.13, .09, .1), .05); smile(s, 'head', .28, 2.38, -1.26, .024); s.spike('head', (.13, 2.41, -1.27), (.14, 2.31, -1.31), .035, '#f4efe0', mirror=True)
    s.cone('armR', (.85, 2.0, -.05), (1.4, 1.2, -.4), .42, .36, .35, mirror=True); s.ell('armR', (1.45, .95, -.55), (.32, .3, .34), .15, mirror=True); s.cone('legR', (.5, .85, 0), (.52, .3, -.1), .5, .42, .3, mirror=True); s.ell('legR', (.52, .16, -.4), (.42, .18, .5), .15, mirror=True); claws(s, 'legR', .52, .12, -.85, .22, .06, .12, '#2a3a4a')
    for i in range(3): t = (i - 1) * .16; s.cone('armR', (1.45 + t, .85, -.75), (1.46 + t, .66, -.92), .09, .07, .05, mirror=True)
    s.spike('head', (.55, 3.45, -.3), (.95, 4.2, -.35), .2, '#7fc8ee', (.2, 0, 0), n=10, m=10, mirror=True, tip='#f4fdff', rough=.08, glow=.05); s.eye('head', (.34, 2.88, -1.15), .2, (.25, .04, -1), '#2f9fe0', '#04101c', lid='#4a789e', pupil=.62, iris_r=.94, open=52, glow=.08); return s
@creature
def penguin():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#8f9bab', 31, .12); p.f[:] = .6; p.lay(p.blot(1.5), '#6f7c90'); p.lay(smooth(.2, -.5, p.n[:, 2]) * p.ball((0, 1.5, -.7), (.85, 1.2, .8), .25), '#eef3f6', f=.7); p.lay(p.on('head'), '#171c26', f=.35); m = p.ball((.42, 3.0, -.62), (.42, .42, .5), .12, True); p.lay(m, '#f8fafc', f=.35); p.lay(p.ball((.42, 2.45, -.5), (.4, .16, .5), .3, True), '#ffc85a', f=.35); p.lay(p.on('wing'), '#4a5668', f=.25); beak = p.ball((0, 2.86, -1.15), (.22, .16, .34), .12); p.lay(beak, '#2a2a30', f=0, r=.25, d=.1); p.lay(beak * smooth(2.84, 2.8, p.y), '#f08a3a'); p.lay(smooth(.26, .18, p.y) * (p.z < 0), '#2a2c34', f=0, r=.45); return p.out()
    s = Sculpt('penguin', .038, 13000, paint, lump(.01)); bones(s, ('head', 'body', (0, 2.4, -.05)), ('wingR', 'body', (.85, 2.1, 0)), ('legR', 'body', (.4, .4, 0)))
    s.ell('body', (0, 1.4, .08), (1.08, 1.25, .98), .4); s.ell('body', (0, 1.95, 0), (.88, .8, .8), .4); s.ell('head', (0, 2.98, -.1), (.8, .72, .74), .3); s.cone('head', (0, 2.88, -.75), (0, 2.82, -1.32), .18, .05, .1, (1.1, .8, 1)); s.ell('head', (0, 2.845, -1.2), (.4, .012, .3), .02, cut=True); s.cone('wingR', (.9, 2.1, 0), (1.55, 1.0, -.15), .26, .14, .2, (1, 1, .5), mirror=True); s.cone('body', (0, .6, .8), (0, .3, 1.3), .3, .08, .25)
    s.ell('legR', (.42, .12, -.5), (.32, .13, .48), .12, mirror=True); claws(s, 'legR', .42, .1, -.92, .2, .06, .14, '#1a1a20'); s.eye('head', (.36, 3.05, -.75), .16, (.45, .03, -1), '#3a2a1c', '#050304', lid='#1c222c', pupil=.8, iris_r=.97, open=56, white='#1a120c')
    for i, (x, z, h, t) in enumerate(((0, -.3, .85, 0), (.24, -.2, .62, .3), (-.24, -.2, .62, -.3), (.1, .1, .6, .1), (-.12, .1, .7, -.15), (.42, 0, .4, .6), (-.42, 0, .4, -.6))): crystal(s, 'head', (x, 3.5 - abs(x) * .3, z), (t, 1, .25), h, .11 + h * .06, '#4ab0f0', '#a8dcf8', .35)
    return s

# --- stone ----------------------------------------------------------------------------------
@creature
def rock():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#a89c8c', 33, .4); p.r[:] = .9; p.d[:] = 1; p.lay(p.blot(1.2, -.2, .4), '#756a60'); p.lay(p.on('wing', 'tail'), '#8a6a58'); p.lay(cracks(v, 1.4, .06) * (1 - p.on('comb')), '#3c342e'); p.lay(smooth(.4, .85, p.n[:, 1] + fbm(v, 1.8) * .6) * .85, '#6f8f34', r=.95); p.lay(p.on('comb'), '#c0301f', r=.4, d=.5); p.lay(p.on('leg') * smooth(.9, .7, p.y), '#c89a4a'); return p.out(.35)
    def crag(p): return fbm(p, .9, 3) * .12 + .09 * cracks(p, 1.4, .13) + np.abs(noise(p, 3.0)) * .06
    s = Sculpt('rock', .046, 32000, paint, crag); bones(s, ('head', 'body', (0, 3.2, -.9)), ('comb', 'head', (0, 4.5, -.9)), ('wingR', 'body', (1.25, 2.5, 0)), ('legR', 'body', (.6, 1.0, 0)), ('tail0', 'body', (0, 2.4, 1.2)))
    s.ell('body', (0, 2.0, .1), (1.35, 1.3, 1.55), .3); s.cone('body', (0, 2.5, -.7), (0, 3.6, -.95), .98, .68, .3); s.ell('head', (0, 4.0, -1.0), (.76, .72, .78), .2)
    for i in range(3): s.ell('wingR', (1.36 + i * .06, 2.35 - i * .32, .15 + i * .35), (.26, .55 - i * .06, .95 - i * .12), .08, mirror=True)
    for z, h in ((-1.6, .3), (-1.2, .5), (-.75, .58), (-.3, .46), (.05, .3)): s.ell('comb', (0, 4.72 - abs(z + .75) * .15, z), (.15, h, .24), .07)
    s.ell('comb', (.14, 3.3, -1.72), (.14, .34, .14), .06, mirror=True)
    for x, y, z in ((0, 4.5, 2.5), (.45, 4.2, 2.75), (-.45, 4.2, 2.75), (.8, 3.6, 2.8), (-.8, 3.6, 2.8), (0, 3.4, 3.0)): s.cone('tail0', (x * .4, 2.4, 1.1), (x, y, z), .4, .26, .1, (.5, 1, 1))
    s.cone('legR', (.62, 1.2, 0), (.66, .3, .05), .32, .19, .2, mirror=True)
    for x in (-.32, 0, .32): s.cone('legR', (.66, .2, 0), (.66 + x, .12, -.7), .15, .11, .08, mirror=True); s.spike('legR', (.66 + x, .13, -.76), (.66 + x * 1.1, .05, -1.0), .08, '#3a342e', mirror=True)
    s.spike('head', (0, 4.0, -1.6), (0, 3.72, -2.5), .32, '#c07a1c', (0, .16, 0), n=16, m=12, rough=.3, tip='#ffd070', power=.55); s.eye('head', (.42, 4.2, -1.6), .22, (.55, 0, -1), '#f0901c', '#1a0804', lid='#8a7e70', pupil=.5, iris_r=.92, open=42); return s
@creature
def geode():
    band = lambda p: smooth(1.0, 1.35, p[..., 1] + np.abs(p[..., 0]) * -.05) * smooth(-1.15, -.95, p[..., 2])
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#b09a86', 35, .25); p.r[:] = .75; p.lay(p.blot(2), '#94806c'); k = band(v) * p.on('body'); p.lay(k, '#6a6470', r=.6, d=1); p.lay(k * p.blot(1.4, 0, .3), '#8a8494'); g = k * smooth(.75, .95, np.abs(np.sin(p.z * 5.2))); p.lay(g, '#a05ae0', g=.45, d=0, r=.2); p.lay(p.ball((0, 1.2, -2.35), (.14, .12, .12), .2), '#c87a7a', r=.25); p.lay(p.on('ear') * smooth(-.1, -.5, p.n[:, 2]), '#e0a8a0'); p.lay(p.ball((.42, 1.15, -1.65), .16, .4, True), '#e0a090'); return p.out(.42)
    def wr(p): k = band(p); return k * (.07 * smooth(.7, 1, np.abs(np.sin(p[..., 2] * 5.2))) + .02 * np.abs(noise(p, 5))) + .015 * fbm(p, 2.5, 3)
    s = Sculpt('geode', .042, 24000, paint, wr); bones(s, ('head', 'body', (0, 1.4, -1.0)), ('earR', 'head', (.4, 2.0, -1.2)), ('foreR', 'body', (.7, .7, -.7)), ('hindR', 'body', (.8, .7, .9)))
    s.ell('body', (0, 1.45, .25), (1.35, 1.25, 1.6), .3); s.ell('body', (0, 1.0, .15), (1.1, .7, 1.3), .3); s.ell('head', (0, 1.5, -1.3), (.68, .6, .62), .3); s.cone('head', (0, 1.38, -1.65), (0, 1.2, -2.25), .36, .15, .25); s.ell('head', (0, 1.2, -2.35), (.13, .1, .1), .05); smile(s, 'head', .22, 1.0, -2.05, .02); s.cone('earR', (.38, 1.95, -1.25), (.72, 2.6, -1.1), .24, .17, .12, (1, 1, .45), mirror=True); s.ell('earR', (.55, 2.42, -1.28), (.13, .32, .09), .08, mirror=True, cut=True)
    for b, z in (('foreR', -.75), ('hindR', .95)): s.cone(b, (.75, .8, z), (.85, .25, z - .15), .34, .24, .2, mirror=True); s.ell(b, (.87, .15, z - .3), (.26, .15, .34), .12, mirror=True); claws(s, b, .87, .1, z - .58, .14, .05, .16)
    tail(s, [(0, 1.0, 1.6), (0, .7, 2.3), (.2, .6, 3.0)], [.36, .24, .05]); s.eye('head', (.36, 1.68, -1.8), .18, (.6, .1, -1), '#9a5ae0', '#10061c', lid='#8c7864', pupil=.62, iris_r=.95, open=54); R = np.random.RandomState(8)
    for i in range(26):
        h, a = .97 - i * .024, i * 2.4; d = A(np.sin(a) * np.sqrt(1 - h * h), h, np.cos(a) * np.sqrt(1 - h * h) * 1.1); q = s.surf((0, 1.45, .3), d); l = .5 + 1.0 * h ** 3 * (.5 + R.rand() * .6); crystal(s, 'body', q - d * .08, d + (R.rand(3) - .5) * .5, l, .1 + l * .11, *(('#7a2ae0', '#c890ff') if i % 3 else ('#d83aa8', '#ff9ae0')), .5)
    return s
@creature
def trike():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#b8834a', 37, .25); p.r[:] = .62; p.d[:] = 1; p.lay(up(p, 0, .8, .4), '#8a4a26', b=.6); p.lay(p.blot(1.8), '#c89a5a'); p.lay(smooth(-.1, -.65, p.n[:, 1]), '#ead2a0', b=.2); fr = p.on('ear'); rad = np.hypot(p.x, p.y - 2.5); p.lay(fr * smooth(-.1, -.5, p.n[:, 2]), '#e07a3a'); p.lay(fr * smooth(.6, .9, np.sin(np.arctan2(p.x, p.y - 2.5) * 9)) * smooth(.8, 1.0, rad) * smooth(1.75, 1.5, rad), '#2f7f8a'); beak = p.ball((0, 1.75, -2.75), (.24, .34, .3), .15); p.lay(beak, '#4a4038', r=.3, d=.2); p.lay(p.ball((.52, 1.8, -1.95), .18, .4, True), '#e8967a'); return p.out(.42)
    s = Sculpt('trike', .042, 27000, paint, lambda p: .025 * fbm(p, 2.2, 3) + .02 * cracks(p, 1.8, .12)); bones(s, *quadbones(1.3, .4, 1.5, .62, 1.8, -.7), ('ear', 'head', (0, 2.2, -1.0))); quad(s, 1.35, .4, .92, 1.5, .62, (.42, .34), (.36, .18, .4)); s.cone('body', (0, 1.5, -.5), (0, 1.9, -1.0), .7, .6, .4)
    s.ell('head', (0, 2.05, -1.55), (.76, .68, .72), .3); s.cone('head', (0, 1.92, -2.0), (0, 1.75, -2.65), .48, .22, .25, (1, 1.05, 1)); s.cone('head', (0, 1.72, -2.7), (0, 1.5, -2.88), .16, .06, .1); smile(s, 'head', .32, 1.5, -2.5, .022, .02); s.ell('head', (.42, 1.75, -1.85), (.36, .3, .34), .25, mirror=True)
    s.ell('ear', (0, 2.62, -.92), (1.62, 1.42, .2), .15); s.ell('ear', (0, 2.62, -1.12), (1.3, 1.1, .12), .1, cut=True); s.ell('ear', (0, 1.2, -.9), (2, .55, .7), .1, cut=True)
    for i in range(11): a = (i - 5) * .33; d = A(np.sin(a), np.cos(a) * .9, .05); q = A(0, 2.62, -.92) + d * A(1.55, 1.5, 1); s.spike('ear', q, q + d * .3, .14, '#d8c090', tip='#fff6e0', rough=.5)
    s.spike('head', (.4, 2.6, -1.85), (.72, 3.5, -2.65), .17, '#6a5a48', (0, -.15, .1), n=12, m=10, mirror=True, tip='#fff4dc'); s.spike('head', (0, 2.15, -2.4), (0, 2.6, -2.85), .13, '#6a5a48', tip='#fff4dc'); tail(s, [(0, 1.35, 1.8), (0, 1.1, 2.5), (0, 1.05, 3.1)], [.5, .28, .05])
    for b, z in (('foreR', -.42), ('hindR', 1.15)): claws(s, b, .64, .13, z - .42, .2, .085, .12, '#4a4038')
    s.eye('head', (.5, 2.25, -2.05), .21, (.7, .08, -1), '#4aa86a', '#06140a', lid='#9a6236', pupil=.62, iris_r=.94, open=52); return s

# --- star -----------------------------------------------------------------------------------
@creature
def owl():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#2c3672', 39, .2); p.f[:] = .42; p.lay(p.blot(1.8), '#46509c'); p.lay(up(p, .1, .9), '#161c48'); sc = np.sin(p.y * 9 + np.abs(np.sin(np.arctan2(p.x, p.z) * 9)) * 2.2); belly = smooth(.1, -.4, p.n[:, 2]) * p.ball((0, 1.5, -.7), (.8, 1.1, .8), .25); p.lay(belly, '#d8d4f0'); p.lay(belly * smooth(.4, .8, sc), '#6a68b0'); p.lay((1 - belly) * p.on('body', 'wing') * smooth(.7, .95, sc), '#7a86d8'); d = p.ball((.4, 2.95, -.85), (.52, .56, .6), .1, True); p.lay(d, '#e8e2fa', f=.22); p.lay(p.ball((.4, 2.95, -.85), (.6, .65, .65), .05, True) * (1 - d), '#0e1236'); p.lay(smooth(.58, .62, noise(p.q, 7)) * (1 - belly) * (1 - d) * smooth(-.3, 0, p.n[:, 2] + .2), '#ffe9a0', g=1, f=.42); p.lay(p.ball((0, 3.55, -.85), (.12, .2, .3), .15), '#ffe9a0', g=1); p.lay(smooth(.34, .22, p.y) * (p.z < .2), '#c8903a', f=0); return p.out()
    s = Sculpt('owl', .04, 14000, paint, lump(.012)); bones(s, ('head', 'body', (0, 2.3, 0)), ('earR', 'head', (.5, 3.6, -.2)), ('wingR', 'body', (.9, 2.2, .1)), ('legR', 'body', (.4, .4, 0)), ('tail0', 'body', (0, .8, .8)))
    s.ell('body', (0, 1.45, .08), (1.08, 1.3, .98), .4); s.ell('head', (0, 2.95, -.1), (1.08, .82, .84), .35); s.ell('head', (.4, 2.95, -.72), (.45, .48, .2), .15, mirror=True); s.cone('earR', (.55, 3.45, -.25), (.95, 4.25, -.15), .24, .03, .2, (1, 1, .5), mirror=True); s.cone('wingR', (.92, 2.2, .1), (1.22, .8, .45), .4, .14, .2, (.55, 1, 1.3), mirror=True); s.cone('tail0', (0, .9, .7), (0, .3, 1.6), .42, .22, .3, (1, .5, 1))
    s.spike('head', (0, 2.88, -.92), (0, 2.6, -1.22), .13, '#c88a2a', (0, .08, -.08), n=12, m=8, tip='#ffe0a0', power=.6)
    for x in (-.17, 0, .17): s.cone('legR', (.42, .2, -.35), (.42 + x, .1, -.78), .11, .08, .06, mirror=True); s.spike('legR', (.42 + x, .1, -.82), (.42 + x, .03, -1.02), .055, '#1a1a24', mirror=True)
    s.eye('head', (.4, 2.98, -1.0), .33, (.16, .02, -1), '#ffc21c', '#120a04', lid='#5a5c9c', pupil=.5, iris_r=.95, open=50, white='#2a1a08', glow=.14); return s
@creature
def unicorn():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#d8d0de', 41, .08); p.f[:] = .1; p.lay(up(p, .2, 1), '#eee8f2'); p.lay(smooth(0, -.7, p.n[:, 1]), '#d8c8e0'); p.lay(p.ball((0, 2.85, -2.3), (.4, .32, .42)), '#e8b0c0', f=.06); h = p.on('fore', 'hind') * smooth(.42, .36, p.y); p.lay(h, '#e8b84a', r=.22, d=0, f=0); p.lay(p.on('ear') * smooth(-.1, -.5, p.n[:, 2]), '#f0b0c0'); m = p.on('mane', 'tail'); t = np.clip((p.y - .6) / 3.7 + fbm(v, .9) * .22, 0, .999) * 4; R = np.stack([col(c) for c in ('#58c8f0', '#8a78f0', '#e070d8', '#ff8ab0', '#ffc870')]); i = t.astype(int); p.lay(m, R[i] * (1 - (t - i))[:, None] + R[np.minimum(i + 1, 4)] * (t - i)[:, None], f=1); p.lay(smooth(.5, .56, noise(p.q, 4)) * p.on('hind', 'body') * (p.z > .6) * (p.y > 1.6), '#ffd070', g=.7); return p.out(.55)
    s = Sculpt('unicorn', .038, 17000, paint, lump(.008)); bones(s, *quadbones(1.95, .2, 1.5, .36, 2.5, -.9), ('mane0', 'body', (0, 2.8, -.6)), ('mane1', 'head', (0, 3.9, -1.0)), ('earR', 'head', (.3, 3.85, -1.05)))
    s.cone('body', (0, 1.95, -.45), (0, 1.95, .95), .62, .62, .5, (.92, 1, 1)); s.cone('body', (0, 2.2, -.65), (0, 3.1, -1.05), .46, .36, .4)
    for b, z, k in (('foreR', -.55, -.02), ('hindR', 1.0, .2)): s.cone(b, (.36, 1.75, z), (.38, 1.0, z + k), .32 if k < 0 else .42, .15, .3, mirror=True); s.cone(b, (.38, 1.0, z + k), (.38, .4, z), .15, .125, .1, mirror=True); s.cone(b, (.38, .34, z), (.38, .12, z - .03), .15, .2, .04, mirror=True)
    s.ell('head', (0, 3.4, -1.3), (.62, .6, .64), .35); s.cone('head', (0, 3.2, -1.65), (0, 2.92, -2.2), .42, .28, .3); s.ell('head', (0, 2.86, -2.3), (.31, .26, .28), .15); s.ell('head', (.13, 2.95, -2.54), (.04, .05, .06), .04, mirror=True, cut=True); smile(s, 'head', .22, 2.7, -2.5, .02); s.cone('earR', (.32, 3.85, -1.1), (.45, 4.4, -1.05), .15, .02, .1, (1, 1, .5), mirror=True)
    for i in range(8): t = i / 7; s.ell('mane0', (.34 + .16 * np.sin(i * 1.7), 3.75 - t * 2.0, -.78 + t * .5), (.36, .4, .3), .25); s.ell('mane0', (-.24, 3.75 - t * 1.7, -.7 + t * .5), (.3, .36, .28), .25)
    s.cone('mane1', (0, 4.05, -.95), (.25, 4.0, -1.75), .32, .14, .2); s.cone('mane1', (.25, 4.0, -1.7), (.42, 3.72, -1.95), .16, .04, .15); s.cone('mane1', (0, 3.95, -.9), (.1, 3.4, -.65), .26, .25, .2); tail(s, [(0, 2.2, 1.45), (0, 2.35, 1.95), (.1, 1.6, 2.5), (.15, .5, 2.6)], [.16, .32, .46, .12])
    H, D = A(0, 3.95, -1.6), A(0, .82, -.5); D = D / np.linalg.norm(D)
    P, C, I, n, m = [], [], [], 20, 40; u = A(1, 0, 0); w = np.cross(D, u)
    for i in range(m + 1):
        for j in range(n): t = i / m; an = j / n * 6.283; r = .15 * (1 - t) ** .85 * (1 + .16 * np.cos(an - t * 30)); P.append(H + D * 1.25 * t + (u * np.cos(an) + w * np.sin(an)) * r); C.append(mix(col('#e8a83a'), col('#fff6d8'), np.array(t)))
    I = [q for i in range(m) for j in range(n) for q in ((i * n + j, i * n + (j + 1) % n, (i + 1) * n + j), ((i + 1) * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n))]; s._add('head', P, I, C, .18, glow=.3); s.eye('head', (.42, 3.45, -1.85), .2, (.85, .05, -1), '#7a5ae0', '#0c0620', lid='#d8c4d4', pupil=.62, iris_r=.95, open=52); return s
@creature
def bunny():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#b8acd0', 43, .12); p.f[:] = .7; p.lay(up(p), '#8a7cb0'); p.lay(p.blot(2), '#d8cee8'); p.lay(p.ball((0, 1.1, -1.0), (.6, .7, .6)), '#fbf6ff', f=.95); p.lay(p.ball((.18, 1.95, -1.5), (.34, .24, .4), .3, True), '#fbf6ff', f=.35); p.lay(p.on('ear') * smooth(.1, -.5, p.n[:, 2] - np.abs(p.n[:, 0]) * .3), '#f0bcd0', f=.25); p.lay(p.on('ear') * smooth(1.2, .8, p.y), '#6a5c98'); p.lay(p.on('tail'), '#ffffff', f=1); d = np.hypot(p.x, (p.y - 2.58) * 1.25); p.lay(smooth(.2, .15, d) * (p.z < -1.0), '#fff2a8', g=1, f=.22); nosepaint(p, nose, .1, '#e07a98'); return p.out()
    s = Sculpt('bunny', .038, 15000, paint, lump(.012)); bones(s, ('head', 'body', (0, 1.7, -.4)), ('earR', 'head', (.55, 2.75, -.5)), ('foreR', 'body', (.35, .8, -.8)), ('hindR', 'body', (.75, .7, .5)), ('tail0', 'body', (0, .8, 1.4)))
    s.ell('body', (0, 1.05, .35), (1.05, 1.0, 1.15), .4); s.ell('body', (0, 1.15, -.5), (.75, .82, .65), .4); s.ell('hindR', (.78, .75, .55), (.5, .68, .8), .3, mirror=True); s.ell('hindR', (.88, .16, -.05), (.24, .17, .6), .15, mirror=True); s.cone('foreR', (.35, .85, -.8), (.36, .25, -1.0), .24, .18, .2, mirror=True); s.ell('foreR', (.36, .15, -1.1), (.2, .15, .28), .1, mirror=True)
    nose = cuthead(s, 2.15, -.75, .88, .76, .76, .46, .1, (.34, .24), .09, .02); s.cone('earR', (.55, 2.62, -.5), (1.08, 2.62, -.5), .24, .28, .2, (1, 1, .6), mirror=True); s.cone('earR', (1.08, 2.55, -.5), (1.32, .95, -.75), .28, .27, .2, (1, 1, .45), mirror=True); s.ell('tail0', (0, .8, 1.6), (.36, .36, .36), .1); s.eye('head', (.45, 2.25, -1.3), .22, (.6, .05, -1), '#5a6ae8', '#0a0a24', lid='#8a7cb0', pupil=.62, iris_r=.95, open=54); return s

# --- the big ones ---------------------------------------------------------------------------
@creature
def dragon():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#8c2230', 45, .28); p.r[:] = .5; p.d[:] = 1; p.lay(up(p, -.1, .7, .4), '#3f1020', b=.9); p.lay(p.blot(1.6, .1, .4), '#b8402c'); front = p.on('body', 'neck') * smooth(.0, -.45, p.n[:, 2]) * smooth(1.0, .7, np.abs(p.x)) * smooth(.4, .8, p.y); front = np.maximum(front, p.on('jaw', 'tail') * smooth(-.2, -.6, p.n[:, 1])); p.lay(front, '#e0b468', b=1, r=.45); p.lay(front * smooth(-.2, -.8, np.sin(p.y * 10)), '#8a5a2c'); p.lay(p.on('head') * p.ball((0, 5.35, -2.0), (.5, .35, 1.0)), '#e0662c'); p.lay(p.ball((0, 4.72, -1.85), (.55, .1, .9), .25) * p.on('head', 'jaw'), '#6a1c24', r=.25, d=0); p.lay(p.on('wing'), '#5a1826'); return p.out(.38)
    s = Sculpt('dragon', .05, 52000, paint, lambda p: .03 * fbm(p, 1.8, 3) + smooth(-.3, -.7, p[..., 2]) * smooth(.9, .6, np.abs(p[..., 0])) * smooth(4.2, 3.9, p[..., 1]) * .05 * smooth(-.6, -1, np.sin(p[..., 1] * 10))); bones(s, ('neck', 'body', (0, 3.3, .1)), ('head', 'neck', (0, 4.7, -.7)), ('jaw', 'head', (0, 4.65, -1.0)), ('armR', 'body', (1.1, 3.0, -.3)), ('legR', 'body', (1.0, 1.4, .1)), ('wingR', 'body', (.7, 3.4, .9)))
    s.ell('body', (0, 2.3, .05), (1.3, 1.5, 1.2), .5); s.ell('body', (0, 1.55, 0), (1.35, 1.15, 1.25), .5); s.ell('body', (.55, 3.0, -.35), (.62, .7, .7), .4, mirror=True); s.cone('neck', (0, 3.1, .1), (0, 4.6, -.55), .85, .56, .6); s.ell('head', (0, 5.0, -.85), (.76, .66, .75), .3); s.cone('head', (0, 5.0, -1.3), (0, 4.88, -2.45), .54, .34, .35, (1.05, .8, 1)); s.ell('head', (0, 5.05, -2.5), (.36, .2, .28), .15); s.ell('head', (.18, 5.1, -2.72), (.07, .06, .1), .05, mirror=True, cut=True); s.cone('head', (.42, 5.42, -1.0), (.5, 5.36, -1.65), .16, .1, .2, mirror=True); s.ell('head', (.6, 4.8, -.95), (.3, .34, .45), .25, mirror=True)
    s.cone('jaw', (0, 4.52, -1.0), (0, 4.45, -2.3), .42, .26, .2, (1.1, .6, 1)); s.ell('jaw', (0, 4.7, -2.1), (.9, .045, 1.05), .05, cut=True)
    for i in range(5): z = -1.75 - i * .19; x = .42 - i * .045; s.spike('head', (x, 4.72, z), (x, 4.72 - (.2 if i in (1, 4) else .1), z - .02), .05, '#e8dcc0', mirror=True)
    s.cone('armR', (1.05, 2.95, -.3), (1.6, 2.2, -.7), .42, .3, .35, mirror=True); s.cone('armR', (1.6, 2.2, -.7), (1.4, 2.05, -1.4), .28, .22, .2, mirror=True); s.ell('armR', (1.4, 2.0, -1.5), (.25, .18, .25), .12, mirror=True); s.ell('legR', (1.05, 1.15, .1), (.75, 1.0, .95), .4, mirror=True); s.ell('legR', (1.1, .27, -.5), (.5, .28, .85), .25, mirror=True); claws(s, 'legR', 1.1, .2, -1.25, .3, .13, .3, '#1a1410'); claws(s, 'armR', 1.4, 1.98, -1.7, .16, .07, .22, '#1a1410')
    tail(s, [(0, 1.2, 1.0), (.1, .7, 2.1), (.6, .45, 3.1), (1.4, .45, 3.8), (2.3, .7, 3.9)], [.85, .6, .42, .25, .08], .5); s.spike('tail3', (2.2, .68, 3.9), (3.1, 1.05, 3.8), .34, '#c0502c', flat=.3, side=(0, .3, 1), tip='#ffb05a', power=.6)
    s.eye('head', (.5, 5.22, -1.5), .27, (.6, .08, -1), '#ffc21c', '#2a0a04', slit=True, lid='#5a1420', pupil=.6, iris_r=.94, open=42, low=48, white='#6a2a18', glow=.2)
    s.spike('head', (.5, 5.45, -.5), (1.0, 6.75, .75), .24, '#2a2018', (.3, 0, -.45), n=14, m=16, mirror=True, tip='#d8c49a'); s.spike('head', (.72, 5.0, -.4), (1.3, 5.25, .4), .13, '#2a2018', (.1, 0, -.1), mirror=True, tip='#d8c49a')
    for i in range(17): t = i / 16; B = 'neck' if t < .25 else 'body' if t < .6 else f'tail{min(3, int((t - .6) / .1))}'; p = A(np.interp(t, [0, .6, .75, .9, 1], [0, 0, .3, 1.2, 2.0]), np.interp(t, [0, .25, .45, .6, .75, 1], [5.1, 3.9, 2.9, 1.9, 1.05, .85]), np.interp(t, [0, .25, .45, .6, .75, .9, 1], [-.1, .6, 1.2, 1.55, 2.6, 3.6, 3.85])); s.spike(B, p, p + A(0, .55 - t * .25, .3), .2, '#5a1420', flat=.35, side=(1, 0, 0), tip='#ff9a4a', power=.6)
    for sg, d in ((1, 'wingR'), (-1, 'wingL')):
        f = A(sg, 1, 1); r, e, t = A(.7, 3.4, .9), A(2.3, 5.9, 1.5), [A(5.6, 6.1, 2.0), A(5.5, 4.2, 2.5), A(4.3, 2.6, 2.5), A(2.8, 1.9, 2.1)]; P, C, I, G = [], [], [], []; edges = [*t, A(.9, 1.9, 1.2)]; n = 14
        for k in range(4):
            b = len(P)
            for i in range(n + 1):
                for j in range(n + 1): u, w = i / n, j / n; g = edges[k] * (1 - w) + edges[k + 1] * w; q = e + (g - e) * u; q = q - (q - e) * .2 * np.sin(w * np.pi) * u ** 2 + A(0, 0, .28) * np.sin(w * np.pi) * u; P.append(q * f); vv = float(fbm(q, 1.6)); ve = float(np.abs(noise(q, 3.2))); th = np.sin(w * np.pi); C.append(mix(mix(col('#d8582c'), col('#6a1424'), np.array(np.clip(.55 + vv * .7 - th * .4, 0, 1))), col('#3a0a18'), np.array(smooth(.1, .0, ve) * .6))); G.append(.13 * th * u)
            I += [z for i in range(n) for j in range(n) for z in ((b + i * (n + 1) + j, b + i * (n + 1) + j + 1, b + (i + 1) * (n + 1) + j), (b + (i + 1) * (n + 1) + j, b + i * (n + 1) + j + 1, b + (i + 1) * (n + 1) + j + 1))]
        s.wingsheets = getattr(s, 'wingsheets', []) + [(np.array(P), np.array(I), np.array(C), d, np.array(G))]; s.cone(d, r * f, e * f, .32, .17, .3)
        for q in t: s.cone(d, e * f, (e + q) / 2 * f + A(0, .12, 0), .13, .1, .1); s.cone(d, (e + q) / 2 * f + A(0, .12, 0), q * f, .1, .035, .06)
        s.spike(d, e * f, (e + A(.05, .6, -.3)) * f, .13, '#1a1410', tip='#a8987a')
    bake = s.bake
    def later():
        for P, I, C, d, G in s.wingsheets: w = np.zeros((len(P), len(s.bones))); w[:, s.idx(d)] = 1; s.sheet(None, P, I, C, w, .45, glow=G); s.sheet(None, P + A(0, 0, -.02), I[:, ::-1], C, w, .45, glow=G)
        bake()
    s.bake = later; return s
@creature
def mammoth():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#8c5c3a', 47, .2); p.f[:] = 1; p.lay(up(p), '#5a3420'); p.lay(p.blot(1.3, .1, .4), '#b8845a'); p.lay(smooth(.9, .3, p.y), '#4a2c1c', f=.5); p.lay(p.ball((0, 5.0, -1.4), (.8, .5, .7)), '#d8c8b8', f=1); snow = smooth(.45, .85, p.n[:, 1] + fbm(v, 1.6) * .5) * (p.y > 3.2); p.lay(snow, '#eef6fc', f=.7); t = p.on('trunk'); p.lay(t, '#9a7258', f=.12); p.lay(p.ball((0, 3.4, -2.3), (.65, .6, .6)), '#a07858', f=.3); p.lay(p.on('ear') * smooth(-.1, -.5, p.n[:, 2]), '#c89a88', f=.15); p.lay(p.on('fore', 'hind') * smooth(.35, .2, p.y), '#6a5a50', f=0); return p.out(.45)
    s = Sculpt('mammoth', .056, 21000, paint, lambda p: .04 * fbm(p, 1.2, 3) + .03 * smooth(-2.45, -2.6, p[..., 2]) * np.abs(np.sin(p[..., 1] * 13))); bones(s, *quadbones(2.4, .6, 1.9, .85, 3.4, -1.0), ('earR', 'head', (.95, 4.0, -1.1)))
    s.ell('body', (0, 2.7, .5), (1.55, 1.5, 1.9), .6); s.ell('body', (0, 3.5, -.2), (1.1, .95, 1.1), .6); s.ell('head', (0, 4.0, -1.45), (1.1, 1.1, 1.0), .5); s.ell('head', (0, 4.85, -1.35), (.72, .6, .65), .4); s.ell('head', (.5, 3.4, -1.9), (.5, .5, .55), .35, mirror=True)
    for b, z in (('foreR', -.55), ('hindR', 1.6)): s.cone(b, (.88, 2.0, z), (.92, .4, z - .05), .72, .52, .4, mirror=True); s.ell(b, (.92, .24, z - .1), (.56, .24, .6), .15, mirror=True); claws(s, b, .92, .16, z - .66, .3, .1, .1, '#8a7a6c')
    tail(s, [(0, 3.6, -2.25), (0, 2.6, -2.75), (0, 1.7, -2.85), (0, 1.0, -3.1), (0, .85, -3.6), (0, 1.25, -3.95)], [.5, .38, .3, .24, .2, .15], .25, 'head', 'trunk'); s.ell('trunk4', (0, 1.32, -4.02), (.08, .07, .1), .04, cut=True); s.cone('earR', (.95, 4.0, -1.15), (1.75, 3.6, -.9), .42, .36, .2, (1, 1, .3), mirror=True); tail(s, [(0, 3.0, 2.3), (0, 2.0, 2.7), (0, 1.4, 2.7)], [.16, .1, .16])
    for sg in (1, -1):  # great curving tusks of ice
        pts = [A(.5, 3.0, -2.2), A(.85, 2.1, -2.9), A(1.25, 1.5, -3.7), A(1.45, 1.5, -4.5), A(1.3, 2.0, -5.05), A(.95, 2.6, -5.15)]; P, C, G, n, m = [], [], [], 14, 40
        for i in range(m + 1):
            t = i / m * 5; k = min(int(t), 4); u = t - k; g = lambda j: pts[min(max(j, 0), 5)]; c = .5 * (2 * g(k) + (g(k + 1) - g(k - 1)) * u + (2 * g(k - 1) - 5 * g(k) + 4 * g(k + 1) - g(k + 2)) * u * u + (3 * g(k) - g(k - 1) - 3 * g(k + 1) + g(k + 2)) * u ** 3); r = .23 * (1 - i / m) ** .55 + .005; d = g(k + 1) - g(k); d /= np.linalg.norm(d); a = np.cross(d, A(1, .2, .1)); a /= np.linalg.norm(a); b = np.cross(d, a)
            for j in range(n): an = j / n * 6.283; P.append((c + (a * np.cos(an) + b * np.sin(an)) * r) * A(sg, 1, 1)); C.append(mix(col('#f0e2c4'), col('#8fdcff'), np.array(smooth(.25, .8, i / m)))); G.append(.08 * float(smooth(.3, 1, i / m)))
        I = np.array([q for i in range(m) for j in range(n) for q in ((i * n + j, i * n + (j + 1) % n, (i + 1) * n + j), ((i + 1) * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n))]); P = np.array(P); t = I[0]; I = I if np.cross(P[t[1]] - P[t[0]], P[t[2]] - P[t[0]]) @ (P[t[0]] - P[:n].mean(0)) > 0 else I[:, ::-1]; s._add('head', P, I, C, .12, glow=np.array(G), keep=True)
    for x, z, h, t in ((0, .3, 1.3, 0), (.45, .5, .9, .4), (-.45, .4, 1.0, -.4), (.1, 1.0, 1.0, .1), (-.2, -.2, .8, -.1), (.5, 1.2, .7, .5), (-.5, 1.1, .7, -.5)): crystal(s, 'body', (x, 4.2 - z * .12, z), (t, 1, .15), h, .16 + h * .07, '#3f9fe8', '#a8dcf8', .35)
    s.eye('head', (.62, 3.95, -2.15), .26, (.75, 0, -1), '#4ab8f0', '#04101c', lid='#5a3a28', pupil=.6, iris_r=.94, open=46); return s
@creature
def moss():
    def paint(v, n, ao, dom, names):
        p = Paint(v, n, ao, dom, names, '#6a5238', 49, .35); p.r[:] = .9; p.d[:] = 1; p.lay(smooth(.2, .8, np.abs(np.sin(np.arctan2(p.x, p.z) * 9 + fbm(v, 1.2) * 5))), '#46341f'); top = smooth(-.05, .45, p.n[:, 1] + fbm(v, 1.3) * .55) * (p.y > .8); p.lay(top, '#5c8a2a', f=.8, r=.9); p.lay(top * p.blot(2.2, .1, .35), '#93b840'); beard = p.ball((0, 3.0, -1.75), (.85, .75, .55), .25); p.lay(beard, '#7ba23a', f=1); p.lay(p.ball((0, 3.9, -1.45), (.72, .42, .5), .2), '#a08056', f=0); p.lay(p.ball((0, 2.0, -1.2), (.42, .5, .5), .2) * cracks(v, 1.7, .16), '#b8ff5a', g=.9, f=0); return p.out(.38)
    def bark(p): a = np.arctan2(p[..., 0], p[..., 2]); return .06 * np.abs(np.sin(a * 9 + fbm(p, 1.2) * 5)) + .1 * fbm(p, 1.3, 3)
    s = Sculpt('moss', .058, 30000, paint, bark); bones(s, ('head', 'body', (0, 3.4, -.7)), ('armR', 'body', (1.5, 3.3, -.3)), ('handR', 'armR', (2.35, 1.9, -.6)), ('legR', 'body', (.8, 1.1, .1)))
    s.ell('body', (0, 2.2, .1), (1.4, 1.35, 1.2), .5); s.ell('body', (0, 3.2, .05), (1.75, 1.05, 1.15), .6); s.ell('head', (0, 3.85, -.8), (.9, .86, .78), .4); s.ell('head', (0, 3.75, -1.45), (.36, .24, .22), .15); s.cone('head', (.2, 4.36, -1.35), (.68, 4.36, -1.15), .15, .14, .15, mirror=True); s.ell('head', (0, 3.1, -1.4), (.62, .62, .4), .3); smile(s, 'head', .34, 3.42, -1.62, .03)
    s.cone('armR', (1.5, 3.3, -.2), (2.35, 1.9, -.55), .68, .52, .45, mirror=True); s.cone('handR', (2.35, 1.9, -.55), (2.3, .75, -.95), .52, .56, .3, mirror=True); s.ell('handR', (2.3, .5, -1.05), (.58, .46, .6), .2, mirror=True)
    for x in (-.34, -.02, .3): s.cone('handR', (2.3 + x, .4, -1.45), (2.28 + x, .16, -1.72), .19, .15, .08, mirror=True)
    s.cone('legR', (.75, 1.2, .15), (.9, .35, -.05), .72, .6, .4, mirror=True); s.ell('legR', (.92, .22, -.35), (.6, .24, .75), .2, mirror=True)
    s.eye('head', (.34, 3.98, -1.55), .25, (.22, .02, -1), '#c8ff5a', '#1a2a08', lid='#7a6242', pupil=.5, iris_r=.95, open=32, white='#2a2a10', glow=.45); R = np.random.RandomState(3)
    def branch(a, d, l, r, k):
        d = d / np.linalg.norm(d); b = a + d * l; s.spike('head', a, b, r, '#5a4228', d * .06, power=.3, mirror=True, tip='#8a6a44', rough=.85)
        if k: [branch(a + d * l * (.62 + .3 * i), d + A(*o), l * .68, r * .66, k - 1) for i, o in enumerate(((.8, .3, -.3), (-.45, .5, .35)))]
        for i in range(7 if not k else 3):
            q = a + d * l * (.4 + .6 * R.rand()); o = R.rand(3) - .5; o[1] += .35; o /= np.linalg.norm(o); s.spike('head', q, q + o * .42, .15, '#3f7a24', (0, -.05, 0), m=5, flat=.12, side=(o[2], .6, -o[0]), mirror=True, tip='#b8e05a', power=.5, rough=.55)
    branch(A(.5, 4.5, -.7), A(.75, .8, .1), 1.25, .19, 2)
    for x, y, z, r in ((1.3, 4.05, .1, .3), (-1.5, 3.95, .15, .26), (-1.1, 4.1, -.35, .2), (1.75, 3.75, -.4, .2)): q = s.surf((x, y - .4, z), (x * .15, 1, 0)); s.spike('body', q - A(0, .1, 0), q + A(0, .32, 0), .08, '#f0e2c8', power=.05, tip='#f0e2c8'); s.spike('body', q + A(0, .26, 0), q + A(0, .26 + r, 0), r, '#d8402c', power=.45, n=14, tip='#ff9a5a', rough=.3); s.spike('body', q + A(0, .28, 0), q + A(0, .25, 0), r, '#f0e2c8', n=14, m=2)
    for x, y, z in ((.8, 4.1, -.6), (-.7, 4.05, -.55), (.3, 4.3, .4), (-1.9, 3.5, -.6), (2.0, 3.2, -.75)): q = s.surf((x * .8, y - .4, z * .8), (x * .3, .8, z)); petals(s, 'body', q + A(0, .3, 0), (x * .2, 1, -.4), 6, .22, .09, '#ffffff', '#fff0a0', .25)
    return s
