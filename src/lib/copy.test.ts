import { describe, expect, it } from "vitest";
import meta from "../../public/data/meta.json";
import type { DateResult, FundArtifact } from "../../shared/artifacts";
import { pickAnswer, type Answer } from "./answer";
import {
  answerCopy,
  mattersGlance,
  MIN_EDGE_PP,
  MIN_WINDOWS,
  readingOf,
  SPREAD_THRESHOLD_PP,
  STABILITY_THRESHOLD,
  verdictLabel,
} from "./copy";
import { formatNavDate, formatYearsOfMonths, ordinal } from "./format";

const dateAt = (d: number, over: Partial<DateResult> = {}): DateResult => ({
  d,
  xirr: 12,
  corpus: 1_000_000,
  meanPct: 50,
  topQ: 0.25,
  w: 4,
  ...over,
});

/**
 * Kotak's own value extremes: the 1st invests earliest and ends highest, the 20th lowest, and
 * the gap between them is the artifact's spreadRupees. The default fund carries this shape so
 * the rupee figure has two different dates to name.
 */
const kotakCorpus = (d: number) => (d === 1 ? 7_396_166 : d === 20 ? 7_336_690 : 7_350_000);

/** A full-confidence noise fund, the shape most real funds have. Tests override one thing. */
const fundWith = (over: Partial<FundArtifact> = {}): FundArtifact => ({
  code: 100000,
  name: "A Fund - Direct Plan - Growth",
  house: "A Mutual Fund",
  category: "Equity Schemes - Mid Cap Fund",
  navFrom: "2013-01-03",
  navTo: "2026-09-15",
  instalments: 164,
  dates: Array.from({ length: 28 }, (_, i) => dateAt(i + 1, { corpus: kotakCorpus(i + 1) })),
  spreadPp: 0.112,
  spreadRupees: 59476,
  stability: 0.543,
  metricsAgree: true,
  verdict: "noise",
  windows: 128,
  confidence: "full",
  // Kotak's real figures (PLAN.md D7): one ₹10,000 instalment is worth between these today,
  // and 0.062 pp is the typical spread among funds with this much history.
  instalmentLow: 9_856,
  instalmentHigh: 161_228,
  cohortSpreadPp: 0.062,
  ...over,
});

const answerOn = (date: number, edgePp: number): Answer => ({
  date,
  result: dateAt(date),
  edgePp,
});

const copyFor = (fund: Partial<FundArtifact>, answer: Answer) => answerCopy(fundWith(fund), answer);

/** Every user-facing string in one place, for the checks that apply to all of them. */
const allStrings = (copy: ReturnType<typeof answerCopy>) => [
  copy.label,
  copy.headline,
  ...copy.caveats,
  ...Object.values(copy.rupeeParts),
  copy.mattersGlance,
  copy.srSummary,
];

// ---------------------------------------------------------------------------------------------
// Real published artifacts

/**
 * Read through Vite's glob rather than node:fs: this file belongs to the app project, which
 * deliberately carries no Node types, so a test that reaches for the filesystem doesn't compile.
 * The version directory stays a wildcard and the lookup goes through meta.json, so the next
 * pipeline run moves the data without breaking the suite.
 */
const artifacts = import.meta.glob<FundArtifact>(
  [
    "../../public/data/*/funds/119775.json",
    "../../public/data/*/funds/151713.json",
    "../../public/data/*/funds/103490.json",
    "../../public/data/*/funds/142110.json",
    "../../public/data/*/funds/145137.json",
    "../../public/data/*/funds/120497.json",
    "../../public/data/*/funds/141924.json",
    "../../public/data/*/funds/112039.json",
    "../../public/data/*/funds/118320.json",
    "../../public/data/*/funds/145206.json",
  ],
  { eager: true, import: "default" },
);

const published = (code: number): FundArtifact => {
  const artifact = artifacts[`../../public/data/${meta.dataVersion}/funds/${code}.json`];
  if (!artifact) throw new Error(`No published artifact for ${code} at ${meta.dataVersion}`);
  return artifact;
};

/**
 * The real pick rather than a re-implementation of it. answer.ts owns the choice and rounds
 * `edgePp` to the three decimals the page reads, so these cases exercise the two halves
 * composing on real data, not just this file in isolation.
 */
const realCopy = (code: number) => {
  const fund = published(code);
  return answerCopy(fund, pickAnswer(fund));
};

// ---------------------------------------------------------------------------------------------
// The chip and the sentence under it

describe("the label and the sentence under it", () => {
  it("leads with the length of the history when there is too little of it, whatever the verdict", () => {
    // `windows`, not `confidence`, is what selects this row: D21 made every trimmed fund reduced
    // however long it is, and a fund with thirteen years of history must not be told it has too
    // little. Five windows on 40 months is what the engine actually produces for such a fund.
    for (const verdict of ["marginal", "meaningful"] as const) {
      const copy = copyFor(
        { confidence: "reduced", verdict, instalments: 40, windows: 5, spreadPp: 0.767, stability: 0.8 },
        answerOn(4, 0.124),
      );
      expect(copy.reading).toBe("early");
      expect(copy.label).toBe("Too early to tell");
      expect(copy.headline).toBe("40 months of history is too little to tell whether the date matters.");
    }
  });

  it("says which of the two is wrong when a fund is both cut short and short to begin with", () => {
    // No published fund is both, so only a synthetic case keeps this row honest. "Too little
    // history" would be true here but would hide that some of it was thrown away.
    const copy = copyFor(
      { confidence: "reduced", verdict: "marginal", instalments: 38, windows: 2, trimmedFrom: "2023-04-22" },
      answerOn(7, 0.4),
    );
    expect(copy.headline).toBe(
      "Part of this fund's history couldn't be used, and the 38 months left are too few to tell whether the date matters.",
    );
  });

  it("says the date barely matters on a noise verdict, rather than inventing a reason to prefer it", () => {
    const copy = copyFor({ verdict: "noise" }, answerOn(12, 0.031));
    expect(copy.label).toBe("Date barely matters");
    expect(copy.headline).toBe(
      "The 28 dates finished so close together that the difference is more likely chance than a pattern.",
    );
  });

  it("falls back to that line for any verdict whose edge is too small to print", () => {
    // 0.005 pp rounds away to "0.00 pp", so claiming it would be claiming a number the reader
    // cannot see. The boundary is inclusive.
    expect(copyFor({ verdict: "meaningful", spreadPp: 0.3, stability: 0.7 }, answerOn(12, MIN_EDGE_PP)).reading).toBe("level");
    expect(copyFor({ verdict: "marginal", spreadPp: 0.3, stability: 0.5 }, answerOn(12, 0.001)).reading).toBe("level");
  });

  it("says the pattern may not hold when marginal came from the gap alone", () => {
    const copy = copyFor({ verdict: "marginal", spreadPp: 0.282, stability: 0.557 }, answerOn(12, 0.06));
    expect(copy.label).toBe("Thin edge");
    expect(copy.headline).toBe(
      "The gap between dates is wide, but the same dates didn't keep doing well, so the pattern may not hold.",
    );
  });

  it("says how little it was when marginal came from stability alone", () => {
    const copy = copyFor({ verdict: "marginal", spreadPp: 0.081, stability: 0.782 }, answerOn(12, 0.024));
    expect(copy.label).toBe("Thin edge");
    expect(copy.headline).toBe("The same dates kept doing well across the history, but by very little.");
  });

  it("states the years behind it when the verdict is meaningful", () => {
    const copy = copyFor(
      { verdict: "meaningful", spreadPp: 0.276, stability: 0.741, navFrom: "2018-02-06" },
      answerOn(12, 0.037),
    );
    expect(copy.label).toBe("Date made a difference");
    expect(copy.headline).toBe(
      "The same dates kept doing well over 8.6 years, and the gap between them is wide enough to notice.",
    );
  });

  it("never reads a null stability as stable, matching the engine's own rule", () => {
    // Stability is null when it can't be computed. Treating that as "above the threshold" would
    // turn an unmeasurable fund into a consistent one.
    expect(copyFor({ verdict: "marginal", spreadPp: 0.4, stability: null }, answerOn(12, 0.06)).reading).toBe("unsteady");
  });

  it("drops to the quietest line when an artifact disagrees with the thresholds it was graded by", () => {
    // Neither test passes, so no marginal row applies. A stale artifact must not produce a
    // sentence that overclaims, and must not throw on the page either.
    expect(copyFor({ verdict: "marginal", spreadPp: 0.1, stability: 0.2 }, answerOn(12, 0.06)).reading).toBe("level");
  });

  it("gives everything outside the card the same label the card shows", () => {
    // The chip used to read the raw verdict while the sentence checked the history first, so a
    // young fund said "Thin edge" above "too little history to tell".
    for (const code of [119775, 151713, 103490, 142110, 145137, 120497]) {
      const fund = published(code);
      expect(verdictLabel(fund, pickAnswer(fund))).toBe(realCopy(code).label);
    }
  });
});

// ---------------------------------------------------------------------------------------------
// Caveats

describe("the caveats", () => {
  const disagree =
    "The date with the highest XIRR and the date with the highest final value are different here, which suggests the gap is chance.";

  it("says so when the two metrics point at different dates", () => {
    const copy = copyFor({ verdict: "marginal", spreadPp: 0.3, metricsAgree: false }, answerOn(12, 0.06));
    expect(copy.caveats).toEqual([disagree]);
  });

  it("leaves that line out where the sentence above has already said it", () => {
    expect(copyFor({ verdict: "noise", metricsAgree: false }, answerOn(12, 0.031)).caveats).toEqual([]);
    expect(copyFor({ verdict: "marginal", windows: 5, metricsAgree: false }, answerOn(12, 0.06)).caveats).toEqual([]);
  });

  it("admits when the usable history starts later than the fund did", () => {
    const copy = copyFor({ trimmedFrom: "2013-04-22", navFrom: "2013-04-22" }, answerOn(12, 0.031));
    expect(copy.caveats).toEqual([
      "NAVs before 22 April 2013 are left out because of a long gap or a change in unit value, so this is not the fund's whole life.",
    ]);
  });

  it("has nothing to add when the fund agrees with itself and has its whole history", () => {
    expect(copyFor({ verdict: "meaningful", spreadPp: 0.3, stability: 0.7 }, answerOn(12, 0.06)).caveats).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------
// The rupee figure (D1)

describe("the rupee figure", () => {
  it("names the value extremes, not the XIRR extremes, because rupees are what it reports", () => {
    // The 26th wins on XIRR and the 5th on final value. D1 says the figure compares final values.
    const dates = Array.from({ length: 28 }, (_, i) => dateAt(i + 1));
    const copy = copyFor(
      {
        dates: dates.map((date) => {
          if (date.d === 5) return { ...date, corpus: 1_100_000 };
          if (date.d === 9) return { ...date, corpus: 900_000 };
          if (date.d === 26) return { ...date, xirr: 99 };
          return date;
        }),
      },
      answerOn(12, 0.031),
    );
    expect(copy.rupeeParts.pair).toBe("the 5th and the 9th");
    expect(copy.rupeeGap).toBe(200_000);
  });

  it("states the notional amount, the base and the span", () => {
    const { rupeeGap, rupeeParts } = copyFor({}, answerOn(12, 0.031));
    expect(rupeeGap).toBe(59_476);
    expect(rupeeParts).toEqual({
      pair: "the 1st and the 20th",
      monthly: "₹10,000",
      share: "0.8%",
      grewTo: "₹74.0 lakh",
      years: "13.7 years",
    });
  });

  it("takes the percentage against the highest corpus, which is the base D1 fixes", () => {
    const dates = Array.from({ length: 28 }, (_, i) => dateAt(i + 1, i === 0 ? { corpus: 2_000_000 } : {}));
    const { rupeeParts } = copyFor({ dates, spreadRupees: 1_000_000 }, answerOn(12, 0.031));
    // 10,00,000 of 20,00,000, not of the lowest corpus — and the base is named, so a reader can
    // check the division instead of taking it on trust.
    expect([rupeeParts.share, rupeeParts.grewTo]).toEqual(["50.0%", "₹20.0 lakh"]);
  });
});

describe("the date against one missed instalment", () => {
  it("says which of this fund's own two figures is larger", () => {
    expect(mattersGlance(80_000, 12_000)).toBe(
      "Missing one instalment costs more than this date gains over a typical one.",
    );
    expect(mattersGlance(10_000, 12_000)).toBe(
      "For this fund, the date made at least as much difference as one missed instalment.",
    );
  });
});

// ---------------------------------------------------------------------------------------------
// Screen-reader summary (PLAN.md 6.6)

describe("the screen-reader summary", () => {
  it("names the day, which is the whole of what the grid shows visually", () => {
    expect(copyFor({}, answerOn(6, 0.031)).srSummary).toBe("Best SIP date: the 6th.");
  });

  it("says the same thing whatever the verdict is, because the grid does too", () => {
    // The summary stands in for the calendar, not for the headline: the caveats are read out
    // separately, and a reader who hears the grid twice over learns nothing the second time.
    for (const verdict of ["noise", "marginal", "meaningful"] as const) {
      expect(copyFor({ verdict }, answerOn(21, 0.4)).srSummary).toBe("Best SIP date: the 21st.");
    }
  });
});

// ---------------------------------------------------------------------------------------------
// Real published artifacts

/**
 * The highest-XIRR date, computed the same way pickAnswer does (earliest on a tie) — so the
 * assertions below check that the headline names the fund's own true best date, not a number
 * copied from one night's data. A live artifact's XIRR figures move by a hundredth of a point
 * most nights; a test that hardcodes them breaks on schedule, whether or not the code is right.
 */
function highestXirrDate(fund: FundArtifact): number {
  return fund.dates.reduce((best, row) => (row.xirr > best.xirr ? row : best)).d;
}

/** Mirrors corpusExtremes in copy.ts: the two rows the rupee figure compares. */
function corpusExtremes(fund: FundArtifact): { highest: DateResult; lowest: DateResult } {
  let highest = fund.dates[0]!;
  let lowest = highest;
  for (const date of fund.dates) {
    if (date.corpus > highest.corpus) highest = date;
    if (date.corpus < lowest.corpus) lowest = date;
  }
  return { highest, lowest };
}

describe("copy for real published funds", () => {
  /**
   * Branch coverage uses the fixed inputs above. Published funds can change branch as NAVs
   * arrive or their histories grow. Each assertion here is a relationship the artifact
   * itself proves (the named date really is the highest, the rupee gap really is the two rows'
   * difference, the caveat really names this fund's own month count) rather than a string
   * copied from a snapshot — so a real nightly NAV refresh, which moves these funds' numbers by
   * a hundredth of a point most nights, can't break a passing test on its own.
   */
  it("names Kotak Mid Cap's own highest date, whichever one that currently is (119775)", () => {
    const fund = published(119775);
    const copy = realCopy(119775);
    expect(copy.srSummary).toBe(`Best SIP date: the ${ordinal(highestXirrDate(fund))}.`);
    if (fund.verdict === "noise") expect(copy.caveats).toEqual([]);

    const { highest, lowest } = corpusExtremes(fund);
    expect(copy.rupeeParts.pair).toBe(`the ${ordinal(highest.d)} and the ${ordinal(lowest.d)}`);
    expect(copy.rupeeGap).toBe(highest.corpus - lowest.corpus);
  });

  it("describes the current history of a young fund without assuming it stays short (151713)", () => {
    const fund = published(151713);
    const copy = realCopy(151713);
    expect(copy.reading === "early").toBe(fund.windows < MIN_WINDOWS);
    if (fund.windows < MIN_WINDOWS && fund.trimmedFrom === undefined) {
      expect(copy.headline).toContain(`${fund.instalments} months of history is too little`);
    }
  });

  it("dates the rupee figure from its instalments rather than the NAV span (103490)", () => {
    // 245 instalments over twelve: the stated years have to match what that many ₹10,000
    // instalments cover, or the reader's own multiplication fails.
    const fund = published(103490);
    expect(realCopy(103490).rupeeParts.years).toBe(formatYearsOfMonths(fund.instalments));
  });

  it.each([142110, 145137])("matches the current verdict of fund %s", (code) => {
    const fund = published(code);
    const answer = pickAnswer(fund);
    const clear = fund.windows >= MIN_WINDOWS && fund.verdict === "meaningful" && answer.edgePp > MIN_EDGE_PP;
    expect(readingOf(fund, answer) === "clear").toBe(clear);
    expect(realCopy(code).headline.includes("wide enough to notice")).toBe(clear);
  });

  it("owns up to the cut series on a trimmed fund, without also calling it too short (120497)", () => {
    const fund = published(120497);
    const copy = realCopy(120497);
    expect(fund.trimmedFrom).toBeDefined();
    // 160-odd months and well over MIN_WINDOWS is not a short history, so the sentence must not
    // withhold the verdict — only the caveat below carries the scope warning.
    expect(fund.windows).toBeGreaterThanOrEqual(MIN_WINDOWS);

    expect(copy.caveats.join(" ")).toContain(formatNavDate(fund.trimmedFrom!));
    expect(copy.caveats.join(" ")).toContain("not the fund's whole life");
    expect(copy.headline).not.toContain("too little to tell");
    expect(copy.headline).not.toContain("couldn't be used");
  });

  it("produces every line for a fund of each verdict and confidence, with nothing left empty", () => {
    for (const code of [119775, 151713, 103490, 142110, 145137, 120497]) {
      const copy = realCopy(code);
      for (const line of allStrings(copy)) {
        expect(line.length).toBeGreaterThan(0);
        expect(line).not.toContain("undefined");
        expect(line).not.toContain("NaN");
      }
    }
  });
});

// ---------------------------------------------------------------------------------------------
// The thresholds this file mirrors

describe("the mirrored thresholds", () => {
  /** pipeline/analysis/verdict.ts, rewritten against the copies exported from copy.ts. */
  const verdictFrom = (spreadPp: number, stability: number | null) => {
    const wideSpread = spreadPp > SPREAD_THRESHOLD_PP;
    const stable = stability !== null && stability > STABILITY_THRESHOLD;
    if (wideSpread && stable) return "meaningful";
    return wideSpread || stable ? "marginal" : "noise";
  };

  it("still reproduce the verdict every published fund was graded with", () => {
    // If the pipeline's thresholds ever move, this fails here rather than silently putting the
    // wrong D7 row on the page.
    for (const code of [119775, 151713, 103490, 142110, 145137, 120497, 141924, 112039, 118320, 145206]) {
      const fund = published(code);
      expect(verdictFrom(fund.spreadPp, fund.stability), `fund ${code}`).toBe(fund.verdict);
    }
  });

  // Fixed cases protect the strict, approved boundaries even when no live fund sits near
  // them. On 2026-10-29, 141924's spread fell below the cutoff to 0.248 pp.
  it.each([
    [0.249, 0.599, "noise"],
    [0.25, 0.6, "noise"],
    [0.251, 0.6, "marginal"],
    [0.25, 0.601, "marginal"],
    [0.251, 0.601, "meaningful"],
    [0.249, null, "noise"],
    [0.251, null, "marginal"],
  ])("grade a spread of %s pp and stability %s as %s", (spreadPp, stability, expected) => {
    expect(verdictFrom(spreadPp, stability)).toBe(expected);
  });
});

// ---------------------------------------------------------------------------------------------
// Words the page may never use

describe("the words this page can't use", () => {
  /**
   * Mirrors BANNED_COPY in scripts/check-rules.ts, which is the rule CI enforces over src/**.
   * That check reads the source; this one reads what the source actually produced, so an
   * interpolated fund name or a new branch can't smuggle one of these onto the page.
   */
  const BANNED: ReadonlyArray<readonly [string, RegExp]> = [
    ["best", /(?<![\w-])best(?![\w-])/i],
    ["recommend", /(?<![\w-])recommend/i],
    ["safe", /(?<![\w-])saf(?:e|er|est|ely)(?![\w-])/i],
    ["real advantage", /(?<![\w-])real advantage(?![\w-])/i],
    ["winner", /(?<![\w-])winn(?:er|ers|ing)(?![\w-])/i],
    ["guarantee", /(?<![\w-])guarantee/i],
    ["outperform", /(?<![\w-])outperform/i],
    ["top performing", /(?<![\w-])top[- ]perform/i],
  ];

  /**
   * "Best" left the banned list when the product became "the best date of the month". It is still
   * forbidden of a fund — there is no ranking of funds anywhere — so the phrases that may carry
   * it are named rather than the word being let go entirely.
   */
  const ALLOWED = ["Best SIP date"];

  const offences = (text: string) => {
    let copy = text;
    for (const allowed of ALLOWED) copy = copy.split(allowed).join(" ");
    return BANNED.filter(([, pattern]) => pattern.test(copy)).map(([word]) => word);
  };

  it("stays out of every line produced for a real fund", () => {
    for (const code of [119775, 151713, 103490, 142110, 145137, 120497]) {
      for (const line of allStrings(realCopy(code))) {
        expect(offences(line), line).toEqual([]);
      }
    }
  });

  it("stays out of every branch of the table, including the ones real data doesn't reach", () => {
    const cases: Array<[Partial<FundArtifact>, Answer]> = [
      [{ confidence: "reduced", verdict: "marginal", instalments: 37 }, answerOn(4, 0.12)],
      [{ verdict: "noise" }, answerOn(12, 0.031)],
      [{ verdict: "marginal", spreadPp: 0.4, stability: 0.3 }, answerOn(12, 0.06)],
      [{ verdict: "marginal", spreadPp: 0.1, stability: 0.8 }, answerOn(12, 0.02)],
      [{ verdict: "meaningful", spreadPp: 0.4, stability: 0.8 }, answerOn(12, 0.4)],
      [{ verdict: "meaningful", instalments: 40, metricsAgree: false, trimmedFrom: "2013-04-22" }, answerOn(12, 0.4)],
    ];
    for (const [fund, answer] of cases) {
      for (const line of allStrings(copyFor(fund, answer))) {
        expect(offences(line), line).toEqual([]);
      }
    }
  });

  it("never says 'safe', which next to investing reads as a promise about risk", () => {
    const copy = copyFor({ verdict: "marginal", spreadPp: 0.3 }, answerOn(12, 0.06));
    expect(offences(allStrings(copy).join(" "))).toEqual([]);
  });

  it("calls only the day the best one, never the fund", () => {
    // "Best" is the product's own word now, and the line between the two readings is the whole
    // no-ranking rule: a best day inside one fund is a fact, a best fund is a recommendation.
    for (const code of [119775, 151713, 103490, 142110, 145137, 120497]) {
      for (const line of allStrings(realCopy(code))) {
        expect(line, line).not.toMatch(/best (fund|scheme|performing|plan)/i);
      }
    }
  });
});
