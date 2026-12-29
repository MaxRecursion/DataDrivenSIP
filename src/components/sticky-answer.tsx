/**
 * On a phone, the answer once its heading has scrolled away. From md the answer and the calendar
 * sit side by side, so there is nothing to keep in view.
 *
 * Hidden again over the footer, which it would otherwise cover. Decorative to a screen reader:
 * it repeats the heading and the chip.
 */
import { useEffect, useState } from "react";
import { ordinal } from "../lib/format";
import { ANSWER_HEADING_ID } from "./answer-block";

export function StickyAnswer({ date, label }: { date: number; label: string }) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const targets = [document.getElementById(ANSWER_HEADING_ID), document.querySelector("footer")];
    const visible = new Set<Element>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      setShown(visible.size === 0);
    });
    for (const target of targets) if (target) observer.observe(target);
    return () => observer.disconnect();
  }, []);

  if (!shown) return null;
  return (
    <div
      data-sticky-answer=""
      aria-hidden="true"
      className="fixed inset-x-0 bottom-0 z-10 flex items-baseline justify-between gap-4 bg-raised px-5 py-3 shadow-bar md:hidden"
    >
      <span className="font-display text-xl">The {ordinal(date)}</span>
      <span className="text-sm text-mute-text">{label}</span>
    </div>
  );
}
