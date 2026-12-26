import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const flow = source.slice(source.indexOf('function phoneFlow()'), source.indexOf('/* one small button for anyone who wants to go straight somewhere */'));

test('the phone trial plays its own moves: nothing in it scrolls the page', () => {
  assert.ok(flow.length > 1000);
  assert.doesNotMatch(flow, /scrollTo\b|scrollY/);
  const css = html.slice(html.indexOf('the phone redesign on trial (html.m2, see'));
  assert.doesNotMatch(css.slice(0, css.indexOf('</style>')), /scroll-snap/);
});

test('eight pages, the three works at a glance among them', () => {
  assert.match(source, /stops: \[0, 1, 2, 3, 4, 5, 6, 7\]/);
  assert.match(flow, /names = \['Home', 'Experience', 'Selected work', 'Coding projects', 'Writing', 'Film', 'Interests', 'Contact'\]/);
});

test('the watch turns under a finger only on the pages that have nothing to go through sideways', () => {
  assert.match(flow, /!D \? here\(\) === CD \? 'none' : 'turn'/);
});

test('one place reads the finger, and the ordinary phone layout keeps its own pace', () => {
  assert.equal(flow.match(/addEventListener\('touchmove'/g).length, 1);
  assert.doesNotMatch(flow, /addEventListener\('pointer/);
  assert.match(source, /phone \? FLOW\.on \? turnTime\(Math\.round\(c0\), i\) : 0\.65 : null/);
});

test('the trial stays behind its own address', () => {
  assert.match(html, /\[\?&\]m=2\\b/);
  assert.match(html, /#feed,#side\{display:none\}/);
});

test('the site never asks to feel the phone move', () => {
  for (const text of [source, html]) assert.doesNotMatch(text, /deviceorientation|devicemotion|DeviceMotion|DeviceOrientation|requestPermission|pit-curl/);
});

test('the pan can be shaken by hand, and a finger turns the watch further than the mouse', () => {
  assert.match(source, /propsGrab\(e\) \|\| panHand\.grab\(e\)/);
  assert.match(source, /gain: e\.pointerType === 'touch' \? 1\.6 : 1/);
});

test('a touch catches the watch, and a second finger does not pull it away', () => {
  assert.match(source, /addEventListener\('pointerdown', \(\) => \{ coast\.y = coast\.p = 0; \}, \{ passive: true, capture: true \}\)/);
  assert.match(source, /if \(down \|\| jump \|\| freeW < 0\.999\) coast\.y = coast\.p = 0;/);
  assert.match(source, /down\.id != null && e\.pointerId !== down\.id/);
  assert.match(source, /trail: e\.pointerType === 'touch' && hero && !reduce \? \[\] : null/, 'only a finger leaves momentum behind, never the mouse');
});

test('a sideways swipe during a page turn is kept for when the page is there', () => {
  assert.match(source, /early \? 'wait' : 'x'/);
  assert.match(source, /if \(FLOW\.later && \(!jump \|\| FLOW\.je >= 0\.6\)\)/);
  assert.match(source, /FLOW\.next = FLOW\.later = 0; FLOW\.je = 0;/);
});

test('the big ball can be pulled as well as the small one, and the readout stays on the trial', () => {
  assert.match(source, /panHand\.grab\(e\) \|\| ballHand\.grab\(e\)/);
  // a finger has the big ball only when it sets off downward, so up and sideways still go on to the next page and hobby
  assert.match(source, /e\.pointerType === 'touch'\) \{ maybe = /);
  assert.match(source, /dy < Math\.abs\(dx\) \* 0\.6\) return false; take\(/);
  assert.match(source, /const readout = SHADE \|\| \(M2 && /);
});
