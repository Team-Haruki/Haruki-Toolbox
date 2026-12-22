import { describe, expect, test } from "bun:test"
import { escapeHtml, html } from "./html"

const hostile = `"><img src=x onerror='alert(1)'>&`

describe("html", () => {
  test("escapes text for element content and quoted attributes", () => {
    expect(escapeHtml(hostile)).toBe("&quot;&gt;&lt;img src=x onerror=&#39;alert(1)&#39;&gt;&amp;")
    expect(html`<b title="${hostile}">${hostile}</b>`.toString())
      .toBe(`<b title="${escapeHtml(hostile)}">${escapeHtml(hostile)}</b>`)
  })

  test("nests finished markup and lists without escaping them again", () => {
    const rows = ["a&b", "c"].map((name) => html`<li>${name}</li>`)
    expect(html`<ul>${rows}</ul>`.toString()).toBe("<ul><li>a&amp;b</li><li>c</li></ul>")
  })

  test("escapes text inside a list", () => {
    expect(html`<p>${["<", html`<br />`]}</p>`.toString()).toBe("<p>&lt;<br /></p>")
  })

  test("leaves nothing for absent values and keeps zero", () => {
    expect(html`<i>${null}${undefined}${false}${0}</i>`.toString()).toBe("<i>0</i>")
  })
})
