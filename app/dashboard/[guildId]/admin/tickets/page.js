import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import AdminNav from "../../../../../components/AdminNav";
import GuildTabs from "../../../../../components/GuildTabs";
import TicketPanel from "../../../../../components/TicketPanel";
import { getSession } from "../../../../../lib/session";
import { lookupGuilds, ticketCall } from "../../../../../lib/bot";
import { isSnowflake } from "../../../../../lib/ids";
import "../../../../bean.css";
import "../../../dashboard.css";
import "../../../admin.css";

export const metadata = { title: "Tickets", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function TicketsPage({ params }) {
  const { guildId } = params;
  const session = await getSession().catch(() => null);
  if (!session) redirect(`/api/auth/login?next=${encodeURIComponent(`/dashboard/${guildId}/admin/tickets`)}`);
  if (!isSnowflake(guildId) || !session.guilds.includes(guildId)) notFound();

  let guild = null;
  let res = null;
  try {
    [guild] = await lookupGuilds([guildId], session.uid);
    if (guild?.access?.isAdmin) res = await ticketCall(guildId, session.uid);
  } catch {
    res = { status: 502 };
  }
  if (guild && !guild.access?.isAdmin) redirect(`/dashboard/${guildId}/admin`);

  return (
    <main className="wrap db-page">
      <Link className="db-back" href="/dashboard">← All servers</Link>
      <GuildTabs guildId={guildId} active="admin" isAdmin />
      <AdminNav guildId={guildId} active="tickets" />
      {res?.status === 200 ? (
        <TicketPanel guildId={guildId} initial={res.json} />
      ) : (
        <p className="db-alert" role="alert">
          {res?.status === 503 ? "The ticket system isn't loaded on the bot." : "Couldn't load tickets from the bot. Make sure it's online and has tickets_api.py, then reload."}
        </p>
      )}
    </main>
  );
}
