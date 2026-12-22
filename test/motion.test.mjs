import test from 'node:test';
import assert from 'node:assert/strict';
import { Motion, upVector, might } from '../js/motion.js';
const near = (a, b, e = 0.02) => assert.ok(Math.abs(a - b) < e, `${a} ≈ ${b}`);

test('flat phone: up points out of the screen', () => near(upVector(0, 0).z, 1));

test('tilting the right side down steers right, held flat or propped up', () => {
  for (const beta of [0, 45]) {
    const m = new Motion();
    m.orient(0, beta, 25, 0); assert.ok(m.steer > 0.4, `beta ${beta}: ${m.steer}`);
    m.orient(0, beta, -25, 0); assert.ok(m.steer < -0.4);
  }
});

test('turning right moves the aim right, and across the compass wrap', () => {
  const m = new Motion();
  m.orient(5, 20, 0, 0); near(m.ax, 0);
  m.orient(353, 20, 0, 0); near(m.ax, 0.5);
  m.orient(5, 28, 0, 0); near(m.ay, 0.5); near(m.ax, 0);
});

test('overshooting drags the centre so turning back responds at once', () => {
  const m = new Motion();
  m.orient(90, 0, 0, 0); m.orient(10, 0, 0, 0); near(m.ax, 1);
  m.orient(22, 0, 0, 0); near(m.ax, 0.5);
});

test('sideways grip is recognised after a moment and then steers', () => {
  const m = new Motion();               // left edge up: gamma ~ 90
  for (let t = 0; t <= 1200; t += 100) m.orient(0, 0, 88, t);
  assert.equal(m.grip, 'left-up'); near(m.steer, 0, 0.05);
  // From the player's side the phone's bottom edge is now on the left; raising it steers right.
  m.orient(0, -20, 88, 1300); assert.ok(m.steer > 0.3, String(m.steer));
});

test('a hard flick is a swing once, gentle motion is not', () => {
  const m = new Motion();
  assert.equal(m.accel(2, 1, 0, 0), false);
  assert.equal(m.accel(16, 0, 0, 100), true);
  assert.equal(m.accel(16, 0, 0, 200), false);
  for (let t = 300; t < 1200; t += 30) m.accel(14, 0, 0, t);
  assert.ok(m.energy > 0.7);
});

test('a harder swing throws harder, and a tap still counts', () => {
  assert.ok(might({ p: .3 }) < might({ p: .6 }) && might({ p: .6 }) < might({ p: .9 }));
  near(might({ p: 0 }), .3); near(might({ p: 2 }), 1); near(might(), .55);
});
