import { NextResponse } from "next/server";
import { getSession } from "../../../../../../lib/session";
import { ticketCall } from "../../../../../../lib/bot";
import { isSnowflake } from "../../../../../../lib/ids";
import { isSameOrigin } from "../../../../../../lib/origin";
import { allow } from "../../../../../../lib/rate";

export const dynamic = "force-dynamic";

const json = (body, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

// Identity comes from the login cookie; the bot checks owner / Administrator on every call.
async function handle(req, { guildId }, write) {
  const session = await getSession().catch(() => null);
  if (!session) return json({ error: "login" }, 401);
  if (!isSnowflake(guildId) || !session.guilds.includes(guildId)) return json({ error: "forbidden" }, 403);
  if (write && (!isSameOrigin(req) || !(req.headers.get("content-type") || "").includes("application/json"))) return json({ error: "bad origin" }, 403);
  if (!allow(`tickets-${write ? "write" : "read"}:${session.uid}`, write ? 30 : 90)) return json({ error: "Too many requests. Wait a moment." }, 429);

  try {
    const ticket = new URL(req.url).searchParams.get("ticket");
    let path = ticket ? `/${ticket}` : "";
    let body;
    if (write) {
      const text = await req.text();
      if (text.length > 5000) return json({ error: "bad request" }, 400);
      body = JSON.parse(text);
      if (req.method === "POST") path += "/review";
    }
    const r = await ticketCall(guildId, session.uid, path, { method: req.method, body });
    return json(r.json ?? { error: "bot error" }, r.status);
  } catch {
    return json({ error: "Couldn't reach the bot." }, 502);
  }
}

export const GET = (req, { params }) => handle(req, params, false);
export const PATCH = (req, { params }) => handle(req, params, true);
export const POST = (req, { params }) => handle(req, params, true);
