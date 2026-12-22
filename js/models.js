// Creatures (sculpted, see tools/), ships, eggs and fruit. Everything faces -z.
import { THREE, V, geo, part, limb, build, group, glow, rand, pick } from './kit.js';
import { creature, skin, furry } from './creature.js';
import { hullMat, hot, glass, scan, triMat } from './assets.js';

const shared = new Map(), once = (k, f) => { if (!shared.has(k)) shared.set(k, f()); return shared.get(k); };
/** Rotate a bone away from how it was sculpted. */
const chain = (b, name, n) => Array.from({ length: n }, (_, i) => b[name + i]);

export function trex() {
  const c = creature('trex', skin({ scale: .42, bumps: .017 })), b = c.bones, rest = b.body.position.y, tail = chain(b, 'tail', 7), legs = ['L', 'R'].map(s => [b['hip' + s], b['knee' + s], b['foot' + s]]);
  return {
    root: c.root, head: b.head, seat: [[0, 8.1, -1.2], [0, 7.9, .3], [0, 7.6, 1.8], [0, 7, 3.2]], cam: { p: [0, 10.4, 2.6], look: [0, 6.6, -14] }, stride: 1.75,
    pose(t, run, roar = 0) {
      const a = t * 9; b.body.position.y = rest + (Math.abs(Math.sin(a)) * .3 - .12) * run; b.body.rotation.set(Math.sin(a * 2) * .012 * run, Math.sin(a) * .03 * run, Math.sin(a) * .035 * run);
      legs.forEach(([hip, knee, foot], i) => { const f = a + i * Math.PI, s = Math.sin(f), l = Math.max(0, Math.cos(f)); hip.rotation.x = (s * .62 + l * .18) * run; knee.rotation.x = -l * .85 * run; foot.rotation.x = (l * .55 - Math.max(0, -s) * .3) * run; });
      const breathe = Math.sin(t * 2.2) * .012; b.neck.rotation.x = Math.sin(a * 2 + .6) * .035 * run + breathe + roar * .16; b.neck.rotation.y = Math.sin(t * .9) * .08 * (1 - roar); b.head.rotation.x = Math.sin(a * 2) * -.045 * run + roar * .2; b.head.rotation.y = Math.sin(t * .9 - .4) * .12 * (1 - roar) + Math.sin(t * 22) * .03 * roar;
      b.jaw.rotation.x = .16 - Math.abs(Math.sin(t * 2)) * .05 - roar * .5; b.armL.rotation.x = b.armR.rotation.x = Math.sin(a * 2) * .12 * run + Math.sin(t * 1.7) * .05;
      tail.forEach((s, i) => { s.rotation.y = Math.sin(t * 4 - i * .55) * .07 * (1 + i * .1); s.rotation.x = Math.sin(a * 2 - i * .5) * .012 * run; });
    },
  };
}
export function bronto() {
  const c = creature('bronto', skin({ scale: .3, bumps: .022 })), b = c.bones, rest = b.body.position.y, neck = chain(b, 'neck', 6), tail = chain(b, 'tail', 9), legs = [[b.frontL, b.fshinL], [b.frontR, b.fshinR], [b.hipL, b.kneeL], [b.hipR, b.kneeR]];
  return {
    root: c.root, head: b.head, seat: [[0, 9.7, -.4], [0, 9.8, 1], [0, 9.6, 2.4], [0, 9, 3.7]], cam: { p: [0, 14.2, 7.5], look: [0, 9.8, -14] }, stride: 1.2,
    pose(t, run, roar = 0) {
      const a = t * 6; b.body.position.y = rest + (Math.abs(Math.sin(a)) * .2 - .08) * run; b.body.rotation.z = Math.sin(a) * .025 * run;
      legs.forEach(([h, k], i) => { const f = a + [0, 1, 1, 0][i] * Math.PI, l = Math.max(0, Math.cos(f)), back = i > 1 ? -1 : 1; h.rotation.x = Math.sin(f) * .42 * run + l * .1 * run; k.rotation.x = -l * .5 * run * (back < 0 ? 1 : .85); });
      neck.forEach((n, i) => { n.rotation.x = Math.sin(t * 1.6 - i * .4) * .022 + Math.sin(a * 2 - i * .4) * .01 * run + roar * .04; n.rotation.z = Math.sin(t * 1.1 - i * .3) * .03; n.rotation.y = Math.sin(t * .7 - i * .25) * .04; });
      b.head.rotation.x = Math.sin(t * 1.3) * .06 + roar * .15; b.jaw.rotation.x = -Math.abs(Math.sin(t * 1.4)) * .05 - roar * .42; tail.forEach((s, i) => { s.rotation.y = Math.sin(t * 2.5 - i * .5) * .08; s.rotation.x = Math.sin(t * 1.7 - i * .4) * .015; });
    },
  };
}
export function ptero() {
  const c = creature('ptero', skin({ scale: .5, bumps: .012 })), b = c.bones, rest = b.body.position.y, wings = [[b.innerL, b.outerL, -1], [b.innerR, b.outerR, 1]];
  return {
    root: c.root, head: b.head, seat: [[0, 1.45, -1], [0, 1.45, .3], [0, 1.35, 1.5], [0, 1, 2.6]], cam: { p: [0, 4.3, 7.4], look: [0, .4, -14] }, fly: true, stride: 0,
    pose(t, run, roar = 0) {
      const f = Math.sin(t * 6), glide = .35 + .65 * run; for (const [i, o, s] of wings) { i.rotation.z = s * (f * .42 * glide + .1); i.rotation.x = Math.cos(t * 6) * .09 * glide; o.rotation.z = s * (Math.sin(t * 6 - .9) * .46 * glide - .06); }
      b.body.position.y = rest - f * .3 * glide; b.body.rotation.x = Math.cos(t * 6) * .03 * glide; b.head.rotation.x = roar * .3 - Math.cos(t * 6) * .04 * glide; b.head.rotation.y = Math.sin(t) * .15; b.jaw.rotation.x = -.03 - roar * .4; for (const l of [b.legL, b.legR]) if (l) l.rotation.x = Math.sin(t * 6 + 1) * .05;
    },
  };
}
export const DINOS = {
  trex: { make: trex, name: 'T-Rex', icon: '🦖', say: 'The mighty T-Rex!' },
  bronto: { make: bronto, name: 'Longneck', icon: '🦕', say: 'The gentle giant Longneck!' },
  ptero: { make: ptero, name: 'Pterodactyl', icon: '🪽', say: 'The soaring Pterodactyl!' },
};
export const HIDES = ['#a8c078', '#d09a68', '#8fb0c8', '#d8b860', '#b892b0'];
export function babyDino(color = HIDES[0]) { const g = new THREE.Group(); g.add(creature('baby', skin({ scale: 1.1, bumps: .009, tint: new THREE.Color(color).multiplyScalar(1.9) })).root); return g; }

const eggGeo = (gold, seed) => once('egg' + gold + seed, () => {
  const g = new THREE.SphereGeometry(.62, 64, 48), p = g.attributes.position, col = [], a = new THREE.Color(gold ? '#ffc24a' : ['#e8dcc0', '#cfe0dc', '#e6cdb8', '#d8dcc0', '#dccfe0'][seed]), d = new THREE.Color('#6b4a30'), spots = Array.from({ length: 46 }, () => [V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(), rand(.02, .13)]), c = new THREE.Color(), v = V();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let k = 0; for (const [q, r] of spots) k = Math.max(k, 1 - Math.min(1, v.distanceTo(q) / r)); c.copy(a); if (!gold) c.lerp(d, Math.min(.85, k * 2.2)); col.push(c.r, c.g, c.b); const y = p.getY(i); p.setXYZ(i, p.getX(i) * (1 - y * .16), y * 1.32, p.getZ(i) * (1 - y * .16)); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); g.userData.keep = true; return g;
});
/** A golden egg to collect, or (with a number) a speckled one for the nest. */
export function egg(kind = 'gold') { const gold = kind === 'gold', m = new THREE.Mesh(eggGeo(gold, gold ? 0 : kind), once('eggm' + gold, () => gold ? new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: .2, emissive: '#7a4300', emissiveIntensity: .5 }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 }))); m.castShadow = true; return m; }
export const fruit = () => scan(...pick([['food_apple_01', 1.3], ['food_pomegranate_01', 1.4], ['food_lime_01', 1.2], ['food_avocado_01', 1.4], ['food_pears_asian_01', 1.4], ['bananas', 1.7]]), Math.random() * 6 | 0);
export function heart(size = 1) {
  const g = once('heart', () => { const s = new THREE.Shape(); s.moveTo(0, -.9); s.bezierCurveTo(-.5, -.45, -1.05, .05, -.95, .5); s.bezierCurveTo(-.85, .95, -.25, 1, 0, .55); s.bezierCurveTo(.25, 1, .85, .95, .95, .5); s.bezierCurveTo(1.05, .05, .5, -.45, 0, -.9); const q = new THREE.ExtrudeGeometry(s, { depth: .22, bevelSize: .2, bevelThickness: .24, bevelSegments: 8, curveSegments: 24 }); q.translate(0, 0, -.11); q.userData.keep = true; return q; });
  const m = new THREE.Mesh(g, once('heartm', () => new THREE.MeshPhysicalMaterial({ color: '#d81a3c', roughness: .25, clearcoat: 1, emissive: '#7a0418', emissiveIntensity: .6 }))); m.scale.setScalar(size); return m;
}

// --- ships --------------------------------------------------------------------------------------------
export const lathe = (pts, n = 72) => { const c = new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))); return new THREE.LatheGeometry(c.getPoints(pts.length * 6), n); };
const rbox = (x, y, z, r = .06) => new THREE.RoundedBoxGeometry(x, y, z, 3, r);
export const shipParts = { rbox, lathe };
export function starship() {
  const g = new THREE.Group(), S = (geom, c, p, r, s) => part(geom, c, p, r, s, true), W = '#d5d8dc', D = '#3a3f48', R = '#b5311f';
  g.add(build([S(lathe([[0, 0], [.18, .5], [.5, 1.8], [.86, 3.6], [1.02, 5.4], [1.08, 7], [.96, 8.2], [.7, 8.6]]), W, [0, 0, -4.8], [Math.PI / 2, 0, 0], [1, 1, .72]), S(geo.cyl(.72, .5, .5, 40), D, [0, 0, 4], [Math.PI / 2, 0, 0], [1, 1, .72]),
    ...[-1, 1].flatMap(s => [S(rbox(3.6, .16, 2, .07), W, [s * 2.3, -.1, 1.9], [0, s * -.35, s * .12]), S(rbox(1.5, .18, .5, .07), R, [s * 3, -.02, 1.35], [0, s * -.35, s * .12]), S(geo.cyl(.1, .13, 4.4, 16), D, [s * 4, .12, .9], [Math.PI / 2, 0, 0]), S(geo.cyl(.17, .17, 1.5, 16), W, [s * 4, .12, 2], [Math.PI / 2, 0, 0]), S(geo.cyl(.42, .56, 2.4, 32), D, [s * .95, .05, 3.1], [Math.PI / 2, 0, 0]), S(geo.torus(.5, .07, 12, 32), W, [s * .95, .05, 4.25])]), S(rbox(.14, 1.7, 1.4, .06), R, [0, 1.15, 2.9], [-.4, 0, 0])], { mat: once('shiph', () => hullMat({ scale: 1.3, metal: .55 })) }));
  const can = new THREE.Mesh(geo.sphere(.62, 32, 20), once('shipg', () => new THREE.MeshPhysicalMaterial({ color: '#0b1a26', roughness: .05, clearcoat: 1, metalness: .3 }))); can.position.set(0, .48, -.7); can.scale.set(.8, .75, 2); g.add(can);
  for (const s of [-1, 1]) { const n = new THREE.Mesh(geo.cyl(.38, .38, .1, 24), once('shipe', () => hot('#6fd0ff', 7))); n.rotation.x = Math.PI / 2; n.position.set(s * .95, .05, 4.32); const f = glow('#59b8ff', 2.6); f.position.set(s * .95, .05, 4.7); g.add(n, f); }
  return g;
}
/** A small round alien with huge glossy eyes. */
export function alien(k = 1) {
  const g = new THREE.Group(), skinM = once('alm', () => triMat('mossy_rock', { scale: .9, tint: '#a8e070', rough: .4, vertex: false, bumps: .3 })), h = new THREE.Mesh(geo.sphere(.5, 32, 24), skinM); h.scale.set(1.05, .92, .95); const b = new THREE.Mesh(geo.sphere(.36, 24, 16), skinM); b.position.y = -.6; g.add(h, b);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(geo.sphere(.2, 24, 16), once('ale', () => new THREE.MeshPhysicalMaterial({ color: '#050408', roughness: .04, clearcoat: 1 }))); e.position.set(s * .23, .05, .37); e.scale.set(.85, 1.15, .6); e.rotation.z = s * -.25; const a = new THREE.Mesh(geo.cyl(.015, .025, .4, 8), skinM); a.position.set(s * .2, .58, 0); a.rotation.z = s * -.3; const t = new THREE.Mesh(geo.sphere(.06, 12, 8), once('alt', () => hot('#ff7ad0', 3))); t.position.set(s * .26, .78, 0); g.add(e, a, t); }
  g.scale.setScalar(k); return g;
}
export function saucer(color = '#8fd8ff') {
  const g = new THREE.Group(), S = (geom, c, p, r, s) => part(geom, c, p, r, s, true);
  g.add(build([S(lathe([[0, -.55], [.5, -.52], [.9, -.36], [1.7, -.12], [2.12, 0], [1.7, .13], [1.15, .32], [.95, .42]]), '#aeb4bd', [0, 0, 0]), S(geo.torus(1.0, .09, 14, 56), '#4a4f58', [0, .42, 0], [Math.PI / 2, 0, 0]), S(geo.cyl(.55, .4, .22, 40), '#3a3e46', [0, -.6, 0])], { shadow: false, mat: once('sauh', () => hullMat({ scale: 1.6, metal: .9, rough: .32 })) }));
  const ring = new THREE.Mesh(once('saur', () => { const q = geo.torus(2.02, .045, 8, 72); q.userData.keep = true; return q; }), once('saur' + color, () => hot(color, 5))); ring.rotation.x = Math.PI / 2; const under = new THREE.Mesh(geo.cyl(.36, .36, .06, 24), once('saur' + color, () => hot(color, 5))); under.position.y = -.72; const dome = new THREE.Mesh(geo.sphere(.92, 40, 20), once('saug', () => glass('#c8f0ff', .2))); dome.position.y = .42; dome.scale.y = .95; const a = alien(.85); a.position.y = .8; g.add(ring, under, a, dome); return g;
}

// --- battle monsters ------------------------------------------------------------------------
export const MONSTERS = {
  ember: { name: 'Embertail', icon: '🔥', color: '#ff6a3d', belly: '#ffd98a', dark: '#b5301f', type: 'fire', moves: ['Fire Flick', 'Mega Inferno'], shot: '🔥', fx: ['#ff6a3d', '#ffc23d', '#fff0a0'] },
  bubble: { name: 'Bubbloon', icon: '💧', color: '#3fa9f5', belly: '#d8f3ff', dark: '#1f5fb0', type: 'water', moves: ['Bubble Pop', 'Mega Tsunami'], shot: '💧', fx: ['#3fa9f5', '#a8e6ff', '#ffffff'] },
  zap: { name: 'Zapkit', icon: '⚡', color: '#ffd23d', belly: '#fff6cf', dark: '#8a5a12', type: 'zap', moves: ['Zip Zap', 'Mega Thunder'], shot: '⚡', fx: ['#ffe14d', '#ffffff', '#ffb01f'] },
  leaf: { name: 'Thornling', icon: '🍃', color: '#5cc85a', belly: '#e6f8b8', dark: '#2c7a3a', type: 'leaf', moves: ['Leaf Flip', 'Mega Vines'], shot: '🍃', fx: ['#5cc85a', '#b8f06a', '#ff8fc0'] },
};
const FUR = { ember: { len: .72, shells: 18, density: .5 }, zap: { len: .62, shells: 18, density: .55 }, leaf: { len: .7, shells: 18, density: .5 }, puff: { len: .62, shells: 20, density: .42 } };
function being(name, tint) { const c = creature(name, name === 'bubble' ? skin({ scale: .9, bumps: .006, wet: .5 }) : name === 'rock' ? skin({ scale: .22, bumps: .035, kind: 1, tint: new THREE.Color(1.7, 1.65, 1.6) }) : skin({ scale: name === 'dragon' ? .5 : .7, bumps: .012, tint })); if (FUR[name]) c.mesh.add(furry(name, { ...FUR[name], tint })); return c; }
export function monster(key) { const M = MONSTERS[key], root = new THREE.Group(), body = group(root); body.add(being(key).root); return { root, body, M }; }

export const FOES = [
  { id: 'puff', name: 'Grumpuff', icon: '🌩️', weak: 'fire', hp: 9, size: 1.7, album: 'The grumpy storm cloud' },
  { id: 'rock', name: 'Rockadoodle', icon: '🐓', weak: 'water', hp: 12, size: 1.75, album: 'The boulder that crows' },
  { id: 'dragon', name: 'Kaboomasaur', icon: '🐲', weak: 'leaf', hp: 17, size: 1.75, boss: true, album: 'King of the mountain' },
];
/** Foes look towards the players. */
export function foe(F, tint) { const root = new THREE.Group(), body = group(root), c = being(F.id, tint).root; c.rotation.y = Math.PI; body.add(c); root.scale.setScalar(F.size); return { root, body }; }
