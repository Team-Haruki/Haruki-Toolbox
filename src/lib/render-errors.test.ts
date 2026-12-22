import { describe, expect, test } from "bun:test"
import { breaksRendering } from "./render-errors"

describe("breaksRendering", () => {
  test("is true when the component is gone from the page, in both builds of Vue", () => {
    for (const info of ["setup function", "render function", "async component loader", "component update"]) {
      expect(breaksRendering(info)).toBe(true)
    }
    for (const code of ["0", "1", "13", "15"]) {
      expect(breaksRendering(`https://vuejs.org/error-reference/#runtime-${code}`)).toBe(true)
    }
  })

  test("leaves a page alone that only missed an event or a watcher", () => {
    for (const info of ["native event handler", "component event handler", "watcher callback", "mounted hook"]) {
      expect(breaksRendering(info)).toBe(false)
    }
    for (const code of ["3", "5", "6", "10", "m", "um"]) {
      expect(breaksRendering(`https://vuejs.org/error-reference/#runtime-${code}`)).toBe(false)
    }
  })
})
