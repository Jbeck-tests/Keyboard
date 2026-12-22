// The prehistoric valley: an endless winding trail through photo-real terrain, forest and grass.
import { THREE, V, clamp, damp, lerp, rand, pick, group, glow, limb, build } from './kit.js';
import { tex, model, triMat, foliage, photoSky, wind } from './assets.js';
import { detail } from './creature.js';

export const cx = z => Math.sin(z * .011) * 24 + Math.sin(z * .027 + 1) * 6; // the winding trail
export const slope = z => (cx(z - 1) - cx(z + 1)) / 2;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const LEN = 60, WIDE = 240, N = 6, NX = 96, NZ = 26;
export function height(x, z) {
  const d = Math.abs(x - cx(z)), k = sm(10, 62, d), n = Math.sin(x * .045 + z * .031) * .5 + Math.sin(x * .09 - z * .052 + 2) * .3 + Math.cos(z * .071 + x * .02) * .35;
  const ridge = 1 - Math.abs(Math.sin(x * .038 + Math.sin(z * .021) * 1.8)); let h = k * (13 + n * 9 + ridge * ridge * 15) + sm(60, 115, d) * 26;
  h += sm(8, 13, d) * (Math.sin(x * .7 + z * .2) * Math.cos(z * .6) * .22 + .25 + Math.sin(x * .23) * .3); return h + (1 - sm(3, 8, d)) * -.12 + Math.sin(x * 1.9 + z) * Math.cos(z * 1.7) * .035;
}
const quat = (nx, ny, nz, yaw) => new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(nx, ny, nz).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw));

export function groundMaterial({ grass = 'forrest_ground_01', dirt = 'rocky_trail', rock = 'rock_face_03', tint = '#ffffff' } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: .95, vertexColors: true, color: tint });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { gA: { value: tex[grass + '_diff'] }, gAn: { value: tex[grass + '_nor'] }, gB: { value: tex[dirt + '_diff'] }, gBn: { value: tex[dirt + '_nor'] }, gC: { value: tex[rock + '_diff'] }, gCn: { value: tex[rock + '_nor'] }, gD: { value: detail() } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <fog_vertex>', '#include <fog_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D gA,gAn,gB,gBn,gC,gCn,gD; vec2 gn;')
      .replace('#include <color_fragment>', `vec2 u=vW.xz; vec4 big=texture2D(gD,u*.0061), mid=texture2D(gD,u*.031); float dist=length(vViewPosition), far=smoothstep(25.,110.,dist);
        vec3 ga=mix(texture2D(gA,u*.17).rgb,texture2D(gA,u.yx*.043+.3).rgb,.35+far*.4); ga*=mix(vec3(.62,.72,.42),vec3(1.02,1.,.72),big.a*1.3-.1)*(.75+mid.a*.55);
        vec3 gb=mix(texture2D(gB,u*.15).rgb,texture2D(gB,u.yx*.052).rgb,.3+far*.3)*(.72+mid.a*.5);
        vec2 cu=vec2(u.x+u.y,vW.y*1.3); vec3 gc=mix(texture2D(gC,cu*.05).rgb,texture2D(gC,u*.06).rgb,.4)*(.65+mid.a*.6)*vec3(.86,.88,.86);
        float wt=clamp(vColor.r*1.5-.35+(mid.a-.5)*1.1,0.,1.), wr=clamp(vColor.g*2.-.6+(big.a-.5)*1.4+(mid.a-.5),0.,1.);
        vec3 al=mix(mix(ga,gb,wt),gc,wr); diffuseColor.rgb*=al*vColor.b; gn=mix(mix(texture2D(gAn,u*.17).xy,texture2D(gBn,u*.15).xy,wt),texture2D(gCn,cu*.05).xy,wr)*2.-1.; gn*=1.-far*.7;`)
      .replace('#include <normal_fragment_maps>', 'normal=normalize(normal+(viewMatrix*vec4(gn.x,0.,-gn.y,0.)).xyz*1.1);');
  };
  return m;
}
/** Curved blades in tufts; colour varies per tuft and sunlight shines through. */
export function grassMesh(count) {
  const P = [], C = [], NN = []; for (let b = 0; b < 9; b++) { const a = rand(6.28), r = rand(.32), h = rand(.55, 1.15), lean = rand(.15, .5), w = rand(.026, .046), bx = Math.cos(a) * r, bz = Math.sin(a) * r, f = rand(6.28), dx = Math.cos(f), dz = Math.sin(f); const at = (t, s) => [bx + dx * lean * t * t + -dz * w * (1 - t * .92) * s, h * t, bz + dz * lean * t * t + dx * w * (1 - t * .92) * s]; for (let i = 0; i < 3; i++) { const t0 = i / 3, t1 = (i + 1) / 3, q = [at(t0, -1), at(t0, 1), at(t1, -1), at(t1, -1), at(t0, 1), at(t1, 1)]; [t0, t0, t1, t1, t0, t1].forEach((t, j) => { P.push(...q[j]); C.push(t, t, t); NN.push(dx * .25, 1, dz * .25); }); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.userData.keep = false;
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .7, vertexColors: true });
  m.onBeforeCompile = s => { s.uniforms.uWind = wind;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uWind; varying vec3 vG;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec3 gw=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float gust=sin(uWind*1.7+gw.x*.16+gw.z*.12)*.5+sin(uWind*3.9+gw.x*.7)*.16; transformed.x+=gust*.34*position.y*position.y; transformed.z+=gust*.16*position.y*position.y; transformed*=1.-smoothstep(75.,125.,distance(gw,cameraPosition)); vG=vec3(fract(gw.x*7.31+gw.z*3.17),color.r,0.);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <color_fragment>', 'vec3 tip=mix(vec3(.2,.27,.045),vec3(.42,.4,.13),vG.x*vG.x); diffuseColor.rgb=mix(vec3(.022,.034,.01),tip,vG.y*vG.y*.8+vG.y*.2);')
      .replace('#include <normal_fragment_begin>', 'float faceDirection=1.; vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\n reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*pow(clamp(dot(normalize(vViewPosition),-directionalLights[0].direction)*.5+.5,0.,1.),4.)*.35*vG.y;\n#endif`); };
  const mesh = new THREE.InstancedMesh(g, m, count); mesh.frustumCulled = false; mesh.receiveShadow = true; return mesh;
}
let mats;
export function plantMats() {
  if (mats) return mats; const bark = n => new THREE.MeshStandardMaterial({ map: tex[n + '_diff'], normalMap: tex[n + '_nor'], roughness: .95 }), leaf = (n, c) => foliage(new THREE.MeshStandardMaterial({ map: tex['leaf_' + n], color: c }), { sway: '.006*position.y', normalUp: .65, glow: .7 });
  return mats = { pine: [bark('pine_bark'), leaf('pine', '#a9b596')], oak: [bark('bark_brown_02'), leaf('oak', '#aab37e')], ash: [bark('bark_brown_02'), leaf('ash', '#98a874')], bush: [bark('bark_brown_02'), leaf('ash', '#93a56c')], palm: triMat('palm_tree_bark', { scale: .35, tint: '#a08a70', vertex: false }) };
}
/** Scans and trees as lists of { geometry, material } that are drawn together. */
let cache;
export function kinds() { return cache ||= allKinds(); }
function allKinds() {
  const M = plantMats(), tree = (n, k) => model['tree_' + n].map(p => ({ geometry: p.geometry, material: M[k][p.name === 'wood' ? 0 : 1], leaf: p.name !== 'wood' }));
  const fol = (n, o) => model[n].map(p => [{ geometry: p.geometry, material: p.mat ||= foliage(p.material, o), leaf: true }]), scan = n => model[n].map(p => [{ geometry: p.geometry, material: p.material }]);
  const fern = fol('fern_02', { sway: '.05*position.y' }), trunk = limbGeo();
  const treeFern = fern.slice(0, 2).map(f => { const g = f[0].geometry.clone().scale(1.15, 1.0, 1.15).translate(0, .93, 0), g2 = f[0].geometry.clone().rotateY(1.1).scale(.95, 1.35, .95).translate(0, .94, 0); return [{ geometry: trunk, material: M.palm }, { geometry: g, material: f[0].material, leaf: true }, { geometry: g2, material: f[0].material, leaf: true }]; });
  return { trees: [tree('pine_a', 'pine'), tree('pine_b', 'pine'), tree('oak_a', 'oak'), tree('oak_b', 'oak'), tree('ash_a', 'ash')], bushes: [tree('bush_a', 'bush'), tree('bush_b', 'bush')], treeFern, fern, plants: [...fol('anthurium_botany_01', { sway: '.04*position.y' }).slice(0, 3), ...fol('calathea_orbifolia_01', { sway: '.04*position.y' }).slice(0, 2), ...fol('shrub_03', { sway: '.05*position.y' }).slice(0, 2), ...fol('weed_plant_02', { sway: '.05*position.y' }).slice(0, 2)], rocks: [...scan('rock_moss_set_01'), ...scan('rock_moss_set_02')], boulders: [...scan('namaqualand_boulder_02'), ...scan('namaqualand_boulder_04')], logs: [...scan('dead_tree_trunk'), ...scan('tree_stump_01')] };
}
function limbGeo() { const g = new THREE.CylinderGeometry(.035, .06, 1, 10, 8).translate(0, .5, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 + Math.sin(y * 60) * .06) + Math.sin(y * 2.2) * .05); p.setZ(i, p.getZ(i) * (1 + Math.sin(y * 60) * .06)); } g.computeVertexNormals(); return g; }

/** Many copies of one kind. Each slot is its own instanced mesh, so slots out of view cost nothing and can be refilled. */
export class Scatter {
  constructor(parent, parts, per, slots, shadow = true) { this.per = per; this.m = Array.from({ length: slots }, () => parts.map(p => { const m = new THREE.InstancedMesh(p.geometry, p.material, per); m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m; })); this.o = new THREE.Object3D(); }
  set(slot, i, pos, q, s) { this.o.position.copy(pos); this.o.quaternion.copy(q); this.o.scale.setScalar(s); this.o.updateMatrix(); for (const m of this.m[slot]) m.setMatrixAt(i, this.o.matrix); }
  hide(slot, i) { const m = this.m[slot][0], k = new THREE.Matrix4(), p = V(); m.getMatrixAt(i ? 0 : Math.min(1, this.per - 1), k); p.setFromMatrixPosition(k); this.set(slot, i, p, new THREE.Quaternion(), .0001); }
  done(slot) { for (const m of this.m[slot]) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); m.boundingSphere.radius += 1; } }
}
/** A hazy half ring of peaks. */
export function mountains(scene, tint = '#93a08a', haze = .42) {
  const g = new THREE.PlaneGeometry(1, 1, 220, 26), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) + .5, v = p.getY(i) + .5, a = Math.PI * .92 + u * Math.PI * 1.16, R = 260 + v * 220; const rid = (f, s) => 1 - Math.abs(Math.sin(a * f + s + Math.sin(a * f * .37 + s) * 1.3)); const H = 46 + rid(9, 1) ** 2 * 62 + rid(23, 4) * 22 + rid(61, 2) * 9 + rid(140, 5) * 4, y = H * v ** 1.35 * (1 + (rid(47, v * 6) - .5) * .55 * v * (1.2 - v)); p.setXYZ(i, Math.cos(a) * (R + rid(39, v * 9) * 18), y - 12, Math.sin(a) * (R + rid(33, v * 7) * 18)); } g.computeVertexNormals();
  const m = new THREE.Mesh(g, triMat('rock_face_03', { scale: .012, tint, vertex: false, moss: .5, bumps: 1.3, haze })); m.material.side = THREE.DoubleSide; m.frustumCulled = false; scene.add(m); return m;
}

export class Valley {
  constructor(gfx, scene, { sun = [-52, 44, -14], quiet } = {}) {
    this.scene = scene; this.gfx = gfx; this.z = 0; this.lava = 0; const L = gfx.level; this.keep = []; // clear zones: [z, half length]
    this.sky = photoSky(gfx, scene, 'day', { sun, uv: [.5947, .2324], fog: '#a9bccd', intensity: .95, power: 1.05 }); scene.fog = new THREE.FogExp2('#a9bccd', .0052);
    const l = this.sun = new THREE.DirectionalLight('#ffe7c2', 4.4); l.userData.dir = V(...sun); l.castShadow = true; l.shadow.mapSize.setScalar(L > 2 ? 3072 : 2048); Object.assign(l.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 230 }); l.shadow.bias = -.0004; l.shadow.normalBias = .12; l.shadow.radius = 2.5; scene.add(l, l.target);
    gfx.look({ exposure: 1.42, sat: 1.08, vignette: .35, bloom: .22, tint: '#fffaf2' });
    this.mat = groundMaterial(); this.chunks = Array.from({ length: N }, () => { const g = new THREE.PlaneGeometry(WIDE, LEN, NX, NZ).rotateX(-Math.PI / 2); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); const m = new THREE.Mesh(g, this.mat); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return { m, xs: Float32Array.from(g.attributes.position.array) }; });
    const K = kinds(), f = [.35, .55, .8, 1][L]; const S = (list, per, sh) => list.map(k => new Scatter(scene, k, Math.max(1, Math.round(per * f)), N, sh));
    this.set = { trees: S(K.trees, 4, true), bushes: S(K.bushes, 3, true), treeFern: S(K.treeFern, 4, true), fern: S(K.fern, 13, L > 2), plants: S(K.plants, 4, false), rocks: S(K.rocks, 2, true), boulders: S(K.boulders, 2, true), logs: S(K.logs, 1, true) };
    this.grassPer = [0, 900, 2200, 4200][L]; if (this.grassPer) { const first = grassMesh(this.grassPer); this.grass = Array.from({ length: N }, (_, i) => { const m = i ? new THREE.InstancedMesh(first.geometry, first.material, this.grassPer) : first; m.frustumCulled = true; m.receiveShadow = true; scene.add(m); return m; }); }
    this.mount = mountains(scene); this.#volcano(); this.chunks.forEach((c, i) => this.#fill(c, i, LEN / 2 + 6 - i * LEN));
  }
  #fill(c, slot, z) {
    const p = c.m.geometry.attributes.position, n = c.m.geometry.attributes.normal, col = c.m.geometry.attributes.color, mid = Math.round(cx(z) / (WIDE / NX)) * (WIDE / NX); c.z = z; c.m.position.set(mid, 0, z);
    for (let i = 0; i < p.count; i++) { const x = mid + c.xs[i * 3], wz = z + c.xs[i * 3 + 2], h = height(x, wz), e = .8, dx = (height(x + e, wz) - height(x - e, wz)) / (2 * e), dz = (height(x, wz + e) - height(x, wz - e)) / (2 * e), il = 1 / Math.hypot(dx, 1, dz), d = Math.abs(x - cx(wz)); p.setY(i, h); n.setXYZ(i, -dx * il, il, -dz * il); col.setXYZ(i, 1 - sm(5.5, 10.5, d), sm(.45, 1.05, Math.hypot(dx, dz)), .85 + sm(0, 30, h) * .15); }
    p.needsUpdate = n.needsUpdate = col.needsUpdate = true;
    const place = (sets, lo, hi, s0, s1, { sink = .06, tilt = .5, pow = 1.4, steep = 9 } = {}) => { for (const s of sets) { for (let i = 0; i < s.per; i++) { let ok = false; for (let k = 0; k < 6 && !ok; k++) { const wz = z + rand(-LEN / 2, LEN / 2), x = cx(wz) + pick([-1, 1]) * lerp(lo, hi, Math.random() ** pow), e = .7, dx = (height(x + e, wz) - height(x - e, wz)) / (2 * e), dz = (height(x, wz + e) - height(x, wz - e)) / (2 * e); if (Math.hypot(dx, dz) > steep) continue; if (hi - lo > 2 && lo < 20 && this.keep.some(([a, b]) => Math.abs(a - wz) < b)) continue; const sc = rand(s0, s1); s.set(slot, i, V(x, height(x, wz) - sc * sink, wz), quat(-dx * tilt, 1, -dz * tilt, rand(6.28)), sc); ok = true; } if (!ok) s.hide(slot, i); } s.done(slot); } };
    const T = this.set; place(T.trees, 17, 95, 17, 31, { tilt: 0, sink: .015, steep: 1.6 }); place(T.bushes, 12, 60, 2.6, 5.5, { tilt: .2 }); place(T.treeFern, 11.5, 42, 5.5, 10, { tilt: .1, sink: .02 }); place(T.fern, 9.3, 34, 1.5, 3.6, { sink: .02 }); place(T.plants, 9, 24, 1.1, 2.6, { sink: .03 }); place(T.rocks, 8.8, 50, .8, 3.4, { sink: .22, tilt: 1 }); place(T.boulders, 15, 80, 4, 12, { sink: .22, tilt: .7 }); place(T.logs, 12, 30, 3, 7, { sink: .06, tilt: 1 });
    if (this.grass) { const o = new THREE.Object3D(), g = this.grass[slot]; for (let i = 0; i < this.grassPer; i++) { const wz = z + rand(-LEN / 2, LEN / 2), d = 7.6 + Math.random() ** 1.7 * 34, x = cx(wz) + pick([-1, 1]) * d; o.position.set(x, height(x, wz) - .05, wz); o.rotation.set(rand(-.15, .15), rand(6.28), rand(-.15, .15)); o.scale.setScalar(rand(.7, 1.55) * (.45 + sm(7.5, 11, d) * .75)); o.scale.y *= rand(.7, 1.25); o.updateMatrix(); g.setMatrixAt(i, o.matrix); } g.instanceMatrix.needsUpdate = true; g.computeBoundingSphere(); }
  }
  #volcano() {
    const g = new THREE.CylinderGeometry(15, 130, 118, 160, 60, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i) / 118 + .5, z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), k = 1 - y; const prof = 15 + 115 * k ** 1.75, gul = (1 - Math.abs(Math.sin(a * 11 + Math.sin(k * 7 + a * 3) * .7))) * 5 * k + Math.sin(a * 29 + k * 13) * 1.6 * k + Math.sin(a * 5 + k * 3) * 4 * k; const R = prof + gul; p.setXYZ(i, Math.cos(a) * R, y * 118 + (y > .97 ? Math.sin(a * 7) * 3 + Math.sin(a * 3) * 3 : 0), Math.sin(a) * R); } g.computeVertexNormals();
    const m = this.volMat = triMat('rock_boulder_dry', { scale: .022, tint: '#5b5049', vertex: false, bumps: 1.6, haze: .36, emissive: `{ float an=atan(vP.z,vP.x); float fl=texture2D(uDetail,vec2(an*1.9,vP.y*.006+uWind*.004)).a, cr=texture2D(uDetail,vec2(an*3.1+.2,vP.y*.011)).r; float ch=smoothstep(.52,.72,sin(an*6.+fl*5.)*.5+.5-(1.-uHeat)*.22-(1.-smoothstep(10.,118.,vP.y))*.42*(1.4-uHeat)); totalEmissiveRadiance+=mix(vec3(1.,.13,.01),vec3(1.,.55,.12),fl)*ch*(1.-cr*.55)*(3.+uHeat*9.); totalEmissiveRadiance+=vec3(1.,.25,.05)*smoothstep(106.,121.,vP.y)*(1.+uHeat*3.); }` }); m.side = THREE.DoubleSide;
    this.volcano = group(this.scene); const v = new THREE.Mesh(g, m); v.frustumCulled = false; this.volcano.add(v); this.vGlow = glow('#ff6a24', 90); this.vGlow.position.y = 122; this.vGlow.material.opacity = .4; this.volcano.add(this.vGlow);
  }
  /** pos: where the player is; fx: particle system for the volcano's plume. */
  update(dt, pos, fx, eruption = 0) {
    this.z = pos.z; wind.value += dt; const k = this.lava = damp(this.lava, eruption, .7, dt), d = this.sun.userData.dir; const x = cx(this.z);
    this.sky.position.set(pos.x, 0, pos.z); this.mount.position.set(pos.x * .85, 0, pos.z); this.volcano.position.set(cx(this.z - 260) * .35 + x * .65 + 18, -14, this.z - 345);
    const tx = Math.round((pos.x + 0) / 2) * 2, tz = Math.round((this.z - 34) / 2) * 2; this.sun.position.set(tx + d.x * 1.6, d.y * 1.6, tz + d.z * 1.6); this.sun.target.position.set(tx, 0, tz);
    this.volMat.userData.heat && (this.volMat.userData.heat.value = k); this.vGlow.scale.setScalar(80 + k * 70 + Math.sin(wind.value * 5) * 6 * k); this.vGlow.material.opacity = .3 + k * .35;
    const u = this.sky.material.uniforms; u.uTint.value.set('#ffffff').lerp(TINT, k); u.uFog.value.set('#a9bccd').lerp(FOG, k); this.scene.fog.color.copy(u.uFog.value); this.scene.fog.density = .0052 + k * .0012; this.sun.color.set('#ffe7c2').lerp(SUN, k); this.sun.intensity = 4.4 - k * .9; this.scene.environmentIntensity = .95 - k * .1; this.gfx.grade.uniforms.uTint.value.set('#fffaf2').lerp(GRADE, k); u.uGlow.value = 1 - k * .7;
    this.puff = (this.puff || 0) - dt; if (fx && this.puff < 0) { this.puff = k > .3 ? .09 : .3; const c = this.volcano.position.clone().add(V(rand(-9, 9), 120, rand(-6, 6))); fx.burst(c, k > .3 ? ['#2c2422', '#3f3230', '#57402f'] : ['#8b8d92', '#a3a5a8'], 1, { kind: 'smoke', speed: 3, size: k > .3 ? 30 : 17, alpha: k > .3 ? .85 : .5, life: 7, up: 15 + k * 9, grow: 2.4, drift: [5, 0, 0] }); if (k > .3) fx.burst(c, ['#ff7a22', '#ffb347', '#ff4a10'], 5, { speed: 26, size: 3.4, life: 2.4, up: 34, gravity: 24 }); }
    this.grass?.forEach((g, i) => g.visible = this.gfx.level > 0 && Math.abs(this.chunks[i].z - this.z + 20) < 125);
    for (const [i, c] of this.chunks.entries()) if (c.z - LEN / 2 > this.z + 26) this.#fill(c, i, c.z - LEN * N);
  }
  /** Keep scenery off a stretch of trail where an obstacle or the nest will be. */
  clear(z, half) { this.keep.push([z, half]); if (this.keep.length > 4) this.keep.shift(); const m = new THREE.Matrix4(), p = V(); for (const s of Object.values(this.set).flat()) for (let k = 0; k < N; k++) { let hit = false; for (let i = 0; i < s.per; i++) { s.m[k][0].getMatrixAt(i, m); p.setFromMatrixPosition(m); if (Math.abs(p.z - z) < half && Math.abs(p.x - cx(p.z)) < 20) { s.hide(k, i); hit = true; } } if (hit) s.done(k); } }
}
const TINT = new THREE.Color(1.1, .72, .55), FOG = new THREE.Color('#8f6a58'), SUN = new THREE.Color('#ffb27c'), GRADE = new THREE.Color('#fff0e2');
