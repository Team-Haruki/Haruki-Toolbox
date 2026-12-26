import { test as base, type BrowserContext } from "@playwright/test"

export * from "@playwright/test"

/**
 * The `test` of the specs: it also fails when something in the page threw.
 * On the dev server Vue throws on what a component threw and nobody handled;
 * an error boundary handles it and says so in the console, as Vue I18n does of
 * a message that does not exist, and the browser of what the hosts' content
 * policy does not name (edgeone.json). The contexts a spec opens itself count too.
 * A spec that provokes an error takes it out of `pageErrors`.
 */
export const test = base.extend<{ pageErrors: string[] }>({
  pageErrors: [async ({ browser, context }, use) => {
    const errors: string[] = []
    const watch = (watched: BrowserContext) => {
      watched.on("weberror", (webError) => {
        const error = webError.error()
        errors.push(error.stack ?? String(error))
      })
      watched.on("console", (message) => {
        const text = message.text()
        if (message.type() === "error" && text.includes("[error-boundary]")) {
          errors.push(text)
        }
        if (text.startsWith("[intlify] Not found") || /Content Security Policy/i.test(text)) {
          errors.push(text)
        }
      })
    }
    watch(context)
    browser.on("context", watch)

    await use(errors)
    browser.off("context", watch)
    base.expect(errors, "errors thrown in the page").toEqual([])
  }, { auto: true }],
})
