// Tennis. You run by yourself; when and how you swing decides everything else.
import { Sport, THREE, V, clamp, lerp, rand, pick, group, hud, extra, Trail, Cue, Crowd, stand, plane, groundMat, box, std, sign, ball, outdoors, wins, record, best } from './common.js';
import { TennisScore } from './rules.js';
import { TENNIS, FOREHAND, BACKHAND, TOSS, SERVE, racket } from './moves.js';
import { mixPose } from './athlete.js';
const LIVE = { fore: { c: FOREHAND, to: .55 }, back: { c: BACKHAND, to: .55 }, serve: { c: SERVE, to: .45 } };

export const load = () => extra(['leafy_grass', 'red_sand']);
const LEN = 11.885, SVC = 6.4, NET = .95, R = .045, G = 9.81, v0 = V(), gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
const AI = [{ off: .12, run: 4.6, pow: [.15, .45], brain: .2, serve: .11 }, { off: .085, run: 5.4, pow: [.3, .75], brain: .55, serve: .075 }, { off: .055, run: 6.3, pow: [.5, 1], brain: .9, serve: .045 }], WINDOW = [.17, .14, .115], HUMAN = [.23, .185, .15], SERVE_AT = .92, RUN = 5.9;

export default class Tennis extends Sport {
  static music = 'sports';
  constructor(ctx) {
    super(ctx); const P = this.people, sides = [[], []]; P.forEach((q, i) => sides[P.length === 1 ? 0 : i % 2].push(q));
    if (this.drill = this.len === 'target') { sides[0] = P; sides[1] = []; } else if (P.length === 1) sides[1].push(this.bot()); if (!this.drill && P.length === 3) { sides[1].push(this.bot()); }
    this.double = !this.drill && sides[0].length > 1; this.W = this.double ? 5.485 : 4.115; this.score = new TennisScore(+this.len);
    this.#court(); this.sides = sides.map((s, i) => s.map((per, j) => { const a = this.athlete(per, { tool: racket(per.color), lite: i === 1 && !per.p, shorts: i ? '#23304f' : '#2b3650' }); a.side = i; a.idx = j; a.dir = i ? 1 : -1; a.root.rotation.y = i ? Math.PI : 0; a.at = a.root.position; a.hold(TENNIS); a.flat = Math.PI / 2; this.alive(a, (p, dt) => this.#live(a, p, dt), { tip: .5 }); a.ai = AI[this.level]; a.at.set(this.#homeX(a), 0, -a.dir * 12.4); return a; }));
    this.ball = ball(R * 1.35, '#d9f13c', { rough: .85, draw: x => { x.strokeStyle = '#f6f9e6'; x.lineWidth = 9; x.beginPath(); for (let i = 0; i <= 512; i += 8) x.lineTo(i, 128 + Math.sin(i / 512 * Math.PI * 4) * 62); x.stroke(); } }); this.scene.add(this.ball); this.trail = new Trail(this.scene, '#eaff7a', .045); this.b = null; this.ring = new THREE.Mesh(new THREE.RingGeometry(.2, .27, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff36b', transparent: true, opacity: 0, depthWrite: false })); this.ring.position.y = .02; this.scene.add(this.ring); this.cue = new Cue(this.scene, .24); this.sides[1].forEach(a => { a.far = true; }); if (this.drill) { this.queue = this.sides[0]; this.sides = [[], []]; this.queue.forEach(a => { a.root.visible = false; a.pts = 0; }); this.#machine(); }
    this.cam([0, 5.1, 21.5], [0, .4, 1], { cut: true, fov: 38 }); this.#board();
  }
  /** Long rallies build: the ball comes back faster and there is less room for error, so somebody cracks. */
  get heat() { return this.phase === 'rally' ? clamp((this.rally - 3) / (this.double ? 9 : 13)) : 0; }
  get window() { return HUMAN[this.level] * (1 - this.heat * .5); }
  /** Which end the TV watches from. People playing each other each get it at their back for the games they serve. */
  near = 0;
  #ends(side) {
    if (side === this.near) return false; this.near = side; const l = this.sun, d = l.userData.dir; d.x *= -1; d.z *= -1; l.position.copy(d).add(l.target.position); this.sky ||= this.scene.children.find(o => o.renderOrder === -10); this.sky.rotation.y = side ? Math.PI : 0; this.scene.environmentRotation.y += Math.PI; return true; // the light turns too, so neither end plays into the sun
  }
  /** Close behind the player when the far side is the computer. When people play each other: over the server's shoulder, then a little higher and further back for the rally, so both are a fair size. */
  #watch(x, k = 2.6, serving = false, cut = false) {
    if (this.sides[1].some(a => a.per.human)) { const s = this.near ? -1 : 1; return serving ? this.cam([clamp(x * .75, -2, 2), 4.7, s * 21.6], [clamp(x * .1, -.5, .5), .5, s * 1.5], { k: 3, fov: 37, cut }) : this.cam([clamp(x * .15, -.9, .9), 8, s * 31], [clamp(x * .12, -.8, .8), .2, s * 1.7], { k: 1.5, fov: 27.5 }); }
    const N = this.sides[0], m = N.reduce((s, a) => s + a.at.x, 0) / N.length, wide = N.length > 1, z = Math.max(12, ...N.map(a => a.at.z)); this.cam([clamp(m * .72 + x * .06, -4.4, 4.4), wide ? 4.5 : 3.9, z + (wide ? 8.2 : 7.4)], [clamp(m * .62 + x * .08, -3.8, 3.8), .35, z - 10], { k, fov: 41 }); }
  pace(a) { return (a.per.human ? RUN : a.ai.run) * (this.double ? .74 : 1); }
  #homeX(a) { return this.sides?.[a.side].length > 1 || this.double ? (a.idx ? 1 : -1) * 2.4 * -a.dir : 0; }
  #court() {
    const s = this.scene; this.sun = outdoors(this, { sun: [-26, 40, 20], area: 25, exposure: 1.12, power: 3.7 });
    plane(s, 60, 74, groundMat('court', `float n=texture2D(gD,u*.09).a, f=texture2D(gN,u*1.7).x; vec3 inn=vec3(.035,.115,.30), out2=vec3(.03,.17,.135); float court=box(u,vec2(0.),vec2(5.485,11.885)); c=mix(out2,inn,court)*(.86+n*.28); gn=(texture2D(gN,u*1.7).xy*2.-1.)*.35*(1.-smoothstep(6.,30.,length(vViewPosition))); gr=.72+n*.12;
      float a=0.; a=max(a,ln(abs(u.x)-5.46,.025)*step(abs(u.y),11.885)); a=max(a,ln(abs(u.x)-4.09,.025)*step(abs(u.y),11.885)); a=max(a,ln(abs(u.y)-11.835,.05)*step(abs(u.x),5.485)); a=max(a,ln(abs(u.y)-6.4,.025)*step(abs(u.x),4.115)); a=max(a,ln(u.x,.025)*step(abs(u.y),6.4)); a=max(a,ln(u.x,.025)*step(11.735,abs(u.y))*step(abs(u.y),11.885)); c=mix(c,vec3(.86,.88,.88),a*.95);`, { map: 'red_sand', rough: .75 }));
    // Net
    const c = document.createElement('canvas'); c.width = 1024; c.height = 96; const x = c.getContext('2d'); x.strokeStyle = '#10151c'; x.lineWidth = 2; for (let i = 0; i <= 1024; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 96); x.stroke(); } for (let i = 0; i <= 96; i += 8) { x.beginPath(); x.moveTo(0, i); x.lineTo(1024, i); x.stroke(); } x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, 1024, 8); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const g = new THREE.PlaneGeometry(12.8, 1, 40, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = Math.abs(p.getX(i)) / 6.4; if (p.getY(i) > 0) p.setY(i, lerp(.42, .57, k * k)); } const net = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, transparent: true, side: THREE.DoubleSide, roughness: .8 })); net.position.y = .5; net.castShadow = true; s.add(net); this.net = net;
    const steel = std('#1d2a38', .35, .6); for (const q of [-1, 1]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.12, 16), steel); m.position.set(q * 6.4, .56, 0); m.castShadow = true; s.add(m); } box(s, .06, .93, .012, std('#f1f1ec', .8), 0, .46, 0);
    // Umpire's chair, benches and the stands
    const w = std('#eef0ee', .5); for (const [dx, dz] of [[-.4, -.4], [.4, -.4], [-.4, .4], [.4, .4]]) box(s, .06, 1.9, .06, w, 7.6 + dx, .95, dz); box(s, 1, .08, 1, w, 7.6, 1.9, 0); box(s, .06, .8, .9, w, 8.05, 2.3, 0); const ump = this.athlete({ ...this.bot('#eceff2') }, { lite: true, shorts: '#2a3140', shirt: '#eceff2' }); this.cast.splice(this.cast.indexOf(ump), 1); this.ump = ump; ump.hold({ hip: [0, -.42, 0], fR: [.12, .5, -.42, 0, 0], fL: [-.12, .5, -.42, 0, 0], R: [.16, .62, -.34], L: [-.16, .62, -.34] }, 99); ump.root.position.set(7.75, 1.2, 0); ump.root.rotation.y = Math.PI / 2; for (const z of [-4, 4]) { box(s, .45, .08, 1.8, w, 8, .45, z); box(s, .4, .45, .1, w, 8, .22, z - .7); box(s, .4, .45, .1, w, 8, .22, z + .7); }
    const people = []; for (const [xx, z, turn, ww, rows] of [[-11.5, 0, -Math.PI / 2, 34, 8], [11.5, 0, Math.PI / 2, 34, 8]]) people.push(...stand(s, { x: xx, z, turn, w: ww, rows, wall: '#12463e', y: 1.15, fill: .84, color: '#b9bec4', seat: '#1f4f86' })); new Crowd(s, people);
    // Both ends are the same. The one behind the camera is hidden.
    this.stands = [1, -1].map(q => { const g = group(s); new Crowd(g, stand(g, { x: 0, z: q * 20.5, turn: q > 0 ? 0 : Math.PI, w: 30, rows: 9, wall: '#12463e', y: 1.15, fill: .84, color: '#b9bec4', seat: '#1f4f86' })); const e = sign('COUCH SPORTS OPEN', 14, 1.05, { bg: '#0e3a34', fg: '#eaf4e4', size: .66 }); e.position.set(0, .62, q * 19.9); e.rotation.y = q > 0 ? Math.PI : 0; g.add(e); for (const xx of [-20, 20]) { box(g, .3, 13, .3, steel, xx, 6.5, q * 26); const h = box(g, 3, 1.4, .3, steel, xx, 13, q * 26); h.lookAt(0, 0, 0); } return g; });
    for (const q of [-1, 1]) { const b = sign('COUCH SPORTS', 7, .8, { bg: '#0e3a34', fg: '#eaf4e4', size: .6 }); b.position.set(q * 10.9, .6, -5); b.rotation.y = -q * Math.PI / 2; s.add(b); }
  }
  // --- target practice ---
  #machine() {
    const s = this.scene, g = group(s, [0, 0, -11.9]), m = std('#e8543f', .4, .1), d = std('#20262f', .5, .4); box(g, .62, .7, .7, m, 0, .62, 0); for (const q of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .07, 24).rotateZ(Math.PI / 2), d); w.position.set(q * .36, .17, .1); w.castShadow = true; g.add(w); } const hop = new THREE.Mesh(new THREE.CylinderGeometry(.42, .26, .4, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#20262f', side: THREE.DoubleSide, roughness: .6 })); hop.position.y = 1.16; hop.castShadow = true; g.add(hop); for (let i = 0; i < 14; i++) { const b = ball(R * 1.35, '#d9f13c', { rough: .85 }); b.position.set(rand(-.25, .25), 1.24 + rand(0, .07), rand(-.25, .25)); g.add(b); }
    this.tube = new THREE.Mesh(new THREE.CylinderGeometry(.075, .095, .5, 20).rotateX(Math.PI / 2), d); this.tube.position.set(0, .8, .5); g.add(this.tube); this.gun = g;
    this.mark = group(s); for (const [r0, r1, c] of [[0, 1, '#ffd84d'], [1, 2, '#ff6b57'], [2, 3, '#f4f4ee']]) { const q = new THREE.Mesh(new THREE.RingGeometry(r0, r1 - .04, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .62, depthWrite: false })); q.position.y = .012; q.renderOrder = 1; this.mark.add(q); } this.mark.visible = false; this.who = null;
  }
  *#practice() {
    const { say, sfx } = this.ctx, N = 12, old = best('tennis-target'); hud.callout('TARGET PRACTICE', old === 'New!' ? `${N} balls each` : old, 2.6); say('Target practice. Land the ball on the target.'); this.cam([-9, 3.2, 17], [0, 1, 4], { cut: true, fov: 40 }); yield .1; this.sides = [[this.queue[0]], []]; this.queue[0].root.visible = true; this.#watch(0, 1.1); yield 2.6;
    for (const a of this.queue) {
      this.queue.forEach(q => { q.root.visible = q === a; }); this.sides = [[a], []]; a.at.set(0, 0, 12.4); a.goal = null; this.who = a; a.left = N; let run = 0; this.#board(); if (this.queue.length > 1) { hud.callout(a.per.name.toUpperCase(), 'On court', 1.5); say(`${a.per.name}, on court.`); yield 1.6; }
      for (let i = 0; i < N; i++) {
        if (i % 3 === 0) { const x = [0, 2.4, -2.4, 2.9][i / 3 | 0] * (Math.random() < .5 ? 1 : -1), z = -[8.6, 8.4, 9.2, 9.6][i / 3 | 0]; this.mark.position.set(x, 0, z); this.mark.visible = true; sfx('pop'); yield .7; }
        this.point = null; this.phase = 'rally'; this.rally = 0; this.landed = null; const x = rand(-1.2, 1.2) * (.6 + i * .12), M = { side: 1, dir: 1, per: {} }; this.tube.rotation.y = Math.atan2(x, 20); sfx('racket'); this.#send(M, V(0, .8, -11.1), V(x, 0, rand(7.4, 8.8)), 16 + i * .55, .15); a.left--; this.#board();
        const t0 = this.t; yield () => this.landed || this.point != null || this.t - t0 > 5; const L = this.landed; if (L) { const d = Math.hypot(L.x - this.mark.position.x, L.z - this.mark.position.z), base = !L.good ? 0 : d < 1 ? 100 : d < 2 ? 50 : d < 3 ? 25 : 5; run = d < 1 && L.good ? run + 1 : 0; const got = base + (run > 1 ? (run - 1) * 25 : 0); a.pts += got; hud.pop(this.camera, V(L.x, .4, L.z), got ? `+${got}` : L.why || 'OUT', base >= 50 ? '#ffd84d' : '#fff'); if (base >= 100) { sfx('star'); this.cheer(.7, 'clap'); if (run > 1) hud.callout(`${run} IN A ROW!`, '', .9); } else sfx(base ? 'pop' : 'aww'); this.#board(); }
        yield () => this.point != null || this.t - t0 > 5 || this.b.n > 1; this.phase = 'over'; this.plan = null; yield .45;
      }
      this.b = null; this.ball.visible = false; this.trail.clear(); this.mood(a, a.pts > N * 35); yield 1.5;
    }
    this.mark.visible = false; const s = this.queue.map(a => a.pts), top = Math.max(...s), w = this.queue[s.indexOf(top)], many = s.length > 1; this.who = null; this.queue.forEach(q => { q.root.visible = q === w; }); this.sides = [[w], []]; this.#board(); this.cheer(1); this.mood(w, true); hud.callout(many ? `${w.per.name.toUpperCase()} WINS!` : `${top} POINTS!`, many ? `${top} points` : '', 3.4); say(many ? `${w.per.name} wins with ${top} points!` : `${top} points!`);
    const fresh = record('tennis-target', top, `Best ${top} points`); yield* this.wrap('🎯', many ? `${w.per.name} wins!` : `${top} points`, fresh ? 'New record!' : best('tennis-target'), s.map(v => `${v} points`), 'tennis', s.map(v => v / (N * 65)));
  }
  #board() { if (this.drill) return this.queue && hud.board(`<table>${this.queue.map(q => `<tr${this.who === q ? ' class="now"' : ''}><td class="n">${this.dot(q.per)}</td><td class="hot">${q.pts}</td>${this.who === q ? `<td>${q.left} left</td>` : '<td></td>'}</tr>`).join('')}</table>`); const [a, b] = this.sides, S = this.score, n = S.names(), row = (s, i) => `<tr${S.server === i ? ' class="now"' : ''}><td class="n">${s.map(q => this.dot(q.per)).join(' ')}${S.server === i ? ' 🎾' : ''}</td><td>${S.games[i]}</td><td class="hot">${n[i]}</td></tr>`; hud.board(`<table>${row(a, 0)}${row(b, 1)}</table>`); }

  *script() {
    yield* this.tune(); if (this.drill) return yield* this.#practice(); const { say, sfx } = this.ctx; hud.callout('TENNIS', this.sides.map(s => s.map(a => a.per.name).join(' & ')).join('  v  ')); say(`${this.sides.map(s => s.map(a => a.per.name).join(' and ')).join(' versus ')}. ${this.score.games.length && 'First to ' + this.len + (this.len === '1' ? ' game.' : ' games.')}`); this.cam([-9, 3.2, 17], [0, 1, 4], { cut: true, fov: 40 }); yield .1; this.#watch(0, 1.1); yield 3.2;
    for (;;) {
      if (this.wantTune) yield* this.tune(true); const S = this.score; this.fault = 0; let won = null;
      while (won == null) { yield* this.#serve(); yield () => this.point != null; if (this.point === 'fault') { this.fault++; sfx('aww'); if (this.fault > 1) { won = 1 - S.server; hud.callout('DOUBLE FAULT', '', 1.5); say('Double fault.'); } else { hud.callout('FAULT', this.why, 1.2); say('Fault.'); } yield 1.1; } else won = this.point; }
      const hit = this.last, rally = this.rally; if (this.why && this.fault < 2) hud.callout(this.why, rally > 5 ? `${rally} shot rally!` : '', 1.5); this.cheer(clamp(.4 + rally * .1), rally > 3 ? 'cheer' : 'clap'); const great = this.fault < 2 && hit && hit.side === won && (rally > 5 || this.why === 'ACE!' && this.speed > 36 || this.score.onPoint(won) === 'match') && this.t - this.hitAt < 3.2; if (great) { yield .5; yield* this.#again(hit); } for (const s of [0, 1]) for (const a of this.sides[s]) this.mood(a, s === won); yield 1.5;
      (this.took ||= [0, 0])[won]++; const r = S.point(won); this.#board(); if (r === 'match') break; if (r === 'game') { hud.callout(`GAME ${this.#names(won)}`, `${S.games[0]} – ${S.games[1]}`, 2.2); say(`Game, ${this.#names(won)}. ${S.games[won]} games to ${S.games[1 - won]}.`); yield 2.4; } else { const call = S.call(), mp = [0, 1].find(i => S.onPoint(i) === 'match'); say(call + (mp != null ? `. Match point, ${this.#names(mp)}.` : '.')); if (mp != null) hud.callout('MATCH POINT', this.#names(mp), 1.4); yield 1; }
    }
    const w = this.score.winner; hud.callout('GAME, SET, MATCH!', this.#names(w), 4); say(`Game, set and match, ${this.#names(w)}!`); this.cheer(1); this.sides[w].forEach(a => this.mood(a, true)); const a = this.sides[w][0]; this.cam([a.at.x + 1.6 * -a.dir * .6, 1.7, a.at.z + a.dir * 3.4], [a.at.x, 1.25, a.at.z], { k: 2.2, fov: 40 });
    if (this.people.length === 1) wins('tennis', w === 0); const g = this.score.games; yield* this.wrap('🏆', `${this.#names(w)} ${this.sides[w].length > 1 ? 'win' : 'wins'}!`, `${Math.max(...g)} – ${Math.min(...g)} in games`, this.people.map(q => this.sides[w].some(s => s.per === q) ? 'Winner!' : 'So close!'), 'tennis', this.people.map(q => (this.took[+this.sides[1].some(s => s.per === q)] / (this.took[0] + this.took[1]) - .15) / .7));
  }
  /** The winning shot again, from beside whoever hit it. */
  *#again(a) { const x = a.at.x, z = a.at.z, d = a.dir, q = x > 0 ? -1 : 1, b = this.ball.position; const from = this.film?.find(f => f.t >= this.hitAt)?.cast.find(c => c[0] === a), X = from ? from[3] : x, Z = from ? from[5] : z; yield* this.replay({ at: this.hitAt, before: .55, after: 1.15, view: t => t < .12 ? [[X + q * 2.1, 1.15, Z + d * 3.1], [X, 1.25, Z], 42] : [[X + q * 2.1, 1.5, Z + d * 3.1], [lerp(X, b.x, .85), Math.max(.5, b.y), lerp(Z, b.z, .85)], 40] }); }
  #names(i) { return this.sides[i].map(a => a.per.name).join(' & '); }

  // --- serving ----------------------------------------------------------------------------------------------------------
  *#serve() {
    const S = this.score, side = S.server, team = this.sides[side], a = this.server = team[(S.games[0] + S.games[1] >> 1) % team.length], left = S.left, o = 1 - side; this.point = null; this.rally = 0; this.phase = 'ready'; this.b = null; this.plan = null; this.ball.visible = false; this.trail.clear(); this.ring.material.opacity = 0;
    a.goal = V((left ? -1 : 1) * -a.dir * 1.0, 0, -a.dir * 12.15); for (const q of team) if (q !== a) q.goal = V((left ? 1 : -1) * -a.dir * 2.2, 0, -a.dir * 4.2); const rx = (left ? -1 : 1) * a.dir * -2.9; this.sides[o].forEach((q, i, l) => { const mine = l.length < 2 || i === (S.pts[0] + S.pts[1]) % 2; q.goal = V(mine ? -rx * 1.05 : rx * .75, 0, -q.dir * (mine ? 12.7 : 5)); }); this.serveBox = -Math.sign(rx);
    if (this.sides.every(t => t.some(q => q.per.human))) { const turned = this.#ends(side); this.#watch(a.goal.x, 2, true, turned); if (turned && S.games[0] + S.games[1]) hud.callout(`${a.per.name.toUpperCase()} TO SERVE`, '', 1.4); } else this.#watch(a.side ? 0 : a.goal.x, 2); yield () => [...team, ...this.sides[o]].every(q => !q.clip && q.at.distanceTo(q.goal) < .25); a.hold({ ...TENNIS, ...TOSS.keys[0][1] }, 8); this.phase = 'toss'; this.tossAt = null; this.serveAt = null; const t0 = this.t; const auto = () => !a.per.human; let aiErr = 0;
    yield () => { if (auto() && this.t - t0 > 1.1 && this.tossAt == null) { this.#toss(a); aiErr = gauss() * a.ai.serve; } return this.tossAt != null; };
    yield () => {
      const k = this.t - this.tossAt; if (auto() && k > .86 + aiErr && !this.serveAt) this.#strike(a, aiErr, rand(...a.ai.pow));
      if (this.serveAt && this.t >= this.serveAt) { this.#launchServe(a); return true; }
      if (k > 1.75) { this.phase = 'toss'; this.tossAt = null; this.ball.visible = false; a.stop(); a.hold({ ...TENNIS, ...TOSS.keys[0][1] }, 8); } return this.tossAt == null; };
    if (this.tossAt == null) yield* this.#serve();
  }
  #toss(a) { this.tossAt = this.t; this.phase = 'strike'; a.play(TOSS); this.ctx.sfx('toss'); }
  #strike(a, err, p, w = 0) { this.serveAt = Math.max(this.t + .1, this.tossAt + SERVE_AT + clamp(err, -.14, .16)); this.hitting = { err, p, w }; if (!(a.clip?.c === SERVE)) a.play(SERVE, { rate: .16 / (this.serveAt - this.t) > 1.6 ? 1.6 : 1 }); this.ctx.sfx('swishbig'); }
  #launchServe(a) {
    const { err, p, w = 0 } = this.hitting, from = a.at.clone().add(V(-a.dir * a.hand * .22, 2.5, a.dir * .3)), e = Math.abs(err), v = lerp(19, 47, p), wide = clamp(-err / .11, -1, 1); this.phase = 'rally'; const H = a.per.human, q = err / (HUMAN[this.level] * .85), long = H && p > .88 && Math.abs(q) > .55, bad = H ? Math.abs(q) > 1 || long : e > .15 || p > .93 && e > .09; if (H) { this.learn(a.per, err); const kmh = `${Math.round(v * 3.6)} km/h`; this.timing(a.per, q, bad ? long ? 'Too hard, too loose' : q < 0 ? 'Too early' : 'Too late' : Math.abs(q) < .3 ? `Perfect! ${kmh}` : `${q < 0 ? 'Early' : 'Late'} · ${kmh}`); if (!bad && Math.abs(q) < .3) this.hitch(.05); }
    const to = V(this.serveBox * (2.05 + wide * 1.75 * this.serveBox * a.dir * -1), 0, a.dir * (bad ? SVC + (H ? .8 : rand(.4, 1.6)) : 5.1 + p * .7)); this.#send(a, from, to, v, .1, true, bad && err < 0); this.ctx.sfx(p > .6 ? 'smash' : 'racket'); if (a.per.p) this.ctx.fx(a.per.p, 'hit'); this.speed = v; if (v > 36) hud.pop(this.camera, from, `${Math.round(v * 3.6)} km/h`, '#fff36b');
  }

  // --- the ball ------------------------------------------------------------------------------------------------------------
  /** Hit from one place to another at a given pace. Slow balls are lifted enough to clear the net; badly timed ones are not. */
  #send(a, from, to, v, spin, serve = false, low = false) {
    const g = G * (1 + spin * .8), d = Math.hypot(to.x - from.x, to.z - from.z); let T = d / v, vy, n = 0; const kz = clamp(Math.abs(from.z) / Math.abs(to.z - from.z));
    for (; ;) { vy = (R - from.y + g * T * T / 2) / T; const t = T * kz, y = from.y + vy * t - g * t * t / 2; if (low || y > NET + .16 || n++ > 60) break; T *= 1.035; } if (low) vy -= rand(.8, 1.8);
    this.b = { p: from.clone(), v: V((to.x - from.x) / T, vy, (to.z - from.z) / T), g, spin, side: a.side, serve, n: 0 }; this.hitAt = this.t; this.last = a; this.ball.visible = true; this.trail.clear(); this.plan = null; this.#assign(1 - a.side); for (const q of this.sides[a.side]) q.goal = V(this.double ? this.#homeX(q) : this.b.v.x * T * .12, 0, -q.dir * (this.double && q !== a && q.at.z * -q.dir < 7 ? 4.2 : 12.4));
  }
  #fly(b, dt) {
    const z0 = b.p.z; b.v.y -= b.g * dt; b.p.addScaledVector(b.v, dt); let ev = null;
    if (z0 * b.p.z <= 0 && !b.over) { b.over = true; const h = lerp(.914, 1.07, clamp(Math.abs(b.p.x) / 6.4) ** 2); if (Math.abs(b.p.x) < 6.4 && b.p.y < h - .02) { b.v.z *= -.06; b.v.x *= .2; b.v.y = Math.min(b.v.y, 0); b.p.z = Math.sign(z0 || 1) * .06; ev = 'net'; b.dead = true; } else if (Math.abs(b.p.x) < 6.4 && b.p.y < h + R) { b.v.y = Math.abs(b.v.y) * .4 + .8; b.v.z *= .55; ev = 'cord'; } }
    if (b.p.y < R && b.v.y < 0) { b.p.y = R; b.v.y *= -(.74 - Math.max(0, -b.spin) * .25); const k = .74 + clamp(b.spin, -.3, .8) * .12; b.v.x *= k; b.v.z *= k; b.g = G; b.n++; ev = ev || 'bounce'; } return ev;
  }
  /** Work out where the ball will be comfortable to hit and who should go. */
  #assign(side) {
    const b = this.b, q = { ...b, p: b.p.clone(), v: b.v.clone() }, opts = []; let t = 0, bounceAt = 0; while (t < 4 && q.n < 2 && !q.dead) { this.#fly(q, 1 / 120); t += 1 / 120; if (q.n === 1) { bounceAt ||= t; if (!this.first) this.first = q.p.clone(); if (Math.round(t * 120) % 3 === 0 && t > bounceAt + .1) opts.push({ t, p: q.p.clone(), y: q.p.y }); } } this.first = null; if (q.dead && !opts.length) return;
    let best = null; for (const a of this.sides[side]) { const speed = this.pace(a); for (const o of opts) { const x = a.dir * o.p.x * -1; /* to the player's own right */ const me = -a.dir * a.at.x, right = x > me - .15 * a.hand, fore = right === a.hand > 0, stance = V(o.p.x + a.dir * (right ? 1 : -1) * (fore ? .82 : .72), 0, o.p.z - a.dir * .5), d = Math.hypot(stance.x - a.at.x, stance.z - a.at.z), late = d / speed + .3 - o.t, cost = Math.max(0, late) * 30 + Math.abs(o.y - 1) * 1.6 + d * .12 + o.t * .35 + (this.double && Math.sign(o.p.x) !== Math.sign(this.#homeX(a)) ? 1.2 : 0); if (!best || cost < best.cost) best = { cost, a, o, fore, right, stance, late }; } }
    if (!best) return; const a = best.a; this.plan = { a, at: this.t + best.o.t, p: best.o.p, fore: best.fore, right: best.right, reach: best.late < .1, swung: null }; a.goal = best.stance; a.rush = true; if (!a.per.human) this.plan.ai = { err: gauss() * a.ai.off * (.85 + this.rally * .08 + clamp((b.v.length() - 14) / 20) * .7 + clamp(1 + best.late * 2) * .5), p: rand(...a.ai.pow) };
  }
  /** The racket is the phone: the same angle, the same roll, all the way through the swing. */
  #live(a, p, dt) {
    const c = a.clip?.c, P = this.plan?.a === a ? this.plan : null; if (c && ![FOREHAND, BACKHAND, TOSS, SERVE].includes(c) || this.point != null && !c) return null;
    if (this.server === a && (this.phase === 'toss' || this.phase === 'strike' && !this.serveAt)) { const k = c ? .85 : 1, d = a.D; return { ...p, tl: p.tl.map((v, i) => lerp(v, d[i], k)), R: p.R.map((v, i) => v + d[i] * .12 + a.H[i] * .4), face: a.F }; }
    if (c === SERVE) { a.meets = !!this.hitting; return this.follow(a, p, dt, { clip: LIVE.serve, hit: .16, base: TENNIS, swinging: true, stop: this.t < this.serveAt + .02 }); }
    a.meets = !!P?.swung && !P.swung.miss; if (P && this.t > P.at - .75) a.side1 = P.fore; else if (!(a.hot > 0)) a.side1 = a.D[0] > (a.side1 ? -.25 : .25); /* nothing coming: whichever side the racket is on */
    return this.follow(a, p, dt, { clip: a.side1 ? LIVE.fore : LIVE.back, hit: .2, base: TENNIS, lift: P ? clamp(P.p.y - 1.05, -.5, .6) : 0, stop: P && !P.done && (P.swung ? !P.swung.miss && this.t < P.swung.at + .02 : P.reach && this.t > P.at - this.window * 1.35 && this.t < P.at + .3), wind: P && P.at - this.t < .75 ? .55 : 0 });
  }
  input(per, s) {
    const a = [...this.sides[0], ...this.sides[1]].find(q => q.per === per), P = this.plan; if (!a) return; if (s.kind === 'swing') a.tapped = !!s.tap;
    if (s.kind === 'start') { // the arm is moving but has not peaked: get the racket going now so it meets the ball
      if (P?.a === a && !P.swung && !P.early && s.at - P.at > -.27) { P.early = true; a.play(P.fore ? FOREHAND : BACKHAND, { rate: 1.5, blend: .06 }); this.ctx.sfx('swish'); } return; }
    if (s.kind !== 'swing') return; if (this.phase === 'toss' && this.server === a) return this.#toss(a);
    if (this.phase === 'strike' && this.server === a && !this.serveAt) { const k = s.at - this.tossAt; if (this.t - this.tossAt < .35) return; const err = k - SERVE_AT; if (Math.abs(err) > .42) return; return this.#strike(a, err, s.p, s.w); }
    if (!P || P.a !== a || P.swung) { if (!a.clip && this.phase === 'rally') { a.play(s.d * a.hand > 0 ? BACKHAND : FOREHAND); this.ctx.sfx('swish'); } return; }
    const err = s.at - P.at; if (err < -this.window * 1.35) { P.hasty = err; /* most likely the arm going back, so there is still time for the real one */ if (!a.clip && s.p > .15 && err < -.4) { a.play(P.fore ? FOREHAND : BACKHAND, { rate: 1.3 }); this.ctx.sfx('swish'); } return; } this.#swing(P, err, s.p, s.w);
  }
  #swing(P, err, p, w = 0) { const miss = P.a.per.human ? Math.abs(err) > this.window * 1.35 || !P.reach : err < -.24 || err > .24 || !P.reach; if (P.a.per.human && this.point == null) { this.learn(P.a.per, err); if (miss) this.timing(P.a.per, err / this.window, !P.reach ? 'Out of reach' : err < 0 ? 'Way too early' : 'Way too late', false); } P.swung = { err, p, w, miss, at: Math.max(this.t + .03, P.at + clamp(err, -.07, .13)) }; const a = P.a, left = P.swung.at - this.t; if (P.early && a.clip) { if (a.clip.t < .2) a.clip.rate = clamp((.2 - a.clip.t) / left, .6, 3); } else a.play(P.fore ? FOREHAND : BACKHAND, { rate: clamp(.2 / left, .7, 3), blend: .06 }); this.ctx.sfx(p > .6 ? 'swishbig' : 'swish'); }
  #contact(P) {
    if (P.a.per.human) return this.#stroke(P); const { err, p, w } = P.swung, a = P.a, b = this.b, e = err / WINDOW[this.level], foe = this.sides[1 - a.side], W = this.W;
    // Early drags the ball across the body, late sends it the other way. A turned wrist brushes on topspin or slice.
    const across = a.dir * (P.right ? 1 : -1); let tx = -e * across * (W - .7); if (!a.per.human) { const open = -Math.sign(foe.reduce((s, q) => s + q.at.x, 0) || rand(-1, 1)); if (Math.random() < a.ai.brain) tx = open * rand(.45, .82) * W + Math.sign(open) * Math.abs(e) * 1.7; else tx = rand(-.7, .7) * W; tx += e * 1.5; }
    const spin = clamp(.35 + w * .6 + p * .15, -.25, 1), v = lerp(13.5, 34, p) * (1 - Math.abs(e) * .15), long = p > .9 && w < .15 && Math.abs(e) > .55 ? rand(.6, 2.2) : 0, depth = lerp(7.4, 10.6, clamp(p * 1.1)) + rand(-.7, .7) + long; this.rally++; this.#send(a, b.p.clone(), V(tx, 0, a.dir * depth), v, spin, false, Math.abs(e) > 1.15 && Math.random() < .5); this.ctx.sfx(p > .72 ? 'smash' : 'racket'); this.fx.burst(this.b.p, ['#f4ff9c'], 5, { speed: 2, size: .05, life: .25 }); if (a.per.p) this.ctx.fx(a.per.p, 'hit'); if (this.rally === 6) this.ctx.sfx('gasp');
  }
  /** A person's shot. No luck in it: timing picks the direction, swing speed the pace, wrist the spin. */
  #stroke(P) {
    const { err, p, w } = P.swung, a = P.a, b = this.b, e = err / this.window, E = Math.abs(e), W = this.W, across = a.dir * (P.right ? 1 : -1), sweet = E < .3, top = clamp(-w * (P.right ? 1 : -1));
    // Straight for the middle of the window, into the corners towards its edges, and past the lines beyond it.
    const k = Math.max(0, E - .12), tx = -Math.sign(e) * across * (E <= 1 ? k / .88 * (W - .55) : W + .35 + (E - 1) * 2.5), over = Math.max(0, p - .8) * Math.max(0, E - .6 - Math.max(0, top) * .4) * 30;
    const spin = clamp(.35 + top * .6 + p * .15, -.25, 1), v = lerp(14, 34, p) * (sweet ? 1.12 : 1 - E * .12) * (1 + this.heat * .4), depth = lerp(7.6, 10.7, clamp(p * 1.1)) + (over > .7 ? over + .8 : 0);
    this.rally++; this.#send(a, b.p.clone(), V(tx, 0, a.dir * depth), v, spin); this.ctx.sfx(sweet || p > .72 ? 'smash' : 'racket'); this.fx.burst(this.b.p, [sweet ? '#ffffff' : '#f4ff9c'], sweet ? 16 : 5, { speed: sweet ? 4 : 2, size: .05, life: .25 }); if (sweet) this.hitch(.05); if (a.per.p) this.ctx.fx(a.per.p, 'hit'); if (this.rally === 6) this.ctx.sfx('gasp');
    const kmh = `${Math.round(v * 3.6)} km/h`, side = tx * across > 0 ? 'cross-court' : 'down the line'; this.timing(a.per, e, E > 1 ? e < 0 ? 'Too early: wide' : 'Too late: wide' : over > .7 ? 'Too hard: long' : sweet ? `Perfect! ${kmh}` : `${e < 0 ? 'Early' : 'Late'}: ${side} · ${kmh}`, sweet);
  }
  #end(side, why) { if (this.point != null) return; if (side === 'fault') { this.why = why; this.point = 'fault'; } else { this.why = why; this.point = side; } this.phase = 'over'; this.plan = null; for (const s of this.sides) for (const a of s) { a.goal = null; a.rush = false; } }

  update(dt) {
    this.stands.forEach((g, i) => { g.visible = this.camera.position.z * (i ? -1 : 1) < 14; });
    for (const s of this.sides) for (const a of s) {
      const g = a.goal, d = g ? Math.hypot(g.x - a.at.x, g.z - a.at.z) : 0; let v = 0; if (g && d > .04) { const max = this.pace(a), need = a.rush && this.plan?.a === a ? Math.max(3.2, d / Math.max(.05, this.plan.at - this.t - .16)) : 3.4; v = Math.min(max, need, d * 9); const k = Math.min(1, v * dt / d), mx = (g.x - a.at.x) * k, mz = (g.z - a.at.z) * k; a.at.x += mx; a.at.z += mz; a.dir2 = Math.atan2(-a.dir * (g.x - a.at.x), a.dir * (g.z - a.at.z)); }
      a.speed += (v - a.speed) * (1 - Math.exp(-dt * 14)); if (v > .3) a.dirNow = a.dir2 ?? 0; const P = this.plan; a.heading = a.dirNow; const near = P?.a === a && P.at - this.t < .75; if (!a.clip && this.server !== a || this.phase === 'rally') { const ready = near ? (P.fore ? FOREHAND : BACKHAND).keys[0][1] : TENNIS; a.hold(ready, 11); }
      if (this.b && this.ball.visible) { const l = this.b.p; a.want = { ...a.want, hd: [clamp(Math.atan2(-(l.x - a.at.x) * -a.dir, (l.z - a.at.z) * a.dir), -1.1, 1.1) * a.hand, clamp((l.y - 1.6) * .12, -.4, .5)] }; }
    }
    if (this.phase === 'strike' && this.tossAt != null) { const k = this.t - this.tossAt - .42, a = this.server; this.ball.visible = k > 0 || true; const y0 = 1.95, vy = 3.4, k2 = k > .5 && a.per.human ? .5 + (k - .5) * .25 : k; if (k < 0) { this.ball.position.copy(a.spot(a.P.L)).add(V(0, .08, 0)); } else { this.ball.position.set(a.at.x - a.dir * a.hand * lerp(-.12, .22, clamp(k * 2)), y0 + vy * k2 - 4.6 * k2 * k2, a.at.z + a.dir * .32); if (a.per.human && !this.serveAt) this.cue.show(v0.set(a.at.x - a.dir * a.hand * .22, y0 + vy * .5 - 1.15, a.at.z + a.dir * .32), this.tossAt + SERVE_AT - this.t, this.window, this.camera, a.side === this.near ? 1.1 : 1.5); else this.cue.hide(); } } else if (!this.plan) this.cue.hide();
    const b = this.b; if (!b) return; const Q = this.plan; if (Q && Q.a.per.human && this.point == null && !Q.done) { if (!Q.swung && this.t - Q.at > this.lag(Q.a.per) + this.window * 1.35 + .12) { Q.done = true; this.timing(Q.a.per, Q.hasty ? -1.35 : 1.35, Q.hasty ? 'Too early' : 'No swing', false); } const late = this.t - Q.at; if (late > -.02 && late < this.lag(Q.a.per) + this.window + .1) dt *= .22; } // the TV is a beat behind the arm, so the ball waits for it
    const steps = Math.max(1, Math.ceil(dt * 240));
    for (let i = 0; i < steps; i++) {
      const ev = this.#fly(b, dt / steps); if (ev === 'net' || ev === 'cord') { this.ctx.sfx('net'); this.net.scale.z = 1; } const won = b.side;
      if (ev === 'bounce') {
        this.ctx.sfx('bounce'); this.fx.burst(b.p, ['#c8d8d0'], 3, { kind: 'smoke', speed: .5, size: .14, life: .4, alpha: .3 });
        if (this.drill && !b.side && !this.landed) this.landed = { x: b.p.x, z: b.p.z, good: b.p.z < 0 && !b.dead && Math.abs(b.p.z) < LEN + R && Math.abs(b.p.x) < this.W + R, why: b.dead || b.p.z > 0 ? 'NET' : 'OUT' };
        if (this.point == null) {
          const { x, z } = b.p, far = z * (b.side ? 1 : -1) > 0; if (b.n === 1) { const good = b.serve ? far && Math.abs(z) < SVC + R && Math.abs(x) < 4.115 + R && x * this.serveBox > -R : far && Math.abs(z) < LEN + R && Math.abs(x) < this.W + R; if (!good) this.#end(b.serve ? 'fault' : 1 - won, b.dead || !far ? 'NET' : 'OUT'); } else this.#end(won, b.serve ? 'ACE!' : this.plan?.swung ? 'WINNER!' : 'WINNER!');
        }
      }
      if (this.point == null && Math.abs(b.p.z) > 19.5) this.#end(b.n ? won : 1 - won, b.n ? 'WINNER!' : 'OUT'); if (Math.abs(b.p.z) > 19.4) { b.p.z = Math.sign(b.p.z) * 19.4; b.v.z *= -.2; }
    }
    this.ball.position.copy(b.p); this.ball.rotation.x += b.v.z * dt * 3; if (b.v.length() > 9) this.trail.add(b.p, this.camera); else this.trail.clear();
    const P = this.plan; if (P && this.point == null) {
      if (P.ai && !P.swung && this.t > P.at + Math.min(0, P.ai.err) - .2) this.#swing(P, P.reach ? P.ai.err : 1, P.ai.p, rand(-.2, .6)); if (P.swung?.miss) P.done = true; if (P.swung && !P.swung.miss && this.t >= P.swung.at && b.n === 1) this.#contact(P);
      // A shrinking ring shows when to swing.
      if (this.plan === P) { const k = P.at - this.t; this.ring.position.set(P.p.x, .02, P.p.z); this.ring.scale.setScalar(1 + Math.max(0, k) * 4.5); this.ring.material.opacity = P.a.per.human && !P.swung ? clamp(1.2 - k) * .4 : 0; if (P.a.per.human && !P.swung) this.cue.show(P.p, k, this.window, this.camera, P.a.side === this.near ? 1 : 1.6); else this.cue.hide(); } else this.cue.hide();
    } else { this.ring.material.opacity = 0; this.cue.hide(); }
    if (this.phase === 'rally') { this.#watch(this.b.p.x); }
  }
  ui(p) {
    const a = this.sides.flat().find(q => q.per.p === p), base = { ctl: 'sport', title: '🎾 Tennis', color: p.color, turn: 1 }; if (!a) return { ...base, pad: { mode: 'none' } };
    if (this.server === a && (this.phase === 'toss' || this.phase === 'strike')) return { ...base, hint: 'Your serve. Swing once to toss the ball up, then swing again at the top.', pad: { mode: 'swing', icon: '🎾', label: this.phase === 'toss' ? 'Toss' : 'Smash!', tip: 'Tapping works too' } };
    return { ...base, hint: 'Swing as the ring closes on the ball. A little early or late steers it into the corners. Too much sends it wide.', pad: { mode: 'swing', icon: '🎾', label: 'Swing!', tip: 'Swing faster for more power. Roll your wrist over for topspin.' } };
  }
}
