import "@/core/session/session-test-storage"
import { describe, expect, it, jest } from "bun:test"
import {
  fetchRankBorderOverview,
  fetchRankBorderPrivateWebUserDetailV2,
  fetchRankBorderWebRankDetailV2,
  fetchRankBorderWebUserDetailV2,
  resetRankBorderSplitPartsSupport,
} from "./rank-border"

/** A fetch replacement that ignores its arguments. */
type FetchStub = (input: RequestInfo | URL) => Promise<Response>

describe("rank border tracker api", () => {
  it("passes owner identity on private bound account lookups over websocket", async () => {
    const originalFetch = globalThis.fetch
    const requests: string[] = []
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input)
      requests.push(url)
      if (url.endsWith("/ws-ticket")) {
        return new Response(JSON.stringify({ ticket: "ticket-1" }), { status: 200 })
      }
      throw new Error("unexpected REST fallback")
    }) as typeof fetch

    class MockWebSocket extends EventTarget {
      static CONNECTING = 0
      static OPEN = 1
      static CLOSED = 3
      readyState = MockWebSocket.CONNECTING

      constructor() {
        super()
        setTimeout(() => {
          this.readyState = MockWebSocket.OPEN
          this.dispatchEvent(new Event("open"))
        }, 0)
      }

      send(payload: string) {
        const message = JSON.parse(payload) as { id: string; path: string }
        requests.push(message.path)
        this.dispatchEvent(new MessageEvent("message", {
          data: JSON.stringify({
            id: message.id,
            ok: true,
            status: 200,
            data: {
              current: {
                rankData: {
                  timestamp: 1,
                  userId: "123456789",
                  score: 100,
                  rank: 10,
                },
              },
            },
          }),
        }))
      }

      close() {
        this.readyState = MockWebSocket.CLOSED
      }
    }

    const originalWebSocket = globalThis.WebSocket
    globalThis.WebSocket = MockWebSocket as unknown as typeof WebSocket
    try {
      await fetchRankBorderPrivateWebUserDetailV2({
        endpoint: "https://tracker.example/base",
        region: "jp",
        eventId: 1,
        mode: "normal",
        userId: "123456789",
        ownerId: "kratos-1",
        useWebSocket: true,
      })
    } finally {
      globalThis.fetch = originalFetch
      globalThis.WebSocket = originalWebSocket
    }

    expect(requests.some((url) => url.includes("/ws-ticket"))).toBe(true)
    expect(requests.some((url) => url === "/api/v2/web/events/jp/1/leaderboards/total/private/details/user/123456789?includeTrace=false&includeProfile=false&limit=10000&owner=kratos-1")).toBe(true)
  })

  it("includes browser credentials for private REST lookup fallbacks", async () => {
    const originalFetch = globalThis.fetch
    const requests: Array<{ url: string; credentials: RequestCredentials | undefined }> = []
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      requests.push({ url, credentials: init?.credentials })
      if (url.includes("/api/v2/web/events/jp/1/leaderboards/total/private/details/user/123456789")) {
        return new Response(JSON.stringify({
          current: {
            rankData: {
              timestamp: 1,
              userId: "123456789",
              score: 100,
              rank: 10,
            },
          },
        }), { status: 200 })
      }
      return new Response("unexpected", { status: 500 })
    }) as typeof fetch

    try {
      await fetchRankBorderPrivateWebUserDetailV2({
        endpoint: "https://tracker.example/base",
        region: "jp",
        eventId: 1,
        mode: "normal",
        userId: "123456789",
        ownerId: "kratos-1",
        useWebSocket: false,
      })
    } finally {
      globalThis.fetch = originalFetch
    }

    expect(requests).toEqual([
      {
        url: "https://tracker.example/base/api/v2/web/events/jp/1/leaderboards/total/private/details/user/123456789?includeTrace=false&includeProfile=false&limit=10000&owner=kratos-1",
        credentials: "include",
      },
    ])
  })

  it("extracts nested private lookup auth errors", async () => {
    const originalFetch = globalThis.fetch
    const unauthorized: FetchStub = async () => new Response(JSON.stringify({
      error: {
        code: 401,
        status: "Unauthorized",
        message: "Access credentials are invalid",
      },
    }), { status: 401 })
    globalThis.fetch = unauthorized as typeof fetch

    try {
      await fetchRankBorderPrivateWebUserDetailV2({
        endpoint: "https://tracker.example/base",
        region: "jp",
        eventId: 1,
        mode: "normal",
        userId: "123456789",
        ownerId: "kratos-1",
        useWebSocket: false,
      })
      throw new Error("expected private lookup to fail")
    } catch (error) {
      expect(error).toBeInstanceOf(Error)
      expect((error as Error).message).toBe("Access credentials are invalid")
      expect((error as { status?: number }).status).toBe(401)
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it("uses v2 web overview and detail routes", async () => {
    const originalFetch = globalThis.fetch
    const requests: string[] = []
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input)
      requests.push(url)
      if (url.includes("/api/v2/web/events/cn/170/leaderboards/world-bloom/20/overview")) {
        return new Response(JSON.stringify({
          meta: { server: "cn", eventId: 170, scope: "world-bloom/20", characterId: 20, fetchedAt: 1 },
          topRankings: [],
          topPlayerGrowths: [],
          topRankGrowths: [],
          borderLines: [],
          borderGrowths: [],
          intervalSeconds: 3600,
          windowStart: 1,
          windowEnd: 2,
        }), { status: 200 })
      }
      if (url.includes("/api/v2/web/events/cn/170/leaderboards/world-bloom/20/details/rank/100")) {
        return new Response(JSON.stringify({
          current: {
            rankData: { timestamp: 2, userId: "u100", score: 1100, rank: 100, characterId: 20 },
            userData: { userId: "u100", name: "Miku" },
          },
          rankTrace: [{ timestamp: 1, userId: "u100", score: 1000, rank: 100, characterId: 20 }],
        }), { status: 200 })
      }
      if (url.includes("/api/v2/web/events/cn/170/leaderboards/world-bloom/20/details/user/u100")) {
        return new Response(JSON.stringify({
          current: {
            rankData: { timestamp: 2, userId: "u100", score: 1100, rank: 100, characterId: 20 },
            userData: { userId: "u100", name: "Miku" },
          },
          playerTrace: [{ timestamp: 1, userId: "u100", score: 1000, rank: 100, characterId: 20 }],
        }), { status: 200 })
      }
      return new Response("unexpected", { status: 500 })
    }) as typeof fetch

    try {
      await fetchRankBorderOverview({
        endpoint: "https://tracker.example/base",
        region: "cn",
        eventId: 170,
        mode: "world_bloom",
        worldBloomCharacterId: 20,
        intervalSeconds: 3600,
      })
      const rankDetail = await fetchRankBorderWebRankDetailV2({
        endpoint: "https://tracker.example/base",
        region: "cn",
        eventId: 170,
        mode: "world_bloom",
        worldBloomCharacterId: 20,
        rank: 100,
        includeTrace: true,
      })
      const userDetail = await fetchRankBorderWebUserDetailV2({
        endpoint: "https://tracker.example/base",
        region: "cn",
        eventId: 170,
        mode: "world_bloom",
        worldBloomCharacterId: 20,
        userId: "u100",
        includeTrace: true,
      })
      expect(rankDetail.rankTrace[0]?.score).toBe(1000)
      expect(userDetail.playerTrace[0]?.score).toBe(1000)
    } finally {
      globalThis.fetch = originalFetch
    }

    // The split parts answer 500 here, so this read falls back to the overview.
    expect(requests).toEqual([
      ...["top100", "borders", "growth", "status"].map((part) => `https://tracker.example/base/api/v2/web/events/cn/170/leaderboards/world-bloom/20/${part}?interval=3600`),
      "https://tracker.example/base/api/v2/web/events/cn/170/leaderboards/world-bloom/20/overview?interval=3600",
      "https://tracker.example/base/api/v2/web/events/cn/170/leaderboards/world-bloom/20/details/rank/100?includeTrace=true&includePlayerTrace=false&traceFormat=columns&limit=10000",
      "https://tracker.example/base/api/v2/web/events/cn/170/leaderboards/world-bloom/20/details/user/u100?includeTrace=true&includeProfile=false&traceFormat=columns&limit=10000",
    ])
  })

  it("paginates rank player traces until every page is loaded", async () => {
    const originalFetch = globalThis.fetch
    const requests: string[] = []
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input)
      requests.push(url)
      const cursor = new URL(url).searchParams.get("cursor")
      const playerTrace = cursor == null
        ? [
            { timestamp: 1, userId: "u1", score: 100, rank: 1 },
            { timestamp: 2, userId: "u1", score: 200, rank: 1 },
          ]
        : cursor === "2"
          ? [{ timestamp: 3, userId: "u1", score: 300, rank: 1 }]
          : []
      return new Response(JSON.stringify({ playerTrace }), { status: 200 })
    }) as typeof fetch

    try {
      const detail = await fetchRankBorderWebRankDetailV2({
        endpoint: "https://tracker.example/base",
        region: "cn",
        eventId: 176,
        mode: "normal",
        rank: 1,
        includePlayerTrace: true,
        fetchAllTrace: true,
        limit: 2,
      })
      expect(detail.playerTrace.map((record) => record.timestamp)).toEqual([1, 2, 3])
    } finally {
      globalThis.fetch = originalFetch
    }

    expect(requests).toEqual([
      "https://tracker.example/base/api/v2/web/events/cn/176/leaderboards/total/details/rank/1?includeTrace=false&includePlayerTrace=true&traceFormat=columns&limit=2",
      "https://tracker.example/base/api/v2/web/events/cn/176/leaderboards/total/details/rank/1?includeTrace=false&includePlayerTrace=true&traceFormat=columns&cursor=2&limit=2",
    ])
  })

  it("hands the first seat page to the caller before paging the rest of its trace", async () => {
    const originalFetch = globalThis.fetch
    const order: string[] = []
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const cursor = new URL(String(input)).searchParams.get("cursor")
      order.push(cursor == null ? "page-1" : `page@${cursor}`)
      const rankTrace = cursor == null
        ? [{ timestamp: 1, userId: "u1", score: 100, rank: 1 }, { timestamp: 2, userId: "u1", score: 200, rank: 1 }]
        : cursor === "2" ? [{ timestamp: 3, userId: "u2", score: 300, rank: 1 }] : []
      return new Response(JSON.stringify({ current: { rankData: { timestamp: 2, userId: "u1", score: 200, rank: 1 } }, rankTrace }), { status: 200 })
    }) as typeof fetch

    try {
      const detail = await fetchRankBorderWebRankDetailV2({
        endpoint: "https://tracker.example/base",
        region: "cn",
        eventId: 176,
        mode: "normal",
        rank: 1,
        includeTrace: true,
        fetchAllTrace: true,
        limit: 2,
        onFirstPage: (page) => {
          order.push(`first-page:${page.current?.userId}:${page.rankTrace.length}`)
        },
      })
      expect(detail.rankTrace.map((record) => record.timestamp)).toEqual([1, 2, 3])
    } finally {
      globalThis.fetch = originalFetch
    }

    expect(order).toEqual(["page-1", "first-page:u1:2", "page@2"])
  })

  it("polls and pages own-account traces by cursor over the private route", async () => {
    const originalFetch = globalThis.fetch
    const requests: string[] = []
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input)
      requests.push(url)
      const cursor = new URL(url).searchParams.get("cursor")
      const playerTrace = cursor == null
        ? [{ timestamp: 1, userId: "me", score: 100, rank: 1 }, { timestamp: 2, userId: "me", score: 200, rank: 1 }]
        : cursor === "2" ? [{ timestamp: 3, userId: "me", score: 300, rank: 1 }] : []
      return new Response(JSON.stringify({ playerTrace }), { status: 200 })
    }) as typeof fetch

    const scope = { endpoint: "https://tracker.example/base", region: "cn", eventId: 176, mode: "normal", userId: "me", ownerId: "kratos-1", useWebSocket: false } as const
    try {
      const full = await fetchRankBorderPrivateWebUserDetailV2({ ...scope, includeTrace: true, includeProfile: true, fetchAllTrace: true, limit: 2 })
      expect(full.playerTrace.map((record) => record.timestamp)).toEqual([1, 2, 3])
      const increment = await fetchRankBorderPrivateWebUserDetailV2({ ...scope, includeTrace: true, cursor: 3, limit: 2 })
      expect(increment.playerTrace).toEqual([])
    } finally {
      globalThis.fetch = originalFetch
    }

    expect(requests).toEqual([
      "https://tracker.example/base/api/v2/web/events/cn/176/leaderboards/total/private/details/user/me?includeTrace=true&includeProfile=true&traceFormat=columns&limit=2&owner=kratos-1",
      "https://tracker.example/base/api/v2/web/events/cn/176/leaderboards/total/private/details/user/me?includeTrace=true&includeProfile=false&traceFormat=columns&cursor=2&limit=2&owner=kratos-1",
      "https://tracker.example/base/api/v2/web/events/cn/176/leaderboards/total/private/details/user/me?includeTrace=true&includeProfile=false&traceFormat=columns&cursor=3&limit=2&owner=kratos-1",
    ])
  })

  for (const server of ["columns", "rows"] as const) {
    it(`asks for compact traces and reads a ${server}-answering tracker into the same rows`, async () => {
      const originalFetch = globalThis.fetch
      const requests: string[] = []
      const rowsFor = (cursor: number | null) => [
        { timestamp: 1, userId: "u1", score: 100, rank: 1 },
        { timestamp: 2, userId: "u2", score: 200, rank: 1 },
        { timestamp: 3, userId: "u1", score: 300, rank: 1 },
      ].filter((row) => cursor == null || row.timestamp > cursor)
      const encode = (rows: ReturnType<typeof rowsFor>) => {
        if (rows.length === 0) {
          return undefined
        }
        if (server === "rows") {
          return rows
        }
        const users = [...new Set(rows.map((row) => row.userId))]
        return {
          format: "columns", n: rows.length, t0: rows[0]!.timestamp, dt: rows.slice(1).map((row, index) => row.timestamp - rows[index]!.timestamp),
          s0: rows[0]!.score, ds: rows.slice(1).map((row, index) => row.score - rows[index]!.score), rank: 1,
          users, u: rows.flatMap((row, index) => index === 0 || row.userId !== rows[index - 1]!.userId ? [[index, users.indexOf(row.userId)]] : []),
        }
      }
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        const url = String(input)
        requests.push(url)
        const params = new URL(url).searchParams
        expect(params.get("traceFormat")).toBe("columns")
        const cursor = params.has("cursor") ? Number(params.get("cursor")) : null
        const rows = rowsFor(cursor).slice(0, 2)
        const body = url.includes("details/rank/")
          ? { current: { rankData: { timestamp: 3, userId: "u1", score: 300, rank: 1 } }, rankTrace: encode(rows) }
          : { current: { rankData: { timestamp: 3, userId: "u1", score: 300, rank: 1 } }, playerTrace: encode(rows) }
        return new Response(JSON.stringify(body), { status: 200 })
      }) as typeof fetch

      const scope = { endpoint: "https://tracker.example/base", region: "cn", eventId: 176, mode: "normal" } as const
      try {
        const seat = await fetchRankBorderWebRankDetailV2({ ...scope, rank: 1, includeTrace: true, fetchAllTrace: true, limit: 2 })
        expect(seat.rankTrace).toEqual([
          { timestamp: 1, userId: "u1", score: 100, rank: 1, characterId: null },
          { timestamp: 2, userId: "u2", score: 200, rank: 1, characterId: null },
          { timestamp: 3, userId: "u1", score: 300, rank: 1, characterId: null },
        ])
        const player = await fetchRankBorderWebUserDetailV2({ ...scope, userId: "u1", includeTrace: true, cursor: 2 })
        expect(player.playerTrace.map((row) => row.timestamp)).toEqual([3])
        const own = await fetchRankBorderPrivateWebUserDetailV2({ ...scope, userId: "u1", ownerId: "kratos-1", useWebSocket: false, includeTrace: true, cursor: 3 })
        expect(own.playerTrace).toEqual([])
        expect(own.current?.userId).toBe("u1")
      } finally {
        globalThis.fetch = originalFetch
      }

      // Pages continue from the last decoded row's timestamp.
      expect(requests.map((url) => new URL(url).searchParams.get("cursor"))).toEqual([null, "2", "2", "3"])
    })
  }

  it("reads versioned live parts from the split resources over cacheable HTTP", async () => {
    resetRankBorderSplitPartsSupport()
    const originalFetch = globalThis.fetch
    const originalWebSocket = globalThis.WebSocket
    const requests: Array<{ url: string; credentials?: RequestCredentials; cache?: RequestCache }> = []
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      requests.push({ url, credentials: init?.credentials, cache: init?.cache })
      if (url.includes("/top100?")) {
        return new Response(JSON.stringify({ meta: { fetchedAt: 1_700_000_005 }, topRankings: [{ rank: 1, userId: "a", score: 10, timestamp: 5 }] }))
      }
      if (url.includes("/borders?")) {
        return new Response(JSON.stringify({ borderLines: [{ rank: 200, score: 3, timestamp: 5 }] }))
      }
      if (url.includes("/growth?")) {
        return new Response(JSON.stringify({ meta: { fetchedAt: 1_700_000_005 }, topPlayerGrowths: [], topRankGrowths: [], borderGrowths: [], intervalSeconds: 3600 }))
      }
      if (url.includes("/status?")) {
        return new Response(JSON.stringify({ meta: { fetchedAt: 1_800_000_000 }, status: { timestamp: 1_700_000_004, status: 0 } }))
      }
      return new Response("unexpected", { status: 500 })
    }) as typeof fetch
    globalThis.WebSocket = class {
      constructor() {
        throw new Error("public reads must not open a socket")
      }
    } as unknown as typeof WebSocket

    let overview
    try {
      overview = await fetchRankBorderOverview({
        endpoint: "https://tracker-split.example/base",
        region: "cn",
        eventId: 180,
        mode: "normal",
        intervalSeconds: 3600,
        useWebSocket: true,
        version: 42,
      })
    } finally {
      globalThis.fetch = originalFetch
      globalThis.WebSocket = originalWebSocket
    }

    const base = "https://tracker-split.example/base/api/v2/web/events/cn/180/leaderboards/total"
    expect(requests).toEqual([
      ...["top100", "borders", "growth"].map((part) => ({
        url: `${base}/${part}?interval=3600&v=42`,
        credentials: "omit" as const,
        cache: "default" as const,
      })),
      // Status is per request: never versioned, always revalidated.
      { url: `${base}/status?interval=3600`, credentials: "omit", cache: "no-cache" },
    ])
    expect(overview.status?.timestamp).toBe(1_700_000_004)
    expect(overview.asOf).toBe(1_700_000_005)
    expect(overview.topRankings.map((entry) => entry.rank)).toEqual([1])
    expect(overview.borderLines.map((line) => line.rank)).toEqual([200])
    expect(overview.intervalSeconds).toBe(3600)
  })

  it("falls back to the overview for the session when the split resources are missing", async () => {
    resetRankBorderSplitPartsSupport()
    const originalFetch = globalThis.fetch
    const requests: string[] = []
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input)
      requests.push(url)
      if (url.includes("/overview?")) {
        return new Response(JSON.stringify({ topRankings: [], borderLines: [] }))
      }
      return new Response("Not Found", { status: 404 })
    }) as typeof fetch

    const scope = {
      endpoint: "https://tracker-old.example",
      region: "jp" as const,
      eventId: 1,
      mode: "world_bloom" as const,
      worldBloomCharacterId: 20,
      intervalSeconds: 900,
      parts: ["top100", "borders"] as const,
    }
    try {
      await fetchRankBorderOverview({ ...scope, version: 7 })
      await fetchRankBorderOverview({ ...scope, version: 8 })
    } finally {
      globalThis.fetch = originalFetch
    }

    const base = "https://tracker-old.example/api/v2/web/events/jp/1/leaderboards/world-bloom/20"
    expect(requests).toEqual([
      `${base}/top100?interval=900&v=7`,
      `${base}/borders?interval=900&v=7`,
      `${base}/overview?interval=900&v=7`,
      `${base}/overview?interval=900&v=8`,
    ])
  })

  it("reads split parts without v when a push carries no version, and replay keeps the overview", async () => {
    resetRankBorderSplitPartsSupport()
    const originalFetch = globalThis.fetch
    const requests: Array<{ url: string; cache?: RequestCache; credentials?: RequestCredentials }> = []
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      requests.push({ url: String(input), cache: init?.cache, credentials: init?.credentials })
      return new Response(JSON.stringify({ topRankings: [], borderLines: [] }), { status: 200 })
    }) as typeof fetch

    try {
      const scope = {
        endpoint: "https://tracker-unversioned.example",
        region: "cn" as const,
        eventId: 180,
        mode: "normal" as const,
        intervalSeconds: 3600,
        useWebSocket: true,
      }
      await fetchRankBorderOverview({ ...scope, version: null })
      await fetchRankBorderOverview({ ...scope, version: 42, playbackAt: 1_700_000_000 })
    } finally {
      globalThis.fetch = originalFetch
    }

    const base = "https://tracker-unversioned.example/api/v2/web/events/cn/180/leaderboards/total"
    expect(requests.map((request) => request.url)).toEqual([
      `${base}/top100?interval=3600`,
      `${base}/borders?interval=3600`,
      `${base}/growth?interval=3600`,
      `${base}/status?interval=3600`,
      `${base}/overview?interval=3600&at=1700000000&timestamp=1700000000`,
    ])
    for (const request of requests) {
      expect(request.cache).toBe("no-cache")
      expect(request.credentials).toBe("omit")
      expect(request.url).not.toContain("_t=")
    }
  })

  /** Never answers, and rejects like a browser once the request is aborted. */
  const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) => new Promise((_, reject) => {
    init?.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true })
  })) as typeof fetch

  it("aborts superseded public reads", async () => {
    const originalFetch = globalThis.fetch
    globalThis.fetch = hangingFetch
    const controller = new AbortController()
    try {
      const failure = fetchRankBorderWebUserDetailV2({
        endpoint: "https://tracker.example",
        region: "cn",
        eventId: 1,
        mode: "normal",
        userId: "u1",
        signal: controller.signal,
      }).catch((error: Error) => error.name)
      controller.abort()
      expect(await failure).toBe("AbortError")
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it("gives up on a tracker that never answers, without writing off its split resources", async () => {
    resetRankBorderSplitPartsSupport()
    const originalFetch = globalThis.fetch
    const requests: string[] = []
    jest.useFakeTimers()
    globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) => {
      requests.push(String(input))
      return hangingFetch(input, init)
    }) as typeof fetch
    const scope = { endpoint: "https://tracker-hang.example", region: "cn", eventId: 180, mode: "normal", intervalSeconds: 3600 } as const
    try {
      const failure = fetchRankBorderOverview(scope).catch((error: Error) => error.name)
      jest.advanceTimersByTime(15_000)
      expect(await failure).toBe("TimeoutError")
      expect(requests.some((url) => url.includes("/overview?"))).toBe(false)

      requests.length = 0
      globalThis.fetch = (async (input: RequestInfo | URL) => {
        requests.push(String(input))
        return Response.json({})
      }) as typeof fetch
      await fetchRankBorderOverview(scope)
      expect(requests.some((url) => url.includes("/top100?"))).toBe(true)
    } finally {
      globalThis.fetch = originalFetch
      jest.useRealTimers()
    }
  })
})
