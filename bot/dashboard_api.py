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

ADMIN DASHBOARD: server owners and members with the Administrator permission can view and edit the per-server
settings listed in SETTINGS_SCHEMA below from the website. Every change is checked here again (permission, allowed
setting, type and range, channel/role exists), written into the same data your commands use, saved, and logged.
Add a setting to the website by adding one entry to SETTINGS_SCHEMA.
"""
import asyncio
import hashlib
import hmac
import inspect
import json
import math
import os
import re
import time
from datetime import datetime, timezone

from aiohttp import web

from eggs_api import EggRoutes
from servers_api import ServerRoutes
from tickets_api import TicketRoutes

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


# ---------------------------------------------------------------------------------------------------
# Settings the admin dashboard can edit (per server, stored in data["guilds"][id]["settings"])
#
# kind: int | float | chance (0-1, shown as %) | channel (one, optional) | channels (list) | role (optional)
# Keys that aren't listed here can never be changed from the website.
# ---------------------------------------------------------------------------------------------------
CH_TEXT = ["text", "announcement"]
CH_ANY = ["text", "announcement", "forum", "voice", "stage"]

SETTINGS_SCHEMA = [
    # --- Beans
    {"key": "bean_chance", "label": "Bean spawn chance", "group": "Beans", "kind": "chance", "min": 0, "max": 1, "step": 0.005,
     "help": "How likely a message is to get a bean reaction."},
    {"key": "bean_timeout", "label": "Bean lifetime", "group": "Beans", "kind": "int", "min": 5, "max": 3600, "step": 5, "unit": "seconds",
     "help": "How long a bean can be caught before it disappears."},
    {"key": "blacklist_channels", "label": "No-bean channels", "group": "Beans", "kind": "channels", "channelTypes": CH_ANY,
     "help": "Beans never spawn in these channels."},
    # --- XP & levelling
    {"key": "xp_message_min", "label": "XP per message (min)", "group": "XP & levelling", "kind": "int", "min": 0, "max": 1000, "step": 1, "unit": "XP",
     "help": "Lowest XP a message can give."},
    {"key": "xp_message_max", "label": "XP per message (max)", "group": "XP & levelling", "kind": "int", "min": 0, "max": 1000, "step": 1, "unit": "XP",
     "help": "Highest XP a message can give."},
    {"key": "xp_message_cooldown", "label": "XP message cooldown", "group": "XP & levelling", "kind": "int", "min": 0, "max": 3600, "step": 1, "unit": "seconds",
     "help": "Time between messages that earn XP."},
    {"key": "xp_vc_per_minute", "label": "Voice XP per minute", "group": "XP & levelling", "kind": "int", "min": 0, "max": 1000, "step": 1, "unit": "XP",
     "help": "XP earned for each minute spent in a voice channel."},
    {"key": "xp_vc_min_members", "label": "Minimum people in voice", "group": "XP & levelling", "kind": "int", "min": 1, "max": 99, "step": 1,
     "help": "How many people must be in the voice channel before anyone earns XP."},
    {"key": "xp_multiplier", "label": "XP multiplier", "group": "XP & levelling", "kind": "float", "min": 0, "max": 10, "step": 0.1, "unit": "x",
     "help": "Multiplies all XP (1 = normal, 2 = double)."},
    {"key": "levelup_channel_id", "label": "Level-up channel", "group": "XP & levelling", "kind": "channel", "channelTypes": CH_TEXT,
     "help": "Where level-up messages are sent."},
    # --- Lobby monitoring
    {"key": "lobby_channels", "label": "Monitored lobby forums", "group": "Lobby monitoring", "kind": "channels", "channelTypes": ["forum", "text"],
     "help": "Forums whose lobby posts are watched and closed automatically."},
    {"key": "lobby_warn_minutes", "label": "Warn after", "group": "Lobby monitoring", "kind": "int", "min": 1, "max": 1440, "step": 1, "unit": "minutes",
     "help": "Minutes of inactivity before a lobby gets a warning."},
    {"key": "lobby_close_delay_minutes", "label": "Close after warning", "group": "Lobby monitoring", "kind": "int", "min": 1, "max": 1440, "step": 1, "unit": "minutes",
     "help": "Minutes after the warning before the thread is closed."},
    # --- Announcements
    {"key": "changelog_channel", "label": "Changelog channel", "group": "Announcements", "kind": "channel", "channelTypes": CH_TEXT,
     "help": "Where bot update posts go."},
    {"key": "changelog_role", "label": "Changelog ping role", "group": "Announcements", "kind": "role",
     "help": "Role pinged for bot updates. Leave empty for no ping."},
    {"key": "season_channel", "label": "Season channel", "group": "Announcements", "kind": "channel", "channelTypes": CH_TEXT,
     "help": "Where season results are posted."},
    {"key": "season_role", "label": "Season ping role", "group": "Announcements", "kind": "role",
     "help": "Role pinged when a new season starts. Leave empty for no ping."},
]
# --- Role pings (stored by the LFGPings cog, only shown when lfg_pings.py is loaded)
SETTINGS_SCHEMA += [
    {"key": "lfg_channel", "label": "Ping channel", "group": "Role pings", "kind": "channel", "channelTypes": CH_TEXT,
     "help": "Where /clientmod, /modded, /vanilla and /advertise pings are sent."},
    {"key": "lfg_tags_communication", "label": "Communication tags", "group": "Role pings", "kind": "tags",
     "help": "Forum tags that count as a Communication Tag."},
    {"key": "lfg_tags_mod", "label": "Mod tags", "group": "Role pings", "kind": "tags",
     "help": "Forum tags that count as a Mod Tag."},
]
for _cmd in ("clientmod", "modded", "vanilla", "advertise"):
    _group = f"/{_cmd} pings"
    SETTINGS_SCHEMA += [
        {"key": f"lfg_{_cmd}_ping", "label": f"/{_cmd} roles to ping", "group": _group, "kind": "roles",
         "help": "Roles mentioned by this command."},
        {"key": f"lfg_{_cmd}_required", "label": f"/{_cmd} required roles", "group": _group, "kind": "roles",
         "help": "Members need one of these. With none set, nobody can use the command."},
        {"key": f"lfg_{_cmd}_cooldown", "label": f"/{_cmd} cooldown", "group": _group, "kind": "int",
         "min": 0, "max": 1440, "step": 1, "unit": "minutes", "help": "Per member. 0 turns it off."},
        {"key": f"lfg_{_cmd}_delete", "label": f"/{_cmd} delete after", "group": _group, "kind": "float",
         "min": 0.25, "max": 168, "step": 0.25, "unit": "hours", "help": "When the ping message is removed."},
    ]
SPECS = {s["key"]: s for s in SETTINGS_SCHEMA}
LIST_KINDS = ("channels", "roles", "tags")

# Used when the bot has no bot.config default for a setting.
FALLBACK_DEFAULTS = {
    "bean_chance": 0.10, "bean_timeout": 60, "xp_message_min": 5, "xp_message_max": 15, "xp_message_cooldown": 60,
    **{f"lfg_{c}_cooldown": 60 for c in ("clientmod", "modded", "vanilla", "advertise")},
    **{f"lfg_{c}_delete": 6 for c in ("clientmod", "modded", "vanilla", "advertise")},
    "xp_vc_per_minute": 45, "xp_vc_min_members": 1, "xp_multiplier": 1.0, "lobby_warn_minutes": 60, "lobby_close_delay_minutes": 5,
}

CHANNEL_KIND = {"text": "text", "news": "announcement", "voice": "voice", "stage_voice": "stage", "forum": "forum", "category": "category", "media": "forum"}
AUDIT_LIMIT = 100


def channel_kind(ch) -> str:
    return CHANNEL_KIND.get(str(getattr(ch, "type", "")).split(".")[-1], "other")


def _num(raw):
    if isinstance(raw, bool):
        raise ValueError("Must be a number.")
    if isinstance(raw, (int, float)):
        v = float(raw)
    elif isinstance(raw, str) and raw.strip():
        try:
            v = float(raw.strip())
        except ValueError:
            raise ValueError("Must be a number.")
    else:
        raise ValueError("Must be a number.")
    if not math.isfinite(v):
        raise ValueError("Must be a number.")
    return v


def _in_range(spec, v):
    lo, hi = spec.get("min"), spec.get("max")
    unit = f" {spec['unit']}" if spec.get("unit") and spec["unit"] not in ("x",) else ""
    if lo is not None and v < lo:
        raise ValueError(f"Must be at least {lo:g}{unit}.")
    if hi is not None and v > hi:
        raise ValueError(f"Must be at most {hi:g}{unit}.")
    return v


def _id(raw):
    if isinstance(raw, bool):
        raise ValueError("Invalid id.")
    if isinstance(raw, int) and raw > 0:
        return raw
    if isinstance(raw, str) and re.fullmatch(r"\d{15,25}", raw.strip()):
        return int(raw.strip())
    raise ValueError("Invalid id.")


def validate_value(spec, raw, guild, current):
    """Turn what the website sent into the value to store, or raise ValueError with a message for the admin."""
    kind = spec["kind"]
    if kind == "int":
        v = _num(raw)
        if v != int(v):
            raise ValueError("Must be a whole number.")
        return int(_in_range(spec, v))
    if kind == "float":
        return round(_in_range(spec, _num(raw)), 2)
    if kind == "chance":
        return round(_in_range(spec, _num(raw)), 4)
    if kind in ("channel", "channels"):
        allowed = set(spec.get("channelTypes") or CH_ANY)
        existing = {int(x) for x in (current if isinstance(current, list) else [current]) if x not in (None, "")}

        def one(x):
            cid = _id(x)
            ch = guild.get_channel(cid)
            if ch is None:
                if cid in existing:
                    return cid  # a stale id that was already stored: let it stay until the admin removes it
                raise ValueError("That channel doesn't exist in this server.")
            if channel_kind(ch) not in allowed:
                raise ValueError(f"#{ch.name} is the wrong kind of channel for this setting.")
            return cid

        if kind == "channel":
            return None if raw in (None, "") else one(raw)
        if not isinstance(raw, list) or len(raw) > 100:
            raise ValueError("Must be a list of channels (100 at most).")
        seen, out = set(), []
        for x in raw:
            cid = one(x)
            if cid not in seen:
                seen.add(cid)
                out.append(cid)
        return out
    if kind == "role":
        if raw in (None, ""):
            return None
        rid = _id(raw)
        role = guild.get_role(rid)
        if role is None or role.is_default():
            raise ValueError("That role doesn't exist in this server.")
        return rid
    if kind in ("roles", "tags"):
        if not isinstance(raw, list) or len(raw) > 50:
            raise ValueError("Must be a list (50 at most).")
        existing = {int(x) for x in (current or [])}
        tags = {t.id for f in guild.forums for t in f.available_tags} if kind == "tags" else set()
        out = []
        for x in raw:
            i = _id(x)
            if kind == "roles":
                role = guild.get_role(i)
                ok = role is not None and not role.is_default()
            else:
                ok = i in tags
            if not ok and i not in existing:
                raise ValueError(f"That {kind[:-1]} doesn't exist in this server.")
            if i not in out:
                out.append(i)
        return out
    raise ValueError("Unsupported setting.")


def to_json(spec, v):
    """Storage value -> JSON for the website (ids become strings)."""
    kind = spec["kind"]
    if kind in ("channel", "role"):
        return None if v in (None, "") else str(v)
    if kind in LIST_KINDS:
        return [str(x) for x in (v or [])]
    return v


def norm(spec, v):
    """Comparable form of a value (so '0.1' == 0.1 and channel order doesn't matter)."""
    kind = spec["kind"]
    if kind in ("channel", "role"):
        return None if v in (None, "") else str(v)
    if kind in LIST_KINDS:
        return sorted(str(x) for x in (v or []))
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return round(float(v), 6)
    return v


def norm_input(spec, raw):
    """Like norm(), for a value that came from the website (never raises; unparseable values just won't match)."""
    kind = spec["kind"]
    try:
        if kind in ("channel", "role"):
            return None if raw in (None, "") else str(raw)
        if kind in LIST_KINDS:
            return sorted(str(x) for x in raw)
        return round(float(raw), 6)
    except (TypeError, ValueError):
        return object()


def describe(spec, v, guild) -> str:
    kind = spec["kind"]
    if kind == "chance":
        return f"{v * 100:g}%"
    if kind in ("int", "float"):
        unit = f" {spec['unit']}" if spec.get("unit") else ""
        return f"{v:g}{unit}" if spec.get("unit") != "x" else f"{v:g}x"
    if kind == "channel":
        ch = guild.get_channel(int(v)) if v not in (None, "") else None
        return f"#{ch.name}" if ch else ("none" if v in (None, "") else "unknown channel")
    if kind == "channels":
        names = []
        for cid in v or []:
            ch = guild.get_channel(int(cid))
            names.append(f"#{ch.name}" if ch else "unknown")
        if not names:
            return "none"
        return ", ".join(names[:4]) + (f" and {len(names) - 4} more" if len(names) > 4 else "")
    if kind == "role":
        role = guild.get_role(int(v)) if v not in (None, "") else None
        return f"@{role.name}" if role else ("none" if v in (None, "") else "unknown role")
    if kind in ("roles", "tags"):
        if kind == "roles":
            found = {r.id: f"@{r.name}" for r in guild.roles}
        else:
            found = {t.id: t.name for f in guild.forums for t in f.available_tags}
        return ", ".join(found.get(int(i), "unknown") for i in v or []) or "none"
    return str(v)


class DashboardAPI:
    def __init__(self, bot, api_key, get_data=None, data_path="data.json", host="0.0.0.0", port=None, max_skew=60, save_data=None, on_change=None):
        if not api_key or len(api_key) < 24:
            raise ValueError("DASHBOARD_API_KEY must be a random string of at least 24 characters.")
        self.bot = bot
        self.key = api_key.encode()
        self.get_data = get_data
        self.data_path = data_path
        self.host = host
        self.port = int(port or os.environ.get("SERVER_PORT") or os.environ.get("API_PORT") or 15548)
        self.max_skew = max_skew
        # How edits from the website are saved. Your bot already has bot.save_data(), which is used by default.
        self.save_data = save_data or getattr(bot, "save_data", None)
        # Optional: called as on_change(guild_id, [changed keys]) after a website edit (sync or async), e.g. to refresh a cache.
        self.on_change = on_change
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
            web.get(r"/v1/guilds/{gid:\d+}/admin/{uid:\d+}", self._admin),
            web.get(r"/v1/guilds/{gid:\d+}/settings/{uid:\d+}", self._settings_get),
            web.patch(r"/v1/guilds/{gid:\d+}/settings/{uid:\d+}", self._settings_patch),
        ])
        app.add_routes(TicketRoutes(self).routes())
        app.add_routes(ServerRoutes(self).routes())
        app.add_routes(EggRoutes(self).routes())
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
            body = await request.json()
            ids = body.get("ids", [])
            user = body.get("userId")
        except (ValueError, AttributeError):
            return web.json_response({"error": "bad json"}, status=400)
        user = user if isinstance(user, str) and SNOWFLAKE.match(user) else None
        guilds = []
        for gid in [i for i in ids if isinstance(i, str) and SNOWFLAKE.match(i)][:200]:
            guild = self.bot.get_guild(int(gid))
            if guild is not None:
                entry = {
                    "id": gid,
                    "name": guild.name,
                    "iconUrl": str(guild.icon.url) if guild.icon else None,
                    "memberCount": guild.member_count,
                }
                if user:
                    entry["access"] = await self._access(guild, user)  # live: owner / Administrator permission
                guilds.append(entry)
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

    # ------------------------------------------------------------------ admin dashboard
    async def _access(self, guild, uid: str) -> dict:
        """Is this person the server owner or an Administrator? Checked live against Discord every time."""
        uid_i = int(uid)
        if guild.owner_id == uid_i:
            return {"isOwner": True, "isAdmin": True}
        member = guild.get_member(uid_i)
        if member is None:
            try:
                member = await guild.fetch_member(uid_i)
            except Exception:
                member = None
        return {"isOwner": False, "isAdmin": bool(member and member.guild_permissions.administrator)}

    async def _admin_guard(self, request):
        """(guild, guild_data, error_response). Only owners and Administrators get past this."""
        gid, uid = request.match_info["gid"], request.match_info["uid"]
        guild = self.bot.get_guild(int(gid))
        if guild is None:
            return None, None, web.json_response({"error": "not found"}, status=404)
        if not (await self._access(guild, uid))["isAdmin"]:
            return None, None, web.json_response({"error": "forbidden"}, status=403)
        guilds = self._data().setdefault("guilds", {})
        return guild, guilds.setdefault(gid, {"users": {}}), None

    def _default(self, spec):
        cfg = getattr(self.bot, "config", None) or {}
        if spec["kind"] in LIST_KINDS:
            return []
        if spec["kind"] in ("channel", "role"):
            return None
        return cfg.get(spec["key"], FALLBACK_DEFAULTS.get(spec["key"]))

    def _current(self, spec, settings):
        return settings[spec["key"]] if spec["key"] in settings else self._default(spec)

    def _pings(self):
        return self.bot.get_cog("LFGPings")

    def _settings(self, guild, g):
        """The bot's own settings plus the ping cog's."""
        settings = dict(g.get("settings") or {})
        if self._pings():
            settings.update(self._pings().dashboard_values(guild.id))
        return settings

    def _schema(self):
        return [s for s in SETTINGS_SCHEMA if self._pings() or not s["key"].startswith("lfg_")]

    def _values(self, guild, g):
        settings = self._settings(guild, g)
        out = {}
        for spec in self._schema():
            cur, dflt = self._current(spec, settings), self._default(spec)
            out[spec["key"]] = {
                "value": to_json(spec, cur),
                "default": to_json(spec, dflt),
                "isDefault": spec["key"] not in settings or norm(spec, cur) == norm(spec, dflt),
            }
        return out

    def _summary(self, g):
        users = g.get("users") or {}
        season = g.get("season", {}).get("id")
        return {
            "members": len(users),
            "beansInCirculation": sum(int(u.get("beans", 0)) for u in users.values() if isinstance(u, dict)),
            "seasonPlayers": sum(1 for u in users.values() if isinstance(u, dict) and int(u.get("season_score", 0)) > 0),
            "seasonId": season,
            "seasonEndsAt": season_ends_at(g),
        }

    def _audit(self, g, limit=20):
        return list(reversed((g.get("dashboard_audit") or [])[-limit:]))

    async def _settings_get(self, request):
        guild, g, err = await self._admin_guard(request)
        if err:
            return err
        return web.json_response({"values": self._values(guild, g), "audit": self._audit(g), "summary": self._summary(g)})

    async def _admin(self, request):
        guild, g, err = await self._admin_guard(request)
        if err:
            return err
        schema = [dict(spec) for spec in self._schema()]
        tags = [{"id": str(t.id), "name": t.name, "forum": f.name} for f in guild.forums for t in f.available_tags]
        channels = [
            {"id": str(c.id), "name": c.name, "type": channel_kind(c), "category": c.category.name if getattr(c, "category", None) else None}
            for c in sorted(guild.channels, key=lambda c: (getattr(c, "position", 0), c.id))
            if channel_kind(c) != "other"
        ][:600]
        roles = [
            {"id": str(r.id), "name": r.name, "color": f"#{r.color.value:06x}" if r.color.value else None}
            for r in sorted(guild.roles, key=lambda r: -r.position) if not r.is_default() and not r.managed
        ][:300]
        shop = None
        if isinstance(g.get("shop_state"), dict):
            shop = {"date": g["shop_state"].get("date"), "stock": [
                {"id": k, **{f: item_info(k)[f] for f in ("name", "emoji")}, "stock": int(v)}
                for k, v in (g["shop_state"].get("stock") or {}).items() if isinstance(v, int)
            ]}
        history = []
        for season in reversed((g.get("season_history") or [])[-6:]):
            top = []
            for t in (season.get("top") or [])[:5]:
                name, avatar = self._who(guild, str(t.get("uid")))
                top.append({"userId": str(t.get("uid")), "name": name, "avatarUrl": avatar, "score": int(t.get("score", 0)), "reward": int(t.get("reward", 0))})
            history.append({"id": season.get("id"), "top": top})
        return web.json_response({
            "guild": {"id": str(guild.id), "name": guild.name, "iconUrl": str(guild.icon.url) if guild.icon else None},
            "schema": schema,
            "values": self._values(guild, g),
            "tags": tags,
            "channels": channels,
            "roles": roles,
            "audit": self._audit(g),
            "summary": self._summary(g),
            "shop": shop,
            "history": history,
        })

    async def _settings_patch(self, request):
        guild, g, err = await self._admin_guard(request)
        if err:
            return err
        uid = request.match_info["uid"]
        try:
            body = await request.json()
            changes = body["changes"]
            if not isinstance(changes, dict) or not changes or len(changes) > 40:
                raise ValueError
        except (ValueError, KeyError, TypeError):
            return web.json_response({"error": "bad request"}, status=400)

        own = g.setdefault("settings", {})
        settings = self._settings(guild, g)
        allowed_keys = {s["key"] for s in self._schema()}
        errors, conflicts, staged = {}, {}, {}
        for key, change in changes.items():
            spec = SPECS.get(key) if key in allowed_keys else None
            if spec is None or not isinstance(change, dict):
                errors[key] = "Unknown setting."
                continue
            current = self._current(spec, settings)
            # "expected" is the value the admin was looking at. If it changed since (a command, or another admin), don't overwrite blindly.
            if "expected" in change and norm_input(spec, change["expected"]) != norm(spec, current):
                conflicts[key] = {"current": to_json(spec, current)}
                continue
            if change.get("reset"):
                staged[key] = self._default(spec)
                continue
            if "value" not in change:
                errors[key] = "Missing value."
                continue
            try:
                staged[key] = validate_value(spec, change["value"], guild, current)
            except ValueError as e:
                errors[key] = str(e)

        merged = {**{k: self._current(SPECS[k], settings) for k in SPECS}, **staged}
        if "xp_message_min" in staged or "xp_message_max" in staged:
            if merged["xp_message_min"] > merged["xp_message_max"]:
                bad = "xp_message_min" if "xp_message_min" in staged else "xp_message_max"
                errors[bad] = "Minimum XP can't be higher than maximum XP."

        if conflicts:
            return web.json_response({"error": "conflict", "conflicts": conflicts, "values": self._values(guild, g)}, status=409)
        if errors:
            return web.json_response({"error": "invalid", "errors": errors}, status=422)

        actor = guild.get_member(int(uid))
        actor_name = str(actor.display_name)[:64] if actor else f"User …{uid[-4:]}"
        applied = []
        for key, new in staged.items():
            spec = SPECS[key]
            old = self._current(spec, settings)
            if norm(spec, old) == norm(spec, new):
                continue
            if key.startswith("lfg_"):
                self._pings().dashboard_apply(guild.id, key, new)
            elif new is None or (spec["kind"] == "channels" and not new and key not in own):
                own.pop(key, None)  # "none" is stored as a missing key, like the bot's own commands do
            else:
                own[key] = new
            applied.append(key)
            g.setdefault("dashboard_audit", []).append({
                "ts": int(time.time()), "uid": uid, "name": actor_name, "key": key, "label": spec["label"],
                "text": f"{describe(spec, old, guild)} \u2192 {describe(spec, new, guild)}",
            })
        if applied:
            del g["dashboard_audit"][:-AUDIT_LIMIT]
            self._save()
            if self.on_change:
                result = self.on_change(guild.id, applied)
                if inspect.isawaitable(result):
                    await result
        return web.json_response({"applied": applied, "values": self._values(guild, g), "audit": self._audit(g), "summary": self._summary(g)})

    def log_change(self, guild, uid: str, key: str, label: str, text: str):
        """Add a line to "Recent changes from the website" and save it."""
        g = self._data().setdefault("guilds", {}).setdefault(str(guild.id), {"users": {}})
        actor = guild.get_member(int(uid))
        log = g.setdefault("dashboard_audit", [])
        log.append({"ts": int(time.time()), "uid": uid, "key": key, "label": label, "text": text,
                    "name": str(actor.display_name)[:64] if actor else f"User …{uid[-4:]}"})
        del log[:-AUDIT_LIMIT]
        self._save()

    def _save(self):
        if callable(self.save_data):
            self.save_data()
            return
        tmp = self.data_path + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump(self._data(), f, indent=4)
        os.replace(tmp, self.data_path)
