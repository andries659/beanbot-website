import { formatValue, normalize, same, validateDraft } from "./settings.mjs";

// Fake bot data for demos and local development (DASHBOARD_DEMO=1, or `npm run mock-bot`).
// It follows the same contract the real bot API has to follow: see docs/bot-api.md.

export const DEMO_USER = { id: "100000000000000001", username: "demo", global_name: "Demo Bean", avatar: null };

const GUILDS = [
  { id: "900000000000000001", name: "Bean Squad", iconUrl: null, memberCount: 128 },
  { id: "900000000000000002", name: "Among Us Modders", iconUrl: null, memberCount: 842 },
  { id: "900000000000000003", name: "Quiet Corner", iconUrl: null, memberCount: 12 },
];

const NAMES = ["Pinto", "Kidney", "Navy", "Black Bean", "Lima", "Fava", "Mung", "Adzuki", "Cannellini", "Borlotti", "Edamame", "Soy", "Garbanzo", "Lentil", "Peanut", "Cocoa", "Vanilla", "Coffee", "Runner", "Pole", "Butter", "Green", "String", "Wax", "Jelly", "Baked", "Refried", "Chili", "Tofu", "Tempeh"];

const ITEMS = [
  { id: "shield", name: "Shield", emoji: "🛡️", description: "Blocks one bomb or one robbery, then breaks." },
  { id: "gloves", name: "Sneaky Gloves", emoji: "🧤", description: "Adds 10% to your /steal success chance for 3 uses." },
  { id: "bomb", name: "Bomb", emoji: "💣", description: "Times out another member for a set number of minutes." },
  { id: "xpboost", name: "XP Booster", emoji: "⚡", description: "Doubles your XP for a while." },
  { id: "crate", name: "Crate", emoji: "📦", description: "Open it for a surprise amount of beans." },
];

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

const cache = new Map();
function members(g) {
  if (cache.has(g.id)) return cache.get(g.id);
  const gi = GUILDS.indexOf(g);
  const r = rng(gi + 7);
  const list = NAMES.map((name, i) => ({
    i,
    userId: `30000000000${gi}${String(i).padStart(4, "0")}`,
    name,
    beans: Math.floor(r() * 9000) + 100,
    xp: Math.floor(r() * 60000) + 200,
    season: Math.floor(r() * 2500),
  }));
  if (gi < 2) list.push({ i: 99, userId: DEMO_USER.id, name: DEMO_USER.global_name, beans: gi === 0 ? 4210 : 880, xp: gi === 0 ? 18450 : 3300, season: gi === 0 ? 1320 : 140 });
  cache.set(g.id, list);
  return list;
}

const levelAt = (xp) => Math.floor(Math.sqrt(xp / 100));
const xpFor = (level) => level * level * 100;
// In demo mode some scores drift every few seconds, so you can watch the dashboard update live.
const tick = () => Math.floor(Date.now() / 3000);
const val = (m, key) => (key === "beans" ? m.beans + ((tick() + m.i) % 9) * 13 : m[key]);
const rankOf = (list, m, key) => 1 + list.filter((x) => val(x, key) > val(m, key) || (val(x, key) === val(m, key) && x.userId < m.userId)).length;

function seasonEnd() {
  const n = new Date();
  return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + 1, 1)).toISOString();
}


// ---------------------------------------------------------------------------------------------------
// Admin dashboard mock. The demo user is an Administrator in the first server only.
// The schema mirrors SETTINGS_SCHEMA in bot/dashboard_api.py; the real bot sends its own.
// ---------------------------------------------------------------------------------------------------
const CH_TEXT = ["text", "announcement"];
const CH_ANY = ["text", "announcement", "forum", "voice", "stage"];
const SCHEMA = [
  { key: "bean_chance", label: "Bean spawn chance", group: "Beans", kind: "chance", min: 0, max: 1, step: 0.005, help: "How likely a message is to get a bean reaction." },
  { key: "bean_timeout", label: "Bean lifetime", group: "Beans", kind: "int", min: 5, max: 3600, step: 5, unit: "seconds", help: "How long a bean can be caught before it disappears." },
  { key: "blacklist_channels", label: "No-bean channels", group: "Beans", kind: "channels", channelTypes: CH_ANY, help: "Beans never spawn in these channels." },
  { key: "xp_message_min", label: "XP per message (min)", group: "XP & levelling", kind: "int", min: 0, max: 1000, step: 1, unit: "XP", help: "Lowest XP a message can give." },
  { key: "xp_message_max", label: "XP per message (max)", group: "XP & levelling", kind: "int", min: 0, max: 1000, step: 1, unit: "XP", help: "Highest XP a message can give." },
  { key: "xp_message_cooldown", label: "XP message cooldown", group: "XP & levelling", kind: "int", min: 0, max: 3600, step: 1, unit: "seconds", help: "Time between messages that earn XP." },
  { key: "xp_vc_per_minute", label: "Voice XP per minute", group: "XP & levelling", kind: "int", min: 0, max: 1000, step: 1, unit: "XP", help: "XP earned for each minute spent in a voice channel." },
  { key: "xp_vc_min_members", label: "Minimum people in voice", group: "XP & levelling", kind: "int", min: 1, max: 99, step: 1, help: "How many people must be in the voice channel before anyone earns XP." },
  { key: "xp_multiplier", label: "XP multiplier", group: "XP & levelling", kind: "float", min: 0, max: 10, step: 0.1, unit: "x", help: "Multiplies all XP (1 = normal, 2 = double)." },
  { key: "levelup_channel_id", label: "Level-up channel", group: "XP & levelling", kind: "channel", channelTypes: CH_TEXT, help: "Where level-up messages are sent." },
  { key: "lobby_channels", label: "Monitored lobby forums", group: "Lobby monitoring", kind: "channels", channelTypes: ["forum", "text"], help: "Forums whose lobby posts are watched and closed automatically." },
  { key: "lobby_warn_minutes", label: "Warn after", group: "Lobby monitoring", kind: "int", min: 1, max: 1440, step: 1, unit: "minutes", help: "Minutes of inactivity before a lobby gets a warning." },
  { key: "lobby_close_delay_minutes", label: "Close after warning", group: "Lobby monitoring", kind: "int", min: 1, max: 1440, step: 1, unit: "minutes", help: "Minutes after the warning before the thread is closed." },
  { key: "changelog_channel", label: "Changelog channel", group: "Announcements", kind: "channel", channelTypes: CH_TEXT, help: "Where bot update posts go." },
  { key: "changelog_role", label: "Changelog ping role", group: "Announcements", kind: "role", help: "Role pinged for bot updates. Leave empty for no ping." },
  { key: "season_channel", label: "Season channel", group: "Announcements", kind: "channel", channelTypes: CH_TEXT, help: "Where season results are posted." },
  { key: "season_role", label: "Season ping role", group: "Announcements", kind: "role", help: "Role pinged when a new season starts. Leave empty for no ping." },
];
const PING_COMMANDS = ["clientmod", "modded", "vanilla", "advertise"];
SCHEMA.push(
  { key: "lfg_channel", label: "Ping channel", group: "Role pings", kind: "channel", channelTypes: CH_TEXT, help: "Where the ping commands post." },
  { key: "lfg_tags_communication", label: "Communication tags", group: "Role pings", kind: "tags", help: "Forum tags that count as a Communication Tag." },
  { key: "lfg_tags_mod", label: "Mod tags", group: "Role pings", kind: "tags", help: "Forum tags that count as a Mod Tag." },
  ...PING_COMMANDS.flatMap((c) => [
    { key: `lfg_${c}_ping`, label: `/${c} roles to ping`, group: `/${c} pings`, kind: "roles", help: "Roles mentioned by this command." },
    { key: `lfg_${c}_required`, label: `/${c} required roles`, group: `/${c} pings`, kind: "roles", help: "Members need one of these." },
    { key: `lfg_${c}_cooldown`, label: `/${c} cooldown`, group: `/${c} pings`, kind: "int", min: 0, max: 1440, step: 1, unit: "minutes", help: "Per member. 0 turns it off." },
    { key: `lfg_${c}_delete`, label: `/${c} delete after`, group: `/${c} pings`, kind: "float", min: 0.25, max: 168, step: 0.25, unit: "hours", help: "When the ping message is removed." },
  ]),
);
const TAGS = [
  { id: "600000000000000001", name: "Voice Chat", forum: "modded-lobbies" },
  { id: "600000000000000002", name: "Quick Chat", forum: "modded-lobbies" },
  { id: "600000000000000003", name: "Town of Us", forum: "modded-lobbies" },
];
const LIST_KINDS = ["channels", "roles", "tags"];
const SPEC = Object.fromEntries(SCHEMA.map((x) => [x.key, x]));
const CHANNELS = [
  { id: "800000000000000001", name: "general", type: "text", category: "Chat" },
  { id: "800000000000000002", name: "bean-spam", type: "text", category: "Chat" },
  { id: "800000000000000003", name: "level-ups", type: "text", category: "Chat" },
  { id: "800000000000000004", name: "announcements", type: "announcement", category: "Info" },
  { id: "800000000000000005", name: "changelog", type: "text", category: "Info" },
  { id: "800000000000000006", name: "among-us-lobbies", type: "forum", category: "Lobbies" },
  { id: "800000000000000007", name: "modded-lobbies", type: "forum", category: "Lobbies" },
  { id: "800000000000000008", name: "Voice 1", type: "voice", category: "Voice" },
  { id: "800000000000000009", name: "Voice 2", type: "voice", category: "Voice" },
];
const ROLES = [
  { id: "700000000000000001", name: "Updates", color: "#E0A526" },
  { id: "700000000000000002", name: "Moderators", color: "#3F7A55" },
  { id: "700000000000000003", name: "Season Winners", color: "#C0392B" },
];
const ADMIN_IN = new Set([GUILDS[0].id]);
const store = new Map(); // guildId -> { settings, audit }
function adminState(gid) {
  if (!store.has(gid)) {
    store.set(gid, {
      settings: { bean_chance: 0.1, bean_timeout: 60, blacklist_channels: ["800000000000000008"], xp_message_min: 5, xp_message_max: 15, xp_message_cooldown: 60, xp_vc_per_minute: 45, xp_vc_min_members: 1, xp_multiplier: 1, levelup_channel_id: "800000000000000003", lobby_channels: ["800000000000000006"], lobby_warn_minutes: 30, lobby_close_delay_minutes: 30, changelog_channel: "800000000000000005", changelog_role: "700000000000000001" },
      audit: [{ ts: Math.floor(Date.now() / 1000) - 86400, uid: "30000000000000", name: "Pinto", key: "xp_multiplier", label: "XP multiplier", text: "1x → 1.5x" }],
    });
  }
  return store.get(gid);
}
const DEFAULTS = { bean_chance: 0.1, bean_timeout: 60, xp_message_min: 5, xp_message_max: 15, xp_message_cooldown: 60, xp_vc_per_minute: 45, xp_vc_min_members: 1, xp_multiplier: 1, lobby_warn_minutes: 60, lobby_close_delay_minutes: 5 };
for (const c of PING_COMMANDS) Object.assign(DEFAULTS, { [`lfg_${c}_cooldown`]: 60, [`lfg_${c}_delete`]: 6 });
const dflt = (spec) => (LIST_KINDS.includes(spec.kind) ? [] : spec.kind === "channel" || spec.kind === "role" ? null : DEFAULTS[spec.key]);
const current = (spec, st) => (spec.key in st.settings ? st.settings[spec.key] : dflt(spec));
const valuesOf = (st) =>
  Object.fromEntries(SCHEMA.map((spec) => [spec.key, { value: current(spec, st) ?? (LIST_KINDS.includes(spec.kind) ? [] : null), default: dflt(spec), isDefault: !(spec.key in st.settings) || same(spec, current(spec, st), dflt(spec)) }]));
const summaryOf = (gid) => {
  const l = members(GUILDS.find((g) => g.id === gid));
  const n = new Date();
  return { members: l.length, beansInCirculation: l.reduce((a, m) => a + m.beans, 0), seasonPlayers: l.filter((m) => m.season > 0).length, seasonId: `${n.getUTCFullYear()}-${String(n.getUTCMonth() + 1).padStart(2, "0")}`, seasonEndsAt: seasonEnd() };
};
const ctx = { channels: CHANNELS, roles: ROLES, tags: TAGS };

function adminRoute(guild, parts, method, body) {
  // /v1/guilds/:g/admin/:u  |  /v1/guilds/:g/settings/:u
  const uid = parts[4];
  if (!(uid === DEMO_USER.id && ADMIN_IN.has(guild.id))) return { status: 403, json: { error: "forbidden" } };
  const st = adminState(guild.id);
  const audit = () => [...st.audit].reverse().slice(0, 20);

  if (parts[3] === "admin") {
    const list = members(guild);
    const top = [...list].sort((a, b) => b.season - a.season).slice(0, 5).map((m) => ({ userId: m.userId, name: m.name, avatarUrl: null, score: m.season + 400, reward: 100 }));
    return {
      status: 200,
      json: {
        guild: { id: guild.id, name: guild.name, iconUrl: guild.iconUrl },
        schema: SCHEMA, values: valuesOf(st), channels: CHANNELS, roles: ROLES, tags: TAGS, audit: audit(), summary: summaryOf(guild.id),
        shop: { date: "2026-W50", stock: ITEMS.map((it, i) => ({ id: it.id, name: it.name, emoji: it.emoji, stock: [14, 4, 60, 5, 40][i] })) },
        history: ["2026-11", "2026-10", "2026-09"].map((id) => ({ id, top })),
      },
    };
  }
  if (method === "GET") return { status: 200, json: { values: valuesOf(st), audit: audit(), summary: summaryOf(guild.id) } };
  if (method !== "PATCH") return { status: 405 };

  const changes = body?.changes;
  if (!changes || typeof changes !== "object" || Object.keys(changes).length === 0) return { status: 400, json: { error: "bad request" } };
  const errors = {}, conflicts = {}, staged = {};
  for (const [key, ch] of Object.entries(changes)) {
    const spec = SPEC[key];
    if (!spec || typeof ch !== "object") { errors[key] = "Unknown setting."; continue; }
    const cur = current(spec, st);
    if ("expected" in ch && !same(spec, ch.expected, cur)) { conflicts[key] = { current: cur ?? (LIST_KINDS.includes(spec.kind) ? [] : null) }; continue; }
    if (ch.reset) { staged[key] = dflt(spec); continue; }
    const msg = validateDraft(spec, ch.value, ctx);
    if (msg) { errors[key] = msg; continue; }
    staged[key] = spec.kind === "int" ? Number(ch.value) : spec.kind === "float" || spec.kind === "chance" ? Number(ch.value) : ch.value;
  }
  const merged = { ...Object.fromEntries(SCHEMA.map((x) => [x.key, current(x, st)])), ...staged };
  if (("xp_message_min" in staged || "xp_message_max" in staged) && merged.xp_message_min > merged.xp_message_max) errors["xp_message_min" in staged ? "xp_message_min" : "xp_message_max"] = "Minimum XP can't be higher than maximum XP.";
  if (Object.keys(conflicts).length) return { status: 409, json: { error: "conflict", conflicts, values: valuesOf(st) } };
  if (Object.keys(errors).length) return { status: 422, json: { error: "invalid", errors } };
  const applied = [];
  for (const [key, val] of Object.entries(staged)) {
    const spec = SPEC[key];
    const old = current(spec, st);
    if (same(spec, old, val)) continue;
    if (val === null || val === "") delete st.settings[key];
    else st.settings[key] = val;
    applied.push(key);
    st.audit.push({ ts: Math.floor(Date.now() / 1000), uid, name: DEMO_USER.global_name, key, label: spec.label, text: `${formatValue(spec, old, ctx)} → ${formatValue(spec, val, ctx)}` });
  }
  return { status: 200, json: { applied, values: valuesOf(st), audit: audit(), summary: summaryOf(guild.id) } };
}

const ticketStates = new Map();
const logDemo = (gid, key, label, text) => adminState(gid).audit.push({ ts: Math.floor(Date.now() / 1000), uid: DEMO_USER.id, name: DEMO_USER.global_name, key, label, text });
function ticketState(gid) {
  if (!ticketStates.has(gid)) {
    const t = (id, category, user, staffId, staff, closed, review) => ({
      id, category, user, staffId, staff, closed, review, lastChange: null,
      createdAt: new Date(Date.now() - (6 - id) * 86_400_000).toISOString(),
      threadUrl: `https://discord.com/channels/${gid}/${gid}`,
    });
    ticketStates.set(gid, {
      config: { locked: false, lock_reason: "", forum_channel_id: "900000000000000001", log_channel_id: null, role_ids: [] },
      tickets: [
        t(4, "Report a User", "Kidney", null, null, false, null),
        t(3, "General Support", "Pinto", "900000000000000009", "Mocha", false, null),
        t(2, "Appeal", "Lima", "900000000000000009", "Mocha", true, { stars: 2, comment: "Took a while.", at: new Date().toISOString() }),
        t(1, "Other", "Navy", "900000000000000009", "Mocha", true, { stars: 5, comment: "Very helpful!", at: new Date().toISOString() }),
      ],
    });
  }
  return ticketStates.get(gid);
}

function ticketRoute(guild, parts, method, body) {
  if (parts[4] !== DEMO_USER.id || !ADMIN_IN.has(guild.id)) return { status: 403 };
  const st = ticketState(guild.id);
  const payload = () => {
    const rated = st.tickets.filter((t) => t.review);
    const average = rated.length ? rated.reduce((n, t) => n + t.review.stars, 0) / rated.length : null;
    const open = st.tickets.filter((t) => !t.closed);
    return {
      config: st.config,
      counts: { total: st.tickets.length, open: open.length, unclaimed: open.filter((t) => !t.staffId).length, reviews: rated.length },
      tickets: st.tickets,
      staff: [{ id: "900000000000000009", name: "Mocha", handled: 3, closed: 2, open: 1, reviews: rated.length, average, reputation: average === null ? null : (9 + average * rated.length) / (3 + rated.length) }],
    };
  };
  if (!parts[5]) {
    if (method === "PATCH") {
      const next = { ...st.config, ...body.changes };
      if (!next.locked && !next.forum_channel_id) return { status: 422, json: { error: "Choose a forum channel before unlocking tickets." } };
      const labels = { locked: "Ticket system", lock_reason: "Ticket lock note", forum_channel_id: "Ticket forum", log_channel_id: "Ticket log channel", role_ids: "Ticket ping roles" };
      for (const [key, val] of Object.entries(body.changes)) {
        if (JSON.stringify(st.config[key]) !== JSON.stringify(val)) logDemo(guild.id, `ticket_${key}`, labels[key], `${JSON.stringify(st.config[key])} → ${JSON.stringify(val)}`);
      }
      st.config = next;
    }
    return {
      status: 200,
      json: {
        ...payload(),
        channels: [{ id: "900000000000000001", name: "tickets", type: "forum" }, { id: "900000000000000002", name: "ticket-logs", type: "text" }],
        roles: [{ id: "700000000000000001", name: "Support" }, { id: "700000000000000002", name: "Moderator" }],
      },
    };
  }
  const ticket = st.tickets.find((t) => t.id === Number(parts[5]));
  if (!ticket) return { status: 404 };
  if (parts[6] !== "review") return { status: 200, json: { transcript: [`[demo] ${ticket.user} (user): Hi, I need help`] } };
  if (!ticket.review) return { status: 404, json: { error: "That review no longer exists." } };
  if (!body.reason?.trim()) return { status: 422, json: { error: "Give a reason for the change." } };
  logDemo(guild.id, "ticket_review", "Ticket review", `#${ticket.id} ${body.action === "remove" ? "removed" : "edited"}: ${body.reason}`);
  ticket.lastChange = { action: body.action, by: DEMO_USER.name, reason: body.reason };
  ticket.review = body.action === "remove" ? null : { ...ticket.review, stars: body.stars, comment: body.comment };
  return { status: 200, json: payload() };
}

export function mockBot(path, method = "GET", body) {
  const url = new URL(path, "http://bot.local");
  const parts = url.pathname.split("/").filter(Boolean); // v1, guilds, ...
  if (parts[0] === "v1" && parts[1] === "owner" && parts[3] === "servers") {
    if (parts[2] !== DEMO_USER.id) return { status: 403 };
    const risks = [["High", ["Server is only 3 day(s) old", "Almost empty (2 member(s))"]], ["Medium", ["Same owner has this bot in 2 servers", "Very small server (8 members)"]]];
    return {
      status: 200,
      json: {
        servers: GUILDS.map((g, i) => ({
          id: g.id, name: g.name, iconUrl: null, ownerId: "900000000000000009", owner: "mocha", members: g.memberCount, bots: 2,
          createdAt: "2026-03-01T00:00:00+00:00", risk: risks[i]?.[0] ?? "Low", reasons: risks[i]?.[1] ?? [],
        })),
      },
    };
  }
  if (parts[0] !== "v1" || parts[1] !== "guilds") return { status: 404 };

  if (parts[2] === "lookup" && method === "POST") {
    const ids = new Set(body?.ids ?? []);
    const user = body?.userId;
    return { status: 200, json: { guilds: GUILDS.filter((g) => ids.has(g.id)).map((g) => (user ? { ...g, access: { isAdmin: user === DEMO_USER.id && ADMIN_IN.has(g.id), isOwner: false } } : g)) } };
  }

  const guild = GUILDS.find((g) => g.id === parts[2]);
  if (!guild) return { status: 404 };
  const list = members(guild);

  if ((parts[3] === "admin" || parts[3] === "settings") && parts[4]) return adminRoute(guild, parts, method, body);
  if (parts[3] === "tickets" && parts[4]) return ticketRoute(guild, parts, method, body);

  if (parts[3] === "members" && parts[4]) {
    const m = list.find((x) => x.userId === parts[4]);
    if (!m) return { status: 404 };
    const level = levelAt(m.xp);
    const seed = Number(m.userId.slice(-4)) + 3;
    const r = rng(seed);
    const nowSec = Math.floor(Date.now() / 1000);
    const ranks = { beans: rankOf(list, m, "beans"), xp: rankOf(list, m, "xp"), season: m.season > 0 ? rankOf(list, m, "season") : null };
    const inventory = ITEMS.filter(() => r() > 0.35).map((it) => ({ ...it, quantity: 1 + Math.floor(r() * 4) }));
    const gloves = inventory.find((i) => i.id === "gloves");
    if (gloves) gloves.note = "2 uses left";
    return {
      status: 200,
      json: {
        userId: m.userId,
        beans: val(m, "beans"),
        level,
        xp: m.xp - xpFor(level),
        xpForLevel: 0,
        xpForNext: xpFor(level + 1) - xpFor(level),
        streak: 1 + Math.floor(r() * 12),
        seasonScore: m.season,
        ranks,
        ranked: { beans: list.length, xp: list.length, season: list.filter((x) => x.season > 0).length },
        cooldowns: { daily: nowSec + 4 * 3600 + 125, weekly: null, work: nowSec + 1260, beg: null, steal: nowSec + 2700, rob: null, gamble: nowSec + 95 },
        inventory,
        anagrams: m.userId === DEMO_USER.id || r() > 0.5 ? { gamesPlayed: 24, gamesWon: 18, beansEarned: 1368, xpEarned: 679, fastestSolve: 4.17, streak: 6, bestStreak: 11 } : null,
        collectibles: m.userId === DEMO_USER.id ? ["Red_AUAS", "Lime_AUAS", "Winner", "bronze", "Pet_Nugget"] : [],
        gags: m.userId === DEMO_USER.id ? { Broken: 7, lemon: 3 } : {},
      },
    };
  }

  if (parts[3] === "leaderboard") {
    const type = url.searchParams.get("type") || "beans";
    const key = { beans: "beans", xp: "xp", season: "season" }[type];
    if (!key) return { status: 400 };
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get("limit")) || 10));
    const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);
    const sorted = [...list].sort((a, b) => val(b, key) - val(a, key) || (a.userId < b.userId ? -1 : 1));
    return {
      status: 200,
      json: {
        type,
        total: sorted.length,
        seasonEndsAt: type === "season" ? seasonEnd() : null,
        entries: sorted.slice(offset, offset + limit).map((m, i) => ({
          rank: offset + i + 1,
          userId: m.userId,
          name: m.name,
          avatarUrl: null,
          value: val(m, key),
          level: levelAt(m.xp),
        })),
      },
    };
  }
  return { status: 404 };
}
