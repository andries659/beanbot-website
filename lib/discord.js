// Discord OAuth2 helpers (server only). Scopes: identify (name + avatar) and guilds (server list).
const api = () => process.env.DISCORD_API_BASE || "https://discord.com/api/v10";

async function dj(url, init = {}) {
  const res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`Discord responded with ${res.status}`);
  return res.json();
}

export const oauthConfigured = () => Boolean(process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET);

export function authorizeUrl(state, redirectUri) {
  const u = new URL(process.env.DISCORD_AUTHORIZE_URL || "https://discord.com/oauth2/authorize");
  u.search = new URLSearchParams({
    client_id: process.env.DISCORD_CLIENT_ID,
    response_type: "code",
    redirect_uri: redirectUri,
    scope: "identify guilds",
    state,
    prompt: "none",
  }).toString();
  return u.toString();
}

export function exchangeCode(code, redirectUri) {
  return dj(`${api()}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID,
      client_secret: process.env.DISCORD_CLIENT_SECRET,
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
    }),
  });
}

export const fetchMe = (token) => dj(`${api()}/users/@me`, { headers: { Authorization: `Bearer ${token}` } });

/** Ids of every server the user is in (Discord pages these 200 at a time). */
export async function fetchGuildIds(token) {
  const ids = [];
  let after = "";
  for (let page = 0; page < 5; page++) {
    const batch = await dj(`${api()}/users/@me/guilds?limit=200${after ? `&after=${after}` : ""}`, { headers: { Authorization: `Bearer ${token}` } });
    ids.push(...batch.map((g) => g.id));
    if (batch.length < 200) break;
    after = batch[batch.length - 1].id;
  }
  return ids;
}

/** We only need the token once, so hand it back to Discord straight away. */
export async function revokeToken(token) {
  try {
    await fetch(`${api()}/oauth2/token/revoke`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: process.env.DISCORD_CLIENT_ID, client_secret: process.env.DISCORD_CLIENT_SECRET, token }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    /* best effort */
  }
}
