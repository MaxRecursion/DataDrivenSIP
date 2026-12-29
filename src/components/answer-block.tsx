/**
 * The answer, as one card: the date at display size, what it is worth in a word and a sentence,
 * and the three figures behind that. The strings come from copy.ts and reasons.ts; this file only
 * decides where they sit, so no number is derived twice.
 *
 * Static, apart from the one rupee figure that counts up. The heading is plain text at full
 * opacity because it is the one thing a reader came for; the reveal animates the calendar beside
 * this card, never the card's own text.
 */
import type { ReactNode } from "react";
import type { Verdict } from "../../shared/artifacts";
import type { AnswerCopy, Reading } from "../lib/copy";
import { formatRupees, ordinal } from "../lib/format";
import type { Reason } from "../lib/reasons";
import { SCHEDULE, TICKER_MS } from "../lib/sequence";
import type { Reveal } from "../lib/use-reveal";
import { cn } from "../lib/utils";
import { RupeeTicker } from "./rupee-ticker";

/**
 * The fund page moves focus here after a fund is chosen (PLAN.md §6.6), so the reader lands on
 * the answer rather than at the top of a page that changed under them. An id rather than a
 * forwarded ref: only one answer is ever on the page, so a fixed id can't collide.
 */
export const ANSWER_HEADING_ID = "answer-heading";

/** Colour only where the history shows something. A date that barely matters stays neutral. */
const NEUTRAL = "bg-surface";
const THIN = "bg-[color-mix(in_srgb,var(--down)_24%,var(--raised))]";
const TAG: Record<Reading, string> = {
  early: NEUTRAL,
  level: NEUTRAL,
  unsteady: THIN,
  slight: THIN,
  clear: "bg-[color-mix(in_srgb,var(--up)_28%,var(--raised))]",
};

type AnswerBlockProps = {
  copy: AnswerCopy;
  /** The date the page answers with, 1-28. */
  answerDate: number;
  verdict: Verdict;
  reasons: Reason[];
  /** What the reader saw here last time, when it was a different date. */
  shift: string | null;
  /** The reveal in flight, or null to render the final figure at once (§8.3, D10c). */
  reveal?: Reveal;
  /** The card's one control. */
  action: ReactNode;
};

export function AnswerBlock({
  copy,
  answerDate,
  verdict,
  reasons,
  shift,
  reveal = null,
  action,
}: AnswerBlockProps) {
  return (
    <section className="flex flex-col gap-4 rounded-3xl bg-raised p-5 [container-type:inline-size] lg:p-6 2xl:gap-3 2xl:p-5">
      {/*
       * The screen-reader substitute for the calendar, which is aria-hidden. A status is a polite,
       * atomic live region, so the whole sentence is re-read when a reader moves from one fund to
       * another. Content present at load isn't announced, so a cold page stays quiet.
       */}
      <p role="status" className="sr-only">
        {copy.srSummary}
      </p>

      <div>
        <p className="text-sm text-mute-text">Best SIP date</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
          {/*
           * Sized off the card, not the window, so one rule fits every column. Programmatic focus
           * draws no ring in most browsers, which is right after a selection, but a keyboard
           * reader who tabs back to it should see where they are.
           */}
          <h2
            id={ANSWER_HEADING_ID}
            tabIndex={-1}
            className="text-[clamp(3.25rem,16cqi,5rem)] leading-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-marigold"
          >
            The {ordinal(answerDate)}
          </h2>
          <span
            data-verdict={verdict}
            className={cn("rounded-full px-3 py-1.5 text-sm leading-none font-semibold", TAG[copy.reading])}
          >
            {copy.label}
          </span>
        </div>
      </div>

      {/*
       * Every line here is a function of the fund alone, so the prerendered HTML and the client
       * render are identical and nothing swaps under the reader (D13: CLS 0).
       */}
      <p data-answer-copy className="text-pretty">
        {copy.headline}
      </p>

      <dl data-reasons="" className="divide-y divide-line border-y border-line">
        {reasons.map((reason) => (
          <div key={reason.title} className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1 py-3 2xl:py-2.5">
            <dt className="text-sm font-medium">{reason.title}</dt>
            <dd className="tabular font-display text-xl leading-none">
              {reason.ticker ? (
                <RupeeTicker
                  value={reason.ticker.value}
                  format={formatRupees}
                  reveal={reveal?.generation ?? null}
                  delayMs={SCHEDULE.ticker!.start}
                  durationMs={TICKER_MS}
                />
              ) : (
                reason.figure
              )}
            </dd>
            <dd className="col-span-2 text-sm text-pretty text-mute-text">{reason.sub}</dd>
          </div>
        ))}
      </dl>

      <p className="text-sm">{copy.mattersGlance}</p>

      {copy.caveats.map((caveat) => (
        <p key={caveat} data-caveat="" className="text-sm text-mute-text">
          {caveat}
        </p>
      ))}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {action}
        {shift === null ? null : (
          <p data-named-shift="" className="text-sm text-mute-text">
            {shift}
          </p>
        )}
      </div>
    </section>
  );
}
