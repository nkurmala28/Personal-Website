import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');

test('strap textures bake as generators that yield between rows', () => {
  const source = readFileSync(new URL('../src/strap-surfaces.mjs', import.meta.url), 'utf8');
  assert.match(source, /function\* strapBake\(H, tile, fill, draw\)/);
  assert.match(source, /yield\* fill\(h, iC\.data, iR\.data, W, H\)/);
  assert.match(source, /function\* leatherMaps\(o\) \{ const T = yield\* grainTileG\(o\.cell, o\.sd\);/);
  assert.match(source, /function\* liningMaps\(/);
  assert.equal((source.match(/function\* \(h, C, R, W, H\) \{/g) || []).length, 6);
});

function queue() {
  const requests = [];
  class Worker {
    postMessage(job) { requests.push(job); }
    terminate() { this.stopped = true; }
  }
  const strap = () => ({ maps: true, len: true, mats: [{}, {}], backs: [{}, {}] });
  const STRAPS = { consulting: strap(), quant: strap(), banking: strap(), upcycle: strap() };
  let now = 0;
  const context = {
    STRAPS, CALF: { L: [72.5, 105] }, RSV: Object.values(STRAPS).map(st => ({st})), upGone: false,
    RAIL: true, mobileViewport: { matches: false }, Worker, window: { Worker, OffscreenCanvas: true },
    location: { protocol: 'http:' }, performance: { now: () => ++now },
    uploads: [],
    *bakeStrap() { yield; yield; return { fronts: [{}, {}], backs: [{}, {}] }; }
  };
  const code = source.slice(source.indexOf('const bgD ='), source.indexOf('function makeStrap('));
  return { ...runInNewContext(code + '({bgD, dress, dressPump})', context), STRAPS, requests };
}

test('a new choice takes priority after the current worker job and reuses its lining', () => {
  const { bgD, dress, dressPump, STRAPS, requests } = queue();
  dressPump(3);
  const worker = bgD.worker;
  dress(STRAPS.banking);
  dressPump(3);
  assert.equal(requests.length, 1);
  assert.equal(STRAPS.consulting.dressed, undefined);
  for (const name of ['consulting', 'banking', 'quant']) {
    const { key, includeLining } = requests.at(-1);
    assert.equal(key, name);
    assert.deepEqual(requests.at(-1).lengths, [72.5, 105]);
    assert.equal(includeLining, name === 'consulting');
    worker.onmessage({ data: { fronts: [{}, {}], backs: includeLining ? [{}, {}] : [] } });
    assert.equal(STRAPS[name].dressed, true);
    dressPump(3);
  }
  assert.equal(worker.stopped, true);
  assert.equal(requests.length, 3);
});

test('a blocked worker retries the selected strap in bounded slices', () => {
  const { bgD, dress, dressPump, STRAPS, requests } = queue();
  dress(STRAPS.banking);
  dressPump(1);
  bgD.worker.onerror();
  dressPump(1);
  dress(STRAPS.banking);
  dressPump(1);
  assert.equal(STRAPS.banking.dressed, undefined);
  dressPump(1);
  assert.equal(STRAPS.banking.dressed, true);
  assert.equal(requests.length, 1);
});

test('background baking runs from the frame loop on a per-frame budget, not as whole-strap stalls', () => {
  assert.match(source, /if \(!first\) dressPump\(clamp\(dt, 0\.004, 1 \/ 60\) \* 1000 \* \(jump \|\| down \|\| performance\.now\(\) - \(window\.__actK \|\| 0\) < 250 \? 0\.2 : 0\.5\)\);/);
  assert.doesNotMatch(source, /vis <= 0\.3 && !intro\.on && !jump && railDressAt >= 0/);
  assert.doesNotMatch(source, /if \(st\) \{ dress\(st\); idle\(next\); \}/);
});
