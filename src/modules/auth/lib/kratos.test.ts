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

const { buildKratosBrowserFlowPath } = await import("./kratos")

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
