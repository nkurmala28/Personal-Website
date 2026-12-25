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

test('seven pages, without the overview that only lists the three after it', () => {
  assert.match(source, /stops: \[0, 1, 3, 4, 5, 6, 7\]/);
  assert.match(source, /if \(i === CD\) i = S0;/);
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
