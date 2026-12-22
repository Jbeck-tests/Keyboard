// Boxing: punch, guard, lean. Tired fighters hit softly, and a clean dodge opens the door for a counter.
import { Sport, THREE, V, clamp, lerp, damp, rand, pick, hud, extra, Crowd, Cue, stand, plane, groundMat, box, std, sign, indoors, lamp, wins, group } from './common.js';
import { BOX, GUARD, PUNCH, HURT, FALL, glove, CHEER } from './moves.js';
import { STAND } from './athlete.js';

export const load = () => extra(['leafy_grass', 'red_sand'], 'hall');
const P = { L: { d: 5, at: .16, end: .3, st: 5, name: 'Jab' }, R: { d: 9, at: .2, end: .42, st: 9, name: 'Cross' }, hook: { d: 9.5, at: .21, end: .44, st: 10, name: 'Hook' }, upper: { d: 12, at: .24, end: .5, st: 13, name: 'Uppercut' } }; P.jabR = P.L; P.hookR = P.hook;
const AI = [{ gap: [1.5, 2.8], tell: .55, react: .2, combo: 1, hit: .75 }, { gap: [.9, 2], tell: .4, react: .42, combo: 2, hit: 1 }, { gap: [.55, 1.3], tell: .29, react: .66, combo: 3, hit: 1.2 }];

export default class Boxing extends Sport {
  static music = 'ring';
  constructor(ctx) {
    super(ctx); this.teams = [[], []]; this.people.forEach((q, i) => this.teams[this.people.length === 1 ? 0 : i % 2].push(q)); if (!this.teams[1].length) this.teams[1].push(this.bot('#4a90ff')); this.solo = this.people.length === 1; this.wonRounds = [0, 0]; this.pts = [0, 0]; this.downs = [0, 0]; this.angle = 0; this.#arena();
    this.f = this.teams.map((t, i) => t.map(per => { const a = this.athlete(per, { shirt: i ? '#2456b8' : '#b3231f', shorts: i ? '#16336f' : '#7c1512', trim: '#e2d9c0' }); a.give(glove(i ? '#2f6fd8' : '#d02a22'), 'L'); a.give(glove(i ? '#2f6fd8' : '#d02a22'), 'R'); a.held = null; a.side = i; a.hp = 100; a.st = 100; a.lean = 0; a.guard = 0; a.stun = 0; a.busy = 0; a.downs = 0; a.next = 2; a.root.visible = false; this.alive(a, (p, dt) => this.#live(a, p, dt), { yaw: () => a.root.rotation.y }); return a; }));
    this.cue = new Cue(this.scene, .17); this.cam([0, 5, 11], [0, 1.6, 0], { cut: true, fov: 42 }); this.now = [this.f[0][0], this.f[1][0]]; this.#place(); this.clock = 60; this.#board();
  }
  #arena() {
    const s = this.scene; indoors(this, { intensity: .3, exposure: 1.12, bloom: .45, bg: '#05060a' }); s.fog = new THREE.FogExp2('#07080f', .022); lamp(this, '#fff3e0', 3.4, [2.4, 9, 3.2], V(0, 1, 0), { area: 4.6, far: 20 }); const rim = new THREE.DirectionalLight('#7aa8ff', 1.5); rim.position.set(-5, 4, -7); s.add(rim); const rim2 = new THREE.DirectionalLight('#ff8a5a', .9); rim2.position.set(6, 3, -4); s.add(rim2);
    const canvas = groundMat('ring', 'float n=texture2D(gN,u*3.).x,m=texture2D(gD,u*.35).a; c=vec3(.55,.58,.62)*(.8+m*.3); gn=(texture2D(gN,u*3.).xy*2.-1.)*.3; float r=length(u); c=mix(c,vec3(.45,.05,.05),ln(r-1.25,.05)*.85); c=mix(c,vec3(.05,.12,.36),ln(r-1.42,.02)*.85); c*=1.-.35*smoothstep(.45,.75,texture2D(gD,u*.9+.4).a);', { map: 'red_sand' }), Y = 0; plane(s, 7.2, 7.2, canvas, 0, 0, Y); box(s, 7.2, 1.0, 7.2, std('#101320', .8), 0, -.52, 0);
    const posts = [['#c4221c', -1, 1], ['#e9e6de', 1, 1], ['#1f58c4', 1, -1], ['#e9e6de', -1, -1]], q = 3.05; for (const [c, x, z] of posts) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1.6, 18), std('#c9ced4', .25, .9)); m.position.set(x * (q + .2), .75, z * (q + .2)); m.castShadow = true; s.add(m); const pad = new THREE.Mesh(new THREE.CapsuleGeometry(.1, 1.05, 6, 16), std(c, .55)); pad.position.set(x * q, .82, z * q); pad.castShadow = true; s.add(pad); }
    ['#c4221c', '#efeade', '#1f58c4', '#efeade'].forEach((c, i) => { const y = .42 + i * .31, m = std(c, .5); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, g = new THREE.Mesh(new THREE.CylinderGeometry(.022, .022, q * 2, 12).rotateZ(Math.PI / 2), m); g.position.set(Math.sin(a) * q, y, Math.cos(a) * q); g.rotation.y = a; g.castShadow = true; g.userData.side = k; s.add(g); (this.ropes ||= []).push(g); } });
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, m = sign('COUCH SPORTS', 7.2, .82, { bg: '#141a2e', fg: '#ffd84d', size: .6 }); m.position.set(Math.sin(a) * 3.62, -.5, Math.cos(a) * 3.62); m.rotation.y = a; s.add(m); }
    plane(s, 60, 60, std('#0b0d14', .75), 0, 0, -1.02); const people = []; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; people.push(...stand(s, { x: Math.sin(a) * 6.6, z: Math.cos(a) * 6.6, turn: a, w: 13 + (k % 2) * 6, rows: 11, y: .15, rise: .5, fill: .93, color: '#1a1d28', seat: '#3a1620' }).map(([x, y, z, r]) => [x, y - 1, z, r])); } for (const g of s.children) if (g.isGroup && g.children.length > 8) g.position.y = -1; new Crowd(s, people, .32);
    const cone = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color('#bcd0ff') } }, vertexShader: 'varying float h; varying vec3 n,v; void main(){ h=uv.y; vec4 m=modelViewMatrix*vec4(position,1.); n=normalMatrix*normal; v=-m.xyz; gl_Position=projectionMatrix*m; }', fragmentShader: 'varying float h; varying vec3 n,v; uniform vec3 c; void main(){ float e=pow(abs(dot(normalize(n),normalize(v))),2.5); gl_FragColor=vec4(c*e*h*h*.13,1.); }' });
    for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { const g = new THREE.Mesh(new THREE.CylinderGeometry(.18, 1.7, 7, 28, 1, true), cone); g.position.set(x * .72, 3.6, z * .72); g.rotation.set(-z * .06, 0, x * .06); s.add(g); const l = new THREE.Mesh(new THREE.SphereGeometry(.17, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 4.2, 5) })); l.position.set(x * .9, 7.1, z * .9); s.add(l); } for (const k of [-1, 1]) { box(s, 7, .12, .12, std('#2a2e3a', .4, .8), 0, 7.2, k * 2.7); box(s, .12, .12, 7, std('#2a2e3a', .4, .8), k * 2.7, 7.2, 0); }
  }
  #place() { this.f.flat().forEach(a => { a.root.visible = this.now.includes(a); }); this.now.forEach((a, i) => { const w = i ? -1 : 1, d = .66 + (a.back || 0) - (a.lunge = lerp(a.lunge || 0, a.clip && a.swinging > this.t - .12 ? .12 : 0, .25)); a.root.position.set(Math.sin(this.angle) * d * w, 0, Math.cos(this.angle) * d * w); a.root.rotation.y = this.angle + (i ? Math.PI : 0); }); }
  #board() { const c = this.now, bar = (a, i) => `<td class="n">${this.dot(a.per)}<div class="hp"><i style="width:${Math.max(0, Math.round(a.hp))}%;background:${i ? '#4a90ff' : '#ff5a4a'}"></i></div><div class="hp st"><i style="width:${Math.round(a.st / 4) * 4}%;background:#ffd84d"></i></div></td>`; hud.board(`<table><tr>${bar(c[0], 0)}<td class="hot">${this.fight ? Math.ceil(this.clock) : 'R' + (this.round || 1)}</td>${bar(c[1], 1)}</tr></table>`); }

  *script() {
    const { say, sfx } = this.ctx, n = +this.len, names = this.teams.map(t => t.map(q => q.name).join(' & ')); hud.callout('FIGHT NIGHT', names.join('  v  ')); say(`In the red corner, ${names[0].replace('&', 'and')}! In the blue corner, ${names[1].replace('&', 'and')}!`); this.cheer(1); this.now.forEach(a => { a.hold(BOX); }); yield .1; this.cam([4.6, 2.6, 5.4], [0, 1.1, 0], { k: .8, fov: 40 }); yield 3.8; let ko = null;
    for (this.round = 1; this.round <= n && ko == null; this.round++) {
      this.now = this.f.map(t => t[(this.round - 1) % t.length]); this.now.forEach(a => { a.st = 100; a.hp = Math.min(100, a.hp + (this.round > 1 ? 25 : 0)); a.stun = 0; a.busy = 0; a.back = .35; a.next = this.t + 2.4; }); this.clock = 60; this.#board(); hud.callout(`ROUND ${this.round}`, n > 1 ? `of ${n}` : 'One round. Make it count!', 1.5); say(`Round ${this.round}.`); yield 1.6; sfx('bell'); hud.callout('BOX!', '', .8); this.fight = true;
      for (;;) {
        yield () => this.clock <= 0 || this.now.some(a => a.hp <= 0); if (this.clock <= 0) break; const d = this.now.find(a => a.hp <= 0), w = this.now[1 - d.side]; this.fight = false; d.downs++; this.downs[d.side]++; this.pts[w.side] += 12; sfx('fall'); this.jolt(.5); this.cheer(1); hud.callout('DOWN!', d.per.name, 1.2); this.cam([Math.sin(this.angle + 1.3) * 3.6, 1.9, Math.cos(this.angle + 1.3) * 3.6], [d.root.position.x * 1.6, .5, d.root.position.z * 1.6], { k: 3, fov: 40 }); w.goBack = 1; yield 1.1;
        if (d.downs >= 3) { hud.callout('KNOCKOUT!', `${w.per.name} wins it`, 3); say(`Three knockdowns! It's all over!`); ko = w.side; break; }
        d.up = 0; const need = [0, 9, 16, 24][d.downs], real = d.per.human; const rise = real ? 0 : rand(3, 7.5 + d.downs * 1.6 - this.level); let count = 0, last = this.t, got = 0; this.fallen = d; if (real) this.prompt = { g: 'shake', label: `${d.per.name}: shake to get up!`, icon: '💪', frac: 0 };
        while (count < 10 && got < 1) { count++; hud.callout(String(count), '', .8); say(String(count)); const t0 = this.t; yield () => { const dt = this.t - last; last = this.t; if (real) { d.up += d.per.p.energy * dt * 6.5; got = d.up / need; if (this.prompt) this.prompt.frac = got; } else got = this.t - t0 + count - 1 > rise ? 1 : 0; return got >= 1 || this.t - t0 > .95; }; }
        this.prompt = null; this.fallen = null; if (got < 1) { hud.callout('KNOCKOUT!', `${w.per.name} wins it`, 3); say('Ten! It is a knockout!'); ko = w.side; break; }
        d.hp = [0, 55, 38][d.downs]; d.st = 80; d.stop(); d.down = false; d.hold(BOX, 5); say('Back on their feet!'); this.cheer(.8); w.goBack = 0; yield 1.4; for (const a of this.now) { a.next = this.t + 1.2; a.stun = 0; } sfx('bell'); this.fight = true;
      }
      this.fight = false; if (ko == null) { sfx('bell'); hud.callout(this.round < n ? 'END OF THE ROUND' : 'TIME!', '', 1.6); this.now.forEach(a => { a.back = .4; }); yield 1.9; }
    }
    this.round = Math.min(this.round, n); const w = ko ?? (this.pts[0] === this.pts[1] ? (this.now[0].hp >= this.now[1].hp ? 0 : 1) : this.pts[0] > this.pts[1] ? 0 : 1), a = this.now[w]; a.hold(STAND); a.play(CHEER, { blend: .3 }); this.cheer(1); const p = a.root.position, r = a.root.rotation.y; this.cam([p.x - Math.sin(r - .5) * 2.7, 1.6, p.z - Math.cos(r - .5) * 2.7], [p.x, 1.3, p.z], { k: 3, fov: 42 }); this.now[1 - w].root.visible = ko != null; const nm = this.teams[w].map(q => q.name).join(' & '); hud.callout(`${nm.toUpperCase()} WIN${this.teams[w].length > 1 ? '' : 'S'}!`, ko != null ? 'by knockout' : 'on points', 3.6); say(`The winner, ${ko != null ? 'by knockout' : 'on points'}: ${nm.replace('&', 'and')}!`);
    if (this.solo) wins('boxing', w === 0); yield* this.wrap('🥊', `${nm} ${this.teams[w].length > 1 ? 'win' : 'wins'}!`, ko != null ? `Knockout in round ${this.round}` : 'On points', this.people.map(q => this.teams[w].includes(q) ? 'Champion!' : 'Rematch?'), 'boxing', this.people.map(q => { const i = +this.teams[1].includes(q); return .15 + .6 * this.pts[i] / Math.max(1, this.pts[0] + this.pts[1]) + (i === w ? .25 : 0); }));
  }

  /** The right glove goes where the phone goes. Punches still land on their own clock, so a throw always finishes. */
  #live(a, p) {
    const c = a.clip?.c; if (a.down || a.hp <= 0 || c && !Object.values(PUNCH).includes(c)) return null; const g = 1 - a.guard * .8, d = a.D, h = a.H;
    /* a phone held like a glove points up or at the other boxer: treat halfway between as the ready position */ return { ...p, R: [p.R[0] + (h[0] * 1.3 + d[0] * .16) * g, p.R[1] + (h[1] * 1.3 + (d[1] - .6) * .14) * g, p.R[2] + (h[2] * 1.3 - (.7 + d[2]) * .02) * g], tw: [p.tw[0], p.tw[1] - h[2] * .7 * g] };
  }
  input(per, s) {
    const a = this.now.find(q => q.per === per); if (!a) return; if (this.fallen === a) { a.up += s.tap ? 1 : 1.6; return; } if (!this.fight || s.kind !== 'swing') return;
    let type; if (s.tap) type = s.d > 0 ? 'R' : 'L'; else if (Math.abs(s.d) > .55 && Math.abs(s.d) > Math.abs(s.v)) type = a.D ? 'hookR' : 'hook'; else if (s.v > .5) type = 'upper'; else if (a.D) type = s.p < .5 ? 'jabR' : 'R'; else type = a.lastHand === 'L' && this.t - (a.lastAt || 0) < .9 ? 'R' : 'L'; this.#punch(a, type, s.tap ? .5 : s.p);
  }
  action(p, act, v) { if (act === 'move') { const per = this.people.find(q => q.p === p), a = this.now.find(q => q.per === per); if (a && this.fight) this.#punch(a, ['hook', 'upper', 'R'][v] || 'L', .6); } }
  #punch(a, type, p) {
    const K = P[type], d = this.now[1 - a.side]; if (a.busy > this.t || a.stun > this.t || a.hp <= 0 || d.hp <= 0) return false; if (a.st < 8) { hud.pop(this.camera, a.root.position.clone().setY(2), 'Tired!', '#ffd84d'); a.busy = this.t + .35; return false; }
    a.busy = this.t + K.end; a.lastHand = type === 'L' || type === 'hook' ? 'L' : 'R'; a.lastAt = this.t; a.tell = 0; const tired = lerp(.45, 1, clamp(a.st / 45)); a.st = Math.max(0, a.st - K.st * (.6 + p * .5)); this.ctx.sfx('swish'); a.swinging = this.t + K.at; if (!d.per.human && d.stun < this.t && d.busy < this.t && Math.random() < AI[this.level].react * (d.st > 20 ? 1 : .5)) { if (Math.random() < .55) d.wantGuard = this.t + .6; else d.wantLean = [pick([-1, 1]), this.t + .5]; }
    a.play(PUNCH[type], { blend: .05, on: { [K.at]: () => this.#land(a, d, type, p, tired) } }); return true;
  }
  #land(a, d, type, p, tired) {
    if (!this.fight || d.hp <= 0) return; const at = a.root.position.clone().lerp(d.root.position, .62).setY(1.52), { sfx, fx } = this.ctx, K = P[type]; const dodge = Math.abs(d.lean) > .5 && !type.startsWith('hook') || d.lean < -.5 && type === 'hook' || d.lean > .5 && type === 'hookR';
    if (dodge) { hud.pop(this.camera, at, 'Dodged!', '#9dff8a'); a.stun = this.t + .45; d.open = this.t + 1; d.st = Math.min(100, d.st + 8); if (d.per.p) fx(d.per.p, 'ready'); return; }
    if (d.guard > .6) { sfx('block'); d.st = Math.max(0, d.st - K.st * (.9 + p)); d.hp = Math.max(1, d.hp - K.d * .09); if (d.per.p) fx(d.per.p, 'shield'); this.fx.burst(at, ['#ffffff'], 4, { speed: 1.6, size: .05, life: .2 }); if (d.st < 6) { d.stun = this.t + .7; hud.pop(this.camera, at, 'Guard broken!', '#ff9384'); } return; }
    const counter = a.open > this.t || d.busy > this.t && d.swinging > this.t, big = counter && p > .3 || p > .8 && K !== P.L, dmg = K.d * (.5 + p * .75) * tired * (counter ? 1.6 : 1) * (a.per.human ? 1 : AI[this.level].hit) * .9; d.hp -= dmg; this.pts[a.side] += dmg; a.open = 0; sfx(big ? 'bigpunch' : 'punch'); this.jolt(big ? .5 : .22); this.fx.burst(at, ['#ffffff', '#ffe9b0'], big ? 22 : 9, { speed: big ? 4.5 : 2.6, size: .06, life: .35, gravity: 5 }); if (a.per.p) fx(a.per.p, 'hit'); if (d.per.p) fx(d.per.p, 'bump');
    hud.pop(this.camera, at.clone().add(V(0, .45, 0)), counter ? 'COUNTER!' : big ? 'POW!' : K.name, counter ? '#ffd84d' : '#fff'); if (big) this.cheer(.7, 'gasp'); d.tell = 0; if (d.hp <= 0) { d.hp = 0; d.down = true; d.play(FALL, { blend: .06 }); if (d.clip) d.clip.stay = true; } else { d.stun = this.t + (big ? .5 : .26); d.busy = Math.max(d.busy, this.t + .2); d.play(HURT, { rate: big ? .8 : 1.15, blend: .03 }); }
  }
  #think(a, d) {
    const K = AI[this.level]; if (a.stun > this.t || a.busy > this.t) return; if (a.tell) { if (this.t >= a.tell) { const t = a.plan; a.tell = 0; this.#punch(a, t, rand(.3, .85)); a.left = (a.left || 1) - 1; a.next = this.t + (a.left > 0 ? .32 : rand(...K.gap)); } return; }
    if (this.t > a.next && a.st > 18) { if (!(a.left > 0)) a.left = 1 + (Math.random() * K.combo | 0); a.plan = pick(d.guard > .5 ? ['hook', 'L', 'L', 'R'] : ['L', 'L', 'R', 'R', 'hook', 'upper']); a.tell = this.t + K.tell * (a.left > 1 ? 1 : .9); a.wantGuard = 0; }
    else if (a.st < 25 && !(a.wantGuard > this.t) && Math.random() < .01) a.wantGuard = this.t + 1.2;
  }
  update(dt) {
    // A closing ring on the glove that is coming: guard or lean as it turns green.
    const A0 = this.now[0], foe = this.now[1]; if (this.solo && this.fight && (foe.tell || foe.swinging > this.t) && A0.hp > 0) { const t = foe.tell ? foe.tell + P[foe.plan].at : foe.swinging, r = foe.root.rotation.y, q = foe.root.position, x = ['R', 'upper'].includes(foe.plan) ? .24 : -.24; this.cue.show(new THREE.Vector3(q.x + Math.cos(r) * x - Math.sin(r) * .4, 1.42, q.z - Math.sin(r) * x - Math.cos(r) * .4), t - .16 - this.t, .3, this.camera, .8); } else this.cue.hide();
    if (this.fight) { this.clock -= dt; this.beatAt ??= 0; }
    for (const a of this.now) {
      const d = this.now[1 - a.side], per = a.per; if (this.fight && !per.human) this.#think(a, d);
      const free = this.fight && a.stun < this.t && a.hp > 0, thumb = per.human && per.p.fire && this.t - (a.thumbAt ??= this.t) > .16; if (!per.human || !per.p.fire) a.thumbAt = undefined; else a.thumbAt ??= this.t;
      const g = free && a.busy < this.t && (per.human ? thumb : a.wantGuard > this.t) ? 1 : 0, l = free && !g ? (per.human ? (Math.abs(per.p.steer) > .45 ? Math.sign(per.p.steer) * (a.side ? 1 : 1) : 0) : a.wantLean?.[1] > this.t ? a.wantLean[0] : 0) : 0; a.guard = damp(a.guard, g, 18, dt); a.lean = damp(a.lean, l, 13, dt); a.st = clamp(a.st + dt * (g ? 5 : a.busy > this.t ? 0 : 15), 0, 100); a.back = damp(a.back || 0, a.goBack ? 1.4 : this.fight ? 0 : .3, 3, dt);
      if (a.down) { if (a.clip && a.clip.t > .97) a.clip.rate = 0; continue; } const b = Math.sin(this.t * 7 + a.side * 2) * .018, base = g ? GUARD : BOX, tell = a.tell ? 1 - clamp((a.tell - this.t) / .3) : 0, right = a.plan === 'R' || a.plan === 'upper';
      a.hold({ ...base, hip: [a.lean * .14, base.hip[1] + b - Math.abs(a.lean) * .08, base.hip[2]], ln: [base.ln[0], a.lean * .5], ...(tell ? { tw: [base.tw[0], base.tw[1] + (right ? -.55 : .5) * tell], [right ? 'R' : 'L']: right ? [.3, 1.34, -.02] : [-.3, 1.32, -.08] } : {}) }, 16); if (a.clip && a.clip.c !== FALL) { a.clip.c; }
    }
    if (this.fight) this.angle += Math.sin(this.t * .23) * dt * .1 + (this.solo ? .035 : 0) * dt; this.#place(); if (!this.fallen && (this.fight || this.view.p.y < 2.5 && this.round && !this.over && this.now.every(a => !a.down))) { const A = this.angle; if (this.solo) this.cam([Math.sin(A) * 2.7 + Math.cos(A) * 1.55, 2.0, Math.cos(A) * 2.7 - Math.sin(A) * 1.55], [-Math.sin(A) * .35, 1.18, -Math.cos(A) * .35], { k: 5, fov: 44 }); else this.cam([Math.cos(A) * 4, 1.75, -Math.sin(A) * 4], [0, 1.12, 0], { k: 4, fov: 38 }); }
    this.#board();
  }
  ui(p) {
    const a = this.now?.find(q => q.per.p === p), base = { ctl: 'sport', title: '🥊 Boxing', color: a?.side ? '#6aa5ff' : '#ff7a6a', turn: 1 }; if (!a) return { ...base, pad: { mode: 'none', icon: '🪑', label: 'In the corner. You fight next round!' } };
    if (this.fallen && this.fallen !== a) return { ...base, prompt: null, pad: { mode: 'none', icon: '🙌', label: 'Down they go!' } };
    return { ...base, hint: 'Your phone is your right glove. Punch forward, sweep across for a hook, rip upwards for an uppercut.', pad: { mode: 'box', icon: '🥊', label: 'Punch!', tip: 'Hold your thumb down to guard. Tilt left or right to dodge. Tap the left side for a quick left.' } };
  }
}
