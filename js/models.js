// Characters and vehicles, all built from simple shapes. Everything faces -z.
import { THREE, V, geo, part, limb, build, group, glow, rand } from './kit.js';
const { ball, box, cone, cyl, sphere, torus } = geo;

const eye = (x, y, z, r, iris = '#1b1b1b', face = -1) => [
  part(sphere(r, 12, 10), '#ffffff', [x, y, z], [0, 0, 0], 1, true),
  part(sphere(r * .62, 10, 8), iris, [x + Math.sign(x) * r * .32, y, z + face * r * .52], [0, 0, 0], 1, true),
  part(sphere(r * .2, 6, 6), '#ffffff', [x + Math.sign(x) * r * .4, y + r * .35, z + face * r], [0, 0, 0], 1, true),
];
function teeth(n, w, y, z0, z1, down) {
  const out = [];
  for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const k = i / (n - 1); out.push(part(cone(.11, .32, 4), '#fffbea', [s * w * (1 - k * .25), y, z0 + (z1 - z0) * k], [down ? Math.PI : 0, 0, 0])); }
  return out;
}
function tailChain(parent, at, n, r, len, color, belly) {
  const segs = []; let p = parent, pos = at;
  for (let i = 0; i < n; i++) {
    const a = r * (1 - i / n), b = r * (1 - (i + 1) / n) + .05, g = group(p, pos);
    g.add(build([limb([0, 0, -.2], [0, 0, len], a, b, color), part(cone(.16 * (1 - i / n) + .06, .55, 4), belly, [0, a * .95 + .1, len * .4])]));
    segs.push(g); p = g; pos = [0, 0, len * .92];
  }
  return segs;
}
function leg(parent, [x, y, z], h, r, color, claw) {
  const hip = group(parent, [x, y, z]);
  hip.add(build([limb([0, .3, 0], [0, -h * .5, -h * .1], r * 1.25, r * .7, color), part(ball(r * 1.3), color, [0, 0, 0], [0, 0, 0], [.8, 1.15, 1.1])]));
  const knee = group(hip, [0, -h * .5, -h * .1]);
  knee.add(build([limb([0, .1, 0], [0, -h * .5, h * .1], r * .75, r * .5, color), part(box(r * 1.5, r * .5, r * 2.2), color, [0, -h * .5 + r * .2, -r * .3]),
    ...[-1, 0, 1].map(i => part(cone(r * .2, r * .7, 4), claw, [i * r * .5, -h * .5 + r * .15, -r * 1.6], [-Math.PI / 2, 0, 0]))]));
  return { hip, knee };
}

export function trex(C = { main: '#4fa35a', dark: '#2f6b45', belly: '#e6d68e' }) {
  const root = new THREE.Group(), body = group(root, [0, 0, 0]);
  body.add(build([
    part(ball(2.1, 2), C.main, [0, 5.2, .2], [.12, 0, 0], [.95, .98, 1.55]), part(ball(1.8, 2), C.belly, [0, 4.75, -.5], [.15, 0, 0], [.88, .9, 1.4]),
    limb([0, 5.8, -1.8], [0, 7.3, -4], 1.5, .95, C.main), limb([0, 5.2, -2.2], [0, 6.8, -4.1], 1.1, .8, C.belly),
    ...[0, 1, 2, 3].map(i => { const k = i / 3.4; return part(torus(1.36 - k * .5, .17, 4, 12), C.dark, [0, 5.95 + k * 1.5, -2 - k * 2.2], [.62, 0, 0], [1.02, 1.02, 1]); }), ...[0, 1, 2].map(i => part(cone(.26, .8, 4), C.dark, [0, 7.35 + i * .45, -1.9 - i * .7], [-.5, 0, 0])),
    ...[-2.9, -1.7, -.4, .9, 2.1].map((z, i) => part(cone(.3, .9, 4), C.dark, [0, [7.1, 7.0, 7.4, 7.25, 6.9][i], z], [.15, 0, 0])),
    ...[-1, 1].flatMap(s => [limb([s * 1.4, 4.9, -2.6], [s * 1.6, 4, -3.4], .3, .2, C.main), limb([s * 1.6, 4, -3.4], [s * 1.35, 3.9, -4], .18, .1, C.main)]),
  ]));
  const head = group(body, [0, 7.5, -4.2]);
  head.add(build([
    part(ball(1.05, 2), C.main, [0, .15, -.3], [0, 0, 0], [1, .92, 1.1]), part(box(1.55, .85, 2.2), C.main, [0, .05, -1.7], [.06, 0, 0]),
    part(box(1.25, .3, 1.7), C.dark, [0, .55, -1.5], [.1, 0, 0]), ...[-1, 1].flatMap(s => [part(box(.35, .25, .8), C.dark, [s * .72, .82, -.6], [.2, 0, s * -.2]), part(ball(.1, 0), '#1c3324', [s * .35, .4, -2.8])]),
    ...eye(-.82, .5, -.72, .3, '#e08a14'), ...eye(.82, .5, -.72, .3, '#e08a14'), ...teeth(5, .68, -.48, -.9, -2.65, true),
  ]));
  const jaw = group(head, [0, -.35, -.2]);
  jaw.add(build([part(box(1.35, .32, 2.3), C.belly, [0, -.22, -1.3]), part(box(.8, .1, 1.7), '#e2556a', [0, -.04, -1.2]), ...teeth(4, .58, .04, -.9, -2.3)]));
  const tail = tailChain(body, [0, 5.4, 2.9], 6, 1.35, 1.5, C.main, C.dark), legs = [leg(root, [-1.35, 4.5, .5], 4.3, .85, C.main, '#fff3cf'), leg(root, [1.35, 4.5, .5], 4.3, .85, C.main, '#fff3cf')];
  return {
    root, head, seat: [[0, 8.1, -1.2], [0, 7.9, .3], [0, 7.6, 1.8], [0, 7, 3.2]], cam: { p: [0, 10.4, 2.6], look: [0, 6.6, -14] }, stride: 1.75,
    pose(t, run, roar = 0) {
      const a = t * 9; body.position.y = Math.abs(Math.sin(a)) * .3 * run; body.rotation.z = Math.sin(a) * .03 * run;
      legs.forEach((l, i) => { const s = Math.sin(a + i * Math.PI); l.hip.rotation.x = s * .75 * run; l.knee.rotation.x = -Math.max(0, Math.cos(a + i * Math.PI)) * .9 * run; });
      head.rotation.x = Math.sin(a * 2) * .06 * run + roar * .4; head.rotation.y = Math.sin(t * .9) * .1 * (1 - roar); jaw.rotation.x = -.12 - Math.abs(Math.sin(t * 2)) * .06 - roar * .6;
      tail.forEach((s, i) => { s.rotation.y = Math.sin(t * 4 - i * .6) * .13; s.rotation.x = i ? -.05 : .06; });
    },
  };
}

export function bronto(C = { main: '#5b8fd6', dark: '#365ea1', belly: '#cfe3f7' }) {
  const root = new THREE.Group(), body = group(root);
  body.add(build([part(ball(2.8, 2), C.main, [0, 6.6, .8], [0, 0, 0], [.95, .92, 1.5]), part(ball(2.5, 2), C.belly, [0, 6.05, .7], [0, 0, 0], [.88, .86, 1.4]),
    ...[[1.3, 8.6, 1], [-1.5, 8.4, 2.2], [.4, 9.1, 2.6], [-.6, 9.2, 0], [1.8, 8, 2.8]].map(p => part(ball(.42), C.dark, p, [0, 0, 0], [1, .4, 1]))]));
  const neck = []; let p = body, at = [0, 7.4, -2.4];
  for (let i = 0; i < 6; i++) { const g = group(p, at), r = 1.45 - i * .15; g.add(build([limb([0, -.1, .1], [0, 1.15, -1.15], r, r - .16, C.main), part(ball(r - .1), C.main), part(ball(.34), C.dark, [i % 2 ? .4 : -.4, .5 + r * .62, -.5 + r * .55], [.8, 0, 0], [1.3, .5, 1]), limb([0, -.35, -.1], [0, .8, -1.35], r * .75, r * .66, C.belly)])); neck.push(g); p = g; at = [0, 1.12, -1.12]; }
  const head = group(p, [0, 1.2, -1.2]);
  head.add(build([part(ball(.95, 2), C.main, [0, .1, -.4], [0, 0, 0], [.95, .85, 1.25]), part(ball(.68, 2), C.belly, [0, -.18, -1.25], [0, 0, 0], [1, .72, 1]), part(ball(.09, 0), '#27406b', [-.25, .15, -1.8]), part(ball(.09, 0), '#27406b', [.25, .15, -1.8]), ...eye(-.72, .45, -.6, .26), ...eye(.72, .45, -.6, .26)]));
  const jaw = group(head, [0, -.4, -.4]); jaw.add(build([part(box(.95, .16, 1.2), C.belly, [0, -.08, -.6])]));
  const tail = tailChain(body, [0, 6.6, 4.2], 8, 1.5, 1.6, C.main, C.dark);
  const legs = [[-1.7, 5, -1.6], [1.7, 5, -1.6], [-1.7, 5, 3], [1.7, 5, 3]].map(q => leg(root, q, 4.8, 1, C.main, '#e9f3ff'));
  return {
    root, head, seat: [[0, 9.7, -.4], [0, 9.8, 1], [0, 9.6, 2.4], [0, 9, 3.7]], cam: { p: [0, 14.2, 7.5], look: [0, 9.8, -14] }, stride: 1.2,
    pose(t, run, roar = 0) {
      const a = t * 6; body.position.y = Math.abs(Math.sin(a)) * .22 * run; body.rotation.z = Math.sin(a) * .025 * run;
      legs.forEach((l, i) => { const f = a + [0, 1, 1, 0][i] * Math.PI; l.hip.rotation.x = Math.sin(f) * .5 * run; l.knee.rotation.x = -Math.max(0, Math.cos(f)) * .5 * run; });
      neck.forEach((n, i) => { n.rotation.x = Math.sin(t * 1.6 - i * .4) * .03 - (i > 2 ? .2 : -.02) + roar * .05; n.rotation.z = Math.sin(t * 1.1 - i * .3) * .05; });
      head.rotation.x = .2 + roar * .3; jaw.rotation.x = -.05 - roar * .6; tail.forEach((s, i) => { s.rotation.y = Math.sin(t * 2.5 - i * .5) * .12; s.rotation.x = i < 3 ? .1 : -.06; });
    },
  };
}

export function ptero(C = { main: '#e8743b', dark: '#a83d2a', belly: '#ffd9a0' }) {
  const root = new THREE.Group(), body = group(root);
  body.add(build([part(ball(1.3, 2), C.main, [0, 0, .3], [0, 0, 0], [.85, .75, 1.9]), part(ball(1.05, 2), C.belly, [0, -.3, .2], [0, 0, 0], [.85, .75, 1.8]), limb([0, .1, -1.8], [0, .9, -3.4], .7, .45, C.main),
    ...[-1, 1].flatMap(s => [limb([s * .5, -.3, 2.2], [s * .6, -.4, 3.9], .25, .12, C.dark), part(box(.5, .08, .5), C.dark, [s * .6, -.42, 4.1])]), limb([0, 0, 2.4], [0, .1, 3.6], .4, .05, C.main)]));
  const head = group(body, [0, 1, -3.5]);
  head.add(build([part(ball(.72, 2), C.main, [0, .1, -.1], [0, 0, 0], [.85, .85, 1.1]), part(cone(.42, 2.9, 6), '#ffc94d', [0, .08, -1.9], [-Math.PI / 2, 0, 0], [1, 1, .6]), part(cone(.36, 2.5, 4), C.dark, [0, .85, 1.1], [1.15, 0, 0], [.45, 1, 1]), ...eye(-.52, .35, -.35, .22), ...eye(.52, .35, -.35, .22)]));
  const jaw = group(head, [0, -.18, -.4]); jaw.add(build([part(cone(.34, 2.5, 6), '#f0a92e', [0, 0, -1.3], [-Math.PI / 2, 0, 0], [1, 1, .4])]));
  const membrane = (pts, color) => { const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, z))); return part(new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: false }).rotateX(Math.PI / 2), color); };
  const wings = [-1, 1].map(s => {
    const inner = group(body, [s * .9, .35, -.4]), outer = group(inner, [s * 4.2, 0, 0]);
    inner.add(build([limb([0, 0, -.6], [s * 4.2, 0, -1.2], .3, .2, C.dark), membrane([[0, -.7], [s * 4.2, -1.2], [s * 4.2, 2.1], [s * 2, 2.5], [0, 2]], C.belly)]));
    outer.add(build([limb([0, 0, -1.2], [s * 5, 0, .8], .2, .06, C.dark), membrane([[0, -1.2], [s * 5, .8], [s * 2.4, 1.5], [0, 2.1]], C.main), ...[0, 1, 2].map(i => part(cone(.1, .5, 4), '#fff3cf', [s * (.1 + i * .2), 0, -1.5], [-Math.PI / 2, 0, 0]))]));
    return { inner, outer, s };
  });
  return {
    root, head, seat: [[0, 1.45, -1], [0, 1.45, .3], [0, 1.35, 1.5], [0, 1, 2.6]], cam: { p: [0, 4.3, 7.4], look: [0, .4, -14] }, fly: true, stride: 0,
    pose(t, run, roar = 0) {
      const f = Math.sin(t * 6), glide = .35 + .65 * run; for (const w of wings) { w.inner.rotation.z = w.s * (f * .45 * glide + .1); w.outer.rotation.z = w.s * (Math.sin(t * 6 - .9) * .5 * glide - .08); }
      body.position.y = -f * .3 * glide; head.rotation.x = roar * .4; head.rotation.y = Math.sin(t) * .15; jaw.rotation.x = -.05 - roar * .5;
    },
  };
}
export const DINOS = {
  trex: { make: trex, name: 'T-Rex', icon: '🦖', say: 'The mighty T-Rex!' },
  bronto: { make: bronto, name: 'Longneck', icon: '🦕', say: 'The gentle giant Longneck!' },
  ptero: { make: ptero, name: 'Pterodactyl', icon: '🪽', say: 'The soaring Pterodactyl!' },
};

export function babyDino(color) {
  const dark = '#' + new THREE.Color(color).multiplyScalar(.55).getHexString(), g = new THREE.Group();
  g.add(build([part(ball(.75, 2), color, [0, .95, .15], [0, 0, 0], [.9, 1, 1.05]), part(ball(.55, 2), '#fff0c9', [0, .85, -.2], [0, 0, 0], [.85, .95, .8]), part(ball(.8, 2), color, [0, 2, -.25], [0, 0, 0], [1, .9, 1]), part(ball(.45, 2), color, [0, 1.75, -.95], [0, 0, 0], [1.1, .75, .8]),
    ...eye(-.45, 2.2, -.8, .27), ...eye(.45, 2.2, -.8, .27), limb([0, .7, .6], [0, .5, 1.7], .4, .08, color), ...[-1, 1].flatMap(s => [part(box(.4, .4, .6), color, [s * .4, .2, -.05]), limb([s * .55, 1.1, -.4], [s * .75, .9, -.8], .12, .09, color)]), ...[0, 1, 2].map(i => part(cone(.14, .4, 4), dark, [0, 2.75 - i * .55, .15 + i * .42], [.5, 0, 0]))]));
  return g;
}
export function egg(color = '#ffd447') { return build([part(sphere(.62, 14, 10), color, [0, 0, 0], [0, 0, 0], [1, 1.3, 1], true), ...Array.from({ length: 9 }, () => { const a = rand(6.3), h = rand(-.5, .5), r = .62 * Math.sqrt(1 - h * h); return part(ball(.12), '#ff8a3c', [Math.cos(a) * r, h * .8, Math.sin(a) * r]); })]); }

export function starship() {
  const g = new THREE.Group();
  g.add(build([part(cone(1, 5, 8), '#f2f4fa', [0, 0, -2], [-Math.PI / 2, 0, 0], [1, 1, .7]), part(cyl(1, 1.15, 3, 8), '#dfe4f0', [0, 0, 2], [Math.PI / 2, 0, 0], [1, 1, .7]), part(sphere(.7), '#37c8ff', [0, .5, -.6], [0, 0, 0], [.8, .7, 1.7], true),
    ...[-1, 1].flatMap(s => [part(box(3.4, .18, 1.9), '#ff5a4f', [s * 2.3, -.1, 1.9], [0, s * -.35, s * .12]), limb([s * 3.9, .1, 3.2], [s * 3.9, .1, -.9], .16, .1, '#6c7690'), part(cyl(.5, .6, 1.5), '#6c7690', [s * .95, .05, 3.4], [Math.PI / 2, 0, 0])]), part(box(.16, 1.5, 1.3), '#ff5a4f', [0, 1.1, 2.9], [-.35, 0, 0])]));
  for (const s of [-1, 1]) { const f = glow('#59c8ff', 2.4); f.position.set(s * .95, .05, 4.4); g.add(f); }
  return g;
}
export function saucer(color = '#a06bff') {
  const g = new THREE.Group();
  g.add(build([part(sphere(2, 20, 8), '#8b93ad', [0, 0, 0], [0, 0, 0], [1, .28, 1], true), part(torus(1.7, .24, 6, 20), color, [0, 0, 0], [Math.PI / 2, 0, 0]), part(sphere(.95, 16, 10), '#8dffb0', [0, .45, 0], [0, 0, 0], [1, .85, 1], true),
    part(sphere(.4), '#fff', [0, .75, .72], [0, 0, 0], 1, true), part(sphere(.2), '#111', [0, .78, 1.08], [0, 0, 0], 1, true), ...Array.from({ length: 8 }, (_, i) => part(ball(.16), i % 2 ? '#ffe04d' : '#ff5f8f', [Math.cos(i * .785) * 1.95, -.05, Math.sin(i * .785) * 1.95])), limb([0, 1.2, 0], [0, 1.9, 0], .05, .05, '#8b93ad'), part(ball(.17), '#ff5f8f', [0, 1.95, 0])]));
  return g;
}

// --- battle monsters ------------------------------------------------------------------------
export const MONSTERS = {
  ember: { name: 'Embertail', icon: '🔥', color: '#ff6a3d', belly: '#ffd98a', dark: '#b5301f', type: 'fire', moves: ['Fire Flick', 'Mega Inferno'], shot: '🔥', fx: ['#ff6a3d', '#ffc23d', '#fff0a0'] },
  bubble: { name: 'Bubbloon', icon: '💧', color: '#3fa9f5', belly: '#d8f3ff', dark: '#1f5fb0', type: 'water', moves: ['Bubble Pop', 'Mega Tsunami'], shot: '💧', fx: ['#3fa9f5', '#a8e6ff', '#ffffff'] },
  zap: { name: 'Zapkit', icon: '⚡', color: '#ffd23d', belly: '#fff6cf', dark: '#8a5a12', type: 'zap', moves: ['Zip Zap', 'Mega Thunder'], shot: '⚡', fx: ['#ffe14d', '#ffffff', '#ffb01f'] },
  leaf: { name: 'Thornling', icon: '🍃', color: '#5cc85a', belly: '#e6f8b8', dark: '#2c7a3a', type: 'leaf', moves: ['Leaf Flip', 'Mega Vines'], shot: '🍃', fx: ['#5cc85a', '#b8f06a', '#ff8fc0'] },
};
export function monster(key) {
  const M = MONSTERS[key], root = new THREE.Group(), body = group(root), c = M.color, S = (r, col, p, s = 1) => part(sphere(r), col, p, [0, 0, 0], s, true);
  const P = [S(1, c, [0, 1.15, 0], [1, 1.05, .95]), S(.8, M.belly, [0, 1.05, -.28], [.9, .95, .9]), S(1.05, c, [0, 2.65, -.1], [1.08, .95, 1]), S(.35, M.belly, [0, 2.35, -1], [1.3, .8, .8]), S(.1, '#3a2430', [0, 2.5, -1.27]),
    ...eye(-.48, 2.85, -.88, .3, M.dark), ...eye(.48, 2.85, -.88, .3, M.dark), ...[-1, 1].flatMap(s => [S(.32, c, [s * .95, 1.45, -.4], [.8, 1.3, .8]), S(.42, M.dark, [s * .55, .25, -.2], [1, .6, 1.4]), S(.17, '#ff9aa8', [s * .8, 2.45, -.85], [1, .7, .5])])];
  if (key === 'ember') P.push(...[-1, 1].map(s => part(cone(.38, 1.2, 5), M.dark, [s * .7, 3.7, 0], [0, 0, s * -.35])), limb([0, .8, .8], [0, 1.5, 2], .35, .2, c), part(cone(.5, 1.3, 6), '#ffb02e', [0, 2.2, 2.1]), part(cone(.3, .8, 6), '#fff0a0', [0, 2.1, 1.95]));
  if (key === 'bubble') P.push(...[-1, 1].map(s => part(cone(.55, 1.1, 4), '#a8e6ff', [s * 1.35, 2.9, .1], [0, 0, s * -1.3], [1, 1, .3])), part(cone(.5, 1.2, 4), '#a8e6ff', [0, 3.75, .1], [-.3, 0, 0], [.3, 1, 1]), part(cone(.8, 1.2, 4), '#a8e6ff', [0, 1.1, 1.5], [-1.4, 0, 0], [.3, 1, 1]));
  if (key === 'zap') P.push(...[-1, 1].flatMap(s => [part(cone(.36, 1.7, 5), c, [s * .8, 4, 0], [0, 0, s * -.4]), part(cone(.22, .6, 5), M.dark, [s * 1.02, 4.52, 0], [0, 0, s * -.4])]), part(box(.7, .22, .8), M.dark, [0, 1.1, 1.2], [.5, 0, 0]), part(box(.75, .22, 1), c, [0, 1.7, 1.55], [-.9, 0, 0]), part(box(1, .22, 1.1), c, [0, 2.3, 2.1], [.2, 0, 0]));
  if (key === 'leaf') P.push(...[0, 1, 2, 3, 4].map(i => part(cone(.35, 1.1, 4), i % 2 ? '#ff8fc0' : '#ffc2dd', [Math.cos(i * 1.257) * .5, 3.75, Math.sin(i * 1.257) * .5 + .05], [Math.sin(i * 1.257) * 1, 0, -Math.cos(i * 1.257) * 1], [1, 1, .4])), S(.3, '#ffe14d', [0, 3.75, 0]), limb([0, .9, .8], [0, 1.7, 1.8], .22, .12, M.dark), part(cone(.55, 1.2, 4), '#3fa94a', [0, 2.2, 2], [.4, 0, 0], [1, 1, .3]));
  body.add(build(P)); return { root, body, M };
}

export const FOES = [
  { id: 'puff', name: 'Grumpuff', icon: '🌩️', weak: 'fire', hp: 9, size: 1.7, album: 'The grumpy storm cloud', make: () => { const S = (r, c, p) => part(sphere(r), c, p, [0, 0, 0], 1, true), c = '#8f7fd6';
    return [S(1.5, c, [0, 2.2, 0]), S(1.1, '#a598e6', [-1.3, 2, .1]), S(1.1, '#a598e6', [1.3, 2, .1]), S(1, '#b9aef0', [-.6, 3.2, .1]), S(1, '#b9aef0', [.7, 3.15, .2]), S(.8, c, [0, 1.3, .2]), ...eye(-.6, 2.5, 1.25, .42, '#1b1b1b', 1), ...eye(.6, 2.5, 1.25, .42, '#1b1b1b', 1), part(box(.95, .2, .25), '#3c3275', [-.65, 3, 1.5], [0, 0, -.4]), part(box(.95, .2, .25), '#3c3275', [.65, 3, 1.5], [0, 0, .4]), part(torus(.35, .1, 6, 12), '#3c3275', [0, 1.6, 1.42]), ...[-.7, 0, .7].map(x => part(cone(.2, .9, 4), '#ffe14d', [x, .4, .2], [Math.PI, 0, 0]))]; } },
  { id: 'rock', name: 'Rockadoodle', icon: '🐓', weak: 'water', hp: 12, size: 1.75, album: 'The boulder that crows', make: () => { const c = '#9a8f86', d = '#6e655f';
    return [part(ball(1.6), c, [0, 1.9, 0], [.3, .5, 0]), part(ball(.95), c, [0, 3.7, .4], [.5, 0, 0]), ...[-.5, 0, .5].map((z, i) => part(ball(.4, 0), '#e8413c', [0, 4.7 - Math.abs(z) * .4, .4 + z], [i, 0, 0])), part(cone(.38, 1, 4), '#ffb02e', [0, 3.6, 1.6], [Math.PI / 2, 0, 0]), part(ball(.25, 0), '#e8413c', [0, 3, 1.3]), ...eye(-.45, 4, 1.05, .28, '#1b1b1b', 1), ...eye(.45, 4, 1.05, .28, '#1b1b1b', 1), ...[-1, 1].flatMap(s => [part(ball(.9, 0), d, [s * 1.6, 2, -.1], [0, 0, s * .4], [.5, 1.2, 1.1]), limb([s * .6, 1, .1], [s * .7, 0, .2], .22, .18, '#ffb02e'), part(box(.7, .18, 1), '#ffb02e', [s * .7, .1, .5])]), ...[-.6, 0, .6].map((x, i) => part(ball(.6, 0), ['#5cc85a', '#3fa9f5', '#ff8a3c'][i], [x, 3 + (i % 2) * .5, -1.7], [i, 0, 0], [.6, 1.5, .6]))]; } },
  { id: 'dragon', name: 'Kaboomasaur', icon: '🐲', weak: 'leaf', hp: 17, size: 2.1, boss: true, album: 'King of the mountain', make: () => { const c = '#c4338c', d = '#6d1b66', b = '#ffd6a0', S = (r, col, p, s) => part(sphere(r), col, p, [0, 0, 0], s || 1, true);
    return [S(1.6, c, [0, 2, 0], [1, 1.15, 1]), S(1.35, b, [0, 1.9, .5], [.9, 1.05, .9]), limb([0, 3, 0], [0, 4.2, .4], .9, .7, c), S(1, c, [0, 4.7, .5], [1.1, .9, 1]), part(box(1.2, .6, 1.2), c, [0, 4.4, 1.5]), part(box(1.05, .22, 1), b, [0, 3.95, 1.45], [.2, 0, 0]), ...teeth(4, .5, 4.05, 1, 2, true), ...eye(-.6, 5.05, 1.15, .3, '#1b1b1b', 1), ...eye(.6, 5.05, 1.15, .3, '#1b1b1b', 1),
      ...[-1, 1].flatMap(s => [part(cone(.28, 1.4, 5), '#ffe9b0', [s * .7, 5.8, -.1], [-.4, 0, s * -.3]), part(box(.75, .18, .25), d, [s * .6, 5.42, 1.3], [0, 0, s * .4]), limb([s * 1.2, 2.8, .4], [s * 1.9, 2.1, 1.3], .4, .25, c), S(.65, c, [s * 1, .7, .1], [1, 1.2, 1.2]), part(box(.9, .35, 1.3), d, [s * 1, .18, .4]), part(cone(1.4, 3.6, 3), d, [s * 2.4, 4, -.9], [0, 0, s * -1], [1, 1, .15])]), limb([0, 1.4, -1.2], [0, .6, -3.2], .9, .2, c), ...[0, 1, 2, 3].map(i => part(cone(.28, .8, 4), '#ffe14d', [0, 5.3 - i * .9, -.5 - i * .35], [-.6, 0, 0]))]; } },
];
export function foe(F) { const root = new THREE.Group(), body = group(root); body.add(build(F.make())); root.scale.setScalar(F.size); return { root, body }; }
