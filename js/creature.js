// Loads the sculpted creatures (tools/sculpt.py) and gives them living skin or fur.
import * as THREE from '../vendor/three.min.js';

// R: reptile scales, G: fine pores and grain, B: hair strands, A: soft clouds. Tiles seamlessly.
let detailTex;
export function detail() {
  if (detailTex) return detailTex;
  const N = 1024, d = new Uint8Array(N * N * 4); let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const cells = (n, f, k, big = 0) => { const px = Float32Array.from({ length: n * n * 2 }, rnd), wt = Float32Array.from({ length: n * n }, () => rnd() ** 4 * big), s = N / n; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const cx = x / s, cy = y / s, ix = cx | 0, iy = cy | 0; let a = 9, b = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const gx = (ix + i + n) % n, gy = (iy + j + n) % n, q = (gy * n + gx) * 2, dx = ix + i + .15 + px[q] * .7 - cx, dy = iy + j + .15 + px[q + 1] * .7 - cy, r = Math.sqrt(dx * dx + dy * dy) - wt[q >> 1]; if (r < a) { b = a; a = r; } else if (r < b) b = r; } d[(y * N + x) * 4 + k] = f(a, b); } };
  cells(26, (a, b) => 255 * Math.min(1, Math.pow(Math.min(1, (b - a) * 2.1), .55) * (.82 + .18 * (1 - a))), 0, .42); cells(70, (a, b) => 255 * Math.min(1, (b - a) * 1.7), 1); cells(96, a => a < .43 ? 255 * (1 - a / .43 * .75) : 0, 2);
  const L = [4, 8, 16, 32].map(n => ({ n, v: Float32Array.from({ length: n * n }, rnd) })); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, w = .5; for (const { n, v } of L) { const fx = x / N * n, fy = y / N * n, ix = fx | 0, iy = fy | 0; let u = fx - ix, t = fy - iy; u = u * u * (3 - 2 * u); t = t * t * (3 - 2 * t); const g = (i, j) => v[((iy + j) % n) * n + (ix + i) % n]; s += w * ((g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - t) + (g(0, 1) * (1 - u) + g(1, 1) * u) * t); w /= 2; } d[(y * N + x) * 4 + 3] = 255 * s; }
  detailTex = new THREE.DataTexture(d, N, N); detailTex.wrapS = detailTex.wrapT = THREE.RepeatWrapping; detailTex.magFilter = THREE.LinearFilter; detailTex.minFilter = THREE.LinearMipmapLinearFilter; detailTex.generateMipmaps = true; detailTex.anisotropy = 8; detailTex.needsUpdate = true; return detailTex;
}
export const TRIPLANAR = `uniform sampler2D uDetail; varying vec3 vRest; varying vec3 vRestN;
  vec4 tri(vec3 p, vec3 w){ return texture2D(uDetail,p.zy)*w.x+texture2D(uDetail,p.xz)*w.y+texture2D(uDetail,p.xy)*w.z; }
  vec3 bump(vec3 n, vec3 pos, float h, float hx, float hy, float face){ vec3 a=normalize(dFdx(pos)),b=normalize(dFdy(pos)); float s=length(dFdx(pos)),t=length(dFdy(pos)); vec3 r1=cross(b,n),r2=cross(n,a); float det=dot(a,r1)*face; vec3 g=sign(det)*((hx-h)/max(s,1e-5)*r1+(hy-h)/max(t,1e-5)*r2); return normalize(abs(det)*n-g); }`;

const skins = new Map();
/** scale: scales per unit, bumps: how deep, kind 0 = scales, 1 = smooth wet skin */
export function skin({ scale = .3, bumps = .02, kind = 0, wet = 0, tint = '#ffffff', big = 0, wings = false, glow = 1.8 } = {}) {
  const key = [scale, bumps, kind, wet, big, wings, glow, tint.isColor ? tint.toArray() : tint].join(); if (skins.has(key)) return skins.get(key);
  const m = wet ? new THREE.MeshPhysicalMaterial({ clearcoat: wet, clearcoatRoughness: .12 }) : new THREE.MeshStandardMaterial(); m.color.set(tint); if (wings) m.transparent = true;
  m.onBeforeCompile = s => {
    s.uniforms.uDetail = { value: detail() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCol; attribute vec4 aMat; attribute float aAux; varying float vAux; varying vec4 vCol; varying vec4 vMat; varying vec3 vRest; varying vec3 vRestN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCol=aCol; vMat=aMat; vAux=aAux; vRest=position; vRestN=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vCol; varying vec4 vMat; varying float vAux; float gH; ${TRIPLANAR}
      float skinH(vec3 p, vec3 w){ vec4 a=tri(p*${scale.toFixed(3)},w), b=tri(p*${(scale * 3.1).toFixed(3)}+.37,w); float h=${kind ? 'b.g*.35+a.a*.6' : 'a.r*.62+b.r*.22+b.g*.16'}; ${big ? `vec4 c=tri(p*${(scale * big).toFixed(3)}+.13,w); h=mix(h,c.r*.86+b.g*.14,smoothstep(.25,.75,vAux+(a.a-.5)*.35));` : ''} return h; }`)
      .replace('#include <color_fragment>', `vec3 W=pow(abs(normalize(vRestN)),vec3(5.)); W/=W.x+W.y+W.z; gH=skinH(vRest,W); vec3 base=vCol.rgb*vCol.rgb; vec4 big=tri(vRest*.11,W);
        base*=mix(1.,${kind ? '.86+gH*.3' : '.5+gH*.72'},vMat.y); base*=mix(1.,.74+big.a*.55,vMat.y); diffuseColor.rgb=mix(vec3(1.),diffuseColor.rgb,step(.1,vMat.y))*base; ${wings ? 'if(vAux>.9&&vMat.y<.02) diffuseColor.a=.42;' : ''}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vCol.rgb*vCol.rgb*vMat.w*' + glow.toFixed(2) + ';')
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(vMat.x+(.5-gH)*.22*vMat.y,.04,1.);`)
      .replace('#include <normal_fragment_maps>', `if(vMat.y>.02){ float hx=skinH(vRest+dFdx(vRest),W), hy=skinH(vRest+dFdy(vRest),W); normal=bump(normal,-vViewPosition,gH*BA,hx*BA,hy*BA,faceDirection); }`.replaceAll('BA', (bumps).toFixed(4) + '*vMat.y'))
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vCol.a; reflectedLight.indirectSpecular*=vCol.a*vCol.a; reflectedLight.directDiffuse*=mix(1.,vCol.a,.35);\n#if defined(USE_CLEARCOAT)\nclearcoatSpecularIndirect*=vCol.a;\n#endif');
  };
  m.customProgramCacheKey = () => 'skin' + key; skins.set(key, m); return m;
}

/** How detailed creatures should be, 0 to 3. Set by the renderer. */
export const lod = { level: 3 };
/** Fur: thin shells of strands stacked outward. aMat.z holds how long the fur is at each point. */
export function furry(name, { len = .4, shells = 28, density = .8, tint = '#ffffff', root = .34, wave = .16, droop = .5 } = {}) {
  shells = Math.round(shells * [.4, .55, .75, 1][lod.level]); const g = files.get(name).g, ig = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'aCol', 'aMat', 'skinIndex', 'skinWeight']) ig.setAttribute(k, g.attributes[k]); ig.setIndex(g.index); ig.instanceCount = shells;
  ig.setAttribute('aShell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: shells }, (_, i) => (i + 1) / shells), 1)); ig.userData.keep = true;
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: .72, alphaToCoverage: true });
  m.onBeforeCompile = s => {
    s.uniforms.uDetail = { value: detail() };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aShell; attribute vec4 aCol; attribute vec4 aMat; varying vec4 vCol; varying float vS; varying vec2 vF; varying vec3 vRest; varying vec3 vRestN;').replace('#include <begin_vertex>', `vCol=aCol; vS=aShell; vF=aMat.zw; vRest=position; vRestN=normal; vec3 dirF=normalize(normal+vec3(0.,-${droop.toFixed(2)}*aShell,.3*aShell)); vec3 transformed=position+dirF*aShell*aMat.z*${len.toFixed(3)};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vCol; varying float vS; varying vec2 vF; float gS; ${TRIPLANAR}`)
      .replace('#include <color_fragment>', `if(vF.x<.03) discard; vec3 W=pow(abs(normalize(vRestN)),vec3(9.)); W/=W.x+W.y+W.z; vec4 cl=tri(vRest*.17,W), c2=tri(vRest*.43+.3,W);
        vec3 bend=vec3(cl.a-.5,c2.a-.5,cl.a-c2.a)*vS*vS*${wave.toFixed(3)}*2.; vec3 q=(vRest+bend)*${density.toFixed(3)}; vec4 st=tri(q,W); float tuft=tri((vRest+bend*1.6)*${(density * .27).toFixed(3)},W).b; gS=st.b;
        float h=st.b*(.72+.6*cl.a)+tuft*.2-vS*.97-.03; float cov=clamp(h/max(fwidth(st.b),.04)+.5,0.,1.); if(cov<.04) discard; diffuseColor.a=cov;
        diffuseColor.rgb*=vCol.rgb*vCol.rgb*mix(${root.toFixed(2)},1.18,pow(vS,.75))*(.72+cl.a*.36+c2.a*.3);`)
      .replace('#include <emissivemap_fragment>', 'float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.5); totalEmissiveRadiance+=diffuseColor.rgb*(edge*.14*vS+vF.y*1.7*vS);')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=vCol.a*mix(.45,1.,vS); reflectedLight.directDiffuse*=mix(.5,1.12,vS); reflectedLight.directSpecular*=vS*.8;');
  };
  m.customProgramCacheKey = () => 'fur' + [len, density, root, wave, droop].join(); return { ig, m };
}
const files = new Map();
export async function loadCreature(name) {
  const b = await (await fetch(new URL(`../assets/creatures/${name}.bin`, import.meta.url))).arrayBuffer(), n = new DataView(b).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)));
  let o = 4 + n; const take = (T, len) => { const a = new T(b, o, len); o += Math.ceil(len * T.BYTES_PER_ELEMENT / 4) * 4; return a; };
  const q = take(Uint16Array, h.n * 4), pos = new Float32Array(h.n * 3), aux = new Float32Array(h.n); for (let i = 0; i < h.n; i++) { aux[i] = q[i * 4 + 3] / 65535; for (let k = 0; k < 3; k++) pos[i * 3 + k] = h.lo[k] + q[i * 4 + k] / 65535 * (h.hi[k] - h.lo[k]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aAux', new THREE.BufferAttribute(aux, 1)); const nn = take(Int8Array, h.n * 4), nor = new Float32Array(h.n * 3); for (let i = 0; i < h.n; i++) for (let k = 0; k < 3; k++) nor[i * 3 + k] = nn[i * 4 + k] / 127; g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aCol', new THREE.BufferAttribute(take(Uint8Array, h.n * 4), 4, true)); g.setAttribute('aMat', new THREE.BufferAttribute(take(Uint8Array, h.n * 4), 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(take(Uint8Array, h.n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(take(Uint8Array, h.n * 4), 4, true));
  g.setIndex(new THREE.BufferAttribute(take(h.wide ? Uint32Array : Uint16Array, h.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); g.userData.keep = true; files.set(name, { g, bones: h.bones });
}
export const has = name => files.has(name);
/** A posable copy: { root, mesh, bones: { head, jaw, ... } } */
export function creature(name, material, fur) {
  const f = files.get(name), root = new THREE.Group(), bones = {}, list = f.bones.map(b => { const x = new THREE.Bone(); x.name = b.name; x.position.set(...b.at); bones[b.name] = x; return x; });
  f.bones.forEach((b, i) => { if (b.parent) bones[b.parent].add(list[i]); });
  const mesh = new THREE.SkinnedMesh(f.g, material); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; list.filter((_, i) => !f.bones[i].parent).forEach(b => mesh.add(b)); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list)); root.add(mesh);
  if (fur) { const { ig, m } = furry(name, fur), shell = new THREE.SkinnedMesh(ig, m); shell.frustumCulled = false; shell.receiveShadow = true; root.add(shell); shell.updateMatrixWorld(true); shell.bind(mesh.skeleton, mesh.bindMatrix); root.userData.fur = shell; }
  const lids = f.bones.flatMap((b, i) => b.lid ? [{ b: list[i], ax: new THREE.Vector3(...b.lid), a: b.lid[3] }] : []), seed = Math.random() * 9;
  /** Close the eyes: 0 open, 1 shut. */
  const shut = k => lids.forEach(l => l.b.quaternion.setFromAxisAngle(l.ax, l.a * k));
  return { root, mesh, bones, name, shut, seed, blink(t, min = 0) { const p = (t + seed) % 4.3, k = p < .22 ? Math.sin(p / .22 * Math.PI) : 0; shut(Math.max(k, min)); } };
}
export const geometryOf = name => files.get(name).g;
