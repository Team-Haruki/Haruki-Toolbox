import { expect, test } from "@playwright/test"

// The build under test is a production build with the real analytics property
// in it: a run that can reach the network counts its own visits there.
test("the browser of these specs reaches nothing outside", async ({ page }) => {
  await expect(page.goto("http://outside.invalid/")).rejects.toThrow("ERR_PROXY_CONNECTION_FAILED")
})
