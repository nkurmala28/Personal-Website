import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('strap textures bake as generators that yield between rows', () => {
  assert.match(source, /function\* strapBake\(H, tile, fill, draw\)/);
  assert.match(source, /yield\* fill\(h, iC\.data, iR\.data, W, H\)/);
  assert.match(source, /function\* leatherMaps\(o\) \{ const T = yield\* grainTileG\(o\.cell, o\.sd\);/);
  assert.match(source, /function\* liningMaps\(/);
  assert.equal((source.match(/function\* \(h, C, R, W, H\) \{/g) || []).length, 6);
});

test('a strap is dressed all at once at the end, and on-demand dressing finishes the background job', () => {
  assert.match(source, /function\* dressG\(st\)/);
  assert.match(source, /if \(st\.dressed\) return; st\.dressed = true;\n    st\.mats\.forEach/);
  assert.match(source, /if \(bgD\.st === st\) \{ const g = bgD\.g; bgD\.st = bgD\.g = null; runG\(g\); \} else runG\(dressG\(st\)\); \}/);
});

test('background baking runs from the frame loop on a per-frame budget, not as whole-strap stalls', () => {
  assert.match(source, /if \(!first && !intro\.on\) dressPump\(clamp\(dt, 0\.004, 1 \/ 60\) \* 1000 \* \(jump \|\| down \|\| performance\.now\(\) - \(window\.__actK \|\| 0\) < 250 \? 0\.2 : 0\.5\)\);/);
  assert.doesNotMatch(source, /vis <= 0\.3 && !intro\.on && !jump && railDressAt >= 0/);
  assert.doesNotMatch(source, /if \(st\) \{ dress\(st\); idle\(next\); \}/);
});
