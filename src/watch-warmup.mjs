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

// Compile the parts and the transition variants that are not on screen yet. Keep the
// real meshes and their program caches, never attaching them to another scene.
// While hurry() holds (the loader is up) many go to the driver together, the parts as they
// stand before the fading ones. Later only one at a time: a queue would hold up the frame
// that is on screen.
const TOGETHER = 16;
let round = 0;
// built(job) hears about each mesh whose shaders are ready. Resolves when all are.
export function warmWatch({ renderer, camera, scene, strap, movement, busy, built = () => {}, hurry = () => false }) {
  const jobs = [], seen = [new Set(), new Set()], mine = ++round;
  let building = [], waiting = [];
  function collect(mesh, fade) {
    if (!mesh.isMesh) return;   // one that is hidden now may be the next to appear
    const materials = [mesh.material].flat().filter(m => !seen[+fade].has(m) && !(fade && m.transparent));
    if (!materials.length) return;
    materials.forEach(m => seen[+fade].add(m));
    jobs.push({mesh, fade, materials});
  }
  for (const part of [strap].flat()) part.traverseVisible(mesh => collect(mesh, true));
  for (const part of movement) part.traverse(mesh => collect(mesh, false));
  if (hurry()) jobs.sort((a, b) => a.fade - b.fade);

  return new Promise((resolve, reject) => {
    const schedule = () => {
      if (hurry()) setTimeout(pump, 0);
      else if (window.requestIdleCallback) window.requestIdleCallback(pump, {timeout: 180});
      else setTimeout(pump, 32);
    };
    function step() {
      if (mine !== round) return resolve();   // a newer surface restarted the list
      const quick = hurry();
      if (!quick && (document.hidden || busy())) { setTimeout(schedule, 300); return; }
      const end = performance.now() + (quick ? 12 : 3), atOnce = quick ? TOGETHER : 1;
      building = building.filter(program => !program.isReady());
      const ready = waiting.filter(job => job.programs.every(program => program.isReady()));
      while (ready.length && performance.now() < end) { const job = ready.shift(); waiting.splice(waiting.indexOf(job), 1); built(job); }
      if (building.length >= atOnce) { setTimeout(pump, quick ? 4 : 16); return; }
      const known = new Set(renderer.info?.programs);
      while (jobs.length && building.length < atOnce && performance.now() < end) {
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
      if (jobs.length || waiting.length) schedule(); else resolve();
    }
    const pump = () => { try { step(); } catch (error) { reject(error); } };
    if (jobs.length) schedule(); else resolve();
  });
}
