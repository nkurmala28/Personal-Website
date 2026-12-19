import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const content = readFileSync(new URL('../content.js', import.meta.url), 'utf8');

test('the one film element lives in the page, silent and inline, and never starts from an attribute', () => {
  const tag = html.match(/<video id="th-v"[^>]*>/);
  assert.ok(tag, 'theater video exists');
  assert.match(tag[0], /playsinline/); assert.match(tag[0], /muted/); assert.match(tag[0], /preload="none"/);
  assert.doesNotMatch(tag[0], /autoplay/);
  assert.match(html, /<div id="theater" aria-hidden="true" inert role="dialog"/);
  assert.doesNotMatch(html, /id="f-watch"/); assert.doesNotMatch(html, /id="f-hold"/);
});

test('a project film is only fetched when its project is opened, and phones take the light file', () => {
  assert.doesNotMatch(source, /v\.preload = 'auto'; v\.src = it\.video/);   // the dial no longer pulls whole films at startup
  assert.match(source, /const src = it\.thumb \|\| it\.poster \|\| it\.video \|\| it\.image/);
  assert.match(source, /const src = !light && it\.videoHD \? it\.videoHD : it\.video;/);
  assert.match(source, /live: [^\n]*\(!!FILM\.it && !filmV\.paused\)/);       // a playing film keeps phone frames coming
});

test('every film in content.js names files that exist, with a poster; all four coding projects are shown in order', () => {
  const ctx = { window: {} }; vm.runInNewContext(content, ctx);
  const shown = ctx.window.CONTENT.projects.filter((p) => !p.hidden);
  assert.equal(shown.map((p) => p.title).join(' | '), '“Notch App” | Whisper | Course Tutor | Filming in progress');
  assert.doesNotMatch(shown.map((p) => p.title + ' ' + p.text).join(' '), /serval/i);
  assert.match(shown.find((p) => p.title === 'Whisper').text, /\n\nAlso, I didn’t want to pay for another subscription\.$/);
  assert.doesNotMatch(ctx.window.CONTENT.jobs.engineering.text, /\n\n/);
  assert.match(source, /DATA\.moon\.items = CT\.projects\.filter\(\(p\) => p && !p\.hidden\)\.map/);
  assert.match(source, /const moonTileR = Math\.min\(2\.2, DM \* Math\.sin\(Math\.PI \/ Math\.max\(2, NPROJ\)\) \* 0\.96\);/);
  assert.match(source, /if \(RAIL && !mob && railG\.visible\) \{[\s\S]*renderer\.clearDepth\(\);/);
  for (const p of ctx.window.CONTENT.projects) {
    if (!p.video) continue;
    assert.ok(p.poster, p.title + ' has a poster');
    for (const f of [p.video, p.poster, p.videoHD, p.thumb].filter(Boolean)) assert.ok(readFileSync(new URL('../' + f, import.meta.url)).length > 1000, f + ' exists');
  }
});

test('moonphase Watchmaker Loupe is steady, smooth-bordered, muted by default, click-to-pause, circular-scrubbable, and expands on the left with icon collapse', () => {
  assert.match(html, /id="loupe-ui"/);
  assert.match(html, /id="loupe-ring"[^>]*preserveAspectRatio="none"/);
  assert.match(html, /id="loupe-scrub"/);
  assert.match(html, /id="loupe-knob"/);
  assert.match(html, /id="loupe-play"/);
  assert.match(html, /id="loupe-mute"[^>]*class="loupe-pusher left"/);
  assert.match(html, /id="loupe-exp"[^>]*class="loupe-pusher right"/);
  assert.match(html, /<button id="th-x"[^>]*><svg/);
  assert.match(html, /#th-wrap\{position:fixed;left:30vw;top:46%/);
  assert.match(source, /zoom:\s*0\.58/);
  assert.match(source, /open: false, sound: false,/);
  assert.doesNotMatch(source, /uPan/);
  assert.match(source, /new THREE\.CircleGeometry\(AR \+ 0\.03, 192\)/);
  assert.match(source, /inMoon = \(x, y\) => Math\.hypot\(x, y - MC\) < AR \+ AP \* 0\.72/);
  assert.match(source, /const mzt = Math\.min\(zt, zl \+ 0\.1\)/);
  assert.match(source, /function loupeAngleFrac\(e\)/);
  assert.match(source, /function loupeSeek\(frac\)/);
  assert.match(source, /Math\.pow\(focusScale \/ sc, fe\)/);
  assert.match(source, /function filmTogglePause\(\)/);
  assert.match(source, /filmHit\(e\)\) filmTogglePause\(\)/);
  assert.match(source, /smoothstep\(0\.0,\s*0\.11,\s*vidUv\.y\)/);
});

test('project films wait 0.8 s before autoplaying, the ring has one scrub handle, and Film / About Me / Contact scroll steps glide like clicks', () => {
  assert.match(source, /const FILM_DELAY = 800;/);
  assert.match(source, /filmWant = \(\) => [^;]*!FILM\.pending/);
  assert.match(source, /if \(reduce\) filmDisarm\(\); else filmArm\(\);/);
  assert.doesNotMatch(html, /loupe-ghost|scrub-ghost/);
  assert.doesNotMatch(source, /loupeGhost/);
  assert.match(html, /\n#loupe-cap\{position:absolute;top:5\.6%/);
  assert.doesNotMatch(source, /class="eq"/);
  assert.match(source, /Math\.min\(base, k\) >= N - 3\) \{ jumpTo\(k\);/);
  assert.match(html, /<button id="loupe-speed" class="loupe-pusher bottom"/);
  assert.match(html, /\.loupe-pusher\.bottom\{left:50%;top:calc\(50% \+ var\(--lry,120px\) \* 1\.14 \+ 9px\)/);
  assert.match(html, /#loupe-ui\.speed-in \.loupe-pusher\.bottom\{top:83%\}/);
  assert.match(source, /classList\.toggle\('speed-in', c\.cy \+ c\.ry \* 1\.14 \+ 37 > lowerEdge\)/);
  assert.match(source, /const FILM_RATES = \[1, 1\.25, 1\.5, 2\];/);
  assert.match(html, /<div id="loupe-volw"><button id="loupe-mute"[\s\S]*?<input id="loupe-vol" type="range" min="0" max="100" step="1" value="50"/);
  assert.match(source, /level: 0\.5,/);
  assert.match(source, /function filmVolApply\(\) \{ const g = mobileViewport\.matches \|\| muted \? 1 : Math\.min\(1, vol \* 2\);/);
  assert.match(source, /muted = vol < 0\.005; if \(master\) master\.gain\.value = vol \* 0\.7; if \(typeof filmVolApply === 'function'\) filmVolApply\(\);/);
  assert.match(source, /FILM\.sound = filmSoundPref;/);   // every film starts muted until the visitor turns sound on
  assert.match(source, /FILM\.sound = filmSoundPref = !FILM\.sound;/);
  assert.match(source, /filmRateI = \(filmRateI \+ 1\) % FILM_RATES\.length;/);
  assert.doesNotMatch(source, /defaultPlaybackRate = filmV\.playbackRate/);
});

test('Film frames turn clockwise: Next brings the new frame down from the top', () => {
  assert.match(source, /photoA\.position\.y = -slide\.dir \* 2\.75 \* se; photoB\.position\.y = slide\.dir \* 2\.75 \* \(1 - se\);/);
});

test('the first muted film shows a one-time sound hint beside the speaker that fades', () => {
  assert.match(html, /<span id="loupe-hint" aria-hidden="true">Click for sound<\/span>/);
  assert.match(html, /#loupe-ui\.on\.hint #loupe-hint\{opacity:1/);
  assert.match(source, /if \(!filmHinted && FILM\.it && !FILM\.open && filmV\.muted && !FILM\.sound\) \{ filmHinted = true; filmHint\(true\); \}/);
  assert.match(source, /setTimeout\(\(\) => filmHint\(false\), 3800\)/);
});
