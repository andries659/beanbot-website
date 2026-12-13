import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import BotServers from "../../../components/BotServers";
import { getSession } from "../../../lib/session";
import { getAllServers } from "../../../lib/bot";
import "../../bean.css";
import "../dashboard.css";
import "../admin.css";

export const metadata = { title: "All servers", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

// Bot owner only. The bot decides who that is; everyone else gets a 404.
export default async function ServersPage() {
  const session = await getSession().catch(() => null);
  if (!session) redirect("/api/auth/login?next=/dashboard/servers");

  const res = await getAllServers(session.uid).catch(() => ({ status: 502 }));
  if (res.status === 403) notFound();

  return (
    <main className="wrap db-page">
      <Link className="db-back" href="/dashboard">← Back to dashboard</Link>
      {res.status === 200 ? (
        <BotServers servers={res.json.servers} />
      ) : (
        <p className="db-alert" role="alert">{res.json?.error ?? "Couldn't load the server list. Check the bot is online and has servers_api.py."}</p>
      )}
    </main>
  );
}
