/**
 * What a device can carry, asked in one place by everything that holds a lot
 * of memory: the deck engines, the raw master files, the 3D and story engines.
 */
export type DeviceProfile = {
  /**
   * iOS/iPadOS, or any browser reporting 4 GB of device memory or less.
   * Safari does not report its memory, and WebKit on iOS kills a tab
   * somewhere around 1 GB, so every iPhone and iPad counts.
   */
  memoryConstrained: boolean
  touchDevice: boolean
  hardwareConcurrency: number | null
}

type NavigatorLike = {
  userAgent?: string
  platform?: string
  maxTouchPoints?: number
  hardwareConcurrency?: number
  deviceMemory?: number
}

export function detectDeviceProfile(
  nav: NavigatorLike | null | undefined = typeof navigator === "undefined" ? null : navigator,
): DeviceProfile {
  if (!nav) {
    return { memoryConstrained: false, touchDevice: false, hardwareConcurrency: null }
  }

  const userAgent = nav.userAgent ?? ""
  const maxTouchPoints = nav.maxTouchPoints ?? 0
  // iPadOS 13+ presents itself as a Mac; the touch points give it away.
  const isApplePhoneOrTablet = /iPhone|iPad|iPod/i.test(userAgent)
    || (/Macintosh|MacIntel/i.test(`${userAgent} ${nav.platform ?? ""}`) && maxTouchPoints > 1)
  const deviceMemory = typeof nav.deviceMemory === "number" && Number.isFinite(nav.deviceMemory) ? nav.deviceMemory : null
  const hardwareConcurrency = typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency > 0
    ? Math.floor(nav.hardwareConcurrency)
    : null

  return {
    memoryConstrained: isApplePhoneOrTablet || (deviceMemory != null && deviceMemory <= 4),
    touchDevice: maxTouchPoints > 1,
    hardwareConcurrency,
  }
}

let cachedProfile: DeviceProfile | null = null

export function getDeviceProfile(): DeviceProfile {
  cachedProfile ??= detectDeviceProfile()
  return cachedProfile
}
