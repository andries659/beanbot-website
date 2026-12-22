"use client";
import {
  CoffeeBean, Detective, GameController, LinkSimple, Lock, MagnifyingGlass, Megaphone, Rocket, ShoppingCart, Star, Ticket, Trophy, Wrench,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

const PLACEHOLDERS = [
  "how do seasons work?",
  "what does a shield do?",
  "how do I open a ticket?",
  "how long is the steal cooldown?",
  "how do beans spawn?",
];

// Topic emoji in content/faq.js -> Phosphor icon. An emoji not listed here shows as it is.
const ICONS = { "🚀": Rocket, "🫘": CoffeeBean, "🛒": ShoppingCart, "🥷": Detective, "🏆": Trophy, "⭐": Star, "🎫": Ticket, "🛠️": Wrench, "🎮": GameController, "🔒": Lock, "📣": Megaphone };
const icon = (e) => {
  const Svg = ICONS[e];
  return Svg ? <Svg weight="fill" size="1.1em" /> : e;
};

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
const plain = (s) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/`/g, "");
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function hl(text, q) {
  if (!q) return text;
  return text.split(new RegExp(`(${escapeRe(q)})`, "gi")).map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p));
}

function Inline({ text, q }) {
  return text.split(/(`[^`]+`|\[[^\]]+\]\([^)]+\))/g).map((tok, i) => {
    if (tok.startsWith("`") && tok.endsWith("`") && tok.length > 2) {
      return <code key={i} className="fq-code">{hl(tok.slice(1, -1), q)}</code>;
    }
    const m = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok);
    if (m) {
      const [, label, href] = m;
      if (href.startsWith("/")) return <Link key={i} href={href}>{label}</Link>;
      return <a key={i} href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>{label}</a>;
    }
    return <span key={i}>{hl(tok, q)}</span>;
  });
}

function Answer({ a, q }) {
  return a.split("\n\n").map((block, i) => {
    const lines = block.split("\n");
    if (lines.every((l) => l.startsWith("- "))) {
      return (
        <ul key={i}>
          {lines.map((l) => (
            <li key={l}><Inline text={l.slice(2)} q={q} /></li>
          ))}
        </ul>
      );
    }
    return <p key={i}><Inline text={block} q={q} /></p>;
  });
}

export default function FaqBrowser({ groups: data }) {
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("all");
  const [open, setOpen] = useState(() => new Set());
  const [copied, setCopied] = useState(null);
  const [ph, setPh] = useState(0);

  const groups = useMemo(() => {
    const seen = new Set();
    return data.map((g) => ({
      ...g,
      items: g.items.map((it) => {
        let id = slug(it.q);
        while (seen.has(id)) id += "-2";
        seen.add(id);
        return { ...it, id, text: plain(`${it.q} ${it.a}`).toLowerCase() };
      }),
    }));
  }, [data]);

  const q = query.trim();
  const ql = q.toLowerCase();

  const matched = useMemo(
    () => groups.map((g) => ({ ...g, items: ql ? g.items.filter((i) => i.text.includes(ql)) : g.items })).filter((g) => g.items.length),
    [groups, ql]
  );
  const visible = matched.filter((g) => cat === "all" || g.id === cat);
  const total = visible.reduce((n, g) => n + g.items.length, 0);
  const allCount = matched.reduce((n, g) => n + g.items.length, 0);

  // rotate the example question in the search box
  useEffect(() => {
    const t = setInterval(() => setPh((i) => (i + 1) % PLACEHOLDERS.length), 3200);
    return () => clearInterval(t);
  }, []);

  // searching opens the matches; clearing closes them
  useEffect(() => {
    if (!ql) {
      setOpen(new Set());
      return;
    }
    setOpen(new Set(matched.flatMap((g) => g.items.map((i) => i.id)).slice(0, 6)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ql]);

  // deep links: /faq#how-do-seasons-work
  useEffect(() => {
    const go = () => {
      const id = window.location.hash.slice(1);
      if (!id || !groups.some((g) => g.items.some((i) => i.id === id))) return;
      setQuery("");
      setCat("all");
      setOpen(new Set([id]));
      setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    };
    go();
    window.addEventListener("hashchange", go);
    return () => window.removeEventListener("hashchange", go);
  }, [groups]);

  const visibleIds = visible.flatMap((g) => g.items.map((i) => i.id));
  const allOpen = visibleIds.length > 0 && visibleIds.every((id) => open.has(id));

  const toggleAll = () => setOpen(allOpen ? new Set() : new Set(visibleIds));

  const copyLink = async (id) => {
    const url = `${window.location.origin}${window.location.pathname}#${id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(id);
      setTimeout(() => setCopied((c) => (c === id ? null : c)), 1400);
    } catch {
      window.location.hash = id;
    }
  };

  return (
    <>
      <div className="fq-search">
        <span className="fq-mag" aria-hidden="true"><MagnifyingGlass weight="fill" /></span>
        <input
          type="search"
          aria-label="Search the FAQ"
          placeholder={`Try: ${PLACEHOLDERS[ph]}`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <ul className="fq-chips" aria-label="Topics">
        <li>
          <button type="button" className="fq-chip" aria-pressed={cat === "all"} onClick={() => setCat("all")}>
            All <span>{allCount}</span>
          </button>
        </li>
        {matched.map((g) => (
          <li key={g.id}>
            <button type="button" className="fq-chip" aria-pressed={cat === g.id} onClick={() => setCat(g.id)}>
              <span aria-hidden="true" style={{ display: "inline-flex" }}>{icon(g.emoji)}</span> {g.title} <span>{g.items.length}</span>
            </button>
          </li>
        ))}
      </ul>

      <div className="fq-bar">
        <span className="fq-count" aria-live="polite">
          {total} {total === 1 ? "question" : "questions"}
          {q && <> for “{q}”</>}
        </span>
        {total > 0 && (
          <button type="button" className="fq-all" onClick={toggleAll}>
            {allOpen ? "Collapse all" : "Expand all"}
          </button>
        )}
      </div>

      {visible.map((g) => (
        <section key={g.id} className="fq-group" aria-labelledby={`g-${g.id}`}>
          <h2 id={`g-${g.id}`}>
            <span className="fq-gic" aria-hidden="true">{icon(g.emoji)}</span> {g.title}
          </h2>
          <div className="faq">
            {g.items.map((it) => (
              <div className="fq-item" id={it.id} key={it.id}>
                <details
                  open={open.has(it.id)}
                  onToggle={(e) => {
                    const o = e.currentTarget.open;
                    setOpen((prev) => {
                      if (prev.has(it.id) === o) return prev;
                      const n = new Set(prev);
                      if (o) n.add(it.id);
                      else n.delete(it.id);
                      return n;
                    });
                  }}
                >
                  <summary>{hl(it.q, q)}</summary>
                  <div className="fq-a">
                    <Answer a={it.a} q={q} />
                  </div>
                </details>
                <button type="button" className="fq-link" onClick={() => copyLink(it.id)} aria-label={`Copy link to “${it.q}”`}>
                  {copied === it.id ? "Copied!" : <LinkSimple weight="fill" size="1.3em" />}
                </button>
              </div>
            ))}
          </div>
        </section>
      ))}

      {total === 0 && (
        <div className="fq-empty">
          <i className="bn" aria-hidden="true" />
          <p>No answers found for “{q}”.</p>
          <button type="button" className="fq-all" onClick={() => { setQuery(""); setCat("all"); }}>Clear search</button>
        </div>
      )}
    </>
  );
}
