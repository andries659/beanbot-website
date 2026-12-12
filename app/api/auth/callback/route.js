import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { exchangeCode, fetchGuildIds, fetchMe, revokeToken } from "../../../../lib/discord";
import { lookupGuilds } from "../../../../lib/bot";
import { originFromRequest, isSecure } from "../../../../lib/origin";
import { STATE_COOKIE, clearCookie, readToken, safeNext, sessionCookie, signToken } from "../../../../lib/session";

export const dynamic = "force-dynamic";

const same = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};

export async function GET(req) {
  const base = originFromRequest(req);
  const secure = isSecure(base);
  const params = new URL(req.url).searchParams;

  const fail = (reason) => {
    const res = NextResponse.redirect(new URL(`/dashboard?error=${reason}`, base));
    res.cookies.set(clearCookie(STATE_COOKIE, "/api/auth", secure));
    return res;
  };

  if (params.get("error")) return fail("denied");

  const code = params.get("code");
  const state = params.get("state");
  const saved = await readToken(req.cookies.get(STATE_COOKIE)?.value ?? "");
  // The state we stored before sending you to Discord must come back unchanged (stops forged logins).
  if (!code || !state || !saved || !same(saved.s, state)) return fail("state");

  let accessToken;
  try {
    const tokens = await exchangeCode(code, `${base}/api/auth/callback`);
    accessToken = tokens.access_token;
    const [me, guildIds] = await Promise.all([fetchMe(accessToken), fetchGuildIds(accessToken)]);
    // Servers you're in AND the bot is in.
    const shared = await lookupGuilds(guildIds);

    const token = await signToken({
      uid: me.id,
      name: me.global_name || me.username,
      avatar: me.avatar || null,
      guilds: shared.map((g) => g.id),
    });
    const res = NextResponse.redirect(new URL(safeNext(saved.next), base));
    res.cookies.set(sessionCookie(token, secure));
    res.cookies.set(clearCookie(STATE_COOKIE, "/api/auth", secure));
    return res;
  } catch {
    return fail("login");
  } finally {
    // We only needed the Discord token to read your name and server list once.
    if (accessToken) await revokeToken(accessToken);
  }
}
