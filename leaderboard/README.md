# Shared soccer leaderboard

The static GitHub Pages site needs this API deployed before the leaderboard can go live. It does not display fake/local scores when unconfigured.

Using a Cloudflare account with Workers and D1 enabled:

1. From this directory run `npx wrangler d1 create nikhil-soccer` and copy the returned ID into wrangler.jsonc.
2. Run `npx wrangler d1 execute nikhil-soccer --remote --file=schema.sql`.
3. Run `npx wrangler secret put RATE_SALT` and enter a random private string.
4. Run `npx wrangler deploy`.
5. Set `soccerLeaderboardUrl` in content.js to the returned HTTPS Worker URL, then publish content.js.

Scores are best of five. Equal scores sort by first achievement. Names are public; anonymous bearer tokens stay on the player's device and only token hashes are stored. IPs are hashed into hourly rate buckets using a private salt. No raw IP addresses are saved. Users can rename themselves; personal names are optional. Name moderation runs on both client and server and rejects common profanity, slurs, punctuation disguises, and some leetspeak. No finite filter catches all inappropriate names; additional moderation may be needed after launch.

This is a casual leaderboard. The server bounds scores, limits requests, checks round duration, and consumes round tokens once. It cannot prove that a submitted score came from honest browser physics; strong anti-cheat would need server-authoritative gameplay. Review retention/moderation needs before promotion to a large audience.

# Visitor count

The ring on the back of the watch can show how many different people have visited, and `/stats` on the same Worker shows visits and visitors per day behind a password. It is on since 2026-12-25; emptying `visitorCounterUrl` in content.js switches it off. The page is https://nikhil-soccer-leaderboard.nkurmala.workers.dev/stats. Cloudflare redeploys this Worker by itself on every push to main. To set it up from nothing, or to change the password (step 2 alone):

1. `npx wrangler d1 execute nikhil-soccer --remote --file=schema.sql` (adds the `visits` table, leaves the rest alone).
2. `npx wrangler secret put STATS_KEY` and choose the password for the page.
3. `npx wrangler deploy`.
4. Set `visitorCounterUrl` in content.js to the Worker URL and publish the site.

The browser sends two yes/no answers: new to the site, and first visit today. Only daily totals are stored. The count starts from `START` in visits.mjs (28, the number the ring already carried). Automated browsers are not counted. The number is an estimate: one person with two devices counts twice, and someone determined could push it up, within the hourly limit per address.
