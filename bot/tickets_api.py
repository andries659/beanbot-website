"""
Ticket endpoints for the admin dashboard. Used by dashboard_api.py, which has already checked that the
request is signed and that the person is the server owner or an Administrator.

Everything goes through the running TicketSystem cog (tickets.py), never through tickets.json, so the website
and the /tickets commands always see the same data.
"""
import discord
from aiohttp import web

MAX_TICKETS = 200
MAX_LINES = 500
MAX_PING_ROLES = 5


def _sid(v):
    """Discord ids go out as strings: JavaScript would round them as numbers."""
    return None if v in (None, "") else str(v)


def _err(status, message, key="error"):
    return web.json_response({key: message}, status=status)


class TicketRoutes:
    def __init__(self, api):
        self.api = api
        self.bot = api.bot

    def routes(self):
        base = r"/v1/guilds/{gid:\d+}/tickets/{uid:\d+}"
        return [
            web.get(base, self.overview),
            web.patch(base, self.patch_config),
            web.get(base + r"/{tid:\d+}", self.detail),
            web.post(base + r"/{tid:\d+}/review", self.review),
        ]

    async def _guard(self, request):
        guild, _, err = await self.api._admin_guard(request)
        if err:
            return None, None, err
        cog = self.bot.get_cog("TicketSystem")
        if cog is None:
            return None, None, _err(503, "The ticket system isn't loaded on the bot.")
        return guild, cog, None

    def _name(self, guild, uid):
        return self.api._who(guild, str(uid))[0] if uid else None

    def _describe(self, guild, key, v) -> str:
        if key == "locked":
            return "locked" if v else "unlocked"
        if key == "lock_reason":
            return f"“{v[:80]}{'…' if len(v) > 80 else ''}”" if v else "none"
        if key == "role_ids":
            names = [f"@{r.name}" if (r := guild.get_role(i)) else "unknown role" for i in v]
            return ", ".join(names) or "none"
        channel = guild.get_channel(v) if v else None
        return f"#{channel.name}" if channel else ("unknown channel" if v else "none")

    def _config(self, cog, guild):
        cfg = cog.get_cfg(guild.id)
        return {
            "locked": bool(cfg["locked"]),
            "lock_reason": cfg["lock_reason"],
            "forum_channel_id": _sid(cfg["forum_channel_id"]),
            "log_channel_id": _sid(cfg["log_channel_id"]),
            "role_ids": [str(r) for r in cfg["role_ids"]],
        }

    def _ticket(self, guild, t):
        rating = t.get("rating")
        history = t.get("rating_history") or []
        return {
            "id": t["id"], "number": t.get("number", t["id"]),
            "category": t.get("category", "?"),
            "user": self._name(guild, t["user_id"]),
            "staffId": _sid(t.get("staff_id")),
            "staff": self._name(guild, t.get("staff_id")),
            "closed": bool(t["closed"]),
            "createdAt": t.get("created_at"),
            "threadUrl": f"https://discord.com/channels/{guild.id}/{t['thread_id']}",
            "review": {"stars": rating["stars"], "comment": rating.get("comment", ""), "at": rating.get("at")} if rating else None,
            "lastChange": {
                "action": history[-1]["action"],
                "by": self._name(guild, history[-1]["by"]),
                "reason": history[-1].get("reason", ""),
            } if history else None,
        }

    def _payload(self, cog, guild):
        mine = sorted((t for t in cog.tickets.values() if t.get("guild_id") == guild.id), key=lambda t: -t["id"])
        staff = []
        for sid in {t["staff_id"] for t in mine if t.get("staff_id")}:
            s = cog.staff_stats(guild.id, sid)
            staff.append({
                "id": str(sid), "name": self._name(guild, sid), "handled": s["handled"], "closed": s["closed"],
                "open": s["open"], "reviews": len(s["rated"]), "average": s["average"], "reputation": s["reputation"],
            })
        staff.sort(key=lambda s: (-(s["reputation"] or 0), -s["handled"]))
        # Open tickets and reviewed tickets are never cut off, only old unreviewed closed ones
        keep = [t for t in mine if not t["closed"] or t.get("rating")]
        keep += [t for t in mine if t["closed"] and not t.get("rating")][:MAX_TICKETS]
        keep.sort(key=lambda t: -t["id"])
        return {
            "config": self._config(cog, guild),
            "counts": {"total": len(mine), "open": sum(not t["closed"] for t in mine),
                       "unclaimed": sum(not t["closed"] and not t.get("staff_id") for t in mine),
                       "reviews": sum(bool(t.get("rating")) for t in mine)},
            "tickets": [self._ticket(guild, t) for t in keep],
            "staff": staff,
        }

    async def overview(self, request):
        guild, cog, err = await self._guard(request)
        if err:
            return err
        out = self._payload(cog, guild)
        out["channels"] = [
            {"id": str(c.id), "name": c.name, "type": "forum" if isinstance(c, discord.ForumChannel) else "text"}
            for c in sorted(guild.channels, key=lambda c: c.position)
            if isinstance(c, (discord.ForumChannel, discord.TextChannel))
        ]
        out["roles"] = [{"id": str(r.id), "name": r.name} for r in reversed(guild.roles) if not r.is_default() and not r.managed]
        return web.json_response(out)

    async def detail(self, request):
        guild, cog, err = await self._guard(request)
        if err:
            return err
        t = cog.tickets.get(int(request.match_info["tid"]))
        if not t or t.get("guild_id") != guild.id:
            return _err(404, "not found")
        return web.json_response({"transcript": t.get("transcript", [])[-MAX_LINES:]})

    async def patch_config(self, request):
        guild, cog, err = await self._guard(request)
        if err:
            return err
        try:
            body = await request.json()
            changes, expected = dict(body["changes"]), dict(body.get("expected") or {})
        except (ValueError, KeyError, TypeError):
            return _err(400, "bad request")

        current = self._config(cog, guild)
        if any(k in expected and expected[k] != current.get(k) for k in changes):
            return _err(409, "These settings changed somewhere else. Reload and try again.")

        staged, warnings = {}, []
        for key, v in changes.items():
            if key == "locked" and isinstance(v, bool):
                staged[key] = v
            elif key == "lock_reason" and isinstance(v, str):
                staged[key] = v.strip()[:500]
            elif key in ("forum_channel_id", "log_channel_id"):
                if v in (None, ""):
                    staged[key] = None
                    continue
                ch = guild.get_channel(int(v)) if str(v).isdigit() else None
                forum = key == "forum_channel_id"
                if not isinstance(ch, discord.ForumChannel if forum else discord.TextChannel):
                    return _err(422, "Pick a forum channel." if forum else "Pick a text channel.")
                perms = ch.permissions_for(guild.me)
                if forum:
                    needed = {"Create Posts": perms.send_messages, "Send Messages in Posts": perms.send_messages_in_threads,
                              "Embed Links": perms.embed_links, "Read Message History": perms.read_message_history,
                              "Manage Threads": perms.manage_threads}
                else:
                    if not perms.send_messages:
                        return _err(422, f"The bot can't send messages in #{ch.name}.")
                    needed = {"Embed Links": perms.embed_links, "Attach Files": perms.attach_files}
                missing = [n for n, ok in needed.items() if not ok]
                if missing:
                    warnings.append(f"The bot is missing {', '.join(missing)} in #{ch.name}.")
                staged[key] = ch.id
            elif key == "role_ids" and isinstance(v, list):
                if len(v) > MAX_PING_ROLES:
                    return _err(422, f"Pick at most {MAX_PING_ROLES} ping roles.")
                roles = [guild.get_role(int(r)) if str(r).isdigit() else None for r in v]
                if any(r is None or r.is_default() for r in roles):
                    return _err(422, "One of those roles doesn't exist.")
                staged[key] = list(dict.fromkeys(r.id for r in roles))
            else:
                return _err(422, f"Invalid value for {key}.")

        cfg = cog.get_cfg(guild.id)
        merged = {**cfg, **staged}
        if not merged["locked"] and not merged["forum_channel_id"]:
            return _err(422, "Choose a forum channel before unlocking tickets.")
        was_locked = cfg["locked"]
        if staged.get("locked") is False:
            staged["lock_reason"] = ""
        old = {k: cfg[k] for k in staged}
        old.update({k: list(v) for k, v in old.items() if isinstance(v, list)})
        cfg.update(staged)
        cog.save()

        labels = {"locked": "Ticket system", "lock_reason": "Ticket lock note", "forum_channel_id": "Ticket forum",
                  "log_channel_id": "Ticket log channel", "role_ids": "Ticket ping roles"}
        for key, new in staged.items():
            if old[key] != new:
                self.api.log_change(guild, request.match_info["uid"], f"ticket_{key}", labels[key],
                                    f"{self._describe(guild, key, old[key])} → {self._describe(guild, key, new)}")

        if cfg["locked"] != was_locked:
            if not cfg["locked"]:
                cog._lock_notice.clear()
            note = f"\n**Note:** {cfg['lock_reason']}" if cfg["lock_reason"] else ""
            await cog.send_log(guild.id, discord.Embed(
                title=f"Ticket system {'locked' if cfg['locked'] else 'unlocked'}",
                description=f"By <@{request.match_info['uid']}> (website){note}",
                colour=discord.Colour.red() if cfg["locked"] else discord.Colour.green(),
                timestamp=discord.utils.utcnow(),
            ))
        return web.json_response({**self._payload(cog, guild), "warnings": warnings})

    async def review(self, request):
        guild, cog, err = await self._guard(request)
        if err:
            return err
        try:
            body = await request.json()
            action = body["action"]
            reason = str(body.get("reason", "")).strip()[:300]
        except (ValueError, KeyError, TypeError, AttributeError):
            return _err(400, "bad request")
        ticket = cog.tickets.get(int(request.match_info["tid"]))
        if not ticket or ticket.get("guild_id") != guild.id or not ticket.get("rating"):
            return _err(404, "That review no longer exists.")
        if action not in ("edit", "remove"):
            return _err(400, "bad request")
        if not reason:
            return _err(422, "Give a reason for the change.")

        uid = int(request.match_info["uid"])
        editor = discord.Object(id=uid)
        editor.mention = f"<@{uid}>"  # change_review() writes this into the log
        problem = await cog.review_edit_problem(editor, ticket)  # same "not your own reviews" rule as Discord
        if problem:
            return _err(403, "You can't change reviews of tickets you handled yourself. Ask another admin.")

        stars = comment = None
        if action == "edit":
            stars = body.get("stars")
            if isinstance(stars, bool) or not isinstance(stars, (int, float)) or stars not in [n / 2 for n in range(2, 11)]:
                return _err(422, "Stars must be 1 to 5 in steps of 0.5.")
            stars, comment = float(stars), str(body.get("comment", "")).strip()[:500]
            old = ticket["rating"]
            if float(old["stars"]) == stars and old.get("comment", "") == comment:
                return _err(422, "Nothing was changed.")
        old_stars = ticket["rating"]["stars"]
        await cog.change_review(ticket, editor, action, reason, stars, comment)
        number = ticket.get("number", ticket["id"])
        done = "removed" if action == "remove" else f"edited ({float(old_stars):g}★ → {stars:g}★)"
        self.api.log_change(guild, str(uid), "ticket_review", "Ticket review", f"#{number} {done}: {reason}")
        return web.json_response(self._payload(cog, guild))
