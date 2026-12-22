import { THREE, V, Mission, geo, part, limb, build, group, glow, emoji, worldPos, clamp, damp, rand, pick, hud } from './kit.js';
import { heart } from './models.js';
import { DEX, ROSTER, TYPES, foe, monster, shimmer } from './monsters.js';
import { Scatter, groundMaterial, grassMesh, kinds, mountains } from './valley.js';
import { photoSky, scan, triMat, hot, wind } from './assets.js';

const fernLeaf = () => { const p = kinds().plants[7][0], m = new THREE.Mesh(p.geometry, p.material); return m; };

export class Battle extends Mission {
  static music = 'battle';
  constructor(ctx) {
    super(ctx); const s = this.scene; const sun = [-46, 13, -30]; const dome = photoSky(ctx.gfx, s, 'dusk', { sun, uv: [.6045, .486], fog: '#8d7f94', intensity: .7, power: .72, fogHeight: .035 }); dome.material.uniforms.uGlow.value = .25; s.fog = new THREE.FogExp2('#8d7f94', .0032); ctx.gfx.look({ exposure: 1.08, sat: 1.12, vignette: .5, bloom: .3, tint: '#fff6ee' });
    const l = this.sun = new THREE.DirectionalLight('#ffb27a', 3.4); l.position.set(-46, 24, -14); l.castShadow = true; l.shadow.mapSize.setScalar(2048); Object.assign(l.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 130 }); l.shadow.bias = -.0005; l.shadow.normalBias = .08; l.shadow.radius = 3; l.target.position.set(0, 0, -5); s.add(l, l.target);
    const key = new THREE.DirectionalLight('#ffe9d2', 2.3); key.position.set(16, 22, 30); s.add(key);
    this.camera.fov = 50; this.camera.updateProjectionMatrix(); this.hearts = 6; this.camK = 0; this.#arena();
    const n = Math.max(1, this.players.length); this.team = [];
    this.players.forEach((p, i) => {
      const m = monster(p.monster, ctx.shiny(p.monster)), tall = m.c.mesh.geometry.boundingBox.max.y, x = (i - (n - 1) / 2) * [0, 0, 7.6, 6.2, 4.8][n]; m.root.position.set(x, 0, 3 + Math.abs(x) * -.12); m.root.rotation.y = -x * -.03; m.root.scale.setScalar(Math.min(1.12, 4.9 / tall)); s.add(m.root);
      const tag = emoji(p.avatar, 1.2, p.color); tag.position.y = tall + .9; m.root.add(tag); const bub = new THREE.Mesh(geo.sphere(3.1, 40, 28), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec3 n,v,p; void main(){ p=position; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }', fragmentShader: 'varying vec3 n,v,p; uniform float k,t; void main(){ float f=pow(1.-abs(dot(n,v)),2.2); float h=.5+.5*sin(p.y*7.-t*7.); gl_FragColor=vec4(vec3(.18,.7,1.)*(f*2.6+.05+h*f*1.6)*k,1.); }' })); bub.position.y = 2.1; m.root.add(bub);
      p.b = { ph: 'wait', c: 0, move: 0, t: 0, m, bub, sh: 0, hop: 0 }; this.team.push(p);
    });
  }
  #arena() {
    const s = this.scene, sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, L = this.gfx.level, H = (x, z) => { const d = Math.hypot(x, z + 5), k = sm(24, 95, d); return k * (9 + Math.sin(x * .06 + z * .04) * 6 + Math.cos(z * .07 - x * .03) * 5) * (z > 0 ? .3 : 1) + sm(21, 24, d) * (Math.sin(x * .5) * Math.cos(z * .6) * .2 + .15); };
    const g = new THREE.PlaneGeometry(320, 320, 150, 150).rotateX(-Math.PI / 2), p = g.attributes.position, col = []; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = H(x, z); p.setY(i, y); const d = Math.hypot(x, z + 5) + Math.sin(Math.atan2(z + 5, x) * 9) * .7, sl = Math.hypot(H(x + 1, z) - H(x - 1, z), H(x, z + 1) - H(x, z - 1)) / 2; col.push(1 - sm(18.5, 22.5, d), sm(.4, .9, sl), .5 + sm(19, 23, d) * .4); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const floor = new THREE.Mesh(g, groundMaterial({ dirt: 'sandy_gravel' })); floor.receiveShadow = true; s.add(floor); mountains(s, '#8a7f90', .55);
    const stones = triMat('rock_boulder_dry', { scale: .3, bumps: 1.4 }); s.add(build(Array.from({ length: 34 }, (_, i) => { const a = i / 34 * 6.283, q = part(new THREE.RoundedBoxGeometry(3.5, 1.1, 1.7, 4, .28), pick(['#ffffff', '#d8d4cf', '#efe6da']), [Math.cos(a) * 20, .12 + rand(.18), Math.sin(a) * 20 - 5], [rand(-.05, .05), -a + Math.PI / 2, rand(-.05, .05)], 1, true); return q; }), { mat: stones }));
    const q = new THREE.Quaternion(), up = V(0, 1, 0), K = kinds(), put = (list, per, lo, hi, s0, s1, sink = .03, shadow = true) => list.forEach(k => { const n = Math.max(2, Math.round(per * [.4, .6, .85, 1][L])), sc = new Scatter(s, k, n, 1, shadow); for (let i = 0; i < n; i++) { let x, z; do { const a = rand(6.283), r = lerpSq(lo, hi); x = Math.cos(a) * r; z = Math.sin(a) * r - 5; } while (z > 9 || (z > -2 && Math.abs(x) < 25)); const c = rand(s0, s1); sc.set(0, i, V(x, H(x, z) - c * sink, z), q.setFromAxisAngle(up, rand(6.283)).clone(), c); } sc.done(0); }), lerpSq = (a, b) => a + (b - a) * Math.random() ** 1.3;
    put(K.trees.slice(0, 2), 26, 34, 120, 14, 27); put(K.trees.slice(2), 5, 40, 110, 14, 22); put(K.bushes, 9, 25, 60, 2.5, 5); put(K.fern, 26, 23, 48, 1.6, 3.4, .02, false); put(K.rocks, 5, 24, 60, 1.2, 4.5, .2); put(K.boulders, 5, 32, 80, 6, 15, .2); put(K.logs, 2, 26, 44, 4, 8, .06);
    if (L) { const n = [0, 5000, 11000, 19000][L], gr = grassMesh(n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { const a = rand(6.283), r = 21.8 + Math.random() ** 1.6 * 46, x = Math.cos(a) * r, z = Math.sin(a) * r - 5; o.position.set(x, z > 14 ? -50 : H(x, z) - .05, z); o.rotation.set(rand(-.15, .15), rand(6.28), rand(-.15, .15)); o.scale.setScalar(rand(.7, 1.5)); o.updateMatrix(); gr.setMatrixAt(i, o.matrix); } s.add(gr); }
    // Crystals that glow from within.
    const xg = (() => { const c = new THREE.CylinderGeometry(.62, 1, 1, 6, 6), u = c.attributes.position; for (let i = 0; i < u.count; i++) { const y = u.getY(i); if (y > .49) { u.setX(i, u.getX(i) * .15 + .1); u.setZ(i, u.getZ(i) * .15); } else if (y > .3) u.setY(i, .27); } const f = c.translate(0, .5, 0).toNonIndexed(); f.computeVertexNormals(); return f; })();
    [['#5fc8ff', -23, -16], ['#c77dff', 24, -19], ['#ff86b8', -15, -28], ['#6affd0', 15, -29], ['#8fa8ff', 30, -6], ['#ffb46a', -31, -4]].forEach(([c, x, z]) => { const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(c).multiplyScalar(.45), roughness: .08, metalness: .05, clearcoat: 1, emissive: c, flatShading: true }); m.onBeforeCompile = h => { h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvY=position.y;'); h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance*=.16+pow(1.-vY,2.)*1.5+pow(1.-abs(dot(normal,normalize(vViewPosition))),3.)*.8;'); }; m.customProgramCacheKey = () => 'xtal'; const y = H(x, z), k = group(s, [x, y, z]); for (let i = 0; i < 9; i++) { const e = new THREE.Mesh(xg, m), h = i ? rand(1.6, 5) : 8; e.scale.set(h * .14, h, h * .14); const a = i * .7 + rand(.4); e.position.set(i && Math.cos(a) * rand(.5, 1.5), -.3, i && Math.sin(a) * rand(.5, 1.5)); e.rotation.set(i && Math.sin(a) * rand(.25, .65), rand(6), i && -Math.cos(a) * rand(.25, .65), 'YXZ'); e.rotation.order = 'XYZ'; e.castShadow = true; k.add(e); } const l = new THREE.PointLight(c, 90, 24); l.position.y = 3; const w = glow(c, 9); w.position.y = 2; w.material.opacity = .28; k.add(l, w); });
  }
  ui(p) {
    const b = p.b, M = b.m.M; if (this.catching) return { ctl: 'wait', title: M.name, msg: 'Get ready!', color: M.color };
    if (b.ph === 'choose') return { ctl: 'moves', title: M.name, hint: 'Pick your move!', color: M.color, moves: [{ id: 0, icon: M.shot, label: M.moves[0], sub: 'Fast' }, { id: 1, icon: M.shot + '💥', label: M.moves[1], sub: 'Shake to charge' }, { id: 2, icon: '💖', label: 'Team Cheer', sub: 'Heal hearts' }] };
    if (b.ph === 'charge') return { ctl: 'wait', title: M.name, color: M.color, prompt: { g: 'shake', label: 'SHAKE!', icon: M.shot }, meter: b.c };
    if (b.ph === 'swing') return { ctl: 'wait', title: M.name, color: M.color, prompt: { g: 'swing', label: 'SWING to attack!', icon: M.shot } };
    return { ctl: 'wait', title: M.name, color: M.color, msg: b.ph === 'dizzy' ? '😵‍💫 Dizzy!' : b.ph === 'rest' ? 'Great attack!' : 'Watch the TV!' };
  }
  action(p, a, v) { if (a === 'move' && p.b.ph === 'choose') { p.b.move = clamp(+v | 0, 0, 2); p.b.c = 0; p.b.t = 0; p.b.ph = p.b.move === 0 ? 'swing' : 'charge'; this.ctx.fx(p, 'pop'); } }
  gesture(p) { super.gesture(p); if (p.little && !this.prompt && p.b.ph === 'choose' && this.foe) { p.b.move = 0; this.attack(p); return; } if (!this.prompt && p.b.ph === 'swing' && p.b.t < 0) this.attack(p); }
  ready() { for (const p of this.team) { p.b.ph = 'choose'; p.b.t = 0; } }

  *script() {
    const { say, sfx } = this.ctx; hud.goal('⚔️', 'Monster Arena'); hud.callout('MONSTER ARENA', 'Your monsters are ready!', 3); say('Welcome to the monster arena! Your monsters are ready to battle!'); for (const p of this.team) { p.b.hop = 1; sfx('chirp'); yield .7; } yield 2;
    for (const { id, sparkle } of this.ctx.wild) {
      const F = DEX[id];
      const f = this.foe = { ...foe(F, sparkle), F, max: (this.ctx.gentle ? .75 : 1) * F.hp * (.45 + .55 * Math.max(1, this.team.length)), hit: 0, lunge: 0, dizzy: false }; f.hp = f.max; f.root.position.set(0, 26, -13); const bb = f.c.mesh.geometry.boundingBox, fit = Math.min((F.boss ? 11.5 : 8.8) / bb.max.y, (F.boss ? 21 : 13) / (bb.max.x - bb.min.x)); f.root.scale.setScalar(fit); f.top = bb.max.y * fit; this.scene.add(f.root); this.drop = true; yield () => f.root.position.y <= .05; this.drop = false; this.jolt(1); sfx('thud'); sfx(F.boss ? 'bigroar' : 'grumble'); for (let i = 0; i < 7; i++) this.fx.dust(V(Math.cos(i * .9) * 3.4, .8, -13 + Math.sin(i * .9) * 3.4), 3.2, ['#a89a86', '#beb09a', '#8f8372']);
      const seen = this.ctx.owned(id), kind = sparkle ? 'sparkly ' : ''; hud.callout((sparkle ? '✨ SPARKLY ' : F.boss ? 'BOSS! ' : 'A WILD ') + F.name.toUpperCase() + (sparkle ? ' ✨' : ''), sparkle ? 'Super rare!' : seen ? 'It came back to play!' : 'A brand new monster!', 3); if (sparkle) sfx('win'); say(sparkle ? `Wow! A rare sparkly ${F.name}!` : F.boss ? `Oh wow! It is a boss! ${F.name}!` : `A wild ${F.name} appeared! ${F.about}`); yield 3.6;
      say('Pick a move on your phone!'); this.ready(); let next = this.t + (F.boss ? 10 : 12);
      while (f.hp > 0) {
        yield () => f.hp <= 0 || this.t > next; if (f.hp <= 0) break;
        // The foe attacks: everyone lifts their phone like a shield.
        f.rage = true; sfx('grumble'); say(pick(['Shields up!', 'Look out! Shields up!', 'Hold up your shield!'])); this.ask('shield', 'SHIELDS UP! Lift your phone high!', '🛡️'); yield this.ctx.gentle ? 4 : 3;
        const did = this.did; this.prompt = null; f.rage = false; f.lunge = 1; sfx('whoosh'); yield .25;
        for (const p of this.team) { const at = worldPos(p.b.m.root).add(V(0, 2.4, 0)); this.shots.fire(this.ball(F.type), worldPos(f.root).add(V(0, f.top * .55, 2)), at, { time: .55, spin: 5, trail: q => this.trail(F.type, q), done: q => { if (p.little || did.has(p) || p.b.sh > .3) { sfx('shield'); this.star(p, 2, q); this.fx.burst(q, ['#7fe0ff', '#fff'], 22, { speed: 9, size: .22 }); this.ctx.fx(p, 'shield'); } else { sfx('hit'); this.jolt(.5); this.hearts = Math.max(0, this.hearts - 1); p.b.ph = 'dizzy'; p.b.t = 2.2; this.splash(F.type, q, 1.5); this.ctx.fx(p, 'bump'); } } }); }
        yield 1.4;
        if (this.hearts <= 0) { hud.callout('OH NO!', 'Our monsters need a cheer!', 2.5); say('Our monsters are tired! Shake your phones and cheer for them!'); yield* this.shakeUntilFull('SHAKE and CHEER!', '💖'); this.hearts = 6; sfx('ring'); for (const p of this.team) { p.b.hop = 1; this.hearts3d(p); } this.ready(); }
        next = this.t + (F.boss ? 8 : 10);
      }
      f.dizzy = true; for (const p of this.team) p.b.ph = 'wait'; hud.callout(F.name.toUpperCase() + ' IS DIZZY!', "Now's your chance!", 2.2); say(`${F.name} is dizzy! Throw your friend ball! Swing!`); yield 1.2;
      this.catching = true; this.ask('swing', 'SWING to throw the Friend Ball!', '🔮'); const t0 = this.t; yield () => this.did.size && this.t - t0 > .4 || this.t - t0 > 10; this.prompt = null; sfx('whoosh');
      const mid = Math.min(5, f.top * .55), orb = group(null, [0, 0, 0], new THREE.Mesh(geo.sphere(1.2, 48, 32), new THREE.MeshPhysicalMaterial({ color: '#e8a21c', metalness: .9, roughness: .18, clearcoat: 1, emissive: '#4a2400', emissiveIntensity: .5 })), build([part(geo.torus(1.2, .13, 16, 72), '#c9ccd2', [0, 0, 0], [Math.PI / 2, 0, 0], 1, true), part(geo.torus(.42, .09, 14, 40), '#c9ccd2', [0, 0, 1.14], [0, 0, 0], 1, true)], { mat: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: .15 }) }), new THREE.Mesh(geo.sphere(.33, 24, 16).translate(0, 0, 1.05), hot('#ff4d7a', 4))); orb.traverse(o => o.castShadow = true); let hit = false; const thrower = [...this.did][0] || this.team[0], from = thrower ? worldPos(thrower.b.m.root).add(V(0, 4, 0)) : V(0, 4, 4); this.shots.fire(orb, from, V(0, mid, -13), { time: .9, arc: 5, spin: 14, done: () => hit = true }); yield () => hit;
      hud.flash('#fff', .8); sfx('zapbig'); this.fx.burst(V(0, mid, -13), ['#ffd447', '#fff', '#ff8fd0'], 50, { speed: 15, size: .4 }); this.scene.remove(f.root); this.scene.add(orb); orb.rotation.set(0, 0, 0); orb.position.set(0, mid, -13); this.orb = { o: orb, vy: 0, w: 0 }; this.camK = 1; yield 1.1;
      for (let i = 0; i < 3; i++) { this.orb.w = 1; sfx('wobble'); hud.callout(['WOBBLE…', 'WOBBLE…', 'WOBBLE…!'][i], '', .9); yield 1; }
      this.fx.burst(orb.position, ['#ffd447', '#fff', '#7fe0ff', '#ff8fd0'], 60, { speed: 13, size: .35, up: 6, gravity: 8 }); sfx('win'); const count = this.ctx.album(F, sparkle); for (const p of this.team) { this.star(p, 5); p.b.hop = 2; } hud.callout('NEW FRIEND!', `${F.name} joined your team! ${count} of ${ROSTER.length} found`, 3.8); say(`Yay! ${F.name} is your ${kind}friend! ${seen && !sparkle ? '' : `That makes ${count} monsters in your book!`}`); yield 4.4; this.scene.remove(orb); this.orb = null; this.catching = false; this.camK = 0; this.foe = null; this.hearts = 6; yield .6;
    }
    const all = this.ctx.found() === ROSTER.length; hud.callout(all ? 'YOU FOUND THEM ALL!' : 'CHAMPIONS!', all ? 'Your monster book is complete!' : 'All your new friends came to dance!', 5); say(all ? 'You did it! You found every single monster! You are monster masters!' : 'You are the monster champions! Next time, new monsters will come to play!'); hud.goal('🏆', all ? 'Monster masters!' : 'Monster champions!');
    this.pals = this.ctx.wild.map(({ id, sparkle }, i, a) => { const m = foe(DEX[id], sparkle); m.root.scale.setScalar(Math.min(1.5, 7 / m.c.mesh.geometry.boundingBox.max.y)); m.root.position.set((i - (a.length - 1) / 2) * 9, 0, -9); this.scene.add(m.root); return m; });
    for (let i = 0; i < 12; i++) { this.fx.burst(V(rand(-16, 16), rand(8, 16), -14), [pick(['#ff5f8f', '#ffd84d', '#4dffb0', '#59c8ff']), '#fff'], 34, { speed: 10, size: .35, life: 1.3, gravity: 6 }); if (i % 2) sfx('pop'); yield .5; }
    this.ctx.finish('🏆', 'Monster champions!');
  }
  attack(p) {
    const b = p.b, f = this.foe; b.ph = 'rest'; b.t = 1.1; b.hop = 1; const { sfx } = this.ctx; if (!f || f.hp <= 0) return; const M = b.m.M, from = worldPos(b.m.root).add(V(0, 3, -1.4));
    if (b.move === 2) { this.hearts = Math.min(6, this.hearts + 2); sfx('ring'); this.star(p, 1, from); for (const q of this.team) this.hearts3d(q); return; }
    const mega = b.move === 1, sup = M.beats.includes(f.F.type), dmg = (mega ? 3.2 : 1) * (sup ? 1.5 : 1), n = mega ? 7 : 1; sfx(mega ? 'zapbig' : 'toss'); if (mega) hud.flash(M.color, .3);
    for (let i = 0; i < n; i++) { const o = this.ball(M.type, mega ? 1.35 : .9); this.shots.fire(o, from.clone().add(V(rand(-1, 1) * (mega ? 1.4 : 0), i * .3, 0)), () => worldPos(f.root).add(V(0, f.top * .55, 1.5)), { time: .4 + i * .08, arc: 1 + (i % 3), spin: 6, trail: q => this.trail(M.type, q), done: at => {
      this.splash(M.type, at, mega ? 2.6 : 1.7); if (i < n - 1) return; if (f.hp <= 0) return; f.hp -= dmg; f.hit = 1; sfx(mega ? 'boom' : 'hit'); this.jolt(mega ? .7 : .25); this.star(p, mega ? 3 : 1, at); this.ctx.fx(p, 'hit'); if (sup) hud.pop(this.camera, at.clone().add(V(0, 2.5, 0)), 'SUPER HIT!', '#ffe14d');
    } }); }
  }
  /** The thing that gets thrown, by element. */
  ball(type, k = 1) {
    const g = new THREE.Group(), C = { fire: '#ff7a22', water: '#59b8ff', zap: '#ffe06a', leaf: '#a8e05a', ice: '#9fdcff', star: '#ffd9f4', stone: '#8a8075' }[type];
    if (type === 'stone') { const m = scan('rock_moss_set_01', 2.4 * k, Math.random() * 6 | 0); g.add(m); return g; }
    if (type === 'leaf') { for (let i = 0; i < 4; i++) { const m = fernLeaf(); m.rotation.set(rand(6), rand(6), rand(6)); m.scale.setScalar(1.3 * k); g.add(m); } }
    else if (type === 'water') g.add(new THREE.Mesh(geo.sphere(.75 * k, 32, 24), new THREE.MeshPhysicalMaterial({ color: '#2a86c8', roughness: .03, clearcoat: 1, transparent: true, opacity: .72, envMapIntensity: 2 })));
    else if (type === 'ice') for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(this.shardG ||= new THREE.OctahedronGeometry(.5).scale(.45, 1.5, .45), this.shardM ||= new THREE.MeshPhysicalMaterial({ color: '#8fd4ff', roughness: .06, clearcoat: 1, flatShading: true, emissive: '#2a7ab8', emissiveIntensity: .5 })); m.scale.setScalar(k); m.rotation.set(rand(6), rand(6), rand(6)); g.add(m); }
    else if (type === 'star') { this.starG ||= (() => { const q = new THREE.Shape(); for (let i = 0; i < 10; i++) q[i ? 'lineTo' : 'moveTo'](Math.sin(i * Math.PI / 5) * (i % 2 ? .4 : .9), Math.cos(i * Math.PI / 5) * (i % 2 ? .4 : .9)); return new THREE.ExtrudeGeometry(q, { depth: .16, bevelSize: .08, bevelThickness: .1, bevelSegments: 3 }).translate(0, 0, -.08); })(); const m = new THREE.Mesh(this.starG, hot('#ffc84a', 1.8)); m.scale.setScalar(k); g.add(m); }
    else g.add(new THREE.Mesh(geo.sphere((type === 'fire' ? .42 : .3) * k, 20, 14), hot(C, 6)));
    const h = glow(C, 3.4 * k); h.material.opacity = type === 'fire' || type === 'zap' ? .9 : .35; g.add(h); return g;
  }
  trail(type, q) {
    if (type === 'fire') { this.fx.burst(q, ['#ff9a3c', '#ff5a10', '#ffd27a'], 2, { speed: 1.6, size: 1.2, life: .45, up: 1, grow: .4 }); if (Math.random() < .25) this.fx.burst(q, ['#2a2422'], 1, { kind: 'smoke', speed: .6, size: 1.4, life: .9, alpha: .4 }); }
    else if (type === 'water') this.fx.burst(q, ['#a8dcff', '#5fb4f0'], 2, { speed: 1.6, size: .16, life: .6, gravity: 9 });
    else if (type === 'zap') this.fx.burst(q, ['#fff6c0', '#ffd84d', '#c8a8ff'], 4, { speed: 7, size: .14, life: .22 });
    else if (type === 'leaf') this.fx.burst(q, ['#a8e05a', '#ffb0d0'], 1, { speed: 1.5, size: .2, life: .7, gravity: 2 });
    else if (type === 'ice') this.fx.burst(q, ['#ffffff', '#9fdcff'], 2, { speed: 1.4, size: .15, life: .8, gravity: 1.5 });
    else if (type === 'star') this.fx.burst(q, ['#ffd84d', '#ff9ae0', '#9ad0ff'], 2, { speed: 1.8, size: .2, life: .8 });
    else if (Math.random() < .5) this.fx.burst(q, ['#8a7d6c'], 1, { kind: 'smoke', speed: .6, size: 1.3, life: .7, alpha: .5 });
  }
  splash(type, at, r) {
    if (type === 'fire') this.fx.explode(at, r);
    else if (type === 'water') { this.fx.burst(at, ['#d8f0ff', '#7fc8ff'], 60, { speed: r * 7, size: .22, life: .9, gravity: 16, up: 4 }); this.fx.burst(at, ['#c8e4f4', '#e8f6ff'], 8, { kind: 'smoke', speed: r * 2, size: r * 1.4, life: .9, alpha: .5 }); }
    else if (type === 'zap') {  this.fx.burst(at, ['#fff6c0', '#ffd84d'], 50, { speed: r * 12, size: .16, life: .4 }); for (let i = 0; i < 4; i++) this.bolt(at.clone().add(V(rand(-3, 3), 14, rand(-2, 2))), at); }
    else if (type === 'ice') { this.fx.burst(at, ['#ffffff', '#9fdcff', '#d8f2ff'], 60, { speed: r * 6, size: .2, life: 1.2, gravity: 7, up: 3 }); this.fx.burst(at, ['#dceefa', '#f4fbff'], 9, { kind: 'smoke', speed: r * 2, size: r * 1.5, life: 1.1, alpha: .5 }); }
    else if (type === 'star') { this.fx.burst(at, ['#ffd84d', '#ff9ae0', '#9ad0ff', '#ffffff'], 70, { speed: r * 7, size: .28, life: 1.2, gravity: 2 }); }
    else if (type === 'stone') { this.fx.burst(at, ['#c8a880', '#8f8372'], 40, { speed: r * 5, size: .2, life: .9, gravity: 16, up: 5 }); this.fx.burst(at, ['#a89a86', '#8f8372'], 9, { kind: 'smoke', speed: r * 2.4, size: r * 1.4, life: 1, alpha: .6 }); }
    else { this.fx.burst(at, ['#a8e05a', '#6fae3c', '#ffb0d0'], 40, { speed: r * 5, size: .26, life: 1.1, gravity: 5, up: 2 }); this.fx.burst(at, ['#7d9a4c', '#a8b870'], 6, { kind: 'smoke', speed: r * 2, size: r, life: .8, alpha: .5 }); }
  }
  bolt(a, b) { const pts = [], n = 14; for (let i = 0; i <= n; i++) pts.push(a.clone().lerp(b, i / n).add(V(rand(-1, 1), 0, rand(-1, 1)).multiplyScalar(i && i < n ? .8 : 0))); const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', .05), 40, .06, 5), this.boltM ||= hot('#fff2b0', 9)); this.scene.add(m); (this.bolts ||= []).push({ m, t: .16 + rand(.12) }); }
  hearts3d(p) { for (let i = 0; i < 6; i++) { const h = heart(rand(.25, .5)); h.position.copy(worldPos(p.b.m.root)).add(V(rand(-1.8, 1.8), rand(2, 4), rand(-1, 1))); this.scene.add(h); (this.floaters ||= []).push({ h, t: rand(1.2, 2), s: rand(6) }); } }
  update(dt) {
    wind.value += dt; shimmer.value += dt; this.bolts = this.bolts?.filter(b => { b.t -= dt; b.m.visible = Math.random() < .8; if (b.t > 0) return true; this.scene.remove(b.m); b.m.geometry.dispose(); return false; }); this.floaters = this.floaters?.filter(f => { f.t -= dt; f.h.position.y += dt * 2.4; f.h.rotation.y = Math.sin(this.t * 3 + f.s) * .6; f.h.scale.multiplyScalar(1 - dt * (f.t < .5 ? 3 : 0)); if (f.t > 0) return true; this.scene.remove(f.h); return false; });
    if (Math.random() < dt * 5) this.fx.burst(V(rand(-24, 24), rand(.5, 5), rand(-30, -2)), ['#ffd88a', '#d8ffa0'], 1, { speed: .8, size: .12, life: 4, up: .3 });
    const cam = this.camera, f = this.foe; this.ck = damp(this.ck || 0, this.camK, 2.5, dt); const sway = Math.sin(this.t * .35) * 1.6;
    cam.position.set(sway * (1 - this.ck), 7.6 - this.ck * 3, 19.5 - this.ck * 19); cam.lookAt(0, 4 - this.ck * 2, -8 - this.ck * 5); this.shakeCam(.7);
    for (const p of this.team) {
      const b = p.b, m = b.m; b.t -= dt; b.hop = Math.max(0, b.hop - dt * 1.6);
      if (this.prompt?.g === 'shield' && p.up > .92 && !this.upSeen.get(p)) this.didMove(p); if (this.prompt?.g === 'shield' && p.up < .85) this.upSeen.set(p, false);
      b.sh = damp(b.sh, this.did?.has(p) && this.prompt?.g === 'shield' ? 1 : 0, this.prompt ? 9 : 2.2, dt); b.bub.material.uniforms.k.value = b.sh; b.bub.material.uniforms.t.value = this.t; b.bub.visible = b.sh > .01;
      if ((b.ph === 'rest' || b.ph === 'dizzy') && b.t <= 0) b.ph = 'choose';
      if (b.ph === 'charge' && !this.prompt) { b.c += dt * (.05 + p.energy / 1.7); if (Math.random() < b.c * dt * 24) this.trail(m.M.type, worldPos(m.root).add(V(rand(-2, 2), rand(0, 4), rand(-1, 1)))); if (b.c >= 1) { b.ph = 'swing'; b.c = 1; b.t = .5; this.ctx.fx(p, 'ready'); } }
      m.c.live(this.t, b.ph === 'charge' ? b.c : b.ph === 'rest' ? Math.max(0, b.t) : 0, b.ph === 'dizzy' ? .6 : 0);
      const breathe = Math.sin(this.t * 3 + m.root.position.x), buzz = b.ph === 'charge' ? b.c * .12 : 0; m.body.scale.set(1 - breathe * .02, 1 + breathe * .03, 1 - breathe * .02); m.body.position.set(rand(-buzz, buzz), Math.abs(Math.sin(b.hop * Math.PI)) * 2, b.ph === 'rest' ? -Math.sin(clamp(b.t / 1.1) * Math.PI) * 1.6 : 0); m.body.rotation.z = b.ph === 'dizzy' ? Math.sin(this.t * 9) * .22 : 0; const look = b.ph === 'choose' || b.ph === 'wait' && !f || b.ph === 'wait' && this.t < 5; b.yaw = damp(b.yaw ?? 2.6, look && !this.prompt ? (m.root.position.x > 0 ? 2.55 : -2.55) + Math.sin(this.t * .8 + m.root.position.x) * .15 : m.root.position.x > 0 ? .5 : -.5, 5, dt); m.body.rotation.y = b.yaw;
    }
    if (f) {
      this.mood = damp(this.mood || 0, f.rage || f.lunge > .1 ? 1 : 0, 6, dt); f.c.live(this.t, this.mood, f.dizzy ? .6 : Math.min(.8, f.hit)); if (this.drop) f.root.position.y = Math.max(0, f.root.position.y - 34 * dt);
      f.hit = Math.max(0, f.hit - dt * 2.4); f.lunge = Math.max(0, f.lunge - dt * 1.5); const br = Math.sin(this.t * 2.4), rage = f.rage ? .13 : 0; f.body.scale.set(1 - br * .02 + f.hit * .1, 1 + br * .035 - f.hit * .14, 1); f.body.position.set(rand(-1, 1) * (f.hit * .16 + rage), Math.abs(br) * .15, Math.sin(f.lunge * Math.PI) * 1.8 - f.hit * .4); f.body.rotation.z = f.dizzy ? Math.sin(this.t * 6) * .25 : Math.sin(this.t * 1.2) * .04; f.body.rotation.x = f.rage ? -.16 : 0;
      if (f.dizzy && Math.random() < dt * 10) this.fx.burst(worldPos(f.root).add(V(Math.cos(this.t * 4) * 3, f.top + .4, Math.sin(this.t * 4) * 3)), ['#ffe14d', '#fff'], 1, { speed: .6, size: .35 });
      if (f.max && !this.catching && !f.dizzy) hud.goal(f.F.icon, `${f.F.name}   ${'❤️'.repeat(this.hearts)}${'🤍'.repeat(6 - this.hearts)}`, f.hp / f.max, '#ff5f6d');
    }
    if (this.orb) { const o = this.orb; o.vy -= 26 * dt; o.o.position.y += o.vy * dt; if (o.o.position.y < 1.2) { o.o.position.y = 1.2; o.vy = Math.abs(o.vy) > 4 ? -o.vy * .45 : 0; } o.w = Math.max(0, o.w - dt * 1.4); o.o.rotation.z = Math.sin(o.w * 14) * .5 * o.w; }
    this.pals?.forEach((m, i) => { m.c.live(this.t); m.body.position.y = Math.abs(Math.sin(this.t * 5 + i)) * 1.2; });
  }
}
