// The phone page is one scroll. These turn a scroll position, counted in screens, into
// what the watch does.

// Several screens may share one chapter of the watch (the five jobs do): on them it holds
// still, and between two chapters it moves with the finger.
export function chapterAt(chapters, at) {
  const last = chapters.length - 1, x = Math.min(last, Math.max(0, at)), i = Math.min(last - 1, Math.floor(x));
  return chapters[i] + (chapters[i + 1] - chapters[i]) * (x - i);
}

// Between two jobs the strap slides away and the next one slides on. `at` is counted from
// the first job. Half way there is no strap on the watch, which is when it changes.
export function strapAt(count, at) {
  const job = Math.min(count - 1, Math.max(0, Math.round(at))), away = Math.abs(Math.min(count - 1, Math.max(0, at)) - job) * 2;
  const x = Math.min(1, Math.max(0, (away - 0.12) / 0.8));
  return { job, off: x * x * (3 - 2 * x) };
}
