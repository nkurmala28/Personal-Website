// The phone page: up and down turns to the next page, sideways goes through what is on it.
// Nothing scrolls by itself, so every move keeps the pace that is set here.

// How far along a page turn is, 0 to 1. It is under way from the first moment, because the
// finger has already pushed it off, and it comes to rest without a jolt.
export function glide(x, push = 0.8) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const p = push;
  return x * (p + x * x * ((10 - 6 * p) + x * ((8 * p - 15) + x * (6 - 3 * p))));
}

// How many seconds a page turn takes: longer for the dives into the dial and the turns to the back.
export function turnTime(from, to, { close = [3, 4, 5], back = 6 } = {}) {
  if (from === to) return 0.9;
  const a = close.includes(from), b = close.includes(to);
  if (a && b) return 1.2;
  if (a || b) return 1.45;
  return from === back || to === back || Math.abs(from - to) > 1 ? 1.4 : 1.15;
}

// Something held by a finger that is not free to go: it gives, less and less, and never more than `most`.
export function give(pull, most) {
  const d = Math.abs(pull);
  return Math.sign(pull) * most * (1 - 1 / (d * 0.55 / most + 1));
}

// A move to `to` that never swings past it when it starts from rest. `s` is {x, v}; `rate` sets the pace
// (nine tenths of the way after 3.9 / rate seconds). The same at any frame rate.
export function follow(s, to, dt, rate) {
  const d = s.x - to, k = (s.v + rate * d) * dt, e = Math.exp(-rate * dt);
  s.x = to + (d + k) * e;
  s.v = (s.v - rate * k) * e;
  if (Math.abs(s.x - to) < 0.0004 && Math.abs(s.v) < 0.004) { s.x = to; s.v = 0; }
  return s;
}

// The speed a finger may leave behind: as fast as it likes, but never past the place it is heading for.
export function pushOff(v, x, to, rate) {
  const most = rate * Math.abs(to - x) * 0.95, dir = Math.sign(to - x);
  return dir * Math.min(most, Math.max(0, v * dir));
}

// Which way a finger is going, once it has gone far enough to tell.
export function axisOf(dx, dy, slop = 7) {
  if (Math.hypot(dx, dy) < slop) return null;
  return Math.abs(dx) > Math.abs(dy) * 1.1 ? 'x' : 'y';
}

// Whether a finger that let go meant to move on: far enough, or a flick the same way. Returns 1, -1 or 0,
// 1 being onward (up, or to the left). `d` in px, `v` in px per ms.
export function meant(d, v, far) {
  const flick = Math.abs(d) > 18 && Math.abs(v) > 0.3 && Math.sign(v) === Math.sign(d);
  const back = Math.abs(v) > 0.3 && Math.sign(v) !== Math.sign(d);
  return (Math.abs(d) > far && !back) || flick ? (d < 0 ? 1 : -1) : 0;
}
