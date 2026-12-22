import { expect, it } from "bun:test"
import { pickDefaultDeckAccountKey } from "./useDeckAccountOptions"

it("starts with the default account, then the first one", () => {
  expect(pickDefaultDeckAccountKey([{ key: "a", isDefault: false }, { key: "b", isDefault: true }])).toBe("b")
  expect(pickDefaultDeckAccountKey([{ key: "a", isDefault: false }, { key: "b", isDefault: false }])).toBe("a")
  expect(pickDefaultDeckAccountKey([])).toBe("")
})
