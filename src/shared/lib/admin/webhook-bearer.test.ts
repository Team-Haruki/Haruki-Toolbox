import { expect, test } from "bun:test"
import { needsBearerAgain } from "./webhook-bearer"

const STORED = { callbackUrl: "https://bot.example.test/callback", hasBearer: true }
const moved = (callbackUrl: string) => needsBearerAgain(STORED, { callbackUrl, bearer: "", clearBearer: false })

test("asks for the token exactly when the backend would refuse to keep it", () => {
  // The cases of the backend's own TestSameWebhookOrigin.
  expect(moved("https://bot.example.test/other?x=1")).toBe(false)
  expect(moved("https://BOT.example.test:443/")).toBe(false)
  expect(moved(" https://bot.example.test/callback ")).toBe(false)
  expect(moved("http://bot.example.test/callback")).toBe(true)
  expect(moved("https://bot.example.test:8443/callback")).toBe(true)
  expect(moved("https://bot.example.test.evil.test/")).toBe(true)
  expect(moved("https://evil.test/?bot.example.test")).toBe(true)
  expect(moved("https://sub.bot.example.test/{server}")).toBe(true)
  expect(moved("")).toBe(false)
  expect(moved("https://")).toBe(false)
})

test("does not ask when nothing stored would travel along", () => {
  const callbackUrl = "https://evil.test/"
  expect(needsBearerAgain({ ...STORED, hasBearer: false }, { callbackUrl, bearer: "", clearBearer: false })).toBe(false)
  expect(needsBearerAgain(STORED, { callbackUrl, bearer: "new", clearBearer: false })).toBe(false)
  expect(needsBearerAgain(STORED, { callbackUrl, bearer: "  ", clearBearer: false })).toBe(true)
  expect(needsBearerAgain(STORED, { callbackUrl, bearer: "", clearBearer: true })).toBe(false)
})
