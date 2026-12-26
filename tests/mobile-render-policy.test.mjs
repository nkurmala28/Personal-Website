import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mobilePixelRatio, movementIsCovered, ribbonNeedsUpdate, shadowUpdateDue } from '../src/mobile-render-policy.mjs';

test('phone rendering retains high-density detail without a one-way low-resolution fallback', () => {
  assert.equal(mobilePixelRatio(390, 844, 3), 3);
  assert.equal(mobilePixelRatio(430, 932, 3), 3);
  assert.equal(mobilePixelRatio(390, 844, 2), 2);
  assert.equal(mobilePixelRatio(390, 844, 1), 1);
  assert.ok(mobilePixelRatio(800, 1280, 3) ** 2 * 800 * 1280 <= 4_000_001);
  assert.equal(mobilePixelRatio(390, 844, 4), 3);
});

test('movement culling never hides rear, side, exploded, or transparent views', () => {
  assert.equal(movementIsCovered(.9, 0, 0, 1, 1), true);
  for (const facing of [-1, 0, .65]) assert.equal(movementIsCovered(facing, 0, 0, 1, 1), false);
  assert.equal(movementIsCovered(.9, 11, 0, 1, 1), false);
  assert.equal(movementIsCovered(.9, 0, 1, 1, 1), false);
  assert.equal(movementIsCovered(.9, 0, 0, .99, 1), false);
  assert.equal(movementIsCovered(.9, 0, 0, 1, .99), false);
});

test('strap cache accumulates subpixel movement and invalidates external flight writes', () => {
  const geo = {userData: {}, attributes: {position: {version: 0}}};
  const points = [[0,0], [1,2], [2,4]], width = () => 20, thickness = () => 3;
  assert.equal(ribbonNeedsUpdate(geo, points, width, thickness, 1, false), true);
  geo.attributes.position.version++;
  assert.equal(ribbonNeedsUpdate(geo, points, width, thickness, 1, false), false);
  points[2][1] += .006;
  assert.equal(ribbonNeedsUpdate(geo, points, width, thickness, 1, false), false);
  points[2][1] += .006;
  assert.equal(ribbonNeedsUpdate(geo, points, width, thickness, 1, false), true);
  geo.attributes.position.version++;
  assert.equal(ribbonNeedsUpdate(geo, points, width, thickness, 1, false), false);
  geo.attributes.position.version++; // NATO flight wrote the buffer independently
  assert.equal(ribbonNeedsUpdate(geo, points, width, thickness, 1, false), true);
  geo.attributes.position.version++;
  assert.equal(ribbonNeedsUpdate(geo, points, () => 19, thickness, 1, false), true);
});

test('mobile shadow refresh has a bounded cadence and desktop keeps every update', () => {
  assert.equal(shadowUpdateDue(true, 16, 0, false), false);
  assert.equal(shadowUpdateDue(true, 34, 0, false), true);
  assert.equal(shadowUpdateDue(true, 0, 0, true), true);
  assert.equal(shadowUpdateDue(false, 1, 0, false), true);
});

test('motion quality reacts to sustained slow frames and restores after settling', async () => {
  const { createMotionQuality } = await import('../src/mobile-render-policy.mjs');
  const quality = createMotionQuality();
  for (let i=0; i<20; i++) assert.equal(quality(i*50,50,false),1);
  for (let i=0; i<7; i++) assert.equal(quality(1000+i*32,32,true),1);
  assert.equal(quality(1224,32,true),.8);
  assert.equal(quality(1500,276,false),.8);
  assert.equal(quality(1600,100,false),1);
  for (let i=0; i<40; i++) assert.equal(quality(1700+i*16,16,true),1);
});

test('a laptop that cannot keep up steps down until it can, and starts its next turn there', async () => {
  const { createMotionQuality } = await import('../src/mobile-render-policy.mjs');
  const quality = createMotionQuality(); let now = 0;
  // each frame costs what its picture size costs: only half size is quick enough here
  const turn = (frames, cost) => { let q = 1, slow = 0; for (let i = 0; i < frames; i++) { const ms = cost(q); now += ms; if (ms > 23) slow++; q = quality(now, ms, true); } return {q, slow}; };
  const rest = () => { for (let i = 0; i < 12; i++) { now += 50; assert.ok(quality(now, 50, false) <= 1); } return quality(now += 50, 50, false); };
  const weak = q => q > .5 ? 34 : 16;
  assert.equal(turn(120, weak).q, .5); assert.equal(rest(), 1);
  assert.equal(turn(120, weak).q, .5); assert.equal(rest(), 1);
  const third = turn(120, weak);
  assert.equal(third.q, .5); assert.ok(third.slow <= 2, String(third.slow)); assert.equal(rest(), 1);
  // once it is comfortably quick again the picture sharpens step by step
  for (let i = 0; i < 3; i++) { turn(240, () => 12); rest(); }
  assert.equal(turn(30, () => 12).q, 1);
});

test('a browser that offers thirty frames a second is not taken for a slow phone', async () => {
  const { createMotionQuality, createDisplayBeat } = await import('../src/mobile-render-policy.mjs');
  const beat = createDisplayBeat(), quality = createMotionQuality(); let now = 0;
  for (let i = 0; i < 12; i++) beat(now += 33, false);
  assert.equal(Math.round(beat(now += 33, true)), 33);
  for (let i = 0; i < 90; i++) assert.equal(quality(now += 33, 33, true, beat(now, true)), 1);
  // really late, even for thirty a second, still lowers the picture
  let q = 1; for (let i = 0; i < 20; i++) q = quality(now += 70, 70, true, beat(now, true));
  assert.ok(q < 1);
});

test('the pace of the display is read only while nothing is drawn, and follows a change', async () => {
  const { createDisplayBeat } = await import('../src/mobile-render-policy.mjs');
  const beat = createDisplayBeat(); let now = 0;
  for (let i = 0; i < 12; i++) beat(now += 17, false);
  let b; for (let i = 0; i < 60; i++) b = beat(now += 34, true);   // slow drawing says nothing about the display
  assert.equal(Math.round(b), 17);
  for (let i = 0; i < 12; i++) b = beat(now += 33, false);
  assert.equal(Math.round(b), 33);
  for (let i = 0; i < 12; i++) b = beat(now += 17, false);
  assert.equal(Math.round(b), 17);
});
