// What every sport shares: venues, crowds, cameras, scoreboards, records and the people who play.
import { THREE, V, clamp, lerp, damp, rand, pick, group, hud, Mission } from '../kit.js';
import { tex, hdr, photoSky, extra, wind } from '../assets.js';
import { detail } from '../creature.js';
import { Athlete, CAST, WHO, CHEER, GROAN, PUMP } from './athlete.js';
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
const LEVEL = ['Friendly', 'Pro', 'Champion'], KIT = ['#ff6b57', '#38b6ff', '#5fcf66', '#ffc22e'];
export class Sport extends Mission {
  constructor(ctx) {
    super(ctx); this.level = ctx.sport.level; this.len = ctx.sport.len; this.cast = []; this.crowdHeat = 0; this.power = 0; this.camera.fov = 45; this.camera.updateProjectionMatrix(); this.view = { p: V(0, 3, 8), l: V(), pos: V(0, 3, 8), look: V(), fov: 45, k: 4 };
    this.people = ctx.players.map(p => ({ p, who: p.who, name: WHO[p.who].name, color: p.color, get human() { return !p.away; } }));
  }
  /** A computer player, picked from whoever nobody chose. */
  bot(color = '#c9ced8') { const used = this.people.concat(this.cast.map(a => a.per || {})).map(q => q.who), c = pick(CAST.filter(c => !used.includes(c.id))); return { p: null, who: c.id, name: c.name, color, human: false, bot: true }; }
  athlete(per, kit = {}) { const a = new Athlete(per.who, { shirt: per.color, ...kit }); a.per = per; this.scene.add(a.root); this.cast.push(a); return a; }
  // Camera: ask for a place to look from, and it glides there.
  cam(p, l, { k = 4, fov = 45, cut = false } = {}) { const v = this.view; v.p.set(...p); v.l.set(...l); v.k = k; v.fov = fov; if (cut) { v.pos.copy(v.p); v.look.copy(v.l); this.camera.fov = fov; } }
  moveCam(dt) { const v = this.view, f = 1 - Math.exp(-v.k * dt); v.pos.lerp(v.p, f); v.look.lerp(v.l, f); this.camera.position.copy(v.pos); this.camera.lookAt(v.look); const fov = lerp(this.camera.fov, v.fov, f); if (Math.abs(fov - this.camera.fov) > .01) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); } this.shakeCam(.25); }
  cheer(n = 1, sound = n > .7 ? 'cheer' : 'clap') { this.crowdHeat = Math.max(this.crowdHeat, n); this.ctx.sfx(sound); }
  mood(a, good) { a.play(good ? pick([CHEER, PUMP]) : GROAN, { blend: .25 }); }
  tick(dt) { super.tick(dt); if (this.over) return; wind.value += dt; this.crowdHeat = Math.max(0, this.crowdHeat - dt * .38); cheering.value = damp(cheering.value, this.crowdHeat, 6, dt); this.power = Math.max(0, this.power - dt * .8); for (const a of this.cast) a.update(dt); this.moveCam(dt); }
  // Input. A key or an old phone without sensors sends a plain tap, which counts as a decent medium swing.
  gesture(p, m = { g: 'tap' }) {
    const per = this.people.find(q => q.p === p); if (!per) return; const pad = this.ui(p).pad || {};
    if (m.key && pad.mode !== 'hold') { if (m.g === 'hold' && pad.mode !== 'box') m = { g: 'tap' }; else if (m.g === 'hold') { per.keyAt = this.t; return; } else if (pad.mode === 'box') { if (this.t - per.keyAt < .22) m = { g: 'tap', d: p.steer || pick([-1, 1]) }; else return; } else return; }
    if (m.g === 'hold') per.heldAt = this.t; const rough = m.g === 'drop' && (m.key || !m.p) ? clamp((this.t - (per.heldAt ?? this.t)) / 1.3) : null;
    // How hard: 0 a nudge, 1 all you've got.
    const s = { kind: m.g === 'tap' ? 'swing' : m.g, raw: m.p ?? 0, p: m.p != null && rough == null ? clamp((m.p - (pad.soft ? .02 : .2)) / (pad.soft ? .55 : .85)) : rough ?? .62, w: Math.abs(m.w || 0) < .12 ? 0 : m.w, d: m.d || 0, v: m.v || 0, ago: (m.ago || 0) / 1000 + (p.link ? .035 : 0), tap: m.g === 'tap', held: m.g === 'drop' || p.held || m.key };
    if (s.kind === 'swing') this.power = Math.max(this.power, s.p); this.input(per, s);
  }
  input() {}
  gauge(on, mark = null, live = this.power) { let g = document.getElementById('gauge'); if (!on) return g?.remove(); if (!g) { g = Object.assign(document.createElement('div'), { id: 'gauge', innerHTML: '<i></i><b></b>' }); document.getElementById('stage').append(g); } g.children[0].style.transform = `scaleY(${clamp(live)})`; g.children[1].hidden = mark == null; if (mark != null) g.children[1].style.bottom = clamp(mark) * 100 + '%'; }
  dot(per) { return `<i style="background:${per.color}"></i>${per.name}`; }
  tag(per) { return per.p ? per.name : `${per.name} (${LEVEL[this.level]})`; }
  /** End of the game: who won, a line for everyone, and back to the results screen. */
  *wrap(icon, title, sub, lines) { this.gauge(false); yield 3.2; this.ctx.sfx('win'); this.ctx.finish(icon, title, { sub, lines: new Map(this.people.map((q, i) => [q.p, lines[i]])) }); }
  dispose() { this.gauge(false); super.dispose(); }
}
Object.assign(Sport, { KIT });
