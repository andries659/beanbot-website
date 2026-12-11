# Bot API for the website dashboard

The website never reads the bot's `data.json` directly. The bot exposes a small **read-only HTTP API**, and the website's *server* calls it
(the browser never talks to the bot and never sees the key). The ready-made Python implementation for your discord.py bot is `bot/dashboard_api.py`
(see `bot/README.md`). `scripts/mock-bot-api.mjs` is a fake that follows the same contract for local development.

```
Browser ──► website (Next.js server) ──► bot API (inside the bot) ──► data.json
            · Discord login               · signed requests only      · read only
            · checks you're in the server
```

## Signed requests (no key on the wire)

The bot may only be reachable over plain `http://ip:port`, so the key is never sent. Each request carries:

| Header | Value |
| --- | --- |
| `X-Timestamp` | unix seconds when the request was made |
| `X-Signature` | hex `HMAC-SHA256(key, METHOD + "\n" + PATH_AND_QUERY + "\n" + TIMESTAMP + "\n" + SHA256_HEX(body))` |

The bot recomputes the signature with the shared key (`DASHBOARD_API_KEY` on the bot = `BOT_API_KEY` on the website) and rejects anything wrong, or more than 60 seconds old.
`GET /health` needs no signature and only returns `{ "ok": true }`.

Other rules: it is **read only**, ids are **strings**, and a missing member or server is a `404`.

## Endpoints

### `POST /v1/guilds/lookup`
Which of these servers is the bot in? Request `{ "ids": ["…"] }` (max 200). Response only has the ones the bot is in:
```json
{ "guilds": [ { "id": "…", "name": "Bean Squad", "iconUrl": "https://cdn.discordapp.com/icons/…png", "memberCount": 128 } ] }
```

### `GET /v1/guilds/:guildId/members/:userId`
One member's profile in one server (`404` if they have no data there).
```json
{
  "userId": "…",
  "beans": 4210,
  "level": 13,
  "xp": 1550,
  "xpForLevel": 0,
  "xpForNext": 1400,
  "streak": 3,
  "seasonScore": 1320,
  "ranks": { "beans": 21, "xp": 21, "season": null },
  "ranked": { "beans": 55, "xp": 255, "season": 0 },
  "cooldowns": { "daily": 1796990000, "weekly": null, "work": null, "beg": null, "steal": null, "rob": null, "gamble": null },
  "inventory": [ { "id": "shield", "name": "Shield", "emoji": "🛡️", "description": "…", "quantity": 5, "note": "2 uses left" } ],
  "anagrams": { "gamesPlayed": 24, "gamesWon": 18, "beansEarned": 1368, "xpEarned": 679, "fastestSolve": 4.17, "streak": 6, "bestStreak": 11 },
  "collectibles": ["Red_AUAS", "Winner"],
  "gags": { "Broken": 7 }
}
```
- The XP bar is `(xp - xpForLevel) / (xpForNext - xpForLevel)`. Your data stores `xp` as progress inside the current level, so `xpForLevel` is `0` and `xpForNext` is what the level needs.
- `ranks.*` is the 1-based position, or `null` if the member isn't ranked yet (0 beans / 0 XP / 0 season points). `ranked.*` is how many people are ranked on that board.
- `cooldowns.*` is the unix time the cooldown ends, or `null` when it's ready.
- `note`, `description`, `anagrams`, `collectibles` and `gags` are optional.

### `GET /v1/guilds/:guildId/leaderboard?type=beans|xp|season&limit=10&offset=0`
`limit` is 1 to 50, best first, only ranked members.
```json
{ "type": "season", "total": 31, "seasonEndsAt": "2027-01-01T00:00:00Z",
  "entries": [ { "rank": 1, "userId": "…", "name": "Pinto", "avatarUrl": "https://…png", "value": 2310, "level": 9 } ] }
```
`seasonEndsAt` only matters for `type=season` (otherwise `null`). `avatarUrl` may be `null`.

## Hosting
Wispbyte gives the bot a public `ip:port`. The bot listens on that port and the website calls `http://ip:port` from its server. Because that's plain http, requests are signed and only game data is returned.
For encrypted traffic later, put a tunnel such as Cloudflare Tunnel in front of the bot and use its `https://` address as `BOT_API_URL`.

## Local testing
```bash
npm run mock-bot                  # fake bot API on http://localhost:4402
# .env.local
BOT_API_URL=http://localhost:4402
BOT_API_KEY=dev-key-dev-key-dev-key-1234
```
(`BOT_API_KEY` must match the mock's `BOT_API_KEY` env var, default `dev-key`; use at least 24 characters on the real bot.)
Or set `DASHBOARD_DEMO=1` to skip both Discord and the bot and log in as a fake user.
