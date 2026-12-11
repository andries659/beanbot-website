import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { authorizeUrl, oauthConfigured } from "../../../../lib/discord";
import { demoMode } from "../../../../lib/bot";
import { DEMO_USER } from "../../../../lib/mock-data.mjs";
import { originFromRequest, isSecure } from "../../../../lib/origin";
import { safeNext, signToken, sessionCookie, stateCookie } from "../../../../lib/session";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const base = originFromRequest(req);
  const secure = isSecure(base);
  const next = safeNext(new URL(req.url).searchParams.get("next"));

  // Local demo: skips Discord and logs you in as a fake user with fake data.
  if (demoMode()) {
    const token = await signToken({ uid: DEMO_USER.id, name: DEMO_USER.global_name, avatar: null, guilds: ["900000000000000001", "900000000000000002", "900000000000000003"] });
    const res = NextResponse.redirect(new URL(next, base));
    res.cookies.set(sessionCookie(token, secure));
    return res;
  }

  if (!oauthConfigured()) return NextResponse.redirect(new URL("/dashboard?error=config", base));

  const state = randomBytes(24).toString("hex");
  const res = NextResponse.redirect(authorizeUrl(state, `${base}/api/auth/callback`));
  res.cookies.set(stateCookie(await signToken({ s: state, next }, "10m"), secure));
  return res;
}
