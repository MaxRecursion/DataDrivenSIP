/**
 * The three disclosure sections (PLAN.md §6.5, D7, D21).
 *
 * These are the sections a reader opens when they don't believe the headline, so they are
 * written to survive that reading. Every sentence is a fact this fund's own artifact carries:
 * nothing here is a rule of thumb, an average across funds, or an assertion the page can't
 * show the working for.
 *
 * Pure and total, like copy.ts: it reads the artifact and the pick and returns strings. It never
 * formats a number itself and never throws, because a thrown disclosure would take down a page
 * whose headline was fine.
 */
import type { FundArtifact } from "../../shared/artifacts";
import type { Answer } from "./answer";
import { formatLakh, formatPp, formatRupees, formatScore, ordinal } from "./format";

export type DisclosureCopy = {
  /** Under the chart. The chart's y-axis is zoomed, so this states what it is zoomed into. */
  chartCaption: string;
  /** "How confident is this?", in order. Only the lines that apply to this fund. */
  confidence: string[];
  /** "What a missed instalment costs", in order. */
  matters: string[];
};

/** The SIP the rupee figures are simulated on, matching copy.ts. */
const NOTIONAL_MONTHLY = 10_000;

/** Mirrors STABILITY_THRESHOLD in pipeline/analysis/verdict.ts. */
const STABILITY_THRESHOLD = 0.6;

const median = (values: number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  const upper = sorted[middle] ?? 0;
  return sorted.length % 2 === 1 ? upper : ((sorted[middle - 1] ?? upper) + upper) / 2;
};

/**
 * Stability in plain words. It is the correlation between how the dates ranked in the first half
 * of the history and in the second, so it answers "did the same dates keep doing well?" — and a
 * negative one, which the threshold alone would hide, means the order reversed.
 */
function stabilityLine(fund: FundArtifact): string {
  if (fund.stability === null) {
    return "There isn't enough variation in this fund's history to check whether the same dates kept doing well.";
  }

  const scale =
    "We ranked the dates in each half of the history. A score of 1 means the order repeated, 0 means no pattern, and below 0 means it reversed.";
  const score = formatScore(fund.stability);

  if (fund.stability > STABILITY_THRESHOLD) return `${scale} At ${score}, the order repeated.`;
  if (fund.stability < 0) return `${scale} At ${score}, it reversed, which is what chance looks like.`;
  return `${scale} At ${score}, it didn't really repeat.`;
}

/**
 * D21's comparison, shown rather than asserted: this fund's gap beside the typical gap for a fund
 * with as much history. Without the second number the first one means nothing — 0.77 pp is
 * ordinary at 40 months and remarkable at 200.
 */
function cohortLine(fund: FundArtifact): string {
  if (fund.cohortSpreadPp === null) {
    return "Too few funds have this much history to say what gap between dates is typical.";
  }

  const typical = `Funds with this much history typically have a gap of about ${formatPp(fund.cohortSpreadPp)} between dates.`;
  if (fund.spreadPp > fund.cohortSpreadPp * 1.5) {
    return `${typical} This one's is wider, so length alone doesn't explain it.`;
  }
  if (fund.spreadPp < fund.cohortSpreadPp * 0.67) return `${typical} This one's is narrower.`;
  return `${typical} This one's is close to that, so most of it comes with the length of the history.`;
}

/**
 * How often each date actually led. The artifact publishes this as `w`, and the date is named on
 * its full-history XIRR rather than on leading, so the two can disagree — and where they do,
 * this says so. A reader who opens this section to check the headline deserves to find the
 * awkward number rather than a tidied one.
 */
function leaderLine(fund: FundArtifact, answer: Answer): string {
  if (fund.windows === 0) {
    return "This fund is too young to compare its dates over 3-year stretches.";
  }

  const best = fund.dates.reduce((leader, row) => (row.w > leader.w ? row : leader), answer.result);
  const own = `Across ${fund.windows} rolling 3-year stretches, the ${ordinal(answer.date)} led ${answer.result.w.toFixed(0)}`;

  if (best.d === answer.date) return `${own}, more than any other date.`;
  return `${own} and the ${ordinal(best.d)} led ${best.w.toFixed(0)}. The date is picked on the whole history, so it isn't always the one that led most often.`;
}

function confidenceLines(fund: FundArtifact, answer: Answer): string[] {
  const lines = [stabilityLine(fund), cohortLine(fund), leaderLine(fund, answer)];

  // On any other verdict the answer card has already said it (copy.ts).
  if (!fund.metricsAgree && fund.verdict === "noise") {
    lines.push(
      "The date with the highest XIRR and the date that ended with the most money are different here, another sign the gap is chance.",
    );
  }

  if (fund.confidence === "reduced") {
    lines.push(
      fund.trimmedFrom === undefined
        ? `Confidence is reduced because ${fund.instalments} months leaves too few separate 3-year stretches for these figures to settle.`
        : "Confidence is reduced because part of the history is missing. These figures cover only what is left.",
    );
  }

  return lines;
}

export type MattersFigures = {
  /** The best date's final value minus the median date's, in rupees. Can be negative. */
  edgeRupees: number;
  /** What one ₹10,000 instalment has been worth today, averaged across the history. */
  perInstalment: number;
  /** Total notional money put in over the history. */
  invested: number;
};

/**
 * The two rupee figures "What a missed instalment costs" weighs against each other. Exported so the
 * sentence and the bar chart beside it are one calculation, not two that happen to agree.
 */
export function mattersFigures(fund: FundArtifact, answer: Answer): MattersFigures {
  const middle = median(fund.dates.map((row) => row.corpus));
  const meanCorpus = fund.dates.reduce((total, row) => total + row.corpus, 0) / fund.dates.length;
  return {
    edgeRupees: Math.round(answer.result.corpus - middle),
    perInstalment: Math.round(meanCorpus / fund.instalments),
    invested: fund.instalments * NOTIONAL_MONTHLY,
  };
}

function mattersLines(fund: FundArtifact, answer: Answer): string[] {
  const { edgeRupees, perInstalment, invested } = mattersFigures(fund, answer);
  const nth = `the ${ordinal(answer.date)}`;
  const sip = `In a simulated SIP of ${formatRupees(NOTIONAL_MONTHLY)} a month, ${formatLakh(invested)} in all,`;

  // The date is named on its rate of return, and the highest rate doesn't have to be the highest
  // rupee total. Printing a shortfall as a gain would be a lie.
  const edge =
    edgeRupees > 0
      ? `${sip} ${nth} ended about ${formatRupees(edgeRupees)} above a typical date.`
      : `${sip} ${nth} ended ${formatRupees(-edgeRupees)} below a typical date, despite its higher XIRR.`;

  // D7: an average alone reads as a promise, so it never appears without its range.
  const missed = `One instalment has been worth ${formatRupees(perInstalment)} today on average, and anywhere from ${formatRupees(fund.instalmentLow)} to ${formatRupees(fund.instalmentHigh)} depending on the month. That average is not a promise about yours.`;

  // The one thing no arithmetic on this page knows is when the reader is paid.
  const timing =
    "All of this assumes the money is in your account on the date you pick. A SIP that bounces is a missed instalment.";

  return [edge, missed, timing];
}

export function disclosureCopy(fund: FundArtifact, answer: Answer): DisclosureCopy {
  return {
    chartCaption: `The axis is zoomed in. The shortest and tallest bars are ${formatPp(fund.spreadPp)} of XIRR apart.`,
    confidence: confidenceLines(fund, answer),
    matters: mattersLines(fund, answer),
  };
}
