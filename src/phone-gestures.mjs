// A quick, mostly vertical flick turns to the next or previous section. Reading comes first:
// a sheet that still has text that way keeps the gesture, and so does a slow drag of the watch.
export function swipeTurn({ dx, dy, ms, atStart = true, atEnd = true }) {
  if (ms > 500 || Math.abs(dy) < 48 || Math.abs(dy) < 1.4 * Math.abs(dx)) return 0;
  return dy < 0 ? (atEnd ? 1 : 0) : (atStart ? -1 : 0);
}

// How far off its lugs the strap is, 0 to 1, and which strap that is: the old one slides away, the new one slides home.
export const FIT_OFF = 0.17, FIT_ON = 0.38;
export function strapFit(t) {
  if (t < FIT_OFF) { const x = t / FIT_OFF; return { off: x * x, swapped: false, done: false }; }
  const x = Math.min(1, (t - FIT_OFF) / FIT_ON);
  return { off: Math.pow(1 - x, 3), swapped: true, done: x >= 1 };
}
