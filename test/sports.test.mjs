import test from 'node:test';
import assert from 'node:assert/strict';
import { TennisScore, BowlScore, CLUBS, launch, finishBall, batted, Inning, PongScore, DISCS, throwDisc, flyDisc } from '../js/sports/rules.js';
import { cleave } from '../js/sports/cut.js';
import { Swing, Stroke, Arc, Motion } from '../js/motion.js';

const swing = (peak, { twist = 0, hz = 60, ms = 300 } = {}) => { const s = new Swing(), out = []; out.whips = []; for (let i = 0, t = 1000; i < hz * .9; i++, t += 1000 / hz) { const u = (t - 1100) / ms, k = u > 0 && u < 1 ? Math.sin(u * Math.PI) ** 2 : 0, r = s.sample(t, 2 + peak / 40 * k, { x: peak * k, y: twist / (ms / 1000) * 2 * k, z: 0 }, [0, 0, 1]); if (s.whip) out.whips.push(t); if (r) out.push({ ...r, t }); } return out; };
/** Draw back to `top` degrees in `back` seconds, wait, then swing through to -40 in `fwd` seconds, rolling the wrist by `twist` at the ball. */
const stroke = (top, { back = .8, wait = .1, fwd = .35, twist = 0, roll = 0, hz = 60, thru = true, noise = 0 } = {}) => { const s = new Stroke(); s.grab(); let hit = null, last = 0; const at = t => t < back ? [top * (1 - Math.cos(t / back * Math.PI)) / 2, roll * (1 - Math.cos(t / back * Math.PI)) / 2] : t < back + wait || !thru ? [top, roll] : (u => [top - (top + 40) * u * u, roll * (1 - u * u * (top + 40) / top) + twist * Math.min(1, u * u * (top + 40) / top)])(Math.min(1, (t - back - wait) / fwd)); let prev = 0; for (let t = 0; t < back + wait + fwd + .2; t += 1 / hz) { const [a, r] = at(t), n = Math.sin(t * 90) * noise; s.turn((r - prev) / (t - last || 1), t - last); prev = r; last = t; const q = (a + n) * Math.PI / 180; if (s.aim([Math.sin(q), -Math.cos(q), 0], t * 1000)) hit ??= { t, top: s.top, w: s.roll, pace: s.pace }; } return { hit, s }; };
test('one swing is felt once, and harder swings read as stronger', () => {
  const [a, b, c] = [350, 700, 1200].map(p => swing(p)); for (const x of [a, b, c]) assert.equal(x.length, 1); assert.ok(a[0].p < b[0].p && b[0].p < c[0].p);
  for (const hz of [30, 60, 100]) { const r = swing(900, { hz })[0]; assert.ok(Math.abs(r.t - r.ago - 1250) < 45, `peak found at ${r.t - r.ago}`); }
});
test('wrist twist is measured and its sign kept', () => { assert.ok(swing(800, { twist: 60 })[0].w > .3); assert.ok(swing(800, { twist: -60 })[0].w < -.3); assert.ok(Math.abs(swing(800)[0].w) < .05); });
test('waving gently is not a swing', () => { assert.equal(swing(150).length, 0); });
test('a swing is announced before its peak, so the racket can move with the arm', () => { const r = swing(900); assert.equal(r.whips.length, 1); assert.ok(r.whips[0] < r[0].t - r[0].ago); });
test('a drawn stroke fires once, coming through, with the power it was drawn back to', () => {
  for (const top of [25, 60, 95, 130]) for (const hz of [30, 60]) for (const back of [.4, .8, 2]) { const { hit } = stroke(top, { hz, back, noise: 1 }); assert.ok(hit, `no hit ${top} ${hz} ${back}`); assert.ok(Math.abs(hit.top - top) < 4, `${hit.top} for ${top}`); assert.ok(hit.t > back); }
  assert.equal(stroke(80, { thru: false }).hit, null); assert.ok(stroke(80, { fwd: .25 }).hit.pace > stroke(80, { fwd: .6 }).hit.pace * 1.5);
});
test('a straight stroke reads straight even when the forearm rolls open and shut', () => { assert.ok(Math.abs(stroke(110, { roll: 70 }).hit.w) < 9); assert.ok(stroke(110, { roll: 70, twist: 45 }).hit.w > 20); assert.ok(stroke(110, { twist: -45 }).hit.w < -20); });
test('lowering the club slowly lowers the power', () => { const s = new Stroke(); s.grab(); const go = (a, t) => s.aim([Math.sin(a * Math.PI / 180), -Math.cos(a * Math.PI / 180), 0], t); let t = 0; for (let a = 0; a <= 100; a += 2) go(a, t += 16); for (let i = 0; i < 160; i++) assert.equal(go(100 - i * .25, t += 16), false); assert.ok(s.top < 66 && s.top > 55, String(s.top)); });

test('tennis scoring', () => {
  const s = new TennisScore(2); for (let i = 0; i < 3; i++) { s.point(0); s.point(1); } assert.equal(s.call(), 'Deuce'); s.point(1); assert.deepEqual(s.names(), ['–', 'Ad']); assert.equal(s.call(), 'Advantage receiver'); assert.equal(s.onPoint(1), 'game'); s.point(0); assert.equal(s.call(), 'Deuce'); s.point(0); assert.equal(s.point(0), 'game');
  assert.deepEqual(s.games, [1, 0]); assert.equal(s.server, 1); s.point(0); assert.equal(s.call(), 'love fifteen'); s.point(0); s.point(0); assert.equal(s.onPoint(0), 'match'); assert.equal(s.point(0), 'match'); assert.equal(s.winner, 0);
});
test('bowling scoring', () => {
  const play = (n, ...r) => { const s = new BowlScore(n); r.forEach(k => s.roll(k)); return s; };
  const perfect = play(10, ...Array(12).fill(10)); assert.equal(perfect.total, 300); assert.ok(perfect.done);
  assert.equal(play(10, ...Array(21).fill(5)).total, 150); assert.equal(play(10, ...Array(20).fill(4)).total, 80); assert.equal(play(3, 10, 10, 10, 10, 10).total, 90);
  const s = play(10, 10, 3); assert.equal(s.standing, 7); assert.equal(s.roll(7), 'spare'); assert.deepEqual(s.totals().slice(0, 3), [20, null, null]); assert.equal(s.roll(0), 'miss'); assert.deepEqual(s.totals().slice(0, 2), [20, 30]);
  const last = play(1, 10, 4); assert.equal(last.standing, 6); assert.equal(last.done, false); last.roll(6); assert.ok(last.done); assert.deepEqual(last.marks(0), ['X', '4', '/']);
});
test('golf clubs carry realistic distances', () => {
  const flat = { height: () => 0, kind: () => 'fairway', wind: [0, 0] }, carry = c => { const b = finishBall(launch([0, 0, 0], 0, c, 1), flat); return -b.carry[1]; }, d = CLUBS.slice(0, 5).map(carry); console.log('# carry in metres', d.map(Math.round).join(' '));
  for (const [i, lo, hi] of [[0, 200, 250], [1, 175, 225], [2, 140, 180], [3, 110, 145], [4, 70, 100]]) assert.ok(d[i] > lo && d[i] < hi, `${CLUBS[i].name} ${d[i]}`);
  const slice = finishBall(launch([0, 0, 0], 0, CLUBS[0], 1, .6), flat), hook = finishBall(launch([0, 0, 0], 0, CLUBS[0], 1, -.6), flat); assert.ok(slice.p[0] > 15 && slice.p[0] < 90, 'slice ' + slice.p[0]); assert.ok(Math.abs(slice.p[0] + hook.p[0]) < 1);
  const wind = finishBall(launch([0, 0, 0], 0, CLUBS[0], 1), { ...flat, wind: [0, 6] }); assert.ok(-wind.carry[1] < d[0] - 8);
});
test('putts roll, break and drop', () => {
  const green = { height: () => 0, kind: () => 'green', cup: [0, -4] }, P = CLUBS[5]; let holed = 0; for (let p = .1; p < .6; p += .02) if (finishBall(launch([0, 0, 0], 0, P, p), green, .008).holed) holed++; assert.ok(holed >= 2, 'speeds that drop: ' + holed);
  assert.ok(!finishBall(launch([0, 0, 0], 0, P, 1), green, .008).holed); assert.ok(finishBall(launch([0, 0, 0], 0, P, .4), { ...green, cup: null, height: x => x * .03 }).p[0] < -.1);
});
test('batted balls and bases', () => {
  assert.ok(batted(47, 28, 0).dist > 115); assert.ok(batted(30, 28, 0).dist < 85); assert.ok(batted(40, 3, 0).dist < 45); assert.ok(batted(40, 25, -30).land[0] < 0);
  const i = new Inning(); i.hit(1, 'a'); i.hit(2, 'b'); assert.deepEqual(i.bases, [null, 'b', 'a']); i.walk('c'); assert.deepEqual(i.bases, ['c', 'b', 'a']); assert.deepEqual(i.walk('d'), ['a']); assert.equal(i.hit(4, 'e').length, 4); assert.equal(i.runs, 5); assert.deepEqual(i.bases, [null, null, null]);
  i.strike(); i.strike(); assert.equal(i.strike(true), false); assert.equal(i.strike(), true); i.out(); i.out(); assert.equal(i.out(), true);
});

test('a golf club reads as one angle however the player stands', () => {
  for (const turn of [0, 1.2, -2]) {
    const A = new Arc(), at = d => { const r = d * Math.PI / 180, x = Math.sin(r); return [x * Math.cos(turn), -Math.cos(r), x * Math.sin(turn)]; };
    for (let i = 0; i < 30; i++) A.step(at(0), .016); assert.ok(A.ready); assert.equal(A.angle, 0);
    for (let d = 0; d <= 120; d += 4) A.step(at(d), .016, false); assert.ok(Math.abs(A.angle - 120) < 1); assert.equal(A.coming, false);
    for (let d = 120; d >= -150; d -= 10) A.step(at(d), .016, false); assert.ok(A.coming); assert.ok(Math.abs(A.angle + 150) < 1);
  }
});

test('a punch pushes the glove forward on iPhones and Androids alike', () => {
  for (const sign of [1, -1]) for (const beta of [0, 60]) { // the two disagree about which way acceleration is positive
    const M = new Motion(), b = beta * Math.PI / 180, own = (y, u) => ({ x: 0, y: (y * Math.cos(b) + u * Math.sin(b)) * sign, z: (-y * Math.sin(b) + u * Math.cos(b)) * sign }), feed = (a, n) => { for (let i = 0; i < n; i++) { M.orient(0, beta, 0, i * 16); M.shove(own(a, 0), own(a, 9.8), .016); } };
    feed(0, 60); M.facing(); feed(30, 6); feed(-30, 3); assert.ok(M.push[2] > .1, `forward, got ${M.push}`); assert.ok(Math.abs(M.push[0]) < .02 && Math.abs(M.push[1]) < .05);
    feed(0, 120); assert.ok(Math.hypot(...M.push) < .02, 'and comes back');
  }
});

test('table tennis: serve changes every two points, then every one from ten all, and a full game is won by two', () => {
  const s = new PongScore(11), who = []; for (let i = 0; i < 20; i++) { who.push(s.server); s.point(i % 2); } assert.deepEqual(who.slice(0, 8), [0, 0, 1, 1, 0, 0, 1, 1]); assert.equal(s.winner, null); const a = s.server; s.point(0); assert.equal(s.onPoint(0), true); assert.equal(s.server, 1 - a); s.point(1); s.point(1); assert.equal(s.point(1), 'match'); assert.equal(s.winner, 1);
  const q = new PongScore(7); for (let i = 0; i < 6; i++) { q.point(0); q.point(1); } assert.equal(q.point(1), 'match');
});
const fling = (disc, p, bend = 0, hand = 1) => { const b = throwDisc([0, 1.2, 0], 0, disc, p, bend, hand); let top = 0; while (!b.done) { flyDisc(b, .01, { height: () => 0 }); top = Math.max(top, b.p[1]); } return { far: -b.p[2], x: b.p[0], top }; };
test('discs fly further the harder they are thrown, bend the way they are tipped, and a left-hander mirrors a right-hander', () => {
  for (const d of DISCS) { let last = 0; for (const p of [.1, .3, .5, .7, .9, 1]) { const { far, top } = fling(d, p); assert.ok(far > last && top < 12, `${d.id} ${p} ${far}`); last = far; } assert.ok(fling(d, .8, .6).x > 2 && fling(d, .8, -.6).x < -2); const r = fling(d, .8, .3), l = fling(d, .8, -.3, -1); assert.ok(Math.abs(r.x + l.x) < .01 && Math.abs(r.far - l.far) < .01); }
  assert.ok(fling(DISCS[0], 1).far > 70 && fling(DISCS[2], 1).far < 28);
});
test('a cut fruit falls into two closed halves that add up to the whole', () => {
  const v = [[1, 1, 1], [-1, -1, 1], [-1, 1, -1], [1, -1, -1]], f = [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]].flat(), P = f.flatMap(i => v[i]), vol = q => { let s = 0; for (let i = 0; i < q.length; i += 9) { const [a, b, c, d, e, g, h, k, l] = q.slice(i, i + 9); s += (a * (e * l - g * k) - b * (d * l - g * h) + c * (d * k - e * h)) / 6; } return s; };
  const n = [.2, .9, .3], L = Math.hypot(...n), [a, b] = cleave({ position: P, normal: P.map(() => 0), uv: null, index: null }, n.map(x => x / L)), whole = Math.abs(vol(P)), A = Math.abs(vol([...a.position, ...a.cap.position])), B = Math.abs(vol([...b.position, ...b.cap.position])); assert.ok(A > .1 && B > .1); assert.ok(Math.abs(A + B - whole) < .01, `${A} + ${B} = ${whole}`);
});
