import { NextResponse } from "next/server";
import { getSession } from "../../../../../lib/session";
import { getLeaderboard, getMember } from "../../../../../lib/bot";
import { isSnowflake } from "../../../../../lib/ids";
import { allow } from "../../../../../lib/rate";

export const dynamic = "force-dynamic";

const TYPES = new Set(["beans", "xp", "season"]);
const json = (body, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Everything the server page needs in one request, so the browser can refresh it every few seconds.
export async function GET(req, { params }) {
  const session = await getSession().catch(() => null);
  if (!session) return json({ error: "login" }, 401);

  const { guildId } = params;
  if (!isSnowflake(guildId) || !session.guilds.includes(guildId)) return json({ error: "forbidden" }, 403);
  if (!allow(`live:${session.uid}`)) return json({ error: "slow down" }, 429);

  const q = new URL(req.url).searchParams;
  const type = q.get("type") || "beans";
  if (!TYPES.has(type)) return json({ error: "bad type" }, 400);
  const limit = Math.min(50, Math.max(1, Number(q.get("limit")) || 10));

  try {
    const [member, board] = await Promise.all([getMember(guildId, session.uid), getLeaderboard(guildId, { type, limit, offset: 0 })]);
    return json({ ts: Date.now(), member, board });
  } catch {
    return json({ error: "bot unavailable" }, 502);
  }
}
