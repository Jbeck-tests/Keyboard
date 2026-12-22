import { THREE, V, Mission, geo, part, limb, build, group, glow, emoji, sky, sunlight, aimAt, rayPoint, worldPos, clamp, damp, lerp, rand, pick, hud } from './kit.js';
import { DINOS, babyDino, egg } from './models.js';

const TRAIL = 7, LEN = 60, WIDE = 150;
const cx = z => Math.sin(z * .011) * 24 + Math.sin(z * .027 + 1) * 6; // the winding trail
const slope = z => (cx(z - 1) - cx(z + 1)) / 2;
const FRUIT = ['🍉', '🍎', '🍌', '🍍', '🥕'];
const height = (x, z) => { const d = Math.abs(x - cx(z)), k = clamp((d - 10) / 34); return k * k * (3 - 2 * k) * (13 + Math.sin(x * .09 + z * .05) * 5 + Math.cos(z * .08 - x * .04) * 4) + (d > 9 ? Math.sin(x * .7) * Math.cos(z * .6) * .35 : 0); };

const PROPS = [
  () => { const b = rand(-1, 1), h = rand(7, 12), top = [b, h, 0]; return [limb([0, -1, 0], [b * .4, h * .5, 0], .62, .45, '#8a5a34'), limb([b * .4, h * .5, 0], top, .45, .32, '#9c6a3e'), ...Array.from({ length: 7 }, (_, i) => { const a = i * .9; return part(geo.cone(.95, 5, 4), i % 2 ? '#3fae52' : '#2f9147', [b + Math.cos(a) * 2, h - .1, Math.sin(a) * 2], [Math.sin(a) * 1.85, 0, -Math.cos(a) * 1.85], [1, 1, .4]); }), part(geo.ball(.4), '#7a4a24', [b + .4, h - .4, .2])]; },
  () => Array.from({ length: 7 }, (_, i) => { const a = i * .9 + rand(.3); return part(geo.cone(.6, 3.2, 4), pick(['#58c04f', '#3d9e47', '#7fd45c']), [Math.cos(a) * .9, .9, Math.sin(a) * .9], [Math.sin(a) * .95, 0, -Math.cos(a) * .95], [1, 1, .35]); }),
  () => { const r = rand(1, 2.6); return [part(geo.ball(r), pick(['#9b9186', '#8b8f98', '#a89a80']), [0, r * .4, 0], [rand(3), rand(3), 0], [1.2, .8, 1]), part(geo.ball(r * .5), '#8b8f98', [r, .2, .4])]; },
  () => { const h = rand(9, 15); return [limb([0, -1, 0], [0, h * .5, 0], .8, .5, '#74482c'), ...[0, 1, 2, 3].map(i => part(geo.cone(3.6 - i * .75, 4.2, 7), ['#1f7a4c', '#278a55', '#2f9a5f', '#3cae6c'][i], [0, h * .35 + i * 2.3, 0], [0, i, 0]))]; },
  () => [part(geo.cyl(.35, .5, 2.2, 7), '#fff0d8', [0, 1, 0]), part(geo.sphere(1.5, 12, 6), pick(['#ff5f7a', '#b86bff', '#ff9a3d']), [0, 2.1, 0], [0, 0, 0], [1, .65, 1]), ...[0, 1, 2, 3].map(i => part(geo.ball(.22), '#fff', [Math.cos(i * 1.6) * 1.1, 2.7, Math.sin(i * 1.6) * 1.1]))],
];

export class Dino extends Mission {
  static music = 'dino';
  constructor(ctx) {
    super(ctx); const s = this.scene;
    this.def = DINOS[ctx.choice] || DINOS.trex; this.d = this.def.make(); this.fly = !!this.d.fly; s.add(this.d.root);
    this.sky = sky(s, '#2f86dd', '#8fd4f5', '#ffe9bd'); s.fog = new THREE.Fog('#bfe3e6', 70, 250); this.sun = sunlight(s, { area: 55 });
    this.z = 0; this.off = 0; this.alt = this.fly ? 9 : 0; this.speed = 0; this.want = 0; this.vx = 0; this.vy = 0; this.jump = 0; this.duck = 0; this.roar = 0; this.phase = 0; this.view = 0; this.wantView = 0; this.items = []; this.babies = []; this.obst = null; this.eggs = 0; this.fed = 0; this.nextItem = -40; this.nextBaby = -50; this.spawn = false; this.cool = new Map(); this.lava = 0; this.bombs = [];
    this.players.forEach((p, i) => { const e = emoji(p.avatar, 1.7, p.color); e.position.set(...this.d.seat[i % 4]); this.d.root.add(e); p.rider = e; });
    this.#terrain(); this.#volcano();
  }
  #terrain() {
    const nx = 34, nz = 14; this.groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
    this.chunks = Array.from({ length: 6 }, (_, i) => { const g = new THREE.PlaneGeometry(WIDE, LEN, nx, nz).rotateX(-Math.PI / 2); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)); const m = new THREE.Mesh(g, this.groundMat); m.receiveShadow = true; m.frustumCulled = false; const c = { m, props: group(m), xs: Float32Array.from(g.attributes.position.array) }; this.scene.add(m); return c; });
    this.kinds = PROPS.flatMap(f => [build(f()), build(f()), build(f())]);
    this.chunks.forEach((c, i) => this.#fill(c, LEN / 2 - i * LEN));
  }
  #fill(c, z) {
    const p = c.m.geometry.attributes.position, col = c.m.geometry.attributes.color, k = new THREE.Color(), k2 = new THREE.Color(); c.z = z; const mid = cx(z); c.m.position.set(mid, 0, z);
    for (let i = 0; i < p.count; i++) {
      const lx = c.xs[i * 3], lz = c.xs[i * 3 + 2], wx = mid + lx, wz = z + lz, d = Math.abs(wx - cx(wz)); p.setY(i, height(wx, wz));
      const n = Math.sin(wx * .31) * Math.cos(wz * .27) * .5 + .5; k.set('#d9b27a').lerp(k2.set('#c99a60'), n); if (d > 7.5) k.set('#7ccb55').lerp(k2.set('#4fa648'), n); if (d > 30) k.lerp(k2.set('#3d8a55'), .6); col.setXYZ(i, k.r, k.g, k.b);
    }
    p.needsUpdate = col.needsUpdate = true; c.m.geometry.computeVertexNormals(); c.props.clear();
    for (let i = 0; i < 26; i++) { const wz = z + rand(-LEN / 2, LEN / 2), side = pick([-1, 1]), d = 11.5 + Math.random() ** 1.4 * 46, wx = cx(wz) + side * d, src = this.kinds[Math.random() * this.kinds.length | 0], m = new THREE.Mesh(src.geometry, src.material); m.castShadow = d < 30; m.position.set(wx - mid, height(wx, wz) - .2, wz - z); m.rotation.y = rand(6.3); m.scale.setScalar(rand(.75, 1.35)); c.props.add(m); }
  }
  #volcano() {
    const v = this.volcano = group(this.scene); const g = new THREE.CylinderGeometry(13, 75, 72, 14, 5, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i)) < 35) p.setX(i, p.getX(i) + Math.sin(i * 7) * 4);
    const m = build([part(g, '#6b4a5c', [0, 34, 0])], { shadow: false, mat: new THREE.MeshStandardMaterial({ vertexColors: true, fog: false }) }); v.add(m);
    this.lavaGlow = glow('#ff6a2b', 60); this.lavaGlow.position.y = 72; v.add(this.lavaGlow); for (let i = 0; i < 6; i++) { const a = -1 + i * .4 + 1.57, l = build([limb([Math.cos(a) * 14, 69, Math.sin(a) * 14], [Math.cos(a) * 42, 34, Math.sin(a) * 42], 1.6, 3, '#ff7a2b')], { shadow: false, mat: new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }) }); v.add(l); }
  }
  get drivers() { return this.players.filter(p => p.role === 'driver'); }
  get feeders() { return this.players.filter(p => p.role === 'feeder'); }
  ui(p) {
    const solo = !this.feeders.length, how = this.fly ? 'Tilt to fly' : 'Tilt to steer';
    if (p.role === 'driver') return { ctl: solo ? 'solo' : 'steer', title: this.fly ? 'FLYER' : 'DINO DRIVER', hint: solo ? how + ' · Hold to toss fruit' : how, btn: solo ? 'TOSS' : 'RUN FAST', icon: solo ? '🍉' : '💨', auto: solo ? 'toss' : '' };
    return { ctl: 'aim', title: 'FRUIT TOSSER', hint: 'Point at hungry babies · Hold to toss', btn: 'TOSS', icon: '🍉', auto: 'toss' };
  }

  *script() {
    const { say, sfx } = this.ctx, F = this.fly, name = this.def.name; this.wantView = this.view = 1;
    hud.goal('🌋', 'Dino Valley'); hud.callout(name.toUpperCase(), 'Climb aboard!', 3.5); say(`${this.def.say} Climb on its back and hold on tight!`); yield 1; this.doRoar(); yield 4;
    this.wantView = 0; yield 1.5; say('Shake your phones to wake up your dinosaur!'); yield* this.shakeUntilFull('SHAKE to get going!', this.def.icon);
    this.want = F ? 22 : 17; this.doRoar(); hud.callout('GO GO GO!', '', 1.6); say('Go go go!'); yield 2;
    hud.goal('🥚', 'Grab the golden eggs!'); hud.callout('DINO VALLEY', 'Grab golden eggs and feed the babies!'); say('Steer to grab the golden eggs, and toss fruit to the hungry babies!'); this.spawn = true; yield 14;
    yield* this.event('duck'); yield 7; yield* this.event('jump'); yield 7; yield* this.event('roar'); yield 8; yield* this.event('jump'); yield 6; yield* this.event('duck'); yield 7;
    hud.callout('THE VOLCANO!', 'It is waking up! RUN!', 3); say('Oh no! The volcano is erupting! Run!'); sfx('bigboom'); this.jolt(1); this.lava = 1; this.want = F ? 30 : 25; hud.flash('#ff6a2b', .6); hud.goal('🌋', 'Dodge the lava rocks!'); yield 13;
    yield* this.event('jump', true); yield 5; yield* this.event('roar'); yield 6; yield* this.event('duck'); yield 4;
    this.lava = 0; this.spawn = false; hud.callout('SAFE!', 'We made it to the nest!'); say('Phew! We made it to the dinosaur nest!'); hud.goal('💛', 'Home to the nest'); this.want = 10; this.#nest(); yield () => this.z < this.nestZ + 24; this.want = 0; yield 1.2;
    say('The eggs are hatching! Hello, little dinosaurs!'); for (const e of this.nestEggs) { sfx('chirp'); this.fx.burst(worldPos(e.egg), ['#ffd447', '#fff'], 24, { speed: 6, size: .22, gravity: 9, up: 4 }); e.egg.visible = false; e.baby.visible = true; yield .6; }
    this.wantView = 1; this.doRoar(); sfx('win'); hud.callout('DINO HEROES!', `${this.eggs} eggs saved · ${this.fed} babies fed`, 5); for (const p of this.players) this.star(p, 5); yield 6.5;
    this.ctx.finish(this.def.icon, 'Dino ride complete!');
  }
  /** Something is in the way: everyone does the move together. */
  *event(kind, big) {
    const { say, sfx } = this.ctx, F = this.fly, L = { duck: F ? ['DIVE DOWN!', '⬇️', 'Dive! Everybody down low!'] : ['DUCK!', '⬇️', 'Duck! Everybody down low!'], jump: F ? ['SWOOP UP!', '⬆️', 'Swoop up! Everybody jump!'] : ['JUMP!', '⬆️', big ? 'Lava river! Everybody jump!' : 'Jump! Everybody jump!'], roar: [F ? 'SCREECH and SHAKE!' : 'ROAR and SHAKE!', this.def.icon, 'A rock wall! Roar as loud as you can!'] }[kind];
    const z = this.z - 74, o = this.obst = { kind, z, g: group(this.scene, [cx(z), 0, z]) }; o.g.rotation.y = Math.atan(-slope(z)); const g = o.g; this.babies = this.babies.filter(b => { if (Math.abs(b.at.z - z) < 14) { this.scene.remove(b.obj); return false; } return true; });
    if (kind === 'duck') g.add(build([limb([-15, 0, 0], [-13, 15, 0], 2, 1.6, '#8a5a34'), limb([15, 0, 0], [13, 15, 0], 2, 1.6, '#8a5a34'), limb([-15, F ? 15 : 13.6, 0], [15, F ? 15.5 : 14.4, 0], 1.5, 1.2, '#7a4d2b'), ...Array.from({ length: 13 }, (_, i) => part(geo.cone(.7, rand(2, 3.6), 4), pick(['#3fae52', '#58c04f']), [-12 + i * 2, F ? 13.2 : 12.2, rand(-.6, .6)], [Math.PI, 0, 0]))]));
    if (kind === 'jump') { const lava = new THREE.Mesh(geo.box(70, .3, big ? 13 : 7), new THREE.MeshBasicMaterial({ color: this.lava ? '#ff6a1f' : '#36b3e8' })); lava.position.y = .22; g.add(lava, build([-1, 1].flatMap(s => Array.from({ length: 12 }, (_, i) => part(geo.ball(rand(.6, 1.1)), '#9b9186', [-17 + i * 3, .1, s * (big ? 6.8 : 3.9)]))))); if (F) g.add(build(Array.from({ length: 9 }, (_, i) => part(geo.cone(1.9, 9 + (i % 3) * 1.6, 6), '#9b7f8f', [-16 + i * 4, 4, rand(-1, 1)])))); if (this.lava) { const q = glow('#ff6a1f', 30); q.position.y = 3; g.add(q); } }
    if (kind === 'roar') { o.rocks = []; for (let y = 0; y < (F ? 6 : 4); y++) for (let i = -4; i <= 4; i++) { const r = build([part(geo.ball(rand(1.7, 2.1)), pick(['#9b9186', '#8b8f98', '#a89a80']), [0, 0, 0], [rand(3), rand(3), 0])]); r.position.set(i * 2.7 + (y % 2), 1.4 + y * 2.7, rand(-.5, .5)); g.add(r); o.rocks.push(r); } }
    say(L[2]); sfx('count'); this.ask(kind === 'roar' ? 'roar' : kind, L[0], L[1]); if (kind === 'roar') this.roarE = 0;
    const at = kind === 'roar' ? 26 : kind === 'jump' ? (big ? 15 : 11) : 12, sp0 = this.want; this.want = sp0 * .85; let last = this.t;
    yield () => { if (kind === 'roar') { const dt = this.t - last; last = this.t; for (const p of this.players) if (p.energy > .4) { this.roarE += dt; this.didMove(p); } } return this.z - z < at; };
    const ok = this.did.size > 0; this.prompt = null; this.want = sp0;
    if (kind === 'jump') { this.jump = 1; this.jumpH = big ? 7.5 : 5.5; sfx('whoosh'); }
    if (kind === 'duck') { this.duck = 1; sfx('whoosh'); }
    if (kind === 'roar') { this.doRoar(); yield .35; this.#smash(o); }
    else yield () => this.z < z - 2;
    if (ok || !this.players.length) { for (const p of this.did) this.star(p, 3); hud.callout(pick(['AWESOME!', 'WOOHOO!', 'SUPER!', 'NICE ONE!']), '+3 ⭐', 1.3); sfx('ring'); }
    else { hud.callout('BONK!', 'Get ready for the next one!', 1.5); sfx('oops'); this.jolt(.7); this.fx.burst(this.d.root.position.clone().add(V(0, 9, -5)), ['#58c04f', '#3fae52', '#fff'], 30, { speed: 9, size: .3, gravity: 9 }); }
    const old = o; this.obst = null; this.trash = this.trash || []; this.trash.push(old);
  }
  #smash(o) { this.ctx.sfx('boom'); this.jolt(.8); o.fly = o.rocks.map(r => ({ r, v: V(r.position.x * rand(1.5, 3), rand(8, 20), rand(-26, -8)) })); this.fx.burst(V(o.g.position.x, 6, o.z), ['#9b9186', '#d9c9a8', '#8b8f98'], 60, { speed: 20, size: .5, gravity: 14 }); }
  doRoar() { this.roar = 1; this.ctx.sfx(this.fly ? 'screech' : this.ctx.choice === 'bronto' ? 'grumble' : 'bigroar'); this.jolt(.4); }
  #nest() {
    const z = this.nestZ = this.z - 110, x = cx(z), n = group(this.scene, [x, this.fly ? 0 : 0, z]);
    n.add(build(Array.from({ length: 40 }, (_, i) => { const a = i * .157 * 2, r = 5.2 + (i % 3) * .5; return limb([Math.cos(a) * r, .3 + (i % 4) * .45, Math.sin(a) * r], [Math.cos(a + .75) * r, .5 + (i % 3) * .5, Math.sin(a + .75) * r], .3, .2, pick(['#a8753f', '#8a5a34', '#c08a4d'])); })));
    this.nestEggs = [[-2.6, .5], [0, -1.4], [2.6, .5], [-1.1, 2.2], [1.4, 2.3]].map(([ex, ez], i) => { const e = egg(['#ffd447', '#ff9ec4', '#8fe0ff', '#b8f06a', '#d9b3ff'][i]); e.scale.setScalar(1.6); e.position.set(ex, 1.6, ez); const b = babyDino(['#5cc85a', '#ff7aa8', '#3fa9f5', '#ffb02e', '#a06bff'][i]); b.position.set(ex, .6, ez); b.rotation.y = Math.PI; b.scale.setScalar(1.15); b.visible = false; n.add(e, b); return { egg: e, baby: b }; });
  }
  update(dt) {
    const dr = this.drivers; let sx = 0, sy = 0;
    if (dr.length) { for (const p of dr) { sx += p.steer; sy += p.climb; } sx /= dr.length; sy /= dr.length; }
    else { const it = this.items.find(i => i.z < this.z - 3); sx = clamp(((it ? it.off : 0) - this.off) / 3, -1, 1); sy = it ? clamp((it.y - this.alt - 1) / 3, -1, 1) : 0; }
    const fast = dr.some(p => p.fire) && this.feeders.length && !this.obst && this.want > 5 ? 1.4 : 1;
    this.speed = damp(this.speed, this.want * fast, 1.8, dt); const run = clamp(this.speed / 15); this.z -= this.speed * dt;
    this.vx = damp(this.vx, sx * 12 * run, 5, dt); this.off = clamp(this.off + this.vx * dt, -TRAIL, TRAIL); if (Math.abs(this.off) >= TRAIL) this.vx = 0;
    let y = 0;
    if (this.fly) { this.vy = damp(this.vy, sy * 9, 4, dt); this.alt = clamp(this.alt + this.vy * dt, 5, 14); y = this.alt; }
    if (this.jump > 0) { this.jump -= dt / (this.jumpH > 6 ? 1.35 : 1.1); const k = 1 - Math.max(0, this.jump); y += Math.sin(k * Math.PI) * this.jumpH; if (this.jump <= 0 && !this.fly) { this.jolt(.7); this.ctx.sfx('thud'); this.fx.burst(this.d.root.position, ['#d9b27a', '#c99a60'], 26, { speed: 9, size: .4, up: 3, gravity: 9 }); } }
    if (this.duck > 0) { this.duck -= dt / 1.5; const k = Math.sin(clamp(1 - this.duck) * Math.PI); y -= k * (this.fly ? Math.max(0, this.alt - 5) : 3.1); this.duckK = k; } else this.duckK = 0;
    const x = cx(this.z) + this.off, r = this.d.root; r.position.set(x, y, this.z); r.rotation.set(this.fly ? this.vy * .03 : 0, Math.atan(-slope(this.z)) - this.vx * .025, -this.vx * (this.fly ? .05 : .012), 'YXZ');
    if (this.duckK && !this.fly) r.scale.set(1, 1 - this.duckK * .12, 1); else r.scale.set(1, 1, 1);
    this.phase += dt * lerp(.25, this.fly ? 1.1 : this.d.stride * .75, run); this.roar = Math.max(0, this.roar - dt * .7); this.d.pose(this.phase, run, Math.sin(this.roar * Math.PI));
    if (!this.fly && run > .3 && this.jump <= 0) { const st = Math.floor(this.phase * (this.d.seat[0][1] > 9 ? 6 : 9) / Math.PI); if (st !== this.lastStep) { this.lastStep = st; this.ctx.sfx('step'); this.shake = Math.max(this.shake, .16); } }

    // Riding view blends with an outside view for the opening and ending.
    this.view = damp(this.view, this.wantView, 2.2, dt); const cam = this.camera, c = this.d.cam; r.updateMatrixWorld();
    const p1 = r.localToWorld(V(...c.p)), l1 = r.localToWorld(V(...c.look)); if (!this.fly) p1.y += Math.abs(Math.sin(this.phase * 9)) * .12 * run; p1.y -= this.duckK * 1.2;
    const a = this.t * .28 + .5, p2 = r.position.clone().add(V(Math.cos(a) * 14 - 2, this.fly ? 4 : 8, -13 - Math.sin(a) * 4).multiplyScalar(this.ctx.choice === 'bronto' ? 1.75 : 1)), l2 = r.position.clone().add(V(0, this.fly ? 0 : this.ctx.choice === 'bronto' ? 9 : 5.5, 0)); const k = this.view * this.view * (3 - 2 * this.view);
    cam.position.lerpVectors(p1, p2, k); cam.up.set(0, 1, 0); cam.lookAt(l1.lerp(l2, k)); cam.rotateZ(-this.vx * .006 * (1 - k)); this.shakeCam(.45); cam.updateMatrixWorld();
    for (const p of this.players) if (p.rider) p.rider.material.opacity = clamp(k * 3 - .6);

    this.sky.position.copy(cam.position); this.volcano.position.set(cx(this.z - 260) * .4 + x * .6, -6, this.z - 330); const sd = this.sun.userData.dir; this.sun.position.set(x + sd.x, sd.y, this.z + sd.z - 18); this.sun.target.position.set(x, 0, this.z - 18);
    this.lk = damp(this.lk || 0, this.lava, .8, dt); const u = this.sky.material.uniforms; u.a.value.set('#2f86dd').lerp(new THREE.Color('#4a2352'), this.lk); u.b.value.set('#8fd4f5').lerp(new THREE.Color('#d9573f'), this.lk); u.c.value.set('#ffe9bd').lerp(new THREE.Color('#ffb04d'), this.lk); this.scene.fog.color.set('#bfe3e6').lerp(new THREE.Color('#d9805a'), this.lk); this.lavaGlow.scale.setScalar(60 + this.lk * 70 + Math.sin(this.t * 5) * 6);
    if (Math.random() < dt * (3 + this.lk * 14)) this.fx.burst(this.volcano.position.clone().add(V(rand(-6, 6), 72, 0)), this.lk > .3 ? ['#ff6a1f', '#ffce3d', '#5a4048'] : ['#8a7f8c', '#b5a9b0'], 4, { speed: 10, size: 4, life: 2.6, up: 20, gravity: this.lk > .3 ? 14 : 0 });
    for (const ch of this.chunks) if (ch.z - LEN / 2 > this.z + 24) this.#fill(ch, ch.z - LEN * this.chunks.length);
    this.trash = this.trash?.filter(o => { if (o.fly) for (const f of o.fly) { f.v.y -= 26 * dt; f.r.position.addScaledVector(f.v, dt); f.r.rotation.x += dt * 5; } if (o.z > this.z + 25) { this.scene.remove(o.g); return false; } return true; });
    if (this.obst?.fly) for (const f of this.obst.fly) { f.v.y -= 26 * dt; f.r.position.addScaledVector(f.v, dt); }

    if (this.spawn && this.z - 95 < this.nextItem) { // a wave of eggs swinging across the trail
      const n = 5, o0 = rand(-5, 5), o1 = rand(-5, 5), y0 = rand(6, 12); for (let i = 0; i < n; i++) { const z = this.nextItem - i * 5, off = lerp(o0, o1, i / (n - 1)); if (this.obst && Math.abs(z - this.obst.z) < 12) continue; const e = egg(), yy = this.fly ? y0 + Math.sin(i) * 1.2 : 2.3; e.scale.setScalar(1.25); e.add(glow('#ffc93d', 4)); e.position.set(cx(z) + off, yy, z); this.scene.add(e); this.items.push({ obj: e, z, off, y: yy }); } this.nextItem -= 48;
    }
    this.items = this.items.filter(i => {
      i.obj.rotation.y += dt * 2.5; i.obj.position.y = i.y + Math.sin(this.t * 3 + i.z) * .25; const near = this.z - i.z;
      if (near < 4) { const hit = Math.abs(i.off - this.off) < 3 && (!this.fly || Math.abs(i.y - y) < 3.8); if (hit) { this.eggs++; this.ctx.sfx('star'); this.fx.burst(i.obj.position, ['#ffd447', '#fff6c9'], 14, { speed: 7, size: .22, drift: [0, 5, -this.speed] }); const who = dr.length ? dr : this.players; for (const p of who) { this.star(p, 1, i.obj.position); this.ctx.fx(p, 'star'); } } if (hit || near < -4) { this.scene.remove(i.obj); return false; } } return true;
    });
    if (this.spawn && this.z - 120 < this.nextBaby) {
      const z = this.nextBaby, side = pick([-1, 1]), bx = cx(z) + side * rand(10, 14); if (!this.obst || Math.abs(z - this.obst.z) > 14) { const b = babyDino(pick(['#ff7aa8', '#ffb02e', '#a06bff', '#3fc7c0', '#ff6a4d'])); b.scale.setScalar(1.7); b.position.set(bx, height(bx, z), z); b.rotation.y = Math.PI + side * -.5; const w = emoji('🍎', 1.9, '#ffffff'); w.position.y = 4.2; b.add(w); const mark = group(b, [0, 1.6, 0]); this.scene.add(b); this.babies.push({ obj: b, mark, want: w, at: b.position.clone(), ph: rand(6) }); } this.nextBaby -= 17;
    }
    this.babies = this.babies.filter(b => { b.obj.position.y = b.at.y + Math.abs(Math.sin(this.t * (b.dead ? 9 : 4) + b.ph)) * (b.dead ? 1.8 : .5); if (b.at.z > this.z + 12) { this.scene.remove(b.obj); return false; } return true; });
    if (this.nestEggs) for (const [i, e] of this.nestEggs.entries()) { e.baby.position.y = .6 + Math.abs(Math.sin(this.t * 5 + i)) * 1.1; e.egg.rotation.z = Math.sin(this.t * 12 + i) * .12; }
    if (this.lava && !this.obst && (this.bombT = (this.bombT || 0) - dt) < 0) { this.bombT = 1.1; const z = this.z - 52, off = rand(-6, 6), b = build([part(geo.ball(1.3), '#ff8a2b')], { shadow: false, mat: this.bombMat ||= new THREE.MeshBasicMaterial({ vertexColors: true }) }); b.add(glow('#ff6a1f', 9)); this.shots.fire(b, V(cx(z) + off + rand(-20, 20), 55, z - 40), V(cx(z) + off, .8, z), { time: 1.2, trail: q => Math.random() < .5 && this.fx.burst(q, ['#ff8a2b', '#5a4048'], 1, { speed: 1, size: .5 }), done: at => { this.ctx.sfx('boom'); this.fx.burst(at, ['#ff8a2b', '#ffce3d', '#5a4048'], 24, { speed: 11, size: .5, up: 5, gravity: 14 }); const h = group(this.scene, [at.x, .3, at.z], new THREE.Mesh(this.puddle ||= geo.cyl(2.3, 2.5, .3, 9), this.bombMat2 ||= new THREE.MeshBasicMaterial({ color: '#ff6a1f' })), glow('#ff6a1f', 9)); this.bombs.push({ h, off, z }); } }); }
    this.bombs = this.bombs.filter(b => { if (this.z - b.z < 3 && !b.hit) { b.hit = true; if (Math.abs(b.off - this.off) < 2.6 && !this.fly && this.jump <= 0) { this.jolt(.6); hud.flash('#ff6a1f', .35); this.ctx.sfx('oops'); hud.callout('HOT FEET!', 'Ouch ouch ouch!', 1); for (const p of this.players) this.ctx.fx(p, 'bump'); } } if (b.z > this.z + 15) { this.scene.remove(b.h); return false; } return true; });

    const ft = this.feeders, throwers = ft.length ? ft : dr, targets = this.babies.map(b => b.aim ||= { obj: b.mark, b }).filter(t => !t.b.dead && this.z - t.b.at.z > 5 && this.z - t.b.at.z < 85);
    for (const p of this.players) {
      if (!throwers.includes(p) || this.view > .4 || !this.spawn) { hud.cross(p, false); continue; }
      if (!ft.length) { const n = targets[0], s = n ? worldPos(n.obj).project(cam) : { x: 0, y: 0 }; p.ax = damp(p.ax, clamp(s.x, -.95, .95), 7, dt); p.ay = damp(p.ay, clamp(s.y, -.8, .9), 7, dt); }
      const t = aimAt(cam, p.ax, p.ay, targets, .2); hud.cross(p, true, !!t); const cd = (this.cool.get(p) || 0) - dt; this.cool.set(p, cd);
      if (p.fire && cd <= 0) {
        this.cool.set(p, .32); this.ctx.sfx('toss'); const from = r.localToWorld(V(...c.p)).add(V(0, -1.8, -1)).lerp(rayPoint(cam, p.ax, p.ay, 8), .5), aim = t;
        this.shots.fire(emoji(pick(FRUIT), 1.7), from, aim ? () => worldPos(aim.obj) : rayPoint(cam, p.ax, p.ay, 45), { time: .42, arc: aim ? 2.2 : 1, spin: 9, done: at => {
          if (!aim || aim.b.dead) { this.fx.burst(at, ['#ff5f6d', '#b8f06a'], 6, { speed: 4, size: .2, gravity: 8 }); return; }
          aim.b.dead = true; this.fed++; aim.b.want.material = emoji('💛', 1, '#ff7aa8').material; this.ctx.sfx('chirp'); this.star(p, 2, at); this.ctx.fx(p, 'hit'); this.fx.burst(at.clone().add(V(0, 2, 0)), ['#ff7aa8', '#ffd447', '#fff'], 18, { speed: 7, size: .28, up: 4, gravity: 7 });
        } });
      }
    }
  }
}
