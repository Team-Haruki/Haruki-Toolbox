import { expect, it } from "bun:test"
import { normalizeExternalHttpUrl } from "@/lib/external-url"

it("lets only absolute http(s) addresses become links", () => {
  expect(normalizeExternalHttpUrl(" https://youtu.be/abc?t=1 ")).toBe("https://youtu.be/abc?t=1")
  expect(normalizeExternalHttpUrl("HTTP://Example.com")).toBe("http://example.com/")
  for (const value of ["", "javascript:alert(1)", " java\nscript:alert(1)", "data:text/html,x", "ftp://example.com", "//example.com/x", "/x", "https://bad link"]) {
    expect(normalizeExternalHttpUrl(value)).toBeNull()
  }
})
