import { expect, test } from "@playwright/test";

test("home renders the question and the compliance footer without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/");

  await expect(
    page.getByRole("heading", { level: 1, name: "Which date should I run my SIP on?" }),
  ).toBeVisible();
  const footer = page.getByRole("contentinfo");
  await expect(footer).toContainText(
    "Educational tool. Not investment advice. Past performance does not indicate future results.",
  );
  await expect(footer).toContainText("Not registered with SEBI.");
  await expect(
    footer.getByRole("link", { name: /Product Hunt/ }),
  ).toHaveAttribute("href", /producthunt\.com\/products\/sip-date-planner/);
  expect(errors).toEqual([]);
});

test("self-hosted fonts load", async ({ page }) => {
  await page.goto("/");
  // Both are font-display: optional, so a slow connection would quietly keep the metric-matched
  // fallback. These assert the real files resolve on a normal load. The rupee is checked too: ₹
  // lives in Figtree's latin-ext slice, and loading only the Latin one is exactly how it would
  // silently fall back to a system face.
  const loaded = await page.evaluate(async () => {
    const [caprasimo, figtree, rupee] = await Promise.all([
      document.fonts.load('400 32px "Caprasimo"'),
      document.fonts.load('400 16px "Figtree"'),
      document.fonts.load('400 16px "Figtree"', "\u20b9"),
    ]);
    return { caprasimo: caprasimo.length, figtree: figtree.length, rupee: rupee.length };
  });
  expect(loaded.caprasimo).toBeGreaterThan(0);
  expect(loaded.figtree).toBeGreaterThan(0);
  expect(loaded.rupee).toBeGreaterThan(0);
});

test("the page is drawn in its own fonts, not their fallbacks", async ({ page }) => {
  // "Loaded" only says the file arrived. With font-display: optional a face that misses the first
  // paint is never used, which is how all body text stayed in Arial while every check above passed.
  // So this asks the browser which font drew the text. The reload makes the files a cache hit: a
  // busy machine can miss the first paint once, a missing preload misses it every time.
  await page.goto("/f/119775");
  await page.reload();
  await expect(page.locator("[data-rupee-ticker]")).toBeVisible();

  const session = await page.context().newCDPSession(page);
  await session.send("DOM.enable");
  await session.send("CSS.enable");
  const { root } = await session.send("DOM.getDocument");
  const drawnWith = async (selector: string) => {
    const { nodeId } = await session.send("DOM.querySelector", { nodeId: root.nodeId, selector });
    const { fonts } = await session.send("CSS.getPlatformFontsForNode", { nodeId });
    // The variable file names its default instance, "Figtree Light", whatever weight is drawn.
    return fonts.map((font) => font.familyName.split(" ")[0]).sort();
  };

  expect(await drawnWith("[data-answer-copy]")).toEqual(["Figtree"]);
  expect(await drawnWith("#answer-heading")).toEqual(["Caprasimo"]);
  // Caprasimo has no ₹, so this one is Figtree's (index.css). Any third name is a system font.
  expect(await drawnWith("[data-rupee-ticker]")).toEqual(["Caprasimo", "Figtree"]);
});

test("an old link with parameters still opens the fund", async ({ page }) => {
  await page.goto("/f/119775?salary=28&buffer=2");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
