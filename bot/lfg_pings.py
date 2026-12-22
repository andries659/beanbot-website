"""Role ping commands: /clientmod, /modded, /vanilla, /advertise (+ /pingsetup)."""
import json
import os
import time
from pathlib import Path

import discord
from discord import app_commands
from discord.ext import commands, tasks

COMMANDS = ("clientmod", "modded", "vanilla", "advertise")
TITLES = {
    "clientmod": "Client Mod Lobby",
    "modded": "Modded Lobby",
    "vanilla": "Vanilla Lobby",
    "advertise": "Advertisement",
}
COOLDOWN = 60 * 60          # default, per user, per command, per server
DELETE_AFTER = 6 * 60 * 60  # default: 6 hours
DATA_FILE = Path("data/lfg_pings.json")

CommandName = app_commands.Choice[str]
COMMAND_CHOICES = [app_commands.Choice(name=f"/{c}", value=c) for c in COMMANDS]
ACTIONS = [app_commands.Choice(name=a, value=a) for a in ("add", "remove")]


class LFGPings(commands.Cog):
    setup_group = app_commands.Group(
        name="pingsetup",
        description="Configure the ping commands",
        guild_only=True,
        default_permissions=discord.Permissions(manage_guild=True),
    )

    def __init__(self, bot: commands.Bot):
        self.bot = bot
        self.data = {"guilds": {}, "pending": [], "cooldowns": {}}
        if DATA_FILE.exists():
            self.data.update(json.loads(DATA_FILE.read_text(encoding="utf-8")))

    async def cog_load(self):
        self.cleanup.start()

    async def cog_unload(self):
        self.cleanup.cancel()

    # ---------- storage ----------
    def save(self):
        DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
        tmp = DATA_FILE.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.data, indent=2), encoding="utf-8")
        os.replace(tmp, DATA_FILE)

    def config(self, guild_id: int) -> dict:
        return self.data["guilds"].setdefault(str(guild_id), {
            "channel": None,
            "commands": {c: {"ping": [], "required": []} for c in COMMANDS},
            "tags": {"communication": [], "mod": []},
        })

    # ---------- website dashboard (dashboard_api.py) ----------
    def dashboard_values(self, guild_id: int) -> dict:
        cfg = self.config(guild_id)
        out = {f"lfg_tags_{k}": list(v) for k, v in cfg["tags"].items()}
        if cfg["channel"]:
            out["lfg_channel"] = cfg["channel"]
        for name, s in cfg["commands"].items():
            out[f"lfg_{name}_ping"] = list(s["ping"])
            out[f"lfg_{name}_required"] = list(s["required"])
            if "cooldown" in s:
                out[f"lfg_{name}_cooldown"] = s["cooldown"] // 60
            if "delete_after" in s:
                out[f"lfg_{name}_delete"] = round(s["delete_after"] / 3600, 2)
        return out

    def dashboard_apply(self, guild_id: int, key: str, value):
        """value has already been validated by dashboard_api.py."""
        cfg = self.config(guild_id)
        if key == "lfg_channel":
            cfg["channel"] = value
        elif key.startswith("lfg_tags_"):
            cfg["tags"][key.removeprefix("lfg_tags_")] = value
        else:
            _, name, field = key.split("_", 2)
            if field == "cooldown":
                cfg["commands"][name]["cooldown"] = value * 60
            elif field == "delete":
                cfg["commands"][name]["delete_after"] = int(value * 3600)
            else:
                cfg["commands"][name][field] = value
        self.save()

    # ---------- the ping itself ----------
    async def send_ping(self, interaction: discord.Interaction, name: str):
        async def deny(text: str):
            await interaction.response.send_message(text, ephemeral=True)

        guild, thread = interaction.guild, interaction.channel
        cfg = self.config(guild.id)
        settings = cfg["commands"][name]

        if not isinstance(thread, discord.Thread) or not isinstance(thread.parent, discord.ForumChannel):
            return await deny("Run this inside a forum post (thread).")

        required = set(settings["required"])
        if not required:
            return await deny(f"No required role is set for /{name} yet. Ask an admin to use `/pingsetup role`.")
        if not required & {r.id for r in interaction.user.roles}:
            roles = ", ".join(f"<@&{i}>" for i in required)
            return await deny(f"You need one of these roles to use /{name}: {roles}")

        ping_roles = [r for i in settings["ping"] if (r := guild.get_role(i))]
        channel = guild.get_channel(cfg["channel"] or 0)
        if not ping_roles or channel is None:
            return await deny("The ping role or ping channel isn't set up yet.")

        def tag_names(kind: str) -> str:
            return ", ".join(
                f"{t.emoji} {t.name}" if t.emoji else t.name
                for t in thread.applied_tags if t.id in cfg["tags"][kind]
            )

        communication, mod = tag_names("communication"), tag_names("mod")
        if not communication or not mod:
            return await deny("This thread needs both a Communication tag and a Mod tag.")

        key = f"{guild.id}:{interaction.user.id}:{name}"
        now = time.time()
        ready_at = self.data["cooldowns"].get(key, 0)
        if now < ready_at:
            return await deny(f"You're on cooldown. Try again <t:{int(ready_at)}:R>.")
        # Reserve before the first await, so double-clicking can't send two pings
        self.data["cooldowns"][key] = now + settings.get("cooldown", COOLDOWN)

        embed = discord.Embed(title=TITLES[name], colour=discord.Colour.blurple())
        embed.add_field(name="Thread", value=thread.mention, inline=False)
        embed.add_field(name="Communication Tag", value=communication)
        embed.add_field(name="Mod Tag", value=mod)
        embed.set_footer(text=f"Requested by {interaction.user.display_name}")

        await interaction.response.defer(ephemeral=True)
        try:
            message = await channel.send(
                content=" ".join(r.mention for r in ping_roles),
                embed=embed,
                allowed_mentions=discord.AllowedMentions(everyone=False, users=False, roles=ping_roles),
            )
        except discord.HTTPException:
            self.data["cooldowns"].pop(key, None)
            return await interaction.followup.send("I couldn't send the ping. Check my permissions in the ping channel.", ephemeral=True)

        self.data["pending"].append({"channel": channel.id, "message": message.id, "delete_at": now + settings.get("delete_after", DELETE_AFTER)})
        self.save()
        await interaction.followup.send(f"Ping sent: {message.jump_url}", ephemeral=True)

    @app_commands.command(name="clientmod", description="Ping for a client mod lobby")
    @app_commands.guild_only()
    async def clientmod(self, interaction: discord.Interaction):
        await self.send_ping(interaction, "clientmod")

    @app_commands.command(name="modded", description="Ping for a modded lobby")
    @app_commands.guild_only()
    async def modded(self, interaction: discord.Interaction):
        await self.send_ping(interaction, "modded")

    @app_commands.command(name="vanilla", description="Ping for a vanilla lobby")
    @app_commands.guild_only()
    async def vanilla(self, interaction: discord.Interaction):
        await self.send_ping(interaction, "vanilla")

    @app_commands.command(name="advertise", description="Advertise this thread")
    @app_commands.guild_only()
    async def advertise(self, interaction: discord.Interaction):
        await self.send_ping(interaction, "advertise")

    # ---------- auto delete (survives restarts) ----------
    @tasks.loop(minutes=1)
    async def cleanup(self):
        now = time.time()
        for item in [p for p in self.data["pending"] if p["delete_at"] <= now]:
            try:
                channel = self.bot.get_partial_messageable(item["channel"])
                await channel.get_partial_message(item["message"]).delete()
            except (discord.NotFound, discord.Forbidden):
                pass  # already gone, or we can't delete it
            except discord.HTTPException:
                continue  # temporary error, retry next minute
            self.data["pending"].remove(item)
        self.data["cooldowns"] = {k: v for k, v in self.data["cooldowns"].items() if v > now}
        self.save()

    @cleanup.before_loop
    async def before_cleanup(self):
        await self.bot.wait_until_ready()

    # ---------- setup ----------
    async def interaction_check(self, interaction: discord.Interaction) -> bool:
        command = interaction.command
        if command and getattr(command.parent, "name", None) == "pingsetup" and not interaction.user.guild_permissions.manage_guild:
            await interaction.response.send_message("You need Manage Server to do that.", ephemeral=True)
            return False
        return True

    @setup_group.command(name="channel", description="Set the channel where pings are sent")
    async def set_channel(self, interaction: discord.Interaction, channel: discord.TextChannel):
        perms = channel.permissions_for(interaction.guild.me)
        if not (perms.view_channel and perms.send_messages and perms.embed_links):
            return await interaction.response.send_message("I need View Channel, Send Messages and Embed Links there.", ephemeral=True)
        self.config(interaction.guild_id)["channel"] = channel.id
        self.save()
        await interaction.response.send_message(f"Pings will go to {channel.mention}.", ephemeral=True)

    @setup_group.command(name="role", description="Add or remove a ping role or required role")
    @app_commands.choices(
        command=COMMAND_CHOICES,
        kind=[app_commands.Choice(name="role to ping", value="ping"),
              app_commands.Choice(name="required to use", value="required")],
        action=ACTIONS,
    )
    async def set_role(self, interaction: discord.Interaction, command: CommandName,
                       kind: CommandName, action: CommandName, role: discord.Role):
        if role.is_default():
            return await interaction.response.send_message("You can't use @everyone here.", ephemeral=True)
        roles = self.config(interaction.guild_id)["commands"][command.value][kind.value]
        if action.value == "add" and role.id not in roles:
            roles.append(role.id)
        elif action.value == "remove" and role.id in roles:
            roles.remove(role.id)
        self.save()
        await interaction.response.send_message(
            f"Updated {kind.name} for {command.name}.", ephemeral=True)

    @setup_group.command(name="timing", description="Set the cooldown and auto delete time")
    @app_commands.describe(
        cooldown_minutes="Minutes between uses per user (0 = no cooldown)",
        delete_after_hours="Hours before the ping is deleted",
        command="Leave empty to apply to all four commands",
    )
    @app_commands.choices(command=COMMAND_CHOICES)
    async def set_timing(self, interaction: discord.Interaction,
                         cooldown_minutes: app_commands.Range[int, 0, 1440] = None,
                         delete_after_hours: app_commands.Range[float, 0.25, 168.0] = None,
                         command: CommandName = None):
        if cooldown_minutes is None and delete_after_hours is None:
            return await interaction.response.send_message("Give a cooldown, a delete time, or both.", ephemeral=True)
        commands_cfg = self.config(interaction.guild_id)["commands"]
        changes = []
        for name in ([command.value] if command else COMMANDS):
            if cooldown_minutes is not None:
                commands_cfg[name]["cooldown"] = cooldown_minutes * 60
            if delete_after_hours is not None:
                commands_cfg[name]["delete_after"] = int(delete_after_hours * 3600)
        if cooldown_minutes is not None:
            changes.append(f"cooldown {cooldown_minutes} min")
        if delete_after_hours is not None:
            changes.append(f"delete after {delete_after_hours:g} h")
        self.save()
        target = command.name if command else "all commands"
        await interaction.response.send_message(f"Set {' and '.join(changes)} for {target}.", ephemeral=True)

    @setup_group.command(name="view", description="View this server's ping settings")
    async def view_config(self, interaction: discord.Interaction):
        guild = interaction.guild
        cfg = self.config(guild.id)
        problems = []

        def roles_text(ids: list) -> str:
            return ", ".join(r.mention if (r := guild.get_role(i)) else "(deleted role)" for i in ids) or "Not set"

        channel = guild.get_channel(cfg["channel"] or 0)
        can_mention_all = False
        if channel is None:
            problems.append("Ping channel is not set or was deleted.")
        else:
            perms = channel.permissions_for(guild.me)
            can_mention_all = perms.mention_everyone
            if not (perms.view_channel and perms.send_messages and perms.embed_links):
                problems.append(f"I'm missing permissions in {channel.mention}.")

        embed = discord.Embed(title="Ping settings", colour=discord.Colour.blurple())
        embed.add_field(name="Ping channel", value=channel.mention if channel else "Not set", inline=False)

        for name in COMMANDS:
            settings = cfg["commands"][name]
            value = (f"Pings: {roles_text(settings['ping'])}\nRequires: {roles_text(settings['required'])}\n"
                     f"Cooldown: {settings.get('cooldown', COOLDOWN) / 60:g} min\n"
                     f"Deletes after: {settings.get('delete_after', DELETE_AFTER) / 3600:g} h")
            embed.add_field(name=f"/{name}", value=value[:1024], inline=False)
            for kind, label in (("ping", "ping role"), ("required", "required role")):
                if not any(guild.get_role(i) for i in settings[kind]):
                    problems.append(f"/{name} has no {label}.")
            for role_id in settings["ping"]:
                role = guild.get_role(role_id)
                if role and channel and not role.mentionable and not can_mention_all:
                    problems.append(f"/{name}: {role.mention} won't be notified (not mentionable).")

        for kind, label in (("communication", "Communication tags"), ("mod", "Mod tags")):
            names = [f"{t.name} (#{forum.name})" for forum in guild.forums
                     for t in forum.available_tags if t.id in cfg["tags"][kind]]
            embed.add_field(name=label, value=", ".join(names)[:1024] or "Not set", inline=False)
            if not names:
                problems.append(f"No {label.lower()} set.")

        status = "\n".join(f"• {p}" for p in problems) or "Everything looks good."
        embed.add_field(name="Check", value=status[:1024], inline=False)
        await interaction.response.send_message(embed=embed, ephemeral=True)

    @setup_group.command(name="tag", description="Mark a forum tag as a Communication or Mod tag")
    @app_commands.choices(
        kind=[app_commands.Choice(name="Communication", value="communication"),
              app_commands.Choice(name="Mod", value="mod")],
        action=ACTIONS,
    )
    async def set_tag(self, interaction: discord.Interaction, kind: CommandName,
                      action: CommandName, forum: discord.ForumChannel, tag: str):
        found = discord.utils.find(lambda t: str(t.id) == tag or t.name.lower() == tag.lower(), forum.available_tags)
        if found is None:
            return await interaction.response.send_message("That tag isn't in that forum.", ephemeral=True)
        ids = self.config(interaction.guild_id)["tags"][kind.value]
        if action.value == "add" and found.id not in ids:
            ids.append(found.id)
        elif action.value == "remove" and found.id in ids:
            ids.remove(found.id)
        self.save()
        await interaction.response.send_message(f"{action.name.title()}: **{found.name}** ({kind.name} tag).", ephemeral=True)

    @set_tag.autocomplete("tag")
    async def tag_autocomplete(self, interaction: discord.Interaction, current: str):
        selected = getattr(interaction.namespace, "forum", None)
        forum = interaction.guild.get_channel(selected.id) if selected else None
        if not isinstance(forum, discord.ForumChannel):
            return []
        return [app_commands.Choice(name=t.name, value=str(t.id))
                for t in forum.available_tags if current.lower() in t.name.lower()][:25]


async def setup(bot: commands.Bot):
    await bot.add_cog(LFGPings(bot))
