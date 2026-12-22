import { THREE, V, Mission, geo, part, limb, build, group, glow, emoji, aimAt, rayPoint, worldPos, clamp, damp, lerp, rand, pick, hud, might } from './kit.js';
import { DINOS, HIDES, babyDino, egg, fruit, heart } from './models.js';
import { Valley, cx, slope, height } from './valley.js';
import { triMat, lavaMat, waterMat, scan, model } from './assets.js';

const tremble = V(), TRAIL = 7, BOULDERS = [['rock_moss_set_01', 6], ['rock_moss_set_02', 7], ['namaqualand_boulder_02', 1], ['namaqualand_boulder_04', 1]];
const boulder = size => { const [n, k] = pick(BOULDERS), m = scan(n, size, Math.random() * k | 0); m.rotation.set(rand(6), rand(6), rand(6)); return m; };
const log = (a, b, r1, r2) => { const q = limb(a, b, r1, r2, '#ffffff', 28); q.smooth = true; return q; };

export class Dino extends Mission {
  static music = 'dino';
  constructor(ctx) {
    super(ctx); const s = this.scene;
    this.def = DINOS[ctx.choice] || DINOS.trex; this.d = this.def.make(); this.fly = !!this.d.fly; s.add(this.d.root);
    this.land = new Valley(ctx.gfx, s); this.lavaM = lavaMat(); this.waterM = waterMat(); this.bark = triMat('bark_brown_02', { scale: .16 });
    this.z = 0; this.off = 0; this.alt = this.fly ? 9 : 0; this.speed = 0; this.want = 0; this.vx = 0; this.vy = 0; this.jump = 0; this.duck = 0; this.roar = 0; this.phase = 0; this.view = 0; this.wantView = 0; this.items = []; this.babies = []; this.obst = null; this.eggs = 0; this.fed = 0; this.nextItem = -40; this.nextBaby = -50; this.spawn = false; this.cool = new Map(); this.lava = 0; this.bombs = []; this.marks = []; this.hp = 5; this.gap = 40; this.safe = 0; this.stun = 0; this.dash = 0;
    this.players.forEach((p, i) => { const e = emoji(p.avatar, 1.7, p.color); e.position.set(...this.d.seat[i % 4]); this.d.root.add(e); p.rider = e; });
  }
  get drivers() { return this.players.filter(p => p.role === 'driver'); }
  get feeders() { return this.players.filter(p => p.role === 'feeder'); }
  ui(p) {
    const solo = !this.feeders.length, how = this.fly ? 'Tilt to fly' : 'Tilt to steer';
    if (p.role === 'driver') return { ctl: solo ? 'solo' : 'steer', title: this.fly ? 'FLYER' : 'DINO DRIVER', hint: `${how} · Flick to ${this.fly ? 'twirl' : 'hop'}` + (solo ? ' · Hold to toss fruit' : ''), btn: solo ? 'TOSS' : 'RUN FAST', icon: solo ? '🍉' : '💨', auto: solo ? 'toss' : '' };
    return { ctl: 'aim', title: 'FRUIT TOSSER', hint: 'Point at hungry babies · Swing to throw, or hold', btn: 'TOSS', icon: '🍉', auto: 'toss' };
  }

  gesture(p, m) {
    super.gesture(p, m); if (this.prompt) { this.oomph = Math.max(this.oomph || 0, might(m)); return; } if (m?.g !== 'swing') return;
    if (this.drivers.includes(p)) this.hop(might(m), Math.sign(p.steer || m.d || 1)); else if (!p.little && this.feeders.includes(p) && this.spawn && !(this.cool.get(p) > .1)) { this.cool.set(p, .4); this.#toss(p, might(m), true); }
  }
  action(p, a) { if (a === 'move' && this.drivers.includes(p)) this.hop(.7, Math.sign(p.steer) || 1); }
  /** The driver can hop, or twirl in the air, whenever they feel like it. */
  hop(k = .6, dir = 1) {
    if (this.obst || this.prompt || this.jump > 0 || this.spin > 0 || this.speed < 6 || this.view > .3) return; this.ctx.sfx('whoosh');
    if (this.fly) { this.spin = 1; this.spinDir = dir; this.vx += dir * 5; } else { this.jump = 1; this.jumpH = 4.4 + k * 2.4; }
  }
  *script() {
    const { say, sfx } = this.ctx, F = this.fly, name = this.def.name; this.wantView = this.view = 1;
    hud.goal('🌋', 'Dino Valley'); hud.callout(name.toUpperCase(), 'Climb aboard!', 3.5); say(`${this.def.say} Climb on its back and hold on tight!`); yield 1; this.doRoar(); yield 4;
    this.wantView = 0; yield 1.5; say('Shake your phones to wake up your dinosaur!'); yield* this.shakeUntilFull('SHAKE to get going!', this.def.icon);
    this.want = F ? 22 : 17; this.doRoar(); hud.callout('GO GO GO!', '', 1.6); say('Go go go!'); yield 2;
    hud.goal('🥚', 'Grab the golden eggs!'); hud.callout('DINO VALLEY', 'Grab golden eggs and feed the babies!'); say('Steer to grab the golden eggs, and toss fruit to the hungry babies!'); this.spawn = true; yield 5; hud.callout(F ? 'FLICK TO TWIRL!' : 'FLICK TO HOP!', F ? 'Driver, flick your phone!' : 'Hop up for the high eggs!', 2.4); say(F ? 'Flick your phone to do a twirl!' : 'Flick your phone to hop! Get the high eggs!'); yield 9;
    yield* this.event('duck'); yield 7; yield* this.event('jump'); yield 4;
    this.lava = .4; sfx('rumble'); this.jolt(.8); hud.callout('RUMBLE…', 'What was that?', 2); say('Uh oh! Did you feel that? The volcano is waking up!'); yield 2; this.bombing = 1; hud.callout('ROCKS!', 'Steer away from the red circles!', 2.2); say('Rocks are falling! Steer away from the red circles!'); yield 8; this.bombing = 0; this.hp = 5; hud.goal('🥚', 'Grab the golden eggs!'); yield 1.5;
    yield* this.event('roar'); yield 8; yield* this.event('jump'); yield 6; yield* this.event('duck'); yield 7;
    hud.callout('THE VOLCANO!', 'It is erupting! RUN!', 3); say('Oh no! The volcano is erupting! Run!'); sfx('bigboom'); sfx('rumble'); this.jolt(1.2); this.lava = 1; this.want = F ? 30 : 25; hud.flash('#ff6a2b', .8); this.#blast(); this.doRoar(); yield 1.1; sfx('bigboom'); this.jolt(1); this.#blast(); yield 2.2;
    this.#flood(); this.hp = 5; this.chase = true; this.gap = 24; this.hero = 'back'; this.heroT = 3; hud.callout(F ? 'FIRE BEHIND US!' : 'LAVA BEHIND US!', 'Go go go!', 2.6); say(F ? 'A cloud of fire is chasing us! Fly! Fly!' : 'Lava is coming up behind us! Run! Run!'); sfx('rumble'); yield 4; this.bombing = 1; yield 11;
    yield* this.event('jump', true); yield 5; yield* this.event('roar'); yield 6; yield* this.event('duck'); yield 4;
    this.lava = 0; this.bombing = 0; this.chase = false; hud.danger(0); this.spawn = false; hud.callout('SAFE!', 'We made it to the nest!'); say('Phew! That was close! We made it to the dinosaur nest!'); hud.goal('💛', 'Home to the nest'); this.want = 10; this.#nest(); yield () => this.z < this.nestZ + 24; this.want = 0; this.wantView = 1; this.finale = true; yield 2.2;
    say('The eggs are hatching! Hello, little dinosaurs!'); for (const e of this.nestEggs) { sfx('chirp'); this.fx.burst(worldPos(e.egg), ['#ffd447', '#fff'], 24, { speed: 6, size: .22, gravity: 9, up: 4 }); e.egg.visible = false; e.baby.visible = true; yield .6; }
    this.doRoar(); sfx('win'); hud.callout('DINO HEROES!', `${this.eggs} eggs saved · ${this.fed} babies fed`, 5); for (const p of this.players) this.star(p, 5); yield 6.5;
    this.ctx.finish(this.def.icon, 'Dino ride complete!');
  }
  /** Something is in the way: everyone does the move together. */
  *event(kind, big) {
    const { say, sfx } = this.ctx, F = this.fly, L = { duck: F ? ['DIVE DOWN!', '⬇️', 'Dive! Everybody down low!'] : ['DUCK!', '⬇️', 'Duck! Everybody down low!'], jump: F ? ['SWOOP UP!', '⬆️', 'Swoop up! Everybody jump!'] : ['JUMP!', '⬆️', big ? 'Lava river! Everybody jump!' : 'Jump! Everybody jump!'], roar: [F ? 'SCREECH and SHAKE!' : 'ROAR and SHAKE!', this.def.icon, 'A rock wall! Roar as loud as you can!'] }[kind];
    const z = this.z - 74; this.land.clear(z, 13); const o = this.obst = { kind, z, g: group(this.scene, [cx(z), 0, z]) }; o.g.rotation.y = Math.atan(-slope(z)); const g = o.g; this.babies = this.babies.filter(b => { if (Math.abs(b.at.z - z) < 14) { this.scene.remove(b.obj); return false; } return true; });
    if (kind === 'duck') { const y = F ? 15 : 14.4; g.add(build([log([-15, -2, 0], [-12.5, 21, -1], 1.9, 1.3), log([15.5, -2, 0], [13, 22, .6], 2, 1.4), log([-19, y - 1.2, .4], [20, y + 1.2, -.3], 1.35, 1.0), log([-6, y - .2, 0], [-9, y + 5, 1], .5, .16), log([5, y + .4, 0], [8, y + 4.6, -1.4], .45, .12)], { mat: this.bark })); for (let i = 0; i < 26; i++) { const p = model.fern_02[i % 4], m = new THREE.Mesh(p.geometry, p.mat), x = rand(-13, 13), dn = i % 3; m.position.set(x, y + x * .06 + (dn ? -.7 : .9), rand(-.8, .8)); m.rotation.set(dn ? Math.PI : 0, rand(6), rand(-.4, .4)); m.scale.setScalar(rand(1.6, 3)); m.castShadow = true; g.add(m); } }
    if (kind === 'jump') { const w = big ? 13 : 7.5, q = new THREE.PlaneGeometry(80, w, 60, 8).rotateX(-Math.PI / 2), river = new THREE.Mesh(q, big ? this.lavaM : this.waterM); river.position.y = .16; river.receiveShadow = !big; g.add(river); for (let i = 0; i < 44; i++) { const m = boulder(rand(1.1, 2.9)), sd = i % 2 ? 1 : -1; m.position.set(-30 + (i >> 1) * 2.8 + rand(-.8, .8), rand(0, .3), sd * (w / 2 + rand(-.3, .8))); g.add(m); } if (F) for (let i = 0; i < 9; i++) { const m = boulder(rand(6, 8)); m.scale.y *= rand(1.4, 2); m.rotation.set(0, rand(6), rand(-.2, .2)); m.position.set(-18 + i * 4.5, 3, rand(-1, 1)); g.add(m); } if (big) { for (const x of [-9, 9]) { const l = new THREE.PointLight('#ff5a1a', 500, 40); l.position.set(x, 3, 0); g.add(l); } const h = glow('#ff5a1a', 34); h.position.y = 2; h.material.opacity = .4; g.add(h); o.hot = w; } }
    if (kind === 'roar') { o.rocks = []; for (let y = 0; y < (F ? 6 : 4); y++) for (let i = -5; i <= 5; i++) { const m = boulder(rand(4, 5.2)); m.position.set(i * 2.7 + (y % 2) * 1.2, 1.3 + y * 2.6, rand(-.7, .7)); g.add(m); m.userData.at = m.position.clone(); o.rocks.push(m); } }
    say(L[2]); sfx('count'); this.oomph = 0; this.ask(kind === 'roar' ? 'roar' : kind, L[0], L[1]); if (kind === 'roar') this.roarE = 0;
    const at = kind === 'roar' ? 26 : kind === 'jump' ? (big ? 15 : 11) : 12, sp0 = this.want; this.want = sp0 * .85; let last = this.t;
    yield () => { if (kind === 'roar') { const dt = this.t - last; last = this.t; for (const p of this.players) if (p.energy > .4) { this.roarE += dt; this.didMove(p); } } return this.z - z < at; };
    const ok = this.did.size > 0; this.prompt = null; this.want = sp0;
    if (kind === 'jump') { this.jump = 1; this.jumpH = (big ? 7.5 : 5.5) * (.9 + (this.oomph || .4) * .3); sfx('whoosh'); if (big) { this.hero = 'side'; this.slowmo(2.6, .5); } }
    if (kind === 'duck') { this.duck = 1; sfx('whoosh'); }
    if (kind === 'roar') { this.doRoar(); yield .35; this.#smash(o); }
    else yield () => this.z < z - 2;
    if (ok || !this.players.length) { for (const p of this.did) this.star(p, 3); hud.callout(kind === 'jump' && this.oomph > .85 ? 'MEGA JUMP!' : pick(['AWESOME!', 'WOOHOO!', 'SUPER!', 'NICE ONE!']), '+3 ⭐', 1.3); sfx('ring'); }
    else { hud.callout('BONK!', 'Get ready for the next one!', 1.5); sfx('oops'); this.jolt(.7); this.fx.burst(this.d.root.position.clone().add(V(0, 9, -5)), ['#5c6b34', '#7d8a4a', '#8a7a5a'], 14, { kind: 'smoke', speed: 7, size: 2, life: 1 }); }
    const old = o; this.obst = null; this.trash = this.trash || []; this.trash.push(old);
  }
  #smash(o) { this.ctx.sfx('boom'); this.jolt(.8); o.fly = o.rocks.map(r => ({ r, v: V(r.position.x * rand(1.5, 3), rand(8, 20), rand(-26, -8)) })); for (let i = 0; i < 5; i++) this.fx.dust(V(o.g.position.x + i * 6 - 12, 4 + (i % 2) * 3, o.z), 5); }
  /** The top of the volcano goes up. */
  #blast() { const c = this.land.volcano.position.clone().add(V(0, 122, 0)); this.fx.burst(c, ['#ffd27a', '#ff7a22', '#ff4a10'], 90, { speed: 75, size: 6, life: 3.4, up: 55, gravity: 30 }); this.fx.burst(c, ['#ffb14a', '#ff5a10'], 8, { speed: 12, size: 60, life: 1, grow: 1 }); this.fx.burst(c, ['#2c2422', '#4a3a34'], 10, { kind: 'smoke', speed: 26, size: 44, life: 5, up: 24, grow: 2 }); }
  /** A tide of lava that rolls along behind everyone. */
  #flood() {
    const g = this.flood = group(this.scene), M = this.lavaM, q = new THREE.PlaneGeometry(130, 150, 40, 40).rotateX(-Math.PI / 2), a = q.attributes.position; for (let i = 0; i < a.count; i++) { const z = a.getZ(i) + 75, x = a.getX(i); a.setXYZ(i, x, 2.6 * (1 - Math.exp(-z * .35)) + Math.sin(x * .5 + z * .3) * .35, z); } q.computeVertexNormals(); g.add(new THREE.Mesh(q, M));
    this.lumps = Array.from({ length: 16 }, (_, i) => { const m = new THREE.Mesh(geo.sphere(rand(1.6, 3), 24, 16), M); m.position.set((i - 7.5) * 2.6 + rand(-.6, .6), 1, rand(-.5, 2)); g.add(m); return m; }); for (const x of [-10, 8]) { const l = new THREE.PointLight('#ff5a1a', 900, 60); l.position.set(x, 6, -2); g.add(l); } const h = glow('#ff5a1a', 46); h.position.set(0, 5, 3); h.material.opacity = .45; g.add(h);
  }
  /** A knock. It hurts, it slows everyone down, and after five of them the dinosaur needs a cheer. */
  hurt(text, sub, color = '#ff6a1f') {
    if (this.t < this.safe || this.help || this.hero || !this.players.length) return false; this.safe = this.t + 1.8; this.hp--; this.stun = .9; this.jolt(1); hud.flash(color, .5); this.ctx.sfx('thud'); this.ctx.sfx('oops'); hud.callout(text, sub, 1.2); for (const p of this.players) this.ctx.fx(p, 'bump');
    const at = this.d.root.position.clone().add(V(0, this.fly ? 1 : 6, -5)); this.fx.burst(at, ['#ff8a2b', '#ffd27a'], 30, { speed: 11, size: .3, gravity: 9, drift: [0, 3, -this.speed] }); this.fx.burst(at, ['#2a2422', '#4a3a34'], 8, { kind: 'smoke', speed: 5, size: 2.4, life: 1.1, drift: [0, 2, -this.speed] });
    if (this.hp <= 0) { this.ctx.say(`${this.def.name} is tired! Shake your phones to help!`); this.rescue(`SHAKE to help ${this.def.name} up!`, '💖', () => { this.hp = 5; this.dash = 2.2; this.gap = Math.max(this.gap, 24); this.doRoar(); hud.callout('BACK ON OUR FEET!', '', 1.4); }); } return true;
  }
  /** Falling rocks, the tide behind, and how worried to be. */
  #peril(dt, y) {
    if (this.bombing && !this.obst && !this.prompt && this.hero !== 'back' && (this.bombT = (this.bombT || 0) - dt) < 0) {
      this.bombT = this.ctx.gentle ? 1.9 : 1.05; this.bombN = (this.bombN || 0) + 1; const z = this.z - this.speed * 2.15, off = this.bombN % 2 ? clamp(this.off + rand(-1, 1), -6, 6) : rand(-6, 6), at = V(cx(z) + off, .8, z), b = scan('namaqualand_boulder_04', 3.4); b.material = this.bombMat ||= lavaMat(.5); b.add(glow('#ff5a1a', 5));
      const mk = group(this.scene, [at.x, .5, z]), M = o => new THREE.MeshBasicMaterial({ color: '#ff2a12', transparent: true, opacity: o, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, fog: false }), disc = new THREE.Mesh(this.markG ||= new THREE.CircleGeometry(2.9, 40).rotateX(-Math.PI / 2), M(.28)), ring = new THREE.Mesh(this.ringG ||= new THREE.RingGeometry(2.7, 3.1, 48).rotateX(-Math.PI / 2), M(.95)); mk.add(disc, ring); this.marks.push({ mk, ring, t: 1.35, off, z });
      this.shots.fire(b, V(at.x + rand(-26, 26), 70, z - 46), at, { time: 1.35, trail: q => { this.fx.burst(q, ['#ff8a2b', '#ff5a10'], 1, { speed: 1.2, size: 1.6, life: .45, grow: .4, alpha: .45 }); if (Math.random() < .6) this.fx.burst(q, ['#2a2422', '#3d3430'], 1, { kind: 'smoke', speed: 1, size: 3, life: 1.6, alpha: .6 }); }, done: at => {
        this.ctx.sfx('boom'); this.jolt(clamp(1 - Math.abs(this.z - z) / 60) * .6); this.fx.explode(at, 3.6); this.fx.dust(at, 4.5); this.fx.burst(at, ['#ff8a2b', '#6d655c'], 24, { speed: 15, size: .4, life: 1.2, up: 9, gravity: 22 }); const h = group(this.scene, [at.x, .3, at.z], new THREE.Mesh(this.puddle ||= geo.sphere(2.5, 32, 12).scale(1, .12, 1), this.bombMat), glow('#ff5a1a', 6)); this.bombs.push({ h, off, z }); } });
    }
    this.marks = this.marks.filter(m => { m.t -= dt; m.ring.scale.setScalar(1 + Math.max(0, m.t) * 1.1); m.mk.visible = m.t > .4 || Math.sin(this.t * 40) > 0; if (m.t > 0) return true; this.scene.remove(m.mk); return false; });
    this.bombs = this.bombs.filter(b => {
      if (this.fly && b.z < this.z + 6 && this.z - b.z < 60) this.fx.burst(V(b.h.position.x, 1, b.z), ['#ff8a2b', '#ff5a10', '#ffd27a'], 2, { speed: 2, size: 2, life: .8, up: 21, grow: .5 }); // flyers meet a fountain of fire instead
      if (this.z - b.z < 2 && !b.hit) { b.hit = true; const d = Math.abs(b.off - this.off), over = this.jump > 0 || this.spin > 0; if (d < 2.7 && !over) this.hurt(this.fly ? 'SINGED!' : 'HOT FEET!', 'Ouch ouch ouch!'); else if (d < 4.6 && !this.hero) { hud.callout(over && d < 2.7 ? 'RIGHT OVER IT!' : 'CLOSE ONE!', '+1 ⭐', .8); this.ctx.sfx('whoosh'); for (const p of this.drivers) this.star(p, 1); } }
      if (b.z > this.z + 15) { this.scene.remove(b.h); return false; } return true;
    });
    if (this.bombing && !this.chase) hud.goal('☄️', `Dodge the rocks!   ${'❤️'.repeat(Math.max(0, this.hp))}${'🤍'.repeat(5 - Math.max(0, this.hp))}`);
    // The tide creeps closer. Running fast, shaking and not getting hit all keep it away.
    if (this.chase) {
      const n = Math.max(1, this.players.length), push = this.players.reduce((a, p) => a + p.energy, 0) / n; if (!this.hero) this.gap += dt * ((this.speed / this.want - 1) * 13 + push * 7 - (this.ctx.gentle ? .9 : 1.6) + (this.prompt ? 2 : 0) + (this.gap < 9 ? .5 : 0)); this.gap = Math.min(34, this.gap);
      const near = clamp((20 - this.gap) / 14), F = this.flood; hud.danger(this.hero ? 0 : near * (.65 + Math.sin(this.t * 7) * .2), '#ff5a10'); hud.goal('🌋', `${this.fly ? 'Outfly the fire!' : 'Outrun the lava!'}   ${'❤️'.repeat(Math.max(0, this.hp))}${'🤍'.repeat(5 - Math.max(0, this.hp))}`, clamp((this.gap - 3) / 27), near > .5 ? '#ff4a2a' : '#ffb52e');
      if (near > .3) { this.shake = Math.max(this.shake, near * .3); if (Math.random() < dt * near * 26) this.fx.burst(this.camera.position.clone().add(V(rand(-9, 9), rand(-4, 1), rand(-3, -9))), ['#ff8a2b', '#ffd27a'], 1, { speed: 2, size: .14, life: 1.1, up: 4, drift: [0, 0, -this.speed - 5] }); if (this.t > (this.warnAt || 0)) { this.warnAt = this.t + 7; this.ctx.sfx('rumble'); if (near > .5 && !this.prompt) { hud.callout('TOO CLOSE!', 'Shake to go faster!', 1.4); this.ctx.say('It is right behind us! Shake to go faster!'); } } }
      if (this.gap < 3.5) { this.gap = 15; this.dash = 1.6; this.safe = 0; this.ctx.sfx('sizzle'); this.hurt('HOT TAIL!', 'YOWCH! Super speed!'); this.stun = 0; }
      F.position.set(cx(this.z + this.gap), 0, this.z + this.gap); this.lumps.forEach((m, i) => { m.rotation.x -= dt * 4; m.position.y = 1 + Math.sin(this.t * 3 + i * 1.7) * .7; m.position.z = Math.sin(this.t * 1.7 + i * 2.3) * 1.1 + .6; });
      if (this.hero === 'back') { const p = V(F.position.x + rand(-18, 18), this.fly ? rand(3, 16) : 3, F.position.z + rand(0, 5)); this.fx.burst(p, ['#ff7a22', '#ff4a10', '#ffb347'], 1, { speed: 3, size: this.fly ? 9 : 5, life: .7, up: 5, grow: .8, drift: [0, 0, -this.speed] }); this.fx.burst(p.add(V(0, 5, 3)), ['#2c2422', '#4a3630'], 1, { kind: 'smoke', speed: 3, size: 10, life: 1.6, up: 7, drift: [0, 0, -this.speed * .9] }); this.fx.burst(p, ['#ffb347', '#ff6a1a'], 2, { speed: 9, size: .4, life: 1.2, up: 10, gravity: 14, drift: [0, 0, -this.speed] }); }
    } else if (this.flood) { this.flood.position.y -= dt * 2; if (this.flood.position.z > this.z + 70) { this.scene.remove(this.flood); this.flood = null; } }
  }
  doRoar() { this.roar = 1; this.ctx.sfx(this.fly ? 'screech' : this.ctx.choice === 'bronto' ? 'grumble' : 'bigroar'); this.jolt(.4); }
  #nest() {
    const z = this.nestZ = this.z - 110; for (const k of ['items', 'babies']) this[k] = this[k].filter(o => { if (Math.abs((o.z ?? o.at.z) - z) > 20) return true; this.scene.remove(o.obj); return false; }); const x = cx(z), n = group(this.scene, [x, this.fly ? 0 : 0, z]);
    this.land.clear(z, 16); n.add(build(Array.from({ length: 190 }, (_, i) => { const a = rand(6.283), h = rand(0, 1.7), r = 5.1 + h * .45 + rand(-.45, .45), l = rand(.3, .62), q = log([Math.cos(a) * r, h + rand(-.15, .15), Math.sin(a) * r], [Math.cos(a + l) * r * rand(.96, 1.08), h + rand(-.35, .5), Math.sin(a + l) * r], rand(.08, .2), rand(.03, .09)); q.g = geo.cyl(q.g.parameters.radiusTop, q.g.parameters.radiusBottom, q.g.parameters.height, 8); q.color = pick(['#c9b8a0', '#a8937a', '#e0d0b8']); return q; }), { mat: this.bark })); for (let i = 0; i < 24; i++) { const p = model.fern_02[i % 4], m = new THREE.Mesh(p.geometry, p.mat), a = i * .262; m.position.set(Math.cos(a) * rand(1, 4.4), .15, Math.sin(a) * rand(1, 4.4)); m.scale.set(2.4, .7, 2.4); m.rotation.y = a * 3; m.receiveShadow = true; n.add(m); }
    this.nestEggs = [[-2.6, .5], [0, -1.4], [2.6, .5], [-1.1, 2.2], [1.4, 2.3]].map(([ex, ez], i) => { const e = egg(i); e.scale.setScalar(1.6); e.position.set(ex, 1.6, ez); const b = babyDino(HIDES[i]); b.position.set(ex, .6, ez); b.rotation.y = .45 + rand(-.3, .3); b.scale.setScalar(1.15); b.visible = false; n.add(e, b); return { egg: e, baby: b }; });
  }
  #feed(p, b, at) {
    b.dead = true; this.fed++; b.obj.remove(b.want); b.want = heart(.75); b.want.position.y = 3.9; b.obj.add(b.want); this.ctx.sfx('chirp'); this.star(p, 2, at); this.ctx.fx(p, 'hit'); this.fx.burst(at.clone().add(V(0, 2, 0)), ['#ff6a8a', '#ffd48a'], 22, { speed: 7, size: .28, up: 4, gravity: 7 });
  }
  get hungry() { return this.babies.map(b => b.aim ||= { obj: b.mark, b }).filter(t => !t.b.dead && this.z - t.b.at.z > 5 && this.z - t.b.at.z < 85); }
  /** Throw a piece of fruit. A mighty swing bounces on to a second baby. */
  #toss(p, k = .5, swung) {
    const cam = this.camera, h = p.fruit, aim = aimAt(cam, p.ax, p.ay, this.hungry, swung ? .34 : .2); this.ctx.sfx('toss'); const obj = h?.obj || fruit(), from = h ? worldPos(obj) : cam.localToWorld(V(0, -1.6, -4)); if (h) { cam.remove(obj); obj.scale.setScalar(h.size); p.fruit = null; p.fruitAt = this.t + .22; }
    this.shots.fire(obj, from, aim ? () => worldPos(aim.obj) : rayPoint(cam, p.ax, p.ay, 30 + k * 25), { time: .56 - k * .22, arc: (aim ? 2.2 : 1) * (.6 + k * .7), curve: 0, spin: 9, done: at => {
      if (!aim || aim.b.dead) { this.fx.burst(at, ['#b5402f', '#7f9a3c'], 6, { kind: 'smoke', speed: 3, size: .6, life: .5 }); return; }
      this.#feed(p, aim.b, at); const next = swung && k > .7 && this.hungry.filter(t => t.b.at.z < this.z - 9).sort((a, b) => a.b.at.distanceTo(at) - b.b.at.distanceTo(at))[0];
      if (next) this.shots.fire(fruit(), at, () => worldPos(next.obj), { time: .5, arc: 4, spin: 9, done: q => { if (next.b.dead) return; this.#feed(p, next.b, q); hud.pop(cam, q.clone().add(V(0, 3, 0)), 'DOUBLE!', '#ffe14d'); this.ctx.sfx('star'); } });
    } });
  }
  update(dt) {
    const dr = this.drivers; let sx = 0, sy = 0;
    if (dr.length) { for (const p of dr) { sx += p.steer; sy += p.climb; } sx /= dr.length; sy /= dr.length; }
    else { const it = this.items.find(i => i.z < this.z - 3); sx = clamp(((it ? it.off : 0) - this.off) / 3, -1, 1); sy = it ? clamp((it.y - this.alt - 1) / 3, -1, 1) : 0; const bad = [...this.marks, ...this.bombs].find(b => b.z < this.z - 1 && b.z > this.z - 48 && Math.abs(b.off - this.off) < 3.6); if (bad) sx = bad.off > 2.5 ? -1 : bad.off < -2.5 ? 1 : this.off < bad.off ? -1 : 1; }
    const fast = dr.some(p => p.fire) && this.feeders.length && !this.obst && this.want > 5 ? 1.4 : 1;
    this.stun = Math.max(0, this.stun - dt); this.dash = Math.max(0, this.dash - dt); this.speed = damp(this.speed, this.want * (this.stun ? .45 : this.dash ? 1.45 : this.help ? .7 : fast), this.stun || this.dash ? 5 : 1.8, dt); const run = clamp(this.speed / 15); this.z -= this.speed * dt;
    this.vx = damp(this.vx, sx * 12 * run, 5, dt); this.off = clamp(this.off + this.vx * dt, -TRAIL, TRAIL); if (Math.abs(this.off) >= TRAIL) this.vx = 0;
    let y = 0;
    if (this.fly) { this.vy = damp(this.vy, sy * 9, 4, dt); this.alt = clamp(this.alt + this.vy * dt, 5, 14); y = this.alt; }
    if (this.jump > 0) { this.jump -= dt / (this.jumpH > 6 ? 1.35 : 1.1); const k = 1 - Math.max(0, this.jump); y += Math.sin(k * Math.PI) * this.jumpH; if (this.jump <= 0 && !this.fly) { this.jolt(.7); this.ctx.sfx('thud'); this.fx.dust(this.d.root.position.clone().add(V(0, .6, 0)), 5); } }
    if (this.duck > 0) { this.duck -= dt / 1.5; const k = Math.sin(clamp(1 - this.duck) * Math.PI); y -= k * (this.fly ? Math.max(0, this.alt - 5) : 3.1); this.duckK = k; } else this.duckK = 0;
    // Getting ready: the dinosaur crouches with you before a jump, and sinks as you lower your phone.
    const ready = this.prompt && this.did?.size ? 1 : 0, low = this.prompt?.g === 'duck' ? Math.max(ready * .7, ...dr.map(p => -p.climb)) : this.prompt?.g === 'jump' ? ready : 0; this.prep = damp(this.prep || 0, low, 8, dt); if (!this.fly) y -= this.prep * 1.1; else if (this.prompt?.g === 'duck') y -= this.prep * 1.6;
    const x = cx(this.z) + this.off, r = this.d.root; r.position.set(x, y, this.z); r.rotation.set(this.fly ? this.vy * .03 : 0, Math.atan(-slope(this.z)) - this.vx * .025, -this.vx * (this.fly ? .05 : .012), 'YXZ');
    if (this.duckK && !this.fly) r.scale.set(1, 1 - this.duckK * .12, 1); else r.scale.set(1, 1, 1);
    this.phase += dt * lerp(.25, this.fly ? 1.1 : this.d.stride * .75, run); this.roar = Math.max(0, this.roar - dt * .7); this.d.pose(this.phase, run, Math.sin(this.roar * Math.PI)); this.d.head.rotation.y -= this.vx * .03; this.d.head.rotation.z -= this.vx * .012;
    if (!this.fly && run > .3 && this.jump <= 0) { const st = Math.floor(this.phase * (this.d.seat[0][1] > 9 ? 6 : 9) / Math.PI); if (st !== this.lastStep) { this.lastStep = st; this.ctx.sfx('step'); if (st % 2) this.fx.dust(this.d.root.position.clone().add(V((st & 2 ? 1 : -1) * 1.3, .3, 1)), 1.7); this.shake = Math.max(this.shake, .16); } }

    // Riding view blends with an outside view for the opening and ending.
    this.view = damp(this.view, this.wantView, 2.2, dt); const cam = this.camera, c = this.d.cam; r.updateMatrixWorld();
    const p1 = r.localToWorld(V(...c.p)), l1 = r.localToWorld(V(...c.look)); if (!this.fly) p1.y += Math.abs(Math.sin(this.phase * 9)) * .12 * run; p1.y -= this.duckK * 1.2;
    this.spin = Math.max(0, (this.spin || 0) - dt / 1.1); if (this.spin) { const e = 1 - this.spin; r.rotation.z -= e * e * (3 - 2 * e) * Math.PI * 2 * this.spinDir; } if (this.hero === 'side' && this.jump <= 0 || this.hero === 'back' && (this.heroT -= dt) < 0) { this.hero = false; this.safe = this.t + 1; }
    const a = this.t * .28 + .5, p2 = r.position.clone().add(V(Math.cos(a) * 14 - 2, this.fly ? 4 : 8, -13 - Math.sin(a) * 4).multiplyScalar(this.ctx.choice === 'bronto' ? 1.75 : 1)), l2 = r.position.clone().add(V(0, this.fly ? 0 : this.ctx.choice === 'bronto' ? 9 : 5.5, 0)); if (this.finale) { const f = this.fin = Math.min(1, (this.fin || 0) + dt * .5), e = f * f * (3 - 2 * f), sd = Math.sin(this.t * .3) * 2, big = this.ctx.choice === 'bronto' ? 1.35 : 1; p2.lerp(V(cx(this.nestZ) - 9 - sd, 7.5 * big, this.nestZ - 13 * big), e); l2.lerp(V(lerp(cx(this.nestZ), x, .3), 3.2 * big, this.nestZ + 5), e); } const k = this.view * this.view * (3 - 2 * this.view);
    cam.position.lerpVectors(p1, p2, k); cam.up.set(0, 1, 0); cam.lookAt(l1.lerp(l2, k)); cam.rotateZ(-this.vx * .006 * (1 - k)); this.shakeCam(.45);
    if (this.hero === 'back') { const b = this.ctx.choice === 'bronto' ? 1.5 : 1, pz = this.z - 14 * b, px = cx(pz) + this.off * .6 + 4.5; cam.position.set(px, Math.max(height(px, pz) + 1.4, this.fly ? this.alt + .5 : 2.8 * b), pz); cam.up.set(0, 1, 0); cam.lookAt(r.position.x, (this.fly ? y : 5.2 * b), this.z + 2); cam.position.x += rand(-.07, .07); cam.position.y += rand(-.07, .07); }
    if (this.hero === 'side') { const big = this.ctx.choice === 'bronto' ? 1.45 : 1, px = cx(this.z) + 13 * big, pz = this.z - 9 * big; cam.position.set(px, Math.max(height(px, pz) + 1.6, (this.fly ? this.alt : 3.4) * big), pz); cam.up.set(0, 1, 0); cam.lookAt(r.position.x, y * .75 + (this.fly ? 0 : 4.6 * big), this.z - 1.5); } cam.updateMatrixWorld();
    for (const p of this.players) if (p.rider) p.rider.material.opacity = this.hero ? 1 : clamp(k * 3 - .6);
    if (this.obst?.kind === 'roar' && this.obst.rocks && !this.obst.fly) { const e = this.prompt ? Math.max(0, ...this.players.map(p => p.energy)) : 0; for (const m of this.obst.rocks) m.position.copy(m.userData.at).add(tremble.set(rand(-e, e), rand(-e, e), rand(-e, e)).multiplyScalar(.16)); }

    this.land.update(dt, r.position, this.fx, this.lava); if (this.view < .02 !== this.near) this.near = this.view < .02;
    for (const o of [this.obst, ...(this.trash || [])]) if (o?.hot && Math.random() < dt * 22) { const p = V(o.g.position.x + rand(-14, 14), .5, o.z + rand(-o.hot, o.hot) * .45); this.fx.burst(p, ['#ff7a22', '#ffb347'], 2, { speed: 3, size: .22, life: 1.4, up: 6 }); if (Math.random() < .3) this.fx.burst(p, ['#2a2422', '#443a36'], 1, { kind: 'smoke', speed: 1, size: 3, life: 2.4, up: 4, alpha: .4 }); }
    this.trash = this.trash?.filter(o => { if (o.fly) for (const f of o.fly) { f.v.y -= 26 * dt; f.r.position.addScaledVector(f.v, dt); f.r.rotation.x += dt * 5; } if (o.z > this.z + 25) { this.scene.remove(o.g); return false; } return true; });
    if (this.obst?.fly) for (const f of this.obst.fly) { f.v.y -= 26 * dt; f.r.position.addScaledVector(f.v, dt); }

    if (this.spawn && this.z - 95 < this.nextItem) { // a wave of eggs swinging across the trail
      const high = !this.fly && (this.wave = (this.wave || 0) + 1) % 3 === 1, n = high ? 4 : 5, o0 = rand(-5, 5), o1 = rand(-5, 5), y0 = rand(6, 12); for (let i = 0; i < n; i++) { const z = this.nextItem - i * (high ? 3.4 : 5), off = high ? o0 : lerp(o0, o1, i / (n - 1)); if (this.obst && Math.abs(z - this.obst.z) < 12) continue; const e = egg(), yy = this.fly ? y0 + Math.sin(i) * 1.2 : high ? [6.2, 7.4, 7.4, 6.2][i] : 2.3; e.scale.setScalar(1.35); const gl = glow('#ffb52e', 3.6); gl.material.opacity = .55; e.add(gl); e.position.set(cx(z) + off, yy, z); this.scene.add(e); this.items.push({ obj: e, z, off, y: yy, high }); } this.nextItem -= 48;
    }
    this.items = this.items.filter(i => {
      i.obj.rotation.y += dt * 2.5; i.obj.position.y = i.y + Math.sin(this.t * 3 + i.z) * .25; const near = this.z - i.z;
      if (near < 4) { const hit = Math.abs(i.off - this.off) < (this.ctx.gentle ? 4.2 : 3) && (this.fly ? Math.abs(i.y - y) < 3.8 : !i.high || y > (this.ctx.gentle ? .7 : 1.8)); if (hit) { this.eggs++; this.ctx.sfx('star'); this.fx.burst(i.obj.position, ['#ffb52e', '#ffe6a0'], 26, { speed: 7, size: .22, drift: [0, 5, -this.speed] }); const who = dr.length ? dr : this.players; for (const p of who) { this.star(p, 1, i.obj.position); this.ctx.fx(p, 'star'); } } if (hit || near < -4) { this.scene.remove(i.obj); return false; } } return true;
    });
    if (this.spawn && this.z - 120 < this.nextBaby) {
      const z = this.nextBaby, side = pick([-1, 1]), bx = cx(z) + side * rand(10, 14); if (!this.obst || Math.abs(z - this.obst.z) > 14) { const b = babyDino(pick(HIDES)); b.scale.setScalar(1.7); b.position.set(bx, height(bx, z), z); b.rotation.y = Math.PI + side * -.5; const w = scan('food_apple_01', .85); w.position.y = 3.9; const wg = glow('#fff2c0', 2.6); wg.material.opacity = .35; w.add(wg); b.add(w); const mark = group(b, [0, 1.6, 0]); this.scene.add(b); this.babies.push({ obj: b, mark, want: w, at: b.position.clone(), ph: rand(6) }); } this.nextBaby -= 17;
    }
    this.babies = this.babies.filter(b => { b.obj.userData.live(this.t, b.dead ? 0 : 1); b.obj.userData.fur.visible = Math.abs(this.z - b.at.z) < 42; b.want.rotation.y += dt * 2; b.want.position.y = 3.9 + Math.sin(this.t * 3 + b.ph) * .15; b.obj.position.y = b.at.y + Math.abs(Math.sin(this.t * (b.dead ? 9 : 4) + b.ph)) * (b.dead ? 1.8 : .5); if (b.at.z > this.z + 12) { this.scene.remove(b.obj); return false; } return true; });
    if (this.nestEggs) for (const [i, e] of this.nestEggs.entries()) { e.baby.userData.live(this.t); e.baby.userData.fur.visible = Math.abs(this.z - this.nestZ) < 42; e.baby.position.y = .6 + Math.abs(Math.sin(this.t * 5 + i)) * 1.1; e.egg.rotation.z = Math.sin(this.t * 12 + i) * .12; }
    this.#peril(dt, y);

    if (!dr.length && this.items.some(i => i.high && this.z - i.z > 0 && this.z - i.z < 5)) this.hop(.6);
    if (this.held) for (const [p, o] of this.held) if (!this.players.includes(p)) { cam.remove(o); p.fruit = null; this.held.delete(p); }
    const ft = this.feeders, throwers = ft.length ? ft : dr, targets = this.hungry;
    for (const p of this.players) {
      if (!throwers.includes(p) || this.view > .4 || !this.spawn || this.hero) { hud.cross(p, false); if (p.fruit) p.fruit.obj.visible = false; continue; }
      if (!ft.length || p.little) this.autoAim(p, targets[0] && worldPos(targets[0].obj), dt);
      const t = aimAt(cam, p.ax, p.ay, targets, .2); hud.cross(p, true, !!t);
      // A piece of fruit in the hand, moving with the phone.
      const n = throwers.length, lane = n > 1 ? (throwers.indexOf(p) - (n - 1) / 2) * 2.7 : p.lefty ? -1.7 : 1.7; if (!p.fruit && this.t > (p.fruitAt || 0)) { const o = fruit(); p.fruit = { obj: o, size: o.scale.x, k: 0 }; (this.held ||= new Map()).set(p, o); cam.add(o); } if (p.fruit) { const F = p.fruit, h = p.hand; F.k = Math.min(1, F.k + dt * 6); F.obj.visible = true; F.obj.scale.setScalar(F.size * F.k); F.obj.position.set(lane + h.x * 1.2, -2.15 + h.y * 1.15, -4.6 - h.z * .7); F.obj.rotation.set(-h.y, h.x, 0); }
      const cd = (this.cool.get(p) || 0) - dt; this.cool.set(p, cd);
      if (p.fire && cd <= 0) {
        this.cool.set(p, .32); this.#toss(p, .5);
      }
    }
  }
}
