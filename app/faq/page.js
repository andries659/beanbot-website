import { site } from "../../content/site";
import { faqGroups } from "../../content/faq";
import FaqBrowser from "../../components/FaqBrowser";
import "../bean.css";
import "./faq.css";

export const metadata = {
  title: "FAQ",
  description: `Answers about ${site.name}: beans, the shop, seasons, tickets and more.`,
};

const plain = (s) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/`/g, "").replace(/\n- /g, "\n").replace(/\n+/g, " ");

// Lets search engines show the questions as rich results.
const jsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqGroups.flatMap((g) =>
    g.items.map((i) => ({ "@type": "Question", name: i.q, acceptedAnswer: { "@type": "Answer", text: plain(i.a) } }))
  ),
};

export default function Faq() {
  return (
    <main className="wrap fq-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <header className="fq-hero">
        <div className="fq-mascot" aria-hidden="true">
          <i className="bn fq-bean"><b>?</b></i>
          <span className="fq-q fq-q1">?</span>
          <span className="fq-q fq-q2">?</span>
          <span className="fq-q fq-q3">?</span>
        </div>
        <div>
          <h1>Got questions?</h1>
          <p className="lead">Beans have answers. Search below, or browse by topic.</p>
        </div>
      </header>

      <FaqBrowser groups={faqGroups} />

      <section className="fq-help">
        <h2>Still stuck?</h2>
        <p>Ask in the support server or send us an email and we'll help you out.</p>
        <div className="cta">
          <a className="btn" href={site.supportUrl}>Join the support server</a>
          <a className="btn" href={`mailto:${site.contactEmail}`}>Email us</a>
        </div>
      </section>
    </main>
  );
}
