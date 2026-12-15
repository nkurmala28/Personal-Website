// Compile the transition variants in small batches after first paint. Keep the
// real meshes and their program caches, never attaching them to another scene.
export function warmWatch({ renderer, camera, scene, strap, movement, busy }) {
  const jobs = [];
  const seen = new Set();
  function collect(mesh, fade) {
    if (!mesh.isMesh || !mesh.visible || Array.isArray(mesh.material)) return;
    const m = mesh.material;
    if (seen.has(m) || (fade && m.transparent)) return;
    seen.add(m);
    jobs.push({mesh, fade});
  }
  strap.traverseVisible(mesh => collect(mesh, true));
  for (const part of movement) part.traverse(mesh => collect(mesh, false));

  const schedule = () => {
    if (window.requestIdleCallback) window.requestIdleCallback(pump, {timeout: 180});
    else setTimeout(pump, 32);
  };
  function pump() {
    if (document.hidden || busy()) { setTimeout(schedule, 300); return; }
    const end = performance.now() + 3;
    do {
      const {mesh, fade} = jobs.shift();
      const m = mesh.material;
      const previous = m.transparent;
      // compile() prepares a material without drawing. Restore the visible
      // variant before the renderer can present another frame.
      try {
        if (fade) m.transparent = true;
        renderer.compile(mesh, camera, scene);
      } finally {
        if (fade) { m.transparent = previous; m.needsUpdate = true; }
      }
    } while (jobs.length && performance.now() < end);
    if (jobs.length) schedule();
  }
  if (jobs.length) schedule();
}
