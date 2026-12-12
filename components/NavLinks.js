"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import StatusDot from "./StatusDot";

const MINIGAMES = "Minigames".split("");

const clean = (p) => (p || "/").replace(/\/+$/, "") || "/";
const isHere = (path, href) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

export function BrandLink({ name }) {
  const here = isHere(clean(usePathname()), "/");
  return (
    <Link href="/" className="brand" aria-current={here ? "page" : undefined}>
      {name}
    </Link>
  );
}

export default function NavLinks() {
  const path = clean(usePathname());
  const cur = (href) => (isHere(path, href) ? "page" : undefined);

  return (
    <>
      <Link href="/features" aria-current={cur("/features")}>Features</Link>
      <Link href="/catalog" aria-current={cur("/catalog")}>Catalog</Link>
      <Link href="/minigames" className="nav-mini" aria-label="Minigames" aria-current={cur("/minigames")}>
        <span className="nm-pill" aria-hidden="true">
          {MINIGAMES.map((c, i) => (
            <span key={i} style={{ "--i": i }}>{c}</span>
          ))}
        </span>
        <span className="nm-eye" aria-hidden="true">
          <span className="eyes">👀</span>
        </span>
      </Link>
      <Link href="/faq" aria-current={cur("/faq")}>FAQ</Link>
      <Link href="/changelog" aria-current={cur("/changelog")}>Changelog</Link>
      <Link href="/terms" aria-current={cur("/terms")}>Terms</Link>
      <StatusDot current={isHere(path, "/status")} />
    </>
  );
}
