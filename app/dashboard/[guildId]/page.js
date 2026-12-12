import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import GuildLive from "../../../components/GuildLive";
import GuildTabs from "../../../components/GuildTabs";
import { getSession } from "../../../lib/session";
import { getLeaderboard, getMember, lookupGuilds } from "../../../lib/bot";
import { avatarUrl, isSnowflake } from "../../../lib/ids";
import "../../bean.css";
import "../dashboard.css";

export const metadata = { title: "Server dashboard", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function GuildDashboard({ params }) {
  const { guildId } = params;
  const session = await getSession().catch(() => null);
  if (!session) redirect(`/api/auth/login?next=${encodeURIComponent(`/dashboard/${guildId}`)}`);
  if (!isSnowflake(guildId) || !session.guilds.includes(guildId)) notFound();

  let guild = null;
  let member = null;
  let board = null;
  let down = false;
  try {
    const [guilds, m, b] = await Promise.all([lookupGuilds([guildId], session.uid), getMember(guildId, session.uid), getLeaderboard(guildId, { type: "beans", limit: 10, offset: 0 })]);
    guild = guilds[0] ?? null;
    member = m;
    board = b;
  } catch {
    down = true;
  }
  if (!down && !guild) notFound();

  if (down) {
    return (
      <main className="wrap db-page">
        <Link className="db-back" href="/dashboard">← All servers</Link>
        <p className="db-alert" role="alert">Couldn't reach the bot right now. Check the <Link href="/status">status page</Link> and try again in a moment.</p>
      </main>
    );
  }

  return (
    <main className="wrap db-page">
      <Link className="db-back" href="/dashboard">← All servers</Link>
      <GuildTabs guildId={guildId} active="stats" isAdmin={Boolean(guild.access?.isAdmin)} />
      <GuildLive
        guild={{ id: guild.id, name: guild.name, iconUrl: guild.iconUrl ?? null }}
        user={{ uid: session.uid, name: session.name, avatarUrl: avatarUrl(session.uid, session.avatar, 48) }}
        initial={{ member, board, ts: Date.now() }}
      />
    </main>
  );
}
