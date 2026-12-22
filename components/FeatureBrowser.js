"use client";
import { Megaphone, Shield } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import Emoji from "./Emoji";
import NewBadge from "./NewBadge";

const strip = (s) => s.replace(/<a?:\w+:\d+>/g, "").trim();
const slug = (s) => strip(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// A group title starting with 📣 gets the Phosphor megaphone instead of the emoji.
function Title({ text }) {
  if (!text.startsWith("📣")) return <Emoji text={text} />;
  return (
    <>
      <Megaphone weight="fill" aria-hidden="true" style={{ verticalAlign: "-0.15em" }} /> <Emoji text={text.replace("📣", "").trim()} />
    </>
  );
}

export default function FeatureBrowser({ groups: data }) {
  const [query, setQuery] = useState("");
  const [hideAdmin, setHideAdmin] = useState(false);
  const [copied, setCopied] = useState(null);

  const q = query.trim().toLowerCase();

  const groups = useMemo(
    () =>
      data
        .map((g) => {
          const titleHit = q && strip(g.title).toLowerCase().includes(q);
          const items = g.items.filter((i) => {
            if (hideAdmin && i.admin) return false;
            if (!q || titleHit) return true;
            return strip(`${i.name} ${i.text}`).toLowerCase().includes(q);
          });
          return { ...g, items };
        })
        .filter((g) => g.items.length > 0),
    [data, q, hideAdmin]
  );

  const total = groups.reduce((n, g) => n + g.items.length, 0);

  const copy = async (name) => {
    try {
      await navigator.clipboard.writeText(name);
      setCopied(name);
      setTimeout(() => setCopied((c) => (c === name ? null : c)), 1200);
    } catch {
      /* clipboard not available, ignore */
    }
  };

  return (
    <>
      <div className="ft-tools">
        <label className="ft-search">
          <span className="ft-label">Search</span>
          <input
            type="search"
            placeholder="Search commands, e.g. steal"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button type="button" className="ft-toggle" aria-pressed={hideAdmin} onClick={() => setHideAdmin((v) => !v)}>
          <span className="ft-box" aria-hidden="true">{hideAdmin ? "✓" : ""}</span> Hide admin
        </button>
        <span className="ft-count" aria-live="polite">
          {total} {total === 1 ? "command" : "commands"}
        </span>
      </div>

      {groups.length > 0 && (
        <ul className="ft-chips" aria-label="Jump to a category">
          {groups.map((g) => (
            <li key={g.title}>
              <a className="ft-chip" href={`#${slug(g.title)}`}>
                <Title text={g.title} />
              </a>
            </li>
          ))}
        </ul>
      )}

      {groups.map((g) => (
        <section key={g.title} id={slug(g.title)} className="ft-group">
          <h2>
            <Title text={g.title} />
            {g.new && <NewBadge />}
          </h2>
          <p className="ft-blurb"><Emoji text={g.blurb} /></p>
          <dl className="ft-list">
            {g.items.map((i) => (
              <div className="ft-row" key={i.name}>
                <dt>
                  {i.name.startsWith("/") ? (
                    <button
                      type="button"
                      className={`ft-cmd${copied === i.name ? " done" : ""}`}
                      onClick={() => copy(i.name)}
                      aria-label={`Copy ${i.name}`}
                      title="Click to copy"
                    >
                      {copied === i.name ? "Copied!" : i.name}
                    </button>
                  ) : (
                    <span className="ft-name"><Emoji text={i.name} /></span>
                  )}
                  {i.admin && <span className="ft-admin"><Shield weight="fill" aria-hidden="true" />Admin</span>}
                  {i.new && <NewBadge />}
                </dt>
                <dd><Emoji text={i.text} /></dd>
              </div>
            ))}
          </dl>
        </section>
      ))}

      {groups.length === 0 && (
        <div className="ft-empty">
          <i className="bn" aria-hidden="true" />
          <p>No commands found for “{query}”.</p>
        </div>
      )}
    </>
  );
}
