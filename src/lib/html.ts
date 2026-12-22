/**
 * Markup written by hand: the few places that hand a string to the browser's
 * HTML parser (the story player's own DOM, chart tooltips). Everything else
 * is a Vue template. `html` escapes whatever is put into it, so forgetting to
 * is not possible; `setHtml` is the only way to give the result to an element
 * (ESLint refuses `innerHTML` elsewhere).
 */

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }

/** `text` as element content or inside a quoted attribute. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (char) => ESCAPES[char]!)
}

/** Finished markup, made by `html` only. */
export class Html {
  readonly #markup: string

  constructor(strings: readonly string[], values: readonly HtmlValue[]) {
    this.#markup = strings.reduce((markup, string, index) => markup + render(values[index - 1]) + string)
  }

  toString(): string {
    return this.#markup
  }
}

/** Text and numbers are escaped, `Html` goes in as it is; null, undefined and false leave nothing. */
export type HtmlValue = string | number | Html | null | undefined | false | readonly HtmlValue[]

function render(value: HtmlValue): string {
  if (value == null || value === false) return ""
  if (value instanceof Html) return value.toString()
  if (typeof value === "string") return escapeHtml(value)
  return typeof value === "number" ? String(value) : value.map(render).join("")
}

/** A template tag: html`<b title="${name}">${name}</b>`. Attribute values must be quoted. */
export function html(strings: TemplateStringsArray, ...values: HtmlValue[]): Html {
  return new Html(strings, values)
}

export function setHtml(element: Element, markup: Html): void {
  element.innerHTML = markup.toString()
}
