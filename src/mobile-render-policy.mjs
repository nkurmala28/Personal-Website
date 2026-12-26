// Use native detail on Retina phones. Limit larger displays to four megapixels.
export function mobilePixelRatio(width, height, nativeRatio) {
  const native = Math.max(1, nativeRatio || 1);
  const budget = Math.sqrt(4_000_000 / Math.max(1, width * height));
  return Math.min(native, 3, Math.max(1, budget));
}

// Only the opaque, fully assembled dial can hide the rear movement. Aperture discs
// live in a separate group and remain visible; exposed, side and rear views never cull.
export function movementIsCovered(facing, dialZ, movementZ, dialOpacity, caseOpacity) {
  return facing > 0.65 && Math.abs(dialZ) < 0.1 && Math.abs(movementZ) < 0.1 && dialOpacity > 0.999 && caseOpacity > 0.999;
}

// Reuse a deformed strap until its change accumulates to 0.01 mm (well below a
// screen pixel). Check buffer versions too: flight animations also write this mesh.
export function ribbonNeedsUpdate(geometry, center, width, thickness, side, flat) {
  const n = center.length, version = geometry.attributes.position.version;
  let cache = geometry.userData.mobileRibbon;
  const reset = !cache || cache.values.length !== n * 4;
  if (reset) cache = geometry.userData.mobileRibbon = { values: new Float64Array(n * 4), scratch: new Float64Array(n * 4) };
  let changed = reset || cache.version !== version || cache.side !== side || cache.flat !== flat;
  for (let i = 0; i < n; i++) {
    const t = i / Math.max(1, n - 1), k = i * 4;
    cache.scratch[k] = center[i][0]; cache.scratch[k + 1] = center[i][1];
    cache.scratch[k + 2] = width(t); cache.scratch[k + 3] = thickness(t);
    for (let j = 0; j < 4; j++) if (Math.abs(cache.scratch[k + j] - cache.values[k + j]) >= 0.01) changed = true;
  }
  if (changed) { cache.values.set(cache.scratch); cache.version = version + 1; cache.side = side; cache.flat = flat; }
  return changed;
}

export function shadowUpdateDue(mobile, now, lastUpdate, first) {
  return !mobile || first || now - lastUpdate + 4 >= 1000 / 30;
}

// How often the browser offers a frame at all, measured only after a turn in which nothing was drawn.
// Safari offers 30 a second in Low Power Mode: that is a rule of the phone, not a sign that it can't keep up.
export function createDisplayBeat() {
  let last = -Infinity, rested = false, beat = 1000 / 60;
  const gaps = [];
  return (now, drew) => {
    const gap = now - last;
    if (rested && gap > 0 && gap < 100) {
      gaps.push(gap); if (gaps.length > 9) gaps.shift();
      if (gaps.length > 4) beat = [...gaps].sort((a, b) => a - b)[gaps.length >> 1] > 26 ? 1000 / 30 : 1000 / 60;
    }
    last = now; rested = !drew;
    return beat;
  };
}

// Ignore idle frame caps and isolated long frames. A gesture that stays slow steps the
// resolution down until it keeps up, and the full picture returns once everything settles.
// A computer that needed it twice starts its next gesture there, instead of stuttering first.
const STEPS = [1, 0.8, 0.65, 0.5];
export function createMotionQuality() {
  let pressure = 0, step = 0, usual = 0, slow = 0, easy = 0, inMotion = false, lastMotion = -Infinity;
  const settle = () => {
    slow = step > usual ? slow + 1 : 0;
    if (slow >= 2) usual = step;
    else if (usual && step === usual && easy > 180) usual--;   // it has kept up with ease: try one step sharper
    pressure = step = easy = 0; inMotion = false;
  };
  return (now, elapsed, moving, beat = 1000 / 60) => {
    if (moving) {
      const allowed = Math.max(1, beat * 60 / 1000);   // a frame is late against what the browser offers
      if (!inMotion) { inMotion = true; step = usual; }
      if (now - lastMotion < 150 && elapsed > 0 && elapsed < 150) {
        const late = elapsed > 23 * allowed;
        pressure = Math.min(7, Math.max(0, pressure + (elapsed > 60 * allowed ? 4 : elapsed > 40 * allowed ? 2 : late ? 1 : -1)));
        easy = late ? 0 : easy + 1;
        if (pressure === 7 && step < STEPS.length - 1) { step++; pressure = 0; }
      }
      lastMotion = now;
    } else if (inMotion && now - lastMotion > 350) settle();
    return STEPS[step];
  };
}
