/**
 * One row of a list that opens in place: a question on the home page, a category on /funds.
 *
 * Native `<details>`, because the closed content has to be in the prerendered HTML. The questions
 * are described to search engines as FAQPage markup and the directory is what links the fund pages
 * together (CLAUDE.md), so neither can wait for a click to exist. The fund page's sections use
 * Radix for the opposite reason: a closed one must not load its charts.
 */
import type { ReactNode } from "react";
import { Chevron } from "./chevron";

export function DetailsRow({
  id,
  level: Heading,
  title,
  count,
  children,
}: {
  id?: string;
  /** Where the row sits in the page's outline. */
  level: "h2" | "h3";
  title: string;
  /** How many things are inside, when that helps decide whether to open it. */
  count?: number;
  children: ReactNode;
}) {
  return (
    <details id={id} className="group scroll-mt-4 border-b border-line last:border-b-0">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold [&::-webkit-details-marker]:hidden">
        <Heading className="flex-1 font-sans text-base font-medium tracking-normal">{title}</Heading>
        {count === undefined ? null : <span className="tabular text-sm text-mute-text">{count}</span>}
        <Chevron className="group-open:rotate-180" />
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  );
}
