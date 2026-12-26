// One line at the top of the phone trial that says how this phone copes: how many pictures a second the last
// move got, how sharp it stayed, and how many the browser offers. Only with ?m=2&fps=1 or ?m=2&sh=1.
export function createReadout(shadows) {
  const el = document.createElement('div');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText = 'position:fixed;left:0;right:0;top:calc(env(safe-area-inset-top,0px) + 62px);z-index:90;pointer-events:none;text-align:center;font:11px/1.4 ui-monospace,Menlo,monospace;color:#e8c98a;text-shadow:0 1px 3px #000';
  el.textContent = 'Swipe to measure'; document.body.appendChild(el);
  let time = 0, count = 0, low = 1, was = false;
  return (now, elapsed, moving, quality, beat) => {
    if (moving) {
      if (!was) { time = count = 0; low = 1; }   // the wait before a move is not part of it
      else if (elapsed < 400) { time += elapsed; count++; }
      low = Math.min(low, quality);
    } else if (was && time > 250) {
      el.textContent = Math.round(count * 1000 / time) + ' of ' + Math.round(1000 / beat) + ' a second, sharpness ' + Math.round(low * 100) + '%, shadows ' + (shadows() ? 'on' : 'off');
    }
    was = !!moving;
  };
}
