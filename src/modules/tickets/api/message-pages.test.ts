import { describe, expect, it } from "bun:test"
import type { UnknownRecord } from "@/lib/record-utils"
import { readAllTicketMessages } from "./message-pages"

/** Answers like the backend: the newest `size` messages before the cursor, oldest first. */
function serve(count: number, size: number) {
  const asked: number[] = []
  const pageBefore = (cursor: number): UnknownRecord => {
    const ids = Array.from({ length: count }, (_, index) => index + 1).filter((id) => id < cursor)
    const page = ids.slice(-size)
    return {
      messages: page.map((id) => ({ id, senderRole: "user", message: `m${id}`, internal: false, createdAt: "" })),
      ...(ids.length > size ? { nextBeforeMessageId: page[0] } : {}),
    }
  }
  return {
    asked,
    newest: pageBefore(Number.MAX_SAFE_INTEGER),
    loadBefore: async (cursor: number) => {
      asked.push(cursor)
      return pageBefore(cursor)
    },
  }
}

describe("readAllTicketMessages", () => {
  it("asks for nothing more when the ticket fits one answer", async () => {
    const api = serve(3, 100)
    const messages = await readAllTicketMessages(api.newest, api.loadBefore)
    expect(messages.map((message) => message.message)).toEqual(["m1", "m2", "m3"])
    expect(api.asked).toEqual([])
  })

  it("follows the cursor back to the first message, in order", async () => {
    const api = serve(250, 100)
    const messages = await readAllTicketMessages(api.newest, api.loadBefore)
    expect(messages).toHaveLength(250)
    expect(messages[0]!.message).toBe("m1")
    expect(messages.at(-1)!.message).toBe("m250")
    expect(api.asked).toEqual([151, 51])
  })

  it("stops at a cursor that does not go back", async () => {
    let calls = 0
    const page = { messages: [], nextBeforeMessageId: 7 }
    await readAllTicketMessages(page, async () => {
      calls += 1
      return page
    })
    expect(calls).toBe(1)
  })
})
