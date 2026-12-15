import { runG, sSmooth } from '../src/strap-surfaces.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
function section(start, end) {
  const from = source.indexOf(start);
  const to = source.indexOf(end, from);
  assert.ok(from >= 0 && to > from);
  return source.slice(from, to);
}

test('the spring bar fits inside both the strap and end link, with short seated pivots', () => {
  class CylinderGeometry {
    constructor(r, _, length) { this.radius = r; this.length = length; }
    rotateZ(angle) { assert.equal(angle, Math.PI / 2); return this; }
  }
  const [bar, tips] = runInNewContext(section('const barrelWidth =', '/* a link is its') +
    '[barGeo, tipGeo]', { THREE: { CylinderGeometry } });
  assert.ok(bar.length <= 19.64 && bar.length >= 19);
  assert.ok(tips.length > 20 && tips.length <= 22);
  assert.ok(tips.radius < bar.radius);
});

test('nylon spring bar tips retract when lifted away from the case', () => {
  const mesh = () => ({position:{set(){},copy(){}},quaternion:{identity(){}},scale:{set(){}}});
  const ends = [1,-1].map(sy => ({sy, obj:{...mesh(),children:[mesh(),mesh()]}}));
  const context = { STRAPS:{writing:{objs:ends}}, NT:{bars:true}, gStrap:{add(){}}, LH:[1,2], HEAD:[1,0] };
  runInNewContext(section('function natoBarsSet(', 'function natoGo('), context);
  for (const lift of [0, 12, 0]) {
    context.natoBarsSet(lift);
    for (const end of ends) assert.equal(end.obj.children[1].visible, lift === 0);
  }
});

test('sliced plate tracing yields repeatedly and preserves the finished outline', () => {
  const code = section('const loopArea =', 'const ringLoop =');
  const { traceRows, trace2d } = runInNewContext(code + '({traceRows,trace2d})', { runG });
  const args = [(x,y) => Math.hypot(x,y) - 1, -2,-2,2,2,.04];
  const rows = traceRows(...args);
  let step = rows.next(), slices = 0;
  while (!step.done) { slices++; step = rows.next(); }
  assert.ok(slices > 10);
  assert.equal(step.value.length, 1);
  assert.deepEqual(step.value, trace2d(...args));
});

test('steel cover closes in one sweep with rigid links and an inward-folding hinge', () => {
  const { BRC, BRSH, BCL, brAng, brClose } = runInNewContext(
    section('const BRC =', '/* a clasp plate:') + '({ BRC, BRSH, BCL, brAng, brClose })', {
      LH: [20.5, -4], TH0: -Math.PI / 5, TAU: 2 * Math.PI,
      clamp: (v, lo, hi) => Math.max(lo, Math.min(v, hi)),
      lerp: (a, b, t) => a + (b-a)*t,
      sSmooth
    });
  const speeds = [];
  let previous = brAng(BCL.U, BRC.m + 1);
  for (let frame = 1; frame <= 120; frame++) {
    const pins = brClose(frame / 120, 0, BCL.c);
    const angle = brAng(pins, BRC.m + 1);
    const delta = Math.atan2(Math.sin(angle - previous), Math.cos(angle - previous));
    assert.ok(delta > 0, 'cover stopped or reversed on frame ' + frame);
    speeds.push(delta);
    previous = angle;
    assert.ok(BCL.in > 0, 'hinge crossed the cover on frame ' + frame);
    for (let i = 0; i < BRC.S; i++) {
      const [x, y] = pins[i], [nextX, nextY] = pins[i+1];
      assert.ok(Math.abs(Math.hypot(nextX-x, nextY-y) - BRSH.L[i]) < 1e-8);
    }
  }
  const peak = speeds.indexOf(Math.max(...speeds));
  for (let i = 1; i < speeds.length; i++) {
    const acceleration = speeds[i] - speeds[i-1];
    assert.ok(i <= peak ? acceleration >= -1e-10 : acceleration <= 1e-10);
  }
  BRSH.pts.forEach(([x, y], i) => {
    assert.ok(Math.hypot(BCL.c[i][0]-x, BCL.c[i][1]-y) < 1e-8, 'closed pin ' + i);
  });
});
