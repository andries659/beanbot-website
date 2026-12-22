"use client";
import { useLayoutEffect, useRef } from "react";

// A text box that grows as you type (works in every browser, phones included) and can
// also be dragged taller on desktop. `singleLine` keeps line breaks out of the value.
export default function TextBox({ value, onChange, singleLine = false, ...props }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    // only ever grows, so a size you dragged to is kept
    if (el && el.scrollHeight > el.clientHeight) el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [value]);

  return (
    <textarea
      {...props}
      ref={ref}
      className="panel-text"
      rows={singleLine ? 1 : 3}
      value={value}
      onKeyDown={(e) => singleLine && e.key === "Enter" && e.preventDefault()}
      onChange={(e) => onChange(singleLine ? e.target.value.replace(/[\r\n]+/g, " ") : e.target.value)}
    />
  );
}
