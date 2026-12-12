import botChangelog from "../../content/changelog.json";
import siteChangelog from "../../content/changelog-site.json";
import ChangelogList from "../../components/ChangelogList";
import "../bean.css";
import "./changelog.css";

export const metadata = { title: "Changelog" };

const SETS = [
  { id: "bot", label: "Bot", emoji: "🫘", blurb: "Commands, economy changes and fixes for the bot itself.", entries: botChangelog },
  { id: "website", label: "Website", emoji: "🌐", blurb: "Changes to this website.", entries: siteChangelog },
];

export default function Changelog() {
  return (
    <main className="wrap">
      <h1>Changelog</h1>
      <p>Every update to the bot and to the website, newest first.</p>
      <ChangelogList sets={SETS} />
    </main>
  );
}
