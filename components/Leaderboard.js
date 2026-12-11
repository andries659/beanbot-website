"use client";
import { useEffect, useRef, useState } from "react";
import { avatarUrl } from "../lib/ids";
import { num, prettyDate } from "../lib/format";

export const TABS = [
  { id: "beans", label: "Beans", emoji: "🫘", unit: "beans" },
  { id: "xp", label: "XP", emoji: "⭐", unit: "XP" },
  { id: "season", label: "Season", emoji: "🏆", unit: "points" },
];
const MEDALS = ["🥇", "🥈", "🥉"];
export const PAGE = 10;

// Controlled by GuildLive, which owns the data and refreshes it. This component just draws it and
// highlights anyone whose score or position changed since the last refresh.
export default function Leaderboard({ tab, onTab, boards, ranks, ranked, uid, failed, loading, onMore }) {
  const t = TABS.find((x) => x.id === tab);
  const cur = boards[tab];
  const entries = cur?.entries ?? [];
  const podium = entries.slice(0, 3);
  const rest = entries.slice(3);
  const mine = ranks?.[tab];

  // who moved / scored since the last update (kept for a few seconds)
  const prev = useRef({});
  const [changes, setChanges] = useState({});
  useEffect(() => {
    const before = prev.current[tab];
    const now = Object.fromEntries(entries.map((e) => [e.userId, { rank: e.rank, value: e.value }]));
    prev.current[tab] = now;
    if (!before) return undefined;
    const next = {};
    for (const [id, n] of Object.entries(now)) {
      const b = before[id];
      if (!b) continue;
      if (n.value !== b.value || n.rank !== b.rank) next[id] = { dir: n.rank < b.rank || (n.rank === b.rank && n.value > b.value) ? "up" : "down", moved: b.rank - n.rank };
    }
    if (Object.keys(next).length === 0) return undefined;
    setChanges(next);
    const timer = setTimeout(() => setChanges({}), 3500);
    return () => clearTimeout(timer);
  }, [entries, tab]);

  const mark = (e) => changes[e.userId];
  const arrow = (c) => (c && c.moved ? <span className={`db-moved ${c.moved > 0 ? "up" : "down"}`}>{c.moved > 0 ? "▲" : "▼"}{Math.abs(c.moved)}</span> : null);

  return (
    <div className="db-lb">
      <div className="db-tabs" role="tablist" aria-label="Leaderboard">
        {TABS.map((x) => (
          <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} className="db-tab" onClick={() => onTab(x.id)}>
            <span aria-hidden="true">{x.emoji}</span> {x.label}
          </button>
        ))}
      </div>

      <p className="db-lb-note" aria-live="off">
        {mine ? <>You're ranked <strong>#{mine}</strong>{ranked?.[tab] ? <> of {num(ranked[tab])}</> : null}. </> : cur ? <>You're not ranked here yet. </> : null}
        {tab === "season" && cur?.seasonEndsAt ? <>This season ends on {prettyDate(cur.seasonEndsAt)}.</> : null}
      </p>

      {!cur && !failed && <p className="db-muted">Loading…</p>}
      {failed && !cur && <p className="db-muted">Couldn't load this leaderboard. It will keep trying.</p>}

      {cur && entries.length === 0 && (
        <p className="db-muted db-lb-empty">{tab === "season" ? "Nobody has scored this season yet. Be the first!" : "Nobody is ranked here yet."}</p>
      )}

      {podium.length > 0 && (
        <ol className="db-podium" key={tab}>
          {podium.map((e, i) => (
            <li key={e.userId} className={`p${i + 1}${e.userId === uid ? " me" : ""}${mark(e) ? ` hot ${mark(e).dir}` : ""}`}>
              <span className="db-medal" aria-hidden="true">{MEDALS[i]}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={e.avatarUrl || avatarUrl(e.userId, null, 96)} alt="" width="52" height="52" />
              <strong className="db-pname">{e.name}</strong>
              {e.userId === uid && <span className="db-you">You</span>}
              <span className="db-pval">{num(e.value)} <small>{t.unit}</small></span>
              <span className="db-step" aria-hidden="true">{e.rank}</span>
            </li>
          ))}
        </ol>
      )}

      {rest.length > 0 && (
        <ol className="db-rows" start={4} key={`${tab}-rows`}>
          {rest.map((e) => (
            <li key={e.userId} className={`${e.userId === uid ? "me" : ""}${mark(e) ? ` hot ${mark(e).dir}` : ""}`.trim() || undefined}>
              <span className="db-rank">#{e.rank}{arrow(mark(e))}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={e.avatarUrl || avatarUrl(e.userId, null, 64)} alt="" width="36" height="36" loading="lazy" />
              <span className="db-lb-name">
                <span className="db-lb-text">{e.name}</span>
                {e.userId === uid && <span className="db-you">You</span>}
              </span>
              <span className="db-val">{num(e.value)} <small>{t.unit}</small></span>
            </li>
          ))}
        </ol>
      )}

      {cur && entries.length < cur.total && entries.length < 50 && (
        <button type="button" className="db-more" disabled={loading} onClick={onMore}>
          {loading ? "Loading…" : "Show more"}
        </button>
      )}
    </div>
  );
}
