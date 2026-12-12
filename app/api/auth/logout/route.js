import { NextResponse } from "next/server";
import { originFromRequest, isSecure } from "../../../../lib/origin";
import { SESSION_COOKIE, clearCookie } from "../../../../lib/session";

export const dynamic = "force-dynamic";

// POST only, so another website can't log you out with a plain link.
export async function POST(req) {
  const base = originFromRequest(req);
  const res = NextResponse.redirect(new URL("/", base), 303);
  res.cookies.set(clearCookie(SESSION_COOKIE, "/", isSecure(base)));
  return res;
}
