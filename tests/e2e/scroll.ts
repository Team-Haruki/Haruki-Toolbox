import { expect, type Locator, type Page } from "@playwright/test"

/** Scrolls until `target` is `top` pixels below the window's top, on a page long enough for that, and says where the page is then. */
export async function scrollTo(page: Page, target: Locator, top: number) {
  const reached = await target.evaluate((element, offset) => {
    document.body.style.paddingBottom = "100vh"
    window.scrollTo(0, window.scrollY + element.getBoundingClientRect().top - offset)
    return element.getBoundingClientRect().top
  }, top)
  expect(Math.abs(reached - top)).toBeLessThan(2)
  return page.evaluate(() => window.scrollY)
}

/** Presses `target` where it is; `click()` would scroll the page first. */
export async function press(page: Page, target: Locator) {
  const box = (await target.boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + Math.min(40, box.height / 2))
}

/** How far below the window's top `target` is once the router has scrolled, which it does right after the address changed. */
export async function topOf(page: Page, target: Locator) {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
  return (await target.boundingBox())!.y
}
