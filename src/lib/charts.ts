/**
 * The numbers behind the ApexCharts visuals in the disclosure sections. Pure: every figure is
 * one the artifact already carries, reshaped for a chart — nothing here is computed from a NAV
 * history, and nothing compares one fund with another.
 */
import type { FundArtifact } from "../../shared/artifacts";

/**
 * The stability score as the length of a bar, 0 to 100, so 0.62 fills 62% and the 0.60 threshold
 * sits at 60. A negative score draws no bar at all: the order reversed, and none of it repeated.
 * Mapping −1..1 onto the bar instead drew a score of 0.10, which is next to nothing, as more than
 * half full. Null stays null, so a chart can say "not measurable" instead of a confident zero.
 */
export function stabilityPercent(stability: number | null): number | null {
  return stability === null ? null : Math.max(0, stability) * 100;
}

/** A 0-to-1 share as a percentage, null when there were no stretches to take a share of. */
export function sharePercent(share: number | null): number | null {
  return share === null ? null : share * 100;
}

/**
 * How many rolling stretches each date led outright (`w`), in date order, plus the position
 * of the best date so the chart can mark it. Null for a fund with no rolling windows, where
 * every count would be a meaningless zero.
 */
export function ledSeries(
  fund: FundArtifact,
  answerDate: number,
): { dates: number[]; led: number[]; highlight: number } | null {
  if (fund.windows === 0) return null;
  const rows = [...fund.dates].sort((a, b) => a.d - b.d);
  return {
    dates: rows.map((row) => row.d),
    led: rows.map((row) => row.w),
    highlight: rows.findIndex((row) => row.d === answerDate),
  };
}
