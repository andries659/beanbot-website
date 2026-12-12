"use client";
import { useRef, useState } from "react";
import Emoji from "./Emoji";
import Cooldowns from "./Cooldowns";
import Leaderboard, { PAGE } from "./Leaderboard";
import { Flash, LiveBadge, LiveNumber } from "./LiveNumber";
import { usePolling } from "./usePolling";
import { avatarUrl } from "../lib/ids";
import { num } from "../lib/format";

const rank = (n) => (n ? `#${n}` : "—");
const ofRanked = (n) => (n ? `of ${num(n)} ranked` : "Not ranked yet");
const pretty = (s) => String(s).replace(/_/g, " ");

/** Everything on a server's dashboard page. Starts with what the server fetched, then keeps itself up to date. */
export default function GuildLive({ guild, user, initial }) {
  const [member, setMember] = useState(initial.member);
  const [boards, setBoards] = useState({ beans: initial.board });
  const [serverNow, setServerNow] = useState(initial.ts);
  const [tab, setTab] = useState("beans");
  const [limits, setLimits] = useState({ beans: PAGE, xp: PAGE, season: PAGE });
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  const view = useRef({ tab: "beans", limits });
  view.current = { tab, limits };

  async function pull() {
    const { tab: t, limits: l } = view.current;
    const r = await fetch(`/api/guild/${guild.id}/live?type=${t}&limit=${l[t]}`, { credentials: "same-origin", cache: "no-store" });
    if (r.status === 401) {
      window.location.href = `/api/auth/login?next=${encodeURIComponent(`/dashboard/${guild.id}`)}`;
      return;
    }
    if (!r.ok) throw new Error(`live ${r.status}`);
    const j = await r.json();
    setMember(j.member);
    setServerNow(j.ts);
    setFailed(false);
    // ignore a late answer for a tab you've already left (it will still be saved for that tab)
    setBoards((b) => ({ ...b, [t]: j.board }));
  }

  const { status, refresh } = usePolling(pull);

  const pickTab = (id) => {
    setTab(id);
    view.current = { ...view.current, tab: id };
    if (!boards[id]) {
      setLoading(true);
      refresh().finally(() => setLoading(false));
    }
  };
  const more = () => {
    const next = Math.min(50, (limits[tab] || PAGE) + PAGE);
    const nl = { ...limits, [tab]: next };
    setLimits(nl);
    view.current = { ...view.current, limits: nl };
    setLoading(true);
    refresh().finally(() => setLoading(false));
  };

  const name = guild.name;
  const pct = member ? Math.max(0, Math.min(100, ((member.xp - member.xpForLevel) / Math.max(1, member.xpForNext - member.xpForLevel)) * 100)) : 0;

  return (
    <>
      <section className="db-hero">
        <div className="db-hero-head">
          {guild.iconUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="db-icon" src={guild.iconUrl} alt="" width="56" height="56" />
          ) : (
            <span className="db-icon db-icon-fallback" aria-hidden="true">{name.slice(0, 1).toUpperCase()}</span>
          )}
          <div>
            <h1>{name}</h1>
            <p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={user.avatarUrl} alt="" width="22" height="22" /> {user.name}
            </p>
          </div>
          <LiveBadge status={status} />
        </div>

        {member ? (
          <>
            <p className="db-bean-label">Your beans</p>
            <p className="db-beans"><span aria-hidden="true">🫘</span> <LiveNumber value={member.beans} ms={900} /></p>
            <div className="db-level">
              <div className="db-level-top">
                <strong>Level <Flash value={member.level}>{member.level}</Flash></strong>
                <span>{num(member.xp - member.xpForLevel)} / {num(member.xpForNext - member.xpForLevel)} XP to level {member.level + 1}</span>
              </div>
              <div className="db-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label="Progress to next level">
                <span style={{ "--p": `${pct}%`, width: `${pct}%` }} />
              </div>
            </div>
          </>
        ) : (
          <div className="db-newbie">
            <p><strong>You haven't played in this server yet.</strong></p>
            <p>Run <code>/tutorial</code> in {name} to get started. It gives you 50 free beans.</p>
          </div>
        )}
      </section>

      {member && (
        <>
          <ul className="db-stats">
            <li><span>Bean rank</span><strong><Flash value={member.ranks?.beans ?? 0}>{rank(member.ranks?.beans)}</Flash></strong><small>{ofRanked(member.ranked?.beans)}</small></li>
            <li><span>XP rank</span><strong><Flash value={member.ranks?.xp ?? 0}>{rank(member.ranks?.xp)}</Flash></strong><small>{ofRanked(member.ranked?.xp)}</small></li>
            <li><span>Season score</span><strong><LiveNumber value={member.seasonScore} animateFirst={false} /></strong><small>{member.ranks?.season ? `#${member.ranks.season} this season` : "Not ranked yet"}</small></li>
            <li><span>Daily streak</span><strong>🔥 <Flash value={member.streak}>{member.streak}</Flash></strong><small>{member.streak === 1 ? "day" : "days"} in a row</small></li>
          </ul>

          {member.cooldowns && (
            <section className="db-section">
              <h2>Cooldowns</h2>
              <Cooldowns cooldowns={member.cooldowns} serverNow={serverNow} />
            </section>
          )}

          <section className="db-section">
            <h2>Inventory</h2>
            {member.inventory?.length ? (
              <ul className="db-items">
                {member.inventory.map((it) => (
                  <li key={it.id}>
                    <span className="db-item-ic" aria-hidden="true"><Emoji text={it.emoji || "🎁"} /></span>
                    <div>
                      <strong>{it.name}</strong>
                      {it.note && <em className="db-note">{it.note}</em>}
                      {it.description && <p>{it.description}</p>}
                    </div>
                    <span className="db-qty" aria-label={`Quantity ${it.quantity}`}>×<Flash value={it.quantity}>{it.quantity}</Flash></span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="db-muted">Nothing in your inventory yet. Browse the shop with <code>/shop</code>.</p>
            )}
          </section>
        </>
      )}

      {member?.anagrams && (
        <section className="db-section">
          <h2>Anagrams</h2>
          <ul className="db-stats db-stats-sm">
            <li><span>Games played</span><strong><LiveNumber value={member.anagrams.gamesPlayed} animateFirst={false} /></strong></li>
            <li><span>Win rate</span><strong>{member.anagrams.gamesPlayed ? Math.round((member.anagrams.gamesWon / member.anagrams.gamesPlayed) * 100) : 0}%</strong><small>{num(member.anagrams.gamesWon)} won</small></li>
            <li><span>Best streak</span><strong>🔥 {num(member.anagrams.bestStreak)}</strong><small>current {num(member.anagrams.streak)}</small></li>
            <li><span>Fastest solve</span><strong>{member.anagrams.fastestSolve != null ? `${member.anagrams.fastestSolve}s` : "—"}</strong></li>
            <li><span>Beans earned</span><strong>🫘 {num(member.anagrams.beansEarned)}</strong><small>{num(member.anagrams.xpEarned)} XP</small></li>
          </ul>
        </section>
      )}

      {member && (member.collectibles?.length > 0 || Object.keys(member.gags ?? {}).length > 0) && (
        <section className="db-section">
          <h2>Collection</h2>
          {member.collectibles?.length > 0 && (
            <>
              <h3 className="db-sub">Collectibles <span>{member.collectibles.length}</span></h3>
              <ul className="db-chips">
                {member.collectibles.map((c) => <li key={c}>{pretty(c)}</li>)}
              </ul>
            </>
          )}
          {Object.keys(member.gags ?? {}).length > 0 && (
            <>
              <h3 className="db-sub">Gags</h3>
              <ul className="db-chips">
                {Object.entries(member.gags).map(([k, v]) => <li key={k}>{pretty(k)} <b>×{v}</b></li>)}
              </ul>
            </>
          )}
        </section>
      )}

      <section className="db-section">
        <h2>Leaderboards</h2>
        <Leaderboard
          tab={tab}
          onTab={pickTab}
          boards={boards}
          ranks={member?.ranks}
          ranked={member?.ranked}
          uid={user.uid}
          failed={failed || status === "offline"}
          loading={loading}
          onMore={more}
        />
      </section>
    </>
  );
}

