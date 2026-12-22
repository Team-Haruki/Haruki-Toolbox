import { expect, test } from "bun:test"
import { normalizeMysekaiPermissions, normalizeSuitePermissions } from "./game-binding-permissions"

test("a binding without a switch object has every switch off", () => {
  // The backend stores and answers null once all of them were turned off that way.
  for (const nothing of [null, undefined]) {
    expect(Object.values(normalizeSuitePermissions(nothing))).toEqual([false, false, false, false, false])
    expect(Object.values(normalizeMysekaiPermissions(nothing))).toEqual([false, false, false, false])
  }
})

test("takes the switches the backend answers with, and a missing one as off", () => {
  expect(normalizeSuitePermissions({ allowPublicApi: true, allowLuna: true })).toEqual({
    allowPublicApi: true, allowSakura: false, allow8823: false, allowResona: false, allowLuna: true,
  })
  expect(normalizeMysekaiPermissions({ allow8823: true })).toEqual({
    allowPublicApi: false, allow8823: true, allowResona: false, allowLuna: false,
  })
})
