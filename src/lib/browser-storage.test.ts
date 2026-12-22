import "@/core/session/session-test-storage"
import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { consumeLoginSuccessPendingFlag, markLoginSuccessPending } from "@/modules/auth/lib/login-success"
import { installStorageStubs } from "@/core/session/session-test-storage"
import { openBrowserStorage } from "./browser-storage"

function blockStorage() {
  for (const name of ["localStorage", "sessionStorage"] as const) {
    Object.defineProperty(globalThis, name, {
      configurable: true,
      get() {
        throw new DOMException("Access is denied for this document.", "SecurityError")
      },
    })
  }
}

beforeEach(installStorageStubs)
afterEach(installStorageStubs)

describe("openBrowserStorage", () => {
  test("uses the browser's storage", () => {
    openBrowserStorage("localStorage").setItem("a", "1")
    expect(localStorage.getItem("a")).toBe("1")
    expect(sessionStorage.getItem("a")).toBeNull()
  })

  test("remembers for as long as the page where site data is blocked", () => {
    blockStorage()
    const storage = openBrowserStorage("sessionStorage")
    storage.setItem("a", "1")
    expect(storage.getItem("a")).toBe("1")
    storage.removeItem("a")
    expect(storage.getItem("a")).toBeNull()
  })

  test("a blocked storage does not stop the sign-in notice either", () => {
    const original = globalThis.window
    blockStorage()
    Object.defineProperty(globalThis, "window", { configurable: true, writable: true, value: globalThis })
    try {
      expect(() => markLoginSuccessPending()).not.toThrow()
      expect(consumeLoginSuccessPendingFlag(true)).toBe(false)
    } finally {
      Object.defineProperty(globalThis, "window", { configurable: true, writable: true, value: original })
    }
  })
})
