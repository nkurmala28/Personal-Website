// Counts a visit once the watch is up. The server is told two things, each yes or no: is this browser new to the
// site, and is it here for the first time today. What it remembers is kept in this browser; no name, no id, nothing else is sent.
const day = (now) => new Date(now).toISOString().slice(0, 10);

export function visitNote(last, today) { return { first: !last, today: last !== today }; }

// Returns the number to engrave, or null when there is nothing to change. A visit counts once per tab.
export async function countVisit({ endpoint, local, session, now = Date.now(), send = fetch }) {
  if (!endpoint || !/^https:\/\//.test(endpoint)) return null;
  let last, known;
  try { if (session.getItem('nk-counted')) return null; last = local.getItem('nk-visit'); known = local.getItem('nk-no'); } catch { return null; }   // a browser that remembers nothing would be new every time
  const today = day(now);
  try {
    const reply = await send(endpoint.replace(/\/$/, '') + '/visit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(visitNote(last, today)), signal: AbortSignal.timeout(6000) });
    if (!reply.ok) return null;
    const { number } = await reply.json();
    if (!Number.isInteger(number) || number < 1 || number > 9999999) return null;
    try { local.setItem('nk-visit', today); local.setItem('nk-no', String(number)); session.setItem('nk-counted', '1'); } catch {}
    return String(number) === known ? null : number;
  } catch { return null; }
}

// The last number this browser saw, so the ring is right from the start on the next visit.
export function knownNumber(local, fallback) {
  try { const n = Number(local.getItem('nk-no')); return Number.isInteger(n) && n > 0 ? n : fallback; } catch { return fallback; }
}
