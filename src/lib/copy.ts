/**
 * The sentences that sit around the answer (PLAN.md D7, D1, D21).
 *
 * This is where the product is honest or isn't. Every line here is bounded by what the
 * artifact actually measured: the headline never claims more than the verdict supports, the
 * caveats say out loud when a number is likely to be an artifact of a short history, and the
 * rupee line names the dates it is comparing rather than leaving "the spread" abstract.
 *
 * Pure and total. It reads the artifact and the pick, and returns strings; it never formats a
 * number itself (format.ts does that) and never throws, because a thrown copy function would
 * take the whole page down over a rounding case.
 */
import type { DateResult, FundArtifact } from "../../shared/artifacts";
import type { Answer } from "./answer";
import { mattersFigures } from "./disclosure";
import {
  formatLakh,
  formatNavDate,
  formatPercentOfValue,
  formatRupees,
  formatYears,
  formatYearsOfMonths,
  ordinal,
} from "./format";

/**
 * What a fund's history supports saying about its date. The chip and the sentence under it are
 * both written from this one value, so they can't disagree. They used to: the chip read the raw
 * verdict while the sentence checked the length of the history first, so 237 funds showed "Thin
 * edge" above "too little history to tell".
 */
export type Reading = "early" | "level" | "unsteady" | "slight" | "clear";

/** The already-formatted pieces of the rupee fact (reasons.ts). */
export type RupeeParts = {
  /** "the 7th and the 22nd" — the highest- and lowest-value dates, in that order. */
  pair: string;
  /** The notional monthly instalment, formatted: "₹10,000". */
  monthly: string;
  /** The gap as a share of the closing corpus: "12.3%". */
  share: string;
  /** What the highest-value date grew to: "₹24.5 lakh". */
  grewTo: string;
  /** The span the instalments cover: "13.7 years". */
  years: string;
};

export type AnswerCopy = {
  reading: Reading;
  /** The chip beside the date. */
  label: string;
  /** Why the chip says that. The date itself is the heading, so it isn't restated here. */
  headline: string;
  caveats: string[];
  /** The gap between the highest- and lowest-value dates, which the reveal counts up (§8.2). */
  rupeeGap: number;
  rupeeParts: RupeeParts;
  /** The date's worth against one missed instalment: the comparison a reader can act on. */
  mattersGlance: string;
  srSummary: string;
};

/**
 * Mirrors SPREAD_THRESHOLD_PP and STABILITY_THRESHOLD in pipeline/analysis/verdict.ts. The app
 * never imports pipeline code, so the two copies are kept honest by a test that recomputes the
 * verdict of real published funds from these values. The thresholds are frozen: moving them
 * needs explicit approval (CLAUDE.md), and copy.ts is not where that would happen.
 */
export const SPREAD_THRESHOLD_PP = 0.25;
export const STABILITY_THRESHOLD = 0.6;

/**
 * Under this, the answer's lead over the middle of the month is smaller than the resolution the
 * page prints, so every verdict falls back to the noise line. Claiming an edge the reader can't
 * see rounded to two decimals is exactly the overclaiming these rows exist to stop.
 */
export const MIN_EDGE_PP = 0.005;

/**
 * Eight years of monthly instalments. Below this the spread is largely a function of how much
 * history there is rather than of the fund (D21), and the copy says so.
 */
export const SETTLED_INSTALMENTS = 96;

/**
 * Mirrors MIN_WINDOWS in pipeline/analysis/verdict.ts. Fewer rolling windows than this and the
 * date question has no answer worth giving, whatever the verdict arithmetic produced.
 *
 * This, rather than `confidence`, is what selects the short-history headline. D7 wrote that row
 * when "reduced" could only mean a short history; D21 then made every trimmed fund reduced
 * however long the surviving series is, which withheld the verdict from eight funds carrying 97
 * to 128 windows. Confidence still drives the "How confident is this?" section.
 */
export const MIN_WINDOWS = 24;

/** The SIP the rupee figures are simulated on. Notional, and the copy says that too (D1). */
const NOTIONAL_MONTHLY = 10_000;

/**
 * The dates with the highest and lowest final value. These are the rupee extremes, not the
 * XIRR extremes: for Kotak they are the 1st and the 20th, where the XIRR extremes are the 26th
 * and the 9th (D1). A tie keeps the earlier date, since `dates` runs 1 to 28.
 *
 * Every artifact carries 28 dates; the fallback to the answer's own row only keeps this total.
 */
function corpusExtremes(fund: FundArtifact, answer: Answer): { highest: DateResult; lowest: DateResult } {
  let highest = fund.dates[0] ?? answer.result;
  let lowest = highest;
  for (const date of fund.dates) {
    // Tie on the date, not on array position: the pipeline's convention is the lowest `d`, and
    // relying on `dates` being sorted would make this quietly wrong the day it isn't.
    if (date.corpus > highest.corpus || (date.corpus === highest.corpus && date.d < highest.d)) highest = date;
    if (date.corpus < lowest.corpus || (date.corpus === lowest.corpus && date.d < lowest.d)) lowest = date;
  }
  return { highest, lowest };
}

/**
 * In precedence order: a row is reached only when every row above it has been ruled out, which
 * is what keeps a short history from ever being described as a date effect.
 */
export function readingOf(
  fund: Pick<FundArtifact, "verdict" | "windows" | "spreadPp" | "stability">,
  answer: Pick<Answer, "edgePp">,
): Reading {
  if (fund.windows < MIN_WINDOWS) return "early";
  if (fund.verdict === "noise" || answer.edgePp <= MIN_EDGE_PP) return "level";
  if (fund.verdict === "meaningful") return "clear";

  // Marginal means exactly one test passed. An artifact that says otherwise is stale against
  // these constants, and the quietest reading is the one to fall back to. An unknown stability
  // is never read as stable, matching the engine.
  const wide = fund.spreadPp > SPREAD_THRESHOLD_PP;
  const stable = fund.stability !== null && fund.stability > STABILITY_THRESHOLD;
  if (wide && !stable) return "unsteady";
  if (stable && !wide) return "slight";
  return "level";
}

const LABELS: Record<Reading, string> = {
  early: "Too early to tell",
  level: "Date barely matters",
  unsteady: "Thin edge",
  slight: "Thin edge",
  clear: "Date made a difference",
};

export function verdictLabel(...of: Parameters<typeof readingOf>): string {
  return LABELS[readingOf(...of)];
}

function headlineFor(fund: FundArtifact, reading: Reading): string {
  switch (reading) {
    case "early":
      // A fund whose series was cut says which of the two things is wrong with it, since "too
      // little history" would hide that some of it was thrown away.
      return fund.trimmedFrom !== undefined
        ? `Part of this fund's history couldn't be used, and the ${fund.instalments} months left are too few to tell whether the date matters.`
        : `${fund.instalments} months of history is too little to tell whether the date matters.`;
    case "level":
      return "The 28 dates finished so close together that the difference is more likely chance than a pattern.";
    case "unsteady":
      return "The gap between dates is wide, but the same dates didn't keep doing well, so the pattern may not hold.";
    case "slight":
      return "The same dates kept doing well across the history, but by very little.";
    case "clear":
      return `The same dates kept doing well over ${formatYears(fund.navFrom, fund.navTo)}, and the gap between them is wide enough to notice.`;
  }
}

/**
 * The lines at the foot of the card, each one only when it applies. The short-history warning
 * (D21) isn't here: it sits beside the gap it qualifies, in reasons.ts.
 */
function caveatsFor(fund: FundArtifact, reading: Reading): string[] {
  const caveats: string[] = [];

  // Two metrics disagreeing is itself evidence of chance. The first two readings have already
  // said that, so the line would only repeat it.
  if (!fund.metricsAgree && reading !== "level" && reading !== "early") {
    caveats.push(
      "The date with the highest XIRR and the date with the highest final value are different here, which suggests the gap is chance.",
    );
  }

  // The page must never present a truncated series as the fund's whole life (CLAUDE.md).
  if (fund.trimmedFrom !== undefined) {
    caveats.push(
      `NAVs before ${formatNavDate(fund.trimmedFrom)} are left out because of a long gap or a change in unit value, so this is not the fund's whole life.`,
    );
  }

  return caveats;
}

/** Compares this fund's own two numbers: D7 rules out asserting it universally. */
export function mattersGlance(perInstalment: number, edgeRupees: number): string {
  return perInstalment > Math.abs(edgeRupees)
    ? "Missing one instalment costs more than this date gains over a typical one."
    : "For this fund, the date made at least as much difference as one missed instalment.";
}

/**
 * The rupee framing (D1). It names the two dates being compared, and divides the gap by the
 * highest corpus so "% of what it grew to" has a base.
 */
function rupeesFor(fund: FundArtifact, answer: Answer): { gap: number; parts: RupeeParts } {
  const { highest, lowest } = corpusExtremes(fund, answer);
  // The gap between the two rows this names, not fund.spreadRupees: the artifact rounds every
  // corpus independently, so for 237 of 994 funds the published spread is not the difference of
  // these two figures, and the page would fail a reader's own subtraction.
  const gap = highest.corpus - lowest.corpus;
  return {
    gap,
    parts: {
      pair: `the ${ordinal(highest.d)} and the ${ordinal(lowest.d)}`,
      monthly: formatRupees(NOTIONAL_MONTHLY),
      share: formatPercentOfValue(highest.corpus > 0 ? gap / highest.corpus : 0),
      grewTo: formatLakh(highest.corpus),
      // From the instalments, which is what the rupee figures were simulated over, not from the
      // NAV history. The two differ for 457 funds.
      years: formatYearsOfMonths(fund.instalments),
    },
  };
}

export function answerCopy(fund: FundArtifact, answer: Answer): AnswerCopy {
  const reading = readingOf(fund, answer);
  const rupees = rupeesFor(fund, answer);
  const figures = mattersFigures(fund, answer);
  return {
    reading,
    label: LABELS[reading],
    headline: headlineFor(fund, reading),
    caveats: caveatsFor(fund, reading),
    rupeeGap: rupees.gap,
    rupeeParts: rupees.parts,
    mattersGlance: mattersGlance(figures.perInstalment, figures.edgeRupees),
    // What a screen reader gets in place of the grid, which is aria-hidden.
    srSummary: `Best SIP date: the ${ordinal(answer.date)}.`,
  };
}
