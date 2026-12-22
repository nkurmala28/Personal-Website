// Before the first frame: start every visible shader together and wait off the main
// thread. Always settles, so a driver that never answers cannot hold the loader.
export function warmFirstFrame({ renderer, camera, scene, limit = 6000 }) {
  const jobs = [], seen = new Set();
  try {
    scene.traverseVisible(mesh => {
      if (!mesh.isMesh) return;
      const key = [mesh.material].flat().map(m => m.uuid).join();
      if (seen.has(key)) return;
      seen.add(key);
      jobs.push(renderer.compileAsync(mesh, camera, scene));
    });
  } catch (error) { console.warn('Shaders could not be prepared early.', error); }
  return Promise.race([Promise.allSettled(jobs), new Promise(resolve => setTimeout(resolve, limit))]);
}

// Compile the transition variants in small batches after first paint. Keep the
// real meshes and their program caches, never attaching them to another scene.
// Only a few shaders are in the driver's hands at a time: a long queue would hold
// up the frame that is on screen.
const AT_ONCE = 5;
let round = 0;
// built(job) hears about each mesh whose shaders are ready.
export function warmWatch({ renderer, camera, scene, strap, movement, busy, built = () => {} }) {
  const jobs = [], seen = [new Set(), new Set()], mine = ++round;
  let building = [], waiting = [];
  function collect(mesh, fade) {
    if (!mesh.isMesh || !mesh.visible) return;
    const materials = [mesh.material].flat().filter(m => !seen[+fade].has(m) && !(fade && m.transparent));
    if (!materials.length) return;
    materials.forEach(m => seen[+fade].add(m));
    jobs.push({mesh, fade, materials});
  }
  for (const part of [strap].flat()) part.traverseVisible(mesh => collect(mesh, true));
  for (const part of movement) part.traverse(mesh => collect(mesh, false));

  const schedule = () => {
    if (window.requestIdleCallback) window.requestIdleCallback(pump, {timeout: 180});
    else setTimeout(pump, 32);
  };
  function pump() {
    if (mine !== round) return;   // a newer surface restarted the list
    if (document.hidden || busy()) { setTimeout(schedule, 300); return; }
    building = building.filter(program => !program.isReady());
    waiting = waiting.filter(job => job.programs.some(program => !program.isReady()) || built(job));
    if (building.length >= AT_ONCE) { setTimeout(pump, 16); return; }
    const end = performance.now() + 3, known = new Set(renderer.info?.programs);
    while (jobs.length && building.length < AT_ONCE && performance.now() < end) {
      const job = jobs.shift(), {mesh, fade, materials} = job;
      job.programs = [];
      const previous = materials.map(m => m.transparent);
      // compile() prepares a material without drawing. Restore the visible
      // variant before the renderer can present another frame.
      try {
        if (fade) materials.forEach(m => { m.transparent = true; });
        renderer.compile(mesh, camera, scene);
      } finally {
        if (fade) materials.forEach((m, i) => { m.transparent = previous[i]; m.needsUpdate = true; });
      }
      for (const program of renderer.info?.programs || []) if (!known.has(program)) { known.add(program); building.push(program); job.programs.push(program); }
      waiting.push(job);
    }
    if (jobs.length || waiting.length) schedule();
  }
  if (jobs.length) schedule();
}
