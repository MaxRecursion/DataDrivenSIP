/**
 * Short decision copy: any date against the best one, today against the best one, and a one-line
 * share string. Pure. None of this chooses the date — pickAnswer still does.
 */
import type { DateResult, FundArtifact } from "../../shared/artifacts";
import type { Answer } from "./answer";
import { verdictLabel } from "./copy";
import { formatPp, formatRupees, ordinal } from "./format";

/** Dates with the highest and lowest XIRR. Ties go to the earlier date. */
export function xirrExtremes(fund: FundArtifact, answer: Answer): { highest: DateResult; lowest: DateResult } {
  let highest = fund.dates[0] ?? answer.result;
  let lowest = highest;
  for (const date of fund.dates) {
    if (date.xirr > highest.xirr || (date.xirr === highest.xirr && date.d < highest.d)) highest = date;
    if (date.xirr < lowest.xirr || (date.xirr === lowest.xirr && date.d < lowest.d)) lowest = date;
  }
  return { highest, lowest };
}

/** "a 0.10 pp lower XIRR than the 26th". The best date is the highest, so it is never "higher". */
function behind(best: DateResult, other: DateResult): string {
  const gap = best.xirr - other.xirr;
  const than = `the ${ordinal(best.d)}`;
  return gap === 0 ? `the same XIRR as ${than}` : `a ${formatPp(gap)} lower XIRR than ${than}`;
}

/** The reader's own date against the best one, in XIRR and then in rupees. */
export function compareDayCopy(best: DateResult, other: DateResult): string {
  if (other.d === best.d) return `The ${ordinal(best.d)} is this fund's best SIP date.`;
  const rupees = other.corpus - best.corpus;
  // The highest rate and the highest total can be different dates, so the two can point opposite ways.
  const money =
    rupees === 0
      ? "and ended level"
      : `${rupees < 0 ? "and" : "but"} ended ${formatRupees(Math.abs(rupees))} ${rupees < 0 ? "lower" : "higher"}`;
  return (
    `The ${ordinal(other.d)} has ${behind(best, other)}, ${money} on ₹10,000 a month. ` +
    // The cost of moving, stated as a fact beside the gap. It doesn't say whether moving is worth it.
    "Moving a SIP takes a fund house form."
  );
}

/** What stands in for a comparison until the reader names a date of their own. */
export function todayCopy(today: number, best: DateResult, row: DateResult | undefined): string {
  if (today > 28 || row === undefined) {
    return "Today isn't a SIP date, so the calendar is compared with the 28th.";
  }
  if (today === best.d) return `Today, the ${ordinal(today)}, is this fund's best SIP date.`;
  return `Today, the ${ordinal(today)}, has ${behind(best, row)}.`;
}

export function shareCopy(fund: FundArtifact, answer: Answer): string {
  const label = verdictLabel(fund, answer).toLowerCase();
  return `${fund.name}: best SIP date is the ${ordinal(answer.date)} (${label}, ${formatPp(fund.spreadPp)} between best and worst). Not advice.`;
}

/** Local last-visit note. Not a quarter-on-quarter log — we have no published history of picks. */
export function namedDayShiftCopy(previous: number, current: number): string | null {
  if (previous === current) return null;
  return `When you last visited, this was the ${ordinal(previous)}.`;
}
