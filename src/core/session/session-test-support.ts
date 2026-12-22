import { AxiosError, type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from "axios"
import { apiClient } from "@/core/http/call-api"

/**
 * The backend and Kratos as the session layer sees them, for unit tests.
 * Every answer can be changed while a test runs.
 */
export interface FakeReply {
  status: number
  body?: unknown
  headers?: Record<string, string>
}

type Answer = FakeReply | Promise<FakeReply> | "network-error"

export const AUTH_ORIGIN = "https://auth.example"
const LOGOUT_URL = `${AUTH_ORIGIN}/self-service/logout?token=t`

export const whoamiActive = (aal = "aal1", identity: Record<string, unknown> = {}): FakeReply => ({
  status: 200,
  body: { id: "session-1", active: true, authenticator_assurance_level: aal, identity: { id: "identity-1", ...identity } },
})
export const WHOAMI_NONE: FakeReply = { status: 401, body: { error: { id: "session_inactive" } } }
export const WHOAMI_SECOND_FACTOR: FakeReply = { status: 403, body: { error: { id: "session_aal2_required" } } }
export const account = (record: Record<string, unknown>): FakeReply => ({
  status: 200,
  body: { status: 200, message: "ok", updatedData: record },
})
export const refused = (status: number, message: string): FakeReply => ({ status, body: { status, message } })

export class FakeSessionServices {
  /** `GET /api/user/me`. */
  me: Answer = refused(401, "unauthorized")
  whoami: Answer = WHOAMI_NONE
  logoutFlow: Answer = { status: 200, body: { logout_url: LOGOUT_URL } }
  logout: Answer = { status: 204 }
  /** Every other backend path. */
  api = new Map<string, Answer>()
  readonly calls: string[] = []

  private readonly originalAdapter = apiClient.defaults.adapter
  private readonly originalFetch = globalThis.fetch
  private readonly originalAuthUrl = import.meta.env.VITE_HARUKI_TOOLBOX_AUTH_URL

  install() {
    Object.assign(import.meta.env, { VITE_HARUKI_TOOLBOX_AUTH_URL: AUTH_ORIGIN })
    apiClient.defaults.adapter = this.adapter
    globalThis.fetch = this.fetch as typeof fetch
  }

  restore() {
    if (this.originalAuthUrl === undefined) {
      Reflect.deleteProperty(import.meta.env, "VITE_HARUKI_TOOLBOX_AUTH_URL")
    } else {
      Object.assign(import.meta.env, { VITE_HARUKI_TOOLBOX_AUTH_URL: this.originalAuthUrl })
    }
    apiClient.defaults.adapter = this.originalAdapter
    globalThis.fetch = this.originalFetch
  }

  count(call: string): number {
    return this.calls.filter((item) => item === call).length
  }

  private readonly adapter: AxiosAdapter = async (config: InternalAxiosRequestConfig) => {
    const url = config.url ?? ""
    this.calls.push(url)
    const answer = await (url === "/api/user/me" ? this.me : this.api.get(url) ?? { status: 404, body: {} })
    if (answer === "network-error") {
      throw new AxiosError("Network Error", AxiosError.ERR_NETWORK, config)
    }
    const response = { status: answer.status, statusText: "", data: answer.body ?? null, headers: answer.headers ?? {}, config } as AxiosResponse
    if (answer.status >= 400) {
      throw new AxiosError(`Request failed with status code ${answer.status}`, AxiosError.ERR_BAD_REQUEST, config, null, response)
    }
    return response
  }

  private readonly fetch = async (input: string): Promise<Response> => {
    const { pathname } = new URL(input)
    const [name, answer] = pathname === "/sessions/whoami"
      ? ["whoami", this.whoami] as const
      : pathname === "/self-service/logout/browser"
        ? ["logout-flow", this.logoutFlow] as const
        : ["logout", this.logout] as const
    this.calls.push(name)
    const reply = await answer
    if (reply === "network-error") {
      throw new TypeError("Failed to fetch")
    }
    return new Response(reply.status === 204 ? null : JSON.stringify(reply.body ?? null), { status: reply.status })
  }
}

/** A reply that arrives when the test says so. */
export function pendingReply() {
  let answer: (reply: FakeReply) => void = () => undefined
  const reply = new Promise<FakeReply>((resolve) => {
    answer = resolve
  })
  return { reply, answer }
}

/** Lets promise chains run without moving any timer. */
export async function flushPromises() {
  for (let turn = 0; turn < 50; turn += 1) {
    await Promise.resolve()
  }
}
