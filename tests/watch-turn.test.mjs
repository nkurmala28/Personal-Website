import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('the watch follows the hand by the clock, whatever the screen refresh rate', () => {
  const chase = source.match(/const chase = \(rate\) => ([^;]+);/)[1];
  assert.match(source, /hy \+= \(heroYaw - hy\) \* chase\((\d+)\)/);
  const rate = +source.match(/hy \+= \(heroYaw - hy\) \* chase\((\d+)\)/)[1];
  const follow = (hz) => { const at = new Function('dt', 'rate', 'return ' + chase); let hy = 0; for (let i = 0; i < hz / 10; i++) hy += (100 - hy) * at(1 / hz, rate); return hy; };
  assert.ok(Math.abs(follow(60) - follow(120)) < 0.01);
  assert.ok(Math.abs(follow(30) - follow(120)) < 0.01);
  assert.ok(follow(60) > 88);   // within a tenth of a second it has all but caught up
});

test('the page shows itself only after the strap has its leather and the hidden side is finished', () => {
  const start = source.indexOf('async function everythingReady'), code = source.slice(start, source.indexOf('const busyNow', start));
  assert.match(code, /!st\.dressed \|\| st\.keeperPending/);
  assert.match(code, /await prepareMovement\(behind\); await warmParts\(\{ hurry: behind/);
  assert.match(code, /Promise\.race\(\[work, after\(LIMIT\)\]\)/);   // and never waits for ever
  assert.match(source, /if \(RAIL && !mobileViewport\.matches\) askSurface\(STRAPS\.consulting\);/);
});
