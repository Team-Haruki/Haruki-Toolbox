import { describe, expect, it } from "bun:test"
import { ADMIN_NAV_SECTIONS } from "@/config/navigation"
import { adminChildRoutes } from "./routes"

describe("admin pages for super admins only", () => {
  // A page the backend closes to plain admins must be missing from their menu
  // and refuse them when they open its address.
  it("marks the same pages in the menu and on the routes", () => {
    const items = ADMIN_NAV_SECTIONS.flatMap((section) => section.items)
    const fromNav = items.filter((item) => item.superOnly).map((item) => item.routeName)
    const fromRoutes = adminChildRoutes.filter((route) => route.meta?.requiresSuperAdmin).map((route) => String(route.name))
    expect(fromNav.sort()).toEqual(fromRoutes.sort())
    expect(fromNav.sort()).toEqual(["admin.config", "admin.webhooks"])
  })

  it("has a route for every menu entry", () => {
    const names = new Set(adminChildRoutes.map((route) => route.name))
    const items = ADMIN_NAV_SECTIONS.flatMap((section) => section.items)
    expect(items.filter((item) => !names.has(item.routeName))).toEqual([])
  })
})
