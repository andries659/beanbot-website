# BeanBot site

Website for the bot: features, minigames, FAQ, changelogs, status, terms of service and a **dashboard** where you log in with Discord to see your beans, inventory and the leaderboards. Built with Next.js (app router).

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # production build
npm start        # run the production build (needs a Node host)
```

## Editing

- **Site name and links** — `content/site.js` (replace the placeholder invite, support, GitHub and email values)
- **Post a changelog entry** — add an object to the top of the array in `content/changelog.js`
- **Feature list** — `content/features.js`
- **Terms of service** — `app/terms/page.js`. This is a general template, not legal advice; review it before relying on it.

If you host on GitHub Pages under `username.github.io/repo`, add `basePath: "/repo"` to `next.config.mjs`.

## Dashboard (log in with Discord)

Logging in needs a server (it keeps a secret and talks to Discord), so the site is **no longer a static export**. Host it on Vercel, Railway, a VPS or anything that runs `next start`. GitHub Pages can't run it.

1. Create an app at <https://discord.com/developers/applications>. Under **OAuth2 → Redirects** add `https://YOUR-SITE/api/auth/callback` (and `http://localhost:3000/api/auth/callback` for local testing).
2. Copy `.env.example` to `.env.local` and fill it in: the Discord client id and secret, a random `SESSION_SECRET`, the public `SITE_URL`, and the bot API address and key.
3. Put `bot/dashboard_api.py` in the bot and follow `bot/README.md` so it serves a read-only API ([contract](docs/bot-api.md)). Until then, try the dashboard with fake data: `DASHBOARD_DEMO=1 npm run dev`, then click **Log in**.

How it works: Discord only shares your name, avatar and server list (`identify` + `guilds`). The site matches that list with the servers the bot is in, throws the Discord token away, and keeps a signed, HttpOnly cookie (7 days). Every page and API route checks that you're only looking at servers you share with the bot, and the bot API key never leaves the server.

### Logging in from other devices and networks

The site uses whatever address you opened it from when it talks to Discord, so logging in works from `localhost`, your LAN IP or a tunnel, as long as that address is registered:

1. In the Discord developer portal go to **OAuth2 → Redirects** and add `<address>/api/auth/callback` for every address you'll use (for example `http://localhost:3000/...`, `http://192.168.1.20:3000/...` or `https://your-tunnel.example.com/...`). The login page shows the exact one while you're developing. If Discord refuses a plain `http://` LAN address, use an `https://` tunnel instead.
2. To reach your dev server from a phone: `npm run dev:lan` (or `npm run start:lan` for a production build), then open `http://YOUR-PC-IP:3000`.
3. In production set `SITE_URLS` to your real address(es), comma separated. Requests from any other address are sent to the first one.

Cookies are only marked `Secure` on `https://` addresses, because browsers throw away Secure cookies on plain `http://`.

### Dark mode

The header has a ☀️/🌙 button. With no saved choice the site follows the device's setting; picking one is remembered in the browser. All colours are variables at the top of `app/globals.css` (light) and in `:root[data-theme="dark"]`.

### Live dashboard

Dashboard pages refresh themselves every ~4 seconds (change with `NEXT_PUBLIC_LIVE_INTERVAL_MS`). Numbers count to their new value and flash green/red, leaderboard rows highlight when they move, and the badge shows **Live** or **Reconnecting…**. Updates pause while the tab is hidden and resume instantly when you come back. `DASHBOARD_DEMO=1` makes some demo scores drift so you can watch it work.

### Admin dashboard

Owners and Administrators of a server get an **Admin** tab on `/dashboard/<server>` (and an Admin chip on the server list). It shows the per-server settings, overview numbers, shop stock, past seasons and a log of changes, and edits are saved straight to the bot and sync back live. Permissions are checked by the bot on every request. See `bot/README.md` and `docs/bot-api.md`. Try it without the bot: `DASHBOARD_DEMO=1 npm run dev` (the demo user is an admin of the first demo server).
