import { describe, expect, it } from "bun:test"
import {
  buildSwitchAccountAuthorizeUrl,
  isConsentSubjectMismatch,
  isPublicClient,
  isSilentRequest,
  readReturnTarget,
} from "./authorize-request"

describe("isConsentSubjectMismatch", () => {
  it("accepts a subject equal to the Kratos identity id or the user id", () => {
    expect(isConsentSubjectMismatch("kratos-1", { userId: "user-1", kratosIdentityId: "kratos-1" })).toBe(false)
    expect(isConsentSubjectMismatch("user-1", { userId: "user-1", kratosIdentityId: "kratos-1" })).toBe(false)
    expect(isConsentSubjectMismatch(" kratos-1 ", { userId: "user-1", kratosIdentityId: "kratos-1" })).toBe(false)
  })

  it("flags a subject that matches neither id", () => {
    expect(isConsentSubjectMismatch("kratos-2", { userId: "user-1", kratosIdentityId: "kratos-1" })).toBe(true)
    expect(isConsentSubjectMismatch("user-2", { userId: "user-1", kratosIdentityId: "kratos-1" })).toBe(true)
  })

  it("never flags without a subject or without a known Kratos identity id", () => {
    expect(isConsentSubjectMismatch("", { userId: "user-1", kratosIdentityId: "kratos-1" })).toBe(false)
    expect(isConsentSubjectMismatch(undefined, { userId: "user-1", kratosIdentityId: "kratos-1" })).toBe(false)
    // Cached session before the Kratos session was read: the subject may be the unknown identity id.
    expect(isConsentSubjectMismatch("kratos-1", { userId: "user-1", kratosIdentityId: null })).toBe(false)
    expect(isConsentSubjectMismatch("kratos-1", { userId: null, kratosIdentityId: undefined })).toBe(false)
  })
})

describe("buildSwitchAccountAuthorizeUrl", () => {
  it("keeps the client's authorize request and forces a fresh login", () => {
    const url = buildSwitchAccountAuthorizeUrl(
      "https://auth.example/oauth2/auth?client_id=web&state=abc&code_challenge=xyz&redirect_uri=https%3A%2F%2Fapp.example%2Fcb"
    )
    expect(url).not.toBeNull()
    const parsed = new URL(url ?? "")
    expect(parsed.origin + parsed.pathname).toBe("https://auth.example/oauth2/auth")
    expect(parsed.searchParams.get("client_id")).toBe("web")
    expect(parsed.searchParams.get("state")).toBe("abc")
    expect(parsed.searchParams.get("code_challenge")).toBe("xyz")
    expect(parsed.searchParams.get("redirect_uri")).toBe("https://app.example/cb")
    expect(parsed.searchParams.get("prompt")).toBe("login")
  })

  it("merges with an existing prompt and drops a conflicting none", () => {
    expect(new URL(buildSwitchAccountAuthorizeUrl("https://a.example/auth?prompt=consent") ?? "").searchParams.get("prompt")).toBe("consent login")
    expect(new URL(buildSwitchAccountAuthorizeUrl("https://a.example/auth?prompt=login") ?? "").searchParams.get("prompt")).toBe("login")
    expect(new URL(buildSwitchAccountAuthorizeUrl("https://a.example/auth?prompt=none") ?? "").searchParams.get("prompt")).toBe("login")
  })

  it("returns null for a missing, relative or non-http request URL", () => {
    expect(buildSwitchAccountAuthorizeUrl(undefined)).toBeNull()
    expect(buildSwitchAccountAuthorizeUrl("")).toBeNull()
    expect(buildSwitchAccountAuthorizeUrl("/oauth2/auth?client_id=web")).toBeNull()
    expect(buildSwitchAccountAuthorizeUrl("javascript:alert(1)")).toBeNull()
  })
})

describe("what the authorize request says", () => {
  const withRedirect = (redirectUri: string) => `https://auth.example/oauth2/auth?${new URLSearchParams({ redirect_uri: redirectUri })}`

  it("names the website the answer goes to", () => {
    expect(readReturnTarget(withRedirect("https://bot.example/cb?x=1"))).toEqual({ kind: "website", host: "bot.example" })
    expect(readReturnTarget(withRedirect("http://127.0.0.1.evil.example/cb"))).toEqual({ kind: "website", host: "127.0.0.1.evil.example" })
    // What the browser goes to, not what a user:password part pretends.
    expect(readReturnTarget(withRedirect("https://haruki.seiunx.com@evil.example/cb"))).toEqual({ kind: "website", host: "evil.example" })
  })

  it("takes loopback addresses and app schemes for a program on this device", () => {
    for (const uri of ["http://127.0.0.1:43829/oauth2/callback", "http://localhost/cb", "http://[::1]:9/cb", "com.example.app:/oauth2/callback"]) {
      expect(readReturnTarget(withRedirect(uri))).toEqual({ kind: "device" })
    }
  })

  it("says nothing about a request without a usable address", () => {
    expect(readReturnTarget("https://auth.example/oauth2/auth?client_id=web")).toBeNull()
    expect(readReturnTarget(withRedirect("/relative"))).toBeNull()
    expect(readReturnTarget(undefined)).toBeNull()
  })

  it("tells a silent request and a public client", () => {
    expect(isSilentRequest("https://auth.example/oauth2/auth?prompt=none&max_age=60")).toBe(true)
    expect(isSilentRequest("https://auth.example/oauth2/auth?prompt=login")).toBe(false)
    expect(isSilentRequest(undefined)).toBe(false)
    expect(isPublicClient({ client_id: "a", token_endpoint_auth_method: "none" })).toBe(true)
    expect(isPublicClient({ client_id: "a", token_endpoint_auth_method: "client_secret_basic" })).toBe(false)
    expect(isPublicClient({ client_id: "a" })).toBe(false)
  })
})
