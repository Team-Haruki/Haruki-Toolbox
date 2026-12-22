import { expect, it } from "bun:test"
import { handOverRegisteredBot, takeRegisteredBot } from "./registered-bot"

it("hands a registered bot over once", () => {
  const bot = { ownerId: "10001", botId: 91145149, credential: "fake-credential" }
  expect(takeRegisteredBot()).toBeNull()
  handOverRegisteredBot(bot)
  expect(takeRegisteredBot()).toEqual(bot)
  expect(takeRegisteredBot()).toBeNull()
})
