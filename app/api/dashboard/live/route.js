import { NextResponse } from "next/server";
import { getSession } from "../../../../lib/session";
import { getMember, lookupGuilds } from "../../../../lib/bot";
import { allow } from "../../../../lib/rate";

export const dynamic = "force-dynamic";

const json = (body, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Your shared servers with a short summary of each, for the server list page to refresh.
export async function GET() {
  const session = await getSession().catch(() => null);
  if (!session) return json({ error: "login" }, 401);
  if (!allow(`live:${session.uid}`)) return json({ error: "slow down" }, 429);

  try {
    const guilds = await lookupGuilds(session.guilds, session.uid);
    const members = await Promise.all(guilds.map((g) => getMember(g.id, session.uid).catch(() => null)));
    return json({
      ts: Date.now(),
      servers: guilds.map((g, i) => ({
        id: g.id,
        name: g.name,
        iconUrl: g.iconUrl,
        isAdmin: Boolean(g.access?.isAdmin),
        member: members[i] ? { beans: members[i].beans, level: members[i].level, rank: members[i].ranks?.beans ?? null } : null,
      })),
    });
  } catch {
    return json({ error: "bot unavailable" }, 502);
  }
}
