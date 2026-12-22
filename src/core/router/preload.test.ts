import { afterEach, describe, expect, it } from "bun:test"
import { createMemoryHistory, createRouter } from "vue-router"
import { preloadInitialRoute } from "./preload"

const original = Object.getOwnPropertyDescriptor(globalThis, "window")

function openOn(pathname: string, isLoggedIn: boolean, load = async () => ({ render: () => null })) {
  const loaded: string[] = []
  const page = (name: string) => () => {
    loaded.push(name)
    return load()
  }
  Object.defineProperty(globalThis, "window", { configurable: true, value: { location: { pathname, search: "?q=1", hash: "" } } })
  preloadInitialRoute(createRouter({
    history: createMemoryHistory(),
    routes: [{
      path: "/",
      component: page("layout"),
      children: [
        { path: "cards", component: page("cards") },
        { path: "account", component: page("account"), meta: { requiresAuth: true } },
        { path: "admin", component: page("admin"), meta: { requiresAdmin: true } },
      ],
    }],
  }), isLoggedIn)
  return loaded
}

describe("preloadInitialRoute", () => {
  afterEach(() => {
    if (original) Object.defineProperty(globalThis, "window", original)
    else Reflect.deleteProperty(globalThis, "window")
  })

  it("loads the layout and the page the browser was opened on", () => {
    expect(openOn("/cards", false).sort()).toEqual(["cards", "layout"])
  })

  it("leaves a page that needs an account alone until somebody is signed in", () => {
    expect(openOn("/account", false)).toEqual([])
    expect(openOn("/account", true).sort()).toEqual(["account", "layout"])
  })

  it("never loads the admin area ahead of its guard", () => {
    expect(openOn("/admin", false)).toEqual([])
    expect(openOn("/admin", true)).toEqual([])
  })

  it("does not raise when a chunk fails: the navigation reports it", async () => {
    const rejections: unknown[] = []
    const record = (reason: unknown) => rejections.push(reason)
    process.on("unhandledRejection", record)
    openOn("/cards", false, async () => { throw new Error("chunk failed") })
    await new Promise((resolve) => setTimeout(resolve, 5))
    process.off("unhandledRejection", record)
    expect(rejections).toEqual([])
  })
})
