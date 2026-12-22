// Swords: your phone is the blade. Knock the other fighter off the platform, or be the first to cut what is thrown up.
import { Sport, THREE, V, clamp, lerp, damp, rand, pick, hud, extra, Crowd, Cue, stand, plane, groundMat, box, std, sign, outdoors, wins, record, best, group } from './common.js';
import { SWORD, slash, saber, HURT, FALL } from './moves.js';
import { STAND, CHEER, mixPose } from './athlete.js';
import { cleave } from './cut.js';
import { waterMat, scan, model } from '../assets.js';
import { mountains } from '../valley.js';

export const load = () => extra(['laminate_floor_02', 'red_sand']);
const EDGE = 3.2, INNER = 2.05, SEA = -3.4, GAP = 1.62, HIT = .16, AI = [{ gap: [1.5, 2.8], tell: .72, guard: .3, combo: 1, turn: 1.7, err: .16, quick: 1.0 }, { gap: [.9, 1.9], tell: .5, guard: .52, combo: 2, turn: 1.15, err: .08, quick: .74 }, { gap: [.5, 1.3], tell: .35, guard: .7, combo: 3, turn: .75, err: .03, quick: .55 }];
const WAYS = [[1, 0], [.707, .707], [0, 1], [-.707, .707], [-1, 0], [-.707, -.707], [0, -1], [.707, -.707]], THINGS = [['food_apple_01', '#fff0cc'], ['food_pomegranate_01', '#c2263c'], ['food_lime_01', '#d3ea78'], ['food_avocado_01', '#dfe28a'], ['food_pears_asian_01', '#f7f1d2']];
const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return [x / l, y / l]; };

export default class Swords extends Sport {
  static music = 'ring';
  constructor(ctx) {
    super(ctx); this.cutting = this.len === 'slice'; this.teams = [[], []]; const P = this.people; P.forEach((q, i) => this.teams[P.length === 1 || this.cutting ? 0 : i % 2].push(q)); if (P.length === 1) this.teams[1].push(this.bot('#4a90ff')); this.solo = P.length === 1; this.won = [0, 0]; this.angle = 0; this.mid = 0; this.R = EDGE; this.later = []; this.#arena();
    this.f = this.teams.map((t, i) => t.map(per => { const a = this.athlete(per, { tool: saber(per.color), shorts: i ? '#1f2c4d' : '#33283d' }); a.side = i; a.guard = 0; a.stun = a.busy = 0; a.s = 0; a.next = 2; a.root.visible = false; a.at = a.root.position; this.alive(a, (p, dt) => this.#live(a, p, dt), { yaw: () => a.root.rotation.y, tip: .95 }); return a; }));
    this.cue = new Cue(this.scene, .2); this.now = [this.f[0][0], this.f[1][0]]; this.cam([0, 6, 13], [0, .8, 0], { cut: true, fov: 42 }); if (!this.cutting) { this.reset(); this.#place(0); } this.#board();
  }
  sideOf(per) { return this.now[1]?.per === per ? 1 : 0; }
  #arena() {
    const s = this.scene; this.sun = outdoors(this, { when: 'day', sun: [-20, 34, 22], area: 17, far: 90, exposure: 1.14, power: 3.8, fog: .0024 }); mountains(s, '#8b9a96', .5).position.y = -8; const sea = plane(s, 900, 900, waterMat({ foam: .25 }), 0, 0, SEA); sea.material.color.set('#0e5568'); sea.material.opacity = .96;
    const deck = groundMat('deck', `float r=length(u), a=atan(u.y,u.x); float b=floor(u.x/.17); float q=fract(sin(b*12.9+floor(u.y*.4+fract(b*.37))*3.1)*43758.5); vec3 w=texture2D(gT,vec2(u.y*.3+q*3.,b*.1+q)).rgb; c=mix(vec3(.55,.34,.17),vec3(.68,.45,.24),q)*(.5+dot(w,vec3(.33))*1.15); c*=1.-.4*smoothstep(.45,.5,abs(fract(u.x/.17)-.5)); c=mix(c,vec3(.72,.1,.06),ln(r-${INNER.toFixed(2)},.05)); c=mix(c,vec3(.9,.88,.8),ln(r-1.1,.022)*.8); c=mix(c,mix(vec3(.9,.66,.08),vec3(.05),step(.5,fract(a*6.366))),smoothstep(-.01,.01,r-${(EDGE - .16).toFixed(2)})); gr=.55;`, { map: 'laminate_floor_02' });
    const slab = (r0, r1) => { const g = group(s), top = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 96, 1).rotateX(-Math.PI / 2), deck), side = new THREE.Mesh(new THREE.CylinderGeometry(r1, r1 * .98, .34, 96, 1, true).translate(0, -.17, 0), std('#6b4526', .7)); top.receiveShadow = side.receiveShadow = true; side.castShadow = top.castShadow = true; g.add(top, side); return g; }; this.core = slab(0, INNER); this.rim = slab(INNER, EDGE);
    const post = std('#7d5a38', .8), steel = std('#c9d0d8', .3, .8); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, m = new THREE.Mesh(new THREE.CylinderGeometry(.13, .16, 4.4, 16), post); m.position.set(Math.cos(a) * 1.6, -2.4, Math.sin(a) * 1.6); m.castShadow = true; s.add(m); const b = new THREE.Mesh(new THREE.TorusGeometry(1.62, .05, 8, 60).rotateX(Math.PI / 2), steel); b.position.y = -1.2 - (i % 2) * 1.2; if (i < 2) s.add(b); }
    // Two grandstands and a banner on floats, open to the sea on the other sides
    this.crowds = [0, 1, 2, 3].map(k => { const g = group(s), a = k * Math.PI / 2 + Math.PI / 4, people = stand(g, { x: Math.sin(a) * 12, z: Math.cos(a) * 12, turn: a, w: 12, rows: 6, y: .5, fill: .85, color: '#e4e0d4', seat: ['#c4473a', '#2f6fc4', '#e0a92e', '#3f9b57'][k], wall: '#26425c' }); g.position.y = -2.7; new Crowd(g, people); const f = box(g, 15, .8, 8.5, std('#d8d2c2', .8), Math.sin(a) * 14.4, -.75, Math.cos(a) * 14.4, a); f.castShadow = false; const e = sign('SWORD ISLE', 10, .8, { bg: '#26425c', fg: '#ffe9b0', size: .66 }); e.position.set(Math.sin(a) * 11.44, .52, Math.cos(a) * 11.44); e.rotation.y = a + Math.PI; g.add(e); g.userData.a = a; return g; });
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .2, b = new THREE.Mesh(new THREE.SphereGeometry(.22, 20, 14), std(i % 2 ? '#e8543f' : '#f4f1e6', .45)); b.position.set(Math.cos(a) * 6.4, SEA + .06, Math.sin(a) * 6.4); s.add(b); (this.buoys ||= []).push(b); }
  }
  reset() { this.mid = 0; this.R = EDGE; this.rim.visible = true; this.rim.position.y = 0; this.rim.rotation.set(0, 0, 0); this.rimV = null; this.later = []; for (const a of this.now) { a.s = this.#spot(a); a.stun = a.busy = a.tell = a.hits = 0; a.guard = 0; a.wantGuard = 0; a.fly = null; a.next = this.t + 1.6; a.stop(); a.hold(SWORD); a.root.rotation.z = a.root.rotation.x = 0; } }
  #spot(a) { return this.mid + (a.side ? -1 : 1) * GAP / 2; }
  #place(dt) {
    const x = Math.sin(this.angle), z = Math.cos(this.angle); this.f.flat().forEach(a => { a.root.visible = this.now.includes(a); });
    for (const a of this.now) { if (a.fly) { const v = a.fly; v.y -= 9.8 * dt; a.at.addScaledVector(v, dt); a.root.rotation.x += dt * 1.2; continue; } const want = this.#spot(a) + (a.away || 0) * (a.side ? -1 : 1); a.s = damp(a.s, want, a.stun > this.t ? 11 : 6, dt); a.at.set(x * a.s, 0, z * a.s); a.root.rotation.y = this.angle + (a.side ? Math.PI : 0); }
  }
  #board() {
    if (this.cutting) return hud.board(`<table>${this.f.flat().map(a => `<tr><td class="n">${this.dot(a.per)}</td><td class="hot">${a.pts || 0}</td></tr>`).join('')}</table>`);
    const n = Math.ceil(+this.len / 2); hud.board(`<table>${this.now.map((a, i) => `<tr><td class="n">${this.dot(a.per)}</td>${Array.from({ length: n }, (_, k) => `<td${k < this.won[i] ? '' : ' class="dim"'}>${k < this.won[i] ? '★' : '☆'}</td>`).join('')}</tr>`).join('')}</table>`);
  }
  #names(i) { return this.teams[i].map(q => q.name).join(' & '); }

  // --- the duel ---------------------------------------------------------------------------------------------------------
  *script() {
    if (this.cutting) return yield* this.#slices(); const { say, sfx } = this.ctx, need = Math.ceil(+this.len / 2); hud.callout('SWORD DUEL', `${this.#names(0)}  v  ${this.#names(1)}`); say(`${this.#names(0).replace('&', 'and')} versus ${this.#names(1).replace('&', 'and')}. Knock them into the sea!`); this.cheer(1); yield .1; this.cam([5.4, 3.1, 7.2], [0, .7, 0], { k: .9, fov: 40 }); yield 3.4;
    for (let r = 0; Math.max(...this.won) < need; r++) {
      this.now = this.f.map(t => t[r % t.length]); this.reset(); this.angle = 0; this.#place(1); this.#board(); this.#split(); this.watch = true; this.#look(true); hud.callout(`ROUND ${r + 1}`, `First to ${need}`, 1.3); say(`Round ${r + 1}.`); yield 1.5; sfx('bell'); hud.callout('FIGHT!', '', .8); this.fight = true; this.began = this.t; this.lost = null; let warned = false;
      yield () => { const k = this.t - this.began; if (!warned && k > 38) { warned = true; hud.callout('THE EDGE IS GOING!', '', 1.6); say('Look out, the edge is falling away!'); sfx('grumble'); this.jolt(.3); } if (k > 41 && this.R > INNER) { this.R = INNER; this.rimV = 0; sfx('boom'); this.jolt(.5); } for (const a of this.now) if (this.lost == null && Math.abs(this.#spot(a)) > this.R - .05 && Math.sign(this.#spot(a)) === (a.side ? -1 : 1)) this.lost = a.side; return this.lost != null; };
      this.fight = false; const d = this.now[this.lost], w = this.now[1 - this.lost], u = d.side ? -1 : 1; w.tell = d.tell = 0; this.cue.hide(); d.stop(); d.play(FALL, { blend: .08, rate: .8 }); d.fly = V(Math.sin(this.angle) * 3.1 * u, 2.7, Math.cos(this.angle) * 3.1 * u); this.lostAt = this.t; this.watch = false; this.halves(false); { const A = this.angle, c = this.#spot(d); this.cam([Math.sin(A) * c * .6 + Math.cos(A) * 6.2, 1.9, Math.cos(A) * c * .6 - Math.sin(A) * 6.2], [Math.sin(A) * c * 1.25, -.3, Math.cos(A) * c * 1.25], { k: 9, fov: 42 }); } this.cheer(1, 'gasp');
      yield () => d.at.y < SEA + .2; d.root.visible = false; d.fly = null; this.now = [w]; sfx('splash'); this.fx.burst(d.at.clone().setY(SEA + .1), ['#ffffff', '#dff3ff', '#a9d4e6'], 70, { speed: 6, size: .2, life: 1, gravity: 9, up: 6 }); this.cheer(1); this.won[w.side]++; this.now = w.side ? [d, w] : [w, d]; d.gone = true; this.#board(); hud.callout('SPLASH!', `${w.per.name} takes the round`, 1.7); say(`${w.per.name} takes the round!`); w.hold(STAND); this.mood(w, true); yield 1.5;
      { const A = this.angle; yield* this.replay({ at: this.lastHit || this.lostAt, before: .5, after: 1.15, slow: .2, view: t => [[Math.cos(A + .5) * (3.4 + t * .8), 1.5, -Math.sin(A + .5) * (3.4 + t * .8)], [Math.sin(A) * u * 2, 1 - Math.max(0, t) * .7, Math.cos(A) * u * 2], 44] }); } d.gone = false; yield .3;
    }
    const w = this.won[0] > this.won[1] ? 0 : 1, a = this.now[w], p = a.at, r = a.root.rotation.y; this.now[1 - w].gone = true; a.hold(STAND); a.play(CHEER, { blend: .3 }); this.cheer(1); this.cam([p.x - Math.sin(r - .5) * 2.9, 1.7, p.z - Math.cos(r - .5) * 2.9], [p.x, 1.2, p.z], { k: 3, fov: 42 }); const nm = this.#names(w), many = this.teams[w].length > 1; hud.callout(`${nm.toUpperCase()} WIN${many ? '' : 'S'}!`, `${this.won[w]} – ${this.won[1 - w]}`, 3.6); say(`${nm.replace('&', 'and')} ${many ? 'win' : 'wins'}!`);
    if (this.solo) wins('swords', w === 0); yield* this.wrap('⚔️', `${nm} ${many ? 'win' : 'wins'}!`, `${this.won[w]} – ${this.won[1 - w]} in rounds`, this.people.map(q => this.teams[w].includes(q) ? 'Champion!' : 'En garde again?'), 'swords', this.people.map(q => { const i = +this.teams[1].includes(q); return .2 + .5 * this.won[i] / (this.won[0] + this.won[1]) + (i === w ? .3 : 0); }));
  }
  #split() { this.halves(this.now.every(a => a.per.p)); }
  /** Over the shoulder. With two people playing, each half of the TV looks over its own. */
  #look(cut) {
    const see = (i, half) => { const a = this.now[i], A = this.angle + (i ? Math.PI : 0), sx = Math.sin(A), sz = Math.cos(A), c = this.mid * (i ? -1 : 1), q = a.hand, two = !!this.split, back = two ? 3.5 : 2.95, side = (two ? .95 : 1.6) * q; this.cam([sx * (c + back) + sz * side, two ? 2.45 : 2.35, sz * (c + back) - sx * side], [sx * (c - .55), 1.0, sz * (c - .55)], { k: 6, fov: two ? 52 : 45, half, cut }); }; see(0, 0); if (this.split) see(1, 1);
  }
  foe(a) { return this.now[1 - a.side]; }
  /** Which way someone's blade lies, as they see it. Nothing when it points straight ahead. */
  #blade(a) { const v = a.per.p ? a.per.p.vec : a.cross; if (!v) return null; const l = Math.hypot(v[0], v[1]); return l > .32 ? [v[0] / l, v[1] / l] : null; }
  /** Let one go. dir is as the attacker sees it. */
  #attack(a, dir, p, at) {
    if (a.busy > this.t || a.stun > this.t || a.fly) return; a.busy = this.t + (a.per.p ? .3 : .42); a.tell = 0; a.dir = dir; this.ctx.sfx(p > .6 ? 'swishbig' : 'swish'); const wait = at ? HIT : 0; if (at) { a.play(slash(...dir), { blend: .05 }); a.tapped = true; } a.cutAt = this.t + wait;
    const d = this.foe(a), blow = { a, d, dir, p }; this.later.push({ t: this.t + wait + (d.per.p ? this.lag(d.per) : 0), f: () => this.#land(blow) }); if (!d.per.p && d.stun < this.t && d.busy < this.t && !(d.wantGuard > this.t) && Math.random() < AI[this.level].guard * .35) { d.wantGuard = this.t + rand(.5, 1); }
  }
  #land({ a, d, dir, p }) {
    if (!this.fight || a.stun > this.t || d.fly) return; const { sfx, fx } = this.ctx, x = Math.sin(this.angle), z = Math.cos(this.angle), at = V(x * this.mid, 1.32, z * this.mid), push = n => { this.mid += (d.side ? -1 : 1) * n; }, say2 = (q, text, col) => hud.pop(this.split ? this.split[q.side] : this.camera, at.clone().add(V(0, .45, 0)), text, col), spark = (n, c = ['#ffffff', '#fff1b0', '#ffc94d']) => this.fx.burst(at, c, n, { speed: 4, size: .06, life: .35, gravity: 5 });
    if (d.guard > .55 && d.busy < this.t) {
      const b = this.#blade(d), line = [-dir[0], dir[1]], cross = b ? Math.abs(b[0] * line[1] - b[1] * line[0]) : d.per.p && !d.per.p.vec ? 1 : 0;
      if (cross > .5) { sfx('clang'); spark(26); this.jolt(.15); a.stun = this.t + .8; a.busy = 0; d.wantGuard = 0; d.open = this.t + 1; push(-.1); if (a.per.p) fx(a.per.p, 'shield'); if (d.per.p) fx(d.per.p, 'ready'); say2(d, 'Parried!', '#9dff8a'); if (this.split) say2(a, 'Blocked!', '#ff9384'); else if (a.per.p) this.note(a.per, 'Blocked', 'Cut along their blade, not across it', false); if (!d.per.p) d.next = Math.min(d.next, this.t + rand(.15, .5)); return; }
    } else if (Math.abs((d.cutAt || -9) - this.t) < .13 && d.busy > this.t && d !== this.clash) { this.clash = a; sfx('clang'); spark(18); say2(a, 'Clash!', '#fff'); if (this.split) say2(d, 'Clash!', '#fff'); a.stun = d.stun = this.t + .22; return; }
    this.clash = null; const counter = a.open > this.t || d.stun > this.t, run = this.t - (a.hitAt || -9) < 1.1 ? (a.hits || 0) + 1 : 1, big = run % 3 === 0 || p > .85 && counter; a.hits = run; a.hitAt = this.lastHit = this.t; a.open = 0; push((.2 + p * .2) * (counter ? 1.35 : 1) * (big ? 1.7 : 1)); d.stun = this.t + (big ? .5 : .3); d.tell = 0; d.guard = 0; sfx(big ? 'bigpunch' : 'whack'); this.jolt(big ? .4 : .16); spark(big ? 24 : 10, ['#ffffff', a.per.color]); if (big) this.hitch(.06);
    if (a.per.p) fx(a.per.p, 'hit'); if (d.per.p) fx(d.per.p, 'bump'); d.play(HURT, { rate: big ? .8 : 1.2, blend: .03 }); say2(a, big ? 'BIG HIT!' : counter ? 'Counter!' : run > 1 ? `${run} hits!` : 'Hit!', big || counter ? '#ffd84d' : '#fff'); if (big) this.cheer(.6, 'gasp'); if (Math.abs(this.#spot(d)) > this.R - .75 && !d.edge) { d.edge = true; this.cheer(.4, 'gasp'); } else if (Math.abs(this.#spot(d)) < this.R - .9) d.edge = false;
  }
  #think(a, d, dt) {
    const K = AI[this.level]; if (a.stun > this.t || a.busy > this.t) { a.tell = 0; return; } if (a.tell) { if (this.t >= a.tell) { this.#attack(a, a.plan, rand(.35, .9), true); a.left = (a.left || 1) - 1; a.next = this.t + (a.left > 0 ? .5 : rand(...K.gap)); } return; }
    if (!a.cross || this.t > (a.turnAt || 0)) { a.turnAt = this.t + K.turn * rand(.7, 1.4); a.cross = pick(this.level ? [[1, 0], [0, 1], [.7, .7], [-.7, .7]] : [[1, 0], [0, 1]]); }
    if (this.t > a.next) { if (!(a.left > 0)) a.left = 1 + (Math.random() * K.combo | 0); a.plan = pick(WAYS.filter((w, i) => w[1] < .5 && (this.level || i % 2 === 0))); a.tell = this.t + K.tell; a.wantGuard = 0; } else if (!(a.wantGuard > this.t) && Math.random() < K.guard * dt * 1.3 && a.next - this.t > .5) a.wantGuard = this.t + rand(.6, 1.5);
  }
  /** The blade is the phone, held in one hand. */
  #live(a, p, dt) {
    const c = a.clip?.c; if (a.fly || a.gone || c === HURT || c === FALL || c === CHEER || this.over2) return null; const d = a.D, h = a.H, g = a.guard;
    return { ...p, ...(c ? { ...SWORD } : {}), tl: d, face: a.F, R: [.17 + d[0] * .27 + h[0] * .7 - g * .1, 1.2 + d[1] * .22 + h[1] * .6 + g * .08, -.36 + d[2] * .2 + h[2] * .7 - g * .1], tw: [.1 - d[0] * .12, .14 - d[0] * .5], ln: [p.ln[0] - d[2] * .06, p.ln[1]] };
  }
  input(per, s) {
    const all = this.cutting ? this.f.flat() : this.now, a = all.find(q => q.per === per); if (!a || s.kind !== 'swing') return; let dir = [s.d, s.v]; if (s.tap && !s.d && !s.v) dir = [pick([-1, 1]), 0]; const n = Math.hypot(...dir); if (n < .22) dir = a.D ? [0, -1] : [1, 0]; dir = unit(...dir);
    if (this.cutting) return this.#cut(a, dir, s); if (!this.fight || a.guard > .5 && s.p < .45) return; this.#attack(a, dir, s.tap ? Math.max(.4, s.p) : s.p, s.tap);
  }

  // --- speed slice ---------------------------------------------------------------------------------------------------------
  *#slices() {
    const { say, sfx } = this.ctx, Q = this.f.flat(), goal = 8, old = best('slice'); this.now = Q; Q.forEach((a, i) => { a.pts = 0; a.times = []; a.root.visible = true; a.at.set((i - (Q.length - 1) / 2) * 1.35, 0, 1.55); a.root.rotation.y = 0; a.hold(SWORD); }); this.#board(); hud.callout('SPEED SLICE', old === 'New!' ? `First to ${goal}` : old, 2.6); say(`Speed slice! Cut the way the arrow points. First to ${goal} wins.`); yield .1; this.cam([0, 2.35, 6.3], [0, 1.35, -.6], { k: 1.2, fov: 42 }); yield 3.2;
    let last = -1, bank = [];
    while (!Q.some(a => a.pts >= goal)) {
      if (!bank.length) bank = THINGS.map((_, i) => i).sort(() => Math.random() - .5); const [name, flesh] = THINGS[bank.pop()], size = 1.0, o = scan(name, size, Math.random() * 3 | 0), T = this.thing = group(this.scene, [0, -1.2, -.7], o); o.rotation.set(rand(6), rand(6), 0); const ways = this.level ? WAYS : WAYS.filter((_, i) => i % 2 === 0); let k; do k = Math.random() * ways.length | 0; while (k === last); last = k; const way = ways[k]; sfx('toss');
      const t0 = this.t; yield () => { const u = clamp((this.t - t0) / .55); T.position.y = lerp(-1.2, 1.75, 1 - (1 - u) ** 3); T.rotation.y = this.t * .8; return u >= 1; }; this.ask = { way, at: null, o, T, flesh, hits: [] }; Q.forEach(a => { a.out = false; });
      const wait = rand(.35, this.level ? 2.2 : 1.6), t1 = this.t; yield () => { T.position.y = 1.75 + Math.sin(this.t * 3) * .03; T.rotation.y = this.t * .8; return this.t - t1 > wait; };
      this.ask.at = this.t; this.#arrow(way); sfx('pop'); for (const a of Q) if (!a.per.p) { const K = AI[this.level]; a.plan = { t: this.t + K.quick * rand(.82, 1.25), dir: Math.random() < K.err ? pick(ways) : way }; }
      yield () => { T.position.y = 1.75 + Math.sin(this.t * 3) * .03; for (const a of Q) if (a.plan?.t && this.t > a.plan.t) { const d = a.plan.dir; a.plan = null; this.#cut(a, d, { p: .7, tap: true, at: this.t }); } const h = this.ask.hits; return h.length && this.t - h[0].got > .1 || this.t - this.ask.at > 3 || Q.every(a => a.out); };
      const h = this.ask.hits.sort((a, b) => a.at - b.at)[0]; this.arrow.visible = false; Q.forEach(a => { a.plan = null; });
      if (h) { const a = h.a, ms = Math.max(.08, h.at - this.ask.at); a.pts++; a.times.push(ms); this.#board(); this.#halve(h.dir); sfx('slice'); this.fx.burst(T.position, [flesh, '#ffffff'], 34, { speed: 4, size: .09, life: .6, gravity: 8, up: 1.5 }); this.jolt(.2); if (a.per.p) this.ctx.fx(a.per.p, 'star'); hud.callout(a.per.name.toUpperCase(), `${ms.toFixed(2)} seconds`, 1); this.cheer(.4, 'clap'); if (a.pts === goal - 1) { yield .6; say(`${a.per.name} needs one more!`); } }
      else { hud.callout('NOBODY!', '', .8); sfx('aww'); } this.ask = null; const t2 = this.t, y0 = T.position.y; if (!h) yield () => { const u = this.t - t2; T.position.y = y0 + u * 1.5 - u * u * 6; return u > .9; }; else yield .95; this.scene.remove(T);
    }
    const w = Q.reduce((m, a) => a.pts > m.pts ? a : m), mean = a => a.times.length ? a.times.reduce((x, y) => x + y, 0) / a.times.length : null, me = Q.filter(a => a.per.p && a.times.length >= 4).sort((a, b) => mean(a) - mean(b))[0]; this.cheer(1); w.hold(STAND); w.play(CHEER, { blend: .3 }); this.cam([w.at.x + 1.2, 1.9, w.at.z - 3.1], [w.at.x, 1.2, w.at.z], { k: 3, fov: 42 }); hud.callout(`${w.per.name.toUpperCase()} WINS!`, `${w.pts} cuts`, 3.4); say(`${w.per.name} wins!`);
    const fresh = me && record('slice', mean(me), `Best ${mean(me).toFixed(2)} s a cut`, true); yield* this.wrap('🍉', `${w.per.name} wins!`, fresh ? `New record: ${mean(me).toFixed(2)} s a cut` : `${w.pts} cuts`, this.people.map(q => { const a = Q.find(x => x.per === q); return `${a.pts} cuts${a.times.length ? `, ${mean(a).toFixed(2)} s each` : ''}`; }), 'swords', this.people.map(q => { const a = Q.find(x => x.per === q), m = mean(a); return m ? clamp(1.25 - m) * (.4 + a.pts / goal * .6) : 0; }));
  }
  #arrow(way) {
    if (!this.arrow) { const s = new THREE.Shape(); s.moveTo(-.85, -.07); s.lineTo(.4, -.12); s.lineTo(.4, -.32); s.lineTo(.95, 0); s.lineTo(.4, .32); s.lineTo(.4, .12); s.lineTo(-.85, .07); const g = new THREE.ShapeGeometry(s), put = (c, k, o) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, fog: false })); m.scale.setScalar(k); m.renderOrder = o; return m; }; this.arrow = group(this.scene, [0, 1.75, .2], put('#10131c', .74, 8), put('#fff36b', .64, 9)); } this.arrow.visible = true; this.arrow.rotation.z = Math.atan2(way[1], way[0]); this.arrowAt = this.t;
  }
  #cut(a, dir, s) {
    const q = this.ask; if (a.busy > this.t) return; a.busy = this.t + .3; this.ctx.sfx('swish'); if (s.tap) { a.tapped = true; a.play(slash(...dir), { blend: .05 }); } if (!q || a.out || q.hits.some(h => h.a === a)) return;
    if (q.at == null || s.at < q.at) { a.out = true; hud.pop(this.camera, a.at.clone().setY(2.05), 'Too soon!', '#ff9384'); if (a.per.p) this.ctx.fx(a.per.p, 'bump'); return; } const near = dir[0] * q.way[0] + dir[1] * q.way[1];
    if (near > (this.level > 1 ? .8 : .7)) { q.hits.push({ a, dir, at: s.at, got: this.t }); } else { a.out = true; hud.pop(this.camera, a.at.clone().setY(2.05), 'Wrong way!', '#ff9384'); if (a.per.p) this.ctx.fx(a.per.p, 'bump'); }
  }
  /** The thing comes apart along the cut. */
  #halve(dir) {
    const { o, T, flesh } = this.ask, g = o.geometry; o.updateWorldMatrix(true, false); const n = V(-dir[1], dir[0], 0).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize(), A = g.attributes, bits = cleave({ position: A.position.array, normal: A.normal.array, uv: A.uv?.array, index: g.index?.array }, n.toArray()), m2 = std(flesh, .5);
    this.bits = bits.map((b, i) => { const mk = (p, nr, uv) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); if (uv) q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return q; }, h = new THREE.Group(); h.add(new THREE.Mesh(mk(b.position, b.normal, b.uv), o.material), new THREE.Mesh(mk(b.cap.position, b.cap.normal), m2)); h.children.forEach(c => { c.castShadow = true; }); h.quaternion.copy(o.quaternion); h.scale.copy(o.scale); T.add(h); const u = i ? -1 : 1; return { h, v: V(-dir[1] * u * 1.5 + dir[0] * .7, dir[0] * u * 1.5 + dir[1] * .7 + 1, .4), w: V(-dir[0] * u * 2.2, -dir[1] * u * 2.2, u) }; }); o.visible = false; T.rotation.y = T.rotation.y;
    /* the halves move in the world, not with the spin */ const inv = T.quaternion.clone().invert(); this.bits.forEach(b => { b.v.applyQuaternion(inv); b.w.applyQuaternion(inv); });
  }

  update(dt) {
    this.crowds.forEach(g => { const c = this.camera.position, a = g.userData.a; g.visible = this.split || c.x * Math.sin(a) + c.z * Math.cos(a) < 6.4; }); this.buoys.forEach((b, i) => { b.position.y = SEA + .06 + Math.sin(this.t * 1.7 + i) * .07; });
    if (this.rimV != null) { this.rimV += dt * 7; this.rim.position.y -= this.rimV * dt; this.rim.rotation.x += dt * .12; if (this.rim.position.y < SEA - 1 && this.rim.visible) { this.rim.visible = false; this.ctx.sfx('splash'); for (let i = 0; i < 8; i++) this.fx.burst(V(Math.cos(i * .785) * 2.6, SEA, Math.sin(i * .785) * 2.6), ['#fff', '#cfe9f5'], 14, { speed: 4, size: .2, life: .9, gravity: 9, up: 4 }); } }
    if (this.cutting) { for (const b of this.bits || []) { b.v.y -= 7 * dt; b.h.position.addScaledVector(b.v, dt); b.h.rotateOnWorldAxis(V().copy(b.w).normalize(), b.w.length() * dt); } if (!this.ask && this.bits && this.thing && !this.thing.parent) this.bits = null; if (this.arrow?.visible) this.arrow.scale.setScalar(1 + .5 * Math.max(0, .12 - (this.t - this.arrowAt)) / .12); for (const a of this.f.flat()) if (!a.clip) a.hold(this.thing?.parent ? { ...SWORD, tl: [.1, .9, -.4] } : SWORD); return; }
    const due = this.later.filter(l => l.t <= this.t); this.later = this.later.filter(l => l.t > this.t); due.forEach(l => l.f());
    const [A0, foe] = this.now, one = this.solo && this.fight; if (one) this.#think(foe, A0, dt);
    if (this.fight) this.angle += Math.sin(this.t * .19) * dt * .07;
    for (const a of this.now) {
      if (a.gone) { a.root.visible = false; continue; } const P = a.per.p; if (!P?.fire) a.thumbAt = undefined; else a.thumbAt ??= this.t; const free = this.fight && a.stun < this.t && !a.fly, g = free && a.busy < this.t && (P ? P.fire && this.t - a.thumbAt > .14 : a.wantGuard > this.t && !a.tell) ? 1 : 0; a.guard = damp(a.guard, g, 20, dt); a.away = damp(a.away || 0, this.fight ? 0 : .35, 4, dt); if (a.clip) continue;
      const b = Math.sin(this.t * 5 + a.side * 2) * .012, x = a.cross || [0, 1]; if (a.tell) { const k = clamp(1 - (a.tell - this.t) / AI[this.level].tell); a.hold(mixPose(SWORD, slash(...a.plan).wind, clamp(k * 2.2)), 18); } else if (g) a.hold({ ...SWORD, hip: [0, -.15 + b, .02], R: [.12 - x[0] * .2, 1.3 - x[1] * .24, -.5], tl: [x[0], x[1], -.22], tw: [.05, .05] }, 16); else a.hold({ ...SWORD, hip: [0, SWORD.hip[1] + b, .02], ...(a.stun > this.t ? { R: [.5, 1.3, .05], tl: [.7, .6, .3], ln: [-.14, .06] } : {}) }, 12);
    }
    // What is coming, and when: an arrow along the cut, on the attacker's side of the ring
    if (one && foe.tell && !foe.gone) { const r = foe.root.rotation.y, q = foe.at, at = V(q.x - Math.sin(r) * .62, 1.42, q.z - Math.cos(r) * .62), left = foe.tell + HIT - this.t; this.cue.show(at, left, .3, this.camera, .9); if (this.level < 2) { this.#arrow([-foe.plan[0], foe.plan[1]]); this.arrow.position.copy(at); this.arrow.quaternion.copy(this.camera.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), Math.atan2(foe.plan[1], -foe.plan[0]))); this.arrow.scale.setScalar(.6); } } else { this.cue.hide(); if (this.arrow) this.arrow.visible = false; }
    this.#place(dt); if (this.watch) this.#look();
  }
  ui(p) {
    const base = { ctl: 'sport', title: this.cutting ? '🍉 Speed Slice' : '⚔️ Sword Duel', color: p.color, turn: 1 }; if (this.cutting) return { ...base, hint: 'Wait for the arrow on the TV, then slash that way as fast as you can.', pad: { mode: 'blade', icon: '🗡️', label: 'Slash!', tip: 'Too early or the wrong way and you sit this one out. No room? Swipe a finger here.' } };
    const a = this.now?.find(q => q.per.p === p); if (!a) return { ...base, pad: { mode: 'none', icon: '🪑', label: 'You fight in the next round!' } };
    return { ...base, hint: 'Your phone is the sword. Slash any way you like. If they block, cut along their blade.', pad: { mode: 'blade', icon: '⚔️', label: 'Hold to block', tip: 'Hold your thumb here and turn the sword across their swing to block it. No room? Swipe a finger here to slash.' } };
  }
}
