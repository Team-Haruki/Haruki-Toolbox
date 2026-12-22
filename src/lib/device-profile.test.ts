import { describe, expect, test } from "bun:test"
import { detectDeviceProfile } from "./device-profile"

const IPHONE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1"
const IPHONE_CHROME_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/130.0.0.0 Mobile/15E148 Safari/604.1"
const MAC_UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15"
const ANDROID_UA = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36"
const WINDOWS_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"

describe("detectDeviceProfile", () => {
  test("iPhone Safari and Chrome are memory constrained", () => {
    expect(detectDeviceProfile({ userAgent: IPHONE_UA, maxTouchPoints: 5, hardwareConcurrency: 6 }).memoryConstrained).toBe(true)
    expect(detectDeviceProfile({ userAgent: IPHONE_CHROME_UA, maxTouchPoints: 5 }).memoryConstrained).toBe(true)
  })

  test("iPadOS pretending to be a Mac is recognised by its touch points", () => {
    expect(detectDeviceProfile({ userAgent: MAC_UA, platform: "MacIntel", maxTouchPoints: 5 }).memoryConstrained).toBe(true)
    expect(detectDeviceProfile({ userAgent: MAC_UA, platform: "MacIntel", maxTouchPoints: 0 }).memoryConstrained).toBe(false)
  })

  test("low device memory is constrained on any platform", () => {
    expect(detectDeviceProfile({ userAgent: ANDROID_UA, maxTouchPoints: 5, deviceMemory: 4 }).memoryConstrained).toBe(true)
    expect(detectDeviceProfile({ userAgent: WINDOWS_UA, deviceMemory: 2 }).memoryConstrained).toBe(true)
  })

  test("android with enough memory is a touch device, not constrained", () => {
    const profile = detectDeviceProfile({ userAgent: ANDROID_UA, maxTouchPoints: 5, deviceMemory: 8, hardwareConcurrency: 8 })
    expect(profile).toEqual({ memoryConstrained: false, touchDevice: true, hardwareConcurrency: 8 })
  })

  test("missing navigator yields an unconstrained desktop profile", () => {
    expect(detectDeviceProfile(null)).toEqual({ memoryConstrained: false, touchDevice: false, hardwareConcurrency: null })
  })
})
