"""
"All servers" page: the website version of /server info. BOT OWNER ONLY, like the command.
The risk rating comes from assess_guild_risk() in your admin cog, so editing it there changes both.
"""
import sys
from collections import Counter

import discord
from aiohttp import web


class ServerRoutes:
    def __init__(self, api):
        self.bot = api.bot

    def routes(self):
        return [web.get(r"/v1/owner/{uid:\d+}/servers", self.servers)]

    async def servers(self, request):
        if not await self.bot.is_owner(discord.Object(id=int(request.match_info["uid"]))):
            return web.json_response({"error": "forbidden"}, status=403)
        cog = self.bot.get_cog("Admin")
        if cog is None:
            return web.json_response({"error": "The Admin cog isn't loaded on the bot."}, status=503)
        assess = sys.modules[type(cog).__module__].assess_guild_risk

        counts = Counter(g.owner_id for g in self.bot.guilds)
        owners = {}
        out = []
        for guild in list(self.bot.guilds):
            oid = guild.owner_id
            if oid not in owners:
                user = guild.owner or self.bot.get_user(oid)
                if user is None:
                    try:
                        user = await self.bot.fetch_user(oid)
                    except discord.HTTPException:
                        user = None
                owners[oid] = user.name if user else "Unknown"
            level, reasons = assess(guild, counts[oid])
            out.append({
                "id": str(guild.id),
                "name": guild.name,
                "iconUrl": str(guild.icon.url) if guild.icon else None,
                "ownerId": str(oid),
                "owner": owners[oid],
                "members": guild.member_count or 0,
                "bots": sum(m.bot for m in guild.members) if guild.chunked else None,
                "createdAt": guild.created_at.isoformat(),
                "risk": level.split()[-1],  # "High" / "Medium" / "Low"
                "reasons": [r.replace("**", "").replace("`", "") for r in reasons],
            })
        return web.json_response({"servers": out})
