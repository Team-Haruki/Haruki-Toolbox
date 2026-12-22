import { expect, test, type Page } from "./test"

/** Two errors on an empty page: one thrown, one only written to the console by an error boundary. */
async function breakPage(page: Page, name: string) {
  await page.evaluate((text) => {
    setTimeout(() => { throw new Error(`${text} threw`) })
    console.error(`[error-boundary] ${text} could not be shown`)
  }, name)
}

test("a spec learns of the errors in every page, those of its own contexts included", async ({ page, browser, pageErrors }) => {
  await breakPage(page, "first")

  const context = await browser.newContext()
  await breakPage(await context.newPage(), "second")
  await expect.poll(() => pageErrors.length).toBe(4)
  await context.close()

  const errors = pageErrors.splice(0).join("\n")
  for (const text of ["first threw", "first could not", "second threw", "second could not"]) {
    expect(errors).toContain(text)
  }
})
