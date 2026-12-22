// A walk outside: the land every kind of golf is played on. Holes are drawn from a path, a green, traps and water.
import { Sport, THREE, clamp, lerp, rand, pick, plane, groundMat, outdoors, group } from './common.js';
import { waterMat, tex } from '../assets.js';
import { kinds, grassMesh, mountains } from '../valley.js';

const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export class Course {
  constructor(H) { this.H = H; this.pin = H.path.at(-1); this.cup = [this.pin[0] + rand(-4, 4), this.pin[1] + rand(-3, 3)]; const a = rand(6.283), w = rand(.3, 1) * H.wind; this.wind = [Math.sin(a) * w, -Math.cos(a) * w]; this.height = this.height.bind(this); this.kind = this.kind.bind(this); }
  line(x, z) { let d = 1e9; const P = this.H.path; for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], bx = P[i + 1][0] - ax, bz = P[i + 1][1] - az, t = clamp(((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz)); d = Math.min(d, Math.hypot(x - ax - bx * t, z - az - bz * t)); } return d; }
  // Each is the distance to an edge: negative inside.
  green(x, z) { const [a, b] = this.H.green, dx = (x - this.pin[0]) / a, dz = (z - this.pin[1]) / b, t = Math.atan2(dz, dx); return (Math.hypot(dx, dz) - 1 - Math.sin(t * 3 + 1) * .07) * Math.min(a, b); }
  fairway(x, z) { if (this.H.par === 3 && !this.H.lead) return Math.min(this.green(x, z) - 4, 40); const P = this.H.path, start = P[0][1] - (this.H.lead ?? 62); return Math.max(this.line(x, z) - this.H.w - Math.sin(z * .045 + x * .02) * 3, z - start); }
  tee(x, z) { return Math.max(Math.abs(x) - 4, Math.abs(z) - 5); }
  trap(x, z) { let d = 1e9; for (const [a, b, r] of this.H.traps) { const t = Math.atan2(z - b, x - a); d = Math.min(d, Math.hypot(x - a, z - b) - r * (1 + Math.sin(t * 3 + a) * .16 + Math.sin(t * 5) * .07)); } return d; }
  water(x, z) { let d = 1e9; for (const [a, b, rx, rz] of this.H.water || []) { const dx = (x - a) / rx, dz = (z - b) / rz, t = Math.atan2(dz, dx); d = Math.min(d, (Math.hypot(dx, dz) - 1 - Math.sin(t * 4 + 2) * .08 - Math.sin(t * 7) * .04) * Math.min(rx, rz)); } return d; }
  height(x, z) {
    const g = this.green(x, z), t = this.tee(x, z), w = this.water(x, z), b = this.trap(x, z), far = this.line(x, z), roll = Math.sin(x * .021 + z * .013) * 1.3 + Math.sin(z * .029 - x * .011 + 2) * 1.1 + Math.sin(x * .055 + z * .047) * .35; let h = roll * (.6 + sm(20, 70, far) * 1.6) + sm(38, 95, far) * 7 + sm(12, 40, far) * Math.sin(x * .13 + z * .09) * .3;
    const c = this.gh ??= Math.sin(this.pin[0] * .021 + this.pin[1] * .013) * .8 + 1.1, dx = x - this.pin[0], dz = z - this.pin[1], top = c + dx * this.H.tilt[0] + dz * this.H.tilt[1] + Math.sin(dx * .22 + 1) * Math.cos(dz * .19) * .16; h = lerp(top, h, sm(0, 16, g)); h = lerp(.55, h, sm(0, 9, t));
    if (h < .6) h = -.15 + Math.log1p(Math.exp((h + .15) * 3)) / 3; if (w < 14) h = lerp(-1.7, Math.max(h, .1), sm(-4, 9, w)); if (b < 1.2) h -= (1 - sm(-3.4, .5, b)) * 1.05 - (1 - sm(.2, 1.2, Math.abs(b))) * .1; return h;
  }
  kind(x, z) { if (this.water(x, z) < 6 && this.height(x, z) < -.62) return 'water'; if (Math.abs(x - this.mid(z)) > 88 || z > 34 || z < this.pin[1] - 58) return 'out'; if (this.trap(x, z) < -.2) return 'bunker'; if (this.green(x, z) < 0) return 'green'; if (this.tee(x, z) < 0) return 'tee'; return this.fairway(x, z) < 0 ? 'fairway' : 'rough'; }
  mid(z) { const P = this.H.path; for (let i = 0; i < P.length - 1; i++) if (z >= P[i + 1][1]) return lerp(P[i][0], P[i + 1][0], clamp((z - P[i][1]) / (P[i + 1][1] - P[i][1]))); return P.at(-1)[0]; }
}

export class Links extends Sport {
  terrain() {
    this.sun = outdoors(this, { sun: [-46, 40, 26], area: 26, far: 190, exposure: 1.3, fog: .0019, power: 4.1, map: 3072 }); this.hills = mountains(this.scene, '#8d9a92', .5); this.grid = { value: 0 }; this.mapU = { gM: { value: null }, uR: { value: new THREE.Vector4() }, uGrid: this.grid };
    this.turf = groundMat('golf', `vec4 M=texture2D(gM,(u-uR.xy)/uR.zw); vec4 D=(M-.5)*16.; vec4 f=fwidth(u.x)+fwidth(u.y)+vec4(.04); vec4 K=1.-smoothstep(-f*.5,f*.5,D); float fw=K.r,gn2=K.g,bk=K.b,te=K.a; float s1=sign(sin(u.x*.55+u.y*.18)),s2=sign(sin(u.y*1.4)),s3=sign(sin((u.x+u.y)*1.1));
      vec3 rough=turf(u,0.,.75)*vec3(.8,.78,.7); float n=texture2D(gD,u*.043).a; rough*=.75+n*.5; c=rough; c=mix(c,turf(u,s1*.55,.3)*vec3(1.05,1.08,.95),fw); c=mix(c,turf(u*.6,s2*.5,.2)*1.1,te); vec3 gc=vec3(.115,.27,.075)*(.92+texture2D(gD,u*.4).a*.16)*(1.+s3*.05); c=mix(c,gc,gn2); gn*=1.-gn2*.85; vec3 sd=texture2D(gT2,u*.35).rgb*vec3(1.5,1.35,1.05); sd*=.85+.3*texture2D(gD,u*.3).a; c=mix(c,sd,bk); c*=1.-.35*exp(-pow(D.b*1.6,2.))*(1.-bk);
      vec3 N3=normalize(cross(dFdx(vW),dFdy(vW))); float sl=length(N3.xz)/max(abs(N3.y),.01); vec2 q=abs(fract(u)-.5); float gl=max(smoothstep(.5-fwidth(u.x)*1.1,.5,q.x),smoothstep(.5-fwidth(u.y)*1.1,.5,q.y))*gn2*uGrid; c=mix(c,mix(vec3(.5,.9,1.),vec3(1.,.35,.1),smoothstep(.01,.06,sl)),gl*.42); gr=.92-gn2*.12;`, { map: 'leafy_grass', decl: 'uniform sampler2D gM,gT2; uniform vec4 uR; uniform float uGrid;', more: { ...this.mapU, gT2: { value: tex.sand_01_diff } } });
  }
  build(H) {
    if (this.land) { this.land.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); this.scene.remove(this.land); } const c = this.c = new Course(H), L = this.land = group(this.scene), zEnd = c.pin[1] - 75, xs = H.path.map(p => p[0]), x0 = Math.min(...xs) - 115, x1 = Math.max(...xs) + 115, W = x1 - x0, D = 45 - zEnd; this.hills.position.set(c.pin[0], 0, zEnd + 240); const nx = Math.round(W / 1.7), nz = Math.round(D / 1.7);
    const g = new THREE.PlaneGeometry(W, D, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (45 + zEnd) / 2), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, c.height(p.getX(k), p.getZ(k))); g.computeVertexNormals(); const m = new THREE.Mesh(g, this.turf); m.receiveShadow = true; m.frustumCulled = false; L.add(m);
    const mw = 512, mh = 1024, data = new Uint8Array(mw * mh * 4), e = d => clamp(d / 16 + .5) * 255; for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) { const wx = x0 + (x + .5) / mw * W, wz = zEnd + (y + .5) / mh * D, o = (y * mw + x) * 4; data[o] = e(c.fairway(wx, wz)); data[o + 1] = e(c.green(wx, wz)); data[o + 2] = e(c.trap(wx, wz)); data[o + 3] = e(c.tee(wx, wz)); }
    this.mapU.gM.value?.dispose(); const t = new THREE.DataTexture(data, mw, mh); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; this.mapU.gM.value = t; this.mapU.uR.value.set(x0, zEnd, W, D);
    if (H.water) { const wm = waterMat({ foam: 0 }); wm.color.set('#1b4f63'); for (const [wx, wz, rx, rz] of H.water) { const w = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2).scale(rx * 1.5, 1, rz * 1.5), wm); w.position.set(wx, -.62, wz); w.receiveShadow = true; L.add(w); } }
    // Trees frame the hole, denser away from play.
    const K = kinds(), q = [.3, .5, .8, 1][this.gfx.level], W2 = H.woods || {}, sets = [...K.trees.map(k => [k, Math.round((W2.n || 30) * q * (D / 400 + .4)), ...(W2.size || [9, 17]), W2.off || 27]), ...K.bushes.map(k => [k, Math.round(16 * q), 1.6, 3.4, W2.off || 24])], o3 = new THREE.Object3D(); this.trees = [];
    for (const [parts, n, s0, s1, off] of sets) { const M = parts.map(k => { const im = new THREE.InstancedMesh(k.geometry, k.material, n); im.castShadow = im.receiveShadow = true; L.add(im); return im; }); for (let i = 0; i < n; i++) { let x, z, k = 0; do { z = rand(zEnd + 8, 36); x = c.mid(z) + pick([-1, 1]) * (off + Math.random() ** 1.5 * (W2.wide || 74)); } while (k++ < 30 && (c.line(x, z) < off || c.water(x, z) < 6 || c.trap(x, z) < 5 || c.green(x, z) < (W2.off ? 5 : 13) || z > -8 && Math.abs(x) < (W2.off || 16))); const s = rand(s0, s1); o3.position.set(x, c.height(x, z) - .1, z); o3.rotation.y = rand(6.28); o3.scale.setScalar(s); o3.updateMatrix(); M.forEach(m => m.setMatrixAt(i, o3.matrix)); if (s > 6) this.trees.push([x, z, s]); } M.forEach(m => m.computeBoundingSphere()); }
    const n = [0, 1400, 3200, 5200][this.gfx.level]; if (n) { this.tufts = grassMesh(n); this.tufts.castShadow = false; L.add(this.tufts); }
  }
  /** Long grass around wherever someone is standing. */
  scatter(x, z) { const T = this.tufts; if (!T) return; const c = this.c, o = new THREE.Object3D(), n = T.count; for (let i = 0; i < n; i++) { const a = rand(6.283), r = 1 + Math.random() ** .62 * 34, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, k = c.kind(px, pz); o.position.set(px, c.height(px, pz) - .01, pz); o.rotation.y = rand(6.28); o.scale.setScalar(k === 'rough' ? rand(.09, .17) * Math.min(1, .5 + r / 10) : .0001); o.updateMatrix(); T.setMatrixAt(i, o.matrix); } T.instanceMatrix.needsUpdate = true; }
}
