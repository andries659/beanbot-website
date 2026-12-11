import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

export const SESSION_COOKIE = "bb_session";
export const STATE_COOKIE = "bb_oauth";
const WEEK = 60 * 60 * 24 * 7;

function key() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET must be set to a random string of at least 32 characters.");
  return new TextEncoder().encode(s);
}

export async function signToken(payload, expiresIn = "7d") {
  return new SignJWT(payload).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(expiresIn).sign(key());
}

export async function readToken(token) {
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    return payload;
  } catch {
    return null;
  }
}

/** The logged-in user, or null. Only ever call this on the server. */
export async function getSession() {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const p = await readToken(token);
  if (!p || typeof p.uid !== "string") return null;
  return { uid: p.uid, name: String(p.name || "Bean"), avatar: p.avatar || null, guilds: Array.isArray(p.guilds) ? p.guilds : [] };
}

// `secure` must match the address the visitor is on: Secure cookies are dropped over plain http (e.g. a LAN address).
export const sessionCookie = (value, secure) => ({ name: SESSION_COOKIE, value, httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: WEEK });
export const stateCookie = (value, secure) => ({ name: STATE_COOKIE, value, httpOnly: true, secure, sameSite: "lax", path: "/api/auth", maxAge: 600 });
export const clearCookie = (name, path = "/", secure = false) => ({ name, value: "", httpOnly: true, secure, sameSite: "lax", path, maxAge: 0 });

/** Only allow redirects to paths on this site. */
export function safeNext(value, fallback = "/dashboard") {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  return value;
}
