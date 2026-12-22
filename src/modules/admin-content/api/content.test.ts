import { afterAll, beforeAll, describe, expect, it } from "bun:test"
import type { InternalAxiosRequestConfig } from "axios"

function installStorageStub(name: "localStorage" | "sessionStorage") {
  const store = new Map<string, string>()
  Object.defineProperty(globalThis, name, {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
    },
  })
}

let originalAdapter: InternalAxiosRequestConfig["adapter"]

beforeAll(async () => {
  installStorageStub("localStorage")
  installStorageStub("sessionStorage")
  const { apiClient } = await import("@/core/http/call-api")
  originalAdapter = apiClient.defaults.adapter
})

// Test files share one process: leave the HTTP client as found.
afterAll(async () => {
  const { apiClient } = await import("@/core/http/call-api")
  apiClient.defaults.adapter = originalAdapter
})

async function respondWith(updatedData: unknown) {
  const { apiClient } = await import("@/core/http/call-api")
  apiClient.defaults.adapter = async (config) => ({
    data: { status: 200, message: "ok", updatedData },
    status: 200,
    statusText: "OK",
    headers: {},
    config,
  })
}

describe("admin content api normalizers", () => {
  it("normalizes friend groups and drops unnamed or malformed entries", async () => {
    await respondWith({
      items: [
        {
          id: 3,
          name: "Group",
          sort_order: "2",
          group_list: [
            { id: 7, name: " Member ", avatar: "a.png", bg: "b.png", group_info: "info", description: "about", url: "https://example.com/x", sort_order: 1 },
            { id: 8, name: "Unsafe", url: "javascript:alert(1)" },
            { id: 9, name: "  " },
            "not a record",
          ],
        },
        { id: 4, name: "" },
        null,
      ],
    })
    const { getFriendGroups } = await import("./friend-group")

    expect(await getFriendGroups()).toEqual([
      {
        id: 3,
        group: "Group",
        sortOrder: 2,
        groupList: [
          { id: 7, name: "Member", avatar: "a.png", bg: "b.png", groupInfo: "info", detail: "about", url: "https://example.com/x", sortOrder: 1 },
          { id: 8, name: "Unsafe", avatar: "", bg: "", groupInfo: undefined, detail: undefined, url: undefined, sortOrder: 0 },
        ],
      },
    ])
  })

  it("normalizes friend links", async () => {
    await respondWith({
      items: [
        { id: 5, name: "Link", detail: "desc", avatar: "a.png", url: "https://example.com", tags: ["t"], sortOrder: 3 },
        { id: 6, name: "" },
      ],
    })
    const { getFriendLinks } = await import("./friend-link")

    expect(await getFriendLinks()).toEqual([
      { id: "5", name: "Link", description: "desc", avatar: "a.png", url: "https://example.com/", tags: ["t"], sortOrder: 3 },
    ])
  })

  it("reads every page of the friend links", async () => {
    const { apiClient } = await import("@/core/http/call-api")
    const asked: unknown[] = []
    apiClient.defaults.adapter = async (config) => {
      asked.push(config.params?.page)
      const page = Number(config.params?.page ?? 1)
      const updatedData = { items: [{ id: page, name: `Link ${page}`, url: "https://example.com" }], ...(page < 3 ? { nextPage: page + 1 } : {}) }
      return { data: { status: 200, message: "ok", updatedData }, status: 200, statusText: "OK", headers: {}, config }
    }
    const { getFriendLinks } = await import("./friend-link")
    expect((await getFriendLinks()).map((link) => link.name)).toEqual(["Link 1", "Link 2", "Link 3"])
    expect(asked).toEqual([undefined, 2, 3])
  })

  it("tells whether the backend kept the link of a group item", async () => {
    const { createFriendGroupItem, updateFriendGroupItem } = await import("./friend-group")
    const item = { name: "Member", avatar: "", bg: "", url: "https://example.com/", sortOrder: 1 }

    await respondWith({ groupId: 1, created: true, item: { id: 2, ...item } })
    expect(await createFriendGroupItem("1", item)).toEqual({ linkKept: true })

    // Backends up to v9.8.1 answer without the field they dropped.
    await respondWith({ groupId: 1, created: false, item: { id: 2, name: "Member" } })
    expect(await updateFriendGroupItem("1", "2", item)).toEqual({ linkKept: false })
    expect(await updateFriendGroupItem("1", "2", { ...item, url: undefined })).toEqual({ linkKept: true })
  })
})
