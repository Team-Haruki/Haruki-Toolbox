import { describe, expect, it } from "bun:test"

const storage = {
  length: 0,
  clear: () => undefined,
  getItem: () => null,
  key: () => null,
  removeItem: () => undefined,
  setItem: () => undefined,
}

Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true })
Object.defineProperty(globalThis, "sessionStorage", { value: storage, configurable: true })

const { buildKratosBrowserFlowPath, readExpiredFlowReturnTo } = await import("./kratos")

describe("buildKratosBrowserFlowPath", () => {
  it("starts a flow with or without a return target", () => {
    expect(buildKratosBrowserFlowPath("login")).toBe("/self-service/login/browser")
    expect(buildKratosBrowserFlowPath("settings", { returnTo: " https://toolbox.example/user/settings?section=mfa " }))
      .toBe("/self-service/settings/browser?return_to=https%3A%2F%2Ftoolbox.example%2Fuser%2Fsettings%3Fsection%3Dmfa")
  })

  it("asks a login flow for the second factor", () => {
    expect(buildKratosBrowserFlowPath("login", { aal: "aal2", returnTo: "https://toolbox.example/admin/dashboard" }))
      .toBe("/self-service/login/browser?aal=aal2&return_to=https%3A%2F%2Ftoolbox.example%2Fadmin%2Fdashboard")
    expect(buildKratosBrowserFlowPath("login", { aal: "aal2" })).toBe("/self-service/login/browser?aal=aal2")
  })

  it("keeps the level off flows that have none", () => {
    expect(buildKratosBrowserFlowPath("registration", { aal: "aal2" })).toBe("/self-service/registration/browser")
  })
})

describe("readExpiredFlowReturnTo", () => {
  it("reads where an expired flow was heading", () => {
    expect(readExpiredFlowReturnTo({
      error: {
        id: "self_service_flow_expired",
        code: 410,
        details: { redirect_to: "https://id.example/self-service/login/browser", return_to: "https://toolbox.example/oauth2/login?login_challenge=c" },
      },
    })).toBe("https://toolbox.example/oauth2/login?login_challenge=c")
  })

  it("reads nothing from other refusals", () => {
    expect(readExpiredFlowReturnTo({ error: { code: 404 } })).toBe("")
    expect(readExpiredFlowReturnTo({ error: { code: 410, details: {} } })).toBe("")
    expect(readExpiredFlowReturnTo(null)).toBe("")
  })
})
