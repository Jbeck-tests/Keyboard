// Loads photo textures, scanned models and creatures, and makes the materials that use them.
import * as THREE from '../vendor/three.min.js';
import { loadCreature, detail, has } from './creature.js';
const url = p => new URL('../assets/' + p, import.meta.url).href;
export const tex = {}, model = {}, hdr = {};
export const wind = { value: 0 };

async function texture(name, srgb, repeat = true) {
  const t = await new THREE.TextureLoader().loadAsync(url(`textures/${name}.webp`)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return tex[name] = t;
}
export async function sky(name) {
  const [img, h] = await Promise.all([new THREE.TextureLoader().loadAsync(url(`sky/${name}.webp`)), new THREE.HDRLoader().loadAsync(url(`sky/${name}.hdr`))]);
  img.colorSpace = THREE.SRGBColorSpace; img.wrapS = THREE.RepeatWrapping; h.mapping = THREE.EquirectangularReflectionMapping; hdr[name] = { img, env: h };
}
/** Every mesh of a scan, as { geometry, material } in its own local space, resting on the ground, unit sized. */
async function glb(name) {
  const g = await new THREE.GLTFLoader().loadAsync(url(`models/${name}.glb`)), out = []; g.scene.updateMatrixWorld(true);
  g.scene.traverse(o => { if (!o.isMesh) return; const G = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const a = o.geometry.attributes[k]; if (!a) continue; const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c); G.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); } G.setIndex(o.geometry.index); G.applyMatrix4(o.matrixWorld); G.userData.keep = true; out.push({ name: o.name, geometry: G, material: o.material }); });
  return model[name] = out;
}
/** Centre a part over its base and scale it so its largest side (or height) is 1. */
export function unit(p, byHeight = false) { const g = p.geometry; g.computeBoundingBox(); const b = g.boundingBox, s = b.getSize(new THREE.Vector3()), k = 1 / (byHeight ? s.y : Math.max(s.x, s.y, s.z)); g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); g.scale(k, k, k); g.computeBoundingSphere(); return p; }

const swayHead = 'uniform float uWind;', swayBody = k => `#include <begin_vertex>
  #ifdef USE_INSTANCING
  { vec3 wp=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float amp=${k}; float ph=uWind*1.6+wp.x*.13+wp.z*.11; transformed.x+=amp*(sin(ph)+.45*sin(ph*2.7+position.y*3.)); transformed.z+=amp*.6*cos(ph*.8+position.x*2.); }
  #endif`;
/** Leaves: cut out, sway in the wind and glow when the sun is behind them. */
export function foliage(m, { sway = '.012*position.y', glow = .55, normalUp = 0 } = {}) {
  m = m.clone(); m.side = THREE.DoubleSide; m.alphaTest = .45; m.transparent = false; m.depthWrite = true; m.roughness = .75; m.metalness = 0; m.roughnessMap = m.metalnessMap = m.aoMap = null;
  m.onBeforeCompile = s => {
    s.uniforms.uWind = wind; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + swayHead).replace('#include <begin_vertex>', swayBody(sway)); if (normalUp) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `vec3 objectNormal=normalize(mix(normal,normalize(position*vec3(1.,.6,1.)+vec3(0.,.15,0.)),${normalUp.toFixed(2)}));`);
    s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS > 0\n{ float back=pow(clamp(dot(normalize(vViewPosition),-directionalLights[0].direction)*.5+.5,0.,1.),3.)*.9+.18; reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.05,1.15,.55)*directionalLights[0].color*back*${(glow * .2).toFixed(3)}; }\n#endif`);
  };
  m.customProgramCacheKey = () => 'leaf' + sway + glow + normalUp; return m;
}
/** A photo texture projected from three sides, so any shape can wear it without seams. Vertex colours tint it. */
export function triMat(name, { scale = .2, tint = '#ffffff', rough = .85, metal = 0, bumps = 1, vertex = true, emissive = '', moss = 0, haze = 1, space = 'position' } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: rough, metalness: metal, vertexColors: vertex });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uMap: { value: tex[name + '_diff'] }, uNor: { value: tex[name + '_nor'] }, uDetail: { value: detail() }, uMoss: { value: tex.forrest_ground_01_diff }, uWind: wind, uHeat: m.userData.heat ||= { value: 0 } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vN3;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvP=${space}; vN3=normal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; varying vec3 vN3; uniform sampler2D uMap,uNor,uDetail,uMoss; uniform float uWind,uHeat; vec3 tw;`)
      .replace('#include <color_fragment>', `tw=pow(abs(normalize(vN3)),vec3(4.)); tw/=tw.x+tw.y+tw.z; vec3 tp=vP*${scale.toFixed(4)}; vec3 tc=texture2D(uMap,tp.zy).rgb*tw.x+texture2D(uMap,tp.xz).rgb*tw.y+texture2D(uMap,tp.xy).rgb*tw.z;
        float tb=texture2D(uDetail,tp.xz*.13+tp.y*.05).a; tc*=.72+tb*.6; ${moss ? `tc=mix(tc,texture2D(uMoss,vP.xz*.25).rgb,smoothstep(.35,.8,normalize(vN3).y+tb*.5-.25)*${moss.toFixed(2)});` : ''}\n#include <color_fragment>\ndiffuseColor.rgb*=tc;`)
      .replace('#include <normal_fragment_maps>', `{ vec3 nx=texture2D(uNor,tp.zy).xyz*2.-1., ny=texture2D(uNor,tp.xz).xyz*2.-1., nz=texture2D(uNor,tp.xy).xyz*2.-1.; vec3 sg=sign(vN3);
        vec3 d=vec3(0.,nx.y,nx.x)*tw.x+vec3(ny.x,0.,ny.y)*tw.y+vec3(nz.x,nz.y,0.)*tw.z; vec3 q=normalize(cross(dFdx(vP),dFdy(vP))); vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),A=dFdx(vP),B=dFdy(vP);
        float aa=dot(A,A),bb=dot(B,B),ab=dot(A,B),de=max(aa*bb-ab*ab,1e-9); vec2 co=vec2(dot(d,A)*bb-dot(d,B)*ab,dot(d,B)*aa-dot(d,A)*ab)/de; vec3 dv=X*co.x+Y*co.y; float dl=length(dv); normal=normalize(normal+dv/max(dl,1e-5)*min(length(d),1.2)*${bumps.toFixed(2)}); }`);
    if (haze !== 1) s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth*${(haze * haze).toFixed(4)}));`);
    if (emissive) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', emissive);
  };
  m.customProgramCacheKey = () => ['tri', name, scale, bumps, emissive, moss, haze, space].join(); return m;
}

const T = ['rocky_trail', 'forrest_ground_01', 'rock_face_03', 'mossy_rock', 'sandy_gravel', 'pine_bark', 'bark_brown_02', 'palm_tree_bark', 'rock_boulder_dry'];
const M = ['fern_02', 'anthurium_botany_01', 'calathea_orbifolia_01', 'shrub_03', 'shrub_sorrel_01', 'weed_plant_02', 'rock_moss_set_01', 'rock_moss_set_02', 'namaqualand_boulder_02', 'namaqualand_boulder_04', 'moon_rock_01', 'moon_rock_02', 'moon_rock_03', 'moon_rock_04', 'moon_rock_05', 'dead_tree_trunk', 'tree_stump_01', 'food_apple_01', 'food_lime_01', 'food_pomegranate_01', 'food_avocado_01', 'food_pears_asian_01', 'bananas', 'tree_pine_a', 'tree_pine_b', 'tree_oak_a', 'tree_oak_b', 'tree_ash_a', 'tree_bush_a', 'tree_bush_b'];
const C = ['trex', 'bronto', 'ptero', 'baby', 'ember', 'bubble', 'zap', 'leaf'];
const wanted = new Map();
/** Fetch creatures that are not needed at the start. Says which of them are ready. */
export async function need(ids) { await Promise.all(ids.map(id => { if (has(id)) return; if (!wanted.has(id)) wanted.set(id, loadCreature(id).catch(() => {}).finally(() => wanted.delete(id))); return wanted.get(id); })); return ids.filter(has); }
export async function loadAll(progress = () => {}) {
  let done = 0; const jobs = [...T.flatMap(n => [() => texture(n + '_diff', true), () => texture(n + '_nor', false)]), ...['leaf_oak', 'leaf_ash', 'leaf_pine', 'earth', 'earth_night'].map(n => () => texture(n, true)), ...['day', 'dusk'].map(n => () => sky(n)), ...M.map(n => () => glb(n)), ...C.map(n => () => loadCreature(n))];
  const total = jobs.length, run = async () => { for (let j; j = jobs.shift();) { for (let i = 0; ; i++) try { await j(); break; } catch (e) { if (i > 2) throw e; await new Promise(r => setTimeout(r, 600)); } progress(++done / total); } };
  await Promise.all(Array.from({ length: 8 }, run));
  // The scans are dark, wet rock; lift them so they read on a TV across the room.
  for (const [n, c] of [['rock_moss_set_01', [2.1, 2, 1.85]], ['rock_moss_set_02', [2.1, 2, 1.85]], ['dead_tree_trunk', [1.9, 1.75, 1.6]], ['tree_stump_01', [1.7, 1.6, 1.5]], ['namaqualand_boulder_02', [1.05, 1.15, 1.2]], ['namaqualand_boulder_04', [1.05, 1.15, 1.2]]]) for (const m of new Set(model[n].map(p => p.material))) m.color.setRGB(...c);
  for (const n of M) if (n.startsWith('tree_')) { const h = {}; for (const p of model[n]) { h[p.name] = p; } const b = new THREE.Box3(); model[n].forEach(p => { p.geometry.computeBoundingBox(); b.union(p.geometry.boundingBox); }); const k = 1 / b.max.y; model[n].forEach(p => p.geometry.scale(k, k, k)); }
    else model[n].forEach(p => unit(p, /fern|shrub|weed|anth|cala/.test(n) ? false : false));
}
const packs = new Map();
/** Extra textures and lights that only some games use. */
export function extra(names, light) { const get = (k, f) => { if (!packs.has(k)) packs.set(k, f().catch(e => { packs.delete(k); throw e; })); return packs.get(k); }; return Promise.all([...names.flatMap(n => [get(n + '_diff', () => texture(n + '_diff', true)), get(n + '_nor', () => texture(n + '_nor', false))]), ...(light ? [get('~' + light, async () => { const h = await new THREE.HDRLoader().loadAsync(url(`sky/${light}.hdr`)); h.mapping = THREE.EquirectangularReflectionMapping; hdr[light] = { env: h }; })] : [])]); }
/** Photo sky dome plus the light it casts. */
export function photoSky(gfx, scene, name, { sun = [0, 1, 0], uv = [.5, .5], tint = '#ffffff', power = 1, intensity = 1, fogHeight = .06, fog = '#c3d3e2' } = {}) {
  // Turn the photo so that its sun sits where the scene's sun is.
  const want = Math.atan2(sun[2], sun[0]) / (2 * Math.PI) + .5, turn = uv[0] - want;
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { map: { value: hdr[name].img }, uTurn: { value: turn }, uTint: { value: new THREE.Color(tint) }, uP: { value: power }, uFog: { value: new THREE.Color(fog) }, uH: { value: fogHeight }, uSun: { value: new THREE.Vector3(...sun).normalize() }, uGlow: { value: 1 } },
    vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww; }',
    fragmentShader: `varying vec3 p; uniform sampler2D map; uniform float uTurn,uP,uH,uGlow; uniform vec3 uTint,uFog,uSun; void main(){ vec3 d=normalize(p); float u=atan(d.z,d.x)/6.2831853+.5+uTurn, v=acos(clamp(d.y,-1.,1.))/3.14159265; vec2 q=vec2(u,1.-min(v,.536)/.5371); vec2 dx=dFdx(q),dy=dFdy(q); if(abs(dx.x)>.5)dx.x=0.; if(abs(dy.x)>.5)dy.x=0.;
      vec3 c=textureGrad(map,q,dx,dy).rgb; float l=dot(c,vec3(.3,.6,.1)); c*=uP*(1.+smoothstep(.7,1.,l)*.9); float s=max(dot(d,uSun),0.); c+=vec3(1.,.86,.65)*(pow(s,350.)*7.+pow(s,24.)*.3)*uGlow; c*=uTint; c=mix(uFog,c,smoothstep(-.01,uH,d.y)); gl_FragColor=vec4(c,1.); }` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(800, 48, 32), mat); m.frustumCulled = false; m.renderOrder = -10; scene.add(m);
  const e = gfx.pmrem.fromEquirectangular(hdr[name].env); scene.userData.env = e; scene.environment = e.texture; scene.environmentIntensity = intensity; scene.environmentRotation = new THREE.Euler(0, turn * 2 * Math.PI, 0); return m;
}

// --- made materials ---------------------------------------------------------------------------------
/** Painted spaceship metal: riveted panels, grime and (optionally) lit windows. */
export function hullMat({ scale = 1, rough = .42, metal = .75, lit = 0, tint = '#ffffff' } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: tint, vertexColors: true, roughness: rough, metalness: metal });
  m.onBeforeCompile = s => {
    s.uniforms.uDetail = { value: detail() }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vN3;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position; vN3=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; varying vec3 vN3; uniform sampler2D uDetail; float pH,pL,pG; float h2(vec2 p){ p=fract(p*vec2(.1031,.1137)); p+=dot(p,p.yx+33.3); return fract((p.x+p.y)*p.x*7.); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec3 an=abs(normalize(vN3)); vec2 u=(an.x>an.y&&an.x>an.z?vP.zy:an.y>an.z?vP.xz:vP.xy)*${scale.toFixed(3)}+17.; vec2 fw=fwidth(u); float k=1.; pH=h2(floor(u)); if(pH>.55){ u*=2.; k=2.; pH=h2(floor(u)+71.); } else if(pH<.2){ u*=vec2(1.,3.); k=3.; pH=h2(floor(u)+13.); }
        vec2 f=fract(u); float e=min(min(f.x,1.-f.x),min(f.y,1.-f.y))/k, aa=min(fw.x+fw.y,.5); pL=mix(smoothstep(.002,.01+aa,e),1.,smoothstep(.15,.5,aa)); pG=texture2D(uDetail,vP.xz*.21+vP.y*.17).a*.6+texture2D(uDetail,vP.zy*.63).a*.4; diffuseColor.rgb*=mix(.5,1.,pL)*(.78+pH*.32)*(.72+pG*.5); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness+(pH-.5)*.22+(.5-pG)*.4,.12,1.);')
      .replace('#include <emissivemap_fragment>', lit ? `{ vec2 u=vec2(atan(vP.z,vP.x)*${(lit * 9).toFixed(1)},vP.y*${(lit * 1.6).toFixed(2)}); vec2 f=fract(u); float w=step(.86,h2(floor(u)))*smoothstep(.28,.32,f.x)*(1.-smoothstep(.68,.72,f.x))*smoothstep(.38,.42,f.y)*(1.-smoothstep(.58,.62,f.y)); totalEmissiveRadiance+=vec3(1.,.78,.42)*w*5.; }` : '');
  };
  m.customProgramCacheKey = () => ['hull', scale, lit].join(); return m;
}
/** Molten rock: dark crust drifting over glowing cracks. */
export function lavaMat(scale = .16) {
  const m = new THREE.MeshStandardMaterial({ color: '#1c1210', roughness: .9 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uDetail: { value: detail() }, uWind: wind }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform sampler2D uDetail; uniform float uWind;').replace('#include <emissivemap_fragment>', `{ vec2 u=vP.xz*${scale.toFixed(3)}+vP.y*.13; float a=texture2D(uDetail,u*.5+vec2(uWind*.018,uWind*.006)).a, b=texture2D(uDetail,u*1.3-vec2(uWind*.026,0.)+a*.16).a; float c=(1.-smoothstep(.3,.62,abs(a-.5)*3.2+b*.55)); float hot=c+(1.-smoothstep(.3,.52,b))*.35; totalEmissiveRadiance+=mix(vec3(.55,.025,0.),vec3(1.,.42,.06),clamp(hot,0.,1.))*hot*hot*6.; }`); };
  m.customProgramCacheKey = () => 'lava' + scale; return m;
}
export function waterMat({ foam = .8 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: '#0d2a2c', roughness: .06, metalness: 0, transparent: true, opacity: .9 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uDetail: { value: detail() }, uWind: wind }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; uniform sampler2D uDetail; uniform float uWind; float wh(vec2 p){ return texture2D(uDetail,p*.06+vec2(uWind*.03,0.)).a+texture2D(uDetail,p*.15-vec2(uWind*.045,uWind*.02)).a*.5; }')
      .replace('#include <normal_fragment_maps>', `{ float e=.12,a=wh(vP.xz); vec2 g=vec2(wh(vP.xz+vec2(e,0.))-a,wh(vP.xz+vec2(0.,e))-a)/e; normal=normalize(normal+(viewMatrix*vec4(-g.x,0.,-g.y,0.)).xyz*.55); float fo=smoothstep(.98,1.12,a); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.75,.82,.82),fo*${foam.toFixed(2)}); }`); };
  m.customProgramCacheKey = () => 'water' + foam; return m;
}
export const glass = (color = '#bfe8ff', opacity = .22) => new THREE.MeshPhysicalMaterial({ color, roughness: .03, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, transparent: true, opacity, depthWrite: false, envMapIntensity: 2.5, side: THREE.FrontSide });
export const hot = (color, k = 5) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), fog: false });
/** One scanned object, centred, with its longest side = size. */
export function scan(name, size = 1, i = 0) {
  const p = model[name][i % model[name].length]; if (!p.mid) { p.mid = p.geometry.clone(); p.mid.computeBoundingBox(); const c = p.mid.boundingBox.getCenter(new THREE.Vector3()); p.mid.translate(-c.x, -c.y, -c.z); p.mid.userData.keep = true; }
  const m = new THREE.Mesh(p.mid, p.material); m.castShadow = m.receiveShadow = true; m.scale.setScalar(size); return m;
}
/** A ball of crackling energy. */
export const plasma = (deep, bright) => new THREE.ShaderMaterial({ uniforms: { uD: { value: detail() }, t: wind, a: { value: new THREE.Color(deep) }, b: { value: new THREE.Color(bright) } }, vertexShader: 'varying vec3 n,v,p; void main(){ p=normalize(position); vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
  fragmentShader: 'varying vec3 n,v,p; uniform sampler2D uD; uniform float t; uniform vec3 a,b; void main(){ vec2 u=p.xy+p.zx*.6; float x=texture2D(uD,u*.32+t*.09).a, y=texture2D(uD,u*.55-t*.13+x*.4).a; float arc=1.-smoothstep(0.,.09,abs(y-.48)); float rim=pow(1.-max(dot(normalize(n),normalize(v)),0.),2.); gl_FragColor=vec4(a*(.25+x*.9)+b*(arc*1.6+rim*1.1),1.); }' });
