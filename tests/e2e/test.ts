import { test as base } from "@playwright/test"

export * from "@playwright/test"

/**
 * The `test` of the specs: it also fails when something in the page threw.
 * On the dev server Vue throws on what a component threw and nobody handled;
 * an error boundary handles it and says so in the console, as Vue I18n does of
 * a message that does not exist.
 */
export const test = base.extend<{ pageErrors: void }>({
  pageErrors: [async ({ context }, use) => {
    const errors: string[] = []
    context.on("weberror", (webError) => {
      const error = webError.error()
      errors.push(error.stack ?? String(error))
    })
    context.on("console", (message) => {
      const text = message.text()
      if (message.type() === "error" && text.includes("[error-boundary]")) {
        errors.push(text)
      }
      if (text.startsWith("[intlify] Not found")) {
        errors.push(text)
      }
    })

    await use()
    base.expect(errors, "errors thrown in the page").toEqual([])
  }, { auto: true }],
})
