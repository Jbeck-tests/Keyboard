// Shared building blocks: low-poly model building, particles, projectiles, HUD, mission scripting.
import * as THREE from '../vendor/three.min.js';
export { THREE };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
export const pick = a => a[Math.random() * a.length | 0];

// --- models: many coloured parts merged into one mesh ---------------------------------------
export const geo = {
  ball: (r, d = 1) => new THREE.IcosahedronGeometry(r, d),
  sphere: (r, w = 20, h = 14) => new THREE.SphereGeometry(r, w, h),
  box: (x, y, z) => new THREE.BoxGeometry(x, y, z),
  cone: (r, h, n = 6) => new THREE.ConeGeometry(r, h, n),
  cyl: (a, b, h, n = 8) => new THREE.CylinderGeometry(a, b, h, n),
  torus: (R, r, a = 8, b = 28) => new THREE.TorusGeometry(R, r, a, b),
};
export function part(g, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1, smooth = false) {
  const m = new THREE.Matrix4().compose(V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), Array.isArray(scale) ? V(...scale) : V(scale, scale, scale));
  return { g, color, m, smooth };
}
/** A tapered limb between two points. */
export function limb(a, b, r1, r2, color, n = 7) {
  const A = V(...a), B = V(...b), d = B.clone().sub(A), len = d.length();
  const m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1));
  return { g: geo.cyl(r2, r1, len, n), color, m };
}
export const vmat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 });
export function build(parts, { mat = vmat, shadow = true } = {}) {
  const P = [], N = [], C = [], c = new THREE.Color();
  for (const p of parts) {
    const g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
    g.applyMatrix4(p.m); if (!p.smooth) g.computeVertexNormals();
    c.set(p.color);
    const pos = g.attributes.position.array, nor = g.attributes.normal.array;
    for (let i = 0; i < pos.length; i += 3) { P.push(pos[i], pos[i + 1], pos[i + 2]); N.push(nor[i], nor[i + 1], nor[i + 2]); C.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  const mesh = new THREE.Mesh(g, mat); mesh.castShadow = mesh.receiveShadow = shadow; return mesh;
}
export function group(parent, pos = [0, 0, 0], ...kids) { const g = new THREE.Group(); g.position.set(...pos); if (kids.length) g.add(...kids); parent?.add(g); return g; }
export function dispose(scene) { scene.traverse(o => { if (!o.isSprite) o.geometry?.dispose(); }); scene.clear(); }

// --- textures ----------------------------------------------------------------------------------
const texCache = new Map();
function canvasTex(key, size, draw) {
  if (!texCache.has(key)) {
    const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; texCache.set(key, t);
  }
  return texCache.get(key);
}
export const glowTex = () => canvasTex('glow', 128, (x, s) => {
  const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, '#fff'); g.addColorStop(0.18, 'rgba(255,255,255,.75)'); g.addColorStop(0.5, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, s, s);
});
export function glow(color, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true })); s.scale.setScalar(size); return s;
}
export function emoji(ch, size, disc) {
  const t = canvasTex('e' + ch + (disc || ''), 128, (x, s) => {
    if (disc) { x.fillStyle = '#fff'; x.beginPath(); x.arc(s / 2, s / 2, s * .48, 0, 7); x.fill(); x.fillStyle = disc; x.beginPath(); x.arc(s / 2, s / 2, s * .42, 0, 7); x.fill(); }
    x.font = `${s * (disc ? .56 : .76)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#000'; x.fillText(ch, s / 2, s * .54);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, alphaTest: 0.05 })); s.scale.setScalar(size); return s;
}
export function sky(scene, top, mid, low) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(mid) }, c: { value: new THREE.Color(low) } },
    vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec3 p; uniform vec3 a,b,c; void main(){ float h=normalize(p).y; vec3 k=mix(b,a,smoothstep(.04,.6,h)); k=mix(c,k,smoothstep(-.06,.12,h)); gl_FragColor=vec4(k,1.); \n#include <colorspace_fragment>\n}',
  });
  const s = new THREE.Mesh(geo.sphere(600, 32, 20), m); s.frustumCulled = false; s.renderOrder = -10; scene.add(s); return s;
}
export function sunlight(scene, { color = '#fff2d8', intensity = 2.6, skyColor = '#bfe3ff', ground = '#5c7a45', amb = 1.5, dir = [30, 50, 18], area = 45 } = {}) {
  scene.add(new THREE.HemisphereLight(skyColor, ground, amb));
  const l = new THREE.DirectionalLight(color, intensity); l.userData.dir = V(...dir); l.position.set(...dir); l.castShadow = true;
  l.shadow.mapSize.set(1536, 1536); const c = l.shadow.camera; c.left = c.bottom = -area; c.right = c.top = area; c.far = 180; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.06;
  scene.add(l, l.target); return l;
}

// --- particles ---------------------------------------------------------------------------------
export class Particles {
  constructor(scene, max = 700) {
    this.max = max; this.i = 0; this.list = Array.from({ length: max }, () => ({ life: 0 }));
    this.mesh = new THREE.InstancedMesh(geo.ball(1, 0), new THREE.MeshBasicMaterial({ fog: false }), max);
    this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.o = new THREE.Object3D(); this.c = new THREE.Color();
    for (let i = 0; i < max; i++) { this.mesh.setColorAt(i, this.c.set('#fff')); this.o.scale.setScalar(0); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix); }
    scene.add(this.mesh);
  }
  burst(pos, colors, n = 20, { speed = 8, size = 0.3, life = 0.8, gravity = 0, up = 0, drift = [0, 0, 0] } = {}) {
    colors = [].concat(colors);
    while (n-- > 0) {
      const p = this.list[this.i], v = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(speed * rand(.35, 1));
      p.p = pos.clone(); p.v = v.add(V(drift[0], drift[1] + up, drift[2])); p.life = p.max = life * rand(.6, 1.2); p.s = size * rand(.5, 1.3); p.g = gravity; p.r = rand(6);
      this.mesh.setColorAt(this.i, this.c.set(pick(colors))); this.mesh.instanceColor.needsUpdate = true; this.i = (this.i + 1) % this.max;
    }
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      const p = this.list[i]; if (p.life <= 0) continue;
      p.life -= dt; p.v.y -= p.g * dt; p.p.addScaledVector(p.v, dt); p.r += dt * 6;
      this.o.position.copy(p.p); this.o.rotation.set(p.r, p.r * .7, 0); this.o.scale.setScalar(p.life > 0 ? p.s * Math.min(1, p.life / p.max * 1.6) : 0); this.o.updateMatrix(); this.mesh.setMatrixAt(i, this.o.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Projectiles that always arrive: they home on `to` (a point or a function) over `time` seconds. */
export class Shots {
  constructor(scene) { this.scene = scene; this.list = []; }
  fire(obj, from, to, { time = 0.18, arc = 0, aim = false, spin = 0, trail, done } = {}) { obj.position.copy(from); this.scene.add(obj); this.list.push({ obj, from: from.clone(), to: typeof to === 'function' ? to : () => to, t: 0, time, arc, aim, spin, trail, done }); }
  update(dt) {
    this.list = this.list.filter(s => {
      s.t += dt / s.time; const end = s.to(), k = Math.min(1, s.t), before = s.obj.position.clone();
      s.obj.position.lerpVectors(s.from, end, k); s.obj.position.y += Math.sin(k * Math.PI) * s.arc;
      if (s.aim) s.obj.lookAt(end); if (s.spin) s.obj.rotation.x += s.spin * dt; if (s.obj.isSprite) s.obj.material.rotation += s.spin * dt;
      s.trail?.(s.obj.position, before);
      if (s.t < 1) return true;
      this.scene.remove(s.obj); s.done?.(end); return false;
    });
  }
}
const boltGeo = geo.cyl(0.09, 0.09, 5, 6).rotateX(Math.PI / 2);
export const bolt = color => new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ color, fog: false }));

const tmp = V();
export function toScreen(camera, pos) { tmp.copy(pos).project(camera); return { x: tmp.x, y: tmp.y, ok: tmp.z < 1 && tmp.z > -1 }; }
export const worldPos = o => o.getWorldPosition(V());
/** Kid-friendly aiming: the closest target to the crosshair within a generous circle. */
export function aimAt(camera, ax, ay, targets, radius = 0.17) {
  let best = null, bd = radius;
  for (const t of targets) {
    if (t.dead) continue;
    const s = toScreen(camera, worldPos(t.obj)); if (!s.ok) continue;
    const d = Math.hypot((s.x - ax), (s.y - ay) / camera.aspect); if (d < bd) { bd = d; best = t; }
  }
  return best;
}
export function rayPoint(camera, ax, ay, dist) { return V(ax, ay, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(dist).add(camera.position); }

// --- HUD ------------------------------------------------------------------------------------------
const $ = id => document.getElementById(id);
export const hud = {
  callout(text, sub = '', secs = 2.4) {
    const el = $('callout'); el.replaceChildren(Object.assign(document.createElement('b'), { textContent: text }), Object.assign(document.createElement('span'), { textContent: sub }));
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); clearTimeout(this.ct); this.ct = setTimeout(() => el.classList.remove('show'), secs * 1000);
  },
  goal(icon, text, frac = null, color = 'var(--sun)') {
    const key = icon + text; const el = $('goal'); el.hidden = !text;
    if (el.dataset.k !== key) { el.dataset.k = key; $('goalIcon').textContent = icon; $('goalText').textContent = text; }
    $('goalBar').hidden = frac == null; if (frac != null) { $('goalFill').style.transform = `scaleX(${clamp(frac)})`; $('goalFill').style.background = color; }
  },
  prompt(p) {
    const el = $('prompt'), k = p ? p.g + p.label : ''; if (el.dataset.k !== k) {
      el.dataset.k = k; el.hidden = !p; if (p) { el.className = 'prompt g-' + p.g; $('promptIcon').textContent = p.icon || '📱'; $('promptText').textContent = p.label; }
    }
    if (p) { $('promptBar').hidden = p.frac == null; $('promptFill').style.transform = `scaleX(${clamp(p.frac || 0)})`; }
  },
  pop(camera, pos, text, color = '#fff') {
    const s = toScreen(camera, pos); if (!s.ok) return;
    const el = document.createElement('div'); el.className = 'pop'; el.textContent = text; el.style.cssText = `left:${(s.x + 1) * 50}%;top:${(1 - s.y) * 50}%;color:${color}`;
    $('pops').append(el); setTimeout(() => el.remove(), 1100);
  },
  flash(color, a = 0.45) { const el = $('flash'); el.style.background = color; el.animate([{ opacity: a }, { opacity: 0 }], { duration: 450 }); },
  clear() { $('callout').classList.remove('show'); this.goal('', ''); this.prompt(null); $('pops').replaceChildren(); for (const e of document.querySelectorAll('.cross')) e.remove(); },
  cross(p, on, hot) {
    let el = $('cross' + p.slot);
    if (!on) { el?.remove(); return; }
    if (!el) { el = document.createElement('div'); el.id = 'cross' + p.slot; el.className = 'cross'; el.style.color = p.color; el.innerHTML = '<svg viewBox="-50 -50 100 100"><circle r="30"/><path d="M0-46V-18M0 46V18M-46 0H-18M46 0H18"/></svg><i></i>'; el.lastChild.textContent = p.avatar; $('stage').append(el); }
    el.style.transform = `translate(${(p.ax + 1) * 50}vw,${(1 - p.ay) * 50}vh)`; el.classList.toggle('hot', !!hot);
  },
};

// --- mission base -----------------------------------------------------------------------------------
/** script() is a generator: yield a number to wait seconds, or a function to wait until it is true. */
export class Mission {
  constructor(ctx) {
    this.ctx = ctx; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1200); this.scene.add(this.camera);
    this.fx = new Particles(this.scene); this.shots = new Shots(this.scene); this.t = 0; this.shake = 0; this.prompt = null; this.wait = 0;
  }
  get players() { return this.ctx.players; }
  start() { this.run = this.script(); }
  tick(dt) {
    this.t += dt; this.shake = Math.max(0, this.shake - dt * 1.6);
    if (this.run) {
      const ready = typeof this.wait === 'function' ? this.wait() : (this.wait -= dt) <= 0;
      if (ready) { const r = this.run.next(); if (r.done) this.run = null; else this.wait = r.value ?? 0; }
    }
    if (this.over) return;
    this.update(dt); this.fx.update(dt); this.shots.update(dt); hud.prompt(this.prompt);
  }
  jolt(n) { this.shake = Math.min(1.2, this.shake + n); }
  shakeCam(k = 1) { const s = this.shake ** 2 * k; this.camera.position.x += rand(-s, s); this.camera.position.y += rand(-s, s); this.camera.rotation.z += rand(-s, s) * .04; }
  /** Everybody shakes together until the bar is full. It also creeps up by itself, so nobody gets stuck. */
  *shakeUntilFull(label, icon = '📱', secs = 2.6) {
    this.charge = 0; this.prompt = { g: 'shake', label, icon, frac: 0 };
    let last = this.t;
    yield () => {
      const dt = this.t - last; last = this.t; const n = Math.max(1, this.players.length);
      this.charge += dt * (0.035 + this.players.reduce((a, p) => a + p.energy, 0) / n / secs); this.prompt.frac = this.charge; return this.charge >= 1;
    };
    this.prompt = null; this.ctx.sfx('power');
  }
  /** A quick physical move. Resolves with the set of players who did it. */
  ask(g, label, icon) { this.prompt = { g, label, icon }; this.did = new Set(); this.upSeen = new Map(this.players.map(p => [p, p.up > .9])); }
  didMove(p) { if (this.prompt && this.did && !this.did.has(p)) { this.did.add(p); this.ctx.fx(p, 'pop'); this.onDid?.(p); } }
  gesture(p) { if (this.did && this.prompt && this.prompt.g !== 'shake') this.didMove(p); }
  /** Little helpers never aim: their crosshair drifts to the nearest target for them. */
  autoAim(p, pos, dt) { const s = pos ? pos.clone().project(this.camera) : { x: 0, y: 0 }; p.ax = damp(p.ax, clamp(s.x, -.95, .95), 7, dt); p.ay = damp(p.ay, clamp(s.y, -.8, .9), 7, dt); }
  star(p, n = 1, pos) { if (p) p.stars += n; this.ctx.team.stars += n; if (pos) hud.pop(this.camera, pos, '+' + n + ' ⭐', p?.color || '#ffd84d'); }
  action() {} update() {} ui() { return { ctl: 'wait', msg: '' }; }
  dispose() { this.over = true; hud.clear(); dispose(this.scene); }
}
