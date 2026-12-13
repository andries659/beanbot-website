"use client";
import { useState } from "react";

const RANK = { High: 0, Medium: 1, Low: 2 };
const DOT = { High: "🔴", Medium: "🟠", Low: "🟢" };

export default function BotServers({ servers }) {
  const [query, setQuery] = useState("");
  const [risk, setRisk] = useState("All");
  const q = query.trim().toLowerCase();
  const shown = servers
    .filter((s) => (risk === "All" || s.risk === risk) && [s.name, s.owner, s.id, s.ownerId].some((v) => v.toLowerCase().includes(q)))
    .sort((a, b) => RANK[a.risk] - RANK[b.risk] || a.name.localeCompare(b.name));

  return (
    <>
      <h1>The bot is in {servers.length} {servers.length === 1 ? "server" : "servers"}</h1>
      <p className="db-muted">Risk is a guess based on server and owner age, size and name. It isn't proof of intent.</p>
      <input className="sv-search" type="search" aria-label="Search servers" placeholder="Search by server, owner or ID" value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="tk-filters">
        {["All", "High", "Medium", "Low"].map((r) => (
          <button type="button" key={r} className={`panel-btn${risk === r ? "" : " ghost"}`} aria-pressed={risk === r} onClick={() => setRisk(r)}>
            {r} ({r === "All" ? servers.length : servers.filter((s) => s.risk === r).length})
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="db-muted">No servers match.</p>
      ) : (
        <ul className="panel-audit">
          {shown.map((s) => (
            <li key={s.id} className="tk-ticket">
              <p><strong>{s.name}</strong> {DOT[s.risk]} {s.risk} risk</p>
              <p>Owner: {s.owner} ({s.ownerId})</p>
              <p>{s.members} members{s.bots === null ? "" : ` (${s.members - s.bots} humans, ${s.bots} bots)`}, created {s.createdAt.slice(0, 10)}</p>
              <p className="db-muted">Server ID: {s.id}</p>
              {s.reasons.length ? <ul>{s.reasons.map((r) => <li key={r}>{r}</li>)}</ul> : <p>No warning signs found.</p>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
