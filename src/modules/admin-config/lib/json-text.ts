export type JsonErrorPosition = {
  /** Index into the text. */
  offset: number
  /** 1-based, as an editor counts them. */
  line: number
  column: number
}

/** Why a document cannot be used, and where in the text to look. */
export type JsonDocumentError = {
  message: string
  offset: number
}

const SPACE = /[ \t\r\n]*/y
// Everything from the space on but the quote and the backslash: no raw control characters.
const STRING = /"(?:[ !#-[\]-\uffff]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/y
const LITERAL = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/y

/** The offset of the first character that is not JSON, or null for a valid text. */
function findErrorOffset(text: string): number | null {
  let at = 0
  const eat = (pattern: RegExp) => {
    pattern.lastIndex = at
    const match = pattern.exec(text)
    if (match) at += match[0].length
    return match !== null
  }
  const eatChar = (char: string) => {
    eat(SPACE)
    if (text[at] !== char) return false
    at += 1
    return true
  }

  // Each returns false with `at` on the offending character.
  const list = (close: string, member: () => boolean): boolean => {
    if (eatChar(close)) return true
    do {
      if (!member()) return false
    } while (eatChar(","))
    return eatChar(close)
  }
  const property = () => {
    eat(SPACE)
    return eat(STRING) && eatChar(":") && value()
  }
  const value = (): boolean => {
    if (eatChar("{")) return list("}", property)
    if (eatChar("[")) return list("]", value)
    return eat(STRING) || eat(LITERAL)
  }

  if (!value()) return at
  eat(SPACE)
  return at < text.length ? at : null
}

/**
 * Where a text stops being JSON, or null when it is valid. `JSON.parse` says
 * so only in some browsers and only for some mistakes.
 */
export function findJsonError(text: string): JsonErrorPosition | null {
  const offset = findErrorOffset(text)
  if (offset === null) return null
  const before = text.slice(0, offset).split("\n")
  return { offset, line: before.length, column: before.at(-1)!.length + 1 }
}
