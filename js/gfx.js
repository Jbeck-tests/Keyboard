// Renderer, physical sky lighting and film-style post-processing.
import * as THREE from '../vendor/three.min.js';
import { lod } from './creature.js';

export const NOISE = `
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }`;

/** HDR sky dome with sun, haze and lit clouds. The same dome lights the scene. */
export function makeSky({ zenith = '#1f5fb8', horizon = '#b9d4e6', ground = '#6b6a55', sun = '#fff0d2', dir = [30, 50, 18], cloud = .5, cloudLit = '#ffffff', cloudDark = '#8a9bb0', power = 1, stars = 0 } = {}) {
  const c = v => ({ value: new THREE.Color(v) });
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uZen: c(zenith), uHor: c(horizon), uGnd: c(ground), uSun: c(sun), uDir: { value: new THREE.Vector3(...dir).normalize() }, uCloud: { value: cloud }, uLit: c(cloudLit), uDark: c(cloudDark), uT: { value: 0 }, uP: { value: power }, uDisc: { value: 1 }, uStars: { value: stars } },
    vertexShader: 'varying vec3 p; void main(){ p=position; vec4 q=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position=q.xyww; }',
    fragmentShader: `varying vec3 p; uniform vec3 uZen,uHor,uGnd,uSun,uDir,uLit,uDark; uniform float uCloud,uT,uP,uDisc,uStars; ${NOISE}
    void main(){ vec3 d=normalize(p); float h=max(d.y,0.), s=max(dot(d,uDir),0.);
      vec3 k=mix(uHor,uZen,pow(smoothstep(0.,.75,h),.55));
      k+=uSun*(pow(s,6.)*.16+pow(s,48.)*.4)*(1.-h*.4);
      k+=uSun*uDisc*smoothstep(.99955,.9998,s)*60.;
      if(uStars>0.&&d.y>0.){ vec3 q=d*220.; float n=h31(floor(q)); k+=step(.9972,n)*uStars*(1.-smoothstep(.1,.5,length(fract(q)-.5)))*fract(n*777.)*3.; }
      if(d.y>.012){ vec2 uv=d.xz/(d.y+.09); vec3 q=vec3(uv*1.25+uT*.006,uT*.004); float n=fbm(q+fbm(q*1.7)*.55), c=smoothstep(1.-uCloud*.86,1.18-uCloud*.6,n+.22);
        float lit=clamp((n-fbm(q+vec3(uDir.xz*.22,.03)+fbm(q*1.7)*.55))*4.+.62,0.,1.); vec3 cc=mix(uDark,uLit*1.25,lit)+uSun*pow(s,10.)*.7*(1.-c*.5); k=mix(k,cc,c*smoothstep(.012,.2,d.y)*.94); }
      if(d.y<0.) k=mix(uHor,uGnd,smoothstep(0.,-.12,d.y));
      gl_FragColor=vec4(k*uP,1.); }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 32), mat); m.frustumCulled = false; m.renderOrder = -10; m.userData.sky = true; return m;
}

export class Gfx {
  constructor(canvas) {
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false;
    this.pmrem = new THREE.PMREMGenerator(r); this.level = 3; this.ratio = Math.min(devicePixelRatio, 1.5); this.slow = 0;
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(); this.#compose();
  }
  #compose() {
    this.composer?.dispose();
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.level > 1 ? 4 : 0 }), c = this.composer = new THREE.EffectComposer(this.renderer, rt);
    this.pass = new THREE.RenderPass(this.scene, this.camera); c.addPass(this.pass); this.#halve(this.pass);
    this.bloom = new THREE.UnrealBloomPass(new THREE.Vector2(4, 4), .32, .7, 1.05); if (this.level > 0) c.addPass(this.bloom);
    // Filmic tone curve, colour grade, vignette and a touch of grain.
    this.grade = new THREE.ShaderPass({
      uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uExp: { value: 1 }, uTint: { value: new THREE.Color('#ffffff') }, uSat: { value: 1.08 }, uVig: { value: .5 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse; uniform float uT,uExp,uSat,uVig; uniform vec3 uTint;
      vec3 fit(vec3 v){ vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081; return a/b; }
      void main(){ vec2 e=(vUv-.5); vec3 c=texture2D(tDiffuse,vUv).rgb*uExp*uTint;
        c*=1.-uVig*smoothstep(.12,.85,dot(e,e)*2.);
        c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c; c=fit(c); c=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c;
        c=max(c,0.); float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,uSat),0.); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
        c+=(fract(sin(dot(gl_FragCoord.xy+uT*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.018; gl_FragColor=vec4(c,1.); }`,
    });
    c.addPass(this.grade); if (this.w) this.size(this.w, this.h);
  }
  /** Split screen: the same scene drawn twice into the left and right halves, before any of the finishing touches. */
  #halve(pass) {
    const one = pass.render.bind(pass);
    pass.render = (r, write, read, ...more) => {
      if (!this.halves) return one(r, write, read, ...more); const W = read.width, H = read.height, half = Math.floor(W / 2), auto = r.shadowMap.autoUpdate; read.scissorTest = true;
      this.halves.forEach((cam, i) => { read.viewport.set(i * half, 0, half, H); read.scissor.set(i * half, 0, half, H); pass.camera = cam; one(r, write, read, ...more); r.shadowMap.autoUpdate = false; });
      r.shadowMap.autoUpdate = auto; read.scissorTest = false; read.viewport.set(0, 0, W, H); read.scissor.set(0, 0, W, H); pass.camera = this.halves[0];
    };
  }
  /** Bake a sky dome (or any little scene) into image-based light. */
  light(scene, dome, intensity = 1) {
    const s = new THREE.Scene(), m = new THREE.Mesh(dome.geometry, dome.material); s.add(m); const u = dome.material.uniforms; if (u?.uDisc) u.uDisc.value = 0;
    scene.userData.env?.dispose(); const t = scene.userData.env = this.pmrem.fromScene(s, 0, 1, 1500); if (u?.uDisc) u.uDisc.value = 1; scene.environment = t.texture; scene.environmentIntensity = intensity;
  }
  look({ exposure = 1, tint = '#ffffff', sat = 1.08, vignette = .5, bloom = .32 } = {}) { const u = this.grade.uniforms; this.lookNow = arguments[0]; u.uExp.value = exposure; u.uTint.value.set(tint); u.uSat.value = sat; u.uVig.value = vignette; this.bloom.strength = bloom; }
  size(w, h) { this.w = w; this.h = h; this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(this.ratio); this.composer.setSize(w, h); }
  render(scene, camera, t = 0, halves = null) { this.halves = halves; this.renderer.info.reset(); this.pass.scene = scene; this.pass.camera = camera; this.grade.uniforms.uT.value = t % 10; this.composer.render(); }
  /** 3 = everything, 0 = lightest. Dropped automatically when the TV or laptop can't keep up. */
  setLevel(n) { this.level = lod.level = n; this.ratio = Math.min(devicePixelRatio, [.6, .75, 1, 1.5][n]); this.#compose(); this.look(this.lookNow); this.renderer.shadowMap.enabled = n > 0; this.renderer.shadowMap.needsUpdate = true; this.pass.scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); this.onLevel?.(n); }
  pace(raw) { if (this.fixed) return; this.slow = raw > .03 && raw < .3 ? this.slow + 1 : Math.max(0, this.slow - .5); if (this.slow > 60 && this.level > 0) { this.slow = 0; this.setLevel(this.level - 1); } }
}
