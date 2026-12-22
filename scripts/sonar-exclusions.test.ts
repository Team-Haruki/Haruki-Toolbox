import { expect, test } from "bun:test"
import { existsSync, readFileSync } from "node:fs"
import path from "node:path"

const root = path.resolve(import.meta.dir, "..")

function coverageExclusions(): string[] {
  const properties = readFileSync(path.join(root, "sonar-project.properties"), "utf8").replace(/\\\n\s*/g, "")
  return /^sonar\.coverage\.exclusions=(.*)$/m.exec(properties)![1]!.split(",")
}

test("the files left out of the coverage exist and have no test of their own", () => {
  const files = coverageExclusions().filter((entry) => !entry.includes("*"))
  expect(files.length).toBeGreaterThan(0)
  expect(files.filter((file) => !existsSync(path.join(root, file)))).toEqual([])
  expect(files.filter((file) => existsSync(path.join(root, file.replace(/\.ts$/, ".test.ts"))))).toEqual([])
})
