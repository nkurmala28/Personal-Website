import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIT_OFF, FIT_ON, strapFit, swipeTurn } from '../src/phone-gestures.mjs';

test('a quick vertical flick turns one section, up for next and down for previous', () => {
  assert.equal(swipeTurn({dx:4, dy:-90, ms:140}), 1);
  assert.equal(swipeTurn({dx:-6, dy:90, ms:140}), -1);
});

test('text still to be read keeps the gesture', () => {
  assert.equal(swipeTurn({dx:0, dy:-90, ms:140, atStart:true, atEnd:false}), 0);
  assert.equal(swipeTurn({dx:0, dy:90, ms:140, atStart:false, atEnd:true}), 0);
});

test('a slow drag of the watch, a sideways swipe and a tap never change section', () => {
  assert.equal(swipeTurn({dx:0, dy:-200, ms:900}), 0);
  assert.equal(swipeTurn({dx:-90, dy:-60, ms:140}), 0);
  assert.equal(swipeTurn({dx:1, dy:-9, ms:60}), 0);
});

test('the old strap is fully off before the new one goes on, and it ends seated', () => {
  assert.equal(strapFit(0).off, 0);
  assert.equal(strapFit(FIT_OFF - 1e-6).swapped, false);
  const swap = strapFit(FIT_OFF);
  assert.equal(swap.swapped, true); assert.equal(swap.off, 1);
  assert.deepEqual(strapFit(FIT_OFF + FIT_ON + 0.01), {off:0, swapped:true, done:true});
});

test('the redesign stays behind its address flag and off the desktop', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  assert.match(html, /\[\?&\]m=2\\b\/\.test\(location\.search\) && matchMedia\('\(max-width:800px\)'\)\.matches\) document\.documentElement\.classList\.add\('m2'\)/);
  assert.match(main, /const M2 = !RAIL && document\.documentElement\.classList\.contains\('m2'\)/);
});
