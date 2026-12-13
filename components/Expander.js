"use client";
import { useRef } from "react";

// A <details> that slides open and closed in every browser.
export default function Expander({ children, ...props }) {
  const ref = useRef(null);
  const anim = useRef(null);
  const closing = useRef(false);

  function onClick(e) {
    const summary = e.target.closest("summary");
    const el = ref.current;
    if (!summary || summary.parentElement !== el || !el.animate) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    e.preventDefault();

    const from = el.offsetHeight; // read before cancel so a quick second click doesn't jump
    anim.current?.cancel();
    const opening = !el.open || closing.current;
    closing.current = !opening;
    if (opening) el.open = true;
    const style = getComputedStyle(el);
    const border = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
    const to = opening ? el.offsetHeight : summary.offsetHeight + border;

    el.style.overflow = "hidden";
    anim.current = el.animate({ height: [`${from}px`, `${to}px`] }, { duration: 350, easing: "cubic-bezier(.2,.8,.2,1)" });
    anim.current.onfinish = () => {
      if (!opening) el.open = false;
      closing.current = false;
      el.style.overflow = "";
    };
  }

  return (
    <details ref={ref} onClick={onClick} {...props}>
      {children}
    </details>
  );
}
