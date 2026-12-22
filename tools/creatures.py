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

@creature
def trex():
    base = hide('#3f3a26', '#75683f', '#c9b88e', '#231f16', 3)
    def paint(v, n, ao, dom, names):
        jaw, head = names.index('jaw'), names.index('head'); inside = ((dom == jaw) | (dom == head)) * smooth(.30, .12, np.abs(v[:, 1] - gum(v[:, 2]))) * smooth(-4.9, -5.3, v[:, 2]) * smooth(.62, .5, np.abs(v[:, 0]) / np.interp(v[:, 2], [-7.8, -5], [.62, 1.05]))
        return mouth(base(v, n, ao, dom, names), v, inside)
    gum = lambda z: np.interp(z, [-8, -4.8], [6.52, 6.72])
    s = Sculpt('trex', .058, 46000, paint, folds(.034), soft=.2)
    s.bone('body', None, (0, 0, 0)); s.bone('neck', 'body', (0, 6.1, -2.6)); s.bone('head', 'neck', (0, 7.35, -4.5)); s.bone('jaw', 'head', (0, 6.85, -4.75))
    prev = 'body'
    for i in range(7): prev = s.bone(f'tail{i}', prev, (0, 6.0 + .04 * i, 2.3 + i * 1.25))
    for d, x in (('R', 1), ('L', -1)): s.bone('hip' + d, 'body', (x * 1.0, 5.5, .7)); s.bone('knee' + d, 'hip' + d, (x * 1.28, 3.35, -.75)); s.bone('foot' + d, 'knee' + d, (x * 1.2, 1.35, .95)); s.bone('arm' + d, 'body', (x * .95, 4.9, -2.7))
    # torso: deep chest, narrower waist, strong hips
    s.cone('body', (0, 5.95, 1.4), (0, 5.7, -1.6), 1.2, 1.45, .8, (.86, 1.08, 1)); s.ell('body', (0, 5.1, -1.5), (1.25, 1.35, 1.7), .9); s.ell('body', (0, 4.85, .1), (1.02, .95, 1.5), .9); s.ell('body', (.95, 5.5, .7), (.72, 1.15, 1.25), .7, mirror=True); s.cone('body', (0, 6.95, 1.4), (0, 6.85, -2.2), .32, .4, .7)
    s.cone('neck', (0, 5.95, -2.3), (0, 6.75, -3.7), 1.22, .92, .8, (.88, 1.1, 1)); s.cone('neck', (0, 6.75, -3.7), (0, 7.2, -4.5), .92, .8, .6); s.cone('neck', (0, 5.4, -2.7), (0, 6.35, -4.3), .75, .5, .7)
    # skull: wide at the back, deep square snout, brow ridges, nose bumps
    s.ell('head', (0, 7.3, -4.9), (.86, .74, .85), .5); s.cone('head', (0, 7.28, -5.2), (0, 7.02, -7.35), .66, .44, .45, (.86, 1.04, 1)); s.ell('head', (0, 6.98, -6.3), (.56, .36, 1.45), .35); s.ell('head', (.6, 6.95, -5.15), (.3, .46, .62), .4, mirror=True)
    s.cone('head', (.55, 7.8, -5.1), (.47, 7.68, -5.95), .19, .15, .2, mirror=True); s.cone('head', (0, 7.78, -6.0), (0, 7.5, -7.3), .1, .12, .3); [s.ell('head', (0, 7.84 - i * .075, -6.05 - i * .32), (.13, .09, .13), .12) for i in range(4)]
    s.ell('head', (.55, 7.5, -5.5), (.17, .17, .2), .1, mirror=True, cut=True); s.ell('head', (.27, 7.28, -7.62), (.07, .07, .12), .06, mirror=True, cut=True); s.ell('head', (.56, 7.22, -6.3), (.07, .16, .4), .18, mirror=True, cut=True)
    s.cone('jaw', (.42, 6.55, -5.0), (.2, 6.3, -7.1), .3, .2, .3, mirror=True); s.ell('jaw', (0, 6.32, -6.2), (.42, .18, 1.25), .3); s.ell('jaw', (.52, 6.65, -4.9), (.26, .38, .4), .35, mirror=True)
    s.ell('jaw', (0, 6.62, -6.7), (.9, .085, 1.7), .05, cut=True)
    for i in range(7):
        a, b = 1.28 * (1 - i / 7) ** .85 + .1, 1.28 * (1 - (i + 1) / 7) ** .85 + .1; s.cone(f'tail{i}', (0, 6.0 + .04 * i, 2.1 + i * 1.25), (0, 6.04 + .04 * i, 3.5 + i * 1.25), a, b, .5, (.78, 1.05, 1))
    s.cone('hipR', (1.0, 5.45, .75), (1.28, 3.5, -.7), 1.02, .58, .6, (.72, 1, 1), mirror=True); s.ell('hipR', (1.15, 4.5, .45), (.55, 1.0, .85), .5, mirror=True)
    s.cone('kneeR', (1.28, 3.4, -.75), (1.2, 1.45, .92), .5, .24, .35, mirror=True); s.ell('kneeR', (1.27, 2.85, -.1), (.36, .72, .5), .4, rot=.7, mirror=True)
    s.cone('footR', (1.2, 1.35, .95), (1.18, .42, -.05), .25, .27, .25, mirror=True)
    for x, z, r in ((0, -1.45, .2), (.42, -1.1, .18), (-.4, -1.1, .18)): s.cone('footR', (1.18 + x * .3, .32, -.05), (1.18 + x, .16, z), .25, r, .2, mirror=True); s.spike('footR', (1.18 + x, .17, z - .08), (1.18 + x * 1.12, .02, z - .58), .13, '#1c1712', (0, .06, 0), mirror=True, tip='#3b342a')
    s.cone('footR', (1.18, .4, .2), (1.05, .3, .62), .13, .08, .15, mirror=True)
    s.cone('armR', (.98, 4.95, -2.6), (1.12, 4.25, -2.75), .3, .19, .4, mirror=True); s.cone('armR', (1.12, 4.25, -2.75), (1.0, 3.98, -3.35), .17, .11, .15, mirror=True)
    for x in (-.09, .1): s.cone('armR', (1.0 + x * .5, 3.98, -3.35), (.98 + x, 3.82, -3.68), .075, .055, .08, mirror=True); s.spike('armR', (.98 + x, 3.81, -3.68), (.97 + x, 3.6, -3.86), .05, '#1c1712', mirror=True, tip='#3b342a')
    for i in range(24): z = -4.0 + i * .5; s.spike('body' if -2.4 < z < 2.3 else 'neck' if z < 0 else f'tail{min(6, int((z - 2.3) / 1.25))}', (0, np.interp(z, [-4.2, -2.6, 0, 2, 11], [7.78, 7.12, 7.18, 7.2, 6.5]), z), (0, np.interp(z, [-4.2, -2.6, 0, 2, 11], [8.02, 7.45, 7.5, 7.5, 6.66]), z + .24), .13, '#2b2619', flat=1.6, rough=.7, tip='#4a4330')
    for i in range(11):
        t = i / 10; z = -5.35 - t * 2.1; x = np.interp(z, [-7.6, -7.2, -5.2], [.22, .36, .55]); L = [.2, .3, .36, .42, .45, .46, .42, .38, .32, .3, .24][i]
        s.spike('head', (x, 6.8, z), (x * .97, 6.74 - L, z + .06), .068, '#a98d5e', (0, 0, .06), mirror=True, tip='#f3e9cf')
        if i % 1 == 0 and i < 10: s.spike('jaw', (x * .82, 6.46, z - .06), (x * .84, 6.5 + L * .62, z), .055, '#a98d5e', (0, 0, .04), mirror=True, tip='#f3e9cf')
    s.eye('head', (.485, 7.49, -5.5), .155, (.92, .08, -.42), '#d98a1c', '#2a1406'); return s

@creature
def bronto():
    base = hide('#4c5560', '#77807f', '#c5bfa9', '#39424c', 11, .55, freq=.6)
    def paint(v, n, ao, dom, names):
        j, h = names.index('jaw'), names.index('head'); return mouth(base(v, n, ao, dom, names), v, ((dom == j) | (dom == h)) * smooth(.12, .04, np.abs(v[:, 1] - 15.02)) * smooth(-10.7, -10.9, v[:, 2]) * .8)
    s = Sculpt('bronto', .085, 46000, paint, folds(.05, .8), soft=.35); s.bone('body', None, (0, 0, 0)); prev, at = 'body', A(0, 7.4, -2.4)
    for i in range(6): prev = s.bone(f'neck{i}', prev, at); at = at + A(0, 1.2 if i else .9, -1.12 if i < 5 else -1.2)
    s.bone('head', prev, (0, 15.3, -9.4)); s.bone('jaw', 'head', (0, 15.05, -9.9)); prev = 'body'
    for i in range(9): prev = s.bone(f'tail{i}', prev, (0, 6.9 - .12 * i, 4.4 + i * 1.6))
    for d, x in (('R', 1), ('L', -1)): s.bone('front' + d, 'body', (x * 1.55, 5.8, -1.7)); s.bone('fshin' + d, 'front' + d, (x * 1.65, 2.9, -1.6)); s.bone('hip' + d, 'body', (x * 1.45, 6.0, 3.1)); s.bone('knee' + d, 'hip' + d, (x * 1.6, 3.1, 2.75))
    s.cone('body', (0, 6.8, 3.2), (0, 6.9, -1.4), 2.05, 1.95, 1.6, (.95, 1.05, 1)); s.ell('body', (0, 6.0, .9), (2.15, 2.0, 3.1), 1.4); s.cone('body', (0, 8.9, 2.6), (0, 8.7, -1.2), .3, .4, 1.2)
    n = [A(0, 7.4, -2.4)] + [A(0, 7.4, -2.4) + A(0, .9 + 1.2 * i, -1.12 * (i + 1)) for i in range(6)]
    for i in range(6): s.cone(f'neck{i}', n[i], n[i + 1] if i < 5 else (0, 15.2, -9.2), 1.5 - i * .17, 1.33 - i * .17, 1.1 if i == 0 else .5, (.86, 1, 1.05))
    s.ell('head', (0, 15.42, -9.7), (.62, .55, .72), .4); s.cone('head', (0, 15.5, -10), (0, 15.22, -11.1), .46, .42, .35, (1, .86, 1)); s.ell('head', (0, 15.72, -10.6), (.3, .3, .42), .35); s.ell('head', (.24, 15.62, -11.2), (.09, .08, .12), .08, mirror=True, cut=True); s.cone('head', (.46, 15.72, -9.75), (.4, 15.66, -10.25), .14, .1, .15, mirror=True)
    s.cone('jaw', (0, 14.95, -9.95), (0, 14.85, -11.0), .34, .3, .25, (1.05, .6, 1)); s.ell('jaw', (0, 15.02, -11), (.9, .045, .95), .04, cut=True)
    for i in range(9): r = lambda q: 1.6 * (1 - q / 9.6) ** 1.25 + .1; s.cone(f'tail{i}', (0, 6.9 - .12 * i, 4.2 + i * 1.6), (0, 6.78 - .12 * i, 5.9 + i * 1.6), r(i), r(i + 1), .9 if i == 0 else .4, (.85, 1.05, 1))
    s.cone('frontR', (1.5, 5.9, -1.7), (1.65, 3.0, -1.6), 1.1, .68, .9, (.8, 1, 1), mirror=True); s.cone('fshinR', (1.65, 3.0, -1.6), (1.65, .55, -1.75), .66, .6, .4, mirror=True); s.cone('fshinR', (1.65, .5, -1.8), (1.65, .3, -1.9), .72, .74, .3, (1, .8, 1), mirror=True)
    s.cone('hipR', (1.4, 6.2, 3.1), (1.6, 3.2, 2.7), 1.45, .8, .9, (.75, 1, 1), mirror=True); s.cone('kneeR', (1.6, 3.2, 2.7), (1.6, .6, 3.0), .78, .62, .4, mirror=True); s.cone('kneeR', (1.6, .5, 2.95), (1.6, .3, 2.8), .76, .78, .3, (1, .8, 1.1), mirror=True)
    for b, z in (('fshinR', -2.55), ('kneeR', 2.05)):
        for x in (-.4, 0, .4): s.spike(b, (1.63 + x, .3, z + abs(x) * .4), (1.63 + x * 1.15, .06, z - .3 + abs(x) * .4), .19, '#5a5148', mirror=True, tip='#8b8072')
    s.eye('head', (.47, 15.6, -9.98), .135, (.95, .05, -.3), '#5a3a18', '#150b04', slit=False); return s

@creature
def ptero():
    B = hide('#5b3a22', '#a3683a', '#e0c49a', '#2e1c12', 21, .4, freq=1.6)
    def paint(v, n, ao, dom, names):
        c, r, d = B(v, n, ao, dom, names); beak = np.isin(dom, [names.index('head'), names.index('jaw')]) * smooth(-4.35, -4.7, v[:, 2]); crest = (dom == names.index('head')) * smooth(1.55, 1.9, v[:, 1] + (v[:, 2] + 3.4) * .1)
        c = mix(c, mix(col('#d9a441') * np.ones((len(v), 1)), col('#33211a'), smooth(-6, -7, v[:, 2])) * (1 + fbm(v, 5)[:, None] * .25), beak); c = mix(c, col('#c2442a') * (1 + fbm(v, 3)[:, None] * .4), crest * .85); return c, r - .25 * beak, d * (1 - beak * .8)
    s = Sculpt('ptero', .042, 26000, paint, folds(.012, 1.6), soft=.12); s.bone('body', None, (0, 0, 0)); s.bone('head', 'body', (0, 1, -3.4)); s.bone('jaw', 'head', (0, .86, -3.8))
    for d, x in (('R', 1), ('L', -1)): s.bone('inner' + d, 'body', (x * .6, .3, -.9)); s.bone('outer' + d, 'inner' + d, (x * 4.9, .3, -1.5)); s.bone('leg' + d, 'body', (x * .45, -.2, 2))
    s.cone('body', (0, 0, -.9), (0, -.05, 1.8), .95, .5, .5, (.95, .9, 1)); s.ell('body', (0, -.25, -.7), (.75, .75, 1.1), .4); s.cone('body', (0, .15, -1.5), (0, .8, -2.7), .5, .36, .5); s.cone('body', (0, .8, -2.7), (0, 1.1, -3.4), .36, .33, .3); s.cone('body', (0, 0, 1.8), (0, .1, 2.7), .35, .05, .3)
    s.ell('head', (0, 1.16, -3.6), (.38, .42, .58), .25); s.cone('head', (0, 1.14, -4.0), (0, .98, -6.9), .3, .035, .25, (.75, 1, 1)); s.cone('head', (0, 1.35, -3.6), (0, 2.45, -1.9), .24, .06, .3, (.35, 1, 1)); s.cone('jaw', (0, .84, -3.9), (0, .8, -6.5), .19, .03, .1, (.85, 1, 1)); s.ell('jaw', (0, .95, -5.6), (.5, .02, 1.5), .03, cut=True)
    s.cone('innerR', (.6, .3, -.9), (2.6, .36, -.75), .34, .22, .45, mirror=True); s.cone('innerR', (2.6, .36, -.75), (4.9, .3, -1.5), .2, .16, .15, mirror=True); s.cone('outerR', (4.9, .3, -1.5), (7.4, .3, -.9), .15, .1, .1, mirror=True); s.cone('outerR', (7.4, .3, -.9), (10.2, .26, .7), .1, .025, .08, mirror=True)
    s.cone('legR', (.4, -.2, 1.8), (.7, -.35, 3.0), .22, .1, .25, mirror=True); s.cone('legR', (.7, -.35, 3.0), (.72, -.3, 4.0), .09, .05, .08, mirror=True)
    for i in range(3): s.spike('outerR', (4.9 + i * .16, .3, -1.6), (4.95 + i * .2, .12, -2.05), .055, '#241a14', mirror=True)
    s.eye('head', (.285, 1.3, -3.82), .115, (.95, .1, -.3), '#e0a020', '#251203', slit=False)
    # wing membrane: a thin veined sheet stretched from the arm back to the leg
    for sg, d in ((1, 'R'), (-1, 'L')):
        P, C, W, I = [], [], [], []; n, m = 40, 12
        for i in range(n + 1):
            x = .55 + (10.2 - .55) * i / n; z0 = np.interp(x, [.5, 2.6, 4.9, 7.4, 10.2], [-.9, -.75, -1.5, -.9, .7]); z1 = np.interp(x, [.5, 1.2, 2.6, 4.9, 7.4, 10.2], [2.5, 2.8, 2.35, 1.6, 1.35, .72])
            for j in range(m + 1):
                t = j / m; p = A(x, .3 - .16 * np.sin(t * np.pi) * np.sin(i / n * np.pi) - .2 * t * (1 - i / n), z0 + (z1 - z0) * t); P.append(p * A(sg, 1, 1)); w = np.clip((x - 4.3) / 1.2, 0, 1); q = np.clip((1.3 - x) / .8, 0, 1); W.append((q, (1 - q) * (1 - w), (1 - q) * w))
                f = float(fbm(p * A(1, 0, .45), 1.4)); vein = float(np.abs(noise(p * A(1, 0, .25), 3.4))); c = mix(col('#b8763f'), col('#6a3a20'), np.array(np.clip(.4 + f * .7 + t * .25, 0, 1))); C.append(c * (.62 + .5 * min(1, vein * 5)))
        a = lambda i, j: i * (m + 1) + j
        for i in range(n):
            for j in range(m): I += [(a(i, j), a(i, j + 1), a(i + 1, j)), (a(i + 1, j), a(i, j + 1), a(i + 1, j + 1))]
        I = np.array(I); w = np.zeros((len(P), len(s.bones))); w[:, [s.idx('body'), s.idx('inner' + d), s.idx('outer' + d)]] = W
        up = np.array([1, 0, 0]); t = np.cross(np.array(P)[I[0, 1]] - np.array(P)[I[0, 0]], np.array(P)[I[0, 2]] - np.array(P)[I[0, 0]]); I = I if t[1] > 0 else I[:, ::-1]
        s.sheet(None, P, I, C, w, .55); s.sheet(None, np.array(P) - A(0, .025, 0), I[:, ::-1], np.array(C) * .8, w, .6)
    return s

@creature
def baby():
    B = hide('#8a8a8a', '#c9c9c9', '#fbf4e4', '#4b4b4b', 31, .9, freq=2)
    s = Sculpt('baby', .035, 15000, B, folds(.01, 2.4), soft=.12); s.bone('body', None, (0, 0, 0))
    s.cone('body', (0, 1.15, .35), (0, 1.25, -.25), .56, .52, .4, (.9, 1, 1)); s.ell('body', (0, 1.0, -.15), (.48, .52, .5), .3); s.cone('body', (0, 1.45, -.3), (0, 2.0, -.45), .36, .33, .3); s.ell('body', (0, 2.25, -.5), (.58, .52, .58), .25); s.cone('body', (0, 2.13, -.8), (0, 2.02, -1.28), .36, .27, .25, (1.05, .85, 1)); s.ell('body', (0, 1.93, -1.25), (.6, .022, .42), .03, cut=True); s.ell('body', (.11, 2.17, -1.5), (.035, .03, .05), .03, mirror=True, cut=True)
    s.cone('body', (0, 1.1, .7), (0, .95, 1.35), .38, .2, .3); s.cone('body', (0, .95, 1.35), (0, 1.05, 2.0), .2, .04, .15); s.cone('body', (.32, 1.05, .2), (.42, .62, -.12), .34, .2, .25, mirror=True); s.cone('body', (.42, .6, -.12), (.4, .25, .16), .17, .1, .12, mirror=True); s.cone('body', (.4, .22, .16), (.42, .1, -.32), .11, .1, .1, (1.3, .8, 1), mirror=True); s.cone('body', (.42, 1.35, -.45), (.52, 1.08, -.72), .1, .06, .12, mirror=True)
    s.cone('body', (.36, 2.56, -.72), (.42, 2.5, -.96), .1, .07, .12, mirror=True)
    for x in (-.1, .02, .14): s.spike('body', (.42 + x, .1, -.4), (.42 + x * 1.2, .03, -.6), .045, '#3a3028', mirror=True)
    s.eye('body', (.4, 2.34, -.82), .195, (.72, .1, -.7), '#c98a24', '#1c0e04', slit=False, pupil=.46, iris_r=.8); return s

# --- arena monsters ----------------------------------------------------------------------
def coat(main, belly, dark, light, fur=1.0, seed=0, tail=None):
    def paint(v, n, ao, dom, names):
        q = v + seed; c = mix(col(main) * np.ones((len(v), 1)), col(dark), smooth(-.1, .75, fbm(q, .9) + n[:, 1] * .25) * .55)
        front = smooth(.05, -.45, n[:, 2]) * smooth(.95, .45, np.abs(v[:, 0])) * np.maximum(smooth(2.0, 1.6, v[:, 1]), smooth(2.75, 2.5, v[:, 1]) * smooth(.62, .4, np.abs(v[:, 0]))); c = mix(c, col(belly), front)
        c = mix(c, col(light), smooth(.2, .7, fbm(q + 9, 2.2)) * .3); L = np.full(len(v), fur)
        if tail is not None: k = smooth(tail[0], tail[1], v[:, 2]); c = mix(c, col(tail[2]), k); L = L * (1 + k * .8)
        face = smooth(-.72, -1.0, v[:, 2]) * smooth(2.0, 2.2, v[:, 1]); L = L * (1 - .72 * face); L = L * smooth(.12, .4, v[:, 1]); nose = smooth(.17, .11, np.linalg.norm((v - A(0, 2.62, -1.42)) / A(1.25, .85, 1), axis=1)); c = mix(c, col('#1d1416'), nose)
        return c * (.55 + .45 * ao)[:, None], np.full(len(v), .7) - .5 * nose, np.full(len(v), .7) * (1 - nose), np.clip(L * (1 - nose) / 2, 0, 1)
    return paint
def chibi(s, iris, ear=None):
    s.bone('body', None, (0, 0, 0)); s.ell('body', (0, 1.2, .05), (.92, 1.0, .85), .4); s.ell('body', (0, .85, .1), (1.0, .75, .92), .4); s.ell('body', (0, 2.72, -.15), (1.02, .9, .92), .35); s.cone('body', (0, 2.5, -.85), (0, 2.46, -1.12), .42, .32, .3, (1.15, .85, 1)); s.ell('body', (0, 2.62, -1.38), (.15, .1, .1), .05)
    s.ell('body', (.45, 2.42, -.75), (.32, .28, .3), .25, mirror=True); s.cone('body', (0, 2.33, -1.42), (0, 2.5, -1.44), .02, .02, .05); s.ell('body', (.13, 2.3, -1.38), (.16, .03, .12), .05, mirror=True, cut=True); s.cone('body', (.8, 1.75, -.25), (1.0, 1.25, -.75), .27, .22, .25, mirror=True); s.ell('body', (.98, 1.18, -.82), (.23, .2, .24), .12, mirror=True); s.ell('body', (.62, .5, .05), (.48, .55, .6), .3, mirror=True); s.ell('body', (.62, .2, -.42), (.36, .22, .56), .2, mirror=True)
    s.eye('body', (.45, 2.86, -.8), .27, (.22, .06, -1), iris, '#120a08', slit=False, pupil=.56, iris_r=.94, white='#e8e0d4')
    for x in (-.18, 0, .18): s.spike('body', (.62 + x, .16, -.92), (.62 + x * 1.1, .05, -1.1), .05, '#3a302a', mirror=True)
@creature
def ember():
    s = Sculpt('ember', .038, 13000, coat('#b0602c', '#f0e2c8', '#6e3418', '#dc9450', 1.0, 3, (1.9, 2.6, '#fff0d0')), folds(.01, 2)); chibi(s, '#e8901c')
    s.cone('body', (.62, 3.35, 0), (.98, 4.35, .1), .4, .06, .25, (1, 1, .5), mirror=True); s.cone('body', (0, .7, .8), (.2, 1.0, 1.7), .3, .5, .3); s.cone('body', (.2, 1.0, 1.7), (.35, 2.2, 2.35), .52, .16, .3); return s
@creature
def zap():
    s = Sculpt('zap', .038, 13000, lambda v, n, ao, d, nm: (lambda r: (mix(r[0], col('#2a1c12'), smooth(4.0, 4.35, v[:, 1])), *r[1:]))(coat('#d8a83c', '#fbf0d6', '#a06a24', '#f4d888', .85, 13)(v, n, ao, d, nm)), folds(.01, 2)); chibi(s, '#7a4a1c')
    s.cone('body', (.58, 3.4, .05), (1.25, 5.0, .25), .33, .13, .25, (1, 1, .55), mirror=True)
    for a, b, r in (((0, .8, .8), (0, 1.0, 1.6), .22), ((0, 1.0, 1.6), (.55, 1.75, 1.7), .3), ((.55, 1.75, 1.7), (-.15, 2.3, 2.1), .33), ((-.15, 2.3, 2.1), (.6, 3.3, 2.3), .4)): s.cone('body', a, b, r, r * 1.05, .06, (1, 1, .55))
    return s
@creature
def bubble():
    def paint(v, n, ao, dom, names):
        q = v; c = mix(col('#4a8db4') * np.ones((len(v), 1)), col('#24587e'), smooth(-.1, .8, n[:, 1] + fbm(q, 1.2) * .35)); front = smooth(.1, -.4, n[:, 2]) * smooth(1.0, .5, np.abs(v[:, 0])) * np.maximum(smooth(2.0, 1.6, v[:, 1]), smooth(2.75, 2.5, v[:, 1])); c = mix(c, col('#dff2f2'), front); c = mix(c, col('#57d0e8'), smooth(.25, .4, noise(q, 4.2)) * smooth(-.2, .4, n[:, 1] + .3) * .8)
        g = smooth(1.12, 1.3, np.abs(v[:, 0])) * smooth(2.1, 2.4, v[:, 1]); c = mix(c, col('#e8607a'), g); c = mix(c, col('#3aa8d8'), smooth(1.2, 2.2, v[:, 2]) * .7); return c * (.5 + .5 * ao)[:, None], np.full(len(v), .42), np.full(len(v), .35), np.zeros(len(v))
    s = Sculpt('bubble', .036, 24000, paint, folds(.008, 2.4)); chibi(s, '#2fc3d6')
    for y, z, l in ((3.3, .1, .95), (2.9, .2, 1.1), (2.5, .25, .9)):
        s.cone('body', (.85, y, z), (.95 + l, y + (y - 2.8) * .9 + .1, z + .3), .17, .05, .12, mirror=True)
        for k in range(4): t = .3 + k * .2; p = A(.85, y, z) + (A(.95 + l, y + (y - 2.8) * .9 + .1, z + .3) - A(.85, y, z)) * t; s.cone('body', p, p + A(.1, .26 - k * .03, .06), .05, .02, .05, mirror=True)
    s.cone('body', (0, 3.45, -.2), (0, 3.6, .7), .1, .14, .3, (.6, 1, 1)); s.cone('body', (0, .9, .8), (0, 1.0, 1.9), .45, .2, .3, (.7, 1, 1)); s.cone('body', (0, 1.0, 1.8), (0, 1.9, 2.7), .3, .1, .25, (.25, 1, 1)); s.cone('body', (0, 1.0, 1.8), (0, .4, 2.6), .28, .1, .25, (.25, 1, 1)); return s
@creature
def leaf():
    s = Sculpt('leaf', .038, 13000, coat('#7d9a4c', '#ece8c4', '#4c6a30', '#b4c870', 1.05, 23), folds(.02, 1.6)); chibi(s, '#6a8a20'); s.ell('body', (.78, 3.42, .05), (.32, .34, .2), .15, mirror=True); s.cone('body', (0, .8, .8), (0, 1.0, 1.3), .3, .25, .2)
    for i in range(16):
        a = i * 2.399; r = .1 + .035 * i; c = A(np.sin(a) * r, 3.62 - r * r * .35, np.cos(a) * r + .02); d = A(np.sin(a) * .62, .62 - i * .028, np.cos(a) * .62); s.spike('body', c, c + d, .2, '#b03a78', (0, -.1, 0), m=6, flat=.25, rough=.5, mirror=False, tip='#ffc4dc')
    for i in range(9): a = i / 9 * 6.283; c = A(np.sin(a) * .62, 3.42, np.cos(a) * .62 + .02); s.spike('body', c, c + A(np.sin(a) * .75, -.05, np.cos(a) * .75), .24, '#2c5a1c', (0, .22, 0), flat=.2, rough=.5, tip='#8cc84a')
    return s
@creature
def puff():
    def paint(v, n, ao, dom, names):
        c = mix(col('#8d88a8') * np.ones((len(v), 1)), col('#4b4668'), smooth(.4, -.7, n[:, 1] + fbm(v, .8) * .6)); face = smooth(1.25, .85, np.hypot(v[:, 0], (v[:, 1] - 2.35) * 1.1)) * smooth(-.7, -1.1, v[:, 2]); c = mix(c, col('#6a6488'), face); return c * (.5 + .5 * ao)[:, None], np.full(len(v), .8), np.full(len(v), .5), np.clip(1 - face * .85, 0, 1)
    s = Sculpt('puff', .06, 14000, paint, lambda p: fbm(p, 1.1, 3) * .16); s.bone('body', None, (0, 0, 0))
    for c, r in (((0, 2.3, 0), 1.6), ((-1.35, 2.0, .1), 1.05), ((1.35, 2.0, .1), 1.05), ((-.75, 3.35, .15), 1.0), ((.8, 3.3, .2), .95), ((0, 3.75, .3), .8), ((0, 1.35, .2), 1.15), ((-2.1, 1.7, .3), .6), ((2.1, 1.75, .3), .6)): s.ell('body', c, (r, r * .92, r), .45)
    s.ell('body', (0, 2.0, -1.5), (.5, .32, .35), .3); s.cone('body', (.3, 3.12, -1.5), (.95, 3.06, -1.25), .13, .1, .2, mirror=True); s.ell('body', (0, 1.82, -1.86), (.26, .05, .2), .06, cut=True); s.eye('body', (.55, 2.6, -1.38), .33, (.14, 0, -1), '#b8a040', '#141208', slit=False, pupil=.52, iris_r=.9, white='#ded8d0')
    for x, z in ((.6, 0), (0, .5), (-.6, -.2)): s.spike('body', (x, .7, z), (x + .12, -.35, z), .2, '#e8a81c', (.25, 0, 0), rough=.2, tip='#fff6b0')
    return s
@creature
def rock():
    def paint(v, n, ao, dom, names):
        c = mix(col('#7c756c') * np.ones((len(v), 1)), col('#4a4643'), smooth(-.4, .5, fbm(v, 1.3))); c = c * (1 + fbm(v, 7)[:, None] * .5); c = mix(c, col('#4f6b26') * (1 + fbm(v, 9)[:, None] * .5), smooth(.45, .9, n[:, 1] + fbm(v, 1.8) * .6) * .85); comb = smooth(4.55, 4.75, v[:, 1]) * smooth(.4, .3, np.abs(v[:, 0])) * (v[:, 2] < 1); wat = smooth(1.05, .85, np.linalg.norm((v - A(0, 3.0, -1.78)) / A(.25, .42, .34), axis=1)); red = np.maximum(comb, wat); c = mix(c, col('#a8281c') * (1 + fbm(v, 4)[:, None] * .5), red); return c * (.35 + .65 * ao)[:, None], .92 - .5 * red, np.ones(len(v)), np.zeros(len(v))
    def crag(p): c = fbm(p, .9, 3) * .14; w = np.abs(noise(p + 5, 1.5)); return c + .1 * smooth(.14, 0, w) + np.abs(noise(p, 3.2)) * .06
    s = Sculpt('rock', .05, 34000, paint, crag); s.bone('body', None, (0, 0, 0)); s.ell('body', (0, 2.0, .1), (1.45, 1.35, 1.6), .3); s.cone('body', (0, 2.6, -.8), (0, 3.7, -1.0), 1.0, .72, .3); s.ell('body', (0, 4.05, -1.05), (.75, .68, .75), .2); s.ell('body', (1.45, 2.15, .3), (.4, .95, 1.25), .15, mirror=True)
    for z, h in ((-1.45, .38), (-1.05, .5), (-.6, .44), (-.2, .32)): s.ell('body', (0, 4.75, z), (.17, h, .27), .08)
    s.ell('body', (0, 3.0, -1.72), (.2, .36, .18), .1)
    for x, y, z in ((-.7, 3.6, 2.2), (0, 4.0, 2.4), (.7, 3.6, 2.2), (-.4, 3.0, 2.5), (.45, 3.0, 2.5)): s.cone('body', (x * .5, 2.3, 1.2), (x, y, z), .5, .3, .15, (.6, 1, 1))
    s.cone('body', (.62, .9, 0), (.68, .25, .05), .3, .24, .15, mirror=True)
    for x in (-.34, 0, .34): s.cone('body', (.68, .2, 0), (.68 + x, .13, -.75), .17, .13, .08, mirror=True)
    s.spike('body', (0, 4.0, -1.6), (0, 3.75, -2.55), .34, '#8a5a18', (0, .12, 0), rough=.3, tip='#e8b850'); s.eye('body', (.44, 4.14, -1.5), .22, (.35, 0, -1), '#c8741c', '#140a04', slit=False, pupil=.5, iris_r=.9, white='#d8d0c4'); return s
@creature
def dragon():
    B = hide('#4a1230', '#8a2440', '#d8b078', '#22081c', 41, .8, belly_at=(-.4, .15), freq=1.2)
    def paint(v, n, ao, dom, names):
        c, r, d = B(v, n, ao, dom, names); front = smooth(.1, -.45, n[:, 2]) * smooth(1.2, .8, np.abs(v[:, 0])) * smooth(3.7, 3.3, v[:, 1]) * smooth(.5, 1, v[:, 1]); c = mix(c, col('#cda468') * (.72 + .4 * smooth(-.7, .3, np.sin(v[:, 1] * 11)))[:, None] * (.5 + .5 * ao)[:, None], front); return c, r, d
    s = Sculpt('dragon', .048, 40000, paint, folds(.02, 1.4)); s.bone('body', None, (0, 0, 0)); s.ell('body', (0, 2.0, 0), (1.45, 1.6, 1.35), .5); s.ell('body', (0, 1.5, -.15), (1.35, 1.2, 1.3), .5); s.cone('body', (0, 3.0, 0), (0, 4.3, -.35), 1.0, .72, .7); s.ell('body', (0, 4.75, -.55), (.88, .78, .85), .3); s.cone('body', (0, 4.6, -1.1), (0, 4.42, -1.95), .6, .46, .35, (1.05, .8, 1)); s.cone('body', (0, 4.12, -.9), (0, 4.0, -1.75), .44, .34, .2, (1.1, .6, 1)); s.ell('body', (0, 4.2, -1.75), (.9, .05, .8), .05, cut=True); s.ell('body', (.2, 4.72, -2.32), (.08, .07, .1), .06, mirror=True, cut=True)
    s.cone('body', (1.1, 2.95, -.2), (1.6, 2.2, -.85), .42, .3, .35, mirror=True); s.cone('body', (1.6, 2.2, -.85), (1.35, 2.0, -1.5), .28, .24, .2, mirror=True); s.ell('body', (1.0, 1.05, .1), (.75, 1.0, .95), .4, mirror=True); s.ell('body', (1.05, .28, -.5), (.5, .3, .85), .25, mirror=True); s.cone('body', (0, 1.2, 1.0), (0, .55, 2.5), .85, .5, .6); s.cone('body', (0, .55, 2.5), (.5, .4, 4.2), .5, .12, .3)
    s.cone('body', (.34, 5.36, -1.18), (.86, 5.34, -.85), .14, .13, .18, mirror=True); s.eye('body', (.5, 4.98, -1.14), .23, (.55, 0, -1), '#ffc21c', '#2a0a04', pupil=.36, iris_r=.8, white='#4a2018')
    s.spike('body', (.55, 5.35, -.35), (1.05, 6.7, .5), .24, '#2a2018', (.25, 0, -.35), n=12, m=12, mirror=True, tip='#c9b48a')
    s.spike('body', (.34, 4.24, -2.1), (.35, 4.02, -2.12), .06, '#d8c8a0', mirror=True)
    for x in (-.25, 0, .25): s.spike('body', (1.08 + x, .2, -1.25), (1.08 + x * 1.1, .05, -1.65), .13, '#1a1410', mirror=True, tip='#5a4a3a'); s.spike('body', (1.33 + x * .5, 1.95, -1.66), (1.3 + x * .6, 1.7, -1.95), .08, '#1a1410', mirror=True, tip='#5a4a3a')
    for i in range(12): t = i / 11; p = A(0, np.interp(t, [0, .2, .5, .75, 1], [5.6, 4.6, 2.9, 1.5, .8]), np.interp(t, [0, .2, .5, .75, 1], [-.35, .42, 1.25, 1.75, 3.2])); s.spike('body', p, p + A(0, .42 - t * .15, .42), .2, '#22081c', flat=.4, tip='#e0803a')
    for sg in (1, -1):  # wings
        f = A(sg, 1, 1); r, e, t = A(.7, 3.2, 1.0), A(2.4, 5.6, 1.6), [A(5.4, 5.4, 2.3), A(4.9, 3.6, 2.6), A(3.6, 2.2, 2.4)]; P, C, I = [], [], []; edges = [t[0], t[1], t[2], A(1.0, 1.7, 1.3)]; n = 10
        for k in range(3):
            b = len(P)
            for i in range(n + 1):
                for j in range(n + 1): u, w = i / n, j / n; q = e + (edges[k] * (1 - w) + edges[k + 1] * w - e) * u; q = q - (q - e) * .16 * np.sin(w * np.pi) * u + A(0, 0, .25) * np.sin(w * np.pi) * u; P.append(q * f); vv = float(fbm(q, 1.6)); C.append(mix(col('#a8402a'), col('#3a0e20'), np.array(np.clip(.35 + vv * .8 + abs(w - .5) * .5, 0, 1))))
            I += [z for i in range(n) for j in range(n) for z in ((b + i * (n + 1) + j, b + i * (n + 1) + j + 1, b + (i + 1) * (n + 1) + j), (b + (i + 1) * (n + 1) + j, b + i * (n + 1) + j + 1, b + (i + 1) * (n + 1) + j + 1))]
        P, C, I = np.array(P), np.array(C), np.array(I); w = np.ones((len(P), 1)); s.sheet(None, P, I, C, w, .5); s.sheet(None, P + A(0, 0, -.02), I[:, ::-1], C * .8, w, .5); s.cone('body', r * f, e * f, .3, .17, .3)
        for q in t: s.cone('body', e * f, q * f, .12, .04, .08)
        s.spike('body', e * f, (e + A(.1, .5, -.2)) * f, .12, '#1a1410', tip='#8a7a5a')
    return s
