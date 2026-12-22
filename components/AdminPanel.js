"use client";
import { useRef, useState } from "react";
import Emoji from "./Emoji";
import { LiveBadge, LiveNumber } from "./LiveNumber";
import { usePolling } from "./usePolling";
import { formatValue, same, validateDraft } from "../lib/settings.mjs";
import { avatarUrl } from "../lib/ids";
import { num, prettyDate, stamp } from "../lib/format";

const ICON = { text: "#", announcement: "📢", voice: "🔊", stage: "🎙️", forum: "🗂️" };
const chLabel = (c) => `${ICON[c.type] ?? "#"} ${c.name}`;

// ---------- controls ----------
function NumberControl({ spec, value, onChange, id, invalid }) {
  const pct = spec.kind === "chance";
  const shown = value === "" || value === null || value === undefined ? "" : pct ? Math.round(Number(value) * 10000) / 100 : value;
  const lo = pct ? spec.min * 100 : spec.min;
  const hi = pct ? spec.max * 100 : spec.max;
  const step = pct ? (spec.step ?? 0.005) * 100 : spec.step ?? 1;
  const set = (raw) => onChange(raw === "" ? "" : pct ? Number(raw) / 100 : Number(raw));
  const slider = pct || spec.kind === "float" || (spec.max !== undefined && spec.max - (spec.min ?? 0) <= 100);
  const numeric = Number(shown);
  return (
    <div className="panel-number">
      {slider && (
        <input type="range" aria-label={`${spec.label} slider`} min={lo} max={hi} step={step} value={Number.isFinite(numeric) && shown !== "" ? numeric : lo} onChange={(e) => set(e.target.value)} />
      )}
      <span className="panel-input-wrap">
        <input id={id} type="number" inputMode="decimal" min={lo} max={hi} step={step} value={shown} aria-invalid={invalid || undefined} onChange={(e) => set(e.target.value)} />
        {(pct || spec.unit) && <span className="panel-unit">{pct ? "%" : spec.unit}</span>}
      </span>
    </div>
  );
}

function allowed(spec, channels) {
  return channels.filter((c) => (spec.channelTypes ?? []).includes(c.type));
}

function ChannelOptions({ list }) {
  const groups = new Map();
  for (const c of list) {
    const k = c.category ?? "Other";
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(c);
  }
  return [...groups.entries()].map(([cat, cs]) => (
    <optgroup key={cat} label={cat}>
      {cs.map((c) => <option key={c.id} value={c.id}>{chLabel(c)}</option>)}
    </optgroup>
  ));
}

function ChannelControl({ spec, value, onChange, channels, id }) {
  const list = allowed(spec, channels);
  const known = value && list.some((c) => c.id === String(value));
  return (
    <select id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">— None —</option>
      {value && !known && <option value={String(value)}>Unknown channel ({String(value).slice(-4)})</option>}
      <ChannelOptions list={list} />
    </select>
  );
}

function ChannelsControl({ spec, value, onChange, channels, id }) {
  const list = allowed(spec, channels);
  const chosen = (value ?? []).map(String);
  const free = list.filter((c) => !chosen.includes(c.id));
  return (
    <div className="panel-multi">
      <ul className="panel-chips">
        {chosen.length === 0 && <li className="panel-none">None selected</li>}
        {chosen.map((cid) => {
          const c = channels.find((x) => x.id === cid);
          return (
            <li key={cid} className={c ? undefined : "missing"}>
              <span>{c ? chLabel(c) : `Unknown channel (${cid.slice(-4)})`}</span>
              <button type="button" aria-label={`Remove ${c ? c.name : "unknown channel"}`} onClick={() => onChange(chosen.filter((x) => x !== cid))}>×</button>
            </li>
          );
        })}
      </ul>
      <select id={id} value="" onChange={(e) => e.target.value && onChange([...chosen, e.target.value])} disabled={free.length === 0} aria-label={`Add to ${spec.label}`}>
        <option value="">{free.length ? "+ Add a channel…" : "No more channels to add"}</option>
        <ChannelOptions list={free} />
      </select>
    </div>
  );
}

function RoleControl({ value, onChange, roles, id }) {
  const known = value && roles.some((r) => r.id === String(value));
  return (
    <select id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
      <option value="">— No role —</option>
      {value && !known && <option value={String(value)}>Unknown role ({String(value).slice(-4)})</option>}
      {roles.map((r) => <option key={r.id} value={r.id}>@{r.name}</option>)}
    </select>
  );
}

// Several roles or forum tags, shown as removable chips.
function ListControl({ spec, value, onChange, options, id }) {
  const noun = spec.kind === "roles" ? "role" : "tag";
  const name = (o) => (spec.kind === "roles" ? `@${o.name}` : `${o.name} (#${o.forum})`);
  const chosen = (value ?? []).map(String);
  const free = options.filter((o) => !chosen.includes(o.id));
  return (
    <div className="panel-multi">
      <ul className="panel-chips">
        {chosen.length === 0 && <li className="panel-none">None selected</li>}
        {chosen.map((cid) => {
          const o = options.find((x) => x.id === cid);
          const text = o ? name(o) : `Unknown ${noun} (${cid.slice(-4)})`;
          return (
            <li key={cid} className={o ? undefined : "missing"}>
              <span>{text}</span>
              <button type="button" aria-label={`Remove ${text}`} onClick={() => onChange(chosen.filter((x) => x !== cid))}>×</button>
            </li>
          );
        })}
      </ul>
      <select id={id} value="" onChange={(e) => e.target.value && onChange([...chosen, e.target.value])} disabled={free.length === 0} aria-label={`Add to ${spec.label}`}>
        <option value="">{free.length ? `+ Add a ${noun}…` : `No more ${noun}s to add`}</option>
        {free.map((o) => <option key={o.id} value={o.id}>{name(o)}</option>)}
      </select>
    </div>
  );
}

function Control({ spec, ctx, ...p }) {
  if (spec.kind === "roles" || spec.kind === "tags") return <ListControl spec={spec} options={ctx[spec.kind] ?? []} {...p} />;
  if (spec.kind === "channel") return <ChannelControl spec={spec} channels={ctx.channels} {...p} />;
  if (spec.kind === "channels") return <ChannelsControl spec={spec} channels={ctx.channels} {...p} />;
  if (spec.kind === "role") return <RoleControl roles={ctx.roles} {...p} />;
  return <NumberControl spec={spec} {...p} />;
}

// ---------- one setting ----------
function SettingRow({ spec, ctx, serverEntry, draft, conflict, error, onChange, onReset }) {
  const dirty = draft !== undefined;
  const value = dirty ? draft : serverEntry.value;
  const id = `set-${spec.key}`;
  const atDefault = same(spec, value, serverEntry.default);
  return (
    <div className={`panel-row${dirty ? " dirty" : ""}${conflict !== undefined ? " conflict" : ""}${error ? " bad" : ""}`}>
      <div className="panel-row-text">
        <label htmlFor={id}>{spec.label}</label>
        {spec.help && <p>{spec.help}</p>}
        <p className="panel-meta">
          Default: {formatValue(spec, serverEntry.default, ctx)}
          {!atDefault && <button type="button" className="panel-link" onClick={onReset}>Reset</button>}
          {dirty && <span className="panel-tag">Edited</span>}
        </p>
      </div>
      <div className="panel-row-control">
        <Control spec={spec} ctx={ctx} id={id} value={value} onChange={onChange} invalid={Boolean(error)} />
        {error && <p className="panel-error" role="alert">{error}</p>}
        {conflict !== undefined && !error && (
          <p className="panel-warn" role="status">Changed elsewhere to <strong>{formatValue(spec, conflict, ctx)}</strong>. Saving will overwrite it.</p>
        )}
      </div>
    </div>
  );
}

// ---------- the page ----------
export default function AdminPanel({ guildId, initial }) {
  const { schema, channels, roles, tags = [], shop, history } = initial;
  const ctx = { channels, roles, tags };
  const specs = Object.fromEntries(schema.map((s) => [s.key, s]));
  const groups = [...new Set(schema.map((s) => s.group))];

  const [server, setServer] = useState(initial.values);
  const [audit, setAudit] = useState(initial.audit);
  const [summary, setSummary] = useState(initial.summary);
  const [draft, setDraft] = useState({});
  const [conflicts, setConflicts] = useState({});
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const base = useRef({}); // what the server had when each edit started (sent as "expected")
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const toastTimer = useRef(0);

  const say = (kind, text) => {
    clearTimeout(toastTimer.current);
    setToast({ kind, text });
    toastTimer.current = setTimeout(() => setToast(null), 6000);
  };

  const edit = (key, value) => {
    const spec = specs[key];
    setErrors((e) => {
      if (!(key in e)) return e;
      const { [key]: _gone, ...rest } = e;
      return rest;
    });
    setDraft((d) => {
      const n = { ...d };
      if (same(spec, value, server[key].value)) {
        delete n[key];
        delete base.current[key];
      } else {
        if (!(key in base.current)) base.current[key] = server[key].value;
        n[key] = value;
      }
      return n;
    });
  };

  // Keep in step with the bot (commands used in Discord, other admins) without throwing away unsaved edits.
  const { status } = usePolling(async () => {
    const r = await fetch(`/api/guild/${guildId}/admin/settings`, { credentials: "same-origin", cache: "no-store" });
    if (r.status === 401 || r.status === 403) {
      window.location.href = `/dashboard/${guildId}`;
      return;
    }
    if (!r.ok) throw new Error(`settings ${r.status}`);
    const j = await r.json();
    setServer(j.values);
    setAudit(j.audit);
    setSummary(j.summary);
    const keep = {};
    const clash = {};
    for (const [k, v] of Object.entries(draftRef.current)) {
      if (same(specs[k], v, j.values[k].value)) {
        delete base.current[k];
        continue; // already what you wanted
      }
      keep[k] = v;
      if (!same(specs[k], base.current[k], j.values[k].value)) clash[k] = j.values[k].value;
    }
    setDraft(keep);
    setConflicts(clash);
  });

  const dirtyKeys = Object.keys(draft);
  const dirty = dirtyKeys.length > 0;

  const discard = () => {
    setDraft({});
    setErrors({});
    setConflicts({});
    base.current = {};
  };

  async function save() {
    const found = {};
    for (const k of dirtyKeys) {
      const msg = validateDraft(specs[k], draft[k], ctx);
      if (msg) found[k] = msg;
    }
    const min = k => Number(k in draft ? draft[k] : server[k].value);
    if (!found.xp_message_min && !found.xp_message_max && specs.xp_message_min && (draft.xp_message_min !== undefined || draft.xp_message_max !== undefined) && min("xp_message_min") > min("xp_message_max")) {
      found[draft.xp_message_min !== undefined ? "xp_message_min" : "xp_message_max"] = "Minimum XP can't be higher than maximum XP.";
    }
    if (Object.keys(found).length) {
      setErrors(found);
      say("error", "Fix the highlighted settings first.");
      return;
    }
    setSaving(true);
    try {
      const changes = Object.fromEntries(dirtyKeys.map((k) => [k, { value: draft[k], expected: base.current[k] }]));
      const r = await fetch(`/api/guild/${guildId}/admin/settings`, {
        method: "PATCH",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ changes }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.ok) {
        setServer(j.values);
        setAudit(j.audit);
        if (j.summary) setSummary(j.summary);
        discard();
        say("ok", j.applied?.length ? `Saved ${j.applied.length} ${j.applied.length === 1 ? "setting" : "settings"}. The bot is using them now.` : "Nothing needed changing.");
      } else if (r.status === 409) {
        if (j.values) setServer(j.values);
        const clash = {};
        for (const [k, c] of Object.entries(j.conflicts ?? {})) {
          clash[k] = c.current;
          base.current[k] = c.current; // next save overwrites on purpose
        }
        setConflicts(clash);
        say("error", "Some settings were changed somewhere else while you were editing. Check them, then save again to overwrite.");
      } else if (r.status === 422) {
        setErrors(j.errors ?? {});
        say("error", "The bot rejected some values. See the highlighted settings.");
      } else if (r.status === 401) {
        window.location.href = `/api/auth/login?next=${encodeURIComponent(`/dashboard/${guildId}/admin`)}`;
      } else if (r.status === 403) {
        say("error", "You no longer have permission to change this server's settings.");
      } else if (r.status === 429) {
        say("error", "Too many saves in a row. Wait a moment and try again.");
      } else {
        say("error", "Couldn't reach the bot. Nothing was saved. Try again in a moment.");
      }
    } catch {
      say("error", "Couldn't reach the website. Nothing was saved.");
    } finally {
      setSaving(false);
    }
  }

  const conflictCount = Object.keys(conflicts).length;

  return (
    <>
      <section className="panel-hero">
        <div className="panel-hero-head">
          {initial.guild.iconUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="db-icon" src={initial.guild.iconUrl} alt="" width="56" height="56" />
          ) : (
            <span className="db-icon db-icon-fallback" aria-hidden="true">{initial.guild.name.slice(0, 1).toUpperCase()}</span>
          )}
          <div>
            <h1>{initial.guild.name}</h1>
            <p>Admin dashboard. Changes are saved straight to the bot.</p>
          </div>
          <LiveBadge status={status} />
        </div>
        <ul className="panel-summary">
          <li><span>Members tracked</span><strong><LiveNumber value={summary.members} animateFirst={false} /></strong></li>
          <li><span>Beans in circulation</span><strong>🫘 <LiveNumber value={summary.beansInCirculation} /></strong></li>
          <li><span>Season players</span><strong><LiveNumber value={summary.seasonPlayers} animateFirst={false} /></strong></li>
          <li><span>Season</span><strong>{summary.seasonId ?? "—"}</strong>{summary.seasonEndsAt && <small>ends {prettyDate(summary.seasonEndsAt)}</small>}</li>
        </ul>
      </section>

      {conflictCount > 0 && (
        <p className="db-alert panel-conflict" role="status">
          {conflictCount === 1 ? "A setting you're editing was changed somewhere else." : `${conflictCount} settings you're editing were changed somewhere else.`} They're marked below.
        </p>
      )}

      {groups.map((group) => (
        <section className="panel-group" key={group} aria-labelledby={`g-${group}`}>
          <h2 id={`g-${group}`}>{group}</h2>
          <div className="panel-card">
            {schema.filter((s) => s.group === group).map((spec) => (
              <SettingRow
                key={spec.key}
                spec={spec}
                ctx={ctx}
                serverEntry={server[spec.key]}
                draft={draft[spec.key]}
                conflict={conflicts[spec.key]}
                error={errors[spec.key]}
                onChange={(v) => edit(spec.key, v)}
                onReset={() => edit(spec.key, server[spec.key].default)}
              />
            ))}
          </div>
        </section>
      ))}

      {shop && (
        <section className="panel-group">
          <h2>Shop stock <small>{shop.date}</small></h2>
          <ul className="panel-stock">
            {shop.stock.map((it) => (
              <li key={it.id} className={it.stock === 0 ? "out" : undefined}>
                <span aria-hidden="true"><Emoji text={it.emoji || "🎁"} /></span>
                <strong>{it.name}</strong>
                <em>{it.stock === 0 ? "sold out" : `${num(it.stock)} left`}</em>
              </li>
            ))}
          </ul>
        </section>
      )}

      {history?.some((h) => h.top.length) && (
        <section className="panel-group">
          <h2>Past seasons</h2>
          <div className="panel-seasons">
            {history.filter((h) => h.top.length).map((h) => (
              <details key={h.id} open={h === history.find((x) => x.top.length)}>
                <summary>{h.id}</summary>
                <ol>
                  {h.top.map((t, i) => (
                    <li key={t.userId}>
                      <span>{["🥇", "🥈", "🥉"][i] ?? `#${i + 1}`}</span>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={t.avatarUrl || avatarUrl(t.userId, null, 48)} alt="" width="28" height="28" loading="lazy" />
                      <strong>{t.name}</strong>
                      <em>{num(t.score)} pts{t.reward ? ` · +${num(t.reward)} 🫘` : ""}</em>
                    </li>
                  ))}
                </ol>
              </details>
            ))}
          </div>
        </section>
      )}

      <section className="panel-group">
        <h2>Recent changes from the website</h2>
        {audit.length === 0 ? (
          <p className="db-muted">Nothing yet. Changes saved here are listed with who made them.</p>
        ) : (
          <ul className="panel-audit">
            {audit.map((a, i) => (
              <li key={`${a.ts}-${a.key}-${i}`}>
                <strong>{a.name}</strong> changed <b>{a.label}</b>: {a.text}
                <time>{stamp(a.ts)}</time>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className={`panel-savebar${dirty ? " show" : ""}`} role="region" aria-label="Unsaved changes" aria-hidden={!dirty}>
        <span>{dirtyKeys.length} unsaved<span className="panel-sb-long"> {dirtyKeys.length === 1 ? "change" : "changes"}</span></span>
        <button type="button" className="panel-btn ghost" onClick={discard} disabled={saving || !dirty} tabIndex={dirty ? 0 : -1}>Discard</button>
        <button type="button" className="panel-btn" onClick={save} disabled={saving || !dirty} tabIndex={dirty ? 0 : -1}>{saving ? "Saving…" : "Save changes"}</button>
      </div>

      {toast && (
        <p className={`panel-toast ${toast.kind}`} role={toast.kind === "error" ? "alert" : "status"}>{toast.text}</p>
      )}
    </>
  );
}
