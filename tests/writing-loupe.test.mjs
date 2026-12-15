import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const content = readFileSync(new URL('../content.js', import.meta.url), 'utf8');

test('every article names a watch photo that exists, a short label, a credit, date, and one highlighted fact without publication prefix in body', () => {
  const ctx = { window: {} }; vm.runInNewContext(content, ctx);
  const a = ctx.window.CONTENT.articles;
  assert.equal(a.length, 4);
  for (const it of a) {
    assert.ok(it.fact && it.short && it.credit && it.date, it.title + ' has fact, short, credit and date');
    assert.doesNotMatch(it.text, /^Wrist Review,/i, it.title + ' omits Wrist Review date prefix from description');
    assert.ok(readFileSync(new URL('../' + it.image, import.meta.url)).length > 10000, it.image + ' exists');
  }
  assert.match(html, /#f-fact::before\{content:"\\201C"/);
  assert.match(html, /#f-fact::after\{content:"\\201D"/);
});

test('the Writing loupe sits over the small seconds, with the hand on the rim and the other watches round it', () => {
  assert.match(html, /<div id="wr-ui" aria-hidden="true" inert>/);
  assert.match(html, /<blockquote id="f-fact" hidden><\/blockquote>/);
  assert.match(source, /function secCircle\(\)/);
  assert.match(source, /hand\.style\.transform = 'rotate\(' \+ \(secSteps \* 360 \/ DATA\.sec\.items\.length\) \+ 'deg\)'/);
  assert.match(source, /function wrGo\(i\)[^\n]*d = \(\(i - idx\.sec\) % n \+ n\) % n; if \(!d\) return;/);   // the hand only ever goes clockwise
  assert.match(source, /secSteps \+= dir > 0 \? dir : n \+ dir;/);
  assert.match(source, /filmTick\(\); wrTick\(\);/);
  assert.match(source, /hit\(c\.cx, c\.cy, R\)/);                                       // kept off the section menu
  assert.match(html, /#wr-hand svg\{position:absolute;left:calc\(50% - var\(--aw\) \/ 2\);top:calc\(var\(--R,200px\) \* \.07 - var\(--aw\) \* \.1\)/);   // a lone blued arrowhead on the seconds track, its tip just short of the watch it points at
});

test('the projects dial shows each app icon, not a paused frame of its film', () => {
  assert.match(source, /const src = it\.thumb \|\| it\.poster \|\| it\.video \|\| it\.image;/);
  assert.match(source, /im\.src = src; \} \}\);/);
  assert.match(source, /projTile\(g, it, r, m, !!it\.thumb\)/);
});

test('the lug tops are satin all the way over the down-turned end', () => {
  assert.match(source, /ribbonGeo\(lugTop, \(\) => 2\.2/);
  assert.match(source, /\[\[21\.9, -4\.9\], \[21\.9, -5\.7\], \[21\.1, -5\.6\], 8\]/);
});
