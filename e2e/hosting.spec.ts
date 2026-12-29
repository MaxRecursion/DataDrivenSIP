import { expect, test } from "@playwright/test";

// Vercel's routing, from vercel.json: locally through scripts/serve.ts, or on a real deployment
// with E2E_BASE_URL. They only need HTTP, so they run once rather than per device.
test.beforeEach(({}, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "HTTP-only checks run once");
});

test("a fund URL serves that fund's own page, old parameters and all", async ({ request }) => {
  const response = await request.get("/f/119775?salary=28&buffer=2");
  expect(response.status()).toBe(200);
  expect(await response.text()).toContain('data-prerendered="/f/119775"');
});

test("each page has one URL", async ({ request }) => {
  for (const [asked, served] of [
    ["/f/119775.html", "/f/119775"],
    ["/funds/", "/funds"],
    ["/index.html", "/"],
  ] as const) {
    const response = await request.get(asked, { maxRedirects: 0 });
    expect(response.status(), asked).toBe(308);
    expect(response.headers()["location"], asked).toBe(served);
  }
});

test("a path with no file gets the 404 page and a real 404", async ({ request }) => {
  for (const path of ["/f/999999999", "/nothing-here", "/data/funds/000000.json"]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(404);
    expect(await response.text(), path).toContain('data-prerendered="/404"');
  }
});

test("the published data is fetchable but kept out of the index", async ({ request }) => {
  const meta = await request.get("/data/meta.json");
  expect(meta.status()).toBe(200);
  expect(meta.headers()["x-robots-tag"]).toBe("noindex");
  expect(meta.headers()["cache-control"]).toBe("public, max-age=300");

  const { dataVersion } = (await meta.json()) as { dataVersion: string };
  const fund = await request.get(`/data/${dataVersion}/funds/119775.json`);
  expect(fund.headers()["x-robots-tag"]).toBe("noindex");
  expect(fund.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
});

test("fonts and hashed assets are cached immutably, index.html is not", async ({ request }) => {
  const home = await request.get("/");
  expect(home.headers()["cache-control"] ?? "").not.toContain("immutable");

  const script = /src="(\/assets\/[^"]+\.js)"/.exec(await home.text())?.[1];
  expect(script).toBeDefined();
  const asset = await request.get(script ?? "");
  expect(asset.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");

  const font = await request.get("/fonts/v2/caprasimo-400-latin.woff2");
  expect(font.status()).toBe(200);
  expect(font.headers()["content-type"]).toContain("font/woff2");
  expect(font.headers()["cache-control"]).toBe("public, max-age=31536000, immutable");
});
