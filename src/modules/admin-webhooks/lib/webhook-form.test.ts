import { describe, expect, it } from "bun:test"
import { buildWebhookUpdate, type WebhookFormValues } from "./webhook-form"

const CURRENT = { callbackUrl: "https://a.example/hook", enabled: true }
const UNTOUCHED: WebhookFormValues = { ...CURRENT, credential: "", bearer: "", clearBearer: false }

describe("buildWebhookUpdate", () => {
  it("is empty for an untouched form", () => {
    expect(buildWebhookUpdate(CURRENT, UNTOUCHED)).toEqual({})
  })

  it("sends only what changed", () => {
    expect(buildWebhookUpdate(CURRENT, { ...UNTOUCHED, enabled: false })).toEqual({ enabled: false })
    expect(buildWebhookUpdate(CURRENT, { ...UNTOUCHED, callbackUrl: "https://b.example/hook" })).toEqual({ callbackUrl: "https://b.example/hook" })
    expect(buildWebhookUpdate(CURRENT, { ...UNTOUCHED, credential: "new", bearer: "token" })).toEqual({ credential: "new", bearer: "token" })
  })

  it("clears the bearer token rather than writing the typed one", () => {
    expect(buildWebhookUpdate(CURRENT, { ...UNTOUCHED, bearer: "token", clearBearer: true })).toEqual({ clearBearer: true })
  })
})
