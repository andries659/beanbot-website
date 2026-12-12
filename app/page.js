import Link from "next/link";
import { site } from "../content/site";
import changelog from "../content/changelog.json";
import BeanCatcher from "../components/BeanCatcher";
import "./bean.css";
import "./home.css";

const LOOP = [
  { emoji: "🫘", title: "Catch", text: "The bot has a 10% chance to spawn a bean on a message. Be quick enough to catch it before anyone else." },
  { emoji: "🛒", title: "Spend", text: "Browse the shop, grab the daily deal and stock up on boosters and shields. Weekend sales take 15% off." },
  { emoji: "🥷", title: "Steal", text: "/steal takes 10 to 30% of someone's beans. Fail and you pay a fine." },
  { emoji: "🏆", title: "Climb", text: "Every month is a new season. The top 5 win a bean bonus when it ends." },
];

export default function Home() {
  const latest = changelog[0];
  const shown = latest.changes.slice(0, 3);
  const extra = latest.changes.length - shown.length;
  return (
    <main className="wrap">
      <section className="hero home-hero">
        <div className="home-field">
          <BeanCatcher />
          <h1>Catch beans. Spend them. Steal a few.</h1>
          <p className="lead">{site.tagline} A Discord bot with a shop, risky heists and a fresh leaderboard every month.</p>
        </div>
        <div className="cta">
          <a className="btn gold" href={site.inviteUrl}>Add to Discord</a>
          <Link className="btn" href="/features">See features</Link>
          <Link className="btn" href="/minigames">Play minigames</Link>
        </div>
        <pre className="slab home-slab" aria-label="Example commands">
          <span style={{ "--i": 0 }}>/daily     +74 beans, 5-day streak</span>
          <span style={{ "--i": 1 }}>/steal     @member  25% base chance, 30 min cooldown</span>
          <span style={{ "--i": 2 }}>/season    you're #2 this month</span>
          <span className="caret" aria-hidden="true" />
        </pre>
      </section>

      <section>
        <h2>How it works</h2>
        <ol className="home-loop">
          {LOOP.map((s) => (
            <li key={s.title}>
              <span className="ic" aria-hidden="true">{s.emoji}</span>
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="home-latest">
        <h2>Latest bot update</h2>
        <p className="meta">{latest.date}</p>
        <h3>{latest.title}</h3>
        <ul className="changes">
          {shown.map((c) => (
            <li key={c.text}>
              <span className={`tag ${c.tag.toLowerCase()}`}>{c.tag}</span> {c.text}
            </li>
          ))}
        </ul>
        {extra > 0 && <p className="more">…and {extra} more.</p>}
        <Link className="btn" href="/changelog">Read the full changelog →</Link>
      </section>
    </main>
  );
}
