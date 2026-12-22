import { Bricolage_Grotesque, Figtree } from "next/font/google";
import Link from "next/link";
import { site } from "../content/site";
import { BrandLink } from "../components/NavLinks";
import SiteNav from "../components/SiteNav";
import Eggs from "../components/Eggs";
import "./globals.css";
import "./nav-minigames.css";
import "./account.css";
import "./dark.css";
import "./site-header.css";

const head = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-head" });
const body = Figtree({ subsets: ["latin"], variable: "--font-body" });

export const metadata = {
  title: { default: `${site.name} — Discord bean bot`, template: `%s — ${site.name}` },
  description: site.tagline,
};

export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#EEF3EC" },
    { media: "(prefers-color-scheme: dark)", color: "#0E1511" },
  ],
};

// Runs before the page paints, so the right theme is on screen from the first frame (no light-to-dark flash).
const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("bb-theme");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t}catch(e){}})()`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${head.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <header className="site-header">
          <div className="bar">
            <BrandLink name={site.name} />
            <SiteNav />
          </div>
        </header>
        {children}
        <footer className="wrap foot">
          <span>{site.name} is not affiliated with Discord.</span>
          <span>
            <Link href="/terms">Terms</Link> · <Link href="/status">Status</Link> · <a href={site.supportUrl}>Support server</a> · <a href={site.githubUrl}>GitHub</a>
          </span>
        </footer>
        <Eggs />
      </body>
    </html>
  );
}
