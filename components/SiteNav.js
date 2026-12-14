"use client";
import { BookOpen, GameController, NotePencil, PuzzlePiece, Question, Scroll } from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import AccountMenu from "./AccountMenu";
import StatusDot from "./StatusDot";
import ThemeToggle from "./ThemeToggle";
import { clean, isHere } from "./NavLinks";

const MINIGAMES = "Minigames".split("");
const DESKTOP = "(min-width: 1000px)";

// icon is only shown in the phone menu
const LINKS = [
  { href: "/features", label: "Features", Icon: PuzzlePiece },
  { href: "/catalog", label: "Catalog", Icon: BookOpen },
  { href: "/minigames", label: "Minigames", special: true },
  { href: "/faq", label: "FAQ", Icon: Question },
  { href: "/changelog", label: "Changelog", Icon: NotePencil },
  { href: "/terms", label: "Terms", Icon: Scroll, phoneOnly: true },
];

/** Everything on the right of the logo: links, status, theme switch, account and the phone menu button. */
export default function SiteNav() {
  const path = clean(usePathname());
  const [open, setOpen] = useState(false);
  const burger = useRef(null);
  const menu = useRef(null);

  // close when you navigate
  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    const root = document.documentElement;
    if (!open) {
      root.classList.remove("nav-open");
      return undefined;
    }
    root.classList.add("nav-open");

    const header = document.querySelector(".site-header");
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        burger.current?.focus();
        return;
      }
      if (e.key !== "Tab" || !header) return;
      // keep keyboard focus inside the header while the menu is open
      const items = [...header.querySelectorAll("a[href],button:not([disabled])")].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    const onPointer = (e) => {
      if (header && !header.contains(e.target)) setOpen(false); // tap outside (on the dimmed page)
    };
    const mq = window.matchMedia(DESKTOP);
    const onResize = () => mq.matches && setOpen(false);

    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    mq.addEventListener("change", onResize);
    menu.current?.querySelector("a")?.focus();
    return () => {
      root.classList.remove("nav-open");
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
      mq.removeEventListener("change", onResize);
    };
  }, [open]);

  const cur = (href) => (isHere(path, href) ? "page" : undefined);

  return (
    <>
      <nav id="site-menu" ref={menu} className={`site-nav${open ? " open" : ""}`} aria-label="Main">
        {LINKS.map((l, i) =>
          l.special ? (
            <Link key={l.href} href={l.href} className="nav-mini" aria-label={l.label} aria-current={cur(l.href)} style={{ "--i": i }}>
              <span className="nl-ic" aria-hidden="true"><GameController weight="fill" size="1.25em" /></span>
              <span className="nm-wrap">
                <span className="nm-pill" aria-hidden="true">
                  {MINIGAMES.map((c, n) => (
                    <span key={n} style={{ "--i": n }}>{c}</span>
                  ))}
                </span>
                <span className="nm-eye" aria-hidden="true">
                  <span className="eyes">👀</span>
                </span>
              </span>
            </Link>
          ) : (
            <Link key={l.href} href={l.href} className={`nl${l.phoneOnly ? " phone-only" : ""}`} aria-current={cur(l.href)} style={{ "--i": i }}>
              <span className="nl-ic" aria-hidden="true"><l.Icon weight="fill" size="1.25em" /></span>
              <span className="nl-text">{l.label}</span>
            </Link>
          )
        )}
        <StatusDot current={isHere(path, "/status")} />
      </nav>

      <div className="bar-actions">
        <ThemeToggle />
        <AccountMenu />
      </div>

      <button
        ref={burger}
        type="button"
        className="burger"
        aria-expanded={open}
        aria-controls="site-menu"
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((o) => !o)}
      >
        <i /><i /><i />
      </button>
    </>
  );
}
