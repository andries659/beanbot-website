"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import NavLinks, { BrandLink } from "./NavLinks";
import ThemeToggle from "./ThemeToggle";
import AccountMenu from "./AccountMenu";

// The site header. On wide screens the links sit in the bar; on narrow ones they fold into a dropdown
// opened by the menu button. The dropdown closes on navigation, Escape, a tap outside, or when the window grows.
export default function SiteHeader({ name }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  const root = useRef(null);
  const button = useRef(null);

  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    const onPointer = (e) => {
      if (root.current && !root.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 981px)");
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return (
    <header className="site-header" ref={root} data-open={open}>
      <div className="bar">
        <BrandLink name={name} />
        <nav id="site-nav" aria-label="Main">
          <NavLinks />
        </nav>
        <div className="bar-actions">
          <ThemeToggle />
          <AccountMenu />
          <button
            ref={button}
            type="button"
            className="menu-btn"
            aria-expanded={open}
            aria-controls="site-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            <span aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
