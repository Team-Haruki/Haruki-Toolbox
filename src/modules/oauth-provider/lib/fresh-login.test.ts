import { describe, expect, it } from "bun:test"
import { isSessionTooOld } from "./fresh-login"

const AFTER = "2026-12-22T04:57:54Z"

describe("isSessionTooOld", () => {
  const login = { fresh_login_required: true, fresh_login_after: AFTER, request_url: "https://auth.example/oauth2/auth?prompt=login" }

  it("compares the sign-in with the earliest one the app accepts", () => {
    expect(isSessionTooOld(login, "2026-12-22T04:57:53.999Z")).toBe(true)
    expect(isSessionTooOld(login, "2026-12-22T04:57:54.000Z")).toBe(false)
    expect(isSessionTooOld(login, "2026-12-22T12:57:55+08:00")).toBe(false)
  })

  it("accepts any session where the backend does not check", () => {
    expect(isSessionTooOld({ request_url: login.request_url }, "2020-01-01T00:00:00Z")).toBe(false)
    expect(isSessionTooOld({ ...login, fresh_login_required: false }, "2020-01-01T00:00:00Z")).toBe(false)
  })

  it("leaves it to the backend when a time is unknown or no page may be shown", () => {
    expect(isSessionTooOld(login, undefined)).toBe(false)
    expect(isSessionTooOld({ ...login, fresh_login_after: undefined }, "2020-01-01T00:00:00Z")).toBe(false)
    expect(isSessionTooOld({ ...login, request_url: "https://auth.example/oauth2/auth?prompt=none&max_age=60" }, "2020-01-01T00:00:00Z")).toBe(false)
  })
})
