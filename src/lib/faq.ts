/**
 * The home page's questions and answers, in one place because they are used twice: rendered on
 * the page, and described to search engines as `FAQPage` structured data (`seo.ts`).
 *
 * That duplication is the whole point of putting them here. Structured data that describes
 * content a reader can't see on the page is against Google's guidelines and is how a site loses
 * rich results rather than earning them — so there is exactly one list, the page renders all of
 * it, and the markup describes what was rendered.
 *
 * The answers are the same ones the product gives elsewhere, including the unflattering one: for
 * most funds the date barely matters, and saying so here is what makes the rest of the page
 * believable.
 *
 * The verdict rule's thresholds are interpolated from `copy.ts` rather than typed out. The first
 * version of this file restated the rule from memory and got it backwards — "noise when either
 * test fails", where `verdictOf` says noise only when both do — which misdescribed 108 marginal
 * funds to every reader and, through the FAQPage markup, to Google. `tests/rules/faq-rule.test.ts`
 * now checks the sentence against `verdictOf`'s own truth table.
 */

import { MIN_WINDOWS, SPREAD_THRESHOLD_PP, STABILITY_THRESHOLD } from "./copy";

export type FaqEntry = { question: string; answer: string };

/**
 * The first rolling 3-year stretch needs 36 months and each later one adds a month, so 24
 * stretches is a little under five years of instalments.
 */
const MIN_HISTORY_YEARS = Math.round((MIN_WINDOWS + 35) / 12);

export const HOME_FAQ: readonly FaqEntry[] = [
  {
    question: "Does the SIP date actually matter?",
    answer:
      "For most funds, barely. The gap between the best and worst date is usually around a tenth " +
      "of a percentage point of XIRR. Missing one instalment nearly always costs more than " +
      "picking the best date over a typical one, so pick a date when the money will be in your " +
      "account and automate it.",
  },
  {
    question: "How is the best date chosen?",
    answer:
      "We simulate a monthly SIP on every date from the 1st to the 28th over the fund's full NAV " +
      "history and work out the XIRR of each, which is its yearly return. The date with the " +
      "highest XIRR is the best date. On a tie, the earlier date is used.",
  },
  {
    question: "What do the labels mean?",
    answer:
      "Two tests decide the label. The first is whether the best and worst dates are more than " +
      `${SPREAD_THRESHOLD_PP} percentage points of XIRR apart. The second is whether the same dates ` +
      "did well in both halves of the fund's history, which needs a correlation above " +
      `${STABILITY_THRESHOLD.toFixed(2)}. A fund that passes neither is labelled "Date barely ` +
      'matters", one that passes one is "Thin edge", and one that passes both is "Date made a ' +
      `difference". With less than about ${MIN_HISTORY_YEARS} years of history, the label is ` +
      '"Too early to tell".',
  },
  {
    question: "Why do the dates stop at the 28th?",
    answer:
      "February has only 28 days in most years. A SIP set for the 29th, 30th or 31st would be " +
      "moved or missed in some months, so those dates can't be compared fairly.",
  },
  {
    question: "Does Tithi tell me which fund to buy?",
    answer:
      "No. It only compares dates within a fund you have already chosen, and it is not investment " +
      "advice. The one list ordered by returns is in the search box: the five funds whose NAV " +
      "rose most over the past month.",
  },
  {
    question: "Where does the data come from?",
    answer:
      "NAVs published by AMFI, fetched from mfapi.in every night. We remove single wrong prices. " +
      "If a fund has a gap longer than 60 days or its unit value was reset, we use only the " +
      "history after that and say so on its page.",
  },
  {
    question: "Will the best date change?",
    answer:
      "It can, because the figures are recalculated every night. When the dates are close " +
      "together, one more month of NAVs can be enough to change it.",
  },
];
