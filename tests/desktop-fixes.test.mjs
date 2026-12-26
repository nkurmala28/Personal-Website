import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function functionSource(name) {
  const start = source.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' exists');
  const open = source.indexOf('{', start);
  let depth = 1, end = open + 1;
  for (; depth && end < source.length; end++) {
    if (source[end] === '{') depth++;
    if (source[end] === '}') depth--;
  }
  assert.equal(depth, 0);
  return source.slice(start, end);
}

test('muted record player never leaks placeholder text and starts playing once unmuted', () => {
  const start = source.indexOf('const TRACKS =');
  const end = source.indexOf('function zoomOut()', start);
  const deckCode = source.slice(start, end);
  assert.doesNotMatch(source, /\[Your last played song\]/);

  const nowEl = {
    textContent: '',
    children: [],
    replaceChildren() { this.children = []; this.textContent = ''; },
    appendChild(child) { this.children.push(child); this.textContent += child.textContent || ''; }
  };
  const needleBtn = { textContent: 'Drop the needle' };
  let plays = 0, pauses = 0, crackleStarts = 0, crackleStops = 0;

  class FakeAudio {
    constructor() { this.src = ''; this.listeners = {}; }
    addEventListener(type, fn) { this.listeners[type] = fn; }
    play() { plays++; return Promise.resolve(); }
    pause() { pauses++; }
  }

  const fakeCtx = {
    sampleRate: 100,
    currentTime: 0,
    createMediaElementSource: () => ({ connect() {} }),
    createGain: () => ({ gain: { value: 0, exponentialRampToValueAtTime() {} }, connect() { return this; } }),
    createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }),
    createBufferSource: () => ({
      connect() { return this; },
      start() { crackleStarts++; },
      stop() { crackleStops++; }
    }),
    createBiquadFilter: () => ({ frequency: { value: 0 }, connect() { return this; } })
  };

  const state = {
    CT: { interests: { music: { tracks: [{ file: 'music/jazz.mp3', title: 'Rainy Night', artist: 'Alex' }] } } },
    Audio: FakeAudio,
    document: { createElement: (tag) => ({ tag, textContent: '', src: '', alt: '', className: '' }) },
    $: (id) => id === 'int-now' ? nowEl : id === 'int-needle' ? needleBtn : null,
    actx: null, master: {}, muted: true, needle: false, selInt: 'music', musicAcrossSite: false, crackle: null,
    audioOn() { if (!state.muted && !state.actx) state.actx = fakeCtx; },
    ping() {},
    Math, Float32Array
  };

  vm.createContext(state);
  vm.runInContext(deckCode, state);

  // Drop needle while muted: no placeholder leak, no playback yet, informative muted status.
  state.setNeedle(true);
  assert.equal(state.needle, true);
  assert.equal(plays, 0);
  assert.equal(crackleStarts, 0);
  assert.match(nowEl.textContent, /muted/i);
  assert.match(nowEl.textContent, /Rainy Night, Alex/);
  assert.doesNotMatch(nowEl.textContent, /\[Your last played song\]/);

  // Unmute while needle is already down: playback and crackle start immediately without lifting.
  state.muted = false;
  state.syncDeckAudio();
  assert.equal(plays, 1);
  assert.equal(crackleStarts, 1);
  assert.equal(nowEl.textContent, 'Now playing: Rainy Night, Alex');

  // Re-muting pauses playback and stops crackle cleanly.
  state.muted = true;
  state.syncDeckAudio();
  assert.equal(pauses, 1);
  assert.equal(crackleStops, 1);
  assert.match(nowEl.textContent, /muted/i);
});

test('small seconds hand stays above the Astronomic sub-dial on every frame', () => {
  const mech = functionSource('mechanism');
  assert.match(mech, /hSec\.position\.z\s*=\s*mobileViewport\.matches\s*\?\s*Math\.max\(secHandZ,\s*ZD \+ 0\.02\)\s*:\s*secHandZ/);
  assert.match(source, /secHandZ\s*=\s*ZD \+ \(own \? DIALS\[k\]\.secZ \+ 0\.1 : -0\.24\)/);

  // Verify numerically for Astronomic (secZ = -0.16) vs sub-dial print (ZD - 0.152).
  const ZD = 2.0, skySecZ = -0.16;
  const computed = ZD + skySecZ + 0.1;
  assert.ok(computed > ZD - 0.152, 'desktop Astronomic seconds hand must sit above sub-dial print');
});

test('dial picker does not hijack Experience strap, uses consistent labels, and layers above rail', () => {
  const dialClicks = source.slice(source.indexOf('dots.forEach('), source.indexOf('pickWay(\'silver\')'));
  assert.doesNotMatch(dialClicks, /pickStrap/);

  const upcycle = functionSource('unlockUpcycle');
  assert.doesNotMatch(upcycle, /pickStrap/);
  assert.match(upcycle, /dataset\.label\s*=\s*WAYS\.upcycle\.name/);

  assert.match(source, /ecru:\s*\{\s*name:\s*'\\u00c9cru sector'/);
  assert.match(html, /#top:has\(#dial-picker\[open\]\)\{z-index:15\}/);
  assert.match(html, /button\[data-way="upcycle"\]::after\{content:attr\(data-label\)\}/);
});

test('desktop scroll steps through Projects -> Coding projects -> Writing -> Film -> About Me -> Contact', () => {
  const wheelSrc = functionSource('wheelStep');
  const jumpSrc = functionSource('jumpTo');
  const scrolls = [];
  let now = 1000;
  const state = {
    WG: { t: 0, t0: 0, sign: 0, v: 0, acc: 0, done: false, to: -1, at: 0, lock: 0 },
    SNAP: true, PITCH: 900, SLAST: 7, N: 8, CD: 2, scrollY: 1800,
    cur: 2, workHold: null, focus: null, reduce: true, mobileViewport: { matches: false },
    caught: [], sPrev: 2, lockOff: false,
    stopOf: (c) => c,
    total: () => 900 * 7,
    clamp: (x, a, b) => Math.min(b, Math.max(a, x)),
    performance: { now: () => now },
    window: { scrollTo(...args) { const top = typeof args[0] === 'object' ? args[0].top : args[1]; scrolls.push(top); state.scrollY = top; } },
    Math
  };
  vm.createContext(state);
  vm.runInContext(wheelSrc + '\n' + jumpSrc, state);

  // From Projects hub (stop 2), scrolling down steps sequentially into Coding projects (3), Writing (4), Film (5), About Me (6), Contact (7).
  for (const expectedStop of [3, 4, 5, 6, 7]) {
    now += 1000;
    state.wheelStep(1);
    assert.equal(state.WG.to, expectedStop);
    assert.equal(state.scrollY, expectedStop * 900);
  }

  // Scrolling back up from Coding projects (stop 3) returns to Projects hub (2), then Experience (1).
  state.jumpTo(3);
  assert.equal(state.WG.to, -1);
  assert.equal(state.scrollY, 2700);
  now += 1000;
  state.wheelStep(-1);
  assert.equal(state.scrollY, 1800);
  now += 700;
  state.wheelStep(-1);
  assert.equal(state.scrollY, 900);
});

test('timeline expands sub-items for Coding projects / Writing / Film, indexed brass markers, box/bin off, and top-right LinkedIn link', () => {
  assert.match(source, /const SCH = \[0, 1, 2, 3, 4, 5, 6, 7\]/);
  assert.match(source, /WNAME = \{ moon: 'Coding projects', sec: 'Writing', date: 'Film' \}/);
  assert.match(source, /const BOX_ENABLED = true, BOX_EGG = false;/);
  assert.match(source, /else if \(BOX_EGG\) \{ const t2 = T - TL/);   // the box that slips away makes no landing thump
  assert.doesNotMatch(html, /id="i-skip"/);   // no Skip button on the intro; Escape still skips it
  assert.match(source, /function tryOpen\(\) \{[^}]*openBox\(\);/);
  assert.match(source, /localStorage\.setItem\('unboxed', new Date\(\)\.toDateString\(\)\)/);
  assert.match(source, /railSub\.className = 'rail-sub'/);
  assert.match(source, /const subOpen = act >= S0 && act < CB/);
  assert.match(source, /const topLi = \$\('top-li'\)/);

  // Caseback marker numbers match the four entries in the movement index.
  for (const [i,k] of ['music','soccer','cooking','snow'].entries()) {
    assert.ok(html.includes('data-int="' + k + '" data-index="0' + (i+1) + '"'));
  }
  assert.match(html, /content:attr\(data-index\)/);
  assert.doesNotMatch(html, /#ff3d9a/);

  // Timeline expansion styles exist for both desktop and mobile
  assert.match(html, /#rail\.sub-open \.rail-sub\{grid-template-rows:1fr/);
  assert.match(html, /html\.mobile-tabs #rail\.sub-open \.rail-sub\{max-height:46px/);

  // The box opens a desktop's first visit of the day only, never a phone's; LinkedIn logo present in top right
  assert.match(html, /seen = localStorage\.getItem\('unboxed'\) === new Date\(\)\.toDateString\(\)/);
  assert.match(html, /\(!phone && !reduce && !seen && !h\)\)\) \{ b\.classList\.add\('intro'\)/);
  assert.match(html, /<a id="top-li" href="https:\/\/www\.linkedin\.com\/in\/nikhilk28\/"/);
});

test('desktop keyboard Escape exits Focus, Arrow keys step chapters, and scrollable plate scrolls first', () => {
  const listeners = {};
  const snapBlockStart = source.indexOf('const WG =');
  const snapBlockEnd = source.indexOf('const total =', snapBlockStart);
  const snapCode = source.slice(snapBlockStart, snapBlockEnd);
  const focusKeyStart = source.indexOf("addEventListener('keydown'", source.indexOf('function closeFocus'));
  const focusKeyEnd = source.indexOf('/* where the camera looks', focusKeyStart);
  const focusKeyCode = source.slice(focusKeyStart, focusKeyEnd);

  const scrolls = [];
  const plate = { scrollHeight: 500, clientHeight: 260, scrollTop: 0, scrollBy({ top }) { this.scrollTop += top; } };
  let closed = 0, jumped = null, stepped = 0;

  const state = {
    SNAP: true, PITCH: 900, SLAST: 4, N: 8, CD: 2, scrollY: 900,
    workHold: null, focus: null, jump: null, reduce: true, intro: { on: false },
    mobileViewport: { matches: false },
    fEl: { scrollHeight: 200, clientHeight: 200, scrollTop: 0 },
    $: (id) => id === 'nudge' ? { hidden: true } : null,
    document: { querySelector: (sel) => sel === '.panel.railed.live .plate' ? plate : null },
    clamp: (x, a, b) => Math.min(b, Math.max(a, x)),
    performance: { now: () => 2000 },
    window: { scrollTo(...args) { const top = typeof args[0] === 'object' ? args[0].top : args[1]; scrolls.push(top); state.scrollY = top; } },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    closeFocus() { closed++; state.focus = null; state.workHold = null; },
    jumpTo(i) { jumped = i; },
    stepFocus(d) { stepped += d; },
    Math
  };
  vm.createContext(state);
  vm.runInContext(snapCode + '\n' + focusKeyCode, state);

  const press = (key) => {
    const ev = { key, defaultPrevented: false, target: { closest: () => null }, preventDefault() { this.defaultPrevented = true; } };
    for (const fn of listeners.keydown) fn(ev);
    return ev;
  };

  // On Experience with overflowing .plate: ArrowDown scrolls .plate first instead of leaving Experience.
  press('ArrowDown');
  assert.equal(plate.scrollTop, 72);
  assert.deepEqual(scrolls, []);

  // Once .plate reaches the bottom, ArrowDown steps to the next chapter (stop 2 = 1800).
  plate.scrollTop = 240;
  press('ArrowDown');
  assert.deepEqual(scrolls, [1800]);

  // Inside Focus mode: Escape exits Focus, ArrowRight steps items.
  state.focus = 'moon'; state.workHold = 3;
  press('ArrowRight');
  assert.equal(stepped, 1);
  press('Escape');
  assert.equal(closed, 1);
  assert.equal(state.focus, null);

  // Home / End jump directly to first / last chapters.
  press('End');
  assert.equal(jumped, 7);
  press('Home');
  assert.equal(jumped, 0);

  assert.match(html, /\.panel\.railed \.plate\{[^}]*bottom:0;[^}]*overflow-y:auto/);
  assert.match(html, /@media \(min-width:801px\) and \(max-height:820px\)/);
  assert.match(html, /body\.zoomed #copy::before/);
  assert.doesNotMatch(html, /<section id="focus"[^>]*aria-live="polite"/);
});

test('desktop keeps 3D strap tray across touchscreen laptops and narrow-to-wide resize, and never throttles shadows during motion', () => {
  assert.match(source, /const shortTouchViewport = matchMedia\('\(pointer:coarse\) and \(max-height:500px\) and \(max-width:1000px\)'\);/);
  assert.match(source, /if \(!RAIL\) \{[\s\S]*upgradeDesktop[\s\S]*location\.reload\(\);/);
  assert.match(source, /const needShadow = shadowUpdateDue\(mob && !SHADE, now, shadowAt, first\);/);
  assert.match(source, /const SHADE = [^;]*contains\('m2'\) && \/\[\?&\]sh=1/, 'shadows on a phone stay behind their own address');
  assert.doesNotMatch(source, /shadowUpdateDue\(mob \|\| quality < 1/);
  assert.match(source, /gBack\.visible = LAY\.back\.o > 0\.01 && !\(mob && movementHidden && facing > 0\.96/);
});
