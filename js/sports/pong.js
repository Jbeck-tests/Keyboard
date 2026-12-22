// Table tennis: small swings, fast rallies. Timing picks the corner, the wrist puts on the spin.
import { Sport, THREE, V, clamp, lerp, rand, hud, extra, Trail, Cue, Crowd, stand, plane, groundMat, box, std, sign, ball, indoors, lamp, wins, record, best, group } from './common.js';
import { PongScore } from './rules.js';
import { PONG, PFORE, PBACK, paddle } from './moves.js';

export const load = () => extra(['red_sand', 'laminate_floor_02'], 'hall');
const L = 1.37, W = .7625, TOP = .76, NET = .1525, R = .024, G = 9.81, HUMAN = [.2, .16, .13], HIT = .15, SWEET = .3, gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
const AI = [{ off: .8, pow: [.1, .4], brain: .3, run: 2.4 }, { off: .58, pow: [.3, .75], brain: .6, run: 3 }, { off: .42, pow: [.5, 1], brain: .9, run: 3.8 }], LIVE = { fore: { c: PFORE, to: .45 }, back: { c: PBACK, to: .45 } };
/** One step of a table tennis ball. Returns 'table', 'floor', 'net' or 'cord' when it touches something. */
export function flyPong(b, dt) {
  const { p, v } = b, z0 = p.z, y0 = p.y; v.y -= b.g * dt; p.addScaledVector(v, dt); let ev = null;
  if (z0 * p.z <= 0 && !b.over && Math.abs(p.x) < W + .15) { b.over = true; if (p.y > TOP && p.y < TOP + NET - R * .3) { v.z *= -.08; v.x *= .2; v.y = Math.min(v.y, 0); p.z = Math.sign(z0 || 1) * .03; b.dead = true; ev = 'net'; } else if (p.y > TOP && p.y < TOP + NET + R) { v.y = Math.abs(v.y) * .3 + .7; v.z *= .7; ev = 'cord'; } }
  if (v.y < 0 && y0 >= TOP + R && p.y < TOP + R && Math.abs(p.x) < W + R * .5 && Math.abs(p.z) < L + R * .5) { p.y = TOP + R; v.y *= -(.9 - Math.max(0, b.spin) * .16); const k = .92 + b.spin * .2; v.z *= k; v.x *= k; b.g = G * .82; b.n++; return ev || 'table'; }
  if (p.y < R && v.y < 0) { p.y = R; v.y *= -.7; v.x *= .8; v.z *= .8; b.f = (b.f || 0) + 1; return ev || 'floor'; } return ev;
}
/** The flight that clears the net and comes down on the spot. loft: how far above the net it has to go. */
export function sendPong(from, to, v, spin, loft = .05) {
  const g = G * (.82 + spin * .45), d = Math.hypot(to.x - from.x, to.z - from.z), kz = clamp(Math.abs(from.z) / Math.abs(to.z - from.z)); let T = d / v, vy, n = 0;
  for (; ;) { vy = (TOP + R - from.y + g * T * T / 2) / T; const t = T * kz; if (from.y + vy * t - g * t * t / 2 > TOP + NET + R + loft || n++ > 80) break; T *= 1.03; } return { p: from.clone(), v: V((to.x - from.x) / T, vy, (to.z - from.z) / T), g, spin, n: 0 };
}

export default class Pong extends Sport {
  static music = 'alley';
  constructor(ctx) {
    super(ctx); const P = this.people, S = [[], []]; this.drill = this.len === 'return'; if (this.drill) { S[0] = [P[0]]; S[1].push(this.bot('#e9ecf2')); } else { P.forEach((q, i) => S[P.length === 1 ? 0 : i % 2].push(q)); if (P.length === 1 || P.length === 3) S[1].push(this.bot('#c9ced8')); }
    this.double = S[0].length > 1; this.score = new PongScore(+this.len || 11); this.#hall(); const make = (per, i, j) => { const a = this.athlete(per, { tool: paddle(per.color), shorts: i ? '#22304f' : '#2b2f3c' }); a.side = i; a.idx = j; a.dir = i ? 1 : -1; a.at = a.root.position; a.root.rotation.y = i ? Math.PI : 0; a.flat = Math.PI / 2; a.ai = AI[this.level]; a.hold(PONG); a.pts = 0; a.at.set(0, 0, -a.dir * 2.05); this.alive(a, (p, dt) => this.#live(a, p, dt), { yaw: () => a.root.rotation.y, tip: .26 }); return a; };
    this.sides = S.map((s, i) => s.map((per, j) => make(per, i, j))); this.sides.flat().forEach(a => { a.at.x = this.#home(a); }); if (this.drill) { this.queue = [this.sides[0][0], ...P.slice(1).map(q => make(q, 0, 0))]; this.queue.forEach((a, i) => { a.root.visible = !i; }); this.#cans(); }
    this.ball = ball(R * 1.12, '#ffffff', { rough: .35 }); this.ball.material.emissive.set('#fff2d8'); this.ball.material.emissiveIntensity = .35; this.ball.visible = false; this.scene.add(this.ball); this.trail = new Trail(this.scene, '#ffffff', .02, 14); this.cue = new Cue(this.scene, .11); this.b = null; this.phase = 'wait'; this.turn = [0, 0]; this.cam([3.6, 2.6, 5.4], [0, .8, 0], { cut: true, fov: 40 }); this.#board();
  }
  sideOf(per) { return +this.sides[1].some(a => a.per === per); }
  get heat() { return this.phase === 'rally' ? clamp((this.rally - 3) / (this.drill ? 60 : 9)) : 0; }
  get window() { return HUMAN[this.level] * (1 - this.heat * (this.drill ? .4 : .6)); }
  #home(a) { return this.double ? (a.idx ? 1 : -1) * .55 * -a.dir : 0; }
  #hall() {
    const s = this.scene; indoors(this, { intensity: .55, exposure: 1.18, bloom: .35 }); s.fog = new THREE.FogExp2('#0a0e18', .014); this.sun = lamp(this, '#fff6e8', 2.6, [2.5, 9, 3.5], V(), { area: 5.5, far: 20 }); const fill = new THREE.DirectionalLight('#a9c2ff', .7); fill.position.set(-5, 5, -6); s.add(fill);
    plane(s, 34, 34, groundMat('ponghall', `float n=texture2D(gD,u*.13).a, f=texture2D(gN,u*1.7).x; float in2=box(u,vec2(0.),vec2(4.2,7.)); c=mix(vec3(.05,.07,.12),vec3(.30,.05,.055),in2)*(.84+n*.3); float l=max(ln(abs(u.x)-4.12,.03)*step(abs(u.y),7.),ln(abs(u.y)-6.92,.03)*step(abs(u.x),4.2)); c=mix(c,vec3(.85),l*.85); gr=.62+n*.15;`, { map: 'red_sand', rough: .7 }));
    // The table
    const top = plane(s, W * 2, L * 2, groundMat('pongtop', `c=vec3(.018,.12,.24); float e=max(ln(abs(u.x)-${(W - .01).toFixed(4)},.01),ln(abs(u.y)-${(L - .01).toFixed(4)},.01)); e=max(e,ln(u.x,.0025)); c=mix(c,vec3(.9),e); gr=.42;`, { map: 'red_sand', rough: .42 }), 0, 0, TOP); top.material.envMapIntensity = .5; const steel = std('#232a36', .4, .7), edge = std('#0d2c48', .5); box(s, W * 2, .028, L * 2, edge, 0, TOP - .0155, 0); for (const z of [-.95, -.18, .18, .95]) { for (const x of [-.6, .6]) box(s, .045, TOP - .04, .045, steel, x, (TOP - .04) / 2, z); box(s, 1.2, .04, .04, steel, 0, .3, z); }
    const c = document.createElement('canvas'); c.width = 1024; c.height = 90; const x = c.getContext('2d'); x.strokeStyle = '#0b1220'; x.lineWidth = 1.6; for (let i = 0; i <= 1024; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 90); x.stroke(); } for (let i = 0; i <= 90; i += 8) { x.beginPath(); x.moveTo(0, i); x.lineTo(1024, i); x.stroke(); } x.fillStyle = '#f6f6f2'; x.fillRect(0, 0, 1024, 11); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const net = this.net = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 + .3, NET), new THREE.MeshStandardMaterial({ map: t, transparent: true, side: THREE.DoubleSide, roughness: .8 })); net.position.y = TOP + NET / 2; net.castShadow = true; s.add(net); for (const q of [-1, 1]) box(s, .02, NET + .05, .03, steel, q * (W + .15), TOP + NET / 2 - .02, 0);
    // Barriers, stands and lights
    const wall = std('#16305c', .7); for (const [w, X, Z, r, txt] of [[8.4, 0, -7.4, 0, 1], [8.4, 0, 7.4, Math.PI, 1], [14.6, -4.6, 0, Math.PI / 2, 1], [14.6, 4.6, 0, -Math.PI / 2, 1]]) { const g = group(s, [X, 0, Z]); g.rotation.y = r; box(g, w, .72, .05, wall, 0, .36, 0); for (let i = 0; i < Math.round(w / 4.2); i++) { const b = sign('COUCH OPEN', 2.6, .46, { bg: '#16305c', fg: '#ffe7b8', size: .68 }); b.position.set((i - (Math.round(w / 4.2) - 1) / 2) * 4.2, .37, .03); g.add(b); } }
    const seats = []; for (const [X, Z, r, w] of [[-6.4, 0, -Math.PI / 2, 16], [6.4, 0, Math.PI / 2, 16], [0, -9.2, Math.PI, 13], [0, 9.2, 0, 13]]) seats.push(...stand(s, { x: X, z: Z, turn: r, w, rows: 8, y: .7, rise: .46, fill: .88, color: '#22283a', seat: '#2a4f8f', wall: '#121a2e' })); new Crowd(s, seats, .6);
    for (let i = -1; i < 2; i++) for (const q of [-3, 3]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.7, .06, .5), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 3.3, 3.1) })); l.position.set(q, 7.4, i * 4.6); s.add(l); } box(s, 40, .2, 40, std('#0b0f1a', .9), 0, 8.8, 0).castShadow = false;
  }
  #cans() { const m = [std('#e2392f', .3, .5), std('#2f6fd8', .3, .5)], lid = std('#d8dde3', .25, .9); this.cans = [-1, 1].map((q, i) => { const g = group(this.scene), c = new THREE.Mesh(new THREE.CylinderGeometry(.042, .042, .15, 28), m[i]), l = new THREE.Mesh(new THREE.CylinderGeometry(.037, .042, .012, 28), lid), l2 = l.clone(); l.position.y = .08; l2.position.y = -.08; l2.rotation.x = Math.PI; g.add(c, l, l2); g.children.forEach(o => { o.castShadow = true; }); g.home = V(q * .5, TOP + .086, -1.08); g.position.copy(g.home); return g; }); }
  props() { return [this.ball, ...(this.cans || [])]; }
  #board() { if (this.drill) return this.queue && hud.board(`<table>${this.queue.map(a => `<tr${this.who === a ? ' class="now"' : ''}><td class="n">${this.dot(a.per)}</td><td class="hot">${a.pts}</td><td>${this.who === a ? '❤️'.repeat(Math.max(0, a.lives)) : ''}</td></tr>`).join('')}</table>`); const S = this.score; hud.board(`<table>${this.sides.map((s, i) => `<tr${S.server === i ? ' class="now"' : ''}><td class="n">${s.map(q => this.dot(q.per)).join(' ')}${S.server === i ? ' 🏓' : ''}</td><td class="hot">${S.pts[i]}</td></tr>`).join('')}</table>`); }
  #names(i) { return this.sides[i].map(a => a.per.name).join(' & '); }
  /** Just above and behind the player. People on both sides each get their own half. */
  #watch(cut, k = 3.4) { const x = this.b?.p.x || 0, see = (i, half) => { const T = this.sides[i], s = i ? -1 : 1, m = T.reduce((q, a) => q + a.at.x, 0) / T.length, two = !!this.split; this.cam([clamp(m * .55, -.8, .8), two ? 3.05 : 2.95, s * (two ? 4.7 : 4.2)], [m * .25 + x * .06, .84, s * -.12], { k, fov: two ? 47 : 38, half, cut }); }; see(0, 0); if (this.split) see(1, 1); }

  *script() {
    yield* this.tune(); if (this.drill) return yield* this.#returns(); const { say, sfx } = this.ctx, S = this.score; hud.callout('TABLE TENNIS', `${this.#names(0)}  v  ${this.#names(1)}`); say(`${this.#names(0).replace('&', 'and')} versus ${this.#names(1).replace('&', 'and')}. First to ${this.len}.`); yield .1; this.cam([2.2, 2.5, 5], [0, .8, 0], { k: .9, fov: 40 }); yield 2.6; this.halves(this.sides.every(t => t.some(a => a.per.human))); this.#watch(true);
    for (;;) {
      if (this.wantTune) yield* this.tune(true); yield* this.#serve(); yield () => this.point != null; const won = this.point, hit = this.last, n = this.rally; hud.callout(this.why, n > 7 ? `${n} shot rally!` : '', 1.1); this.cheer(clamp(.35 + n * .06), n > 6 ? 'cheer' : 'clap'); const end = S.onPoint(won); if (hit?.side === won && (n > 9 || this.smashed && n > 4 || end) && this.t - this.hitAt < 2.6) { yield .5; yield* this.#again(hit); } for (const s of [0, 1]) for (const a of this.sides[s]) this.mood(a, s === won); yield .95;
      const r = S.point(won); this.#board(); if (r === 'match') break; const mp = [0, 1].find(i => S.onPoint(i)); if (mp != null) { hud.callout('MATCH POINT', this.#names(mp), 1.2); say('Match point.'); } else say(`${S.pts[S.server]}, ${S.pts[1 - S.server]}.`); yield .55;
    }
    const w = S.winner, a = this.sides[w][0], o = S.pts; this.halves(false); hud.callout('GAME!', this.#names(w), 3.6); say(`${this.#names(w).replace('&', 'and')} ${this.sides[w].length > 1 ? 'win' : 'wins'}!`); this.cheer(1); this.sides[w].forEach(q => this.mood(q, true)); this.cam([a.at.x + 1.2, 1.7, a.at.z + a.dir * 2.6], [a.at.x, 1.2, a.at.z], { k: 2.5, fov: 40 });
    if (this.people.length === 1) wins('pong', w === 0); yield* this.wrap('🏓', `${this.#names(w)} ${this.sides[w].length > 1 ? 'win' : 'wins'}!`, `${Math.max(...o)} – ${Math.min(...o)}`, this.people.map(q => this.sideOf(q) === w ? 'Winner!' : 'So close!'), 'pong', this.people.map(q => (o[this.sideOf(q)] / (o[0] + o[1]) - .15) / .7));
  }
  *#again(a) { const x = a.at.x, z = a.at.z, d = a.dir, q = x > 0 ? -1 : 1, b = this.ball.position; yield* this.replay({ at: this.hitAt, before: .45, after: .8, slow: .16, view: () => [[x + q * 1.5, 1.35, z + d * -.5], [lerp(x, b.x, .6), .95, lerp(z, b.z, .6)], 46] }); }

  // --- return challenge: a ball at a time, faster and faster, and two cans to knock over ---
  *#returns() {
    const { say, sfx } = this.ctx, old = best('pong-return'), F = this.sides[1][0]; hud.callout('RETURN CHALLENGE', old === 'New!' ? 'Three misses and you are out' : old, 2.8); say('Return challenge. Keep them coming back. Cans are worth five. Three misses and you are out.'); this.cam([2.2, 2.5, 5], [0, .8, 0], { k: .9, fov: 40 }); yield 3.4;
    for (const a of this.queue) {
      this.who = a; a.lives = 3; a.pts = 0; this.queue.forEach(q => { q.root.visible = q === a; }); this.sides[0] = [a]; a.at.set(0, 0, 2.05); this.rally = 0; this.#board(); this.#watch(true); if (this.queue.length > 1) { hud.callout(a.per.name.toUpperCase(), '', 1.2); say(`${a.per.name}.`); } yield 1.6; let n = 0;
      while (a.lives > 0 && n < 100) {
        const k = Math.min(1, n / 45), x = rand(-.55, .55), y = 1.02; this.phase = 'rally'; this.rally = n; this.point = null; this.serveBall = false; F.goal = V(x, 0, -2.05); F.play(x > 0 ? PBACK : PFORE, { rate: 1.6 }); yield HIT / 1.6; const spin = n > 12 ? rand(-.4, .8) : .2; this.sfxHit(.4); this.#send(F, V(x, y, -1.66), V(rand(-.55, .55) * (.5 + k * .5), 0, rand(.72, 1.12)), lerp(3.5, 6.2, k), spin); n++; const t0 = this.t;
        yield () => this.point != null || this.t - t0 > 4; if (this.point === 0) { a.pts++; if (a.pts % 10 === 0) { hud.callout(`${a.pts}!`, '', .8); this.cheer(.6, 'clap'); } } else { a.lives--; sfx('aww'); hud.callout(this.why, a.lives ? `${a.lives} left` : '', .9); yield .7; } this.#board(); yield Math.max(.12, .5 - k * .4);
      }
      hud.callout(`${a.pts} POINTS`, '', 1.8); this.cheer(a.pts > 25 ? 1 : .6); this.b = null; this.ball.visible = false; this.trail.clear(); this.plan = null; this.phase = 'wait'; this.mood(a, a.pts > 15); yield 2;
    }
    const s = this.queue.map(a => a.pts), top = Math.max(...s), w = this.queue[s.indexOf(top)], many = s.length > 1; this.who = null; this.queue.forEach(q => { q.root.visible = q === w; }); w.play(this.sides[0][0].clip?.c || PFORE); this.mood(w, true); hud.callout(many ? `${w.per.name.toUpperCase()} WINS!` : `${top} POINTS!`, many ? `${top} points` : '', 3.2); say(many ? `${w.per.name} wins with ${top}!` : `${top} points!`); const fresh = record('pong-return', top, `Best ${top} points`); yield* this.wrap('🏓', many ? `${w.per.name} wins!` : `${top} points`, fresh ? 'New record!' : best('pong-return'), s.map(v => `${v} points`), 'pong', s.map(v => v / 75));
  }

  // --- a point ---------------------------------------------------------------------------------------------------------
  *#serve() {
    const S = this.score, side = S.server, team = this.sides[side], a = this.server = team[(S.pts[0] + S.pts[1] >> 2) % team.length]; this.point = null; this.rally = 0; this.smashed = false; this.phase = 'ready'; this.b = null; this.plan = null; this.ball.visible = false; this.trail.clear(); this.cue.hide(); for (const q of this.sides.flat()) q.goal = V(q === a ? -q.dir * -.35 * a.hand * -1 : this.#home(q), 0, -q.dir * (q === a ? 1.95 : 2.1)); this.turn[1 - side] = (S.pts[0] + S.pts[1] >> 1) % this.sides[1 - side].length; this.#watch(false);
    yield () => this.sides.flat().every(q => !q.clip && q.at.distanceTo(q.goal) < .12); this.phase = 'serve'; this.ball.visible = true; const t0 = this.t, wait = rand(.7, 1.3); let hit = null; this.serveIt = s => { hit ||= s; };
    yield () => { if (!a.per.human && this.t - t0 > wait) hit ||= { p: rand(...a.ai.pow), d: rand(-1, 1), w: rand(-.4, .8), tap: true }; return hit; }; this.serveIt = null; this.phase = 'served'; if (hit.tap || !a.D) { a.tapped = true; a.play(PFORE, { blend: .06, rate: 1.2 }); yield HIT / 1.2; }
    const r = -a.dir, x = a.at.x + r * a.hand * .42, from = V(x, 1.0, a.at.z + a.dir * .42), v = lerp(3.4, 5.4, hit.p), spin = clamp(.15 - hit.w * a.hand * .8, -.6, .9), to = V(clamp(r * hit.d * .75, -.66, .66), 0, a.dir * lerp(.75, 1.15, hit.p)), mid = V(lerp(from.x, to.x, .3), 0, -a.dir * .78); this.phase = 'rally'; const b = sendPong(from, mid, v * 1.05, .2, -1); b.v.y = Math.min(b.v.y, .4); this.#go(a, b); this.serveBall = true; b.next = () => { const n = sendPong(b.p, to, v, spin, .03); b.v.copy(n.v); b.g = n.g; b.spin = spin; b.n = 0; b.next = null; this.serveBall = false; this.#assign(1 - side); }; this.sfxHit(.3); if (a.per.p) this.ctx.fx(a.per.p, 'hit');
  }
  sfxHit(p) { this.ctx.sfx(p > .85 ? 'smash' : 'paddle'); }
  #go(a, b) { this.b = b; b.side = a.side; this.last = a; this.hitAt = this.t; this.turn[a.side] = this.sides[a.side].length > 1 ? 1 - a.idx : 0; this.ball.visible = true; this.trail.clear(); this.plan = null; for (const q of this.sides[a.side]) { q.goal = V(this.double && q !== a ? this.#home(q) * .6 : this.double ? this.#home(q) * 1.5 : b.v.x * .06, 0, -q.dir * (this.double && q === a ? 2.6 : 2.1)); q.rush = false; } }
  #send(a, from, to, v, spin, loft) { this.#go(a, sendPong(from, to, v, spin, loft)); this.#assign(1 - a.side); }
  /** Where the ball will be nicest to hit, and with which side of the paddle. */
  #assign(side) {
    if (this.drill && side) return; const T = this.sides[side], a = T[this.turn[side] % T.length], q = { ...this.b, p: this.b.p.clone(), v: this.b.v.clone(), next: null }; let t = 0, best = null; while (t < 3) { flyPong(q, 1 / 240); t += 1 / 240; if (q.dead || q.f || q.n > 1) break; if (q.n === 1 && q.p.z * -a.dir > .95) { const c = Math.abs(q.p.y - 1.06) * 1.4 + Math.abs(Math.abs(q.p.z) - 1.72) * 1.1; if (!best || c < best.c) best = { c, t, p: q.p.clone() }; } } if (!best) return;
    const r = -a.dir, x = r * best.p.x, home = r * this.#home(a) * .5, fore = (x - home) * a.hand > -.1, stance = V(best.p.x - r * a.hand * (fore ? .6 : -.26), 0, -a.dir * Math.max(L + .28, Math.abs(best.p.z) + .5)), d = Math.hypot(stance.x - a.at.x, stance.z - a.at.z), speed = a.per.human ? 3.6 : a.ai.run; a.goal = stance; a.rush = true; this.plan = { a, at: this.t + best.t, p: best.p, fore, reach: d / speed < best.t + .12, high: best.p.y > 1.3, swung: null, ai: a.per.human ? null : { e: gauss() * a.ai.off * (1 + this.rally * .08 + clamp((this.b.v.length() - 5) / 5) * .5 + clamp(d / speed / best.t - .35) * 1.1 + (best.p.y > 1.3 ? -.3 : 0)), p: rand(...a.ai.pow) } };
  }
  #live(a, p, dt) {
    const c = a.clip?.c, P = this.plan?.a === a ? this.plan : null; if (c && c !== PFORE && c !== PBACK || this.point != null && !c || this.phase === 'wait') return null; if ((this.phase === 'serve' || this.phase === 'ready') && this.server === a) return { ...this.tilt(a, PONG), L: p.L };
    a.meets = !!P?.swung && !P.swung.miss; if (P && this.t > P.at - .6) a.side1 = P.fore; else if (!(a.hot > 0)) a.side1 = a.D[0] > (a.side1 ? -.25 : .25);
    return this.follow(a, p, dt, { clip: a.side1 ? LIVE.fore : LIVE.back, hit: HIT, base: PONG, lift: P ? clamp(P.p.y - 1.08, -.25, .6) : 0, stop: P && !P.done && (P.swung ? !P.swung.miss && this.t < P.swung.at + .02 : P.reach && this.t > P.at - this.window * 1.35 && this.t < P.at + .25), wind: P && P.at - this.t < .5 ? .5 : 0 });
  }
  input(per, s) {
    const a = this.sides.flat().find(q => q.per === per), P = this.plan; if (!a) return; if (s.kind === 'swing') a.tapped = !!s.tap; const go = () => P.fore ? PFORE : PBACK; if (s.kind === 'start') { if (P?.a === a && !P.swung && !P.early && s.at - P.at > -.24) { P.early = true; a.play(go(), { rate: 1.6, blend: .05 }); this.ctx.sfx('swish'); } return; } if (s.kind !== 'swing') return;
    if (this.phase === 'serve' && this.server === a) return this.serveIt?.(s); if (!P || P.a !== a || P.swung) { if (!a.clip && this.phase === 'rally') a.play(s.d * a.hand > 0 ? PBACK : PFORE); return; }
    const err = s.at - P.at; if (err < -this.window * 1.35) { P.hasty = err; return; } this.#swing(P, err, s.p, s.w);
  }
  #swing(P, err, p, w) {
    const a = P.a, H = a.per.human, miss = !P.reach || H && Math.abs(err) > this.window * 1.35; if (H && this.point == null) { this.learn(a.per, err); if (miss) this.timing(a.per, err / this.window, !P.reach ? 'Out of reach' : err < 0 ? 'Way too early' : 'Way too late', false); } P.swung = { err, p, w, miss, at: Math.max(this.t + .02, P.at + clamp(err, -.05, .09)) }; const left = P.swung.at - this.t; if (P.early && a.clip) { if (a.clip.t < HIT) a.clip.rate = clamp((HIT - a.clip.t) / left, .6, 4); } else a.play(P.fore ? PFORE : PBACK, { rate: clamp(HIT / left, .7, 4), blend: .05 });
  }
  /** Straight for the middle of the window, into the corners towards its edges, off the table beyond it. */
  #contact(P) {
    const { err, p, w } = P.swung, a = P.a, H = a.per.human, b = this.b, e = H ? err / this.window : P.ai.e, E = Math.abs(e), r = -a.dir, across = -r * a.hand * (P.fore ? 1 : -1), sweet = E < SWEET, turn = -w * a.hand * (P.fore ? 1 : -1), top = clamp(turn, -1, 1), smash = P.high && p > .45; let tx;
    if (H) { const k = Math.max(0, E - .12); tx = -Math.sign(e) * across * (E <= 1 ? k / .88 * (W - .1) : W + .05 + (E - 1) * .6); } else { const f = this.sides[1 - a.side], open = -Math.sign(f.reduce((s, q) => s + q.at.x, 0) || rand(-1, 1)); tx = (Math.random() < a.ai.brain ? open * rand(.35, .85) : rand(-.75, .75)) * (W - .1); if (E > 1) tx = Math.sign(tx) * (W + (E - 1) * .5); }
    const over = Math.max(0, p - .78) * Math.max(0, E - .55 - Math.max(0, top) * .35) * 3.4, long = !P.high && over > .12, spin = clamp(.25 + top * .75 + p * .1, -.6, 1), v = lerp(3.6, 7.4, p) * (smash ? 1.35 : 1) * (sweet ? 1.1 : 1 - E * .12) * (1 + this.heat * .35) * (spin < -.1 ? .8 : 1), loft = smash ? .02 : E > .7 ? .16 + (E - .7) * .55 : .035, depth = long ? L + .12 + over * .6 : clamp(lerp(.82, 1.22, p) - (spin < -.1 ? .15 : 0), .6, 1.24);
    this.rally++; this.#send(a, b.p.clone(), V(tx, 0, a.dir * depth), v, spin, loft); this.sfxHit(smash ? 1 : p); this.smashed = smash; this.fx.burst(this.b.p, ['#ffffff'], sweet || smash ? 14 : 4, { speed: sweet ? 3 : 1.5, size: .03, life: .22 }); if (smash) { hud.pop(this.split ? this.split[a.side] : this.camera, this.b.p, 'SMASH!', '#ffd84d'); this.jolt(.12); } if (sweet || smash) this.hitch(.035); if (a.per.p) this.ctx.fx(a.per.p, 'hit'); if (this.rally === 8 && !this.drill) this.ctx.sfx('gasp');
    if (H) { const kind = smash ? 'Smash!' : spin > .7 ? 'Topspin' : spin < -.1 ? 'Slice' : null; this.timing(a.per, e, E > 1 ? e < 0 ? 'Too early: wide' : 'Too late: wide' : long ? 'Too hard: long' : sweet ? `Perfect!${kind ? ` ${kind}` : ''}` : `${e < 0 ? 'Early' : 'Late'}: ${tx * across > 0 ? 'across' : 'down the line'}${kind ? ` · ${kind}` : ''}`, sweet && !long); }
  }
  #end(side, why) { if (this.point != null) return; this.point = side; this.why = why; this.plan = null; this.cue.hide(); if (!this.drill) this.phase = 'over'; this.sides.flat().forEach(a => { a.rush = false; }); }
  #canHit(dt) { for (const c of this.cans) { if (c.v) { c.v.y -= G * dt; c.position.addScaledVector(c.v, dt); c.rotation.x += dt * 9; c.rotation.z += dt * 5; if (this.t > c.back) { c.v = null; c.position.copy(c.home).setX(Math.sign(c.home.x) * rand(.22, .62)); c.rotation.set(0, 0, 0); } } else if (this.b && this.b.side === 0 && Math.hypot(this.b.p.x - c.position.x, this.b.p.z - c.position.z) < .042 + R + .035 && this.b.p.y < TOP + .2) { c.v = V(this.b.v.x * .3, 2.4, this.b.v.z * .45); c.back = this.t + 2.4; this.b.v.multiplyScalar(-.25); this.who.pts += 5; this.ctx.sfx('pin'); this.ctx.sfx('star'); hud.pop(this.camera, c.position, '+5', '#ffd84d'); this.#board(); this.#end(0, ''); } } }

  update(dt) {
    for (const a of this.sides.flat()) {
      const g = a.goal, d = g ? Math.hypot(g.x - a.at.x, g.z - a.at.z) : 0, P = this.plan?.a === a ? this.plan : null; let v = 0; if (d > .02) { const max = a.per.human ? 3.6 : a.ai.run; v = Math.min(max, P ? Math.max(1.6, d / Math.max(.05, P.at - this.t - .1)) : 2.2, d * 10); const k = Math.min(1, v * dt / d); a.dir2 = Math.atan2(-a.dir * (g.x - a.at.x), a.dir * (g.z - a.at.z)); a.at.x += (g.x - a.at.x) * k; a.at.z += (g.z - a.at.z) * k; } a.speed += ((v > .9 ? v : 0) - a.speed) * (1 - Math.exp(-dt * 14)); if (v > .3) a.heading = a.dir2;
      if (!a.clip) { const near = P && P.at - this.t < .5, b = Math.sin(this.t * 7 + a.side) * .012, s = near ? (P.fore ? PFORE : PBACK).keys[0][1] : PONG; a.hold({ ...s, hip: [s.hip[0], s.hip[1] + b, s.hip[2]], ...(this.server === a && ['ready', 'serve'].includes(this.phase) ? { L: [-.12, 1.02, -.42] } : {}) }, 13); }
      if (this.b && this.ball.visible) { const l = this.b.p; a.want = { ...a.want, hd: [clamp(Math.atan2(-(l.x - a.at.x) * -a.dir, (l.z - a.at.z) * a.dir), -.9, .9) * a.hand, clamp((l.y - 1.5) * .2, -.35, .3)] }; }
    }
    if (this.phase === 'serve' || this.phase === 'served' && this.server) { const a = this.server; this.ball.position.copy(a.spot(a.P.L)).add(V(0, .07 + (this.phase === 'served' ? .12 : Math.sin(this.t * 4) * .008), 0)); }
    if (this.cans) this.#canHit(dt); const b = this.b; if (!b || this.phase === 'served') return; const Q = this.plan; if (Q?.a.per.human && this.point == null && !Q.done) { const late = this.t - Q.at, lag = this.lag(Q.a.per); if (!Q.swung && late > lag + this.window * 1.35 + .1) { Q.done = true; this.timing(Q.a.per, Q.hasty ? -1.35 : 1.35, Q.hasty ? 'Too early' : 'No swing', false); } if (late > -.02 && late < lag + this.window + .08) dt *= .16; } // the TV is a beat behind the arm, so the ball waits for it
    const n = Math.max(1, Math.ceil(dt * 480));
    for (let i = 0; i < n; i++) {
      const ev = flyPong(b, dt / n); if (!ev) { if (this.point == null && Math.abs(b.p.z) > 5.5) this.#end(b.n ? b.side : 1 - b.side, b.n ? 'WINNER!' : 'OUT'); continue; } if (ev === 'net' || ev === 'cord') { this.ctx.sfx('net2'); continue; } this.ctx.sfx(ev === 'table' ? 'table' : 'tick2'); if (ev === 'table' && b.next) { b.next(); continue; } if (this.point != null) continue;
      const far = b.p.z * (b.side ? 1 : -1) > 0; if (ev === 'table') { this.fx.burst(b.p, ['#dfeaff'], 2, { kind: 'smoke', speed: .3, size: .05, life: .25, alpha: .3 }); if (b.n === 1) { if (!far || b.dead) this.#end(1 - b.side, 'NET'); else if (this.drill && !b.side) this.#end(0, ''); } else this.#end(b.side, 'WINNER!'); } else this.#end(b.n && !b.dead ? b.side : 1 - b.side, b.dead ? 'NET' : b.n ? this.smashed ? 'SMASHED IT!' : 'WINNER!' : 'OUT');
    }
    this.ball.position.copy(b.p); if (b.v.length() > 2.5 && b.p.y > .3) this.trail.add(b.p, this.camera); else this.trail.clear(); const P = this.plan;
    if (P && this.point == null) { if (P.ai && !P.swung && this.t > P.at - .16) { this.#swing(P, 0, P.ai.p, rand(-.7, .4) * P.a.hand * (P.fore ? 1 : -1)); if (Math.abs(P.ai.e) > 1.5) P.swung.miss = true; } if (P.swung && !P.swung.miss && this.t >= P.swung.at && b.n === 1) this.#contact(P); else if (P.a.per.human && !P.swung && !P.done) this.cue.half = this.split ? P.a.side : null, this.cue.show(P.p, P.at - this.t, this.window, this.camera, 1); else this.cue.hide(); } else this.cue.hide();
    if (this.phase === 'rally' && !this.showing) this.#watch(false);
  }
  ui(p) {
    const base = { ctl: 'sport', title: '🏓 Table Tennis', color: p.color, turn: 1 }, a = this.sides.flat().find(q => q.per.p === p); if (!a) return { ...base, pad: { mode: 'none', icon: '🏓', label: 'You’re up soon' } }; if (this.server === a && this.phase === 'serve') return { ...base, hint: 'Your serve. Swing the way you want it to go.', pad: { mode: 'swing', icon: '🏓', label: 'Serve!', tip: 'Tapping works too' } };
    return { ...base, hint: 'Small swings! Hit as the ring closes. A little early or late steers it to the corners.', pad: { mode: 'swing', icon: '🏓', label: 'Swing!', tip: 'Roll your wrist over for topspin, open it for slice. Smash the high ones.' } };
  }
}
