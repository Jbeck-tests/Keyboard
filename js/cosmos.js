// Deep space: a baked Milky Way, planets with atmospheres, and scanned asteroids.
import { THREE, V, geo, group, rand } from './kit.js';
import { NOISE } from './gfx.js';
import { tex, scan } from './assets.js';

/** Paint stars and nebulae once into a cube map; it is both the backdrop and the ambient light. */
export function deepSpace(gfx, scene, sun) {
  const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.SphereGeometry(50, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uSun: { value: sun.clone().normalize() } }, vertexShader: 'varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 p; uniform vec3 uSun; ${NOISE}
    float ridged(vec3 q){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*(1.-abs(vn(q)*2.-1.)); q=q*2.1+3.7; a*=.5; } return s; }
    vec3 stars(vec3 d,float k,float cut){ vec3 q=d*k,i=floor(q),f=fract(q)-.5; float n=h31(i); if(n<cut) return vec3(0.); vec3 o=vec3(h31(i+7.),h31(i+13.),h31(i+19.))*.6-.3; float b=fract(n*4631.); float r=length(f-o); vec3 c=mix(vec3(1.,.72,.48),vec3(.62,.78,1.),fract(n*917.)); return mix(vec3(1.),c,.65)*exp(-r*r*(90.-b*50.))*(.25+b*b*b*b*7.); }
    void main(){ vec3 d=normalize(p); vec3 ax=normalize(vec3(.35,.86,.3)); float g=dot(d,ax); float w=fbm(d*3.+4.); float band=exp(-pow((g+(w-.5)*.22)*3.6,2.)); float dust=smoothstep(.42,.78,ridged(d*3.4+w*1.4)); float cl=fbm(d*7.+w*2.);
      vec3 c=vec3(.0018,.0024,.0045); c+=band*mix(vec3(.05,.045,.06),vec3(.13,.095,.07),pow(max(dot(d,normalize(vec3(-.55,.1,-1.))),0.),3.))*(.35+cl*1.3)*(1.-dust*.82*band);
      float n1=smoothstep(.45,.9,fbm(d*2.3+vec3(9.,2.,5.)+fbm(d*5.)*.7)), n2=smoothstep(.48,.9,fbm(d*2.7+vec3(3.,17.,1.)+fbm(d*6.+4.)*.8)); float fi=ridged(d*6.+w*2.);
      c+=n1*vec3(.26,.045,.11)*(.25+fi*fi*1.5)*.42+n2*vec3(.02,.13,.2)*(.25+fi*1.1)*.8+n1*n2*vec3(.45,.3,.2);
      c+=stars(d,95.,.982)+stars(d,190.,.978-band*.03)*.55+stars(d,330.,.965-band*.07)*.28;
      float sd=max(dot(d,uSun),0.); c+=vec3(1.,.9,.74)*(smoothstep(.9993,.9996,sd)*40.+pow(sd,900.)*2.5+pow(sd,60.)*.12); gl_FragColor=vec4(c,1.); }` }));
  s.add(m); const rt = new THREE.WebGLCubeRenderTarget(gfx.level > 1 ? 1536 : 768, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(1, 100, rt); cam.update(gfx.renderer, s); m.geometry.dispose(); m.material.dispose();
  scene.background = rt.texture; const env = gfx.pmrem.fromCubemap(rt.texture); scene.environment = env.texture; scene.environmentIntensity = 2.2; scene.userData.env = { dispose() { env.dispose(); rt.dispose(); } };
}
const PVS = 'varying vec3 vN,vW,vL; varying vec2 vUv; void main(){ vUv=uv; vL=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }';
function air(r, color, sun, k = 1) { return new THREE.Mesh(new THREE.SphereGeometry(r, 96, 64), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uSun: { value: sun }, uC: { value: new THREE.Color(color) }, uK: { value: k } }, vertexShader: PVS, fragmentShader: 'varying vec3 vN,vW; uniform vec3 uSun,uC; uniform float uK; void main(){ vec3 v=normalize(cameraPosition-vW); float e=clamp(-dot(normalize(vN),v),0.,1.); float a=pow(smoothstep(0.,.42,e),2.4); float l=smoothstep(-.35,.6,dot(normalize(vN),uSun)); gl_FragColor=vec4(uC*a*l*uK*2.6,1.); }' })); }
export function earth(parent, r, dir) {
  const sun = dir.clone().normalize(), o = group(parent), u = { day: { value: tex.earth }, night: { value: tex.earth_night }, uSun: { value: sun }, uT: { value: 0 } };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 128, 96), new THREE.ShaderMaterial({ uniforms: u, vertexShader: PVS, fragmentShader: `varying vec3 vN,vW,vL; varying vec2 vUv; uniform sampler2D day,night; uniform vec3 uSun; uniform float uT; ${NOISE}
    float cloud(vec3 p){ vec3 q=p*vec3(2.6,4.4,2.6)+vec3(uT*.006,0.,0.); float a=fbm(q+fbm(q*1.6+5.)*1.5); return smoothstep(.5,.78,a+fbm(p*17.)*.16-.04); }
    void main(){ vec3 n=normalize(vN),v=normalize(cameraPosition-vW),p=normalize(vL); float l=dot(n,uSun); vec3 d=texture2D(day,vUv).rgb; float sea=smoothstep(.03,.12,d.b-d.r*1.05); float cl=cloud(p), sh=cloud(normalize(p+uSun*.012)); vec3 c=d*1.25*mix(1.,.6,sh); vec3 h=normalize(uSun+v); c+=sea*(1.-cl)*pow(max(dot(n,h),0.),90.)*vec3(1.,.85,.65)*2.2; c=mix(c,vec3(.95),cl*.94);
      float day_=smoothstep(-.12,.3,l); c*=(max(l,0.)*2.9+.012); c+=vec3(1.,.36,.12)*(1.-smoothstep(0.,.16,abs(l-.04)))*.13; vec3 t=texture2D(night,vUv).rgb; c+=pow(t,vec3(1.6))*vec3(1.,.75,.4)*(1.-day_)*(1.-cl*.7)*2.4; float f=pow(1.-max(dot(n,v),0.),3.2); c+=vec3(.22,.5,1.)*f*smoothstep(-.25,.5,l)*1.9; gl_FragColor=vec4(c,1.); }` }));
  o.add(ball, air(r * 1.035, '#4a9bff', sun)); o.userData.tick = dt => { ball.rotation.y += dt * .012; u.uT.value += dt; }; ball.rotation.set(.35, 2.2, 0); return o;
}
export function giant(parent, r, dir) {
  const sun = dir.clone().normalize(), o = group(parent), tilt = group(o), u = { uSun: { value: sun }, uT: { value: 0 }, uC: { value: V() }, uR: { value: r }, uAx: { value: V(0, 1, 0) } };
  const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 128, 96), new THREE.ShaderMaterial({ uniforms: u, vertexShader: PVS, fragmentShader: `varying vec3 vN,vW,vL; uniform vec3 uSun,uAx,uC; uniform float uT,uR; ${NOISE}
    void main(){ vec3 n=normalize(vN),v=normalize(cameraPosition-vW),p=normalize(vL); float y=p.y; float w=fbm(vec3(p.x*3.,y*9.,p.z*3.)+uT*.01); float w2=fbm(vec3(p.x*7.+w*2.,y*34.,p.z*7.)+uT*.015); float b=y*9.+(w-.5)*1.5+(w2-.5)*.6; float a=vn(vec3(b*1.7,3.,1.)), e=vn(vec3(b*4.3,7.,2.)); vec3 c=mix(vec3(.62,.38,.2),vec3(.93,.8,.6),smoothstep(.25,.75,a)); c=mix(c,vec3(.42,.2,.11),smoothstep(.62,.85,e)*.7); c=mix(c,vec3(.98,.93,.83),smoothstep(.6,.9,w2)*.35);
      vec2 s=vec2(atan(p.z,p.x)-1.9,(y+.32)*2.4); float sr=length(s*vec2(1.,1.5)); c=mix(c,vec3(.7,.24,.12)*(.8+.4*vn(vec3(sr*30.,1.,1.))),(1.-smoothstep(.24,.34,sr))); float l=max(dot(n,uSun)+.05,0.);
      vec3 q=vW-uC; float den=dot(uSun,uAx); float t=-dot(q,uAx)/den; float rr=length(q+uSun*t)/uR; float ring=t>0.?smoothstep(1.32,1.4,rr)*(1.-smoothstep(2.1,2.15,rr))*.62:0.; c*=l*2.3*(1.-ring); c+=vec3(1.,.72,.45)*pow(1.-max(dot(n,v),0.),4.)*l*.8; gl_FragColor=vec4(c,1.); }` }));
  const rg = new THREE.RingGeometry(r * 1.32, r * 2.15, 180, 1); const ring = new THREE.Mesh(rg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: u, vertexShader: PVS, fragmentShader: `varying vec3 vW; uniform vec3 uSun,uC; uniform float uR; ${NOISE}
    void main(){ vec3 q=vW-uC; float r=length(q)/uR; float d=vn(vec3(r*42.,1.,1.))*.5+vn(vec3(r*130.,5.,1.))*.35+vn(vec3(r*12.,9.,2.))*.3; d*=smoothstep(1.32,1.4,r)*(1.-smoothstep(2.05,2.15,r))*(1.-(1.-smoothstep(.0,.02,abs(r-1.86)))*.92); float b=dot(q,uSun); float sh=b<0.?smoothstep(.97,1.03,length(q-uSun*b)/uR):1.; gl_FragColor=vec4(mix(vec3(.75,.6,.45),vec3(1.,.92,.8),vn(vec3(r*25.,2.,8.)))*1.7*(.05+.95*sh),clamp(d*1.05,0.,.95)); }` }));
  ring.rotation.x = Math.PI / 2; tilt.add(ball, ring); tilt.rotation.set(.42, 0, .3); o.add(air(r * 1.03, '#e8a868', sun, .5)); o.userData.tick = dt => { u.uT.value += dt; ball.rotation.y += dt * .01; o.updateMatrixWorld(); o.getWorldPosition(u.uC.value); u.uAx.value.set(0, 1, 0).transformDirection(tilt.matrixWorld); }; o.userData.tick(0); return o;
}
export const asteroidMesh = r => { const m = scan('moon_rock_0' + (1 + (Math.random() * 5 | 0)), r * 2.15); m.scale.multiply(V(rand(.9, 1.15), rand(.85, 1.1), rand(.9, 1.15))); m.rotation.set(rand(6), rand(6), rand(6)); m.castShadow = m.receiveShadow = false; return m; };
