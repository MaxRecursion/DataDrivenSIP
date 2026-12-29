/**
 * The home page states the verdict rule in words, in its FAQ, which goes out to Google as FAQPage
 * markup. The first version said "noise when either test
 * fails". `verdictOf` says noise only when both do, and 108 of the 375 marginal funds sat inside
 * the gap between the two readings.
 *
 * Prose can't be type-checked against code, so this ties them the only way it can: the engine's
 * own truth table on one side, the sentence's claims on the other, and the thresholds the copy
 * interpolates checked against the ones the engine uses. It lives here rather than in `src`
 * because it imports the pipeline, which the app project deliberately doesn't.
 */
import { describe, expect, it } from "vitest";
import {
  SPREAD_THRESHOLD_PP as ENGINE_SPREAD,
  STABILITY_THRESHOLD as ENGINE_STABILITY,
  verdictOf,
} from "../../pipeline/analysis/verdict";
import { MIN_WINDOWS as ENGINE_MIN_WINDOWS } from "../../pipeline/analysis/verdict";
import { MIN_WINDOWS, SPREAD_THRESHOLD_PP, STABILITY_THRESHOLD, verdictLabel } from "../../src/lib/copy";
import { HOME_FAQ } from "../../src/lib/faq";

const rule = HOME_FAQ.find((entry) => entry.question === "What do the labels mean?")?.answer ?? "";

describe("the verdict rule the home page states", () => {
  it("is stated at all", () => {
    expect(rule.length).toBeGreaterThan(0);
  });

  it("uses the engine's thresholds, not a copy of them that could drift", () => {
    expect(SPREAD_THRESHOLD_PP).toBe(ENGINE_SPREAD);
    expect(STABILITY_THRESHOLD).toBe(ENGINE_STABILITY);
    expect(rule).toContain(`${ENGINE_SPREAD} percentage points`);
    expect(rule).toContain(ENGINE_STABILITY.toFixed(2));
  });

  // Just inside and just outside each threshold, so the truth table is the engine's own at its
  // edges rather than at comfortable interior values.
  const narrow = ENGINE_SPREAD - 0.01;
  const wide = ENGINE_SPREAD + 0.01;
  const unstable = ENGINE_STABILITY - 0.01;
  const stable = ENGINE_STABILITY + 0.01;

  // The label the page really shows for each verdict, so the FAQ can't describe a chip that isn't there.
  const label = (spreadPp: number, stability: number | null) =>
    verdictLabel(
      { verdict: verdictOf(spreadPp, stability), windows: MIN_WINDOWS, spreadPp, stability },
      { edgePp: 0.1 },
    );

  it("says a fund passing neither test barely matters — and the engine agrees", () => {
    expect(rule).toContain(`passes neither is labelled "${label(narrow, unstable)}"`);
    expect(verdictOf(narrow, unstable)).toBe("noise");
    expect(verdictOf(narrow, null)).toBe("noise");
  });

  it("says a fund passing one test is a thin edge, whichever one — and the engine agrees", () => {
    // The sentence the first version got wrong: a narrow spread alone does not make noise.
    expect(rule).toContain(`passes one is "${label(wide, unstable)}"`);
    expect(label(narrow, stable)).toBe(label(wide, unstable));
    expect(verdictOf(wide, unstable)).toBe("marginal");
    expect(verdictOf(narrow, stable)).toBe("marginal");
  });

  it("says only a fund passing both made a difference — and the engine agrees", () => {
    expect(rule).toContain(`passes both is "${label(wide, stable)}"`);
    expect(verdictOf(wide, stable)).toBe("meaningful");
  });

  it("names the label a short history gets, at the engine's own minimum", () => {
    expect(MIN_WINDOWS).toBe(ENGINE_MIN_WINDOWS);
    const early = verdictLabel(
      { verdict: "meaningful", windows: MIN_WINDOWS - 1, spreadPp: wide, stability: stable },
      { edgePp: 0.1 },
    );
    expect(rule).toContain(`the label is "${early}"`);
  });
});
