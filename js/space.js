import { THREE, V, Mission, geo, part, limb, build, group, glow, bolt, aimAt, rayPoint, worldPos, clamp, damp, lerp, rand, pick, hud } from './kit.js';
import { saucer, shipParts } from './models.js';
import { DEX, foe } from './monsters.js';
import { has } from './creature.js';
import { deepSpace, earth, giant, asteroidMesh } from './cosmos.js';
import { hullMat, hot, glass, plasma, wind } from './assets.js';

const SUN = V(-60, 38, -46), { rbox, lathe } = shipParts, S = (g, c, p, r, s) => part(g, c, p, r, s, true);

const RX = 13, RY = 7; // how far the ship can roam
export class Space extends Mission {
  static music = 'space';
  constructor(ctx) {
    super(ctx);
    const s = this.scene; this.camera.fov = 68; deepSpace(ctx.gfx, s, SUN); ctx.gfx.look({ exposure: 1.15, sat: 1.12, vignette: .5, bloom: .5, tint: '#fdfcff' });
    const l = new THREE.DirectionalLight('#fff1dc', 4.2); l.position.copy(SUN); s.add(l); const f = new THREE.DirectionalLight('#b8d0ff', 2.8); f.position.set(30, 16, 50); s.add(f);
    this.vel = V(); this.pos = V(); this.speed = 0; this.want = 0; this.shield = 10; this.objs = []; this.spawnT = 0; this.mode = 'idle'; this.warp = 0; this.kills = 0; this.gates = 0; this.cool = new Map(); this.hull = 0;
    this.#stars(); this.#cockpit();
    this.planet = giant(s, 46, SUN); this.planet.position.set(190, 84, -330); this.home = earth(s, 60, SUN); this.home.position.set(26, -78, -96); this.launch = true;
  }
  #stars() {
    const n = 420, g = new THREE.BufferGeometry(), a = new Float32Array(n * 6), c = new Float32Array(n * 6); this.starPts = [];
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) { const an = rand(6.283), r = rand(12, 150); this.starPts.push([Math.cos(an) * r, Math.sin(an) * r, rand(-400, 0)]); col.set(pick(['#ffffff', '#bcd4ff', '#ffe2b8', '#9fe8ff'])); c.set([col.r * .8, col.g * .8, col.b * .8, 0, 0, 0], i * 6); }
    g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.starLines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); this.starLines.frustumCulled = false; this.scene.add(this.starLines);
  }
  #cockpit() {
    const c = this.cockpit = group(this.camera), h = '#4c525c', d = '#1c1f25', W = '#c9ccd1';
    const parts = [S(rbox(7.6, 1.3, 1.7, .22), h, [0, -2.4, -2.7], [.5, 0, 0]), S(rbox(7.1, .16, 1.2, .07), d, [0, -1.75, -2.85], [.5, 0, 0]), S(rbox(1.5, .2, 3.4, .09), W, [0, -2.0, -5.3], [-.1, 0, 0]), S(rbox(.2, .12, 3.5, .05), '#b5311f', [0, -1.86, -5.3], [-.1, 0, 0])];
    for (const s of [-1, 1]) parts.push(S(rbox(.24, 4.7, .3, .1), h, [s * 2.82, .3, -2.85], [-.1, 0, s * .215]), S(rbox(.26, 3.6, .34, .1), h, [s * 4.25, -.5, -2.25], [.15, 0, s * -.47]), S(rbox(2.5, .22, .3, .1), h, [s * 1.15, 2.62, -3.15], [0, 0, s * -.1]), S(rbox(.9, .62, 2.8, .2), W, [s * 3.8, -2.2, -3.9]), S(geo.cyl(.13, .17, 2.4, 24), d, [s * 3.6, -1.98, -5.3], [Math.PI / 2 - .04, 0, 0]), S(geo.cyl(.2, .2, .55, 24), h, [s * 3.6, -1.95, -6.1], [Math.PI / 2 - .04, 0, 0]), ...[-.5, 0, .5].map(k => S(geo.torus(.19, .03, 8, 24), h, [s * 3.6, -1.97, -5.1 + k])));
    c.add(build(parts, { shadow: false, mat: hullMat({ scale: .8, metal: .55, rough: .5 }) }));
    this.screens = [-1.95, 0, 1.95].map((x, i) => { const q = document.createElement('canvas'); q.width = 256; q.height = 128; const t = new THREE.CanvasTexture(q); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(1.45, .56), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(.95, .95, .95), fog: false })); m.position.set(x, -1.49, -3.08); m.rotation.x = -.95; c.add(m); return { x: q.getContext('2d'), t, i }; });
    this.lights = Array.from({ length: 14 }, (_, i) => { const m = new THREE.Mesh(geo.box(.09, .03, .05), hot(pick(['#4dffb0', '#ffb84d', '#ff4d5f', '#59b8ff']), 2.5)); m.position.set((i % 7 - 3) * .14 + (i > 6 ? 2.95 : -2.95), -1.5, -3.08); m.rotation.x = .5; c.add(m); return m; });
    for (const x of [-2.2, 2.2]) { const l = new THREE.PointLight('#bfe4ff', 5, 6); l.position.set(x, -.6, -1.9); c.add(l); }
    this.guns = [V(-3.6, -1.95, -6.6), V(3.6, -1.95, -6.6)]; this.muzzle = this.guns.map(p => { const g = glow('#ffffff', 2.2); g.position.copy(p); g.material.opacity = 0; c.add(g); return g; });
    this.dome = new THREE.Mesh(geo.sphere(5, 24, 16), new THREE.MeshBasicMaterial({ color: '#3aa8ff', transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending })); c.add(this.dome);
  }
  #screens() {
    for (const { x, t, i } of this.screens) {
      x.fillStyle = '#03141c'; x.fillRect(0, 0, 256, 128); x.strokeStyle = 'rgba(90,220,255,.25)'; x.lineWidth = 1; for (let k = 0; k <= 8; k++) { x.beginPath(); x.moveTo(k * 32, 0); x.lineTo(k * 32, 128); x.moveTo(0, k * 16); x.lineTo(256, k * 16); x.stroke(); }
      if (i === 1) { x.strokeStyle = '#4fe0ff'; x.lineWidth = 2; for (const r of [20, 40, 58]) { x.beginPath(); x.arc(128, 64, r, 0, 7); x.stroke(); } const a = this.t * 2; x.beginPath(); x.moveTo(128, 64); x.lineTo(128 + Math.cos(a) * 58, 64 + Math.sin(a) * 58); x.stroke(); for (const o of this.objs) { const p = o.obj.position; x.fillStyle = o.kind === 'gate' ? '#ffd84d' : o.kind === 'rock' ? '#b0c4cc' : '#ff5a4d'; x.fillRect(125 + clamp((p.x - this.pos.x) * 1.6, -56, 56), 61 + clamp(p.z / 3, -56, 0) + 28, 6, 6); } }
      if (i === 0) for (let k = 0; k < 10; k++) { x.fillStyle = k < this.shield ? '#4dffb0' : '#15343c'; x.fillRect(12 + k * 24, 40, 18, 52); }
      if (i === 2) { x.strokeStyle = '#ffb84d'; x.lineWidth = 3; x.beginPath(); for (let k = 0; k <= 64; k++) x.lineTo(k * 4, 64 + Math.sin(k * .5 + this.t * 6) * (8 + this.speed * .3) * Math.sin(k * .13 + this.t)); x.stroke(); }
      t.needsUpdate = true;
    }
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
    const r = rand(1.1, 2.6) * big;
    const at = this.reach(1.6); at.z = -190; at.x += rand(-10, 10);
    this.add('rock', asteroidMesh(r), { at, r, hp: r > 2.2 ? 3 : 2, spin: V(rand(-1, 1), rand(-1, 1), 0) });
  }
  gate(x, y, z = -200) {
    const g = new THREE.Group(); g.add(build([S(geo.torus(5.3, .3, 16, 90), '#c8ccd2'), ...Array.from({ length: 8 }, (_, i) => S(rbox(1.1, .95, .95, .14), i % 2 ? '#b5311f' : '#8d939c', [Math.cos(i * .785) * 5.35, Math.sin(i * .785) * 5.35, 0], [0, 0, i * .785]))], { shadow: false, mat: this.gateMat ||= hullMat({ scale: 1.4, metal: .85, rough: .3 }) }), new THREE.Mesh(this.gateGeo ||= geo.torus(4.9, .11, 10, 90), this.gateHot ||= hot('#ffc23d', 6)));
    for (let i = 0; i < 8; i++) { const s = glow('#ffb52e', 2.2); s.position.set(Math.cos(i * .785 + .39) * 4.9, Math.sin(i * .785 + .39) * 4.9, 0); s.material.opacity = .7; g.add(s); } const film = new THREE.Mesh(this.filmGeo ||= new THREE.CircleGeometry(4.8, 48), this.film ||= new THREE.MeshBasicMaterial({ color: '#ffb43a', transparent: true, opacity: .07, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); g.add(film);
    this.add('gate', g, { at: V(x, y, z), spin: V(0, 0, 1) });
  }
  drone() {
    const slot = this.objs.filter(o => o.kind === 'drone').length, m = saucer(pick(['#8f6bff', '#ff4d6a', '#2fd0c0']));
    m.scale.setScalar(1.35); this.add('drone', m, { at: V(rand(-40, 40), rand(10, 26), -150), r: 2, hp: 3, hold: V(rand(-15, 15), rand(-2, 8), -25 - slot * 5), ph: rand(6), next: rand(2.5, 6) });
  }

  *script() {
    const { say, sfx } = this.ctx;
    hud.goal('🚀', 'Get ready for launch!'); hud.callout('STAR PATROL', 'Buckle up, space crew!', 3.5); say('Welcome aboard, space crew! Buckle your seatbelts!'); yield 4;
    say('Shake your phones to power up the engines!'); yield* this.shakeUntilFull('SHAKE to power the engines!', '⚡');
    for (const n of ['3', '2', '1']) { hud.callout(n, '', .9); say(n); sfx('count'); yield 1; }
    hud.callout('BLAST OFF!', '', 2); say('Blast off!'); sfx('boom'); sfx('go'); this.warp = 1; this.want = 60; this.jolt(1); yield 3; this.warp = 0; this.launch = false; this.home.visible = false;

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
    yield () => hit; for (let i = 0; i < 9; i++) { this.fx.explode(worldPos(this.boss).add(V(rand(-12, 12), rand(-5, 5), 5)), rand(4, 7.5)); if (i % 3 === 0) { sfx('bigboom'); this.jolt(.7); hud.flash('#fff', .6); } if (i === 6) this.scene.remove(this.boss); yield .22; }
    for (const p of this.players) this.star(p, 10); hud.callout('YOU DID IT!', 'Captain Grumble flew away crying!'); say('Ka boom! You did it! Captain Grumble is running home to his mommy!'); yield 4.5;

    hud.goal('🌍', 'Heading home, heroes!'); hud.callout('HYPERSPACE!', '', 2); say('Hold on tight! Hyperspace!'); this.warp = 1; this.want = 120; this.jolt(.8); sfx('power'); yield 3.5;
    hud.flash('#fff', .9); this.warp = 0; this.want = 14; this.planet.visible = false; this.home.visible = true; this.home.scale.setScalar(1.25); this.home.position.set(14, -26, -250);
    say('Home sweet home. Great flying, space crew!'); sfx('win'); hud.callout('WELCOME HOME!', 'Great flying, space crew!', 5);
    for (let i = 0; i < 12; i++) { this.fx.burst(V(this.pos.x + rand(-22, 22), this.pos.y + rand(-3, 12), -45), [pick(['#ff5f8f', '#ffd84d', '#4dffb0', '#59c8ff']), '#fff'], 34, { speed: 11, size: .4, life: 1.3, gravity: 5 }); if (i % 2) sfx('pop'); yield .5; }
    this.ctx.finish('🚀', 'Star Patrol complete!');
  }
  #boss() {
    const b = this.boss = new THREE.Group(), g = build([S(lathe([[0, -3.4], [3, -3.2], [5.2, -2.2], [9.5, -1.1], [12, -.1], [11.8, .5], [9, 1.5], [6.4, 2.3], [5.4, 3]], 120), '#767c86', [0, 0, 0], [0, 0, 0], [1, 1, .72]), S(geo.torus(11.7, .42, 14, 120), '#8a2a1c', [0, .2, 0], [Math.PI / 2, 0, 0], [1, .72, 1]), S(geo.torus(5.5, .4, 14, 80), '#3a3e46', [0, 2.9, 0], [Math.PI / 2, 0, 0], [1, .8, 1]), S(geo.cyl(3, 2.2, 1.2, 60), '#2c3037', [0, -3.6, 0], [0, 0, 0], [1, 1, .72]),
      ...Array.from({ length: 16 }, (_, i) => { const a = i * .3927; return S(rbox(rand(.8, 1.8), rand(.5, 1.1), rand(.8, 1.6), .12), pick(['#5a606a', '#8d939c', '#444952']), [Math.cos(a) * 8.6, 1.6, Math.sin(a) * 6.2], [0, -a, 0]); }), ...[-1, 1].flatMap(s => [S(geo.cyl(.12, .5, 5, 20), '#8d939c', [s * 8, 4, -1], [0, 0, s * -.35]), S(rbox(1.2, .5, 5, .2), '#8a2a1c', [s * 10.4, 1, 1], [0, s * .4, 0])])], { shadow: false, mat: hullMat({ scale: .5, metal: .8, rough: .38, lit: 1 }) });
    const rim = new THREE.Mesh(geo.torus(11.95, .07, 8, 140), hot('#ff5a3a', 6)); rim.rotation.x = Math.PI / 2; rim.scale.y = .72; rim.position.y = -.35; b.add(rim); const cap = foe({ ...DEX[has('octo') ? 'octo' : 'bubble'], size: 1.15 }); cap.root.position.y = 2; b.add(cap.root); this.captain = cap; const lamp = new THREE.PointLight('#d8ffe0', 60, 30); lamp.position.set(0, 7, 6); b.add(lamp); const dome = new THREE.Mesh(geo.sphere(5.3, 56, 28), glass('#c4ffd8', .13)); dome.position.y = 2.8; dome.scale.set(1, 1.05, .82); b.add(dome);
    b.add(g); b.position.set(0, 60, -120); this.scene.add(b);
    const hp = this.ctx.gentle ? 5 + 2 * Math.max(1, this.players.length) : 7 + 5 * Math.max(1, this.players.length);
    for (const x of [-9, -4, 4, 9]) { const c = new THREE.Mesh(geo.sphere(1.25, 32, 20), this.cannonM ||= plasma('#c01808', '#ffa060')); c.add(glow('#ff3d3d', 7)); c.position.set(x, -1.7, Math.sqrt(1 - (x / 13) ** 2) * 7.8); b.add(c, build([S(geo.torus(1.45, .32, 14, 40), '#3a3e46', [x, -1.7, c.position.z - .1])], { shadow: false, mat: this.gateMat ||= hullMat({ scale: 1.4, metal: .85, rough: .3 }) })); this.objs.push({ kind: 'cannon', obj: c, r: 1.5, hp, v: V(), spin: V(), fixed: true, next: rand(2, 6) }); }
  }
  kill(o, p) {
    if (o.dead) return; o.dead = true; const at = worldPos(o.obj);
    if (o.kind === 'orb') this.fx.burst(at, ['#9dff5a', '#e8ffc0'], 14, { speed: 9, size: .5, life: .5 });
    else if (o.kind === 'rock') { this.fx.explode(at, o.r * .8, { drift: [0, 0, 14], smoke: false }); this.fx.burst(at, ['#6d655c', '#8a8075', '#544d46'], 7, { kind: 'smoke', speed: 5, size: o.r * 2, life: 1.3, drift: [0, 0, 16], alpha: .6 }); for (let i = 0; i < 6; i++) { const c = asteroidMesh(rand(.2, .5) * o.r); this.scene.add(c); (this.chips ||= []).push({ c, v: V(rand(-1, 1), rand(-1, 1), rand(-.4, 1)).normalize().multiplyScalar(rand(6, 18)), t: 1.6 }); c.position.copy(at); } }
    else this.fx.explode(at, o.kind === 'cannon' ? 3.4 : 3, { drift: [0, 0, 6] });
    this.ctx.sfx(o.kind === 'orb' ? 'pop' : 'boom'); this.jolt(o.kind === 'cannon' ? .6 : .12);
    if (o.kind === 'drone') this.kills++; if (p && o.kind !== 'orb') { this.star(p, o.kind === 'cannon' ? 5 : 1, at); this.ctx.fx(p, 'hit'); }
    if (o.fixed) o.obj.visible = false; else this.scene.remove(o.obj);
  }
  hurt() {
    this.shield--; this.dome.material.opacity = .14; this.jolt(.75); hud.flash('#ff4d4d', .35); this.ctx.sfx('thud'); for (const p of this.players) this.ctx.fx(p, 'bump');
    if (this.shield <= 0) { this.shield = 10; hud.callout('SHIELDS RECHARGED', 'Good thing we had spares!', 2); this.ctx.say('Phew! Emergency shields are on!'); this.ctx.sfx('shield'); }
  }
  shoot(p, target) {
    const side = this.guns[(p.gun = (p.gun || 0) + 1) % 2], from = this.camera.localToWorld(side.clone());
    const far = target ? null : rayPoint(this.camera, p.ax, p.ay, 140);
    this.shots.fire(bolt(p.color), from, target ? () => target.dead ? target.last || worldPos(target.obj) : (target.last = worldPos(target.obj)) : far, { time: target ? .14 : .4, aim: true, done: at => {
      if (!target || target.dead) return; target.hp--; this.fx.burst(at, [p.color, '#fff'], 7, { speed: 8, size: .22, life: .35 }); if (target.hp <= 0) this.kill(target, p); else this.ctx.sfx('hit');
    } });
    this.muzzle[p.gun % 2].material.opacity = 1; this.muzzle[p.gun % 2].material.color.set(p.color); this.ctx.sfx('pew');
  }
  update(dt) {
    wind.value += dt; const pilots = this.pilots, gunners = this.gunners, gates = this.objs.filter(o => o.kind === 'gate' && !o.dead);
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
    if (Math.random() < dt * 6) pick(this.lights).visible ^= 1; this.dome.material.opacity = Math.max(0, this.dome.material.opacity - dt * .2); cam.updateMatrixWorld();

    const a = this.starLines.geometry.attributes.position, sp = 8 + this.speed * (this.warp ? 6 : 1), len = .4 + sp * (this.warp ? .11 : .025);
    this.starPts.forEach((s, i) => { s[2] += sp * dt; if (s[2] > 5) s[2] -= 405; a.setXYZ(i * 2, s[0], s[1], s[2]); a.setXYZ(i * 2 + 1, s[0], s[1], s[2] - len); }); a.needsUpdate = true;
    for (const p of [this.planet, this.home]) p.userData.tick(dt); this.planet.position.x -= this.vel.x * dt * .12; if (this.launch && this.warp) { this.home.position.z += dt * 95; this.home.position.y -= dt * 16; }
    for (const m of this.muzzle) m.material.opacity = Math.max(0, m.material.opacity - dt * 9); if ((this.scrT = (this.scrT || 0) - dt) < 0) { this.scrT = .12; this.#screens(); } if (this.chips) this.chips = this.chips.filter(k => { k.t -= dt; k.c.position.addScaledVector(k.v, dt); k.c.position.z += this.speed * dt; k.c.rotation.x += dt * 4; if (k.t > 0) return true; this.scene.remove(k.c); return false; });
    if (this.captain) { this.captain.body.position.y = Math.abs(Math.sin(this.t * 3)) * .3; this.captain.body.rotation.z = Math.sin(this.t * (this.bossHurt ? 11 : 2.2)) * .1; }
    if (this.home.visible && !this.launch) this.home.position.z = Math.min(-165, this.home.position.z + dt * 6);

    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      if (this.mode === 'gates') { this.asteroid(); this.spawnT = 1; }
      if (this.mode === 'storm') { this.asteroid(1.15); this.spawnT = this.ctx.gentle ? .7 : .38; }
      if (this.mode === 'drones') { if (this.objs.filter(o => o.kind === 'drone').length < 3 + this.players.length) this.drone(); this.spawnT = .9; }
    }
    if (this.boss?.parent) { const b = this.boss.position; b.y = damp(b.y, 5.5, 1.1, dt); b.z = damp(b.z, -44, .8, dt); if (!this.bossHurt) b.x = Math.sin(this.t * .5) * 11; this.boss.rotation.y = Math.sin(this.t * .7) * .12; this.boss.rotation.z = this.bossHurt ? Math.sin(this.t * 14) * .08 : Math.sin(this.t) * .05; if (this.bossHurt && Math.random() < dt * 8) this.fx.burst(worldPos(this.boss).add(V(rand(-9, 9), rand(-3, 5), 5)), ['#1d1a19', '#3a332f'], 3, { kind: 'smoke', speed: 4, size: 3, life: 1.8, up: 4, alpha: .6 }); }
    for (const o of this.objs) {
      if (o.dead) continue; const m = o.obj;
      if (o.kind === 'drone') {
        m.position.lerp(V(o.hold.x + this.pos.x * .5 + Math.sin(this.t * 1.2 + o.ph) * 5, o.hold.y + this.pos.y * .5 + Math.cos(this.t * 1.7 + o.ph) * 2, o.hold.z), 1 - Math.exp(-1.6 * dt)); m.rotation.y += dt * .3 * Math.sin(this.t + o.ph); m.rotation.z = Math.sin(this.t * 2 + o.ph) * .25;
      } else if (!o.fixed) { m.position.addScaledVector(o.v, dt); if (o.kind !== 'orb') m.position.z += this.speed * dt; m.rotation.x += o.spin.x * dt; m.rotation.y += o.spin.y * dt; m.rotation.z += o.spin.z * dt; }
      if ((o.kind === 'drone' || o.kind === 'cannon') && !this.bossHurt && (o.next -= dt) < 0 && this.objs.filter(q => q.kind === 'orb' && !q.dead).length < 4) {
        o.next = rand(5, 9); const from = worldPos(m), orb = group(null, [0, 0, 0], new THREE.Mesh(this.orbGeo ||= geo.sphere(.42, 32, 24), this.orbHot ||= plasma('#1f8a10', '#b8ff6a')), glow('#6dff2d', 2.2)); orb.children[1].material.opacity = .3;
        this.add('orb', orb, { at: from, r: .8, v: V(this.pos.x, this.pos.y, 0).sub(from).normalize().multiplyScalar(19) });
      }
      if (!o.fixed && m.position.z > -.5 && o.kind !== 'drone') {
        const d = Math.hypot(m.position.x - this.pos.x, m.position.y - this.pos.y);
        if (o.kind === 'gate') {
          o.dead = true; this.scene.remove(m);
          if (d < (this.ctx.gentle ? 7.5 : 5.4)) { this.gates++; const who = pilots.length ? pilots : gunners; for (const p of who) { this.star(p, 3); this.ctx.fx(p, 'star'); } hud.callout(pick(['WOOHOO!', 'YES!', 'ZOOM!', 'AMAZING!']), '+3 ⭐', 1); this.ctx.sfx('ring'); hud.flash('#ffe14d', .3); this.fx.burst(this.pos.clone().add(V(0, 0, -9)), ['#ffe14d', '#fff'], 30, { speed: 10, size: .2 }); }
        } else { o.dead = true; this.scene.remove(m); if (d < o.r + 1.3) { this.fx.burst(this.pos.clone().add(V(0, 0, -12)), ['#ffb14a', '#9dff5a'], 26, { speed: 10, size: .3 }); this.hurt(); } }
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
