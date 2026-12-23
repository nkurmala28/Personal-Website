import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chapterAt, strapAt } from '../src/phone-flow.mjs';

const page = [0, 1, 1, 1, 1, 1, 2, 3, 4, 5, 6, 7];

test('the watch holds its pose while the jobs scroll by and follows the finger elsewhere', () => {
  assert.equal(chapterAt(page, 0), 0);
  assert.equal(chapterAt(page, .5), .5);
  for (const at of [1, 2.4, 3.9, 5]) assert.equal(chapterAt(page, at), 1);
  assert.equal(chapterAt(page, 5.25), 1.25);
  assert.equal(chapterAt(page, 11), 7);
});

test('scrolling past either end leaves the watch at the first or last chapter', () => {
  assert.equal(chapterAt(page, -.4), 0);
  assert.equal(chapterAt(page, 12.3), 7);
});

test('each job wears its own strap, and it only changes while none is on the watch', () => {
  for (let i = 0; i < 5; i++) assert.deepEqual(strapAt(5, i), {job: i, off: 0});
  let worn = 0;
  for (let at = 0; at <= 4; at += .01) {
    const s = strapAt(5, at);
    assert.ok(s.off >= 0 && s.off <= 1);
    if (s.job !== worn) { assert.ok(s.off > .97, `changed at ${at} with the strap ${1 - s.off} on`); worn = s.job; }
  }
  assert.equal(worn, 4);
});

test('the first and last strap stay on as the page moves on to the neighbouring sections', () => {
  assert.deepEqual(strapAt(5, -.6), {job: 0, off: 0});
  assert.deepEqual(strapAt(5, 4.7), {job: 4, off: 0});
});
