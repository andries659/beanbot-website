// Talks to the bot's read-only API (see docs/bot-api.md). Server only: the API key never reaches the browser.
import { createHash, createHmac } from "node:crypto";
import { mockBot } from "./mock-data.mjs";
import { isSnowflake } from "./ids";

export class BotApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export const demoMode = () => process.env.DASHBOARD_DEMO === "1";

// Requests are signed instead of sending the key, because the bot may only be reachable over plain http.
// signature = HMAC-SHA256(key, "METHOD\nPATH?QUERY\nTIMESTAMP\nSHA256(body)")
export function signRequest(key, method, path, body = "") {
  const ts = String(Math.floor(Date.now() / 1000));
  const bodyHash = createHash("sha256").update(body).digest("hex");
  const signature = createHmac("sha256", key).update(`${method}\n${path}\n${ts}\n${bodyHash}`).digest("hex");
  return { "X-Timestamp": ts, "X-Signature": signature };
}

// Returns { status, json } for any answer the bot gives (so edits can react to 403 / 409 / 422 properly).
async function callRaw(path, { method = "GET", body } = {}) {
  if (demoMode()) {
    const r = mockBot(path, method, body);
    return { status: r.status, json: r.json ?? null };
  }
  const base = process.env.BOT_API_URL?.replace(/\/$/, "");
  if (!base || !process.env.BOT_API_KEY) throw new BotApiError(503, "BOT_API_URL and BOT_API_KEY are not set");
  const payload = body ? JSON.stringify(body) : "";
  const res = await fetch(base + path, {
    method,
    headers: { ...signRequest(process.env.BOT_API_KEY, method, path, payload), "Content-Type": "application/json" },
    body: payload || undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* empty body */
  }
  return { status: res.status, json };
}

async function call(path, opts) {
  const { status, json } = await callRaw(path, opts);
  if (status === 404) return null;
  if (status < 200 || status >= 300) throw new BotApiError(status, `Bot API responded with ${status}`);
  return json;
}

const need = (...ids) => {
  for (const id of ids) if (!isSnowflake(id)) throw new BotApiError(400, "Invalid id");
};

/**
 * Which of these servers is the bot in? Returns [{ id, name, iconUrl, memberCount, access? }].
 * Pass userId to also get access: { isAdmin, isOwner }, which the bot checks live against Discord.
 */
export async function lookupGuilds(ids, userId) {
  const clean = ids.filter(isSnowflake).slice(0, 200);
  if (clean.length === 0) return [];
  const r = await call("/v1/guilds/lookup", { method: "POST", body: { ids: clean, ...(isSnowflake(userId) ? { userId } : {}) } });
  return r?.guilds ?? [];
}

/** One member's profile in one server, or null if they haven't used the bot there. */
export function getMember(guildId, userId) {
  need(guildId, userId);
  return call(`/v1/guilds/${guildId}/members/${userId}`);
}

/** type: "beans" | "xp" | "season" */
export function getLeaderboard(guildId, { type = "beans", limit = 10, offset = 0 } = {}) {
  need(guildId);
  const q = new URLSearchParams({ type, limit: String(limit), offset: String(offset) });
  return call(`/v1/guilds/${guildId}/leaderboard?${q}`);
}

// ---- admin dashboard (the bot enforces owner / Administrator on every one of these) ----

/** Everything the admin page needs: settings schema + values, channels, roles, audit log, overview. null if not an admin. */
export async function getAdmin(guildId, userId) {
  need(guildId, userId);
  const { status, json } = await callRaw(`/v1/guilds/${guildId}/admin/${userId}`);
  if (status === 403 || status === 404) return null;
  if (status !== 200) throw new BotApiError(status, "admin failed");
  return json;
}

/** Just the current values + audit log, for live refreshes. null if not an admin. */
export async function getAdminSettings(guildId, userId) {
  need(guildId, userId);
  const { status, json } = await callRaw(`/v1/guilds/${guildId}/settings/${userId}`);
  if (status === 403 || status === 404) return null;
  if (status !== 200) throw new BotApiError(status, "settings failed");
  return json;
}

/** Applies edits. Returns { status, json } so the caller can pass 409 / 422 / 403 on to the browser. */
export function patchSettings(guildId, userId, changes) {
  need(guildId, userId);
  return callRaw(`/v1/guilds/${guildId}/settings/${userId}`, { method: "PATCH", body: { changes } });
}

// ---- tickets (same owner / Administrator check on the bot) ----

/** Returns { status, json }. path: "" (overview / settings), "/<ticket>" or "/<ticket>/review". */
export function ticketCall(guildId, userId, path = "", opts) {
  need(guildId, userId);
  if (!/^(\/\d{1,9}(\/review)?)?$/.test(path)) throw new BotApiError(400, "Invalid ticket");
  return callRaw(`/v1/guilds/${guildId}/tickets/${userId}${path}`, opts);
}

/** Every server the bot is in, with risk ratings. The bot answers 403 unless userId is the bot owner. */
export function getAllServers(userId) {
  need(userId);
  return callRaw(`/v1/owner/${userId}/servers`);
}

/** A member's Easter egg finds. Pass egg to record one. */
export function eggsCall(userId, egg) {
  need(userId);
  return callRaw(`/v1/users/${userId}/eggs`, egg ? { method: "POST", body: { egg } } : {});
}
