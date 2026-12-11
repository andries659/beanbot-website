import { NextResponse } from "next/server";
import { getSession } from "../../../../../lib/session";
import { getLeaderboard } from "../../../../../lib/bot";
import { isSnowflake } from "../../../../../lib/ids";

export const dynamic = "force-dynamic";

const TYPES = new Set(["beans", "xp", "season"]);

export async function GET(req, { params }) {
  const session = await getSession().catch(() => null);
  if (!session) return NextResponse.json({ error: "login" }, { status: 401 });

  const { guildId } = params;
  // You can only look at servers you share with the bot.
  if (!isSnowflake(guildId) || !session.guilds.includes(guildId)) return NextResponse.json({ error: "forbidden" }, { status: 403 });

  const q = new URL(req.url).searchParams;
  const type = q.get("type") || "beans";
  if (!TYPES.has(type)) return NextResponse.json({ error: "bad type" }, { status: 400 });
  const limit = Math.min(50, Math.max(1, Number(q.get("limit")) || 10));
  const offset = Math.min(10000, Math.max(0, Number(q.get("offset")) || 0));

  try {
    const data = await getLeaderboard(guildId, { type, limit, offset });
    if (!data) return NextResponse.json({ error: "not found" }, { status: 404 });
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "bot unavailable" }, { status: 502 });
  }
}
