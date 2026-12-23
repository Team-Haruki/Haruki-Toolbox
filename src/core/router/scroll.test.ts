import { describe, expect, test } from "bun:test"
import { isPickOnSamePage, type ScrollMeta } from "./scroll"

function navigate(meta: ScrollMeta, from: Record<string, string>, to: Record<string, string>, target: { path?: string; hash?: string } = {}) {
    return isPickOnSamePage({ path: "/page", hash: "", ...target, query: to, meta }, { path: "/page", query: from })
}

describe("isPickOnSamePage", () => {
    test("a page without a flag scrolls to the top on a query change", () => {
        expect(navigate({}, {}, { sort: "point" })).toBe(false)
    })

    test("a flagged page stays for any key, but not for another page or an anchor", () => {
        expect(navigate({ scrollMemory: true }, {}, { sort: "point" })).toBe(true)
        expect(navigate({ keepsScrollOnQueryChange: true }, {}, { sort: "point" })).toBe(true)
        expect(navigate({ keepsScrollOnQueryChange: true }, {}, {}, { path: "/other" })).toBe(false)
        expect(navigate({ keepsScrollOnQueryChange: true }, {}, {}, { hash: "#part" })).toBe(false)
    })

    test("a page that names its picks stays only when nothing else changed", () => {
        const meta: ScrollMeta = { keepsScrollOnQueryChange: ["interval", "mode"] }
        expect(navigate(meta, { target: "user:1", interval: "60" }, { target: "user:1", interval: "3600" })).toBe(true)
        expect(navigate(meta, { target: "user:1", mode: "total" }, { target: "user:1" })).toBe(true)
        expect(navigate(meta, { target: "user:1", interval: "60" }, { target: "user:2", interval: "3600" })).toBe(false)
        expect(navigate(meta, { target: "user:1", own: "1" }, { target: "user:1" })).toBe(false)
    })
})
