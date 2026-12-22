// Turns raw phone sensor readings into game controls. No DOM here, so it can be unit tested.
const D = Math.PI / 180;
const clamp = (v, a = -1, b = 1) => Math.min(b, Math.max(a, v));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** "Up" (away from the floor) expressed along the phone's own right / top / screen axes. */
export function upVector(beta, gamma) {
  const b = beta * D, g = gamma * D;
  return { x: -Math.cos(b) * Math.sin(g), y: Math.sin(b), z: Math.cos(b) * Math.cos(g) };
}

/** Reads a swing as one angle, whichever way the player happens to be standing: 0 at the ball, + drawn back, − followed through. */
export class Arc {
  angle = 0; top = 0; coming = false; #base = null; #out = null; #calm = 0; #last = null;
  /** The club is resting behind the ball now. */
  rest(dir) { this.#base = [...dir]; this.#out = null; this.angle = this.top = 0; this.coming = false; this.#calm = 0; }
  get ready() { return !!this.#base; }
  get base() { return this.#base; }
  /** auto: hanging still, pointing at the floor, also counts as resting. */
  step(dir, dt, auto = true) {
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], L = this.#last || dir, speed = Math.acos(clamp(dot(dir, L))) / D / Math.max(dt, 1e-3); this.#last = [...dir];
    if (auto) { this.#calm = dir[1] < -.6 && speed < 40 ? this.#calm + dt : 0; if (this.#calm > .25) this.rest(dir); } if (!this.#base) return null;
    const b = this.#base, d = dot(dir, b), off = Math.acos(clamp(d)) / D; if (!this.#out) { if (off < 7) return this.angle = 0; const o = dir.map((v, i) => v - b[i] * d), l = Math.hypot(...o) || 1; this.#out = o.map(v => v / l); }
    let a = Math.atan2(dot(dir, this.#out), d) / D; while (a - this.angle > 180) a -= 360; while (a - this.angle < -180) a += 360; a = Math.max(-260, Math.min(260, a)); this.angle = a;
    if (!this.coming) { this.top = Math.max(this.top, a); if (this.top > 12 && a < this.top - Math.max(9, this.top * .12)) this.coming = true; } else if (a > this.top * .92) this.coming = false; // changed their mind
    return a;
  }
}

export class Motion {
  live = false;      // have we ever seen a real sensor reading?
  steer = 0;         // -1 left .. 1 right, like a steering wheel or a tray
  climb = 0;         // -1 dive .. 1 climb
  up = 0;            // 1 when the phone stands upright, like a shield
  ax = 0; ay = 0;    // where the top edge of the phone points on the TV
  energy = 0;        // 0..1 how hard it is being shaken
  dir = [0, 0, 1];   // where the top edge points in the room: right, up, towards the TV
  screen = [0, 1, 0]; // where the screen faces, in the same frame: this is the wrist's roll
  push = [0, 0, 0];  // roughly how far the hand has just moved, in metres. It always creeps back to 0, since phones cannot tell where they are
  #face = null; #look = 0; #side = [1, 0, 0]; #vel = [0, 0, 0]; #sign = 1; #trust = 0;
  grip = 'portrait'; // or 'right-up' / 'left-up' when held sideways like a wheel
  #pitch0 = null; #yaw0 = null; #el0 = null; #gripWant = null; #gripSince = 0; #lastSwing = -1e9; #lastT = 0;

  /** Whoever is reading the phone is facing the TV, near enough. Remember which way that is. */
  facing() { this.#face = this.#look; }
  recenter() { this.#pitch0 = this.#yaw0 = this.#el0 = null; }

  orient(alpha, beta, gamma, now) {
    if (beta == null || gamma == null) return;
    this.live = true;
    const u = upVector(beta, gamma);
    this.#updateGrip(u, now);
    const [right, top] = this.grip === 'portrait' ? [u.x, u.y] : this.grip === 'right-up' ? [-u.y, u.x] : [u.y, -u.x];

    // Steering uses gravity, so it never drifts and needs no calibration.
    const roll = Math.asin(clamp(-right)) / D;
    const dead = 3;
    this.steer = clamp(Math.sign(roll) * Math.max(0, Math.abs(roll) - dead) / 28);
    this.up = clamp(top);

    // Climb and aim are relative to a neutral pose. Going past the edge drags the neutral
    // pose along, so a player who wanders off gets back on screen just by turning back.
    const pitch = Math.atan2(top, u.z);
    [this.climb, this.#pitch0] = this.#relative(pitch, this.#pitch0, 24 * D);
    const b = beta * D, a = (alpha || 0) * D;
    const yaw = Math.atan2(-Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b));
    // The top edge as a vector never jumps, unlike compass angles, which spin wildly when the phone points at the floor.
    const g = gamma * D, E = -Math.sin(a) * Math.cos(b), N = Math.cos(a) * Math.cos(b), bE = -(Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g)), bN = -(Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g));
    this.#look = Math.atan2(E + bE, N + bN); if (this.#face == null) this.#face = this.#look; const s = Math.sin(this.#face), c = Math.cos(this.#face); const room = (e, n, u) => [e * c - n * s, u, e * s + n * c]; this.dir = room(E, N, Math.sin(b)); this.screen = room(-bE, -bN, Math.cos(b) * Math.cos(g));
    this.#side = room(Math.cos(a) * Math.cos(g) - Math.sin(a) * Math.sin(b) * Math.sin(g), Math.sin(a) * Math.cos(g) + Math.cos(a) * Math.sin(b) * Math.sin(g), -Math.cos(b) * Math.sin(g));
    if (Math.abs(Math.cos(b)) > 0.2) [this.ax, this.#yaw0] = this.#relative(yaw, this.#yaw0, 24 * D);
    [this.ay, this.#el0] = this.#relative(Math.asin(clamp(Math.sin(b))), this.#el0, 16 * D);
  }

  /** Follow a quick push of the hand, such as a punch. acc: without gravity, withG: with it, both along the phone's own axes. */
  shove(acc, withG, dt) {
    const S = this.#side, T = this.dir, F = this.screen, room = v => S.map((_, i) => v.x * S[i] + v.y * T[i] + v.z * F[i]);
    // iPhones and Androids disagree about which way is positive. Gravity settles it.
    if (withG) { const g = room({ x: withG.x - acc.x, y: withG.y - acc.y, z: withG.z - acc.z })[1]; this.#trust = clamp(this.#trust * .98 + Math.sign(g) * .02 * 2); if (Math.abs(this.#trust) > .2) this.#sign = Math.sign(this.#trust); }
    const A = room(acc), kv = Math.exp(-dt / .16), kx = Math.exp(-dt / .2); for (let i = 0; i < 3; i++) { this.#vel[i] = (this.#vel[i] + A[i] * this.#sign * dt) * kv; this.push[i] = clamp((this.push[i] + this.#vel[i] * dt) * kx, -.6, .6); }
  }

  #relative(value, zero, range) {
    if (zero == null) zero = value;
    let d = wrap(value - zero);
    if (Math.abs(d) > range) { zero = value - Math.sign(d) * range; d = Math.sign(d) * range; }
    return [d / range, zero];
  }

  #updateGrip(u, now) {
    let want = this.grip;
    if (u.x > 0.93) want = 'right-up';
    else if (u.x < -0.93) want = 'left-up';
    else if (Math.abs(u.x) < 0.34 && u.y > 0.6) want = 'portrait';
    if (want === this.grip) { this.#gripWant = null; return; }
    if (this.#gripWant !== want) { this.#gripWant = want; this.#gripSince = now; }
    else if (now - this.#gripSince > 900) { this.grip = want; this.#gripWant = null; this.#pitch0 = null; }
  }

  /** Feed acceleration without gravity (m/s²). Returns true when it looks like a swing. */
  accel(x, y, z, now) {
    const m = Math.hypot(x, y, z);
    const dt = Math.min(0.1, Math.max(0, (now - this.#lastT) / 1000)); this.#lastT = now;
    const target = clamp((m - 2.5) / 14, 0, 1);
    this.energy += (target - this.energy) * (1 - Math.exp(-dt * (target > this.energy ? 14 : 2.5)));
    if (m > 12 && now - this.#lastSwing > 450) { this.#lastSwing = now; return true; }
    return false;
  }
}

/** Measures real swings: how hard, which way, and how much the wrist turned. Used by the sports. */
export class Swing {
  speed = 0;       // how fast the phone is moving right now, 0 .. about 1.3
  whip = false;    // true once, as soon as a proper swing is under way (its peak is still to come)
  #log = []; #on = 0; #peak = 0; #peakAt = 0; #rest = true; #last = 0; #told = false;

  /** acc: m/s² without gravity. rate: turning speed in deg/s round the phone's own x, y and z, or null. dir: where the phone points. */
  sample(now, acc, rate, dir = [0, 0, 1]) {
    const dt = Math.min(.1, Math.max(0, (now - this.#last) / 1000)); this.#last = now; this.whip = false;
    const turn = rate ? Math.hypot(rate.x || 0, rate.y || 0, rate.z || 0) : null, raw = turn == null ? acc / 30 : turn / 1000 * .7 + acc / 40 * .3;
    this.speed += (raw - this.speed) * (1 - Math.exp(-dt * 60)); this.#log.push({ t: now, s: this.speed, w: (rate?.y || 0) * dt, dir }); while (this.#log.length && now - this.#log[0].t > 700) this.#log.shift();
    if (!this.#on) { if (this.speed < .18) this.#rest = true; if (this.#rest && this.speed > .26) { this.#on = now; this.#peak = 0; this.#rest = this.#told = false; } }
    if (!this.#on) return null;
    if (this.speed > this.#peak) { this.#peak = this.speed; this.#peakAt = now; }
    if (!this.#told && this.speed > .4) this.#told = this.whip = true;
    if (this.speed > this.#peak * .86 && now - this.#on < 320) return null;
    this.#on = 0; const at = this.#peakAt, part = this.#log.filter(q => q.t >= at - 220), a = part[0].dir, b = part.at(-1).dir, w = part.reduce((s, q) => s + q.w, 0);
    return { p: this.#peak, w: clamp(w / 75), d: clamp(b[0] - a[0]), v: clamp(b[1] - a[1]), ago: Math.max(0, now - at) };
  }
}

/** A stroke you draw back and swing through, for golf clubs and bowling arms. Only angles from where it was grabbed
 *  count, so it works whichever way you stand: how far back sets the power, turning the wrist sets the curve. */
export class Stroke {
  on = false; angle = 0; twist = 0; top = 0; pace = 0; done = false; keep = false; #base = null; #v = 0; #t = 0; #topAt = 0; #low = 0; #roll = 0;
  grab() { this.on = true; this.done = false; this.#base = null; this.angle = this.twist = this.top = this.pace = this.#v = this.#roll = 0; }
  /** Swinging forward right now? */
  get coming() { return this.pace > 60 && this.angle < this.top * .9; }
  /** Wrist turn at the ball. Forearms roll open going back and closed coming through, so what is due to unwind is not counted. */
  get roll() { return this.top ? this.twist - this.#roll * Math.min(1, this.angle / this.top) : this.twist; }
  drop() { this.on = false; }
  turn(rate, dt) { if (this.on && (this.keep || !this.done)) this.twist += (rate || 0) * dt; }
  /** Feed the direction. Returns true at the moment the swing comes back through the ball. */
  aim(dir, now) {
    if (!this.on || this.done) return false; if (!this.#base) { this.#base = [...dir]; this.#t = this.#topAt = now; return false; }
    const dt = Math.max(.001, (now - this.#t) / 1000), was = this.angle, a = Math.acos(clamp(dir[0] * this.#base[0] + dir[1] * this.#base[1] + dir[2] * this.#base[2])) / D; this.#t = now; this.angle = a;
    this.#v += ((a - was) / dt - this.#v) * (1 - Math.exp(-dt * 25));
    this.pace = Math.max(this.pace, -this.#v); if (a >= this.top) { this.top = a; this.pace = 0; this.#roll = this.twist; this.#topAt = now; this.#low = a; return false; }
    // Easing back down gently is second thoughts, not a swing: the power follows the club.
    if (this.#v > -Math.max(8, this.top * .5) && a > this.top * .5) { this.top += (a - this.top) * (1 - Math.exp(-dt * 5)); this.#topAt = now; this.#low = a; return false; }
    this.#low = Math.min(this.#low, a); if (this.top < 6) return false;
    if (a < this.top * .3 || a < this.top * .65 && a > this.#low + 2) { if (now - this.#topAt < 1100) return this.done = true; this.top = this.#low = a; this.pace = 0; this.#roll = this.twist; this.#topAt = now; }
    return false;
  }
}
/** How hard a swing was, from .3 for a little wave to 1 for a mighty one. A tap or a key counts as a decent throw. */
export const might = m => m?.p == null ? .55 : Math.min(1, Math.max(.3, .3 + (m.p - .2) * .95));
