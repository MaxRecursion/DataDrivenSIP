import { defineConfig, devices } from "@playwright/test";

const port = 4173;
// The Phase 4 gate asks for these same specs against a deployment as well as locally, so
// E2E_BASE_URL points them at one — and then no local server is started or needed.
const deployed = process.env.E2E_BASE_URL;
const baseURL = deployed ?? `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  ...(deployed
    ? {}
    : {
        webServer: {
          // The built site under production's own rules, read from vercel.json: its headers, its
          // clean URLs and its real 404 (scripts/serve.ts).
          command: `pnpm preview --port ${port}`,
          url: baseURL,
          reuseExistingServer: !process.env.CI,
          timeout: 60_000,
        },
      }),
});
