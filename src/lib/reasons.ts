/**
 * The three figures behind the date: what it returned, how far apart the 28 dates were at all,
 * and what the widest gap is worth in rupees. The third usually deflates the first two, which is
 * the point of showing them together.
 *
 * Pure, like the rest of /lib. Nothing here re-derives a figure that copy.ts or answer.ts has
 * already computed, so the facts cannot disagree with the sentences beside them.
 */
import type { FundArtifact } from "../../shared/artifacts";
import type { Answer } from "./answer";
import { xirrExtremes } from "./compare";
import { SETTLED_INSTALMENTS, SPREAD_THRESHOLD_PP, type AnswerCopy } from "./copy";
import { formatPp, formatRupees, formatXirr, ordinal } from "./format";

export type Reason = {
  title: string;
  /** Already formatted, and carrying its own unit. */
  figure: string;
  sub: string;
  /**
   * The rupee figure counts up during the reveal (PLAN.md §8.2). The other two are static: a
   * percentage ticking upward reads as a rate changing, which is exactly what it is not.
   */
  ticker?: { value: number };
};

/**
 * What the gap means. A gap on a short history is qualified by the length of that history
 * instead of being measured against the threshold (D21): it can't be told apart from chance at
 * any size, so "above 0.25 pp" would read as evidence the fund doesn't have. The other test, the
 * order of dates, is in "How confident is this?", beside its own meter.
 */
function gapMeaning(fund: FundArtifact, reading: AnswerCopy["reading"]): string {
  if (reading === "early") return "With a history this short, a gap this size can be chance.";
  if (fund.verdict !== "noise" && fund.instalments < SETTLED_INSTALMENTS) {
    return "With under eight years of history, a gap this size can still be chance.";
  }
  const side = fund.spreadPp > SPREAD_THRESHOLD_PP ? "Above" : "Below";
  return `${side} the ${SPREAD_THRESHOLD_PP} pp that suggests the date matters.`;
}

export function reasonTiles(fund: FundArtifact, answer: Answer, copy: AnswerCopy): Reason[] {
  const { lowest } = xirrExtremes(fund, answer);
  const { pair, monthly, years, share, grewTo } = copy.rupeeParts;
  const typical =
    answer.edgePp === 0
      ? "A typical date had the same."
      : `A typical date was ${formatPp(answer.edgePp).replace("pp", "percentage points (pp)")} lower.`;

  return [
    {
      title: "Highest XIRR of the 28 dates",
      figure: `${formatXirr(answer.result.xirr)}%`,
      // The two terms the rest of the page leans on, each explained where it is first used.
      sub: `XIRR is the yearly return. ${typical}`,
    },
    {
      title: "Gap between best and worst date",
      figure: formatPp(fund.spreadPp),
      sub: `The ${ordinal(lowest.d)} was lowest. ${gapMeaning(fund, copy.reading)}`,
    },
    {
      title: "Biggest gap in rupees",
      figure: formatRupees(copy.rupeeGap),
      sub: `Between ${pair}, on ${monthly} a month for ${years}. That is ${share} of the ${grewTo} it grew to.`,
      ticker: { value: copy.rupeeGap },
    },
  ];
}
