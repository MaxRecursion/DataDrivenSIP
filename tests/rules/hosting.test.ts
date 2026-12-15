/**
 * What Vercel does with a URL it has no file for. Every fund the data covers is prerendered to
 * `f/{code}.html`, so the only fund URLs a rewrite can ever reach are ones with no page. Until
 * 2026-12 `vercel.json` rewrote `/f/:code` to the home page, which answered every made-up fund URL
 * with a 200, the home page's title and its canonical: a soft 404. Unknown paths now fall through to
 * the prerendered `404.html` (scripts/prerender.ts) with a real 404, and this keeps it that way.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const config = JSON.parse(readFileSync(join(import.meta.dirname, "../../vercel.json"), "utf8")) as {
  rewrites?: Array<{ source: string; destination: string }>;
};

describe("Vercel's routing", () => {
  it("never rewrites a fund URL, so a code with no page gets the 404 page", () => {
    const fundRewrites = (config.rewrites ?? []).filter((rule) => rule.source.startsWith("/f/"));
    expect(fundRewrites).toEqual([]);
  });

  it("sends nothing but the client-only support route to the home page's HTML", () => {
    const toHome = (config.rewrites ?? []).filter((rule) => rule.destination === "/").map((rule) => rule.source);
    expect(toHome).toEqual(["/support"]);
  });
});
