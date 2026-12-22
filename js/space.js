import { THREE, V, Mission, geo, part, limb, build, group, glow, emoji, sunlight, bolt, aimAt, rayPoint, worldPos, clamp, damp, lerp, rand, pick, hud } from './kit.js';
import { saucer } from './models.js';

const RX = 13, RY = 7; // how far the ship can roam
export class Space extends Mission {
  static music = 'space';
  constructor(ctx) {
    super(ctx);
    const s = this.scene; s.background = new THREE.Color('#070b24'); this.camera.fov = 68;
    sunlight(s, { color: '#ffe9c4', intensity: 3, skyColor: '#6f8cff', ground: '#3a1f66', amb: 1.3, dir: [40, 40, 30] }).castShadow = false;
    this.vel = V(); this.pos = V(); this.speed = 0; this.want = 0; this.shield = 10; this.objs = []; this.spawnT = 0; this.mode = 'idle'; this.warp = 0; this.kills = 0; this.gates = 0; this.cool = new Map(); this.hull = 0;
    this.#stars(); this.#cockpit();
    this.nebula = [['#5b2bd6', -190, 60, -480, 420], ['#c02b8a', 210, -40, -500, 460], ['#1467c9', 20, 170, -520, 380], ['#19a08c', -260, -150, -500, 300]].map(([c, x, y, z, k]) => { const g = glow(c, k); g.material.opacity = .55; g.position.set(x, y, z); s.add(g); return g; });
    this.planet = this.#planet(38, ['#ff9b54', '#e76f51', '#ffd08a', '#c44f3a'], true); this.planet.position.set(120, 45, -330);
    this.home = this.#planet(60, ['#2f8fe0', '#2f8fe0', '#58c86a', '#ffffff'], false); this.home.position.set(0, -20, -900); this.home.visible = false;
  }
  #planet(r, cols, ring) {
    const g = new THREE.IcosahedronGeometry(r, 5), p = g.attributes.position, col = [], c = new THREE.Color();
    for (let i = 0; i < p.count; i += 3) {
      const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r;
      const n = ring ? Math.sin(y * 13 + Math.sin(x * 4) * .8) : Math.sin(x * 4 + 1) * Math.cos(z * 5) + Math.sin(y * 6 + x * 3) * .7;
      c.set(!ring && Math.abs(y) > .86 ? cols[3] : cols[n > .55 ? 2 : n > -.1 ? 1 : ring && n < -.7 ? 3 : 0]); for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const o = group(this.scene, [0, 0, 0], new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
    const halo = glow(ring ? '#ff9b54' : '#6fc3ff', r * 3.1); halo.material.opacity = .5; o.add(halo);
    if (ring) { const t = new THREE.Mesh(new THREE.RingGeometry(r * 1.35, r * 2, 64), new THREE.MeshBasicMaterial({ color: '#ffd9a0', side: THREE.DoubleSide, transparent: true, opacity: .5 })); t.rotation.set(1.25, .3, 0); o.add(t); }
    return o;
  }
  #stars() {
    const n = 900, g = new THREE.BufferGeometry(), a = new Float32Array(n * 6), c = new Float32Array(n * 6); this.starPts = [];
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) { const an = rand(6.283), r = rand(12, 150); this.starPts.push([Math.cos(an) * r, Math.sin(an) * r, rand(-400, 0)]); col.set(pick(['#ffffff', '#bcd4ff', '#ffe2b8', '#9fe8ff'])); c.set([col.r, col.g, col.b, col.r * .2, col.g * .2, col.b * .4], i * 6); }
    g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.starLines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, fog: false })); this.starLines.frustumCulled = false; this.scene.add(this.starLines);
  }
  #cockpit() {
    const c = this.cockpit = group(this.camera), h = '#3b4468', d = '#252b49';
    const parts = [part(geo.box(7.4, 1.2, 1.6), h, [0, -2.32, -2.7], [.5, 0, 0]), part(geo.box(7, .1, 1.1), d, [0, -1.72, -2.85], [.5, 0, 0]), part(geo.box(.12, .1, 4), '#ff7a3d', [0, -1.62, -4.2], [-.12, 0, 0])];
    for (const s of [-1, 1]) parts.push(limb([s * 3.3, -1.9, -2.6], [s * 2.3, 2.6, -3.1], .13, .1, h), limb([s * 3.45, -1.95, -2.5], [s * 5, 1, -2], .16, .14, h), limb([s * 2.3, 2.5, -3.1], [0, 2.75, -3.2], .1, .1, h), part(geo.box(.6, .5, 2.4), '#dfe4f0', [s * 3.9, -2.25, -3.9]), limb([s * 3.7, -2.05, -4.2], [s * 3.55, -1.95, -6.4], .16, .1, '#ff5a4f'));
    c.add(build(parts, { shadow: false }));
    this.lights = Array.from({ length: 14 }, (_, i) => { const m = new THREE.Mesh(geo.box(.17, .05, .12), new THREE.MeshBasicMaterial({ color: pick(['#4dffb0', '#ffd84d', '#ff5f8f', '#59c8ff']) })); m.position.set((i % 7 - 3) * .34 + (i % 7 < 3 ? -.75 : i % 7 > 3 ? .75 : 0), -1.63 - (i > 6 ? .16 : 0), -2.72 + (i > 6 ? .27 : 0)); m.rotation.x = .5; c.add(m); return m; });
    this.guns = [V(-3.5, -1.9, -6.4), V(3.5, -1.9, -6.4)];
    this.dome = new THREE.Mesh(geo.sphere(5, 24, 16), new THREE.MeshBasicMaterial({ color: '#59c8ff', transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending })); c.add(this.dome);
  }
  get pilots() { return this.players.filter(p => p.role === 'pilot'); }
  get gunners() { return this.players.filter(p => p.role === 'gunner'); }
  ui(p) {
    const solo = !this.gunners.length;
    if (p.role === 'pilot') return { ctl: solo ? 'solo' : 'steer', title: 'PILOT', hint: solo ? 'Tilt to fly · Hold to fire' : 'Tilt to fly the ship', btn: solo ? 'FIRE' : 'BOOST', icon: solo ? '💥' : '🚀', auto: solo ? 'pew' : '' };
    return { ctl: 'aim', title: 'GUNNER', hint: 'Point at the TV · Hold to fire', btn: 'FIRE', icon: '💥', auto: 'pew' };
  }
  add(kind, obj, o) { obj.position.copy(o.at); this.scene.add(obj); const t = { kind, obj, hp: 1, r: 1, v: V(), spin: V(), ...o }; this.objs.push(t); return t; }
  reach(k = 1) { return V(clamp(this.pos.x + rand(-14, 14) * k, -RX, RX), clamp(this.pos.y + rand(-8, 8) * k, -RY, RY), 0); }
  asteroid(big = 1) {
    const r = rand(1.1, 2.6) * big, g = geo.ball(r, 1), p = g.attributes.position, seed = rand(9);
    for (let i = 0; i < p.count; i++) { const v = V().fromBufferAttribute(p, i), k = 1 + Math.sin(v.x * 2.3 / r + seed) * .16 + Math.cos(v.y * 3 / r + seed * 2) * .14; p.setXYZ(i, v.x * k, v.y * k * .88, v.z * k); }
    const at = this.reach(1.6); at.z = -190; at.x += rand(-10, 10);
    this.add('rock', build([part(g, pick(['#a4765a', '#8c7a9c', '#b5895c']))], { shadow: false }), { at, r, hp: r > 2.2 ? 3 : 2, spin: V(rand(-1, 1), rand(-1, 1), 0) });
  }
  gate(x, y, z = -200) {
    const g = new THREE.Group(), ring = new THREE.Mesh(geo.torus(5, .38, 8, 36), new THREE.MeshBasicMaterial({ color: '#ffe14d', fog: false })); g.add(ring);
    for (let i = 0; i < 6; i++) { const s = glow('#ffd23d', 3.4); s.position.set(Math.cos(i * 1.047) * 5, Math.sin(i * 1.047) * 5, 0); g.add(s); }
    this.add('gate', g, { at: V(x, y, z), spin: V(0, 0, 1) });
  }
  drone() {
    const slot = this.objs.filter(o => o.kind === 'drone').length, m = saucer(pick(['#a06bff', '#ff5f8f', '#39c5bb']));
    this.add('drone', m, { at: V(rand(-40, 40), rand(10, 26), -150), r: 2, hp: 3, hold: V(rand(-15, 15), rand(-2, 9), -36 - slot * 6), ph: rand(6), next: rand(2.5, 6) });
  }

  *script() {
    const { say, sfx } = this.ctx;
    hud.goal('🚀', 'Get ready for launch!'); hud.callout('STAR PATROL', 'Buckle up, space crew!', 3.5); say('Welcome aboard, space crew! Buckle your seatbelts!'); yield 4;
    say('Shake your phones to power up the engines!'); yield* this.shakeUntilFull('SHAKE to power the engines!', '⚡');
    for (const n of ['3', '2', '1']) { hud.callout(n, '', .9); say(n); sfx('count'); yield 1; }
    hud.callout('BLAST OFF!', '', 2); say('Blast off!'); sfx('boom'); sfx('go'); this.warp = 1; this.want = 60; this.jolt(1); yield 3; this.warp = 0;

    hud.goal('🌟', 'Fly through the star gates!', 0); hud.callout('STAR GATES', 'Pilot, fly through! Gunners, blast the rocks!'); say('Pilot, fly through the golden star gates! Gunners, blast those space rocks!');
    this.mode = 'gates'; const N = 9;
    for (let i = 0; i < N; i++) { const a = this.reach(.9); this.gate(a.x * .8, a.y * .75); yield 2.6; hud.goal('🌟', 'Fly through the star gates!', (i + 1) / N); }
    yield () => !this.objs.some(o => o.kind === 'gate'); this.mode = 'idle';

    hud.callout('ALIENS!', 'The Grumblebots are attacking!'); say('Uh oh! Grumblebots! Blast those silly saucers!'); sfx('grumble');
    this.kills = 0; const need = this.ctx.gentle ? 8 : 8 + 3 * Math.max(1, this.players.length); this.mode = 'drones'; const t0 = this.t; this.want = 40;
    yield () => { hud.goal('🛸', 'Blast the Grumblebots!', this.kills / need); return this.kills >= need || this.t - t0 > 75; };
    this.mode = 'idle'; for (const o of this.objs) if (o.kind === 'drone' && !o.dead) this.kill(o); yield 2;

    hud.callout('ASTEROID STORM', 'Lean left! Lean right!'); say('Asteroid storm! Everybody lean! Dodge the rocks!'); this.mode = 'storm'; this.want = 85;
    for (let i = 0; i < 40; i++) { hud.goal('☄️', 'Dodge and blast!', i / 40); yield .5; }
    this.mode = 'idle'; yield 2.5;

    this.want = 30; this.#boss(); hud.callout('CAPTAIN GRUMBLE', 'Blast the glowing red cannons!', 3.5); say('It is Captain Grumble! Blast the glowing red cannons!'); sfx('bigroar');
    const guns = this.objs.filter(o => o.kind === 'cannon'), total = guns.reduce((a, g) => a + g.hp, 0), t2 = this.t;
    yield () => { hud.goal('👾', 'Destroy the red cannons!', 1 - guns.reduce((a, g) => a + Math.max(0, g.hp), 0) / total, '#ff5f5f'); if (this.t - t2 > 80) guns.forEach(g => this.kill(g)); return guns.every(g => g.dead); };
    this.bossHurt = true; for (const o of this.objs) if (o.kind === 'orb') this.kill(o); yield 1;
    say('His shields are down! Shake to charge the mega torpedo!'); yield* this.shakeUntilFull('SHAKE to charge the MEGA TORPEDO!', '🔋', 3);
    say('Now throw it! Swing your phones!'); this.ask('swing', 'SWING to launch it!', '🚀'); const t1 = this.t;
    yield () => this.did.size >= Math.max(1, this.players.length) || (this.did.size && this.t - t1 > 1.5) || this.t - t1 > 9;
    this.prompt = null; sfx('whoosh'); const torp = glow('#7dffea', 9);
    let hit = false; this.shots.fire(torp, worldPos(this.cockpit).add(V(0, -3, -8)), () => worldPos(this.boss), { time: 1.3, trail: p => this.fx.burst(p, ['#7dffea', '#ffffff'], 4, { speed: 3, size: .35, life: .6 }), done: () => hit = true });
    yield () => hit; for (let i = 0; i < 9; i++) { this.fx.burst(worldPos(this.boss).add(V(rand(-12, 12), rand(-6, 6), 4)), ['#ffce3d', '#ff6a3d', '#ffffff', '#ff5f8f'], 45, { speed: 24, size: .9, life: 1.6 }); if (i % 3 === 0) { sfx('bigboom'); this.jolt(.7); hud.flash('#fff', .6); } if (i === 6) this.scene.remove(this.boss); yield .22; }
    for (const p of this.players) this.star(p, 10); hud.callout('YOU DID IT!', 'Captain Grumble flew away crying!'); say('Ka boom! You did it! Captain Grumble is running home to his mommy!'); yield 4.5;

    hud.goal('🌍', 'Heading home, heroes!'); hud.callout('HYPERSPACE!', '', 2); say('Hold on tight! Hyperspace!'); this.warp = 1; this.want = 120; this.jolt(.8); sfx('power'); yield 3.5;
    hud.flash('#fff', .9); this.warp = 0; this.want = 14; this.planet.visible = false; this.home.visible = true; this.home.position.set(0, 4, -230);
    say('Home sweet home. Great flying, space crew!'); sfx('win'); hud.callout('WELCOME HOME!', 'Great flying, space crew!', 5);
    for (let i = 0; i < 12; i++) { this.fx.burst(V(this.pos.x + rand(-22, 22), this.pos.y + rand(-3, 12), -45), [pick(['#ff5f8f', '#ffd84d', '#4dffb0', '#59c8ff']), '#fff'], 34, { speed: 11, size: .4, life: 1.3, gravity: 5 }); if (i % 2) sfx('pop'); yield .5; }
    this.ctx.finish('🚀', 'Star Patrol complete!');
  }
  #boss() {
    const b = this.boss = new THREE.Group(), g = build([part(geo.sphere(12, 28, 12), '#5a5f86', [0, 0, 0], [0, 0, 0], [1, .35, .7], true), part(geo.torus(11.4, 1, 6, 30), '#ff5a4f', [0, 0, 0], [Math.PI / 2, 0, 0], [1, .7, 1]), part(geo.sphere(5, 20, 12), '#8dffb0', [0, 3, 0], [0, 0, 0], [1, .9, 1], true),
      ...[-1, 1].flatMap(s => [part(geo.sphere(1.25), '#fff', [s * 1.8, 5, 3.6], [0, 0, 0], 1, true), part(geo.sphere(.6), '#111', [s * 1.6, 4.8, 4.75], [0, 0, 0], 1, true), part(geo.box(3, .6, .7), '#2d5b3b', [s * 1.9, 6.5, 3.9], [0, 0, s * .45]), part(geo.cone(1.1, 5, 5), '#ff5a4f', [s * 9, 4, 0], [0, 0, s * -.5])]), part(geo.box(3, .5, .4), '#2d5b3b', [0, 2.9, 5]), part(geo.cone(2, 3, 5), '#ffd84d', [0, 8.5, 0])], { shadow: false });
    b.add(g); b.position.set(0, 60, -120); this.scene.add(b);
    const hp = this.ctx.gentle ? 5 + 2 * Math.max(1, this.players.length) : 7 + 5 * Math.max(1, this.players.length);
    for (const x of [-9, -4, 4, 9]) { const c = new THREE.Mesh(geo.sphere(1.5), new THREE.MeshBasicMaterial({ color: '#ff3d3d', fog: false })); c.add(glow('#ff3d3d', 7)); c.position.set(x, -2.2, Math.sqrt(1 - (x / 13) ** 2) * 7.6); b.add(c); this.objs.push({ kind: 'cannon', obj: c, r: 1.5, hp, v: V(), spin: V(), fixed: true, next: rand(2, 6) }); }
  }
  kill(o, p) {
    if (o.dead) return; o.dead = true; const at = worldPos(o.obj);
    this.fx.burst(at, o.kind === 'rock' ? ['#d8a478', '#8c7a9c', '#ffb347'] : o.kind === 'orb' ? ['#9dff5a', '#fff'] : ['#ffce3d', '#ff6a3d', '#ff5f8f', '#fff'], o.kind === 'orb' ? 10 : 34, { speed: 13, size: .5, life: .9, drift: [0, 0, 8] });
    this.ctx.sfx(o.kind === 'orb' ? 'pop' : 'boom'); this.jolt(o.kind === 'cannon' ? .6 : .12);
    if (o.kind === 'drone') this.kills++; if (p && o.kind !== 'orb') { this.star(p, o.kind === 'cannon' ? 5 : 1, at); this.ctx.fx(p, 'hit'); }
    if (o.fixed) o.obj.visible = false; else this.scene.remove(o.obj);
  }
  hurt() {
    this.shield--; this.dome.material.opacity = .55; this.jolt(.75); hud.flash('#ff4d4d', .35); this.ctx.sfx('thud'); for (const p of this.players) this.ctx.fx(p, 'bump');
    if (this.shield <= 0) { this.shield = 10; hud.callout('SHIELDS RECHARGED', 'Good thing we had spares!', 2); this.ctx.say('Phew! Emergency shields are on!'); this.ctx.sfx('shield'); }
  }
  shoot(p, target) {
    const side = this.guns[(p.gun = (p.gun || 0) + 1) % 2], from = this.camera.localToWorld(side.clone());
    const far = target ? null : rayPoint(this.camera, p.ax, p.ay, 140);
    this.shots.fire(bolt(p.color), from, target ? () => target.dead ? target.last || worldPos(target.obj) : (target.last = worldPos(target.obj)) : far, { time: target ? .14 : .4, aim: true, done: at => {
      if (!target || target.dead) return; target.hp--; this.fx.burst(at, [p.color, '#fff'], 7, { speed: 8, size: .22, life: .35 }); if (target.hp <= 0) this.kill(target, p); else this.ctx.sfx('hit');
    } });
    this.ctx.sfx('pew');
  }
  update(dt) {
    const pilots = this.pilots, gunners = this.gunners, gates = this.objs.filter(o => o.kind === 'gate' && !o.dead);
    let sx = 0, sy = 0;
    if (pilots.length) { for (const p of pilots) { sx += p.steer; sy += p.climb; } sx /= pilots.length; sy /= pilots.length; }
    else { const g = gates[0]; const tx = g ? g.at.x : Math.sin(this.t * .6) * 8, ty = g ? g.at.y : Math.cos(this.t * .45) * 4; sx = clamp((tx - this.pos.x) / 5, -1, 1); sy = clamp((ty - this.pos.y) / 4, -1, 1); }
    const near = gates.find(g => g.obj.position.z > -70), pull = this.ctx.gentle ? .55 : .3; // a gentle nudge toward gates for little pilots
    if (near && pilots.length) { sx += clamp((near.at.x - this.pos.x) / 14 * (pull / .3), -pull, pull); sy += clamp((near.at.y - this.pos.y) / 10 * (pull / .3), -pull, pull); }
    this.vel.x = damp(this.vel.x, sx * 17, 4.5, dt); this.vel.y = damp(this.vel.y, sy * 11, 4.5, dt);
    this.pos.x = clamp(this.pos.x + this.vel.x * dt, -RX, RX); this.pos.y = clamp(this.pos.y + this.vel.y * dt, -RY, RY);
    const boost = pilots.some(p => p.fire) && gunners.length && this.mode !== 'idle' ? 1.55 : 1; this.speed = damp(this.speed, this.want * boost, 1.6, dt);
    const cam = this.camera; cam.position.copy(this.pos); cam.position.y += Math.sin(this.t * 1.3) * .12; cam.rotation.set(this.vel.y * .012, -this.vel.x * .008, -this.vel.x * .024);
    cam.fov = damp(cam.fov, this.warp ? 105 : 68 + (boost > 1 ? 10 : 0), 3, dt); cam.updateProjectionMatrix(); this.shakeCam(.5); if (this.warp) this.shake = Math.max(this.shake, .3);
    this.cockpit.scale.setScalar(Math.tan(cam.fov * Math.PI / 360) / Math.tan(34 * Math.PI / 180)); this.cockpit.scale.z = 1;
    this.cockpit.scale.x *= cam.aspect / 1.778;
    if (Math.random() < dt * 6) pick(this.lights).visible ^= 1; this.dome.material.opacity = Math.max(0, this.dome.material.opacity - dt * .8); cam.updateMatrixWorld();

    const a = this.starLines.geometry.attributes.position, sp = 8 + this.speed * (this.warp ? 6 : 1), len = .4 + sp * (this.warp ? .11 : .025);
    this.starPts.forEach((s, i) => { s[2] += sp * dt; if (s[2] > 5) s[2] -= 405; a.setXYZ(i * 2, s[0], s[1], s[2]); a.setXYZ(i * 2 + 1, s[0], s[1], s[2] - len); }); a.needsUpdate = true;
    for (const n of this.nebula) { n.position.x += (-this.vel.x * dt * .3); } this.planet.rotation.y += dt * .05; this.home.rotation.y += dt * .05; if (this.home.visible) this.home.position.z = Math.min(-150, this.home.position.z + dt * 5);

    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      if (this.mode === 'gates') { this.asteroid(); this.spawnT = 1; }
      if (this.mode === 'storm') { this.asteroid(1.15); this.spawnT = this.ctx.gentle ? .7 : .38; }
      if (this.mode === 'drones') { if (this.objs.filter(o => o.kind === 'drone').length < 3 + this.players.length) this.drone(); this.spawnT = .9; }
    }
    if (this.boss?.parent) { const b = this.boss.position; b.y = damp(b.y, 7, 1.1, dt); b.z = damp(b.z, -62, .8, dt); if (!this.bossHurt) b.x = Math.sin(this.t * .5) * 11; this.boss.rotation.y = Math.sin(this.t * .7) * .12; this.boss.rotation.z = this.bossHurt ? Math.sin(this.t * 14) * .08 : Math.sin(this.t) * .05; if (this.bossHurt && Math.random() < dt * 8) this.fx.burst(worldPos(this.boss).add(V(rand(-9, 9), rand(-3, 5), 5)), ['#777', '#ff8a3c'], 8, { speed: 5, size: .5, up: 4 }); }
    for (const o of this.objs) {
      if (o.dead) continue; const m = o.obj;
      if (o.kind === 'drone') {
        m.position.lerp(V(o.hold.x + this.pos.x * .5 + Math.sin(this.t * 1.2 + o.ph) * 5, o.hold.y + this.pos.y * .5 + Math.cos(this.t * 1.7 + o.ph) * 2, o.hold.z), 1 - Math.exp(-1.6 * dt)); m.rotation.y += dt * .3 * Math.sin(this.t + o.ph); m.rotation.z = Math.sin(this.t * 2 + o.ph) * .25;
      } else if (!o.fixed) { m.position.addScaledVector(o.v, dt); if (o.kind !== 'orb') m.position.z += this.speed * dt; m.rotation.x += o.spin.x * dt; m.rotation.y += o.spin.y * dt; m.rotation.z += o.spin.z * dt; }
      if ((o.kind === 'drone' || o.kind === 'cannon') && !this.bossHurt && (o.next -= dt) < 0 && this.objs.filter(q => q.kind === 'orb' && !q.dead).length < 4) {
        o.next = rand(5, 9); const from = worldPos(m), orb = group(null, [0, 0, 0], new THREE.Mesh(geo.sphere(.7, 12, 8), new THREE.MeshBasicMaterial({ color: '#b8ff5a' })), glow('#7dff3d', 4));
        this.add('orb', orb, { at: from, r: .8, v: V(this.pos.x, this.pos.y, 0).sub(from).normalize().multiplyScalar(19) });
      }
      if (!o.fixed && m.position.z > -.5 && o.kind !== 'drone') {
        const d = Math.hypot(m.position.x - this.pos.x, m.position.y - this.pos.y);
        if (o.kind === 'gate') {
          o.dead = true; this.scene.remove(m);
          if (d < (this.ctx.gentle ? 7.5 : 5.4)) { this.gates++; const who = pilots.length ? pilots : gunners; for (const p of who) { this.star(p, 3); this.ctx.fx(p, 'star'); } hud.callout(pick(['WOOHOO!', 'YES!', 'ZOOM!', 'AMAZING!']), '+3 ⭐', 1); this.ctx.sfx('ring'); hud.flash('#ffe14d', .3); this.fx.burst(this.pos.clone().add(V(0, 0, -9)), ['#ffe14d', '#fff'], 30, { speed: 10, size: .2 }); }
        } else { o.dead = true; this.scene.remove(m); if (d < o.r + 1.3) { this.fx.burst(this.pos.clone().add(V(0, 0, -6)), ['#d8a478', '#9dff5a'], 18, { speed: 9, size: .25 }); this.hurt(); } }
      }
    }
    this.objs = this.objs.filter(o => !o.dead);

    // Guns. A pilot flying alone gets an automatic aim; with no gunner at all the ship helps out.
    const targets = this.objs.filter(o => o.kind !== 'gate' && worldPos(o.obj).z < -4 && worldPos(o.obj).z > -120);
    const shooters = gunners.length ? gunners : pilots;
    for (const p of this.players) {
      const shooting = shooters.includes(p); if (!shooting) { hud.cross(p, false); continue; }
      if (!gunners.length || p.little) this.autoAim(p, targets.map(o => worldPos(o.obj)).sort((x, y) => y.z - x.z)[0], dt);
      const t = aimAt(cam, p.ax, p.ay, targets); hud.cross(p, true, !!t);
      const c = (this.cool.get(p) || 0) - dt; this.cool.set(p, c); if (p.fire && c <= 0) { this.shoot(p, t); this.cool.set(p, .17); }
    }
  }
}
