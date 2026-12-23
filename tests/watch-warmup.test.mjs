import { test } from 'node:test';
import assert from 'node:assert/strict';
import { warmFirstFrame, warmWatch } from '../src/watch-warmup.mjs';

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

test('failed shader preparation cannot leave the strap transparent', async t => {
  const {jobs, leather, context} = fixture(t);
  context.renderer.compile = () => { throw new Error('GPU unavailable'); };
  const done = warmWatch(context);
  jobs.shift()();
  await assert.rejects(done, /GPU unavailable/);
  assert.equal(leather.transparent, false);
});

test('the first frame asks for each visible material once and waits for all of them', async t => {
  fixture(t);
  const leather = {uuid:'a'}, steel = {uuid:'b'}, asked = [];
  let finish; const slow = new Promise(resolve => { finish = resolve; });
  const scene = {traverseVisible: fn => [
    {isMesh:true, material:leather}, {isMesh:true, material:leather},
    {isMesh:true, material:[leather, steel]}, {isLight:true}
  ].forEach(fn)};
  let ready = false;
  const wait = warmFirstFrame({scene, renderer:{compileAsync: mesh => { asked.push(mesh.material); return asked.length === 2 ? slow : Promise.resolve(); }}}).then(() => { ready = true; });
  assert.deepEqual(asked, [leather, [leather, steel]]);
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(ready, false);
  finish(); await wait;
  assert.equal(ready, true);
});

test('a driver that fails or never answers cannot hold the loader', async t => {
  fixture(t);
  const scene = {traverseVisible: fn => fn({isMesh:true, material:{uuid:'a'}})};
  await warmFirstFrame({scene, renderer:{compileAsync: () => Promise.reject(new Error('lost'))}});
  await warmFirstFrame({scene, renderer:{compileAsync: () => new Promise(() => {})}, limit:5});
  t.mock.method(console, 'warn', () => {});
  await warmFirstFrame({scene, renderer:{compileAsync: () => { throw new Error('lost'); }}});
});

test('idle warmup prepares every surface of a many-sided strap', t => {
  const {jobs, compiled, context} = fixture(t);
  const face = {transparent:false}, lining = {transparent:false};
  context.strap = {traverseVisible: fn => fn({isMesh:true, visible:true, material:[face, lining]})};
  context.movement = [];
  context.renderer.compile = mesh => compiled.push(mesh.material.map(m => m.transparent));
  warmWatch(context);
  while (jobs.length) jobs.shift()();
  assert.deepEqual(compiled, [[true, true]]);
  assert.deepEqual([face.transparent, lining.transparent], [false, false]);
});

test('idle warmup keeps only a few shaders in the driver at a time', t => {
  const {jobs, compiled, context} = fixture(t);
  let built = false; const waits = [], programs = [];
  t.mock.method(globalThis, 'setTimeout', fn => waits.push(fn));
  context.renderer.info = {programs};
  context.renderer.compile = m => { compiled.push(m.material); programs.push({isReady: () => built}); };
  context.strap = {traverseVisible() {}};
  context.movement = [{traverse: fn => { for (let i = 0; i < 12; i++) fn({isMesh:true, visible:true, material:{}}); }}];
  warmWatch(context);
  for (let i = 0; i < 20 && (jobs.length || waits.length); i++) (jobs.shift() || waits.shift())();
  assert.ok(compiled.length < 12);
  built = true;
  while (jobs.length || waits.length) (jobs.shift() || waits.shift())();
  assert.equal(compiled.length, 12);
});

test('idle warmup reports a part only once its shaders are ready to draw', t => {
  const {jobs, context} = fixture(t);
  let built = false; const waits = [], programs = [], told = [];
  t.mock.method(globalThis, 'setTimeout', fn => waits.push(fn));
  context.renderer.info = {programs};
  context.renderer.compile = () => programs.push({isReady: () => built});
  context.built = job => { told.push(job.fade); };
  warmWatch(context);
  jobs.shift()(); jobs.shift()?.();
  assert.deepEqual(told, []);
  built = true;
  while (jobs.length || waits.length) (jobs.shift() || waits.shift())();
  assert.deepEqual(told, [true, false]);
});

test('behind the loader every part is prepared without waiting for idle time, still ones first', async t => {
  const {jobs, compiled, leather, wheel, context} = fixture(t);
  const told = [];
  await warmWatch({...context, hurry: () => true, busy: () => true, built: job => told.push(job.fade)});
  assert.equal(jobs.length, 0);
  assert.deepEqual(compiled, [[wheel,false],[leather,true]]);
  assert.deepEqual(told, [false, true]);
  assert.equal(leather.transparent, false);
});

test('what is left when the loader goes waits for a quiet page', async t => {
  const {jobs, compiled, context} = fixture(t);
  let up = true, busy = true, built = false; const waits = [], programs = [];
  t.mock.method(globalThis, 'setTimeout', fn => waits.push(fn));
  context.renderer.info = {programs};
  context.renderer.compile = m => { compiled.push(m); programs.push({isReady: () => built}); };
  context.strap = {traverseVisible() {}};
  context.movement = [{traverse: fn => { for (let i = 0; i < 20; i++) fn({isMesh:true, material:{}}); }}];
  const done = warmWatch({...context, hurry: () => up, busy: () => busy});
  for (let i = 0; i < 4; i++) waits.shift()();
  assert.equal(compiled.length, 16);
  up = false; built = true;
  for (let i = 0; i < 6; i++) (jobs.shift() || waits.shift())();
  assert.equal(compiled.length, 16);
  busy = false;
  while (jobs.length || waits.length) (jobs.shift() || waits.shift())();
  await done; assert.equal(compiled.length, 20);
});
