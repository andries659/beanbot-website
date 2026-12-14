import {
  Fire, GameController, Hash, Lightbulb, Lock, LockOpen, Palette, Question, Snowflake, Square, Sword,
  TextAa, Thermometer, ThermometerCold, ThermometerHot,
} from "@phosphor-icons/react/ssr";
import Emoji from "../../components/Emoji";
import NewBadge from "../../components/NewBadge";
import { minigamesIntro, minigames, duelRules, minigamesFaq } from "../../content/minigames";
import { anagrams } from "../../content/anagrams";
import "./minigames.css";

export const metadata = { title: "Minigames" };

const games = [...minigames, anagrams];

// Top stripe / accent colour for each game card (cycles if you add more games).
const ACCENTS = ["var(--gold)", "var(--pod)", "#C0392B"];

// The content files keep their emoji; these are the Phosphor icons shown in their place.
// Anything not listed here (including custom Discord emoji) shows as before.
const ICONS = {
  "🔢": [Hash], "🔐": [Lock], "🎨": [Palette], "🔤": [TextAa],
  "🟩": [Square, "#2F9E5B"], "🟨": [Square, "#E0A526"], "⬛": [Square, "#2B2B2B"],
  "🔥": [Fire, "#D9480F"], "♨️": [ThermometerHot, "#C0392B"], "🌡️": [Thermometer], "❄️": [ThermometerCold, "#2B7BBB"], "🧊": [Snowflake, "#2B7BBB"],
};

function Icon({ e }) {
  const [Svg, color] = ICONS[e] ?? [];
  return Svg ? <Svg weight="fill" size="1em" color={color} aria-hidden="true" style={{ verticalAlign: "-0.125em" }} /> : <Emoji text={e} />;
}

// "🔥 Burning hot" -> icon + text
function Labelled({ text }) {
  const [first, ...rest] = text.split(" ");
  return ICONS[first] ? <><Icon e={first} /> {rest.join(" ")}</> : <Emoji text={text} />;
}

// Beans that drift up the hero. x = position, s = size, t = duration, d = delay, r = start rotation.
const BEANS = [
  { x: "6%", s: "28px", t: "11s", d: "0s", r: "10deg", b: "var(--pod)" },
  { x: "20%", s: "18px", t: "9s", d: "-4s", r: "-30deg", b: "var(--gold)" },
  { x: "34%", s: "34px", t: "14s", d: "-7s", r: "50deg", b: "var(--pod)" },
  { x: "52%", s: "20px", t: "10s", d: "-2s", r: "0deg", b: "var(--gold)" },
  { x: "66%", s: "30px", t: "13s", d: "-9s", r: "-45deg", b: "var(--pod)" },
  { x: "80%", s: "22px", t: "8s", d: "-5s", r: "25deg", b: "var(--gold)" },
  { x: "92%", s: "32px", t: "12s", d: "-1s", r: "70deg", b: "var(--pod)" },
];

function List({ items, ordered = false }) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className={ordered ? "mg-steps" : "mg-rules"}>
      {items.map((t) => (
        <li key={t}><Emoji text={t} /></li>
      ))}
    </Tag>
  );
}

export default function Minigames() {
  return (
    <main className="wrap mg-page">
      <header className="mg-hero">
        {BEANS.map((b) => (
          <i
            key={b.x}
            aria-hidden="true"
            className="mg-bean mg-float"
            style={{ "--x": b.x, "--s": b.s, "--t": b.t, "--d": b.d, "--r": b.r, "--b": b.b }}
          />
        ))}
        <h1>
          <span className="mg-pad" aria-hidden="true"><GameController weight="fill" size="1em" /></span> <Emoji text={minigamesIntro.title} />
          <NewBadge />
        </h1>
        <p className="meta"><Emoji text={minigamesIntro.tagline} /></p>
        <p className="lead"><Emoji text={minigamesIntro.blurb} /></p>
        <div className="mg-arena" aria-hidden="true">
          <i className="mg-bean mg-fighter" style={{ "--b": "var(--pod)" }} />
          <span className="mg-vs">VS</span>
          <i className="mg-bean mg-fighter r" style={{ "--b": "var(--gold)" }} />
        </div>
      </header>

      <nav aria-label="Jump to a game">
        <ul className="mg-select">
          {games.map((g, i) => (
            <li key={g.id}>
              <a className="mg-tile" href={`#${g.id}`} style={{ "--accent": ACCENTS[i % ACCENTS.length] }}>
                <small>0{i + 1}</small>
                <span className="ic"><Icon e={g.emoji} /></span>
                {g.name}
              </a>
            </li>
          ))}
          <li>
            <a className="mg-tile" href="#duel-rules" style={{ "--accent": "var(--ink)" }}>
              <small>RULES</small>
              <span className="ic"><Sword weight="fill" /></span>
              Duel rules
            </a>
          </li>
          <li>
            <a className="mg-tile" href="#faq" style={{ "--accent": "var(--line)" }}>
              <small>HELP</small>
              <span className="ic"><Question weight="fill" /></span>
              FAQ
            </a>
          </li>
        </ul>
      </nav>

      {games.map((g, i) => (
        <section
          key={g.id}
          id={g.id}
          className="mg-card"
          style={{ "--accent": ACCENTS[i % ACCENTS.length] }}
          aria-labelledby={`${g.id}-title`}
        >
          <span className="mg-no" aria-hidden="true">0{i + 1}</span>
          <div className="mg-head">
            <span className="mg-emoji" aria-hidden="true"><Icon e={g.emoji} /></span>
            <div>
              <h2 id={`${g.id}-title`}>{g.name}</h2>
              <p><Emoji text={g.summary} /></p>
            </div>
          </div>

          <div className="mg-cmd" style={{ "--n": [...g.command].length }}>
            <code>{g.command}</code>
          </div>

          <div className="mg-cols">
            {g.steps && (
              <div>
                <h3>How to play</h3>
                <List items={g.steps} ordered />
              </div>
            )}
            {g.rules && (
              <div>
                <h3>Rules</h3>
                <List items={g.rules} />
              </div>
            )}
          </div>

          {g.commands && (
            <>
              <h3>Commands</h3>
              <dl className="mg-cmds">
                {g.commands.map((c) => (
                  <div className="mg-cmdrow" key={c.name}>
                    <dt><code>{c.name}</code></dt>
                    <dd>{c.text}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}

          {g.feedback && (
            <>
              <h3>Feedback colours</h3>
              <ul className="mg-fb">
                {g.feedback.map((f, n) => (
                  <li key={f.icon} style={{ "--i": n }}>
                    <span className="ic"><Icon e={f.icon} /></span>
                    <span><Emoji text={f.text} /></span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {g.closeness && (
            <>
              <h3>Closeness meter</h3>
              <ol className="mg-meter">
                {g.closeness.map((c, n) => (
                  <li key={c} style={{ "--i": n }}>
                    <span className="pill"><Labelled text={c} /></span>
                  </li>
                ))}
              </ol>
            </>
          )}

          {g.hints && (
            <>
              <h3>Hints <small>(hover to unlock)</small></h3>
              <ul className="mg-hints">
                {g.hints.map((h) => (
                  <li key={h.at} tabIndex={0}>
                    <span className="mg-lock">
                      <Lock className="shut" weight="fill" aria-hidden="true" />
                      <LockOpen className="open" weight="fill" aria-hidden="true" />
                      Guess {h.at}
                    </span>
                    <span className="mg-hint-text"><Emoji text={h.text} /></span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {g.tip && <p className="mg-tip"><Lightbulb className="mg-bulb" weight="fill" aria-hidden="true" /><strong>Tip:</strong> <Emoji text={g.tip} /></p>}
        </section>
      ))}

      <section id="duel-rules" className="mg-duel">
        <h2><Sword weight="fill" size="1em" aria-hidden="true" style={{ verticalAlign: "-0.125em" }} /> How duels work</h2>
        <p>These rules are the same for all the duel games.</p>
        <div className="mg-rules-grid">
          {duelRules.map((r) => (
            <div className="mg-rule" key={r.title}>
              <strong><Emoji text={r.title} /></strong>
              <p><Emoji text={r.text} /></p>
            </div>
          ))}
        </div>
      </section>

      <section id="faq" className="faq">
        <h2>FAQ</h2>
        {minigamesFaq.map((f) => (
          <details key={f.q}>
            <summary><Emoji text={f.q} /></summary>
            <p><Emoji text={f.a} /></p>
          </details>
        ))}
      </section>
    </main>
  );
}
