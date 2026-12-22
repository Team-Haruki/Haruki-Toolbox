import { defineConfig } from "@playwright/test"

/**
 * `bun run e2e:pwa`: the built app with its Service Worker. The main suite
 * runs on the Vite dev server, where there is no worker, no chunk that can go
 * missing and no update; these specs serve a production build themselves and
 * then take it down, break it or replace it (see tests/pwa/site.ts).
 */
export default defineConfig({
  testDir: "tests/pwa",
  testMatch: "**/*.pwa.ts",
  timeout: 45_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    // Nothing outside the test's own server may be reached: a production build
    // talks to the real analytics property and the real hosts. site.ts answers
    // those requests; whatever its routes do not see ends at a closed port.
    proxy: { server: "http://127.0.0.1:9", bypass: "127.0.0.1" },
    locale: "zh-CN",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
})
