import { describe, expect, it } from "vitest";
import type { DateResult, FundArtifact } from "../../shared/artifacts";
import type { Answer } from "./answer";
import { compareDayCopy, namedDayShiftCopy, shareCopy, todayCopy, xirrExtremes } from "./compare";

const dateAt = (d: number, over: Partial<DateResult> = {}): DateResult => ({
  d,
  xirr: 20,
  corpus: 1_000_000,
  meanPct: 50,
  topQ: 0.25,
  w: 4,
  ...over,
});

const fund = (over: Partial<FundArtifact> = {}): FundArtifact => ({
  code: 1,
  name: "A Fund - Direct Plan - Growth",
  house: "A House",
  category: "Equity",
  navFrom: "2013-01-03",
  navTo: "2026-09-15",
  instalments: 164,
  dates: Array.from({ length: 28 }, (_, i) => dateAt(i + 1)),
  spreadPp: 0.11,
  spreadRupees: 1000,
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

const answerOn = (d: number): Answer => ({
  date: d,
  result: dateAt(d, { xirr: 20.3, corpus: 1_050_000 }),
  edgePp: 0.03,
});

describe("compareDayCopy", () => {
  const best = dateAt(26, { xirr: 20.3, corpus: 1_050_000 });

  it("says so when the chosen date is the best one", () => {
    expect(compareDayCopy(best, best)).toBe("The 26th is this fund's best SIP date.");
  });

  it("states the XIRR gap, the rupee gap and what moving takes", () => {
    expect(compareDayCopy(best, dateAt(5, { xirr: 20.2, corpus: 1_038_000 }))).toBe(
      "The 5th has a 0.10 pp lower XIRR than the 26th, and ended ₹12,000 lower on ₹10,000 a month. Moving a SIP takes a fund house form.",
    );
  });

  it("doesn't hide that a lower rate can end with more money", () => {
    // The highest rate and the highest total are different dates on hundreds of funds. The two
    // halves point opposite ways there, and "and" would read as a mistake.
    expect(compareDayCopy(best, dateAt(1, { xirr: 20.2, corpus: 1_060_000 }))).toContain(
      "than the 26th, but ended ₹10,000 higher",
    );
  });

  it("prints a level date as level, never as a gap of zero", () => {
    const text = compareDayCopy(best, dateAt(5, { xirr: 20.3, corpus: 1_050_000 }));
    expect(text).toContain("The 5th has the same XIRR as the 26th, and ended level");
    expect(text).not.toContain("0.00");
    expect(text).not.toContain("₹0");
  });

  it("states the form as a fact, without saying whether to move", () => {
    const text = compareDayCopy(best, dateAt(5, { xirr: 20.2 }));
    expect(text).not.toMatch(/should|worth|recommend/i);
  });
});

describe("todayCopy", () => {
  const best = dateAt(26, { xirr: 20.3 });

  it("says what the calendar is compared with on the 29th to the 31st", () => {
    expect(todayCopy(30, best, undefined)).toBe(
      "Today isn't a SIP date, so the calendar is compared with the 28th.",
    );
  });

  it("says when today is the best date", () => {
    expect(todayCopy(26, best, best)).toBe("Today, the 26th, is this fund's best SIP date.");
  });

  it("places today against the best date", () => {
    expect(todayCopy(5, best, dateAt(5, { xirr: 20.2 }))).toBe(
      "Today, the 5th, has a 0.10 pp lower XIRR than the 26th.",
    );
  });
});

describe("xirrExtremes", () => {
  it("reads the rate, not the final value, and gives a tie to the earlier date", () => {
    const dates = Array.from({ length: 28 }, (_, i) =>
      dateAt(i + 1, {
        corpus: i === 0 ? 2_000_000 : 1_000_000,
        xirr: i + 1 === 26 || i + 1 === 27 ? 21 : i + 1 === 9 || i + 1 === 10 ? 19 : 20,
      }),
    );
    const { highest, lowest } = xirrExtremes(fund({ dates }), answerOn(26));
    expect([highest.d, lowest.d]).toEqual([26, 9]);
  });
});

describe("shareCopy", () => {
  it("carries the date, the label and the gap, and says it isn't advice", () => {
    expect(shareCopy(fund({ name: "Kotak Mid Cap Fund - Direct Plan - Growth" }), answerOn(26))).toBe(
      "Kotak Mid Cap Fund - Direct Plan - Growth: best SIP date is the 26th (date barely matters, 0.11 pp between best and worst). Not advice.",
    );
  });
});

describe("namedDayShiftCopy", () => {
  it("names the date the last visit showed, and stays quiet when nothing moved", () => {
    expect(namedDayShiftCopy(24, 26)).toBe("When you last visited, this was the 24th.");
    expect(namedDayShiftCopy(26, 26)).toBeNull();
  });
});
