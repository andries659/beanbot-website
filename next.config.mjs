/**
 * The dashboard (Discord login + live bot data) needs a server, so this is no longer a static export.
 * Host it on Vercel, Netlify (with the Next.js runtime), Railway, a VPS or anything that runs `next start`.
 * Pages without data (home, features, FAQ, ...) are still built as static HTML.
 */
const nextConfig = { images: { unoptimized: true } };
export default nextConfig;
