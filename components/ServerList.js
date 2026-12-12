"use client";
import Link from "next/link";
import { useState } from "react";
import { Flash, LiveBadge, LiveNumber } from "./LiveNumber";
import { usePolling } from "./usePolling";

/** The "pick a server" cards, refreshing themselves so beans and levels stay current. */
export default function ServerList({ initial }) {
  const [servers, setServers] = useState(initial);

  const { status } = usePolling(async () => {
    const r = await fetch("/api/dashboard/live", { credentials: "same-origin", cache: "no-store" });
    if (r.status === 401) {
      window.location.href = "/dashboard";
      return;
    }
    if (!r.ok) throw new Error(`live ${r.status}`);
    const j = await r.json();
    setServers(j.servers);
  });

  return (
    <>
      <p className="db-live-row"><LiveBadge status={status} /></p>
      <ul className="db-servers">
        {servers.map((g, i) => (
          <li key={g.id} style={{ "--i": i }} className="db-card">
            {g.isAdmin && (
              <Link className="db-admin-chip" href={`/dashboard/${g.id}/admin`} title="Open the admin dashboard for this server">🛠️ Admin</Link>
            )}
            <Link className="db-server" href={`/dashboard/${g.id}`}>
              {g.iconUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="db-icon" src={g.iconUrl} alt="" width="52" height="52" />
              ) : (
                <span className="db-icon db-icon-fallback" aria-hidden="true">{g.name.slice(0, 1).toUpperCase()}</span>
              )}
              <span className="db-server-name">{g.name}</span>
              {g.member ? (
                <dl className="db-mini">
                  <div><dt>Beans</dt><dd><LiveNumber value={g.member.beans} animateFirst={false} /></dd></div>
                  <div><dt>Level</dt><dd><Flash value={g.member.level}>{g.member.level}</Flash></dd></div>
                  <div><dt>Rank</dt><dd><Flash value={g.member.rank ?? 0}>{g.member.rank ? `#${g.member.rank}` : "—"}</Flash></dd></div>
                </dl>
              ) : (
                <span className="db-muted db-mini-empty">You haven't played here yet</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
