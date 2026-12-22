// Scoring and ball flight. No DOM and no graphics here, so all of it is unit tested.

/** Tennis: 0, 15, 30, 40, deuce, advantage. First to `need` games, two clear or a decider at need all. */
export class TennisScore {
  constructor(need = 2) { this.need = need; this.pts = [0, 0]; this.games = [0, 0]; this.server = 0; this.winner = null; }
  /** Returns 'point', 'game' or 'match'. */
  point(side) {
    const o = 1 - side; this.pts[side]++;
    if (this.pts[side] < 4 || this.pts[side] - this.pts[o] < 2) return 'point';
    this.games[side]++; this.pts = [0, 0]; this.server = 1 - this.server; if (this.games[side] >= this.need) { this.winner = side; return 'match'; } return 'game';
  }
  names() { const [a, b] = this.pts, N = ['0', '15', '30', '40']; if (a >= 3 && b >= 3) return a === b ? ['40', '40'] : a > b ? ['Ad', '–'] : ['–', 'Ad']; return [N[a], N[b]]; }
  /** What the umpire says, server first. */
  call() { const s = this.server, a = this.pts[s], b = this.pts[1 - s], N = ['love', 'fifteen', 'thirty', 'forty']; if (a >= 3 && b >= 3) return a === b ? 'Deuce' : a > b ? 'Advantage server' : 'Advantage receiver'; return a === b ? `${N[a]} all` : `${N[a]} ${N[b]}`; }
  /** Would this side win the game / match with the next point? */
  onPoint(side) { const a = this.pts[side], b = this.pts[1 - side], game = a >= 3 && a > b; return game ? (this.games[side] + 1 >= this.need ? 'match' : 'game') : null; }
  get left() { return (this.pts[0] + this.pts[1]) % 2 === 1; }
}

/** Discs: how hard each can be thrown (m/s), how much it glides, how it fades as it slows. */
export const DISCS = [{ id: 'driver', name: 'Driver', v: 30, glide: .7, drag: .72, fade: .2, up: .12 }, { id: 'mid', name: 'Midrange', v: 21, glide: .92, drag: .9, fade: .13, up: .12 }, { id: 'putter', name: 'Putter', v: 14.5, glide: 1.1, drag: 1.25, fade: .05, up: .14 }];
/** Let a disc go. dir: heading in radians, p: 0 to 1, bend: -1 to 1 tilts it left or right, hand: 1 for a right-hander, whose discs finish left. */
export function throwDisc(pos, dir, disc, p, bend = 0, hand = 1, up = 0) { const s = disc.v * (.3 + .7 * p), a = disc.up + up, c = Math.cos(a) * s; return { p: [...pos], v: [Math.sin(dir) * c, Math.sin(a) * s, -Math.cos(dir) * c], dir, nose: a, bank: bend * .55, hand, disc, t: 0, done: false }; }
/** One step. A spinning disc keeps its angle, so it floats as it falls and curves the way it is tipped. */
export function flyDisc(b, dt, w) {
  b.event = null; if (b.done) return b; const d = b.disc, W = w.wind || [0, 0]; b.t += dt;
  if (b.slide) { const s = Math.hypot(b.v[0], b.v[2]), k = Math.max(0, s - 9 * dt) / (s || 1); b.v[0] *= k; b.v[2] *= k; b.p[0] += b.v[0] * dt; b.p[2] += b.v[2] * dt; b.p[1] = w.height(b.p[0], b.p[2]) + .02; b.bank *= Math.exp(-dt * 9); b.nose *= Math.exp(-dt * 9); if (s < .25) b.done = true; }
  else {
    const x = b.v[0] - W[0] * .5, y = b.v[1], z = b.v[2] - W[1] * .5, s = Math.hypot(x, y, z) || .01, q = .2 * s * s, sb = Math.sin(b.bank), cb = Math.cos(b.bank), rx = Math.cos(b.dir), rz = Math.sin(b.dir), sn = Math.sin(b.nose), cn = Math.cos(b.nose), nx = rx * sb - rz * sn, ny = cb * cn, nz = rz * sb + rx * sn, al = Math.max(-.5, Math.min(.7, -Math.asin(Math.max(-1, Math.min(1, (x * nx + y * ny + z * nz) / s))))), cl = Math.max(-.3, Math.min(1.1, .17 + 1.35 * al)) * d.glide, cd = (.075 + 1.5 * (al + .06) ** 2) * d.drag;
    b.v[0] += (nx * q * cl - x / s * q * cd) * dt; b.v[1] += (ny * q * cl - y / s * q * cd - 9.81) * dt; b.v[2] += (nz * q * cl - z / s * q * cd) * dt; b.bank -= b.hand * d.fade * Math.max(0, 1 - s / (d.v * .82)) * dt * 1.6; b.bank = Math.max(-.8, Math.min(.8, b.bank)); for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * dt;
    const g = w.height(b.p[0], b.p[2]) + .02; if (b.p[1] <= g) { b.p[1] = g; b.event = 'land'; b.slide = true; const h = Math.min(1, 9 / (Math.hypot(b.v[0], b.v[2]) || 1)); b.v[0] *= h * .55; b.v[2] *= h * .55; b.v[1] = 0; }
  }
  const k = w.kind?.(b.p[0], b.p[2]); if (k === 'out' || k === 'water' && b.slide) { b.lost = k; b.done = true; } if (b.t > 14) b.done = true; return b;
}

/** Table tennis: first to `need`, clear by two in a full game. The serve changes every two points, then every one from ten all. */
export class PongScore {
  constructor(need = 11) { this.need = need; this.pts = [0, 0]; this.winner = null; this.clear = need > 7 ? 2 : 1; }
  get server() { const n = this.pts[0] + this.pts[1], e = (this.need - 1) * 2; return this.clear > 1 && n >= e ? (n - e + (e >> 1)) % 2 : (n >> 1) % 2; }
  onPoint(s) { return this.pts[s] + 1 >= this.need && this.pts[s] + 1 - this.pts[1 - s] >= this.clear; }
  point(s) { const end = this.onPoint(s); this.pts[s]++; if (end) { this.winner = s; return 'match'; } return 'point'; }
}

/** Bowling: `frames` long, with the real strike and spare bonuses and extra balls at the end. */
export class BowlScore {
  constructor(frames = 10) { this.n = frames; this.frames = Array.from({ length: frames }, () => []); }
  get at() { const i = this.frames.findIndex((f, i) => !this.full(i)); return i < 0 ? this.n : i; }
  full(i) { const f = this.frames[i]; return i < this.n - 1 ? f[0] === 10 || f.length === 2 : f.length === 3 || (f.length === 2 && f[0] + f[1] < 10); }
  get done() { return this.at === this.n; }
  /** How many pins are standing for the next ball. */
  get standing() { const f = this.frames[this.at]; if (!f?.length) return 10; const s = f.length === 2 ? (f[0] === 10 ? (f[1] === 10 ? 10 : 10 - f[1]) : 10) : f[0] === 10 ? 10 : 10 - f[0]; return s; }
  roll(k) { const i = this.at, f = this.frames[i], before = this.standing; f.push(k); return k === 10 && before === 10 ? 'strike' : k === before && f.length > 1 ? 'spare' : k === 0 ? 'miss' : 'open'; }
  /** Running total after each frame, or null while bonuses are still to come. */
  totals() {
    const flat = [], from = []; this.frames.forEach((f, i) => { from[i] = flat.length; flat.push(...f); }); let sum = 0;
    return this.frames.map((f, i) => { if (!this.full(i) || sum == null) return sum = null; if (i === this.n - 1) return sum += f.reduce((a, b) => a + b, 0); const strike = f[0] === 10, need = strike || f[0] + f[1] === 10 ? 3 : 2, r = flat.slice(from[i], from[i] + need); return r.length < need ? sum = null : sum += r.reduce((a, b) => a + b, 0); });
  }
  get total() { return this.frames.flat().length ? this.totals().filter(t => t != null).at(-1) ?? this.frames.flat().reduce((a, b) => a + b, 0) : 0; }
  marks(i) { const f = this.frames[i]; let left = 10; return f.map((k, j) => { const s = k === left && left === 10 ? 'X' : k === left ? '/' : k ? String(k) : '–'; left -= k; if (!left) left = 10; if (i < this.n - 1 && s === 'X') return 'X'; return s; }); }
}

// --- golf ball flight -----------------------------------------------------------------------------------------
export const CLUBS = [
  { id: 'driver', name: 'Driver', look: 'wood', v: 70, loft: 12.5, spin: 1 },
  { id: 'wood', name: '3 Wood', look: 'wood', v: 64, loft: 14, spin: 1.1 },
  { id: 'i5', name: '5 Iron', look: 'iron', v: 53, loft: 17, spin: 1.35 },
  { id: 'i8', name: '8 Iron', look: 'iron', v: 44, loft: 23, spin: 1.7 },
  { id: 'wedge', name: 'Wedge', look: 'wedge', v: 34, loft: 36, spin: 1.9 },
  { id: 'putter', name: 'Putter', look: 'putter', v: 9, loft: 0, spin: 0 },
];
/** How the ground treats a ball: bounce, how much pace a bounce keeps, and rolling friction. */
export const GROUND = { green: { e: .28, keep: .62, roll: .085 }, fairway: { e: .36, keep: .66, roll: .17 }, tee: { e: .36, keep: .66, roll: .17 }, rough: { e: .22, keep: .45, roll: .5 }, bunker: { e: .05, keep: .16, roll: 1.4 } };
/** Start a ball. dir: heading in radians (0 is -z). shape: -1 hook .. 1 slice. lie: how much pace the ground lets through. */
export function launch(pos, dir, club, power, shape = 0, lie = 1) {
  const v = club.v * power * lie, up = club.loft * Math.PI / 180 * (1 + (1 - power) * .15), h = dir + shape * .05; return { p: [...pos], v: [Math.sin(h) * Math.cos(up) * v, Math.sin(up) * v, -Math.cos(h) * Math.cos(up) * v], back: club.spin, side: shape, rolling: club.id === 'putter', air: 0, bounces: 0, done: false };
}
/** Move the ball by dt. world: { height(x,z), kind(x,z), wind: [x,z], cup: [x,z] } */
export function flyBall(b, dt, world) {
  if (b.done) return b; const [p, v] = [b.p, b.v], g = 9.81; b.event = null;
  if (!b.rolling) {
    b.air += dt; const wx = world.wind?.[0] || 0, wz = world.wind?.[1] || 0, rx = v[0] - wx, ry = v[1], rz = v[2] - wz, s = Math.hypot(rx, ry, rz) || 1e-6, kd = .0039, fade = Math.exp(-b.air * .12), kl = .0023 * b.back ** .5 * fade * (b.bounces ? .2 : 1), hs = Math.hypot(rx, rz) || 1e-6, side = .0021 * b.side * fade * (b.bounces ? 0 : 1);
    // Backspin lifts at right angles to the flight; sidespin bends it left or right.
    v[0] += dt * (-kd * s * rx - kl * s * rx * ry / hs - side * s * rz); v[1] += dt * (-g - kd * s * ry + kl * s * hs); v[2] += dt * (-kd * s * rz - kl * s * rz * ry / hs + side * s * rx);
    for (let i = 0; i < 3; i++) p[i] += v[i] * dt; const y = world.height(p[0], p[2]);
    if (p[1] <= y) {
      p[1] = y; const k = world.kind(p[0], p[2]); if (k === 'water' || k === 'out') { b.done = true; b.lost = k; b.event = k; return b; } const G = GROUND[k], e = .4, nx = -(world.height(p[0] + e, p[2]) - y) / e, nz = -(world.height(p[0], p[2] + e) - y) / e, l = Math.hypot(nx, 1, nz), n = [nx / l, 1 / l, nz / l], vn = v[0] * n[0] + v[1] * n[1] + v[2] * n[2], keep = G.keep * (b.bounces ? 1 : 1 - Math.min(.45, b.back * .2));
      for (let i = 0; i < 3; i++) v[i] = (v[i] - n[i] * vn) * keep - n[i] * vn * G.e; b.bounces++; b.event = 'bounce'; if (b.bounces === 1) b.carry = [p[0], p[2]]; if (Math.abs(vn) * G.e < .9 || k === 'bunker') { b.rolling = true; v[1] = 0; }
    }
    return b;
  }
  const k = world.kind(p[0], p[2]); if (k === 'water' || k === 'out') { b.done = true; b.lost = k; b.event = k; return b; }
  const G = GROUND[k], e = .25, gx = (world.height(p[0] + e, p[2]) - world.height(p[0] - e, p[2])) / (2 * e), gz = (world.height(p[0], p[2] + e) - world.height(p[0], p[2] - e)) / (2 * e), s = Math.hypot(v[0], v[2]);
  if (world.cup) { const d = Math.hypot(p[0] - world.cup[0], p[2] - world.cup[1]); if (d < .1 && s < 2.6 || d < .06 && s < 3.4) { b.done = b.holed = true; b.event = 'cup'; p[0] = world.cup[0]; p[2] = world.cup[1]; return b; } }
  const drag = G.roll * g * dt; if (s <= drag && Math.hypot(gx, gz) < G.roll * 1.05) { b.done = true; v.fill(0); return b; }
  const f = Math.max(0, s - drag) / (s || 1); v[0] = v[0] * f - gx * g * .7 * dt; v[2] = v[2] * f - gz * g * .7 * dt; v[1] = 0; p[0] += v[0] * dt; p[2] += v[2] * dt; p[1] = world.height(p[0], p[2]); b.air += dt; if (b.air > 40) b.done = true; return b;
}
export function finishBall(b, world, dt = .02) { for (let i = 0; i < 3000 && !b.done; i++) flyBall(b, dt, world); return b; }

// --- baseball -----------------------------------------------------------------------------------------------------
/** Flight of a hit ball until it lands: { path, land: [x, z], time, apex }. Angles in degrees; spray 0 is dead centre. */
export function batted(speed, up, spray) {
  const a = up * Math.PI / 180, s = spray * Math.PI / 180, p = [0, 1, 0], v = [Math.sin(s) * Math.cos(a) * speed, Math.sin(a) * speed, -Math.cos(s) * Math.cos(a) * speed], path = [[...p]], dt = 1 / 60; let t = 0, apex = 1;
  while (p[1] > .04 && t < 12) { const q = Math.hypot(...v), kd = .0053, kl = .0011 * Math.max(0, Math.cos(a)); v[0] -= kd * q * v[0] * dt; v[2] -= kd * q * v[2] * dt; v[1] += (-9.81 - kd * q * v[1] + kl * q * Math.hypot(v[0], v[2])) * dt; for (let i = 0; i < 3; i++) p[i] += v[i] * dt; t += dt; apex = Math.max(apex, p[1]); path.push([...p]); }
  return { path, land: [p[0], p[2]], time: t, apex, v: [...v], dist: Math.hypot(p[0], p[2]) };
}
/** Bases, outs and runs for one team's turn at bat. */
export class Inning {
  constructor() { this.bases = [null, null, null]; this.outs = 0; this.runs = 0; this.balls = 0; this.strikes = 0; }
  fresh() { this.balls = this.strikes = 0; }
  /** Everyone moves up n bases. Returns the runners who came home. */
  hit(n, who) { const home = [], next = [null, null, null]; for (let i = 2; i >= 0; i--) if (this.bases[i]) { if (i + n > 2) home.push(this.bases[i]); else next[i + n] = this.bases[i]; } if (n > 3) home.push(who); else next[n - 1] = who; this.bases = next; this.runs += home.length; this.fresh(); return home; }
  walk(who) { const home = [], b = this.bases; if (b[0]) { if (b[1]) { if (b[2]) { home.push(b[2]); this.runs++; } b[2] = b[1]; } b[1] = b[0]; } b[0] = who; this.fresh(); return home; }
  out() { this.outs++; this.fresh(); return this.outs >= 3; }
  strike(foul) { if (foul && this.strikes === 2) return false; return ++this.strikes >= 3; }
  ball() { return ++this.balls >= 4; }
}
