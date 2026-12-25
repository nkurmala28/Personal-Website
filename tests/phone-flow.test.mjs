import { test } from 'node:test';
import assert from 'node:assert/strict';
import { glide, turnTime, give, follow, pushOff, axisOf, meant } from '../src/phone-flow.mjs';

test('a page turn moves at once, never backs up and comes to rest softly', () => {
  assert.equal(glide(0), 0); assert.equal(glide(1), 1);
  let last = 0, fastest = 0;
  for (let i = 1; i <= 1000; i++) { const x = glide(i / 1000); assert.ok(x >= last); fastest = Math.max(fastest, (x - last) * 1000); last = x; }
  assert.ok(glide(.1) > .07, 'under way in the first tenth');
  assert.ok(1 - glide(.95) < .003, 'hardly moving at the end');
  assert.ok(fastest < 1.6, 'no rush in the middle: ' + fastest);
});

test('no page turn is over in a blink, and none drags', () => {
  const stops = [0, 1, 3, 4, 5, 6, 7];
  for (const a of stops) for (const b of stops) { const t = turnTime(a, b); assert.ok(t >= .9 && t <= 1.5, a + ' to ' + b + ': ' + t); }
  assert.ok(turnTime(1, 3) > turnTime(0, 1)); assert.equal(turnTime(3, 1), turnTime(1, 3));
});

test('the watch gives under a finger but does not run after it', () => {
  assert.equal(give(0, 40), 0); assert.equal(give(-80, 40), -give(80, 40));
  let last = 0; for (let d = 1; d < 900; d += 7) { const g = give(d, 40); assert.ok(g > last && g < 40); last = g; }
});

test('a card glides to its place without swinging past, at any frame rate', () => {
  const run = (hz) => { const s = { x: 0, v: pushOff(40, 0, 1, 7.5) }; for (let t = 0; t < hz * .5; t++) { follow(s, 1, 1 / hz, 7.5); assert.ok(s.x <= 1); } return s.x; };
  assert.ok(Math.abs(run(60) - run(20)) < 1e-6);
  const s = { x: 0, v: 0 }; for (let i = 0; i < 180; i++) follow(s, 1, 1 / 60, 7.5); assert.deepEqual(s, { x: 1, v: 0 });
});

test('a push the wrong way counts for nothing', () => {
  assert.equal(pushOff(-9, 0, 1, 7.5), 0); assert.ok(pushOff(9, 1, 0, 7.5) <= 0); assert.ok(pushOff(-9, 1, 0, 7.5) < 0);
});

test('a finger goes up and down or sideways, never both', () => {
  assert.equal(axisOf(3, 4), null); assert.equal(axisOf(2, -30), 'y'); assert.equal(axisOf(-30, 12), 'x'); assert.equal(axisOf(20, 20), 'y');
});

test('a short slow touch changes nothing; a long one or a flick moves one on', () => {
  assert.equal(meant(-12, -2, 60), 0); assert.equal(meant(-40, -.1, 60), 0);
  assert.equal(meant(-90, 0, 60), 1); assert.equal(meant(90, 0, 60), -1);
  assert.equal(meant(-30, -.6, 60), 1); assert.equal(meant(30, .6, 60), -1);
  assert.equal(meant(-90, .8, 60), 0, 'pulled back before letting go');
});
