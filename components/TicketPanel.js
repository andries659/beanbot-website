"use client";
import { useState } from "react";
import { LiveBadge } from "./LiveNumber";
import { usePolling } from "./usePolling";
import Expander from "./Expander";

const STARS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
const date = (iso) => (iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }) : "");

export default function TicketPanel({ guildId, initial }) {
  const [data, setData] = useState(initial);
  const [draft, setDraft] = useState({}); // unsaved settings
  const [base, setBase] = useState({}); // what they were when editing started
  const [filter, setFilter] = useState("open");
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const api = `/api/guild/${guildId}/admin/tickets`;

  const { status } = usePolling(async () => {
    const r = await fetch(api, { cache: "no-store" });
    if (r.status === 401 || r.status === 403) window.location.href = `/dashboard/${guildId}`;
    if (!r.ok) throw new Error(`tickets ${r.status}`);
    setData(await r.json());
  });

  async function send(url, method, body, done) {
    setBusy(true);
    setMessage(null);
    try {
      const r = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        setMessage({ kind: "error", text: j.error || "That didn't work. Nothing was saved." });
        return false;
      }
      setData((d) => ({ ...d, ...j }));
      setMessage({ kind: "ok", text: [done, ...(j.warnings ?? [])].join(" ") });
      return true;
    } catch {
      setMessage({ kind: "error", text: "Couldn't reach the website. Nothing was saved." });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const cfg = { ...data.config, ...draft };
  const set = (key, value) => {
    if (!(key in draft)) setBase((b) => ({ ...b, [key]: data.config[key] }));
    setDraft((d) => ({ ...d, [key]: value }));
  };
  const discard = () => {
    setDraft({});
    setBase({});
  };
  const save = async () => {
    if (await send(api, "PATCH", { changes: draft, expected: base }, "Ticket settings saved.")) discard();
  };

  const { counts, tickets, staff, channels = [], roles = [] } = data;
  const shown = tickets.filter((t) => (filter === "open" ? !t.closed : filter === "closed" ? t.closed : filter === "reviews" ? t.review || t.lastChange : true));

  const channelSelect = (key, type, label) => (
    <div className="panel-row">
      <div className="panel-row-text"><label htmlFor={key}>{label}</label></div>
      <div className="panel-row-control">
        <select id={key} value={cfg[key] ?? ""} onChange={(e) => set(key, e.target.value || null)}>
          <option value="">None</option>
          {cfg[key] && !channels.some((c) => c.id === cfg[key]) && <option value={cfg[key]}>Unknown channel</option>}
          {channels.filter((c) => c.type === type).map((c) => <option key={c.id} value={c.id}>#{c.name}</option>)}
        </select>
      </div>
    </div>
  );

  return (
    <>
      <section className="panel-hero">
        <div className="panel-hero-head">
          <div>
            <h1>Tickets</h1>
            <p>{data.config.locked ? "Locked. Nobody can open new tickets." : "Open. Members can DM the bot to start a ticket."}</p>
          </div>
          <LiveBadge status={status} />
        </div>
        <ul className="panel-summary">
          <li><span>Open</span><strong>{counts.open}</strong></li>
          <li><span>Unclaimed</span><strong>{counts.unclaimed}</strong></li>
          <li><span>All tickets</span><strong>{counts.total}</strong></li>
          <li><span>Reviews</span><strong>{counts.reviews}</strong></li>
        </ul>
      </section>

      {message && <p className={`tk-msg ${message.kind}`} role={message.kind === "error" ? "alert" : "status"}>{message.text}</p>}

      <section className="panel-group">
        <h2>Ticket settings</h2>
        <div className="panel-card">
          <div className="panel-row">
            <div className="panel-row-text"><label htmlFor="locked">Lock new tickets</label><p>Tickets that are already open keep working.</p></div>
            <div className="panel-row-control"><input id="locked" type="checkbox" className="tk-check" checked={cfg.locked} onChange={(e) => set("locked", e.target.checked)} /></div>
          </div>
          {cfg.locked && (
            <div className="panel-row">
              <div className="panel-row-text"><label htmlFor="reason">Lock note</label><p>Shown to people who DM the bot.</p></div>
              <div className="panel-row-control"><input id="reason" type="text" maxLength={500} value={cfg.lock_reason} onChange={(e) => set("lock_reason", e.target.value)} /></div>
            </div>
          )}
          {channelSelect("forum_channel_id", "forum", "Ticket forum")}
          {channelSelect("log_channel_id", "text", "Log channel")}
          <div className="panel-row">
            <div className="panel-row-text"><label>Ping roles</label><p>Pinged on new tickets and count as ticket staff. Up to 5.</p></div>
            <div className="panel-row-control tk-roles">
              {roles.map((r) => (
                <label key={r.id}>
                  <input type="checkbox" checked={cfg.role_ids.includes(r.id)} disabled={!cfg.role_ids.includes(r.id) && cfg.role_ids.length >= 5}
                    onChange={(e) => set("role_ids", e.target.checked ? [...cfg.role_ids, r.id] : cfg.role_ids.filter((x) => x !== r.id))} />
                  @{r.name}
                </label>
              ))}
            </div>
          </div>
        </div>
        {Object.keys(draft).length > 0 && (
          <p className="tk-actions">
            <button type="button" className="panel-btn" onClick={save} disabled={busy}>Save changes</button>
            <button type="button" className="panel-btn ghost" onClick={discard} disabled={busy}>Discard</button>
          </p>
        )}
      </section>

      <section className="panel-group">
        <h2>Tickets and reviews</h2>
        <div className="tk-filters">
          {["open", "closed", "reviews", "all"].map((f) => (
            <button type="button" key={f} className={`panel-btn${filter === f ? "" : " ghost"}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {f[0].toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
        {shown.length === 0 ? (
          <p className="db-muted">No tickets here.</p>
        ) : (
          <ul className="panel-audit">
            {shown.map((t) => <Ticket key={t.id} t={t} api={api} send={send} busy={busy} />)}
          </ul>
        )}
      </section>

      <section className="panel-group">
        <h2>Staff</h2>
        {staff.length === 0 ? (
          <p className="db-muted">Nobody has claimed a ticket yet.</p>
        ) : (
          <ul className="panel-audit">
            {staff.map((s) => (
              <li key={s.id}>
                <strong>{s.name}</strong>
                <span>{s.handled} handled, {s.open} open</span>
                <time>
                  {s.reputation === null ? "No reviews yet" : `Reputation ${s.reputation.toFixed(2)}/5, average ${s.average.toFixed(2)} from ${s.reviews}${s.reviews < 5 ? " (provisional)" : ""}`}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function Ticket({ t, api, send, busy }) {
  const [lines, setLines] = useState(null);
  const [edit, setEdit] = useState(null);

  // Loaded each time it's opened, so open tickets show the latest messages
  async function load(e) {
    if (!e.currentTarget.open) return;
    try {
      const r = await fetch(`${api}?ticket=${t.id}`, { cache: "no-store" });
      if (!r.ok) throw new Error();
      setLines((await r.json()).transcript);
    } catch {
      setLines(["Couldn't load the transcript. Close and open this again."]);
    }
  }

  async function submit(action) {
    if (action === "remove" && edit.confirm !== true) return setEdit({ ...edit, confirm: true });
    const body = { action, reason: edit.reason, stars: edit.stars, comment: edit.comment };
    if (await send(`${api}?ticket=${t.id}`, "POST", body, action === "remove" ? "Review removed." : "Review updated.")) setEdit(null);
  }

  return (
    <li className="tk-ticket">
      <p>
        <strong>#{t.number ?? t.id} {t.category}</strong> from {t.user}. {t.closed ? "Closed" : "Open"}, {t.staff ? `claimed by ${t.staff}` : "unclaimed"}.{" "}
        <a href={t.threadUrl} target="_blank" rel="noreferrer">Open in Discord</a> <small>{date(t.createdAt)}</small>
      </p>
      {t.review && (
        <p>
          <b>{t.review.stars}/5</b> {t.review.comment || "No comment"}{" "}
          {!edit && <button type="button" className="panel-link" onClick={() => setEdit({ stars: Number(t.review.stars), comment: t.review.comment, reason: "" })}>Edit or remove</button>}
        </p>
      )}
      {t.lastChange && <p className="db-muted">{t.lastChange.action === "remove" ? "Review removed" : "Review edited"} by {t.lastChange.by}: {t.lastChange.reason}</p>}
      {edit && t.review && (
        <div className="tk-edit">
          <label>Stars
            <select value={edit.stars} onChange={(e) => setEdit({ ...edit, stars: Number(e.target.value) })}>
              {STARS.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label>Comment<textarea maxLength={500} value={edit.comment} onChange={(e) => setEdit({ ...edit, comment: e.target.value })} /></label>
          <label>Reason for the change (saved to the log)<input type="text" maxLength={300} value={edit.reason} onChange={(e) => setEdit({ ...edit, reason: e.target.value })} /></label>
          <p className="tk-actions">
            <button type="button" className="panel-btn" disabled={busy || !edit.reason.trim()} onClick={() => submit("edit")}>Save review</button>
            <button type="button" className="panel-btn ghost" disabled={busy || !edit.reason.trim()} onClick={() => submit("remove")}>{edit.confirm ? "Yes, remove it" : "Remove review"}</button>
            <button type="button" className="panel-link" onClick={() => setEdit(null)}>Cancel</button>
          </p>
        </div>
      )}
      <Expander onToggle={load}>
        <summary>Transcript</summary>
        <pre>{lines ? lines.join("\n") || "(empty)" : "Loading…"}</pre>
      </Expander>
    </li>
  );
}
