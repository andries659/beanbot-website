# Bot side of the dashboard (discord.py)

`dashboard_api.py` is a small read-only web API that runs inside your bot. The website calls it to get beans, levels, inventories and leaderboards.
It needs nothing new installed (aiohttp comes with discord.py) and never changes your data.

## 1. Put the file in your bot
Copy `dashboard_api.py` , `tickets_api.py` and `servers_api.py` next to your bot's main file on Wispbyte.

## 2. Pick a secret
Make a long random key (24+ characters), for example by running this once on your computer:
```
python -c "import secrets; print(secrets.token_urlsafe(40))"
```
Give it to the bot as `DASHBOARD_API_KEY` (an environment variable in Wispbyte's startup/variables settings, or wherever your bot already keeps its token).
The **same** value goes in the website's `BOT_API_KEY`.

## 3. Start it from the bot
```python
import os
from dashboard_api import DashboardAPI

# inside setup_hook (or on_ready, only once). `data` is your loaded data dict, the one that has "guilds" inside.
api = DashboardAPI(bot, api_key=os.environ["DASHBOARD_API_KEY"], get_data=lambda: data)
await api.start()
```
If you'd rather not touch your data variable, leave out `get_data` and it reads `data.json` from disk instead (use `data_path="..."` if it isn't in the working folder).

It listens on `SERVER_PORT` / `API_PORT` if your host sets one, otherwise on **15548** (the port Wispbyte gave you).

## 4. Check it works
Open `http://<bot-host-ip>:<port>/health` (your `BOT_API_URL` followed by `/health`) in a browser. You should see `{"ok": true}`. Everything else needs the signed headers, so the browser can't read your data directly.

## 5. Match your bot's rules
At the top of `dashboard_api.py` there are four things to adjust if they differ from your bot:
- `xp_needed(level)`: how much XP a level needs (your data fits `100 * (level + 1)`).
- `ITEM_META`: names, emoji and descriptions for item ids (`shield`, `bomb_3`, ...).
- `COOLDOWN_FIELDS`: which fields in `data.json` hold the cooldown end times.
- `STREAK_GRACE_SECONDS`: how long a daily streak can sit unclaimed before it is shown as broken.

Seasons are read from each server's `season.id` (like `2026-12`) and end at the start of the next month, UTC.

## Role ping commands
Put `lfg_pings.py` in your cogs folder and load it like your other cogs, then update `dashboard_api.py` and restart. The
**Role pings** settings appear on the Admin page only while the cog is loaded. They are saved in `data/lfg_pings.json`,
the same file `/pingsetup` uses.

## Admin dashboard (editing settings from the website)

Server owners and members with the **Administrator** permission get an **Admin** tab on the website. It shows the server's settings and lets them edit them; edits are saved straight into your bot's data.

What happens on every edit, inside `dashboard_api.py` (so a bug on the website can't bypass it):
1. The bot checks **live from Discord** that the person is the owner or an Administrator.
2. Only settings listed in `SETTINGS_SCHEMA` can be changed. Types, ranges, and "does this channel/role exist and is it the right kind" are checked.
3. If the setting was changed since the admin loaded the page (by a command or another admin) the save is refused with a conflict instead of overwriting it.
4. The value is written into `data["guilds"][id]["settings"]` the same way your commands do (channel and role ids as numbers), `bot.save_data()` runs, and a line is added to `dashboard_audit` for the "Recent changes" list.

**Add or change an editable setting:** add an entry to `SETTINGS_SCHEMA` at the top of the file. The website builds its form from that list, so nothing else needs changing.

**If a cog caches a setting** instead of reading it each time, it won't notice website edits until restart. Pass a function to refresh it:
```python
api = DashboardAPI(bot, api_key=..., get_data=lambda: bot.data,
                   on_change=lambda guild_id, keys: print("settings changed", guild_id, keys))   # may be async
```
