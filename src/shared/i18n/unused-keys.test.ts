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

/** `a.b.${c}` as a pattern for the keys it can make. */
function toKeyPattern(template: string): RegExp {
  const parts = template.split(/\$\{[^}]*\}/).map((part) => part.replace(/[.\\]/g, "\\$&"))
  return new RegExp(`^${parts.join("[\\w.-]+")}$`)
}

/** The keys that nothing in `source` asks for. A group whose keys are put together at run time counts as used. */
function findUnused(source: string, keys: string[]): string[] {
  // "a.b.c", the prefix "a.b." of a key put together, or "a.b" handed to a helper.
  const names = new Set([...source.matchAll(/["'`]([A-Za-z][\w-]*(?:\.[\w-]+)*)\.?["'`]/g)].map((match) => match[1]!))
  // A template has to begin with the name of a group. One that begins with a value
  // could make any key, and the prefix it is given stands somewhere as a name.
  const templates = new Set([...source.matchAll(/`([A-Za-z][\w-]*\.(?:[\w.-]|\$\{[^{}`]*\})+)`/g)].map((match) => match[1]!))
  const patterns = [...templates].map(toKeyPattern)

  return keys.filter((key) => {
    const segments = key.split(".")
    const isNamed = segments.some((_, index) => {
      const name = segments.slice(0, index + 1).join(".")
      return names.has(name) && (index > 0 || name === "backendMessages")
    })
    return !isNamed && !patterns.some((pattern) => pattern.test(key))
  })
}

test("the app asks for every message", async () => {
  const bundles = await Promise.all(readdirSync(messages)
    .map((file) => import(path.join(messages, file)) as Promise<{ default: Record<string, unknown> }>))
  const keys = bundles.flatMap((bundle) => keysOf(bundle.default))
  // One made-up message per namespace: were it not reported, the scan would accept anything.
  const madeUp = [...new Set(keys.map((key) => key.split(".")[0]!))]
    .filter((namespace) => namespace !== "backendMessages")
    .map((namespace) => `${namespace}.nobodyAsks.forThis`)

  expect(madeUp.length).toBeGreaterThan(20)
  expect(findUnused(readSource(), [...keys, ...madeUp])).toEqual(madeUp)
})

test("a key counts as asked for when it is written out, or when its group is", () => {
  const source = `
    t("deck.form.title"); t(ready ? 'deck.form.ready' : \`deck.form.wait\`)
    resolveLabel(ctx, "cards.unit", unit); t("cards.rarity." + rarity)
    t(\`deck.modes.\${mode}\`); t(\`oauth.\${kind}.toast.retry\`)
    const key = \`\${prefix}.\${raw}\`; const last = \`\${prefix}.title\`
  `
  expect(findUnused(source, [
    "deck.form.title", "deck.form.ready", "deck.form.wait", "cards.unit.idol", "cards.rarity.rarity_4",
    "deck.modes.fast", "deck.modes.fast.hint", "oauth.login.toast.retry",
    "deck.form.help", "deck.other.title", "cards.attr.cool", "oauth.login.toast.title",
  ])).toEqual(["deck.form.help", "deck.other.title", "cards.attr.cool", "oauth.login.toast.title"])
})
