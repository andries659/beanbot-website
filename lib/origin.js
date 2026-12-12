// Works out which address the visitor is using (localhost, a LAN IP, a tunnel, the real domain) so that
// logging in works from any of them. Discord only accepts redirect addresses you've registered, so every
// address you want to use must also be added under OAuth2 -> Redirects as <address>/api/auth/callback.

const clean = (s) => s.trim().replace(/\/+$/, "");

/** Addresses this site may be served from. SITE_URLS can hold several, comma separated (SITE_URL still works). */
export function allowedOrigins() {
  return (process.env.SITE_URLS || process.env.SITE_URL || "").split(",").map(clean).filter(Boolean);
}

/** header(name) -> value | null. Works with both Request.headers.get and next/headers().get. */
export function originFrom(header, fallbackUrl) {
  const first = (v) => (v ? String(v).split(",")[0].trim() : "");
  const host = first(header("x-forwarded-host")) || first(header("host"));
  const proto = first(header("x-forwarded-proto")) || (fallbackUrl ? new URL(fallbackUrl).protocol.replace(":", "") : "http");
  const derived = host ? `${proto}://${host}` : fallbackUrl ? new URL(fallbackUrl).origin : "http://localhost:3000";

  const allowed = allowedOrigins();
  if (allowed.length === 0) return derived; // not configured: trust the address the visitor used (fine for local testing)
  if (allowed.includes(derived)) return derived; // one of your registered addresses
  return allowed[0]; // anything else falls back to the main address
}

export const originFromRequest = (req) => originFrom((n) => req.headers.get(n), req.url);

/** Cookies may only be marked Secure when the page really is https, otherwise browsers drop them. */
export const isSecure = (origin) => origin.startsWith("https://");

/** For requests that change something: the browser must say they come from this very site (blocks other websites). */
export function isSameOrigin(req) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  const here = originFromRequest(req);
  const ok = new Set([here, ...allowedOrigins()]);
  return ok.has(origin.replace(/\/$/, ""));
}
