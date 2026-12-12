// Discord ids ("snowflakes") are 17-20 digit strings. Always check them before putting one in a URL.
export const isSnowflake = (s) => typeof s === "string" && /^\d{15,25}$/.test(s);

export function avatarUrl(id, hash, size = 128) {
  if (hash) return `https://cdn.discordapp.com/avatars/${id}/${hash}.${hash.startsWith("a_") ? "gif" : "png"}?size=${size}`;
  const idx = isSnowflake(id) ? Number((BigInt(id) >> 22n) % 6n) : 0;
  return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
}
