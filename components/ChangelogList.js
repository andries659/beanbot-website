"use client";
import { ArrowsClockwise, Check, CoffeeBean, Globe, Plus } from "@phosphor-icons/react";
import { useEffect, useMemo, useState } from "react";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const TAB_ICONS = { bot: CoffeeBean, website: Globe };
const TAG_ICONS = { added: Plus, changed: ArrowsClockwise, fixed: Check };

function Tag({ name }) {
  const Svg = TAG_ICONS[name.toLowerCase()];
  return (
    <span className={`tag ${name.toLowerCase()}`}>
      {Svg && <Svg weight="bold" aria-hidden="true" style={{ marginRight: 4, verticalAlign: "-0.125em" }} />}
      {name}
    </span>
  );
}

function TabIcon({ set }) {
  const Svg = TAB_ICONS[set.id];
  return Svg ? <Svg weight="fill" size="1.2em" /> : set.emoji;
}

function pretty(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return date;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

export default function ChangelogList({ sets }) {
  const [active, setActive] = useState(sets[0].id);
  const [filter, setFilter] = useState("All");

  // Open the right tab from the link (#website) and keep the URL in sync.
  useEffect(() => {
    const read = () => {
      const id = window.location.hash.slice(1);
      if (sets.some((s) => s.id === id)) {
        setActive(id);
        setFilter("All");
      }
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [sets]);

  const pick = (id) => {
    setActive(id);
    setFilter("All");
    window.history.replaceState(null, "", `#${id}`);
  };

  const idx = Math.max(0, sets.findIndex((s) => s.id === active));
  const set = sets[idx];
  const entries = set.entries;

  const tags = useMemo(() => {
    const counts = new Map();
    entries.forEach((e) => e.changes.forEach((c) => counts.set(c.tag, (counts.get(c.tag) || 0) + 1)));
    return [...counts.entries()];
  }, [entries]);

  const shown = entries
    .map((e) => ({ ...e, changes: filter === "All" ? e.changes : e.changes.filter((c) => c.tag === filter) }))
    .filter((e) => e.changes.length > 0);

  const total = entries.reduce((n, e) => n + e.changes.length, 0);
  const latest = entries[0];

  return (
    <>
      <div className="cl-tabs" role="tablist" aria-label="Which changelog" style={{ "--n": sets.length, "--a": idx }}>
        <span className="cl-tabs-ind" aria-hidden="true" />
        {sets.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            id={`cl-tab-${s.id}`}
            aria-selected={s.id === active}
            aria-controls="cl-panel"
            className="cl-tab"
            onClick={() => pick(s.id)}
          >
            <span className="cl-tab-ic" aria-hidden="true" style={{ display: "inline-flex" }}>
              <TabIcon set={s} />
            </span>
            <span className="cl-tab-name">{s.label}</span>
            <small>{s.entries.length} {s.entries.length === 1 ? "update" : "updates"}</small>
          </button>
        ))}
      </div>
      <p className="cl-blurb">{set.blurb}</p>

      <div id="cl-panel" role="tabpanel" aria-labelledby={`cl-tab-${set.id}`} key={set.id} className="cl-panel">
        <div className="cl-filters" role="group" aria-label="Filter changes">
          <button type="button" className="cl-chip" aria-pressed={filter === "All"} onClick={() => setFilter("All")}>
            All <span>{total}</span>
          </button>
          {tags.map(([tag, n]) => (
            <button
              key={tag}
              type="button"
              className={`cl-chip ${tag.toLowerCase()}`}
              aria-pressed={filter === tag}
              onClick={() => setFilter(tag)}
            >
              {tag} <span>{n}</span>
            </button>
          ))}
        </div>

        <ol className="cl-line">
          {shown.map((e) => {
            const isLatest = e.date === latest.date && e.title === latest.title;
            return (
              <li className={`cl-entry${isLatest ? " latest" : ""}`} key={e.date + e.title}>
                <span className="cl-node" aria-hidden="true"><i className="bn" /></span>
                <article className="cl-card">
                  <p className="cl-meta">
                    <time dateTime={e.date} className="cl-date">{pretty(e.date)}</time>
                    {isLatest && <span className="cl-latest">Latest</span>}
                  </p>
                  <h2>{e.title}</h2>
                  <ul className="changes cl-changes">
                    {e.changes.map((c) => (
                      <li key={c.text}>
                        <Tag name={c.tag} /> {c.text}
                      </li>
                    ))}
                  </ul>
                </article>
              </li>
            );
          })}
        </ol>
      </div>
    </>
  );
}
