import { afterEach, describe, expect, it } from "bun:test"
import { createMemoryHistory, createRouter } from "vue-router"
import { prepareMasterData, preloadInitialRoute } from "./preload"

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

describe("prepareMasterData", () => {
  const originalWorker = Object.getOwnPropertyDescriptor(globalThis, "Worker")

  afterEach(() => {
    if (original) Object.defineProperty(globalThis, "window", original)
    else Reflect.deleteProperty(globalThis, "window")
    if (originalWorker) Object.defineProperty(globalThis, "Worker", originalWorker)
    else Reflect.deleteProperty(globalThis, "Worker")
  })

  function open(pathname: string, search = "") {
    const posted: { type: string; region: string }[] = []
    let failed: ((event: { message: string }) => void) | undefined
    class FakeWorker {
      addEventListener(type: string, listener: (event: { message: string }) => void) {
        if (type === "error") failed = listener
      }
      postMessage(request: { type: string; region: string }) {
        posted.push(request)
      }
      terminate() {}
    }
    Object.defineProperty(globalThis, "Worker", { configurable: true, writable: true, value: FakeWorker })
    Object.defineProperty(globalThis, "window", { configurable: true, value: { location: { pathname, search, hash: "" } } })
    prepareMasterData(createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/cards", component: { render: () => null }, meta: { masterData: true } },
        { path: "/about", component: { render: () => null } },
      ],
    }), "tw")
    // The client keeps its worker until it breaks: the next test gets its own.
    failed?.({ message: "over" })
    return posted.map(({ type, region }) => `${type} ${region}`)
  }

  it("asks for the version of the server the page is about to show", () => {
    expect(open("/cards")).toEqual(["prepare-region tw"])
    expect(open("/cards", "?region=en")).toEqual(["prepare-region en"])
    expect(open("/cards", "?region=nowhere")).toEqual(["prepare-region tw"])
  })

  it("leaves pages without master data alone", () => {
    expect(open("/about")).toEqual([])
  })

  it("does not keep the app from starting where there are no workers", () => {
    Object.defineProperty(globalThis, "window", { configurable: true, value: { location: { pathname: "/cards", search: "", hash: "" } } })
    Object.defineProperty(globalThis, "Worker", { configurable: true, writable: true, value: undefined })
    expect(() => prepareMasterData(createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/cards", component: { render: () => null }, meta: { masterData: true } }],
    }), "jp")).not.toThrow()
  })
})
