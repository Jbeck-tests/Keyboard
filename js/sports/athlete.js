// The Couch Sports cast. A pose says where the hands, feet, hips and tool should be, in metres, and the joints
// are solved to get there, so feet stay planted and both hands stay on the club.
import { THREE, V, clamp, lerp } from '../kit.js';
import { creature, skin, geometryOf } from '../creature.js';

export const CAST = [
  { id: 'max', name: 'Max', body: 'man', hair: ['hair_short'], skin: '#d9a07c', hairC: '#3a2415' },
  { id: 'ruby', name: 'Ruby', body: 'woman', hair: ['hair_pony'], skin: '#e8b595', hairC: '#a8431c' },
  { id: 'andre', name: 'Andre', body: 'man', hair: ['hair_curls'], skin: '#6b4029', hairC: '#120c0a' },
  { id: 'mei', name: 'Mei', body: 'woman', hair: ['hair_bob'], skin: '#e6b48e', hairC: '#15100f' },
  { id: 'gus', name: 'Gus', body: 'man', hair: ['hair_swept', 'hair_beard'], skin: '#e0a587', hairC: '#8a8078' },
  { id: 'nia', name: 'Nia', body: 'woman', hair: ['hair_curls'], skin: '#7d4c32', hairC: '#2a1610' },
  { id: 'leo', name: 'Leo', body: 'man', hair: ['hair_swept'], skin: '#b97c54', hairC: '#1a110c' },
  { id: 'sofia', name: 'Sofia', body: 'woman', hair: ['hair_bun'], skin: '#c98d66', hairC: '#4a2a18' },
];
export const WHO = Object.fromEntries(CAST.map(c => [c.id, c]));
export const CAST_FILES = ['man', 'woman', 'man_lo', 'woman_lo', ...new Set(CAST.flatMap(c => c.hair))];
const K = 1.78 / 4.72, sides = ['R', 'L'], lin = h => new THREE.Color(h), dyed = new Map();

function dye(file, d) {
  const key = file + Object.values(d).join(); if (dyed.has(key)) return dyed.get(key);
  const g = geometryOf(file), out = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'aAux', 'skinIndex', 'skinWeight']) out.setAttribute(k, g.attributes[k]); out.setIndex(g.index);
  const c = Uint8Array.from(g.attributes.aCol.array), m = Uint8Array.from(g.attributes.aMat.array), L = [null, d.skin, d.shirt, d.shorts, d.hair, d.trim, d.shoes].map(x => x && lin(x)).map(x => x && [Math.sqrt(x.r), Math.sqrt(x.g), Math.sqrt(x.b)]);
  for (let i = 0; i < c.length; i += 4) { const k = L[Math.round(m[i + 3] / 40)]; m[i + 3] = 0; if (k) for (let j = 0; j < 3; j++) c[i + j] *= k[j]; }
  out.setAttribute('aCol', new THREE.BufferAttribute(c, 4, true)); out.setAttribute('aMat', new THREE.BufferAttribute(m, 4, true)); out.boundingBox = g.boundingBox; out.boundingSphere = g.boundingSphere; out.userData.keep = true; dyed.set(key, out); return out;
}

// --- poses: R/L hands, fR/fL feet [x, y, z, turn, pitch], hip offset, tw [hips, chest] turn, ln [forward, side], hd [turn, nod], tl tool direction ---
export const STAND = { hip: [0, -.02, 0], tw: [0, 0], ln: [.03, 0], hd: [0, 0], R: [.3, .86, -.08], L: [-.3, .86, -.08], fR: [.12, 0, 0, -.12, 0], fL: [-.12, 0, 0, .12, 0], tl: [0, -.3, -1], el: [.55, -.6, .6] };
export const READY = { ...STAND, hip: [0, -.12, .04], ln: [.28, 0], hd: [0, -.18], R: [.26, 1.02, -.34], L: [-.18, 1.06, -.36], fR: [.25, 0, .02, -.25, 0], fL: [-.25, 0, -.02, .25, 0], tl: [-.35, .75, -.6] };
const keysOf = Object.keys(STAND);
export const pose = (base, more) => ({ ...base, ...more });
export function mixPose(a, b, k, out = {}) { for (const n of keysOf) { const x = a[n] || STAND[n], y = b[n] || STAND[n]; out[n] = x.map((v, i) => v + (y[i] - v) * k); } return out; }
/** A clip is a list of [time, pose changes]. Values flow through the keys in smooth arcs. */
export function clip(base, keys) { let last = base; const K2 = keys.map(([t, p]) => [t, last = { ...last, ...p }]); return { len: K2.at(-1)[0], keys: K2 }; }
export function sample(c, t) {
  const k = c.keys; let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++; const [t0, a] = k[i], [t1, b] = k[Math.min(i + 1, k.length - 1)], u = clamp((t - t0) / Math.max(1e-4, t1 - t0)), [tp, p] = k[Math.max(0, i - 1)], [tn, n] = k[Math.min(k.length - 1, i + 2)], h = t1 - t0, out = {};
  const u2 = u * u, u3 = u2 * u; for (const q of keysOf) out[q] = a[q].map((v, j) => { const w = b[q][j], m0 = tp === t0 ? 0 : (w - p[q][j]) / (t1 - tp) * h, m1 = tn === t1 ? 0 : (n[q][j] - v) / (tn - t0) * h; return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * w + (u3 - u2) * m1; }); return out;
}
/** Left-handed version of a pose. */
export const flip = p => { const o = {}; for (const n of keysOf) { const v = [...p[n]]; o[n] = v; if (/^(hip|R|L|tl|el)$/.test(n)) v[0] *= n === 'el' ? 1 : -1; if (/^f/.test(n)) { v[0] *= -1; v[3] *= -1; } if (n === 'tw') { v[0] *= -1; v[1] *= -1; } if (n === 'ln') v[1] *= -1; if (n === 'hd') v[0] *= -1; } [o.R, o.L, o.fR, o.fL] = [o.L, o.R, o.fL, o.fR]; return o; };

const Q = () => new THREE.Quaternion(), E = new THREE.Euler(), eul = (x, y, z, o = 'YXZ') => Q().setFromEuler(E.set(x, y, z, o)), UP = V(0, 1, 0), v1 = V(), v2 = V(), v3 = V();
const basis = (a, b) => { const x = a.clone().normalize(), z = v1.crossVectors(x, b).normalize().clone(), y = v2.crossVectors(z, x).clone(); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };

export class Athlete {
  constructor(who, { shirt = '#e8543f', shorts = '#22304f', trim = '#cfccc6', shoes = '#c9c6c2', tool = null, two = 0, height = 1, lite = false } = {}) {
    const w = this.who = typeof who === 'string' ? WHO[who] : who, d = { skin: w.skin, shirt, shorts, hair: w.hairC, trim, shoes }, mat = skin({ scale: .9, bumps: .004, kind: 1 }), body = w.body + (lite ? '_lo' : '');
    const c = this.c = creature(body, mat); c.mesh.geometry = dye(body, d); this.root = new THREE.Group(); this.in = new THREE.Group(); this.in.scale.setScalar(K * height); this.in.add(c.root); this.root.add(this.in); this.k = K * height;
    const B = this.B = c.bones, rest = this.rest = {}; for (const n in B) { let p = V(), b = B[n]; while (b?.isBone) { p.add(b.position); b = b.parent; } rest[n] = p; }
    for (const h of w.hair) { const m = new THREE.Mesh(dye(h, d), skin({ scale: .5, bumps: .006, kind: 1 })); m.position.copy(rest.head).negate(); m.castShadow = true; m.receiveShadow = true; B.head.add(m); }
    this.hipY = rest.hips.y; this.bend = {}; for (const s of sides) this.bend[s] = { arm: [B['arm' + s], B['fore' + s], B['hand' + s]], leg: [B['leg' + s], B['shin' + s], B['foot' + s]] };
    this.P = mixPose(STAND, STAND, 0); this.want = STAND; this.stiff = 10; this.two = two; this.t = Math.random() * 9; this.phase = 0; this.speed = 0; this.dir = 0;
    if (tool) this.give(tool);
  }
  /** Left-handers are right-handers in a mirror: every pose, grip and swing flips with them. */
  hand = 1;
  southpaw() { this.hand = -1; this.in.scale.x *= -1; return this; }
  /** A point given in pose space, in the world. */
  spot([x, y, z]) { return this.root.localToWorld(V(x * this.hand, y, z)); }
  /** Where a fist closes, relative to the hand joint. */
  grip(s) { const D = this.rest['hand' + s].clone().sub(this.rest['fore' + s]).normalize(), N = V().crossVectors(D, V(0, 0, -1)).normalize(); return D.multiplyScalar(.185).addScaledVector(N, s === 'R' ? -.03 : -.03); }
  give(obj, s = 'R') { const g = new THREE.Group(); g.position.copy(this.grip(s)); g.scale.setScalar(1 / this.k); g.add(obj); this.B['hand' + s].add(g); obj.traverse(o => { if (o.isMesh) o.castShadow = true; }); return this.held = g; }
  hold(p, stiff = 10) { this.want = p; this.stiff = stiff; }
  play(c, { rate = 1, on = {}, done, blend = .1, at = 0 } = {}) { this.clip = { c, t: at, at, rate, on: Object.entries(on).map(([t, f]) => [+t, f]), done, blend, from: mixPose(this.P, this.P, 0) }; }
  stop() { this.clip = null; }
  update(dt) {
    this.t += dt; let p;
    if (this.clip) { const k = this.clip; k.t += dt * k.rate; k.on = k.on.filter(([t, f]) => k.t < t || (f(), false)); p = sample(k.c, Math.min(k.t, k.c.len)); if (k.t - k.at < k.blend) p = mixPose(k.from, p, Math.max(0, k.t - k.at) / k.blend); this.P = p; if (k.t >= k.c.len) { if (this.clip === k) this.clip = null; k.done?.(); } }
    else p = this.P = mixPose(this.P, this.want, 1 - Math.exp(-this.stiff * dt));
    if (this.live) p = this.live(p, dt) || p; if (this.speed > .15) { const { face, faceK, roll } = p; p = Object.assign(this.#stride(p, dt), { face, faceK, roll }); } this.solve(p); this.c.blink(this.t); return this;
  }
  /** Lay a run cycle over a pose. dir is the direction of travel relative to where the body faces. */
  #stride(p, dt) {
    const v = this.speed, k = clamp(v / 2.2), len = lerp(.55, 1.15, clamp(v / 6)); this.phase += v * dt / (len * 1.25); const o = mixPose(p, p, 0), way = this.heading ?? 0, s = Math.sin(way) * this.hand, c = Math.cos(way);
    for (const [i, n] of ['fR', 'fL'].entries()) { const u = (this.phase + i * .5) % 1, st = .42, a = u < st ? .5 - u / st : -.5 + (u - st) / (1 - st), lift = u < st ? 0 : Math.sin((u - st) / (1 - st) * Math.PI), w = i ? -1 : 1; o[n] = [lerp(p[n][0], w * .1 + s * a * len * -1 * -1, k), lift * lerp(.1, .34, clamp(v / 6)) * k, lerp(p[n][2], -c * a * len, k), p[n][3] * (1 - k), (u < st ? Math.max(0, u / st - .6) * -1.2 : -lift * .9) * k]; }
    const sw = Math.sin(this.phase * 2 * Math.PI) * k; o.hip = [p.hip[0], p.hip[1] - .05 * k + Math.abs(Math.cos(this.phase * 2 * Math.PI)) * .05 * k, p.hip[2]]; o.ln = [p.ln[0] + .12 * k * c, p.ln[1] + .1 * k * s]; if (this.pump) { o.R = [.24, 1.08, -.05 + sw * .3]; o.L = [-.24, 1.08, -.05 - sw * .3]; } o.tw = [p.tw[0] + sw * .15, p.tw[1] - sw * .2]; return o;
  }
  solve(p) {
    this.shown = p;
    const B = this.B, k = 1 / this.k, br = Math.sin(this.t * 1.9), qh = eul(-p.ln[0] * .35, p.tw[0], p.ln[1] * .5), qs = eul(-p.ln[0] * .4, (p.tw[1] - p.tw[0]) * .45, p.ln[1] * .4), qc = eul(-p.ln[0] * .35 + br * .008, (p.tw[1] - p.tw[0]) * .55, p.ln[1] * .3);
    B.hips.position.set(p.hip[0] * k, this.hipY + p.hip[1] * k, p.hip[2] * k); B.hips.quaternion.copy(qh); B.spine.quaternion.copy(qs); B.chest.quaternion.copy(qc);
    const q1 = qh.clone().multiply(qs), qC = q1.clone().multiply(qc), pS = B.spine.position.clone().applyQuaternion(qh).add(B.hips.position), pC = B.chest.position.clone().applyQuaternion(q1).add(pS);
    // The head keeps looking where it is told, whatever the body does.
    const look = eul(p.hd[1] + br * .006, p.hd[0], 0), rel = qC.clone().invert().multiply(look), half = Q().slerp(rel, .45); B.neck.quaternion.copy(half); B.head.quaternion.copy(half.clone().invert().multiply(rel));
    const T = v3.set(...p.tl).normalize().clone(), R = V(...p.R).multiplyScalar(k), L = this.two ? R.clone().addScaledVector(T, -this.two * k) : V(...p.L).multiplyScalar(k);
    for (const s of sides) {
      const w = s === 'R' ? 1 : -1, tool = s === 'R' ? this.held : this.two, pole = V(p.el[0] * w, p.el[1], p.el[2]).applyAxisAngle(UP, p.tw[1]), qf = this.#limb(this.bend[s].arm, pC, qC, s === 'R' ? R : L, pole), h = B['hand' + s];
      if (tool) { const D0 = h.position.clone().normalize(), fd = D0.clone().applyQuaternion(qf); const q = basis(T, Math.abs(fd.dot(T)) > .985 ? pole : fd).multiply(basis(V(0, 0, -1), D0).invert()); h.quaternion.copy(qf.clone().invert().multiply(q)); if (s === 'R' && tool.isObject3D) this.#turn(tool, q, T, p); } else h.quaternion.identity();
      const f = p['f' + s], ft = B['foot' + s], qF = eul(f[4], f[3], 0), qk = this.#limb(this.bend[s].leg, B.hips.position, qh, V(f[0] * k, this.rest.footR.y + f[1] * k, f[2] * k), V(Math.sin(-f[3]) * .9 + w * .08, 0, -1)); ft.quaternion.copy(qk.invert().multiply(qF));
    }
  }
  /** Roll the gear inside the fist, so a turned wrist shows without breaking the arm. */
  #turn(tool, q, T, p) {
    tool.quaternion.setFromAxisAngle(v1.set(0, 0, 1), -(p.roll || 0)); const own = this.face0 && !(p.face && (p.faceK ?? 1) > .5) ? this.face0 : null, face = own || p.face, k = own ? 1 : p.faceK ?? 1; /* face0: gear with a right way up, when no phone says otherwise */
    if (face && k > .01) { const x = new THREE.Vector3().crossVectors(T, v1.set(...face)); if (x.lengthSq() > .01) { x.normalize(); const z = T.clone().negate(), y = new THREE.Vector3().crossVectors(z, x), Z = new THREE.Vector3(0, 0, 1), f = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).multiply(Q().setFromAxisAngle(Z, this.flat || 0)).premultiply(q.clone().invert());
      /* a racket has two good sides, so turn it the short way */ if (!this.face0 && f.angleTo(tool.quaternion) > Math.PI / 2) f.multiply(Q().setFromAxisAngle(Z, Math.PI)); tool.quaternion.slerp(f, k); } }
  }
  #limb([a, b, c], pp, pq, target, pole) {
    const S = a.position.clone().applyQuaternion(pq).add(pp), l1 = b.position.length(), l2 = c.position.length(), d = target.clone().sub(S), L = clamp(d.length(), Math.abs(l1 - l2) * 1.05, (l1 + l2) * .998); d.normalize();
    const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)), n = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), u = d.clone().multiplyScalar(x).addScaledVector(n, y), f = d.clone().multiplyScalar(L).sub(u);
    const inv = pq.clone().invert(); a.quaternion.setFromUnitVectors(b.position.clone().normalize(), u.normalize().applyQuaternion(inv)); const qa = pq.clone().multiply(a.quaternion); b.quaternion.setFromUnitVectors(c.position.clone().normalize(), f.normalize().applyQuaternion(qa.clone().invert())); return qa.multiply(b.quaternion);
  }
  /** World position of a point on the held tool, measured from the grip. */
  tip(d = .6) { this.root.updateMatrixWorld(true); return this.held.localToWorld(V(0, 0, -d)); }
}

// --- moods everyone shares ---------------------------------------------------------------------------
export const CHEER = clip(STAND, [[0, {}], [.25, { hip: [0, -.16, 0], ln: [.2, 0], R: [.3, .9, -.2], L: [-.3, .9, -.2] }], [.5, { hip: [0, .16, 0], ln: [-.12, 0], hd: [0, .25], R: [.42, 1.95, -.1], L: [-.42, 1.95, -.1], fR: [.14, .14, 0, -.1, -.5], fL: [-.14, .14, 0, .1, -.5] }], [.75, { hip: [0, -.12, 0], R: [.38, 1.8, -.12], L: [-.38, 1.8, -.12], fR: [.16, 0, 0, -.12, 0], fL: [-.16, 0, 0, .12, 0] }], [1, { hip: [0, .14, 0], R: [.42, 1.95, -.1], L: [-.42, 1.95, -.1], fR: [.14, .12, 0, -.1, -.5], fL: [-.14, .12, 0, .1, -.5] }], [1.3, { hip: [0, -.06, 0], R: [.36, 1.7, -.15], L: [-.36, 1.7, -.15], fR: [.16, 0, 0, -.12, 0], fL: [-.16, 0, 0, .12, 0] }], [1.9, STAND]]);
export const GROAN = clip(STAND, [[0, {}], [.4, { ln: [.3, 0], hd: [0, -.5], hip: [0, -.06, .03], R: [.12, 1.52, -.2], L: [-.12, 1.52, -.2] }], [.9, { ln: [.32, 0], hd: [.25, -.5] }], [1.3, { hd: [-.25, -.5] }], [1.9, STAND]]);
export const PUMP = clip(STAND, [[0, {}], [.18, { R: [.34, 1.5, -.3], ln: [-.05, 0] }], [.36, { R: [.26, 1.02, -.32], ln: [.2, 0], hip: [0, -.1, 0], tw: [.1, .25] }], [.8, { R: [.28, 1.1, -.3] }], [1.2, STAND]]);
