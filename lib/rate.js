// Tiny in-memory rate limiter so one browser can't hammer the bot API. Best effort: each server instance counts on its own.
const hits = new Map();

export function allow(key, max = 90, windowMs = 60_000) {
  const now = Date.now();
  const h = hits.get(key);
  if (!h || now > h.reset) {
    hits.set(key, { count: 1, reset: now + windowMs });
    if (hits.size > 5000) for (const [k, v] of hits) if (now > v.reset) hits.delete(k);
    return true;
  }
  h.count += 1;
  return h.count <= max;
}
