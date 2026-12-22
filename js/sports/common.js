// What every sport shares: venues, crowds, cameras, scoreboards, records and the people who play.
import { THREE, V, clamp, lerp, damp, rand, pick, group, hud, Mission } from '../kit.js';
import { tex, hdr, photoSky, extra, wind } from '../assets.js';
import { detail } from '../creature.js';
import { Athlete, CAST, WHO, CHEER, GROAN, PUMP, mixPose, sample } from './athlete.js';
export { THREE, V, clamp, lerp, damp, rand, pick, group, hud, extra, tex, Athlete, CAST, WHO };

// --- records, kept on this TV ---------------------------------------------------------------------------
let book = {}; try { book = JSON.parse(localStorage.cqRecords || '{}') || {}; } catch {}
const keep = () => { try { localStorage.cqRecords = JSON.stringify(book); } catch {} };
export const best = id => book[id]?.text || 'New!';
/** Save a new best. Returns true when it beats the old one. */
export function record(id, value, text, low = false) { const o = book[id]; if (o && (low ? value >= o.value : value <= o.value)) return false; book[id] = { value, text }; keep(); return true; }
export function wins(id, won) { const o = book[id] || { value: 0, won: 0, run: 0 }; if (won) { o.won++; o.run++; } else o.run = 0; o.text = `${o.won} ${o.won === 1 ? 'win' : 'wins'}${o.run > 1 ? `, ${o.run} in a row` : ''}`; book[id] = o; keep(); return o; }

// --- ground: lines and surfaces drawn in the shader, so they stay sharp at any distance --------------------------
const G0 = `varying vec3 vW; uniform sampler2D gD,gT,gN; uniform float uWind; vec2 gn; float gr;
  float ln(float d,float w){ float f=fwidth(d); return 1.-smoothstep(w-f*.6,w+f*.6,abs(d)); }
  float box(vec2 p,vec2 c,vec2 h){ vec2 q=abs(p-c)-h; vec2 f=fwidth(p)*.6+1e-4; vec2 k=1.-smoothstep(-f,f,q); return k.x*k.y; }
  float disc(vec2 p,float r){ float d=length(p),f=fwidth(d)*.7+1e-4; return 1.-smoothstep(r-f,r+f,d); }
  vec3 turf(vec2 u,float stripe,float len){ float a=texture2D(gD,u*.013).a,b=texture2D(gD,u*.11).a,far=smoothstep(8.,60.,length(vViewPosition)); vec3 t=texture2D(gT,u*.55).rgb; float l=dot(t,vec3(.4,.5,.1)); float g=mix(l*1.9+.35,.95,far*.8); vec3 c=mix(vec3(.05,.135,.022),vec3(.105,.21,.035),a*.7+b*.35)*g; c*=1.+stripe*.2; gn+=(texture2D(gN,u*.55).xy*2.-1.)*(1.-far)*len; return c; }`;
export function groundMat(key, glsl, { map = 'leafy_grass', rough = .9, more = {}, decl = '', ...o } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: rough, ...o });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { gD: { value: detail() }, gT: { value: tex[map + '_diff'] }, gN: { value: tex[map + '_nor'] }, uWind: wind }, more);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + G0 + decl).replace('#include <color_fragment>', `vec2 u=vW.xz; vec3 c=vec3(.5); gn=vec2(0.); gr=roughness; { ${glsl} } diffuseColor.rgb=c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gr;').replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(gn.x,0.,-gn.y,0.)).xyz);');
  };
  m.customProgramCacheKey = () => 'ground' + key; return m;
}
export function plane(scene, w, d, mat, x = 0, z = 0, y = 0, n = 1) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d, n, n).rotateX(-Math.PI / 2), mat); m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m; }
export const box = (parent, w, h, d, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
export const std = (color, roughness = .6, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
/** A sign painted on a canvas. */
export function sign(text, w, h, { bg = '#13203c', fg = '#fff6df', glow = 0, font = 'Lilita One, Baloo 2, sans-serif', size = .62, sub } = {}) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.max(32, Math.round(1024 * h / w)); const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, c.width, c.height); x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; let px = c.height * size; const F = getComputedStyle(document.documentElement).getPropertyValue('--display') || font; do { x.font = `400 ${px}px ${F}`; px *= .94; } while (x.measureText(text).width > 980); x.fillText(text, 512, c.height * (sub ? .4 : .53)); if (sub) { x.font = `400 ${px * .42}px ${F}`; x.fillText(sub, 512, c.height * .8); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glow ? new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(glow, glow, glow) }) : new THREE.MeshStandardMaterial({ map: t, roughness: .7 })); return m;
}

// --- crowd ------------------------------------------------------------------------------------------------------------
const cheering = { value: 0 };
function crowdMat(rough) { const m = std('#ffffff', rough); m.onBeforeCompile = s => { s.uniforms.uT = wind; s.uniforms.uC = cheering; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT,uC; attribute float aUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{ vec3 o=instanceMatrix[3].xyz; float h=fract(sin(dot(o.xz,vec2(12.98,78.23)))*43758.5), k=clamp(uC*1.6-h*.7,0.,1.), b=abs(sin(uT*(5.+h*3.)+h*20.)); transformed.y+=k*(b*.2+.16)+sin(uT*(.6+h)+h*9.)*.012; transformed.x+=sin(uT*.5+h*30.)*.03*position.y; transformed.y+=aUp*k*(.75+b*.25); transformed.z+=aUp*k*-.1; }'); }; m.customProgramCacheKey = () => 'crowd'; return m; }
function merge(list) { const P = [], N = [], U = []; for (const [g, m, up] of list) { const q = g.toNonIndexed().applyMatrix4(m); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) U.push(up || 0); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aUp', new THREE.Float32BufferAttribute(U, 1)); return g; }
const at = (x, y, z, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, rz)), V(sx, sy, sz));
const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 3, 8), SKINS = ['#e8b595', '#d9a07c', '#c98d66', '#9c6a48', '#6b4029', '#f0c6a8'], HAIRS = ['#1a110c', '#3a2415', '#6b4423', '#a8763a', '#8a8078', '#2a1610'], TOPS = ['#d9483b', '#2f6fc4', '#f0b72f', '#3f9b57', '#f2efe6', '#23304f', '#8a4fb0', '#e07a3c', '#5bb3c9', '#444a55'];
/** seats: [x, y, z, turn] for each person. */
export class Crowd {
  constructor(scene, seats, dim = 1) {
    const body = merge([[cap(.17, .3), at(0, .36, 0, 0, 0, 1.15, 1, .75)], [cap(.085, .36), at(.1, .1, -.22, 1.45)], [cap(.085, .36), at(-.1, .1, -.22, 1.45)], [cap(.055, .22), at(.23, .42, -.03, .2, .35), .6], [cap(.055, .22), at(-.23, .42, -.03, .2, -.35), .6]]), skin = merge([[new THREE.SphereGeometry(.115, 10, 8), at(0, .84, -.01, 0, 0, .92, 1.1, 1)], [cap(.042, .2), at(.2, .27, -.18, 1.2, -.3), 1], [cap(.042, .2), at(-.2, .27, -.18, 1.2, .3), 1]]), hair = merge([[new THREE.SphereGeometry(.128, 10, 8, 0, 6.3, 0, 1.7), at(0, .87, .02, .35)]]);
    const M = [[body, TOPS, .85], [skin, SKINS, .6], [hair, HAIRS, .8]].map(([g, C, r]) => { const m = new THREE.InstancedMesh(g, crowdMat(r), seats.length); m.C = C; m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return m; }), o = new THREE.Object3D(), c = new THREE.Color();
    seats.forEach(([x, y, z, r], i) => { o.position.set(x, y, z); o.rotation.y = r + rand(-.15, .15); o.scale.setScalar(rand(.92, 1.06)); o.updateMatrix(); for (const m of M) { m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(pick(m.C)).multiplyScalar(rand(.75, 1.05) * dim)); } });
  }
}
/** A block of stepped seating facing along its own -z. Returns the seats that are taken. */
export function stand(scene, { x = 0, z = 0, turn = 0, w = 20, rows = 8, fill = .8, y = .6, rise = .42, deep = .85, color = '#aeb3ba', seat = '#2f5fa8', wall = null, skip } = {}) {
  const g = group(scene, [x, 0, z]), taken = [], conc = std(color, .92), plastic = std(seat, .55); g.rotation.y = turn; const steps = [], n = Math.floor(w / .62);
  for (let r = 0; r < rows; r++) box(g, w, y + r * rise, deep, conc, 0, (y + r * rise) / 2, r * deep);
  const sg = new THREE.BoxGeometry(.5, .06, .42), bg = new THREE.BoxGeometry(.5, .4, .05), si = new THREE.InstancedMesh(sg, plastic, n * rows), bi = new THREE.InstancedMesh(bg, plastic, n * rows), o = new THREE.Object3D(); let k = 0; g.updateMatrixWorld(true);
  for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const sx = (i - (n - 1) / 2) * .62; if (skip?.(sx, r)) continue; const sy = y + r * rise + .32, sz = r * deep + .1; o.position.set(sx, sy, sz); o.updateMatrix(); si.setMatrixAt(k, o.matrix); o.position.set(sx, sy + .25, sz + .22); o.updateMatrix(); bi.setMatrixAt(k++, o.matrix); if (Math.random() < fill) { const p = g.localToWorld(V(sx, sy + .03, sz + .06)); taken.push([p.x, p.y, p.z, turn]); } }
  si.count = bi.count = k; for (const m of [si, bi]) { m.receiveShadow = true; m.frustumCulled = false; g.add(m); } if (wall) box(g, w, y + .5, .16, std(wall, .6), 0, (y + .5) / 2, -deep / 2 - .08); return taken;
}

// --- a streak behind a fast ball --------------------------------------------------------------------------------------------
export class Trail {
  constructor(scene, color = '#ffffff', width = .05, n = 26) { this.n = n; this.w = width; this.pts = []; const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(n * 2), 1)); const I = []; for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(I); this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(color) } }, vertexShader: 'attribute float a; varying float v; void main(){ v=a; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; uniform vec3 c; void main(){ gl_FragColor=vec4(c*1.3,v*v*.62); }' })); this.m.frustumCulled = false; scene.add(this.m); }
  clear() { this.pts = []; this.g.setDrawRange(0, 0); }
  add(p, cam) {
    this.pts.unshift(p.clone()); if (this.pts.length > this.n) this.pts.pop(); const P = this.g.attributes.position, A = this.g.attributes.a, d = V(), s = V(), L = this.pts.length; if (L < 2) return this.g.setDrawRange(0, 0);
    this.pts.forEach((q, i) => { d.copy(this.pts[Math.min(i + 1, L - 1)]).sub(this.pts[Math.max(0, i - 1)]); s.copy(cam.position).sub(q).cross(d).normalize().multiplyScalar(this.w * (1 - i / L * .8)); P.setXYZ(i * 2, q.x + s.x, q.y + s.y, q.z + s.z); P.setXYZ(i * 2 + 1, q.x - s.x, q.y - s.y, q.z - s.z); A.setX(i * 2, 1 - i / L); A.setX(i * 2 + 1, 1 - i / L); }); P.needsUpdate = A.needsUpdate = true; this.g.setDrawRange(0, (L - 1) * 6);
  }
}
export function ball(r, color, { rough = .5, draw, seg = 28 } = {}) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, seg, seg * .7 | 0), std(color, rough)); if (draw) { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 512, 256); draw(x); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; m.material.map = t; m.material.color.set('#ffffff'); } m.castShadow = true; return m; }

// --- light ---------------------------------------------------------------------------------------------------------------------
export function outdoors(m, { when = 'day', sun = [-30, 46, 24], area = 24, exposure = 1.25, fog = .0016, far = 160, map = 2048, power = 4 } = {}) {
  const day = when === 'day', col = day ? '#b4c8dc' : '#8d7f94'; photoSky(m.gfx, m.scene, when, { sun, uv: day ? [.5947, .2324] : [.6045, .486], fog: col, intensity: day ? .85 : .7, power: day ? 1 : .75 }); m.scene.fog = new THREE.FogExp2(col, fog); const l = lamp(m, day ? '#fff0d8' : '#ffc795', power, sun, V(), { area, far, map }); m.gfx.look({ exposure, sat: 1.1, vignette: .28, bloom: .2, tint: day ? '#fffdf8' : '#fff4ea' }); return l;
}
export function lamp(m, color, power, from, to = V(), { area = 12, far = 80, map = 2048 } = {}) { const l = new THREE.DirectionalLight(color, power); l.position.set(...from).add(to); l.target.position.copy(to); l.userData.dir = V(...from); l.castShadow = true; l.shadow.mapSize.setScalar(map); Object.assign(l.shadow.camera, { left: -area, right: area, top: area, bottom: -area, near: 1, far }); l.shadow.bias = -.0004; l.shadow.normalBias = .02; m.scene.add(l, l.target); return l; }
export function indoors(m, { intensity = .5, exposure = 1.15, bloom = .4, bg = '#07080d' } = {}) { const e = m.gfx.pmrem.fromEquirectangular(hdr.hall.env); m.scene.userData.env = e; m.scene.environment = e.texture; m.scene.environmentIntensity = intensity; m.scene.background = new THREE.Color(bg); m.gfx.look({ exposure, sat: 1.12, vignette: .4, bloom, tint: '#fffaf4' }); }

// --- the match itself ------------------------------------------------------------------------------------------------------------
/** Finds the moment of a swing whose racket points most like the phone does, without jumping about. */
class Follow {
  constructor(clip, to, n = 72) { this.t = 0; this.to = to; this.c = clip; this.L = Array.from({ length: n + 1 }, (_, i) => { const t = i / n * to, l = sample(clip, t).tl, s = Math.hypot(...l) || 1; return [t, l.map(v => v / s)]; }); }
  step(d, dt) { let best = this.t, low = 1e9; for (const [t, l] of this.L) { const a = Math.acos(clamp(d[0] * l[0] + d[1] * l[1] + d[2] * l[2], -1, 1)), c = a * a + 5 * (t - this.t) ** 2; if (c < low) { low = c; best = t; } } this.t = damp(this.t, best, 30, dt); const p = sample(this.c, this.t), s = Math.hypot(...p.tl) || 1; p.tl = p.tl.map(v => v / s); return p; }
}
let LAG = {}; try { LAG = JSON.parse(localStorage.cqLag || '{}') || {}; } catch {}
const LEVEL = ['Friendly', 'Pro', 'Champion'], KIT = ['#ff6b57', '#38b6ff', '#5fcf66', '#ffc22e'];
export class Sport extends Mission {
  constructor(ctx) {
    super(ctx); this.level = ctx.sport.level; this.len = ctx.sport.len; this.cast = []; this.crowdHeat = 0; this.power = 0; this.camera.fov = 45; this.camera.updateProjectionMatrix(); this.view = { p: V(0, 3, 8), l: V(), pos: V(0, 3, 8), look: V(), fov: 45, k: 4 };
    this.people = ctx.players.map(p => ({ p, who: p.who, name: WHO[p.who].name, color: p.color, lefty: !!p.lefty, get human() { return !p.away; } }));
  }
  /** A computer player, picked from whoever nobody chose. */
  bot(color = '#c9ced8') { const used = this.people.concat(this.cast.map(a => a.per || {})).map(q => q.who), c = pick(CAST.filter(c => !used.includes(c.id))); return { p: null, who: c.id, name: c.name, color, human: false, bot: true }; }
  athlete(per, kit = {}) { const a = new Athlete(per.who, { shirt: per.color, ...kit }); a.per = per; if (per.lefty) a.southpaw(); this.scene.add(a.root); this.cast.push(a); return a; }
  // Camera: ask for a place to look from, and it glides there.
  cam(p, l, { k = 4, fov = 45, cut = false, half = 0 } = {}) { const v = half ? this.view2 : this.view, c = half ? this.camera2 : this.camera; v.p.set(...p); v.l.set(...l); v.k = k; v.fov = fov; if (cut) { v.pos.copy(v.p); v.look.copy(v.l); c.fov = fov; c.updateProjectionMatrix(); } }
  moveCam(dt) {
    const wide = innerWidth / innerHeight, glide = (v, c, aspect) => { const f = 1 - Math.exp(-v.k * dt), fov = lerp(c.fov, v.fov, f); v.pos.lerp(v.p, f); v.look.lerp(v.l, f); c.position.copy(v.pos); c.lookAt(v.look); if (Math.abs(fov - c.fov) > .01 || Math.abs(aspect - c.aspect) > .001) { c.fov = fov; c.aspect = aspect; c.updateProjectionMatrix(); } };
    glide(this.view, this.camera, this.split ? wide / 2 : wide); if (this.split) glide(this.view2, this.camera2, wide / 2); this.shakeCam(.25);
  }
  /** Two people against each other each get half the TV, from behind their own player. */
  halves(on) {
    if (on === !!this.split) return; if (!on) { this.split = null; this.camera.half = undefined; this.line?.remove(); this.line = null; return; }
    this.camera2 ||= this.camera.clone(); const v = this.view; this.view2 ||= { p: v.p.clone(), l: v.l.clone(), pos: v.pos.clone(), look: v.look.clone(), fov: v.fov, k: v.k }; this.camera.half = 0; this.camera2.half = 1; this.split = [this.camera, this.camera2]; this.line = Object.assign(document.createElement('div'), { id: 'split' }); document.getElementById('stage').append(this.line);
  }
  /** Which half of the TV belongs to this player. */
  halfOf(per) { return this.split ? +(this.sideOf?.(per) === 1) : null; }
  cheer(n = 1, sound = n > .7 ? 'cheer' : 'clap') { this.crowdHeat = Math.max(this.crowdHeat, n); this.ctx.sfx(sound); }
  mood(a, good) { a.play(good ? pick([CHEER, PUMP]) : GROAN, { blend: .25 }); }
  tick(dt) { if (this.frozen > 0) { this.frozen -= dt; dt *= .06; } super.tick(dt); if (this.over) return; if (this.showing) { wind.value += dt; this.fx.update(dt); return; } wind.value += dt; this.crowdHeat = Math.max(0, this.crowdHeat - dt * .38); cheering.value = damp(cheering.value, this.crowdHeat, 6, dt); this.power = Math.max(0, this.power - dt * .8); for (const a of this.cast) { a.update(dt); if (a.streak) { if (a.root.visible && a.liveK > .5 && a.swift > 9) a.streak.add(a.tip(a.tipAt), this.camera); else if (a.streak.pts.length) { a.streak.pts.length = Math.max(0, a.streak.pts.length - 2); if (a.streak.pts.length < 3) a.streak.clear(); else { const q = a.streak.pts.shift(); a.streak.add(q, this.camera); } } } } this.moveCam(dt); this.#roll(); }
  // Input. A key or an old phone without sensors sends a plain tap, which counts as a decent medium swing.
  gesture(p, m = { g: 'tap' }) {
    const per = this.people.find(q => q.p === p); if (!per) return; if (this.showing) { if (m.g === 'tap' || m.key) this.showing.skip = true; return; } const pad = this.ui(p).pad || {};
    if (m.key && pad.mode === 'jump' && m.g === 'drop') m = { g: 'let' }; if (m.key && !['hold', 'aim', 'jump'].includes(pad.mode)) { if (m.g === 'hold' && !['box', 'blade'].includes(pad.mode)) m = { g: 'tap' }; else if (m.g === 'hold') { per.keyAt = this.t; return; } else if (pad.mode === 'box') { if (this.t - per.keyAt < .22) m = { g: 'tap', d: p.steer || pick([-1, 1]) }; else return; } else if (pad.mode === 'blade') { if (this.t - per.keyAt > .22) return; m = { g: 'swipe', p: .6, d: p.steer, v: p.climb || (Math.abs(p.steer) > .3 ? 0 : -1) }; } else return; }
    if (m.g === 'hold') per.heldAt = this.t; const key = m.g === 'drop' && m.key, ago = (m.ago || 0) / 1000 + (p.link ? .012 : 0);
    // How hard: 0 a nudge, 1 all you've got. A drawn-back stroke already says so; a swing is measured by its speed.
    // at: the moment on the game's clock that the player was looking at when they swung, allowing for the TV's own delay.
    const s = { kind: m.g === 'tap' || m.g === 'swipe' ? 'swing' : m.g, p: key ? this.drawn(per) : m.g === 'drop' ? m.p ?? 0 : m.p != null ? clamp((m.p - .22) / .8) : .62, w: m.w || 0, d: m.d || 0, v: m.v || 0, tap: m.g === 'tap' || m.g === 'swipe', at: this.t - ago - this.lag(per) };
    if (s.kind === 'swing') { this.power = Math.max(this.power, s.p); if (this.tuning) return this.tuning(per, this.t - ago); } if (this.tuning) return; this.input(per, s);
  }
  /** How far back the club or arm is right now. A held key draws back steadily. */
  drawn(per) { const p = per.p; return p?.back != null ? p.back : p?.held && !p.link ? clamp((this.t - (per.heldAt ?? this.t)) / 1.5) : 0; }

  // --- the TV's delay. Most sets show the picture a tenth of a second late, which is the whole of a baseball swing. ---
  lagKey(per) { return per.p?.link ? per.p.pid : 'keys'; }
  lag(per) { return per.p ? LAG[this.lagKey(per)] ?? (per.p.link ? LAG.tv ?? .09 : .03) : 0; }
  /** Every honest swing nudges the estimate, so it keeps itself right. */
  learn(per, err) { if (!per.p || Math.abs(err) > .3) return; const E = per.errs ||= []; E.push(err); if (E.length > 9) E.shift(); if (E.length < 4) return; const m = [...E].sort((a, b) => a - b)[E.length >> 1]; if (Math.abs(m) < .02) return; per.lag0 ??= this.lag(per); this.setLag(per, clamp(this.lag(per) + m * .3, per.lag0 - .05, per.lag0 + .05)); per.errs = E.map(e => e - m * .3); }
  /** What phones show during the warm-up. */
  tuneUi(p) { return { ctl: 'sport', title: 'Warm-up', color: p.color, turn: 'tune', hint: 'Watch the TV. Swing your phone each time the ring closes on the ball.', pad: { mode: 'swing', icon: '⏱️', label: 'Swing on the beat', tip: 'This teaches the game how slow your TV is' } }; }
  setLag(per, v) { LAG[this.lagKey(per)] = clamp(v, -.05, .35); if (per.p?.link) LAG.tv = LAG[this.lagKey(per)]; try { localStorage.cqLag = JSON.stringify(LAG); } catch {} }
  /** A few beats to swing along to. Teaches the closing ring and measures the delay at the same time. */
  *tune(force) { this.wantTune = false;
    const who = this.people.filter(q => q.p?.link && (force || LAG[this.lagKey(q)] == null)); if (!who.length) return; const { say, sfx } = this.ctx, BEATS = 7, GAP = 1.15, hits = new Map(who.map(q => [q, []]));
    const el = Object.assign(document.createElement('div'), { id: 'tune', innerHTML: `<b>Warm-up</b><p>Swing your phone each time the ring closes on the ball</p><div class="tn"><i></i><u></u></div><div class="tr">${who.map(q => `<span style="--c:${q.color}">${q.name}<em></em></span>`).join('')}</div>` }); document.getElementById('stage').append(el); this.tuneEl = el; const ring = el.querySelector('i'), dot = el.querySelector('u'), out = [...el.querySelectorAll('em')];
    say('Quick warm up. Swing each time the ring closes on the ball.'); const t0 = this.t + 3.4; let last = -1; this.tuning = (per, t) => { const L = hits.get(per); if (!L) return; const n = Math.round((t - .08 - t0) / GAP), e = t - t0 - n * GAP; if (n < 0 || n >= BEATS || L[n] != null || Math.abs(e - .08) > .42) return; L[n] = e; out[who.indexOf(per)].textContent += '●'; if (per.p) this.ctx.fx(per.p, 'hit'); };
    yield () => { const x = (this.t - t0) / GAP, n = Math.floor(x), k = 1 - (x - n); ring.style.transform = `scale(${1 + k * 2.6})`; ring.style.opacity = clamp(1.25 - k); dot.style.transform = `scale(${1 + Math.max(0, (k - .8) * 1.4)})`; if (n > last) { last = n; if (n >= 0 && n < BEATS) sfx('pop'); } return x > BEATS - .35; };
    this.tuning = null; for (const [q, L] of hits) { const e = L.filter((v, n) => v != null && n > 0).sort((a, b) => a - b); if (e.length >= 3) this.setLag(q, e[e.length >> 1]); } const ok = [...hits.values()].some(L => L.filter(v => v != null).length >= 3); el.querySelector('p').textContent = ok ? 'Timing set. The game now knows your TV.' : 'No swings felt. Tapping the phone works too.'; if (ok) { sfx('star'); say('Timing set!'); } yield 1.5; el.remove(); this.tuneEl = null;
  }

  // --- telling players what they just did ---
  /** e: timing in windows, -1 the earliest that still works, 1 the latest. */
  timing(per, e, text, good = Math.abs(e) < .3) {
    const g = document.createElement('div'); g.className = 'timing'; g.style.setProperty('--c', per.color); g.innerHTML = `<b class="${good ? 'good' : Math.abs(e) > 1 ? 'bad' : ''}"></b><div><i style="left:${50 + clamp(e, -1.35, 1.35) * 35}%"></i></div><span><em>Early</em><em>Late</em></span>`; g.firstChild.textContent = text; this.#card(per, g);
  }
  /** The same card without the timing bar. */
  note(per, text, detail, good = true) { const g = document.createElement('div'); g.className = 'timing'; g.style.setProperty('--c', per.color); g.append(Object.assign(document.createElement('b'), { textContent: text, className: good ? 'good' : '' }), Object.assign(document.createElement('p'), { textContent: detail })); this.#card(per, g); }
  #card(per, g) { const h = this.halfOf(per); if (h != null) g.dataset.half = h; document.querySelectorAll('.timing').forEach(o => { if (h == null || o.dataset.half === g.dataset.half) o.remove(); }); document.getElementById('stage').append(g); setTimeout(() => g.remove(), 2300); }
  /** Freeze for a blink when something is struck well. */
  hitch(s = .07) { this.frozen = s; }
  // --- moving with the phone ---
  /** From the player's room (right, up, towards the TV) into their character's own space. */
  own(a, q, yaw = 0) { const r = a.root.rotation.y - yaw, c = Math.cos(r), s = Math.sin(r), f = a.far ? -1 : 1, X = q[0] * f, Z = -q[2] * f; return [(X * c - Z * s) * a.hand, q[1], X * s + Z * c]; }
  /** Read a player's phone into their character's own space: a.D where it points, a.F which way the screen faces, a.H a quick push, a.swift how fast it turns (rad/s). */
  sense(a, dt, yaw = 0) {
    const p = a.per.p, v = p?.vec; if (!v) return a.D = null; const put = (key, q, k) => { const n = this.own(a, q, yaw), o = a[key] || n; return a[key] = o.map((w, i) => w + (n[i] - w) * k); }, unit = q => { const l = Math.hypot(...q) || 1; return q.map(w => w / l); };
    const k = 1 - Math.exp(-dt * 48), was = a.D; a.D = unit(put('D', v, k)); if (p.face) a.F = unit(put('F', p.face, k)); put('H', p.push || [0, 0, 0], k);
    const turn = was && dt > 0 ? Math.acos(clamp(was[0] * a.D[0] + was[1] * a.D[1] + was[2] * a.D[2], -1, 1)) / dt : 0; a.swift = damp(a.swift || 0, turn, 22, dt); return a.D;
  }
  /** Let a player's phone move their character. see(p, dt) gives the pose, or nothing when the ordinary moves should show. tip: how long the gear is, for the streak behind a fast swing. */
  alive(a, see, { yaw = () => 0, tip = 0 } = {}) {
    if (!a.per.p) return; if (tip) { a.tipAt = tip; a.streak = new Trail(this.scene, '#ffffff', .022, 9); }
    a.live = (p, dt) => {
      const q = this.sense(a, dt, yaw(a)) && !(a.tapped && a.clip) ? see(p, dt) : null; if (!a.clip) a.tapped = false; a.liveK = damp(a.liveK || 0, q ? 1 : 0, q ? 22 : 9, dt); if (q) a.lastLive = q; if (a.liveK < .02 || !a.lastLive) return p;
      const l = a.lastLive, o = mixPose(p, l, a.liveK); if (q?.hd) o.hd = q.hd; else o.hd = p.hd; o.face = l.face; o.faceK = a.liveK * (l.faceK ?? 1); o.roll = (l.roll || 0) * a.liveK; return o;
    };
  }
  /** Moving a finger instead of the phone? Then the phone has nothing to say. */
  dragged(a, full) { const v = a.per.p?.vec, o = a.from; if (!v || !o) return false; return this.drawn(a.per) * full > Math.acos(clamp(v[0] * o[0] + v[1] * o[1] + v[2] * o[2], -1, 1)) * 57.3 + 22; }
  /** A character waiting, with their gear pointing wherever the phone does. */
  tilt(a, base, { hands = [.26, .2, .14], twist = .4 } = {}) { const d = a.D, h = a.H; return { ...base, tl: d, R: base.R.map((v, i) => v + d[i] * hands[i] + h[i] * .4), tw: [base.tw[0] - d[0] * twist * .4, base.tw[1] - d[0] * twist] }; }
  /** The whole swing follows the phone. clip: the moves to draw the body from, hit: when in it the ball is met.
   *  While the arm is moving the body takes whichever moment of the swing fits the phone, and the gear points exactly where the phone does. Just around a real hit it leans towards the ball, so the two meet. */
  follow(a, p, dt, { clip, hit, base, wind = 0, swinging, stop, lift = 0, ...o }) {
    if (a.swift > 5 || swinging) a.hot = .42; else a.hot = Math.max(0, (a.hot || 0) - dt); a.busy2 = damp(a.busy2 || 0, a.hot > 0 ? 1 : wind, a.hot > 0 ? 26 : 9, dt);
    const S = (a.reads ||= new Map()).get(clip) || new Follow(clip.c, clip.to); a.reads.set(clip, S); const L = S.step(a.D, dt), live = { ...L, tl: a.D, R: L.R.map((v, i) => v + (a.D[i] - L.tl[i]) * .12 + a.H[i] * .4) };
    let out = mixPose(this.tilt(a, base, o), live, a.busy2); const c = a.clip, near = c && c.c === clip.c && a.meets ? Math.exp(-(((c.t - hit) / .07) ** 2)) * .8 : 0; const reach = q => ({ ...q, R: [q.R[0], q.R[1] + lift, q.R[2]] }); if (near > .02) out = mixPose(out, reach(p), near);
    /* The phone only knows a swing at its fastest, a moment after the ball. Until then the strings stay on the ball, then they let go. */ const over = stop && a.busy2 > .5 && S.t > hit; a.stuck = damp(a.stuck || 0, over ? 1 : 0, over ? 70 : 28, dt); if (a.stuck > .02) out = mixPose(out, reach(sample(clip.c, hit)), a.stuck);
    out.hd = p.hd; out.face = a.F; out.faceK = (1 - near) * (1 - a.stuck); return out;
  }
  // --- instant replay ---
  /** Things besides the players that a replay should show: balls, pins. */
  props() { return this.ball ? [this.ball] : []; }
  #roll() { const F = this.film ||= [], put = o => [o.position.x, o.position.y, o.position.z, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w, o.scale.x, o.visible]; F.push({ t: this.t, cast: this.cast.map(a => [a, a.shown, a.root.visible, a.root.position.x, a.root.position.y, a.root.position.z, a.root.rotation.y]), props: this.props().map(o => [o, put(o)]) }); while (F[0].t < this.t - (this.reel || 5)) F.shift(); }
  #frame(A, B, k) {
    const mix = (i, x, y) => x[i] + (y[i] - x[i]) * k; for (const [i, q] of A.cast.entries()) { const [a, p, vis] = q, n = B.cast[i]; a.root.visible = vis; if (!vis || !p || n?.[0] !== a) continue; const far = Math.hypot(q[3] - n[3], q[5] - n[5]) > 1; a.root.position.set(...(far ? q.slice(3, 6) : [3, 4, 5].map(j => mix(j, q, n)))); a.root.rotation.y = q[6] + Math.atan2(Math.sin(n[6] - q[6]), Math.cos(n[6] - q[6])) * k; a.solve(n[1] && !far ? Object.assign(mixPose(p, n[1], k), { face: p.face, faceK: p.faceK, roll: p.roll }) : p); }
    for (const [i, [o, x]] of A.props.entries()) { const y = B.props[i]?.[0] === o ? B.props[i][1] : x, far = Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) > 4; o.visible = x[8]; o.position.set(...(far ? x : [0, 1, 2].map(j => mix(j, x, y))).slice(0, 3)); o.quaternion.set(x[3], x[4], x[5], x[6]); o.scale.setScalar(x[7]); }
  }
  /** Show the last moments again, slower and from closer. at: the moment that matters. before, after: how much around it. view(film time, first): where the camera goes, as [from, to, fov]. */
  *replay({ at, before = .7, after = 1, slow = .22, view }) {
    const F = (this.film || []).filter(f => f.t >= at - before && f.t <= at + after); if (F.length < 20) return; const now = this.film.at(-1), v = this.view, keep = { p: v.p.clone(), l: v.l.clone(), pos: v.pos.clone(), look: v.look.clone(), fov: v.fov, was: this.camera.fov }, el = Object.assign(document.createElement('div'), { id: 'replay', innerHTML: '<i></i>Replay' }); document.getElementById('stage').append(el); this.showEl = el; this.cue?.hide(); this.trail?.clear(); document.querySelectorAll('.timing').forEach(o => o.remove()); hud.goal('', '');
    const S = this.showing = { skip: false }; let t = F[0].t, i = 0, last = this.t, first = true; const two = !!this.split; this.halves(false); this.ctx.sfx('whoosh');
    yield () => {
      const dt = this.t - last; last = this.t; t += dt * lerp(slow, .75, clamp((Math.abs(t - at) - .12) * 4)); while (i < F.length - 2 && F[i + 1].t <= t) i++; const A = F[i], B = F[i + 1]; this.#frame(A, B, clamp((t - A.t) / Math.max(.001, B.t - A.t)));
      const [p, l, fov = 40] = view(t - at, first); if (first) { v.pos.set(...p); v.look.set(...l); this.camera.fov = fov; this.camera.updateProjectionMatrix(); } v.p.set(...p); v.l.set(...l); v.k = 7; v.fov = fov; first = false; this.moveCam(dt); if (this.trail && this.ball?.visible && t > at) this.trail.add(this.ball.position, this.camera); return S.skip || t >= F.at(-1).t;
    };
    this.#frame(now, now, 0); this.showing = null; el.remove(); this.showEl = null; this.film = []; this.trail?.clear(); v.p.copy(keep.p); v.l.copy(keep.l); v.pos.copy(keep.pos); v.look.copy(keep.look); v.fov = keep.fov; this.camera.fov = keep.was; this.camera.updateProjectionMatrix(); this.halves(two);
  }
  showUi(p) { return { ctl: 'sport', title: 'Replay', color: p.color, turn: 'replay', pad: { mode: 'swing', icon: '🎬', label: 'Tap to skip', tip: '' } }; }
  input() {}
  gauge(on, mark = null, live = this.power) { let g = document.getElementById('gauge'); if (!on) return g?.remove(); if (!g) { g = Object.assign(document.createElement('div'), { id: 'gauge', innerHTML: '<i></i><b></b>' }); document.getElementById('stage').append(g); } g.children[0].style.transform = `scaleY(${clamp(live * .88)})`; g.classList.toggle('on', mark != null && Math.abs(live - mark) < .05); g.children[1].hidden = mark == null; if (mark != null) g.children[1].style.bottom = clamp(mark) * 88 + '%'; }
  dot(per) { return `<i style="background:${per.color}"></i>${per.name}`; }
  tag(per) { return per.p ? per.name : `${per.name} (${LEVEL[this.level]})`; }
  /** Skill points for each character and sport. They drift towards how well you just played, so they fall as well as rise. 1000 makes you a pro. */
  skill(per, id, perf, line) { if (!per.p) return line; const k = `skill/${id}/${per.who}`, was = book[k]?.value || 0, now = Math.max(0, Math.round(was + clamp((perf * [900, 1600, 2400][this.level] - was) * .22, -120, 420))); book[k] = { value: now }; keep(); const pro = was < 1000 && now >= 1000; return `${line} · Skill ${now} (${now >= was ? '+' : '−'}${Math.abs(now - was)})${pro ? ' · You’re a pro!' : now >= 1000 ? ' ⭐' : ''}`; }
  /** End of the game: who won, a line for everyone, and back to the results screen. */
  *wrap(icon, title, sub, lines, id, perf) { if (id) lines = lines.map((l, i) => this.skill(this.people[i], id, clamp(perf[i], 0, 1), l)); this.gauge(false); yield 3.2; this.ctx.sfx('win'); this.ctx.finish(icon, title, { sub, lines: new Map(this.people.map((q, i) => [q.p, lines[i]])) }); }
  dispose() { this.halves(false); this.gauge(false); this.tuneEl?.remove(); this.showEl?.remove(); document.querySelectorAll('.timing').forEach(o => o.remove()); super.dispose(); }
}
/** The "swing now" sign: a ring in the air that closes on the spot where the ball will be, and turns green when it is time. */
export class Cue {
  constructor(scene, r = .2) {
    const ring = (a, b, o) => { const m = new THREE.Mesh(new THREE.RingGeometry(a, b, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: o, depthTest: false, depthWrite: false, fog: false })); m.renderOrder = 9; m.visible = false; m.onBeforeRender = (r, s, c) => { if (c.half == null) return; if (this.half != null && this.half !== c.half) { m.modelViewMatrix.scale(V(0, 0, 0)); return; } m.quaternion.copy(c.quaternion); m.updateMatrixWorld(); m.modelViewMatrix.multiplyMatrices(c.matrixWorldInverse, m.matrixWorld); }; scene.add(m); return m; };
    this.r = r; this.spot = ring(r * .9, r, .9); this.close = ring(r * .92, r * 1.04, .95);
  }
  /** left: seconds until the ball is there. win: how early or late still works. */
  show(pos, left, win, cam, size = 1) {
    const on = left < 1.1 && left > -win * 1.2; this.spot.visible = this.close.visible = on; if (!on) return; const hot = Math.abs(left) < win * .45, k = clamp(1.4 - left * 1.3);
    for (const m of [this.spot, this.close]) { m.position.copy(pos); m.quaternion.copy(cam.quaternion); m.material.color.set(hot ? '#7dff6a' : '#fff36b'); } this.spot.scale.setScalar(size); this.close.scale.setScalar(size * (1 + Math.max(0, left) * 4)); this.spot.material.opacity = k * .75; this.close.material.opacity = k;
  }
  hide() { this.spot.visible = this.close.visible = false; }
}
Object.assign(Sport, { KIT });
