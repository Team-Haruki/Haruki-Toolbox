import { afterEach, beforeEach, describe, expect, it } from "bun:test"
import { createApp, nextTick } from "vue"
import { createPinia, type Pinia } from "pinia"
import { createPersistedState } from "pinia-plugin-persistedstate"
import { useEventPlannerStore } from "@/shared/stores/event-planner"
import { useSekaiStationPrefsStore } from "@/modules/sekai-station/stores/sekai-station-prefs"
import { useSettingsStore } from "./settings"
import { syncStoresAcrossTabs } from "./sync-tabs"

interface Tab {
  listeners: Array<(event: unknown) => void>
  /** Runs `action` as this tab. */
  run: <T>(action: (pinia: Pinia) => T) => T
}

const GLOBALS = ["window", "localStorage"] as const
const previous = GLOBALS.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const)

// Other test files leave read-only stand-ins behind, so these are defined, not assigned.
function setGlobal(name: (typeof GLOBALS)[number], value: unknown) {
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value })
}

/** Tabs that share one localStorage: a write is saved at once, the other tabs hear of it on `deliver()`. */
class Browser {
  readonly saved = new Map<string, string>()
  writes = 0
  private readonly tabs: Tab[] = []
  private events: Array<{ from: Tab; key: string }> = []

  open(): Tab {
    const listeners: Tab["listeners"] = []
    const localStorage = {
      getItem: (key: string) => this.saved.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (this.saved.get(key) === value) {
          return
        }
        this.saved.set(key, value)
        this.writes += 1
        this.events.push({ from: tab, key })
      },
    }
    const window = { localStorage, addEventListener: (_type: string, listener: (event: unknown) => void) => listeners.push(listener) }
    let pinia: Pinia | null = null
    const tab: Tab = {
      listeners,
      run: (action) => {
        setGlobal("window", window)
        setGlobal("localStorage", localStorage)
        if (!pinia) {
          pinia = createPinia()
          pinia.use(createPersistedState())
          pinia.use(syncStoresAcrossTabs)
          createApp({}).use(pinia)
        }
        return action(pinia)
      },
    }
    this.tabs.push(tab)
    return tab
  }

  /** Delivers events until every tab is quiet. */
  async deliver() {
    for (let round = 0; round < 10; round += 1) {
      await nextTick()
      const events = this.events.splice(0)
      if (events.length === 0) {
        return
      }
      for (const { from, key } of events) {
        for (const tab of this.tabs.filter((item) => item !== from)) {
          tab.run(() => tab.listeners.forEach((listener) => listener({ key, storageArea: localStorage })))
          await nextTick()
        }
      }
    }
    throw new Error("the tabs keep answering each other")
  }
}

let browser: Browser
let first: Tab
let second: Tab

beforeEach(() => {
  browser = new Browser()
  first = browser.open()
  second = browser.open()
})

afterEach(() => {
  for (const [name, descriptor] of previous) {
    if (descriptor) {
      Object.defineProperty(globalThis, name, descriptor)
    } else {
      Reflect.deleteProperty(globalThis, name)
    }
  }
})

const plan = (target: string) => ({ targetPointInput: target, currentPointInput: "", brushes: [], cells: {} })

describe("stores of two tabs", () => {
  it("keep a setting the other tab changed", async () => {
    const [here, there] = [first.run(useSettingsStore), second.run(useSettingsStore)]
    first.run(() => here.setHideGameUserId(true))
    await browser.deliver()
    expect(there.hideGameUserId).toBe(true)

    // The write of the second tab saves the whole store, the first tab's choice included.
    second.run(() => there.setShowUnreleasedContent(true))
    await browser.deliver()
    expect([here.hideGameUserId, here.showUnreleasedContent]).toEqual([true, true])
  })

  it("take over what was removed in the other tab", async () => {
    const [here, there] = [first.run(useSekaiStationPrefsStore), second.run(useSekaiStationPrefsStore)]
    first.run(() => here.addKeyword("sage"))
    await browser.deliver()
    expect(there.filterKeywords).toEqual(["sage"])
    second.run(() => there.removeKeyword("sage"))
    await browser.deliver()
    expect(here.filterKeywords).toEqual([])
  })

  it("agree and fall silent when both write before they hear of each other", async () => {
    const [here, there] = [first.run(useSettingsStore), second.run(useSettingsStore)]
    first.run(() => here.setTimeZoneDisplay("server"))
    await nextTick()
    second.run(() => there.setPreferredVocalType("original"))
    await browser.deliver()
    expect([here.timeZoneDisplay, here.preferredVocalType]).toEqual([there.timeZoneDisplay, there.preferredVocalType])
  })

  it("repair what an older version saved", async () => {
    const store = first.run(useSettingsStore)
    second.run(() => localStorage.setItem("settings", JSON.stringify({ theme: "sepia", preferredAssetEndpoint: "china", locale: "xx" })))
    await browser.deliver()
    expect([store.theme, store.preferredAssetEndpoint, store.locale]).toEqual(["system", "china_cdn", "zh-CN"])
  })
})

describe("event-planner plans of two tabs", () => {
  it("keeps both when two tabs save different plans at the same time", async () => {
    const [here, there] = [first.run(useEventPlannerStore), second.run(useEventPlannerStore)]
    first.run(() => here.savePlan("a", plan("100")))
    await nextTick()
    second.run(() => there.savePlan("b", plan("200")))
    await browser.deliver()
    expect(Object.keys(here.plans).sort()).toEqual(["a", "b"])
    expect(Object.keys(there.plans).sort()).toEqual(["a", "b"])
  })

  it("keeps the newer version of a plan, and does not call an opened plan newer", async () => {
    const [here, there] = [first.run(useEventPlannerStore), second.run(useEventPlannerStore)]
    first.run(() => here.savePlan("a", plan("100")))
    await browser.deliver()
    const { updatedAt } = there.getPlan("a")!
    const { writes } = browser
    second.run(() => there.savePlan("a", plan("100")))
    await browser.deliver()
    expect([there.getPlan("a")!.updatedAt, browser.writes]).toEqual([updatedAt, writes])

    here.plans.a!.updatedAt = updatedAt - 10
    second.run(() => there.mergePlans({ plans: { a: { ...plan("1"), updatedAt: updatedAt - 1 } } }))
    expect(there.getPlan("a")!.targetPointInput).toBe("100")
  })

  it("does not bring back plans the limit dropped", async () => {
    const [here, there] = [first.run(useEventPlannerStore), second.run(useEventPlannerStore)]
    const saved = Object.fromEntries(Array.from({ length: 21 }, (_, index) => [`event-${index}`, { ...plan("1"), updatedAt: index + 1 }]))
    second.run(() => there.mergePlans({ plans: saved }))
    await browser.deliver()
    for (const store of [here, there]) {
      expect(Object.keys(store.plans)).toHaveLength(20)
      expect(store.getPlan("event-0")).toBeNull()
    }
  })

  it("saves no plan for an event that was only looked at, but keeps one that was cleared", async () => {
    browser.saved.set("event-planner", JSON.stringify({ plans: { a: { ...plan("100"), updatedAt: 1 } } }))
    const [here, there] = [first.run(useEventPlannerStore), second.run(useEventPlannerStore)]
    first.run(() => here.savePlan("looked-at", plan("")))
    expect(here.getPlan("looked-at")).toBeNull()

    first.run(() => here.savePlan("a", plan("")))
    await browser.deliver()
    expect(there.getPlan("a")?.targetPointInput).toBe("")
  })

  it("drops the empty plans of older versions before a real one", () => {
    const real = { ...plan("100"), updatedAt: 1 }
    const empty = Object.fromEntries(Array.from({ length: 19 }, (_, index) => [`viewed-${index}`, { ...plan(""), updatedAt: index + 2 }]))
    browser.saved.set("event-planner", JSON.stringify({ plans: { real, ...empty } }))
    const store = first.run(useEventPlannerStore)
    first.run(() => store.savePlan("new", plan("200")))
    expect(Object.keys(store.plans)).toHaveLength(20)
    expect(store.getPlan("real")).not.toBeNull()
    expect(store.getPlan("viewed-0")).toBeNull()
    expect(store.getPlan("viewed-1")).not.toBeNull()
  })

  it("ignores saved values that are not plans", () => {
    browser.saved.set("event-planner", JSON.stringify({ plans: { a: plan("1"), b: null, c: { ...plan("3"), updatedAt: 3 } } }))
    expect(Object.keys(first.run(useEventPlannerStore).plans)).toEqual(["c"])
  })
})
