import { afterEach, beforeEach, describe, expect, it, mock } from "bun:test"
import { fetchMusicAliases, lookupAlias } from "./alias-api"

const realFetch = globalThis.fetch
const previousApiUrl = process.env.VITE_HARUKI_ALIAS_API_URL
let calls: string[] = []

/** Answers are cached for the page's lifetime, so every test asks for an alias of its own. */
function answerWith(handler: (url: string, init?: RequestInit) => Response | Promise<Response>) {
  globalThis.fetch = mock((input: RequestInfo | URL, init?: RequestInit) => {
    calls.push(String(input))
    return Promise.resolve(handler(String(input), init))
  }) as unknown as typeof fetch
}

function envelope(data: unknown, status = 200): Response {
  return Response.json({ status, message: "", data }, { status })
}

beforeEach(() => {
  calls = []
  process.env.VITE_HARUKI_ALIAS_API_URL = "https://alias.test/pjsk/"
})

afterEach(() => {
  globalThis.fetch = realFetch
  if (previousApiUrl === undefined) {
    delete process.env.VITE_HARUKI_ALIAS_API_URL
  } else {
    process.env.VITE_HARUKI_ALIAS_API_URL = previousApiUrl
  }
})

describe("lookupAlias", () => {
  it("asks the configured address for songs and for characters, with the query trimmed", async () => {
    answerWith((url) => envelope({ match_ids: url.includes("/alias/music/") ? [138, 74] : [21] }))
    expect(await lookupAlias("music", " 初音ミク ")).toEqual({ ids: [138, 74], available: true })
    expect(await lookupAlias("character", "初音ミク")).toEqual({ ids: [21], available: true })
    expect(calls).toEqual([
      `https://alias.test/pjsk/alias/music/by-alias?alias=${encodeURIComponent("初音ミク")}`,
      `https://alias.test/pjsk/alias/character/by-alias?alias=${encodeURIComponent("初音ミク")}`,
    ])
  })

  it("remembers an answer, also that an alias is not registered", async () => {
    answerWith(() => envelope(null, 404))
    expect(await lookupAlias("music", "nobody")).toEqual({ ids: [], available: true })
    expect(await lookupAlias("music", "nobody")).toEqual({ ids: [], available: true })
    expect(calls).toHaveLength(1)
  })

  it("shares one request between lookups made at the same time", async () => {
    answerWith(() => envelope({ match_ids: [5] }))
    const [first, second] = await Promise.all([lookupAlias("music", "twice"), lookupAlias("music", "twice")])
    expect(first).toEqual({ ids: [5], available: true })
    expect(second).toEqual(first)
    expect(calls).toHaveLength(1)
  })

  const failures: [string, () => Response | Promise<Response>][] = [
    ["a network error", () => Promise.reject(new TypeError("Failed to fetch"))],
    ["a server error", () => envelope(null, 502)],
    ["an error envelope", () => Response.json({ status: 500, message: "error", data: { match_ids: [1] } })],
    ["a body that is not JSON", () => new Response("<!doctype html>")],
  ]
  for (const [name, fail] of failures) {
    it(`says the service is unavailable after ${name}, and asks again next time`, async () => {
      answerWith(fail)
      expect(await lookupAlias("music", name)).toEqual({ ids: [], available: false })
      answerWith(() => envelope({ match_ids: [7] }))
      expect(await lookupAlias("music", name)).toEqual({ ids: [7], available: true })
    })
  }

  it("puts a time limit on the request", async () => {
    let signal: AbortSignal | null | undefined
    answerWith((_url, init) => {
      signal = init?.signal
      return envelope({ match_ids: [] })
    })
    await lookupAlias("music", "slow")
    expect(signal).toBeInstanceOf(AbortSignal)
  })

  it("drops ids that are not numbers", async () => {
    answerWith(() => envelope({ match_ids: [1, "2", null, 3] }))
    expect((await lookupAlias("music", "mixed")).ids).toEqual([1, 3])
  })

  it("does not ask for an empty or overlong alias", async () => {
    answerWith(() => envelope({ match_ids: [1] }))
    for (const alias of ["", "   ", "a".repeat(101)]) {
      expect(await lookupAlias("music", alias)).toEqual({ ids: [], available: true })
    }
    expect(calls).toHaveLength(0)
  })

  it("is unavailable, without a request, in a build that has no address", async () => {
    process.env.VITE_HARUKI_ALIAS_API_URL = ""
    answerWith(() => envelope({ match_ids: [1] }))
    expect(await lookupAlias("music", "no address")).toEqual({ ids: [], available: false })
    expect(calls).toHaveLength(0)
  })
})

describe("fetchMusicAliases", () => {
  it("lists the aliases of a song and drops blank ones", async () => {
    answerWith(() => envelope({ aliases: ["虾", "  ", 3, "孑然妒火"] }))
    expect(await fetchMusicAliases(138)).toEqual(["虾", "孑然妒火"])
    expect(calls).toEqual(["https://alias.test/pjsk/alias/music/138"])
  })

  it("is empty when the service is unavailable, and asks again next time", async () => {
    answerWith(() => envelope(null, 503))
    expect(await fetchMusicAliases(139)).toEqual([])
    answerWith(() => envelope({ aliases: ["later"] }))
    expect(await fetchMusicAliases(139)).toEqual(["later"])
  })

  it("does not ask for an id that cannot exist", async () => {
    answerWith(() => envelope({ aliases: ["x"] }))
    expect(await fetchMusicAliases(0)).toEqual([])
    expect(calls).toHaveLength(0)
  })
})
