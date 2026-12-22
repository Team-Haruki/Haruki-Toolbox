import { afterAll, beforeAll, describe, expect, it } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import type { InternalAxiosRequestConfig } from "axios"

/**
 * Calls every admin API function once against a stub and checks method and
 * path against the routes the backend registers.
 *
 * `admin-routes.golden.txt` is the `/api/admin` part of the backend's
 * `api/testdata/routes.golden`; copy it again when the backend adds a route:
 *   grep /api/admin ../Haruki-Toolbox-Backend/api/testdata/routes.golden
 */
const MODULES_DIR = join(import.meta.dir, "../..")
const ROUTES = readFileSync(join(import.meta.dir, "admin-routes.golden.txt"), "utf8").trim().split("\n")

const USER = "42"
const SOCIAL = { platform: "qq", userId: "10001", comment: "" }

/** Arguments for every exported request function; a new one needs an entry here. */
const CALLS: Record<string, unknown[]> = {
  // admin
  reauthenticateAdmin: ["password"],
  // admin-bot-security
  getBotSecurityAlerts: [],
  getBotSecurityAlertTotal: ["open"],
  getBotSecuritySummary: [],
  updateBotSecurityAlert: [7, { status: "resolved" }],
  // admin-config
  getPublicApiKeys: [],
  updatePublicApiKeys: [["userCards"]],
  getRuntimeConfig: [],
  updateRuntimeConfig: [{}],
  // admin-content
  getFriendGroups: [],
  createFriendGroup: [{ group: "g", sortOrder: 0 }],
  updateFriendGroup: ["1", { group: "g", sortOrder: 0 }],
  deleteFriendGroup: ["1"],
  createFriendGroupItem: ["1", { name: "n" }],
  updateFriendGroupItem: ["1", "2", { name: "n" }],
  deleteFriendGroupItem: ["1", "2"],
  getFriendLinks: [],
  createFriendLink: [{ name: "n" }],
  updateFriendLink: ["1", { name: "n" }],
  deleteFriendLink: ["1"],
  // admin-game-bindings
  getGlobalGameBindings: [],
  getGameBindingStats: [],
  deleteGlobalGameBinding: ["jp", "100"],
  reassignGlobalGameBinding: ["jp", "100", USER],
  batchDeleteGameBindings: [[{ server: "jp", gameUserId: "100" }]],
  // admin-oauth-clients
  createOAuthClient: [{ name: "app" }],
  getOAuthClients: [],
  updateOAuthClient: ["app", { name: "app" }],
  setOAuthClientActive: ["app", true],
  rotateClientSecret: ["app"],
  deleteOAuthClient: ["app"],
  getOAuthClientStatistics: ["app"],
  getOAuthClientAuthorizations: ["app"],
  revokeOAuthClient: ["app"],
  restoreOAuthClient: ["app"],
  getOAuthClientAuditLogs: ["app"],
  getOAuthClientAuditSummary: ["app"],
  getOAuthClientWebhooks: ["app"],
  createOAuthClientWebhook: ["app", { callbackUrl: "https://example.test" }],
  updateOAuthClientWebhook: ["app", "1", { enabled: true }],
  deleteOAuthClientWebhook: ["app", "1"],
  // admin-risk
  getRiskEvents: [],
  getRiskEventTotal: [{}],
  createRiskEvent: [{}],
  resolveRiskEvent: ["1"],
  getRiskRules: [],
  updateRiskRules: [[]],
  // admin-sponsors
  getAdminSponsorDetail: ["s1"],
  createAdminSponsor: [{ name: "n" }],
  addAdminSponsorManualDuration: ["s1", {}],
  updateAdminSponsorManualDuration: ["s1", 3, {}],
  deleteAdminSponsorManualDuration: ["s1", 3],
  listAdminSponsors: [],
  updateAdminSponsorProfile: ["s1", {}],
  syncAdminSponsorsFromAfdian: [],
  listToolboxSponsorUsers: ["q", 1],
  updateToolboxSponsorAccess: [USER, "granted", "note"],
  // admin-statistics
  getDashboard: [],
  getTimeseries: [],
  getUploadAnalytics: [],
  getSystemLogs: [],
  getSystemLogSummary: [],
  exportSystemLogs: [],
  getSystemLogDetail: ["1"],
  getUploadLogs: [],
  getUploadLogAnalytics: [],
  // admin-users
  getAuthorizedSocialPlatforms: [USER],
  createAuthorizedSocialPlatform: [USER, SOCIAL],
  updateAuthorizedSocialPlatform: [USER, 3, SOCIAL],
  deleteAuthorizedSocialPlatform: [USER, 3],
  getGameAccountBindings: [USER],
  updateGameAccountBinding: [USER, "jp", "100", {}],
  updateAllowCNMysekai: [USER, true],
  deleteGameAccountBinding: [USER, "jp", "100"],
  regenerateIOSUploadCode: [USER],
  deleteIOSUploadCode: [USER],
  getUserOAuthAuthorizations: [USER],
  revokeUserOAuth: [USER],
  getSocialPlatform: [USER],
  updateSocialPlatform: [USER, SOCIAL],
  deleteSocialPlatform: [USER],
  getUsers: [],
  getUserDetail: [USER],
  getUserActivity: [USER],
  banUser: [USER],
  unbanUser: [USER],
  forceLogout: [USER],
  getUserRole: [USER],
  updateUserRole: [USER, "admin"],
  deleteUser: [USER, USER],
  restoreUser: [USER],
  resetPassword: [USER],
  updateUserEmail: [USER, "new@example.test"],
  batchBan: [{ userIds: [USER] }],
  batchUnban: [{ userIds: [USER] }],
  batchForceLogout: [{ userIds: [USER] }],
  batchRole: [{ userIds: [USER], role: "admin" }],
  batchAllowCNMysekai: [{ userIds: [USER], allowCNMysekai: true }],
  // admin-webhooks
  getAdminWebhookSettings: [],
  updateAdminWebhookSettings: [{ enabled: true }],
  listAdminWebhookEndpoints: [],
  createAdminWebhookEndpoint: [{ callbackUrl: "https://example.test" }],
  updateAdminWebhookEndpoint: ["w1", { enabled: true }],
  deleteAdminWebhookEndpoint: ["w1"],
  getAdminWebhookSubscribers: ["w1"],
  // tickets, admin side
  getAdminTickets: [],
  getAdminTicketDetail: ["t1"],
  addAdminTicketMessage: ["t1", { message: "m" }],
  updateTicketStatus: ["t1", { status: "closed" }],
  assignTicket: ["t1", {}],
  getAdminTicketNotificationPreference: [],
  updateAdminTicketNotificationPreference: [true],
  getAdminTicketNotificationRecipients: [],
  updateAdminUserTicketNotificationPreference: [USER, true],
}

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

/** Every request function of the admin API files, by name. */
async function loadRequestFunctions(): Promise<Map<string, (...args: unknown[]) => unknown>> {
  const files = readdirSync(MODULES_DIR)
    .filter((module) => /^admin(-|$)/.test(module))
    .flatMap((module) => readdirSync(join(MODULES_DIR, module, "api")).map((file) => join(module, "api", file)))
    .filter((file) => file.endsWith(".ts") && !file.endsWith(".test.ts") && !file.endsWith("/index.ts"))
  const functions = new Map<string, (...args: unknown[]) => unknown>()
  for (const file of [...files, "tickets/api/admin.ts"]) {
    const exports = await import(join(MODULES_DIR, file)) as Record<string, unknown>
    for (const [name, value] of Object.entries(exports)) {
      if (typeof value !== "function" || name.startsWith("normalize") || name === "userBase") continue
      functions.set(name, value as (...args: unknown[]) => unknown)
    }
  }
  return functions
}

describe("admin API routes", () => {
  it("calls only routes the backend has", async () => {
    const { apiClient } = await import("@/core/http/call-api")
    const functions = await loadRequestFunctions()
    expect([...functions.keys()].sort()).toEqual(Object.keys(CALLS).sort())

    const patterns = ROUTES.map((route) => new RegExp(`^${route.replace(/:\w+/g, "[^/]+")}$`))
    const unknown: string[] = []
    let requests = 0
    let current = ""
    apiClient.defaults.adapter = async (config) => {
      requests += 1
      const route = `${config.method?.toUpperCase()} ${config.url}`
      if (!patterns.some((pattern) => pattern.test(route))) unknown.push(`${current}: ${route}`)
      return { data: { status: 200, message: "ok", updatedData: {} }, status: 200, statusText: "OK", headers: {}, config }
    }
    for (const [name, call] of functions) {
      current = name
      const before = requests
      // The stub's empty answer is not what each function expects back; only the request matters here.
      await Promise.resolve().then(() => call(...CALLS[name]!)).catch(() => undefined)
      expect(`${name}: ${requests > before}`).toBe(`${name}: true`)
    }
    expect(unknown).toEqual([])
  })
})
