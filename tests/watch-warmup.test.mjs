import { test } from 'node:test';
import assert from 'node:assert/strict';
import { warmWatch } from '../src/watch-warmup.mjs';

function fixture(t) {
  const jobs = [], compiled = [];
  globalThis.document = {hidden:false};
  globalThis.window = {requestIdleCallback: fn => jobs.push(fn)};
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  const leather = {transparent:false}, wheel = {transparent:false};
  const mesh = material => ({isMesh:true, visible:true, material});
  const context = {
    strap:{traverseVisible: fn => [mesh(leather), mesh(leather), mesh({transparent:true})].forEach(fn)},
    movement:[{traverse: fn => fn(mesh(wheel))}],
    renderer:{compile: m => compiled.push([m.material, m.material.transparent])},
    busy: () => false
  };
  return {jobs, compiled, leather, wheel, context};
}

test('idle warmup reuses each material once and restores the visible strap', t => {
  const {jobs, compiled, leather, wheel, context} = fixture(t);
  warmWatch(context);
  assert.equal(compiled.length, 0);
  while (jobs.length) jobs.shift()();
  assert.deepEqual(compiled, [[leather,true],[wheel,false]]);
  assert.equal(leather.transparent, false);
  assert.equal(leather.needsUpdate, true);
});

test('failed shader preparation cannot leave the strap transparent', t => {
  const {jobs, leather, context} = fixture(t);
  context.renderer.compile = () => { throw new Error('GPU unavailable'); };
  warmWatch(context);
  assert.throws(jobs.shift(), /GPU unavailable/);
  assert.equal(leather.transparent, false);
});
