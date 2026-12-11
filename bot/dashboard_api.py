"""
Read-only HTTP API for the BeanBot website dashboard.

Drop this file next to your bot's main file. It runs inside the bot's own event loop (aiohttp ships with
discord.py, so there is nothing new to install), reads the same data your bot already keeps in memory /
data.json, and never changes anything.

--- Add to your bot (3 lines) -------------------------------------------------------------------------
    import os
    from dashboard_api import DashboardAPI

    # in setup_hook (or on_ready, guarded so it only runs once):
    api = DashboardAPI(bot, api_key=os.environ["DASHBOARD_API_KEY"], get_data=lambda: data)
    await api.start()
-------------------------------------------------------------------------------------------------------
`data` must be your loaded data dict (the one with "guilds" inside). If you leave out get_data, the file
`data.json` is read from disk instead (and re-read whenever it changes).

DASHBOARD_API_KEY is a long random secret you invent. Put the SAME value in the website's BOT_API_KEY.
The API listens on the port Wispbyte allocated (SERVER_PORT / API_PORT env var, default 15548).

Requests are signed (HMAC-SHA256 with the key + a timestamp), so the key itself never travels over the
network and old requests stop working after a minute.
"""
import hashlib
import hmac
import json
import os
import re
import time
from datetime import datetime, timezone

from aiohttp import web

# ---------------------------------------------------------------------------------------------------
# Things you may want to edit to match your bot
# ---------------------------------------------------------------------------------------------------

# How much XP is needed to go from `level` to `level + 1`. Your data shows `xp` resetting on each level-up,
# and every value in it fits 100 * (level + 1). If your bot uses a different formula, change it here.
def xp_needed(level: int) -> int:
    return 100 * (level + 1)


# Names / emoji / descriptions for inventory item ids. Unknown ids fall back to a prettified id.
ITEM_META = {
    "crate": {"name": "Crate", "emoji": "📦", "description": "Open it for a surprise amount of beans."},
    "golden_crate": {"name": "Golden Crate", "emoji": "🎁", "description": "A rarer crate with a bigger payout."},
    "shield": {"name": "Shield", "emoji": "🛡️", "description": "Blocks one bomb or one robbery, then breaks."},
    "sneaky_gloves": {"name": "Sneaky Gloves", "emoji": "🧤", "description": "Boosts your /steal success chance for a few uses."},
    "xp_booster": {"name": "XP Booster", "emoji": "⚡", "description": "Doubles your XP for a while."},
}
for _n in range(1, 6):
    ITEM_META[f"bomb_{_n}"] = {"name": f"Bomb {_n}", "emoji": "💣", "description": "Times out another member for a set number of minutes."}

# data.json field -> name shown on the website. Each value is the time (unix seconds) the cooldown ends.
COOLDOWN_FIELDS = {
    "daily": "daily_cooldown",
    "weekly": "weekly_cooldown",
    "work": "work_cooldown",
    "beg": "beg_cooldown",
    "steal": "steal_cooldown",
    "rob": "rob_bank_cooldown",
    "gamble": "gamble_cooldown",
}

# A daily streak that hasn't been claimed for this long is shown as 0 (it has already been broken).
STREAK_GRACE_SECONDS = 48 * 3600

# ---------------------------------------------------------------------------------------------------

SNOWFLAKE = re.compile(r"^\d{15,25}$")


def item_info(item_id: str) -> dict:
    meta = ITEM_META.get(item_id)
    if meta:
        return dict(meta)
    return {"name": item_id.replace("_", " ").title(), "emoji": "🎁", "description": ""}


def season_ends_at(guild_data: dict):
    """The season id looks like '2026-12'. It ends when the next month starts (UTC)."""
    try:
        year, month = (int(x) for x in guild_data.get("season", {}).get("id", "").split("-"))
        month += 1
        if month > 12:
            year, month = year + 1, 1
        return datetime(year, month, 1, tzinfo=timezone.utc).isoformat().replace("+00:00", "Z")
    except (ValueError, AttributeError):
        return None


def total_xp(user: dict) -> int:
    level, xp = int(user.get("level", 0)), int(user.get("xp", 0))
    return 50 * level * (level + 1) + xp  # sum of xp_needed for every level below this one, plus progress


# What each leaderboard sorts by, and who counts as ranked (people with nothing are left off).
BOARDS = {
    "beans": {
        "key": lambda u: (-int(u.get("beans", 0)),),
        "ranked": lambda u: int(u.get("beans", 0)) > 0,
        "value": lambda u: int(u.get("beans", 0)),
    },
    "xp": {
        "key": lambda u: (-int(u.get("level", 0)), -int(u.get("xp", 0))),
        "ranked": lambda u: int(u.get("level", 0)) > 0 or int(u.get("xp", 0)) > 0,
        "value": total_xp,
    },
    "season": {
        "key": lambda u: (-int(u.get("season_score", 0)),),
        "ranked": lambda u: int(u.get("season_score", 0)) > 0,
        "value": lambda u: int(u.get("season_score", 0)),
    },
}


def ranking(users: dict, board: str) -> list:
    """[(uid, user), ...] best first, for one leaderboard."""
    spec = BOARDS[board]
    rows = [(uid, u) for uid, u in users.items() if isinstance(u, dict) and spec["ranked"](u)]
    rows.sort(key=lambda r: spec["key"](r[1]) + (r[0],))
    return rows


class DashboardAPI:
    def __init__(self, bot, api_key, get_data=None, data_path="data.json", host="0.0.0.0", port=None, max_skew=60):
        if not api_key or len(api_key) < 24:
            raise ValueError("DASHBOARD_API_KEY must be a random string of at least 24 characters.")
        self.bot = bot
        self.key = api_key.encode()
        self.get_data = get_data
        self.data_path = data_path
        self.host = host
        self.port = int(port or os.environ.get("SERVER_PORT") or os.environ.get("API_PORT") or 15548)
        self.max_skew = max_skew
        self._file_cache = {"mtime": None, "data": {"guilds": {}}}
        self._runner = None

    # ------------------------------------------------------------------ data access
    def _data(self) -> dict:
        if self.get_data:
            return self.get_data() or {}
        try:
            mtime = os.path.getmtime(self.data_path)
            if mtime != self._file_cache["mtime"]:
                with open(self.data_path, "r", encoding="utf-8") as f:
                    self._file_cache = {"mtime": mtime, "data": json.load(f)}
        except (OSError, ValueError):
            pass  # file missing or half-written: keep serving the last good copy
        return self._file_cache["data"]

    def _guild_users(self, gid: str):
        g = (self._data().get("guilds") or {}).get(gid)
        return g, ((g or {}).get("users") or {})

    def _who(self, guild, uid: str):
        """(display name, avatar url) for a member, as far as the bot can see them."""
        try:
            member = guild.get_member(int(uid)) or self.bot.get_user(int(uid))
        except (TypeError, ValueError):
            member = None
        if member is not None:
            return str(member.display_name)[:64], str(member.display_avatar.url)
        return f"User …{uid[-4:]}", None

    # ------------------------------------------------------------------ server
    async def start(self):
        app = web.Application(middlewares=[self._auth], client_max_size=1_000_000)
        app.add_routes([
            web.get("/health", self._health),
            web.post("/v1/guilds/lookup", self._lookup),
            web.get(r"/v1/guilds/{gid:\d+}/members/{uid:\d+}", self._member),
            web.get(r"/v1/guilds/{gid:\d+}/leaderboard", self._leaderboard),
        ])
        self._runner = web.AppRunner(app)
        await self._runner.setup()
        await web.TCPSite(self._runner, self.host, self.port).start()
        print(f"[dashboard-api] listening on {self.host}:{self.port}")

    async def stop(self):
        if self._runner:
            await self._runner.cleanup()

    @web.middleware
    async def _auth(self, request, handler):
        if request.path == "/health":
            return await handler(request)
        ts, sig = request.headers.get("X-Timestamp", ""), request.headers.get("X-Signature", "")
        try:
            skew = abs(time.time() - int(ts))
        except ValueError:
            skew = None
        if skew is None or skew > self.max_skew:
            return web.json_response({"error": "unauthorized"}, status=401)
        body = await request.read()
        message = f"{request.method}\n{request.raw_path}\n{ts}\n{hashlib.sha256(body).hexdigest()}".encode()
        expected = hmac.new(self.key, message, hashlib.sha256).hexdigest()
        if not hmac.compare_digest(expected, sig):
            return web.json_response({"error": "unauthorized"}, status=401)
        return await handler(request)

    # ------------------------------------------------------------------ endpoints
    async def _health(self, request):
        return web.json_response({"ok": True})

    async def _lookup(self, request):
        try:
            ids = (await request.json()).get("ids", [])
        except ValueError:
            return web.json_response({"error": "bad json"}, status=400)
        guilds = []
        for gid in [i for i in ids if isinstance(i, str) and SNOWFLAKE.match(i)][:200]:
            guild = self.bot.get_guild(int(gid))
            if guild is not None:
                guilds.append({
                    "id": gid,
                    "name": guild.name,
                    "iconUrl": str(guild.icon.url) if guild.icon else None,
                    "memberCount": guild.member_count,
                })
        return web.json_response({"guilds": guilds})

    async def _member(self, request):
        gid, uid = request.match_info["gid"], request.match_info["uid"]
        if self.bot.get_guild(int(gid)) is None:
            return web.json_response({"error": "not found"}, status=404)
        _, users = self._guild_users(gid)
        u = users.get(uid)
        if not isinstance(u, dict):
            return web.json_response({"error": "not found"}, status=404)

        now = time.time()
        level, xp = int(u.get("level", 0)), int(u.get("xp", 0))

        ranks, ranked = {}, {}
        for board in BOARDS:
            rows = ranking(users, board)
            ranked[board] = len(rows)
            ranks[board] = next((i + 1 for i, (rid, _) in enumerate(rows) if rid == uid), None)

        inventory = []
        for item_id, qty in sorted((u.get("inventory") or {}).items()):
            if not isinstance(qty, int) or qty <= 0:
                continue
            entry = {"id": item_id, **item_info(item_id), "quantity": qty}
            uses = u.get("gloves_uses")
            if item_id == "sneaky_gloves" and isinstance(uses, int) and uses > 0:
                entry["note"] = f"{uses} {'use' if uses == 1 else 'uses'} left"
            inventory.append(entry)

        cooldowns = {}
        for name, field in COOLDOWN_FIELDS.items():
            end = u.get(field)
            cooldowns[name] = int(end) if isinstance(end, (int, float)) and end > now else None

        last_claim = u.get("daily_last_claim")
        streak = int(u.get("daily_streak", 0))
        if not isinstance(last_claim, (int, float)) or now - last_claim > STREAK_GRACE_SECONDS:
            streak = 0

        stats = u.get("anagram_stats")
        anagrams = None
        if isinstance(stats, dict) and stats.get("games_played"):
            anagrams = {
                "gamesPlayed": int(stats.get("games_played", 0)),
                "gamesWon": int(stats.get("games_won", 0)),
                "beansEarned": int(stats.get("total_beans_earned", 0)),
                "xpEarned": int(stats.get("total_xp_earned", 0)),
                "fastestSolve": stats.get("fastest_solve"),
                "streak": int(stats.get("streak", 0)),
                "bestStreak": int(stats.get("best_streak", 0)),
            }

        collectibles = [str(c) for c in (u.get("collectibles") or [])][:300]
        gags = {str(k): int(v) for k, v in (u.get("gags") or {}).items() if isinstance(v, int) and v > 0}

        return web.json_response({
            "userId": uid,
            "beans": int(u.get("beans", 0)),
            "level": level,
            "xp": xp,                       # progress inside the current level
            "xpForLevel": 0,
            "xpForNext": xp_needed(level),  # so the bar is xp / xpForNext
            "streak": streak,
            "seasonScore": int(u.get("season_score", 0)),
            "ranks": ranks,                 # null = not ranked yet (0 beans / 0 XP / 0 season points)
            "ranked": ranked,               # how many people are ranked on each board
            "cooldowns": cooldowns,         # unix seconds when it ends, or null if ready
            "inventory": inventory,
            "anagrams": anagrams,
            "collectibles": collectibles,
            "gags": gags,
        })

    async def _leaderboard(self, request):
        gid = request.match_info["gid"]
        guild = self.bot.get_guild(int(gid))
        if guild is None:
            return web.json_response({"error": "not found"}, status=404)
        board = request.query.get("type", "beans")
        if board not in BOARDS:
            return web.json_response({"error": "bad type"}, status=400)
        try:
            limit = min(50, max(1, int(request.query.get("limit", 10))))
            offset = max(0, int(request.query.get("offset", 0)))
        except ValueError:
            return web.json_response({"error": "bad paging"}, status=400)

        g, users = self._guild_users(gid)
        if g is None:
            return web.json_response({"error": "not found"}, status=404)
        rows = ranking(users, board)
        spec = BOARDS[board]
        entries = []
        for i, (uid, u) in enumerate(rows[offset:offset + limit]):
            name, avatar = self._who(guild, uid)
            entries.append({
                "rank": offset + i + 1,
                "userId": uid,
                "name": name,
                "avatarUrl": avatar,
                "value": spec["value"](u),
                "level": int(u.get("level", 0)),
            })
        return web.json_response({
            "type": board,
            "total": len(rows),
            "seasonEndsAt": season_ends_at(g) if board == "season" else None,
            "entries": entries,
        })
