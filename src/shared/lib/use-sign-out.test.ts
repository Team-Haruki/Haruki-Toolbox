import { installStorageStubs } from "@/core/session/session-test-storage"
import { afterEach, beforeEach, expect, it, mock } from "bun:test"
import { createPinia, setActivePinia } from "pinia"
import { FakeSessionServices } from "@/core/session/session-test-support"
import { setI18nLocale } from "@/shared/i18n"
import { useUserStore } from "@/shared/stores/user"
import { useSignOut } from "./use-sign-out"

interface FailureToast {
  title: string
  description?: string
  action?: { label: string; onClick: () => void }
}
let failures: FailureToast[] = []
void mock.module("vue-sonner", () => ({
  toast: { error: (title: string, options: Omit<FailureToast, "title">) => failures.push({ title, ...options }) },
}))

let services: FakeSessionServices
let visited: string[]

beforeEach(async () => {
  installStorageStubs()
  setActivePinia(createPinia())
  await setI18nLocale("zh-CN")
  failures = []
  visited = []
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: { location: { assign: (path: string) => visited.push(path) } },
  })
  services = new FakeSessionServices()
  services.install()
  useUserStore().setUser({ userId: "user-1", name: "Haruki" })
  useUserStore().setSessionStatus("signed-in")
})

afterEach(() => {
  services.restore()
  delete (globalThis as { window?: unknown }).window
})

it("signs out once, however often the button is pressed", async () => {
  const { signingOut, signOut } = useSignOut()
  const done = signOut()
  expect(signingOut.value).toBe(true)
  await signOut()
  await done
  expect(services.count("logout")).toBe(1)
  expect(visited).toEqual(["/user/login"])
  expect(failures).toEqual([])
})

it("a sign-out that failed keeps the person signed in and can be tried again", async () => {
  const working = services.logoutFlow
  services.logoutFlow = { status: 500 }
  const { signingOut, signOut } = useSignOut()
  await signOut()
  expect(signingOut.value).toBe(false)
  expect(visited).toEqual([])
  expect(useUserStore().userId).toBe("user-1")
  expect(failures).toHaveLength(1)
  expect(failures[0]!.description).toBeTruthy()

  services.logoutFlow = working
  failures[0]!.action!.onClick()
  while (visited.length === 0) await new Promise((resolve) => setTimeout(resolve, 1))
  expect(visited).toEqual(["/user/login"])
  expect(failures).toHaveLength(1)
})
