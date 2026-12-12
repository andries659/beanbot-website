import { NextResponse } from "next/server";
import { getSession } from "../../../../../../lib/session";
import { getAdminSettings, patchSettings } from "../../../../../../lib/bot";
import { isSnowflake } from "../../../../../../lib/ids";
import { isSameOrigin } from "../../../../../../lib/origin";
import { allow } from "../../../../../../lib/rate";

export const dynamic = "force-dynamic";

const json = (body, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Who you are comes from your login cookie, never from the request. The bot then checks live that you're
// the server owner or have the Administrator permission, and checks every value again before saving.
async function guard(params) {
  const session = await getSession().catch(() => null);
  if (!session) return { res: json({ error: "login" }, 401) };
  const { guildId } = params;
  if (!isSnowflake(guildId) || !session.guilds.includes(guildId)) return { res: json({ error: "forbidden" }, 403) };
  return { session, guildId };
}

export async function GET(_req, { params }) {
  const g = await guard(params);
  if (g.res) return g.res;
  if (!allow(`admin-read:${g.session.uid}`, 90)) return json({ error: "slow down" }, 429);
  try {
    const data = await getAdminSettings(g.guildId, g.session.uid);
    if (!data) return json({ error: "forbidden" }, 403);
    return json({ ts: Date.now(), ...data });
  } catch {
    return json({ error: "bot unavailable" }, 502);
  }
}

export async function PATCH(req, { params }) {
  const g = await guard(params);
  if (g.res) return g.res;
  if (!isSameOrigin(req) || !(req.headers.get("content-type") || "").includes("application/json")) return json({ error: "bad origin" }, 403);
  if (!allow(`admin-write:${g.session.uid}`, 30)) return json({ error: "slow down" }, 429);

  let body;
  try {
    body = await req.json();
  } catch {
    return json({ error: "bad json" }, 400);
  }
  const changes = body?.changes;
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) return json({ error: "bad request" }, 400);
  const keys = Object.keys(changes);
  if (keys.length === 0 || keys.length > 40 || JSON.stringify(changes).length > 20_000) return json({ error: "bad request" }, 400);

  try {
    const { status, json: out } = await patchSettings(g.guildId, g.session.uid, changes);
    if (status === 200) return json({ ts: Date.now(), ...out });
    if (status === 409) return json({ error: "conflict", conflicts: out?.conflicts ?? {}, values: out?.values }, 409);
    if (status === 422) return json({ error: "invalid", errors: out?.errors ?? {} }, 422);
    if (status === 403 || status === 404) return json({ error: "forbidden" }, 403);
    return json({ error: "bot error" }, 502);
  } catch {
    return json({ error: "bot unavailable" }, 502);
  }
}
