"""The Couch Sports cast: two bodies and a wardrobe of hair. See sculpt.py.

People are baked in greys with a dye number in the glow channel (skin, shirt, shorts, hair, trim, shoes);
js/sports/athlete.js mixes the real colours, so one body can be many different people.
Sculpted 4.7 units tall with the arms held away from the sides. The game scales them to real size.
"""
from __main__ import A, np, fbm, noise, smooth, mix, col, creature, Sculpt
SKIN, SHIRT, SHORTS, HAIR, TRIM, SHOES = [k * 40 / 255 for k in range(1, 7)]
W3 = np.ones(3)

def human(name, f, cell=.02, tris=58000):
    """f: 0 for the broader body, 1 for the slimmer one."""
    m = lambda a, b: a + (b - a) * f
    sh, el, ha = A(m(.53, .46), 3.42, 0), A(m(.98, .88), 2.86, .03), A(m(1.4, 1.27), 2.36, -.06)
    def paint(v, n, ao, dom, names):
        x, y, z = np.abs(v[:, 0]), v[:, 1], v[:, 2]; at = lambda *k: np.isin(dom, [i for i, q in enumerate(names) if q.startswith(k)]); L = len(v)
        g = np.full(L, SKIN); c = np.ones((L, 3)); r = np.full(L, .52); d = np.full(L, .25)
        def wear(k, code, tone=1., rough=.86, det=.8): g[k] = code; c[k] = tone; r[k] = rough; d[k] = det
        arm = at('arm'); q = np.stack([x, y, z], 1) - sh; t = q @ (el - sh) / ((el - sh) @ (el - sh)); torso = at('hips', 'spine', 'chest')
        head = at('head', 'neck'); collar = y < 3.70 - .16 * smooth(.05, -.35, z) + x * .12
        wear((torso | (at('neck') & collar)) & (y > 2.36), SHIRT); wear(arm & (t < .62), SHIRT); wear(arm & (t < .62) & (t > .53), TRIM); wear((torso | at('neck')) & collar & (y > 3.62 - .16 * smooth(.05, -.35, z) + x * .12), TRIM)
        wear((torso & (y <= 2.36)) | (at('leg') & (y > 1.42)), SHORTS); wear(at('leg') & (y > 1.42) & (np.abs(x - .47) < .05) & (np.abs(z) < .1), TRIM)
        wear((at('shin', 'foot')) & (y < .62) & (y > .2), TRIM, .95); wear(at('foot') & (y < .27), SHOES, 1., .5, .3); wear(at('foot') & (y < .075), TRIM, 1., .6, .1)
        s = g == SKIN; warm = lambda k, a: c.__setitem__(slice(None), np.where(s[:, None], mix(c, c * A(1.12, .66, .6), k * a), c))
        blob = lambda p, rr: smooth(1.3, .4, np.linalg.norm((np.stack([x, y, z], 1) - A(*p)) / A(*np.broadcast_to(rr, 3)), axis=1))
        warm(blob((.24, 4.1, -.36), .15), .55); warm(blob((0, 4.1, -.52), .1), .55); warm(blob((.42, 4.18, .03), .13), .5); warm(blob(ha + A(.1, -.2, -.05), .2), .3); warm(blob(el, .16), .3); warm(blob((.25, 1.12, -.15), .17), .3)
        lip = head & (z < -.24) & (((x / .155) ** 2 + ((y - 3.935 - x * x * 1.2) / .05) ** 2) < 1); c[lip] = c[lip] * A(1.0, m(.62, .42), m(.6, .45)); r[lip] = .35
        groove = head & (((x / .15) ** 2 + ((y - 3.94 - x * x * 1.4) / .012) ** 2) < 1) & (z < -.3); c[groove] *= .35
        bx = (x - .165) / .115; brow = head & (z < -.2) & (np.abs(bx) < 1) & (np.abs(y - (4.375 + .03 * (1 - bx ** 2) - .012 * bx)) < m(.026, .015) * (1.15 - .45 * bx.clip(0, 1))); g[brow] = HAIR; c[brow] = .8; r[brow] = .8
        scalp = head & (y > 4.32 + smooth(-.05, -.3, z) * .27) & (z > -.38); g[scalp] = HAIR; c[scalp] = .7; r[scalp] = .85
        c = c * (1 + fbm(v, 5, 3)[:, None] * .05) * (.42 + .58 * ao)[:, None]; return np.clip(c, 0, 1), r, d, np.zeros(L), g, np.zeros(L)
    def cloth(p):
        y, x, z = p[..., 1], np.abs(p[..., 0]), p[..., 2]; k = smooth(2.3, 2.5, y) * smooth(3.3, 2.9, y) * smooth(.75, .5, x); a = np.sin(y * 17 + noise(p, 2.2) * 3.4 + x * 5) * .5 + .5
        j = smooth(1.35, 1.6, y) * smooth(2.35, 2.0, y); return k * .017 * a + j * .015 * (np.sin(np.arctan2(z, x - .25) * 5 + y * 3 + noise(p, 2) * 2) * .5 + .5)
    s = Sculpt(name, cell, tris, paint, cloth, soft=.075)
    X = lambda p: np.abs(p[:, 0]); neckline = lambda p: 3.70 - .16 * smooth(.05, -.35, p[:, 2]) + X(p) * .12; only = lambda k, h: np.where(k, h, 9.); face = lambda p: (p[:, 1] > 3.8) & (p[:, 2] < -.15); sleeve = lambda p: (np.stack([X(p), p[:, 1], p[:, 2]], 1) - sh) @ (el - sh) / ((el - sh) @ (el - sh))
    def browline(p): bx = (X(p) - .165) / .115; return only(face(p) & (np.abs(p[:, 1] - 4.38) < .1), np.abs(p[:, 1] - (4.375 + .03 * (1 - bx ** 2) - .012 * bx)) - m(.026, .015) * (1.15 - .45 * bx.clip(0, 1)))
    s.seams = [lambda p: p[:, 1] - 2.36, lambda p: only(X(p) > .45, sleeve(p) - .62), lambda p: only(X(p) > .45, sleeve(p) - .53), lambda p: only(X(p) < .5, p[:, 1] - neckline(p)), lambda p: only(X(p) < .5, p[:, 1] - neckline(p) + .08), lambda p: p[:, 1] - 1.42, lambda p: p[:, 1] - .62, lambda p: p[:, 1] - .27, lambda p: p[:, 1] - .075,
        lambda p: only((p[:, 1] > 1.42) & (p[:, 1] < 2.36), np.abs(X(p) - .47) - .05), lambda p: only((p[:, 1] > 1.42) & (p[:, 1] < 2.36), np.abs(p[:, 2]) - .1), lambda p: only(face(p) & (np.abs(p[:, 1] - 3.95) < .12), np.sqrt((X(p) / .155) ** 2 + ((p[:, 1] - 3.935 - X(p) ** 2 * 1.2) / .05) ** 2) - 1), lambda p: only(face(p) & (np.abs(p[:, 1] - 3.95) < .12), (np.sqrt((X(p) / .15) ** 2 + ((p[:, 1] - 3.94 - X(p) ** 2 * 1.4) / .012) ** 2) - 1) * .1),
        browline, lambda p: only(face(p) & (np.abs(p[:, 1] - 4.38) < .1), X(p) - .05), lambda p: only(face(p) & (np.abs(p[:, 1] - 4.38) < .1), X(p) - .28)]
    s.bone('hips', None, (0, 2.28, 0)); s.bone('spine', 'hips', (0, 2.58, 0)); s.bone('chest', 'spine', (0, 2.98, 0)); s.bone('neck', 'chest', (0, 3.62, .03)); s.bone('head', 'neck', (0, 3.84, 0))
    for k, u in (('R', 1), ('L', -1)):
        F = A(u, 1, 1); s.bone('arm' + k, 'chest', sh * F); s.bone('fore' + k, 'arm' + k, el * F); s.bone('hand' + k, 'fore' + k, ha * F); s.bone('leg' + k, 'hips', (u * .23, 2.18, 0)); s.bone('shin' + k, 'leg' + k, (u * .25, 1.15, -.02)); s.bone('foot' + k, 'shin' + k, (u * .27, .2, .04))
    # Torso in a loose shirt, then shorts that flare over the thighs.
    s.ell('hips', (0, 2.24, .01), (m(.44, .45), .3, .31), .2); s.ell('hips', (.17, 2.2, .13), (.24, .25, .25), .15, mirror=True); s.cone('spine', (0, 2.44, 0), (0, 2.85, 0), m(.42, .37), m(.42, .325), .14, (1.03, 1, .74)); s.ell('chest', (0, 3.16, .01), (m(.53, .42), .42, m(.325, .285)), .25); s.ell('chest', (0, 3.4, .03), (m(.5, .4), .2, .22), .2)
    if f: s.ell('chest', (.17, 3.16, -.2), (.17, .17, .15), .14, mirror=True)
    else: s.ell('chest', (.2, 3.22, -.17), (.25, .19, .16), .18, mirror=True)
    s.ell('armR', sh, (m(.2, .165), m(.2, .165), .19), .18, mirror=True); mid = sh + (el - sh) * .62; s.cone('armR', sh, mid, m(.185, .15), m(.2, .165), .1, mirror=True)
    s.cone('armR', sh + (el - sh) * .4, el, m(.138, .1), m(.108, .085), .04, mirror=True); s.cone('foreR', el, ha, m(.112, .086), m(.07, .058), .1, mirror=True); s.ell('foreR', el + (ha - el) * .28, (m(.125, .092),) * 3, .15, mirror=True)
    # Hand curled as if round a handle that points forward (-z).
    D = (ha - el) / np.linalg.norm(ha - el); U = A(0, 0, -1.); N = np.cross(D, U); N /= np.linalg.norm(N); H = lambda a, b, c: ha + D * a + U * b + N * c; k = m(1, .86)
    s.ell('handR', H(.1, 0, 0), (.095 * k, .1 * k, .105 * k), .08, mirror=True); 
    for i in range(4):
        b = (.075 - i * .052) * k; rr = (.036 - .003 * abs(i - 1)) * k; s.cone('handR', H(.13, b, .035), H(.225, b, .02), rr, rr, .025, mirror=True); s.cone('handR', H(.225, b, .02), H(.235, b, -.07), rr, rr * .95, .02, mirror=True); s.cone('handR', H(.235, b, -.07), H(.165, b, -.105), rr * .95, rr * .85, .02, mirror=True)
    s.cone('handR', H(.06, .075, -.01), H(.13, .125, -.055), .046 * k, .038 * k, .05, mirror=True); s.cone('handR', H(.13, .125, -.055), H(.19, .1, -.105), .038 * k, .032 * k, .03, mirror=True)
    # Legs
    s.cone('legR', (.225, 2.12, 0), (.27, 1.44, -.01), m(.255, .26), m(.255, .25), .12, mirror=True); s.cone('legR', (.25, 1.6, 0), (.25, 1.15, -.02), m(.175, .16), m(.128, .112), .04, mirror=True); s.ell('shinR', (.25, 1.14, -.045), (m(.128, .112), .14, .125), .1, mirror=True)
    s.cone('shinR', (.25, 1.12, -.01), (.27, .25, .04), m(.122, .105), m(.082, .072), .12, mirror=True); s.ell('shinR', (.265, .84, .07), (m(.118, .1), .24, .12), .15, mirror=True); s.cone('shinR', (.268, .3, .035), (.268, .56, .045), .098, .108, .03, mirror=True)
    s.ell('footR', (.27, .17, .07), (.12, .15, .15), .08, mirror=True); s.cone('footR', (.27, .13, .08), (.29, .1, -.3), .115, .095, .1, (1.08, 1, 1), mirror=True); s.ell('footR', (.29, .1, -.3), (.135, .1, .15), .08, mirror=True); s.cone('footR', (.27, .035, .1), (.295, .035, -.33), .125, .13, .02, (1, .3, 1), mirror=True)
    # Neck and head
    s.cone('neck', (0, 3.5, .05), (0, 3.92, .02), m(.175, .125), m(.155, .118), .16); s.cone('neck', (.09, 3.62, .06), (.34, 3.5, .05), .1, .08, .14, mirror=True)
    s.ell('head', (0, 4.32, .03), (.4, .415, .425), .2); s.cone('head', (0, 4.12, -.13), (0, 3.9, -.24), m(.33, .315), m(.2, .15), .2, (1, 1, .85)); s.ell('head', (m(.21, .18), 3.96, -.06), (m(.14, .11), .13, .17), .14, mirror=True); s.ell('head', (0, 3.83, -.33), (m(.12, .085), .075, .08), .12); s.ell('head', (.21, 4.1, -.27), (.12, .1, .11), .12, mirror=True)
    s.cone('head', (0, 4.27, -.385), (0, 4.12, -.485), .042, m(.068, .055), .09); s.ell('head', (.05, 4.1, -.44), (.042, .037, .05), .04, mirror=True); s.ell('head', (0, 3.965, -.405), (.115, .035, .055), .05); s.ell('head', (0, 3.905, -.4), (.095, .036, .055), .045); s.cone('head', (.06, 4.385, -.355), (.26, 4.385, -.3), .05 - .015 * f, .04 - .012 * f, .1, mirror=True)
    s.ell('head', (.165, 4.24, -.44), (.1, .075, .07), .1, mirror=True, cut=True); s.ell('head', (.405, 4.17, .04), (.05, .125, .085), .05, mirror=True); s.ell('head', (.45, 4.18, .02), (.025, .075, .045), .04, mirror=True, cut=True)
    n = len(s.extra); s.eye('head', (.163, 4.235, -.3), m(.098, .108), (.07, 0, -1), '#8a6a44', '#120c0a', white='#efe9e4', pupil=.42, iris_r=.62, lid='#ffffff', open=m(33, 40), low=40, out=.5)
    for i, e in enumerate(s.extra[n:]):
        if e['keep']:
            e['glow'] = SKIN; e['rough'] = .5; e['det'] = .1; T = e['C'].max(1) < .5
            if f: e['C'][T] = A(.02, .015, .015); e['glow'] = np.where(T, 0, SKIN)
        else: e['glow'] = 0
    return s
@creature
def man(): return human('man', 0)
@creature
def woman(): return human('woman', 1)

@creature
def man_lo(): return human('man_lo', 0, .032, 9000)  # for people further away
@creature
def woman_lo(): return human('woman_lo', 1, .032, 9000)

# --- hair: each is worn by the head, sculpted in place ----------------------------------------
def hair(name, parts, strands=.02, freq=26, way=lambda p: np.arctan2(p[..., 0], p[..., 2] - .05) + p[..., 1] * .25, cell=.026, tris=5200, face=True):
    def paint(v, n, ao, dom, names): t = np.sin(way(v) * freq + fbm(v, 3) * 5) * .5 + .5; k = (.55 + .5 * t) * (.35 + .65 * ao) * (.9 + .2 * smooth(3.9, 4.7, v[:, 1])); z = np.zeros(len(v)); return W3 * np.clip(k, 0, 1)[:, None], z + .5, z, z, z + HAIR, z
    s = Sculpt(name, cell, tris, paint, lambda p: -strands * (np.sin(way(p) * freq + fbm(p, 3) * 5) * .5 + .5), soft=.1); s.bone('head', None, (0, 0, 0)); parts(s)
    if face: s.ell('head', (0, 4.02, -.42), (.36, .42, .3), .1, cut=True)
    return s
cap = lambda s, g=0, low=4.2: (s.ell('head', (0, 4.37, .06), (.43 + g, .42 + g, .445 + g), .1), s.ell('head', (0, 3.98, -.18), (.8, .36, .4), .08, cut=True))
def _short(s): cap(s); s.ell('head', (0, 4.2, .2), (.42, .33, .3), .1); [s.ell('head', (x, 4.74 - abs(x) * .22, -.2 - .06 * np.cos(x * 9)), (.17, .11, .22), .1, rot=.35) for x in (-.24, -.08, .1, .25)]
def _pony(s): cap(s, .01); s.ell('head', (0, 4.2, .18), (.425, .34, .3), .1); s.ell('head', (0, 4.52, .5), (.1, .1, .09), .06); s.cone('head', (0, 4.53, .55), (.02, 4.36, .82), .12, .17, .1); s.cone('head', (.02, 4.36, .82), (.03, 3.9, .87), .17, .15, .1); s.cone('head', (.03, 3.9, .87), (0, 3.5, .76), .15, .03, .1); s.ell('head', (.2, 4.6, -.24), (.24, .12, .18), .1); s.ell('head', (-.16, 4.62, -.24), (.2, .1, .18), .1)
def _bob(s): cap(s, .02); s.ell('head', (0, 4.1, .16), (.47, .46, .36), .14); s.cone('head', (.41, 4.3, -.02), (.42, 3.82, -.06), .12, .1, .12, mirror=True); s.ell('head', (.12, 4.57, -.28), (.32, .13, .17), .1); s.ell('head', (-.26, 4.5, -.24), (.15, .15, .15), .1)
def _curls(s):
    R = np.random.RandomState(4)
    for i in range(130):
        a, h = i * 2.39996, 1 - i / 130 * 1.25; q = np.sqrt(max(0, 1 - h * h)); p = A(np.cos(a) * q, h, np.sin(a) * q); c = A(0, 4.36, .1) + p * A(.47, .47, .47)
        if c[2] < -.2 and c[1] < 4.56: continue
        s.ell('head', c + R.randn(3) * .015, (.115 + R.rand() * .035,) * 3, .02)
def _bun(s): cap(s, .005); s.ell('head', (0, 4.22, .18), (.42, .32, .3), .1); s.ell('head', (0, 4.86, .22), (.21, .19, .21), .06)
def _swept(s): cap(s, .005); s.ell('head', (0, 4.25, .22), (.41, .32, .28), .1); s.cone('head', (-.3, 4.62, -.22), (.26, 4.8, -.2), .1, .15, .14); s.cone('head', (-.2, 4.74, .1), (.28, 4.82, .08), .13, .13, .14)
def _beard(s): s.cone('head', (.31, 4.12, -.06), (.24, 3.92, -.16), .07, .1, .1, mirror=True); s.ell('head', (0, 3.84, -.26), (.24, .15, .2), .12); s.cone('head', (.17, 3.95, -.33), (.04, 4.03, -.45), .05, .035, .06, mirror=True); s.ell('head', (0, 3.935, -.5), (.105, .05, .12), .03, cut=True)
over = lambda p: p[..., 0] * 1.3 + p[..., 2] * .3
for nm, fn, kw in (('hair_short', _short, {}), ('hair_pony', _pony, {}), ('hair_bob', _bob, {}), ('hair_curls', _curls, dict(strands=.004, freq=34, face=False, tris=12000)), ('hair_bun', _bun, {}), ('hair_swept', _swept, dict(way=lambda p: p[..., 2] * 1.1 + p[..., 0] * .2)), ('hair_beard', _beard, dict(strands=.012, freq=22, way=lambda p: p[..., 0] * 2.2, face=False, cell=.022, tris=3000))):
    f = lambda nm=nm, fn=fn, kw=kw: hair(nm, fn, **kw); f.__name__ = nm; creature(f)
