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

export function mockBot(path, method = "GET", body) {
  const url = new URL(path, "http://bot.local");
  const parts = url.pathname.split("/").filter(Boolean); // v1, guilds, ...
  if (parts[0] !== "v1" || parts[1] !== "guilds") return { status: 404 };

  if (parts[2] === "lookup" && method === "POST") {
    const ids = new Set(body?.ids ?? []);
    return { status: 200, json: { guilds: GUILDS.filter((g) => ids.has(g.id)) } };
  }

  const guild = GUILDS.find((g) => g.id === parts[2]);
  if (!guild) return { status: 404 };
  const list = members(guild);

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
