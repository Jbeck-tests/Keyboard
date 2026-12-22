"""Anatomy and colouring for each creature. See sculpt.py."""
import __main__ as S
from __main__ import A, np, fbm, noise, smooth, mix, col, creature, Sculpt

def hide(top, side, belly, stripe, seed=0, stripes=1.0, belly_at=(-.75, .05), freq=1.0):
    """Reptile colouring: dark back, pale belly, broken stripes, blotches and grime in the folds."""
    def paint(v, n, ao, dom, names):
        q = v + seed; up = n[:, 1] + fbm(q, .9 * freq) * .28
        c = mix(col(side) * np.ones((len(v), 1)), col(top), smooth(.05, .75, up)); c = mix(c, col(belly), smooth(belly_at[1], belly_at[0], up))
        band = np.sin(v[:, 2] * 3.1 * freq + fbm(q, .8 * freq) * 5 + np.abs(v[:, 0]) * 1.2); c = mix(c, col(stripe), smooth(.25, .85, band) * smooth(-.35, .35, up) * .75 * stripes)
        c = mix(c, col(stripe) * .8, smooth(.28, .6, fbm(q, 3.2 * freq)) * .4 * smooth(-.4, .2, up)); c = c * (1 + fbm(q, 9 * freq, 3)[:, None] * .28)
        c = c * (.42 + .58 * smooth(.25, .95, ao))[:, None]; rough = np.clip(.62 + fbm(q, 2.5) * .12 - .1 * (1 - ao), .35, .9); return c, rough, np.ones(len(v))
    return paint
def mouth(res, v, inside, colr='#8e3f45'):
    c, r, d = res; k = np.clip(inside, 0, 1); return mix(c, col(colr) * (1 + fbm(v, 6)[:, None] * .3), k), r * (1 - k) + .28 * k, d * (1 - k)
def folds(amp, f=1.0):  # wrinkles run around the body, plus general lumpiness
    return lambda p: amp * (fbm(p, 1.6 * f, 3) * .9 + np.abs(noise(p * A(.5, .5, 1.7), 2.6 * f)) * .55)

def creases(p, spots):
    """Skin folds: (centre, radius, direction across the folds, folds per unit, depth)."""
    d = 0
    for c, r, ax, f, a in spots:
        for m in ((1, -1) if c[0] else (1,)):
            q = p * A(m, 1, 1) - A(*c); k = smooth(1, .25, np.sqrt((q ** 2).sum(-1)) / r); x = q @ (A(*ax) / np.linalg.norm(ax)) * f + noise(p, 1.3) * 1.5; d = d + k * a * (1 - np.abs(np.sin(x))) ** 3
    return d
def scutes(s, rows, color, tip, size=.13, step=.42, k=1.0):
    """Rows of bony knobs. Each row: bone picker, start and end points along the back, how far to the side."""
    for pick, pts, d in rows:
        P = np.array(pts, float); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
        for t in np.arange(0, L[-1], step):
            c = A(*[np.interp(t, L, P[:, i]) for i in range(3)]); g = np.sin(np.pi * np.clip(t / L[-1] * .9 + .08, 0, 1)) ** .6; q = s.surf(c, d); n = A(*d) / np.linalg.norm(d); z = size * (.55 + .45 * g) * (1 + .25 * np.sin(t * 9)); s.spike(pick(c), q - n * z * .5, q + n * z * 1.25 * k + A(0, 0, z * .8), z, color, flat=1.5, side=(0, 0, 1), n=8, m=4, mirror=abs(d[0]) > .01, rough=.7, tip=tip, power=.6)

@creature
def trex():
    base = hide('#4a2f1e', '#8a6a3e', '#d9c9a2', '#241812', 3, 1.1)
    gum = lambda z: np.interp(z, [-8, -4.8], [6.52, 6.72])
    def paint(v, n, ao, dom, names):
        x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; c, r, d = base(v, n, ao, dom, names); jaw, head = names.index('jaw'), names.index('head'); H = np.isin(dom, [jaw, head])
        c = mix(c, col('#7d3a1e') * (.7 + .5 * ao)[:, None], smooth(7.4, 7.85, y + fbm(v, 2) * .3) * H * smooth(-7.6, -6.6, z) * .7); c = mix(c, col('#c9874a') * (.7 + .4 * ao)[:, None], H * smooth(.4, .7, fbm(v, 1.8) + .35) * smooth(7.3, 6.9, y) * .5)  # rusty brow and cheeks
        c = mix(c, col('#1c1410'), smooth(.42, .2, np.linalg.norm((v * A(np.sign(v[:, 0]).mean() * 0 + 1, 1, 1) * np.stack([np.sign(v[:, 0]), np.ones(len(v)), np.ones(len(v))], 1) - A(.58, 7.46, -5.55)) / A(1, .8, 1.3), axis=1)) * .75)
        inside = H * smooth(.30, .12, np.abs(y - gum(z))) * smooth(-4.9, -5.3, z) * smooth(.62, .5, x / np.interp(z, [-7.8, -5], [.62, 1.05])); c, r, d = mouth((c, r, d), v, inside)
        big = smooth(.1, .6, n[:, 1] + .25) * (1 - H * .85) * smooth(2.8, 4.2, y); big = np.maximum(big, H * smooth(7.5, 7.7, y) * .5); return c, r, d, np.zeros(len(v)), np.zeros(len(v)), big
    def wr(p):
        d = folds(.03)(p) + creases(p, [((0, 6.0, -3.3), 1.7, (0, .55, -.85), 9, .075), ((0, 5.2, -3.1), 1.3, (0, .8, -.6), 8, .085), ((1.0, 4.4, -.6), 1.0, (0, .6, -1), 8, .06), ((1.25, 3.3, -.4), .85, (0, 1, -.4), 11, .055), ((1.2, 1.5, .8), .7, (0, 1, .3), 14, .04), ((1.0, 5.1, -2.3), .9, (.2, 1, .5), 9, .06), ((0, 4.6, .4), 1.4, (0, .2, 1), 6, .05), ((.9, 5.4, 2.1), 1.1, (0, .3, 1), 7, .045), ((.6, 6.75, -4.75), .55, (0, .3, 1), 15, .035)])
        return d - .03 * smooth(.35, .6, noise(p, 3.1)) * smooth(7.2, 7.6, p[..., 1]) * smooth(-4.8, -5.2, p[..., 2])  # knobbly brow
    s = Sculpt('trex', .05, 66000, paint, wr, soft=.2)
    s.bone('body', None, (0, 0, 0)); s.bone('neck', 'body', (0, 6.1, -2.6)); s.bone('head', 'neck', (0, 7.35, -4.5)); s.bone('jaw', 'head', (0, 6.85, -4.75))
    prev = 'body'
    for i in range(7): prev = s.bone(f'tail{i}', prev, (0, 6.0 + .04 * i, 2.3 + i * 1.25))
    for d, x in (('R', 1), ('L', -1)): s.bone('hip' + d, 'body', (x * 1.0, 5.5, .7)); s.bone('knee' + d, 'hip' + d, (x * 1.28, 3.35, -.75)); s.bone('foot' + d, 'knee' + d, (x * 1.2, 1.35, .95)); s.bone('arm' + d, 'body', (x * .95, 4.9, -2.7))
    # torso: deep keeled chest, ribs, tucked waist, hip bone showing through
    s.cone('body', (0, 5.95, 1.4), (0, 5.75, -1.6), 1.12, 1.36, .8, (.84, 1.1, 1)); s.ell('body', (0, 5.0, -1.55), (1.16, 1.45, 1.6), .8); s.ell('body', (0, 4.95, .2), (.92, .85, 1.45), .8); s.cone('body', (0, 7.02, 1.6), (0, 6.95, -2.2), .26, .32, .55)
    s.ell('body', (.72, 6.35, .75), (.5, .38, 1.15), .3, mirror=True); s.ell('body', (.95, 5.35, -2.15), (.42, .85, .6), .35, rot=.35, mirror=True); s.ell('body', (.6, 4.35, -2.0), (.5, .5, .8), .4, mirror=True)
    for i in range(6): z = -1.3 + i * .36; s.cone('body', (1.02 - i * .03, 6.0, z - .1), (1.0 - i * .05, 4.75, z + .28), .1, .09, .22, mirror=True)
    s.cone('neck', (0, 5.95, -2.3), (0, 6.75, -3.7), 1.12, .86, .8, (.84, 1.12, 1)); s.cone('neck', (0, 6.75, -3.7), (0, 7.25, -4.5), .88, .74, .6); s.cone('neck', (0, 5.35, -2.8), (0, 6.3, -4.35), .66, .42, .6); s.cone('neck', (.45, 6.75, -2.6), (.42, 7.35, -4.4), .42, .36, .3, mirror=True); s.cone('neck', (.62, 5.4, -2.7), (.55, 6.75, -4.5), .32, .26, .3, mirror=True)
    # skull: broad jaw muscles behind, narrow snout, hornlets over the eyes, ridge of bumps on the nose
    s.ell('head', (0, 7.32, -4.95), (.82, .72, .8), .45); s.cone('head', (0, 7.24, -5.3), (0, 7.05, -7.35), .6, .43, .4, (.84, 1.06, 1)); s.ell('head', (0, 6.96, -6.3), (.55, .36, 1.45), .3); s.ell('head', (.62, 6.98, -5.0), (.32, .56, .6), .3, mirror=True); s.ell('head', (.36, 7.0, -7.0), (.2, .3, .55), .2, mirror=True)
    s.cone('head', (.52, 7.84, -5.1), (.56, 7.78, -5.75), .17, .15, .14, mirror=True); s.ell('head', (.54, 7.8, -5.72), (.13, .13, .2), .14, mirror=True); s.cone('head', (.24, 7.68, -5.9), (.16, 7.5, -7.2), .11, .09, .14, mirror=True); [s.ell('head', (.09 * (-1) ** i, 7.78 - i * .062, -5.95 - i * .22), (.12, .1, .11), .09) for i in range(6)]
    s.ell('head', (.6, 7.46, -5.52), (.17, .19, .25), .12, mirror=True, cut=True); s.ell('head', (.29, 7.3, -7.6), (.075, .08, .13), .06, mirror=True, cut=True); s.ell('head', (.55, 7.24, -6.25), (.09, .17, .42), .16, mirror=True, cut=True); s.cone('head', (.52, 6.84, -5.2), (.33, 6.76, -7.3), .1, .1, .12, mirror=True)
    s.cone('jaw', (.42, 6.52, -5.0), (.2, 6.3, -7.1), .3, .2, .3, mirror=True); s.ell('jaw', (0, 6.32, -6.2), (.42, .18, 1.25), .3); s.ell('jaw', (.54, 6.62, -4.9), (.27, .4, .42), .3, mirror=True); s.cone('jaw', (.42, 6.5, -5.4), (.3, 6.45, -7.0), .11, .09, .12, mirror=True)
    s.ell('jaw', (0, 6.62, -6.7), (.9, .085, 1.7), .05, cut=True); s.cone('jaw', (0, 6.42, -5.4), (0, 6.5, -6.75), .2, .13, .05, (1.2, .5, 1))
    for i in range(7):
        a, b = 1.22 * (1 - i / 7) ** .85 + .1, 1.22 * (1 - (i + 1) / 7) ** .85 + .1; s.cone(f'tail{i}', (0, 6.0 + .04 * i, 2.1 + i * 1.25), (0, 6.04 + .04 * i, 3.5 + i * 1.25), a, b, .5, (.76, 1.08, 1))
    s.cone('tail0', (.62, 5.6, 1.7), (.4, 5.85, 4.3), .55, .25, .4, mirror=True)  # the big leg-pulling tail muscle
    s.cone('hipR', (1.0, 5.45, .75), (1.28, 3.55, -.7), .95, .5, .5, (.72, 1, 1), mirror=True); s.ell('hipR', (1.22, 4.75, .05), (.46, 1.05, .62), .35, rot=-.5, mirror=True); s.ell('hipR', (1.1, 4.5, 1.0), (.42, .95, .55), .35, rot=.35, mirror=True); s.ell('hipR', (1.34, 3.42, -.88), (.28, .3, .24), .2, mirror=True)
    s.cone('kneeR', (1.28, 3.4, -.75), (1.2, 1.45, .92), .44, .2, .3, mirror=True); s.ell('kneeR', (1.27, 2.78, .12), (.36, .72, .42), .3, rot=.7, mirror=True); s.cone('kneeR', (1.2, 2.3, .62), (1.2, 1.4, 1.1), .16, .11, .15, mirror=True); s.ell('kneeR', (1.2, 1.4, 1.05), (.21, .24, .2), .12, mirror=True)
    s.cone('footR', (1.2, 1.35, .95), (1.18, .42, -.05), .21, .24, .2, mirror=True)
    for x, z, r in ((0, -1.45, .2), (.46, -1.1, .18), (-.44, -1.1, .18)):
        s.cone('footR', (1.18 + x * .3, .32, -.05), (1.18 + x, .14, z), .22, r * .82, .14, mirror=True)
        for q in (.4, .72, 1): s.ell('footR', (1.18 + x * (.3 + .7 * q), .32 - .16 * q, -.05 + (z + .05) * q), (r * 1.08, r * .85, r * 1.0), .07, mirror=True)
        s.spike('footR', (1.18 + x, .2, z - .06), (1.18 + x * 1.14, .02, z - .62), .13, '#171210', (0, .1, 0), mirror=True, tip='#4a4034', rough=.25)
    s.cone('footR', (1.18, .4, .2), (1.05, .3, .62), .13, .08, .15, mirror=True); s.spike('footR', (1.05, .3, .64), (1.0, .16, .86), .07, '#171210', mirror=True, tip='#4a4034')
    s.cone('armR', (.98, 4.95, -2.6), (1.14, 4.2, -2.75), .3, .17, .35, mirror=True); s.ell('armR', (1.12, 4.7, -2.62), (.18, .34, .2), .15, mirror=True); s.cone('armR', (1.14, 4.2, -2.75), (1.0, 3.96, -3.35), .17, .1, .12, mirror=True)
    for x in (-.1, .11): s.cone('armR', (1.0 + x * .5, 3.98, -3.35), (.98 + x, 3.82, -3.68), .075, .055, .06, mirror=True); s.spike('armR', (.98 + x, 3.81, -3.68), (.97 + x, 3.56, -3.9), .055, '#171210', (0, .05, 0), mirror=True, tip='#4a4034', rough=.25)
    B = lambda c: 'body' if -2.4 < c[2] < 2.3 else ('head' if c[2] < -4.6 else 'neck') if c[2] < 0 else f'tail{min(6, int((c[2] - 2.3) / 1.25))}'
    top = [(0, 7.2, -4.4), (0, 6.6, -2.6), (0, 6.3, 0), (0, 6.2, 2), (0, 6.2, 10)]; scutes(s, [(B, top, (0, 1, 0)), (B, top[1:4] + [(0, 6.1, 7)], (.42, 1, 0)), (B, [(0, 5.9, -2.2), (0, 5.8, 1), (0, 6, 5.5)], (1, .75, 0))], '#33241a', '#7a6248', .115, .4)
    R = np.random.RandomState(2)
    for i in range(13):
        t = i / 12; z = -5.3 - t * 2.18; x = np.interp(z, [-7.6, -7.2, -5.2], [.2, .36, .55]); L = [.16, .24, .2, .36, .28, .42, .34, .44, .3, .36, .26, .28, .2][i] * (.9 + R.rand() * .2)
        s.spike('head', (x, 6.78, z), (x * .97, 6.74 - L, z + .09), .06, '#c4a676', (.02, 0, .08), mirror=True, tip='#f1e6cb', rough=.25)
        if i < 12: s.spike('jaw', (x * .8, 6.46, z - .08), (x * .84, 6.5 + L * .6, z + .02), .05, '#c4a676', (0, 0, .05), mirror=True, tip='#f1e6cb', rough=.25)
    s.eye('head', (.5, 7.47, -5.52), .15, (1, .06, -.5), '#f0a020', '#2a1406', slit=True, pupil=.42, iris_r=.9, lid='#3a2618', open=34, low=44, out=.5, white='#3a2410'); return s

@creature
def bronto():
    base = hide('#46525c', '#7d8a86', '#d6cbb0', '#2f3d48', 11, .8, freq=.6)
    def paint(v, n, ao, dom, names):
        j, h = names.index('jaw'), names.index('head'); c, r, d = mouth(base(v, n, ao, dom, names), v, ((dom == j) | (dom == h)) * smooth(.12, .04, np.abs(v[:, 1] - 15.02)) * smooth(-10.7, -10.9, v[:, 2]) * .8); neck = smooth(8.5, 10, v[:, 1]); band = smooth(.1, .8, np.sin(v[:, 1] * 2.1 + fbm(v, .5) * 3)) * neck * smooth(-.6, .1, n[:, 1] + .3 * n[:, 2] + .2)
        c = mix(c, col('#2c5a68') * (.6 + .5 * ao)[:, None], band * .75); c = mix(c, col('#d08a4a') * (.6 + .5 * ao)[:, None], smooth(.3, .8, -n[:, 2] - .2) * neck * smooth(14.6, 13, v[:, 1]) * .55); return c, r, d, np.zeros(len(v)), np.zeros(len(v)), smooth(-.2, .5, n[:, 1] + fbm(v, .4) * .5) * smooth(3, 5, v[:, 1]) * smooth(14.8, 14, v[:, 1])
    wr = lambda p: folds(.05, .8)(p) + creases(p, [((0, 8.3, -3.2), 2.6, (0, .75, -.7), 4.5, .1), ((0, 11, -5.6), 2.6, (0, .75, -.7), 5, .07), ((0, 14, -8.4), 1.8, (0, .75, -.7), 7, .05), ((1.6, 3.0, -1.6), 1.4, (0, 1, 0), 6, .09), ((1.6, 3.1, 2.8), 1.5, (0, 1, 0), 6, .09), ((1.65, .9, -1.7), .9, (0, 1, 0), 9, .06), ((1.6, .9, 2.9), .9, (0, 1, 0), 9, .06), ((1.7, 5.4, -.6), 1.7, (0, .3, 1), 5, .08), ((1.6, 5.4, 1.7), 1.6, (0, -.3, 1), 5, .08), ((0, 4.4, .8), 2.2, (0, .1, 1), 4, .07)])
    s = Sculpt('bronto', .075, 60000, paint, wr, soft=.35); s.bone('body', None, (0, 0, 0)); prev, at = 'body', A(0, 7.4, -2.4)
    for i in range(6): prev = s.bone(f'neck{i}', prev, at); at = at + A(0, 1.2 if i else .9, -1.12 if i < 5 else -1.2)
    s.bone('head', prev, (0, 15.3, -9.4)); s.bone('jaw', 'head', (0, 15.05, -9.9)); prev = 'body'
    for i in range(9): prev = s.bone(f'tail{i}', prev, (0, 6.9 - .12 * i, 4.4 + i * 1.6))
    for d, x in (('R', 1), ('L', -1)): s.bone('front' + d, 'body', (x * 1.55, 5.8, -1.7)); s.bone('fshin' + d, 'front' + d, (x * 1.65, 2.9, -1.6)); s.bone('hip' + d, 'body', (x * 1.45, 6.0, 3.1)); s.bone('knee' + d, 'hip' + d, (x * 1.6, 3.1, 2.75))
    s.cone('body', (0, 6.8, 3.2), (0, 6.9, -1.4), 2.05, 1.95, 1.6, (.95, 1.05, 1)); s.ell('body', (0, 6.0, .9), (2.15, 2.0, 3.1), 1.4); s.cone('body', (0, 8.95, 2.6), (0, 8.8, -1.2), .28, .36, .8); s.ell('body', (1.35, 7.0, -1.7), (.75, 1.5, .85), .5, rot=.25, mirror=True); s.ell('body', (1.2, 7.6, 2.9), (.7, .8, 1.3), .5, mirror=True)
    for i in range(6): s.cone('body', (1.75, 7.6, -.4 + i * .5), (2.02 - i * .03, 5.6, -.1 + i * .5), .12, .12, .35, mirror=True)
    n = [A(0, 7.4, -2.4)] + [A(0, 7.4, -2.4) + A(0, .9 + 1.2 * i, -1.12 * (i + 1)) for i in range(6)]
    for i in range(6): s.cone(f'neck{i}', n[i], n[i + 1] if i < 5 else (0, 15.2, -9.2), 1.5 - i * .17, 1.33 - i * .17, 1.1 if i == 0 else .5, (.86, 1, 1.05))
    s.ell('head', (0, 15.42, -9.7), (.62, .55, .72), .4); s.cone('head', (0, 15.5, -10), (0, 15.22, -11.1), .46, .42, .35, (1, .86, 1)); s.ell('head', (0, 15.72, -10.6), (.3, .3, .42), .35); s.ell('head', (.24, 15.62, -11.2), (.09, .08, .12), .08, mirror=True, cut=True); s.cone('head', (.46, 15.72, -9.75), (.4, 15.66, -10.25), .14, .1, .15, mirror=True)
    s.cone('jaw', (0, 14.95, -9.95), (0, 14.85, -11.0), .34, .3, .25, (1.05, .6, 1)); s.ell('jaw', (0, 15.02, -11), (.9, .045, .95), .04, cut=True)
    for i in range(9): r = lambda q: 1.6 * (1 - q / 9.6) ** 1.25 + .1; s.cone(f'tail{i}', (0, 6.9 - .12 * i, 4.2 + i * 1.6), (0, 6.78 - .12 * i, 5.9 + i * 1.6), r(i), r(i + 1), .9 if i == 0 else .4, (.85, 1.05, 1))
    s.cone('frontR', (1.5, 5.9, -1.7), (1.65, 3.0, -1.6), 1.1, .68, .9, (.8, 1, 1), mirror=True); s.cone('fshinR', (1.65, 3.0, -1.6), (1.65, .55, -1.75), .66, .6, .4, mirror=True); s.cone('fshinR', (1.65, .5, -1.8), (1.65, .3, -1.9), .72, .74, .3, (1, .8, 1), mirror=True)
    s.cone('hipR', (1.4, 6.2, 3.1), (1.6, 3.2, 2.7), 1.45, .8, .9, (.75, 1, 1), mirror=True); s.cone('kneeR', (1.6, 3.2, 2.7), (1.6, .6, 3.0), .78, .62, .4, mirror=True); s.cone('kneeR', (1.6, .5, 2.95), (1.6, .3, 2.8), .76, .78, .3, (1, .8, 1.1), mirror=True)
    s.ell('frontR', (1.72, 5.0, -1.55), (.6, 1.1, .75), .4, mirror=True); s.ell('frontR', (1.72, 3.05, -2.0), (.45, .45, .4), .3, mirror=True); s.ell('hipR', (1.75, 5.2, 2.7), (.65, 1.4, 1.0), .5, mirror=True); s.ell('hipR', (1.7, 3.35, 2.2), (.5, .5, .4), .3, mirror=True)
    for b, z in (('fshinR', -2.55), ('kneeR', 2.05)):
        for x in (-.4, 0, .4): s.spike(b, (1.63 + x, .3, z + abs(x) * .4), (1.63 + x * 1.15, .06, z - .3 + abs(x) * .4), .19, '#5a5148', mirror=True, tip='#8b8072')
    B = lambda c: 'body' if -2.4 < c[2] < 4.4 else f'neck{int(np.clip((c[1] - 8) / 1.2, 0, 5))}' if c[2] < 0 else f'tail{int(np.clip((c[2] - 4.4) / 1.6, 0, 8))}'
    scutes(s, [(B, [(0, 14.8, -8.7), (0, 11.2, -5.7), (0, 8.4, -3.2), (0, 7.4, -1), (0, 7, 3), (0, 6.4, 9), (0, 5.8, 17)], (0, 1, .25))], '#3a4650', '#76847f', .17, .5, .85)
    s.cone('head', (.34, 15.9, -9.75), (.42, 15.9, -10.2), .13, .12, .12, mirror=True); s.eye('head', (.5, 15.62, -10.0), .19, (1, .05, -.5), '#8a5a24', '#150b04', lid='#4c5860', pupil=.6, iris_r=.92, open=40, low=50, white='#4a3a28'); return s

@creature
def ptero():
    B = hide('#5b3a22', '#a3683a', '#e0c49a', '#2e1c12', 21, .4, freq=1.6)
    def paint(v, n, ao, dom, names):
        c, r, d = B(v, n, ao, dom, names); beak = np.isin(dom, [names.index('head'), names.index('jaw')]) * smooth(-4.35, -4.7, v[:, 2]); crest = (dom == names.index('head')) * smooth(1.55, 1.9, v[:, 1] + (v[:, 2] + 3.4) * .1)
        c = mix(c, mix(col('#d9a441') * np.ones((len(v), 1)), col('#33211a'), smooth(-6, -7, v[:, 2])) * (1 + fbm(v, 5)[:, None] * .25), beak); c = mix(c, col('#c2442a') * (1 + fbm(v, 3)[:, None] * .4), crest * .85); fz = np.where(np.isin(dom, [names.index(k) for k in ('body', 'head', 'innerR', 'innerL')]), 1., 0) * smooth(3.2, 1.6, np.abs(v[:, 0])) * (1 - beak) * (1 - crest) * smooth(2.6, 2.0, v[:, 2]); return c, r - .25 * beak, d * (1 - beak * .8), fz * (.45 + .55 * smooth(-.3, .4, v[:, 2] * -.2 + n[:, 1] * .4)), np.zeros(len(v)), np.zeros(len(v))
    s = Sculpt('ptero', .042, 26000, paint, folds(.012, 1.6), soft=.12); s.bone('body', None, (0, 0, 0)); s.bone('head', 'body', (0, 1, -3.4)); s.bone('jaw', 'head', (0, .86, -3.8))
    for d, x in (('R', 1), ('L', -1)): s.bone('inner' + d, 'body', (x * .6, .3, -.9)); s.bone('outer' + d, 'inner' + d, (x * 4.9, .3, -1.5)); s.bone('leg' + d, 'body', (x * .45, -.2, 2))
    s.cone('body', (0, 0, -.9), (0, -.05, 1.8), .95, .5, .5, (.95, .9, 1)); s.ell('body', (0, -.25, -.7), (.75, .75, 1.1), .4); s.cone('body', (0, .15, -1.5), (0, .8, -2.7), .5, .36, .5); s.cone('body', (0, .8, -2.7), (0, 1.1, -3.4), .36, .33, .3); s.cone('body', (0, 0, 1.8), (0, .1, 2.7), .35, .05, .3)
    s.ell('head', (0, 1.16, -3.6), (.38, .42, .58), .25); s.cone('head', (0, 1.14, -4.0), (0, .98, -6.9), .3, .035, .25, (.75, 1, 1)); s.cone('head', (0, 1.35, -3.6), (0, 2.45, -1.9), .24, .06, .3, (.35, 1, 1)); s.cone('jaw', (0, .84, -3.9), (0, .8, -6.5), .19, .03, .1, (.85, 1, 1)); s.ell('jaw', (0, .95, -5.6), (.5, .02, 1.5), .03, cut=True)
    s.cone('innerR', (.6, .3, -.9), (2.6, .36, -.75), .34, .22, .45, mirror=True); s.cone('innerR', (2.6, .36, -.75), (4.9, .3, -1.5), .2, .16, .15, mirror=True); s.cone('outerR', (4.9, .3, -1.5), (7.4, .3, -.9), .15, .1, .1, mirror=True); s.cone('outerR', (7.4, .3, -.9), (10.2, .26, .7), .1, .025, .08, mirror=True)
    s.cone('legR', (.4, -.2, 1.8), (.7, -.35, 3.0), .22, .1, .25, mirror=True); s.cone('legR', (.7, -.35, 3.0), (.72, -.3, 4.0), .09, .05, .08, mirror=True)
    for i in range(3): s.spike('outerR', (4.9 + i * .16, .3, -1.6), (4.95 + i * .2, .12, -2.05), .055, '#241a14', mirror=True)
    s.cone('head', (.2, 1.5, -3.65), (.22, 1.42, -4.0), .08, .06, .08, mirror=True); s.eye('head', (.285, 1.27, -3.85), .13, (1, .1, -.5), '#f0b020', '#251203', lid='#5a3420', pupil=.5, iris_r=.92, open=38, low=48, white='#3a2010')
    # wing membrane: a thin veined sheet stretched from the arm back to the leg
    for sg, d in ((1, 'R'), (-1, 'L')):
        P, C, W, I = [], [], [], []; n, m = 90, 22
        for i in range(n + 1):
            x = .55 + (10.2 - .55) * i / n; z0 = np.interp(x, [.5, 2.6, 4.9, 7.4, 10.2], [-.9, -.75, -1.5, -.9, .7]); z1 = np.interp(x, [.5, 1.2, 2.6, 4.9, 7.4, 10.2], [2.5, 2.8, 2.35, 1.6, 1.35, .72])
            for j in range(m + 1):
                t = j / m; p = A(x, .3 - .2 * np.sin(t * np.pi) * np.sin(i / n * np.pi) - .2 * t * (1 - i / n) + .02 * np.sin((t * 5 + i / n * 14) * np.pi) * t, z0 + (z1 - z0) * t); P.append(p * A(sg, 1, 1)); w = np.clip((x - 4.3) / 1.2, 0, 1); q = np.clip((1.3 - x) / .8, 0, 1); W.append((q, (1 - q) * (1 - w), (1 - q) * w))
                f = float(fbm(p * A(1, 0, .45), 1.4)); vein = float(np.abs(noise(p * A(1, 0, .25), 3.4))); u = i / n; fib = abs(np.sin((t * 9 + u * 26 + f * .8) * np.pi)); c = mix(col('#c4642e'), col('#7a2f1c'), np.array(np.clip(.35 + f * .8 + .5 * smooth(.6, 1, t), 0, 1))); c = mix(c, col('#e8b070'), np.array(.55 * float(smooth(.35, .1, abs(t - .45 - .2 * np.sin(u * 9)) + .15 * f)))); C.append(c * (.55 + .3 * fib + .35 * min(1, vein * 6)))
        a = lambda i, j: i * (m + 1) + j
        for i in range(n):
            for j in range(m): I += [(a(i, j), a(i, j + 1), a(i + 1, j)), (a(i + 1, j), a(i, j + 1), a(i + 1, j + 1))]
        I = np.array(I); w = np.zeros((len(P), len(s.bones))); w[:, [s.idx('body'), s.idx('inner' + d), s.idx('outer' + d)]] = W
        up = np.array([1, 0, 0]); t = np.cross(np.array(P)[I[0, 1]] - np.array(P)[I[0, 0]], np.array(P)[I[0, 2]] - np.array(P)[I[0, 0]]); I = I if t[1] > 0 else I[:, ::-1]
        s.sheet(None, P, I, C, w, .5, glow=.05); s.sheet(None, np.array(P) - A(0, .025, 0), I[:, ::-1], np.array(C) * 1.05, w, .55, glow=.12)
    return s

@creature
def baby():
    B = hide('#8a8a8a', '#c9c9c9', '#fbf4e4', '#4b4b4b', 31, .9, freq=2)
    def paint(v, n, ao, dom, names):
        c, r, d = B(v, n, ao, dom, names); f = smooth(-.25, .35, n[:, 1] + n[:, 2] * .35 + .1) * smooth(.75, 1.1, v[:, 1]) * smooth(-1.1, -.75, v[:, 2]) + smooth(1.0, 1.4, v[:, 2]) * .4; return c, r, d, np.clip(f, 0, 1), np.zeros(len(v)), np.zeros(len(v))
    s = Sculpt('baby', .035, 13000, paint, folds(.01, 2.4), soft=.12); s.bone('body', None, (0, 0, 0)); s.bone('head', 'body', (0, 1.8, -.4)); s.bone('jaw', 'head', (0, 2.0, -.8)); s.bone('tail0', 'body', (0, 1.05, .8))
    s.cone('body', (0, 1.15, .35), (0, 1.25, -.25), .56, .52, .4, (.9, 1, 1)); s.ell('body', (0, 1.0, -.15), (.48, .52, .5), .3); s.cone('body', (0, 1.45, -.3), (0, 2.0, -.45), .36, .33, .3); s.ell('head', (0, 2.25, -.5), (.58, .52, .58), .25); s.cone('head', (0, 2.13, -.8), (0, 2.02, -1.28), .36, .27, .25, (1.05, .85, 1)); s.ell('body', (0, 1.93, -1.25), (.6, .022, .42), .03, cut=True); s.ell('body', (.11, 2.17, -1.5), (.035, .03, .05), .03, mirror=True, cut=True)
    s.cone('tail0', (0, 1.1, .7), (0, .95, 1.35), .38, .2, .3); s.cone('tail0', (0, .95, 1.35), (0, 1.05, 2.0), .2, .04, .15); s.cone('body', (.32, 1.05, .2), (.42, .62, -.12), .34, .2, .25, mirror=True); s.cone('body', (.42, .6, -.12), (.4, .25, .16), .17, .1, .12, mirror=True); s.cone('body', (.4, .22, .16), (.42, .1, -.32), .11, .1, .1, (1.3, .8, 1), mirror=True); s.cone('body', (.42, 1.35, -.45), (.52, 1.08, -.72), .1, .06, .12, mirror=True)
    s.cone('head', (.36, 2.56, -.72), (.42, 2.5, -.96), .1, .07, .12, mirror=True)
    for x in (-.1, .02, .14): s.spike('body', (.42 + x, .1, -.4), (.42 + x * 1.2, .03, -.6), .045, '#3a3028', mirror=True)
    s.eye('head', (.4, 2.36, -.85), .21, (.72, .08, -.8), '#d99a2c', '#1c0e04', lid='#8a8078', pupil=.66, iris_r=.94, open=50, low=54); return s
