"use client";
import { useMemo, useState } from "react";
import Emoji from "./Emoji";
import { sales, items, crateOdds, crateXp, crateTimeoutMinutes, collectibles, junk } from "../content/catalog";

const RARITIES = ["Common", "Uncommon", "Rare", "Epic", "Legendary"];
const BEANS = "<:beans:1551903629969985546>";
const n = (x) => x.toLocaleString("en-US");

const HOW = {
  crate: "Open it with /use.",
  passive: "Works on its own while it's in your inventory.",
  xp_boost: "Activate it with /use.",
  bomb: "Throw it with /use on a member.",
};

const DROPS = [
  { key: "beans", label: "Beans", color: "#E0A526" },
  { key: "xp", label: "XP", color: "#7FB2F0" },
  { key: "collectible", label: "A collectible", color: "#C39BEA" },
  { key: "junk", label: "A junk item", color: "#C9D6C7" },
  { key: "timeout", label: "A timeout", color: "#E8806F" },
];

function dropText(item, key) {
  if (key === "beans") return `${n(item.min_roll)}–${n(item.max_roll)} beans`;
  if (key === "xp") return `${n(crateXp[0])}–${n(crateXp[1])} XP`;
  if (key === "timeout") return `${crateTimeoutMinutes[item.key]}-minute timeout`;
  return DROPS.find((d) => d.key === key).label;
}

export default function CatalogBrowser() {
  const [query, setQuery] = useState("");
  const [rarity, setRarity] = useState("All");
  const q = query.trim().toLowerCase();

  const shown = useMemo(() => {
    const match = (s) => !q || s.toLowerCase().includes(q);
    return {
      items: items.filter((i) => (rarity === "All" || i.rarity === rarity) && match(`${i.name} ${i.description} ${i.rarity}`)),
      collectibles: collectibles.filter((c) => match(c.name)),
      junk: junk.filter((c) => match(c.name)),
    };
  }, [q, rarity]);

  const total = shown.items.length + shown.collectibles.length + shown.junk.length;
  const crates = items.filter((i) => i.effect === "crate" && crateOdds[i.key]);
  const showOdds = !q || "crate drops odds chances".includes(q) || crates.some((c) => c.name.toLowerCase().includes(q));

  return (
    <>
      <ul className="ct-sales" aria-label="Discounts">
        <li><b>{sales.boosterPct}% off</b> for server boosters</li>
        <li><b>{sales.weekendPct}% off</b> everything Fri to Sun (UTC)</li>
        <li><b>{sales.dealPct}% off</b> the Deal of the Day</li>
      </ul>

      <div className="ft-tools">
        <label className="ft-search">
          <span className="ft-label">Search</span>
          <input type="search" placeholder="Search items and collectibles, e.g. shield" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <span className="ft-count" aria-live="polite">{total} {total === 1 ? "result" : "results"}</span>
      </div>

      <ul className="ft-chips" aria-label="Jump to a section">
        <li><a className="ft-chip" href="#shop-items">Shop items</a></li>
        <li><a className="ft-chip" href="#crate-drops">Crate drops</a></li>
        <li><a className="ft-chip" href="#collectibles">Collectibles</a></li>
        <li><a className="ft-chip" href="#junk-items">Junk items</a></li>
      </ul>

      {shown.items.length > 0 || rarity !== "All" ? (
        <section id="shop-items" className="ft-group">
          <h2><Emoji text="<:shop:1551908753484419142>" size={32} /> Shop items</h2>
          <p className="ft-blurb">Buy with /buy, use with /use. Stock restocks every Monday (UTC).</p>
          <div className="ct-filter" role="group" aria-label="Filter by rarity">
            {["All", ...RARITIES].map((r) => (
              <button key={r} type="button" className="ft-toggle" aria-pressed={rarity === r} onClick={() => setRarity(r)}>{r}</button>
            ))}
          </div>
          {shown.items.length === 0 ? (
            <p className="ct-none">No {rarity.toLowerCase()} items match your search.</p>
          ) : (
            <div className="ct-grid">
              {shown.items.map((i) => (
                <article className="ct-card" key={i.key}>
                  <div className="ct-head">
                    <Emoji text={i.emoji} size={44} />
                    <div>
                      <h3>{i.name}</h3>
                      <span className={`ct-rar ${i.rarity.toLowerCase()}`}>{i.rarity}</span>
                    </div>
                  </div>
                  <p>{i.description}</p>
                  <p className="ct-how">{HOW[i.effect]}</p>
                  <dl className="ct-facts">
                    <div><dt>Price</dt><dd>{i.buyable ? <>{n(i.cost)} <Emoji text={BEANS} /></> : "Not for sale"}</dd></div>
                    <div><dt>ID</dt><dd>{i.id}</dd></div>
                    {i.stock && <div><dt>Stock</dt><dd>{i.stock} per week</dd></div>}
                  </dl>
                </article>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {showOdds && (
        <section id="crate-drops" className="ft-group">
          <h2><Emoji text="<:crate:1551902714487775242>" size={32} /> Crate drops</h2>
          <p className="ft-blurb">Every crate gives exactly one drop. These are the chances for each.</p>
          <div className="ct-grid">
            {crates.map((c) => (
              <article className="ct-card" key={c.key}>
                <div className="ct-head">
                  <Emoji text={c.emoji} size={44} />
                  <div><h3>{c.name}</h3><span className="ct-price">{n(c.cost)} <Emoji text={BEANS} /></span></div>
                </div>
                <div className="ct-bar" role="img" aria-label={DROPS.map((d) => `${dropText(c, d.key)} ${crateOdds[c.key][d.key]}%`).join(", ")}>
                  {DROPS.map((d) => (
                    <span key={d.key} style={{ width: `${crateOdds[c.key][d.key]}%`, background: d.color }} />
                  ))}
                </div>
                <ul className="ct-legend">
                  {DROPS.map((d) => (
                    <li key={d.key}>
                      <i style={{ background: d.color }} aria-hidden="true" />
                      <span>{dropText(c, d.key)}</span>
                      <b>{crateOdds[c.key][d.key]}%</b>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
      )}

      {shown.collectibles.length > 0 && (
        <section id="collectibles" className="ft-group">
          <h2>Collectibles</h2>
          <p className="ft-blurb">Rare crate drops to show off. There are {collectibles.length} to find.</p>
          <ul className="ct-tiles">
            {shown.collectibles.map((c) => (
              <li key={c.name}><Emoji text={c.emoji} size={44} /><span>{c.name}</span></li>
            ))}
          </ul>
        </section>
      )}

      {shown.junk.length > 0 && (
        <section id="junk-items" className="ft-group">
          <h2>Junk items</h2>
          <p className="ft-blurb">The unlucky crate drops. They don't do anything, but they look funny in your inventory.</p>
          <ul className="ct-tiles">
            {shown.junk.map((c) => (
              <li key={c.name}><Emoji text={c.emoji} size={44} /><span>{c.name}</span></li>
            ))}
          </ul>
        </section>
      )}

      {total === 0 && !showOdds && (
        <div className="ft-empty">
          <i className="bn" aria-hidden="true" />
          <p>Nothing found for “{query}”.</p>
        </div>
      )}
    </>
  );
}
