import { describe, expect, it } from "vitest";
import type { DateResult, FundArtifact } from "../../shared/artifacts";
import { pickAnswer } from "./answer";
import { answerCopy, SETTLED_INSTALMENTS, SPREAD_THRESHOLD_PP } from "./copy";
import { reasonTiles } from "./reasons";

const dateAt = (d: number, over: Partial<DateResult> = {}): DateResult => ({
  d,
  xirr: 20,
  corpus: 1_000_000,
  meanPct: 50,
  topQ: 0.25,
  w: 4,
  ...over,
});

/**
 * A fund whose 28 dates run 20.000 up to 20.270, so the highest is the 28th, the lowest the
 * 1st, and the median sits in the middle where the edge can be checked against it.
 */
const fund = (over: Partial<FundArtifact> = {}): FundArtifact => ({
  code: 1,
  name: "A Fund - Direct Plan - Growth",
  house: "A House",
  category: "Equity",
  navFrom: "2013-01-03",
  navTo: "2026-09-15",
  instalments: 164,
  dates: Array.from({ length: 28 }, (_, i) => dateAt(i + 1, { xirr: 20 + i * 0.01, corpus: 1_000_000 + i * 1_000 })),
  spreadPp: 0.27,
  spreadRupees: 27_000,
  stability: 0.5,
  metricsAgree: true,
  verdict: "noise",
  windows: 100,
  confidence: "full",
  instalmentLow: 9_000,
  instalmentHigh: 20_000,
  cohortSpreadPp: 0.06,
  ...over,
});

const tilesFor = (over: Partial<FundArtifact> = {}) => {
  const f = fund(over);
  const answer = pickAnswer(f);
  return { tiles: reasonTiles(f, answer, answerCopy(f, answer)), answer, f };
};

describe("reasonTiles", () => {
  it("names three figures, in reading order", () => {
    const { tiles } = tilesFor();
    expect(tiles.map((t) => t.title)).toEqual([
      "Highest XIRR of the 28 dates",
      "Gap between best and worst date",
      "Biggest gap in rupees",
    ]);
  });

  it("prints the best date's own XIRR and its lead over the median, and says what the terms mean", () => {
    const { tiles } = tilesFor();
    expect(tiles[0]!.figure).toBe("20.270%");
    // The 28 run 20.000..20.270, so the median is the mean of the 14th and 15th: 20.135.
    expect(tiles[0]!.sub).toBe(
      "XIRR is the yearly return. A typical date was 0.14 percentage points (pp) lower.",
    );
  });

  it("doesn't print a lead of zero when a typical date did as well", () => {
    const dates = Array.from({ length: 28 }, (_, i) => dateAt(i + 1, { xirr: i === 0 ? 19 : 20 }));
    expect(tilesFor({ dates }).tiles[0]!.sub).toBe("XIRR is the yearly return. A typical date had the same.");
  });

  it("carries the gap with the date at the far end of it", () => {
    const { tiles } = tilesFor();
    expect(tiles[1]!.figure).toBe("0.27 pp");
    expect(tiles[1]!.sub).toContain("The 1st was lowest.");
  });

  it("counts the rupee figure up, and leaves the other two still", () => {
    const { tiles } = tilesFor();
    expect(tiles[0]!.ticker).toBeUndefined();
    expect(tiles[1]!.ticker).toBeUndefined();
    expect(tiles[2]!.ticker).toEqual({ value: 27_000 });
    expect(tiles[2]!.figure).toBe("₹27,000");
  });

  it("states the pair, the instalment, the span and the base behind the rupee gap", () => {
    expect(tilesFor().tiles[2]!.sub).toBe(
      "Between the 28th and the 1st, on ₹10,000 a month for 13.7 years. That is 2.6% of the ₹10.3 lakh it grew to.",
    );
  });
});

describe("what the gap is said to mean", () => {
  const sub = (over: Partial<FundArtifact>) => tilesFor(over).tiles[1]!.sub;

  it("measures it against the frozen threshold, whichever side it falls", () => {
    expect(sub({ spreadPp: 0.4, stability: 0.8, verdict: "meaningful" })).toContain(
      `Above the ${SPREAD_THRESHOLD_PP} pp that suggests the date matters.`,
    );
    expect(sub({ spreadPp: 0.1 })).toContain(`Below the ${SPREAD_THRESHOLD_PP} pp that suggests the date matters.`);
    // The engine's test is strict, so a gap of exactly the threshold hasn't passed it.
    expect(sub({ spreadPp: SPREAD_THRESHOLD_PP })).toContain("Below");
  });

  it("says a short history can produce this gap on its own, instead of calling it evidence (D21)", () => {
    const short = sub({ spreadPp: 0.4, verdict: "marginal", instalments: SETTLED_INSTALMENTS - 1 });
    expect(short).toContain("under eight years of history, a gap this size can still be chance");
    expect(short).not.toContain("Above");
    expect(sub({ spreadPp: 0.4, verdict: "marginal", instalments: SETTLED_INSTALMENTS })).toContain("Above");
  });

  it("says so more plainly when there is too little history to read at all", () => {
    expect(sub({ spreadPp: 0.8, verdict: "marginal", instalments: 40, windows: 5 })).toBe(
      "The 1st was lowest. With a history this short, a gap this size can be chance.",
    );
  });
});
