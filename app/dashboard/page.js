import Link from "next/link";
import { headers } from "next/headers";
import { getSession } from "../../lib/session";
import { getAllServers, getMember, lookupGuilds } from "../../lib/bot";
import ServerList from "../../components/ServerList";
import { avatarUrl } from "../../lib/ids";
import { originFrom } from "../../lib/origin";
import "../bean.css";
import "./dashboard.css";

export const metadata = { title: "Dashboard", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const ERRORS = {
  denied: "You cancelled the login. No problem, you can try again any time.",
  state: "That login link expired or wasn't valid. Please try again.",
  login: "Something went wrong while talking to Discord. Please try again.",
  config: "Logging in isn't set up on this site yet.",
};

function LoginPrompt({ error }) {
  // Handy while setting up: shows the exact address Discord must have under OAuth2 -> Redirects.
  const showHint = process.env.NODE_ENV !== "production" || process.env.DASHBOARD_DEBUG === "1";
  const redirect = showHint ? `${originFrom((n) => headers().get(n))}/api/auth/callback` : null;
  return (
    <main className="wrap db-page">
      <section className="db-login">
        <div className="db-login-bean" aria-hidden="true"><i className="bn" /></div>
        <h1>Your beans, online</h1>
        <p className="lead">Log in with Discord to see your beans, level, inventory and the leaderboards for every server you share with the bot.</p>
        {error && ERRORS[error] && <p className="db-alert" role="alert">{ERRORS[error]}</p>}
        <a className="btn gold" href="/api/auth/login?next=/dashboard">Log in with Discord</a>
        {redirect && (
          <p className="db-hint">
            Setup tip: add <code>{redirect}</code> under OAuth2 → Redirects in the Discord developer portal. Every address you open this site from needs its own entry.
          </p>
        )}
        <ul className="db-trust">
          <li><strong>What we ask Discord for:</strong> your name and avatar, and the list of servers you're in. Nothing else.</li>
          <li><strong>What we do with it:</strong> match that list against the servers the bot is in, then discard the Discord login token straight away.</li>
          <li><strong>Staying logged in:</strong> a cookie keeps you logged in for 7 days. Log out any time to remove it.</li>
        </ul>
      </section>
    </main>
  );
}

export default async function Dashboard({ searchParams }) {
  let session = null;
  try {
    session = await getSession();
  } catch {
    return <LoginPrompt error="config" />;
  }
  if (!session) return <LoginPrompt error={searchParams?.error} />;

  let guilds = [];
  let profiles = [];
  let down = false;
  try {
    guilds = await lookupGuilds(session.guilds, session.uid);
    profiles = await Promise.all(guilds.map((g) => getMember(g.id, session.uid).catch(() => null)));
  } catch {
    down = true;
  }
  const isBotOwner = await getAllServers(session.uid).then((r) => r.status === 200).catch(() => false);
  const servers = guilds.map((g, i) => ({
    id: g.id,
    name: g.name,
    iconUrl: g.iconUrl ?? null,
    isAdmin: Boolean(g.access?.isAdmin),
    member: profiles[i] ? { beans: profiles[i].beans, level: profiles[i].level, rank: profiles[i].ranks?.beans ?? null } : null,
  }));

  return (
    <main className="wrap db-page">
      <header className="db-top">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="db-me" src={avatarUrl(session.uid, session.avatar, 128)} alt="" width="64" height="64" />
        <div>
          <h1>Hey, {session.name}</h1>
          <p className="db-muted">Pick a server to see your beans, items and rank.</p>
        </div>
        <form method="post" action="/api/auth/logout">
          <button type="submit" className="db-logout">Log out</button>
        </form>
      </header>

      {isBotOwner && (
        <p><Link className="btn" href="/dashboard/servers">All bot servers and risk ratings</Link></p>
      )}

      {down && (
        <p className="db-alert" role="alert">
          Couldn't reach the bot right now. Check the <Link href="/status">status page</Link> and try again in a moment.
        </p>
      )}

      {!down && guilds.length === 0 && (
        <section className="db-empty">
          <h2>No shared servers yet</h2>
          <p>We couldn't find a server that you and the bot are both in. Add the bot to a server, or join one that already has it, then log in again to refresh this list.</p>
        </section>
      )}

      {guilds.length > 0 && <ServerList initial={servers} />}
    </main>
  );
}
