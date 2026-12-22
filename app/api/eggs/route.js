import { NextResponse } from "next/server";
import { getSession } from "../../../lib/session";
import { eggsCall } from "../../../lib/bot";
import { isSameOrigin } from "../../../lib/origin";
import { allow } from "../../../lib/rate";

export const dynamic = "force-dynamic";
const json = (body, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

async function handle(req, egg) {
  const session = await getSession().catch(() => null);
  if (!session) return json({ error: "login" }, 401);
  if (!allow(`eggs:${session.uid}`, 30)) return json({ error: "slow down" }, 429);
  try {
    const r = await eggsCall(session.uid, egg);
    return json(r.json ?? { error: "bot error" }, r.status);
  } catch {
    return json({ error: "Couldn't reach the bot." }, 502);
  }
}

export const GET = (req) => handle(req);
export async function POST(req) {
  if (!isSameOrigin(req)) return json({ error: "bad origin" }, 403);
  const body = await req.json().catch(() => null);
  return typeof body?.egg === "string" ? handle(req, body.egg) : json({ error: "bad request" }, 400);
}
