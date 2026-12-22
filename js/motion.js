// Turns raw phone sensor readings into game controls. No DOM here, so it can be unit tested.
const D = Math.PI / 180;
const clamp = (v, a = -1, b = 1) => Math.min(b, Math.max(a, v));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

/** "Up" (away from the floor) expressed along the phone's own right / top / screen axes. */
export function upVector(beta, gamma) {
  const b = beta * D, g = gamma * D;
  return { x: -Math.cos(b) * Math.sin(g), y: Math.sin(b), z: Math.cos(b) * Math.cos(g) };
}

export class Motion {
  live = false;      // have we ever seen a real sensor reading?
  steer = 0;         // -1 left .. 1 right, like a steering wheel or a tray
  climb = 0;         // -1 dive .. 1 climb
  up = 0;            // 1 when the phone stands upright, like a shield
  ax = 0; ay = 0;    // where the top edge of the phone points on the TV
  energy = 0;        // 0..1 how hard it is being shaken
  grip = 'portrait'; // or 'right-up' / 'left-up' when held sideways like a wheel
  #pitch0 = null; #yaw0 = null; #el0 = null; #gripWant = null; #gripSince = 0; #lastSwing = -1e9; #lastT = 0;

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
    if (Math.abs(Math.cos(b)) > 0.2) [this.ax, this.#yaw0] = this.#relative(yaw, this.#yaw0, 24 * D);
    [this.ay, this.#el0] = this.#relative(Math.asin(clamp(Math.sin(b))), this.#el0, 16 * D);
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
