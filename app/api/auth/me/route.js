import { NextResponse } from "next/server";
import { getSession } from "../../../../lib/session";
import { avatarUrl } from "../../../../lib/ids";

export const dynamic = "force-dynamic";

export async function GET() {
  let session = null;
  try {
    session = await getSession();
  } catch {
    /* missing SESSION_SECRET etc: treat as logged out */
  }
  const body = session ? { user: { id: session.uid, name: session.name, avatarUrl: avatarUrl(session.uid, session.avatar, 64) } } : { user: null };
  return NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
}
