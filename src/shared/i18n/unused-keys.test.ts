import { expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"

const src = path.resolve(import.meta.dir, "../..")
const messages = path.join(import.meta.dir, "messages/zh-CN")

function readSource(): string {
  return readdirSync(src, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.(ts|vue)$/.test(file) && !file.endsWith(".test.ts") && !file.startsWith("shared/i18n/messages/"))
    .map((file) => readFileSync(path.join(src, file), "utf8"))
    .join("\n")
}

function keysOf(value: unknown, key = ""): string[] {
  return typeof value === "object" && value !== null
    ? Object.entries(value).flatMap(([name, child]) => keysOf(child, key ? `${key}.${name}` : name))
    : [key]
}

/** The parts of a template around its values, as a pattern for the keys it can make. */
function toKeyPattern(template: string): RegExp {
  const parts = template.split(/\$\{[^}]*\}/).map((part) => part.replace(/[.\\]/g, "\\$&"))
  return new RegExp(`^${parts.join("[\\w.-]+")}$`)
}

test("the app asks for every message", async () => {
  const source = readSource()
  // "a.b.c", the prefix "a.b." of a key put together, or "a.b" handed to a helper.
  const names = new Set([...source.matchAll(/["'`]([A-Za-z][\w-]*(?:\.[\w-]+)*)\.?["'`]/g)].map((match) => match[1]!))
  const templates = new Set([...source.matchAll(/`((?:[\w.-]|\$\{[^{}`]*\})+)`/g)].map((match) => match[1]!))
  const patterns = [...templates].filter((template) => template.replace(/\$\{[^}]*\}/g, "").includes(".")).map(toKeyPattern)

  const unused: string[] = []
  for (const file of readdirSync(messages)) {
    const bundle = (await import(path.join(messages, file)) as { default: unknown }).default
    for (const key of keysOf(bundle)) {
      const segments = key.split(".")
      const isNamed = segments.some((_, index) => {
        const name = segments.slice(0, index + 1).join(".")
        return names.has(name) && (index > 0 || name === "backendMessages")
      })
      if (!isNamed && !patterns.some((pattern) => pattern.test(key))) {
        unused.push(key)
      }
    }
  }
  expect(unused).toEqual([])
})
