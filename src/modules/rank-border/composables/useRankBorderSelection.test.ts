import { installStorageStubs } from "@/core/session/session-test-storage"
import { afterEach, beforeEach, describe, expect, test } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { effectScope, type EffectScope } from "vue"
import { useSekaiCatalogStore } from "@/shared/sekai/catalog-store"
import { useSettingsStore } from "@/shared/stores/settings"
import { useUserStore } from "@/shared/stores/user"
import type { SekaiRegion } from "@/types"
import { settle } from "../api/tracker-socket-test-support"
import { STORAGE_KEY } from "../lib/rank-border-constants"
import { useRankBorderSelection } from "./useRankBorderSelection"

const HOUR_MS = 3_600_000
const event = (id: number, startsIn: number, endsIn: number) => ({
  id,
  name: `Event ${id}`,
  eventType: "marathon",
  startAt: Date.now() + startsIn * HOUR_MS,
  aggregateAt: Date.now() + endsIn * HOUR_MS,
  closedAt: Date.now() + endsIn * HOUR_MS,
})

let scope: EffectScope
let requestedRegions: string[]

const saved = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as { region?: string } | null
const remember = (state: Record<string, unknown>) => localStorage.setItem(STORAGE_KEY, JSON.stringify(state))

function openPage() {
  return scope.run(() => useRankBorderSelection())!
}

/** The account record arrives. */
async function answerAccount(servers: SekaiRegion[]) {
  const user = useUserStore()
  user.setSessionStatus("signed-in")
  user.replaceUser({
    userId: "user-1",
    gameAccountBindings: servers.map((server, index) => ({ server, userId: String(1000 + index), verified: true, isDefault: index === 0 })),
  } as Parameters<typeof user.replaceUser>[0])
  user.setSettingsSyncState("synced")
  await settle()
}

beforeEach(() => {
  installStorageStubs()
  setActivePinia(createPinia())
  requestedRegions = []
  useSekaiCatalogStore().getResource = (async (region, _key, _files, build) => {
    requestedRegions.push(region)
    return {
      // The region's events: one running, one before it.
      value: build({ events: [event(101, -200, -100), event(102, -10, 100)], worldBlooms: [], gameCharacters: [] }),
      warning: null,
    }
  }) as ReturnType<typeof useSekaiCatalogStore>["getResource"]
  useSettingsStore().sekaiCatalogRegionMode = "follow"
  scope = effectScope()
})

afterEach(() => scope.stop())

describe("the server the page opens on", () => {
  test("a first visit shows a ranking at once and moves to the bound account's server when it is known", async () => {
    useUserStore().setSessionStatus("checking")
    const page = openPage()
    const start = page.selectedRegion.value
    expect(requestedRegions).toEqual([start])
    page.updateInterval("900")
    await settle()
    // Nothing that was only a guess is remembered.
    expect(saved()?.region).toBeUndefined()

    const server = start === "tw" ? "kr" : "tw"
    await answerAccount([server, "jp"])

    expect(page.selectedRegion.value).toBe(server)
    expect(page.selectedAccount.value?.server).toBe(server)
    expect(saved()?.region).toBe(server)
  })

  test.each([
    ["the account record cannot be read", "signed-in", "failed"],
    ["nobody answers whether there is a session", "unknown", "idle"],
  ] as const)("the guess stays open while %s", async (_name, status, syncState) => {
    remember({ accountKey: "tw:1000:0" })
    useUserStore().setSessionStatus("checking")
    const page = openPage()
    const start = page.selectedRegion.value
    useUserStore().setSessionStatus(status)
    useUserStore().setSettingsSyncState(syncState)
    page.updateInterval("900")
    await settle()
    expect(page.selectedRegion.value).toBe(start)
    expect(saved()).toMatchObject({ intervalSeconds: "900", accountKey: "tw:1000:0" })
    expect(saved()?.region).toBeUndefined()

    const server = start === "tw" ? "kr" : "tw"
    await answerAccount([server])
    expect(page.selectedRegion.value).toBe(server)
    expect(saved()?.region).toBe(server)
  })

  test("a server picked before the account arrives stays", async () => {
    useUserStore().setSessionStatus("checking")
    const page = openPage()
    page.updateRegion("en")
    await answerAccount(["tw"])
    expect(page.selectedRegion.value).toBe("en")
  })

  test("the same goes for an event picked on the server the page opened on", async () => {
    useUserStore().setSessionStatus("checking")
    const page = openPage()
    const start = page.selectedRegion.value
    await settle()
    page.updateEvent("101")
    await answerAccount([start === "tw" ? "kr" : "tw"])
    expect([page.selectedRegion.value, page.selectedEventId.value]).toEqual([start, "101"])
    // The picked event outlives the page: leave nothing picked for the next test.
    page.updateEvent("102")
  })

  test("a remembered server wins over the account", async () => {
    remember({ region: "kr", endpoint: "https://saved-tracker.example" })
    useUserStore().setSessionStatus("checking")
    const page = openPage()
    await answerAccount(["tw"])
    expect(page.selectedRegion.value).toBe("kr")
    page.updateInterval("900")
    await settle()
    // A tracker address saved by an older version is dropped.
    expect(saved()).not.toHaveProperty("endpoint")
  })

  test("without an account the guess is kept", async () => {
    useUserStore().setSessionStatus("checking")
    const page = openPage()
    const start = page.selectedRegion.value
    useUserStore().setSessionStatus("signed-out")
    await settle()
    expect(page.selectedRegion.value).toBe(start)
    expect(saved()?.region).toBe(start)
  })
})

test("the accounts this tab remembers are offered only once the session is known", async () => {
  remember({ region: "jp", accountKey: "tw:1000:0" })
  const user = useUserStore()
  user.setUser({ userId: "somebody-else", gameAccountBindings: [{ server: "tw", userId: "1000", verified: true }] })
  user.setSessionStatus("checking")
  const page = openPage()
  expect([page.accounts.value, page.selectedAccount.value]).toEqual([[], null])

  await answerAccount(["en"])
  expect(page.accounts.value.map((account) => account.server)).toEqual(["en"])
  expect(page.selectedAccount.value?.server).toBe("en")
})

describe("the event the page opens on", () => {
  beforeEach(() => {
    remember({ region: "jp" })
    useUserStore().setSessionStatus("signed-out")
  })

  test("is the running one, and a picked one is back after a detail page", async () => {
    const page = openPage()
    await settle()
    expect(page.selectedEventId.value).toBe("102")
    page.updateEvent("101")

    scope.stop()
    scope = effectScope()
    const again = openPage()
    expect(again.selectedEventId.value).toBe("101")
    await settle()
    expect(again.selectedEventId.value).toBe("101")

    // Back on the running event there is nothing to hold on to.
    again.updateEvent("102")
    scope.stop()
    scope = effectScope()
    expect(openPage().selectedEventId.value).toBeNull()
  })

  test("another server starts from its own running event", async () => {
    const page = openPage()
    await settle()
    page.updateEvent("101")
    page.updateRegion("en")
    expect(page.selectedEventId.value).toBeNull()
    await settle()
    expect(page.selectedEventId.value).toBe("102")
  })
})
