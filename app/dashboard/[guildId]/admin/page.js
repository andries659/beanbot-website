import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import AdminNav from "../../../../components/AdminNav";
import AdminPanel from "../../../../components/AdminPanel";
import GuildTabs from "../../../../components/GuildTabs";
import { getSession } from "../../../../lib/session";
import { getAdmin, lookupGuilds } from "../../../../lib/bot";
import { isSnowflake } from "../../../../lib/ids";
import "../../../bean.css";
import "../../dashboard.css";
import "../../admin.css";

export const metadata = { title: "Admin dashboard", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function AdminOnly({ guildId }) {
  return (
    <main className="wrap db-page">
      <Link className="db-back" href={`/dashboard/${guildId}`}>← Back to my stats</Link>
      <section className="db-login">
        <div className="db-login-bean" aria-hidden="true">🛡️</div>
        <h1>Admins only</h1>
        <p className="lead">Only the server owner and members with the Administrator permission can open this page.</p>
      </section>
    </main>
  );
}

export default async function AdminPage({ params }) {
  const { guildId } = params;
  const session = await getSession().catch(() => null);
  if (!session) redirect(`/api/auth/login?next=${encodeURIComponent(`/dashboard/${guildId}/admin`)}`);
  if (!isSnowflake(guildId) || !session.guilds.includes(guildId)) notFound();

  let guild = null;
  let data = null;
  let down = false;
  try {
    [guild] = await lookupGuilds([guildId], session.uid);
    if (guild?.access?.isAdmin) data = await getAdmin(guildId, session.uid);
  } catch {
    down = true;
  }
  if (down) {
    return (
      <main className="wrap db-page">
        <Link className="db-back" href="/dashboard">← All servers</Link>
        <p className="db-alert" role="alert">Couldn't reach the bot right now. Check the <Link href="/status">status page</Link> and try again in a moment.</p>
      </main>
    );
  }
  if (!guild) notFound();
  if (!guild.access?.isAdmin || !data) return <AdminOnly guildId={guildId} />;

  return (
    <main className="wrap db-page">
      <Link className="db-back" href="/dashboard">← All servers</Link>
      <GuildTabs guildId={guildId} active="admin" isAdmin />
      <AdminNav guildId={guildId} active="settings" />
      <AdminPanel guildId={guildId} initial={{ ...data, ts: Date.now() }} />
    </main>
  );
}
