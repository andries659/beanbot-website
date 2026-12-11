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

async function call(path, { method = "GET", body } = {}) {
  if (demoMode()) {
    const r = mockBot(path, method, body);
    if (r.status === 404) return null;
    if (r.status >= 400) throw new BotApiError(r.status, "mock error");
    return r.json;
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
  if (res.status === 404) return null;
  if (!res.ok) throw new BotApiError(res.status, `Bot API responded with ${res.status}`);
  return res.json();
}

const need = (...ids) => {
  for (const id of ids) if (!isSnowflake(id)) throw new BotApiError(400, "Invalid id");
};

/** Which of these servers is the bot in? Returns [{ id, name, iconUrl, memberCount }]. */
export async function lookupGuilds(ids) {
  const clean = ids.filter(isSnowflake).slice(0, 200);
  if (clean.length === 0) return [];
  const r = await call("/v1/guilds/lookup", { method: "POST", body: { ids: clean } });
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
