import { asRecord, type UnknownRecord } from "@/lib/record-utils"
import type { TicketMessage } from "@/types/ticket"
import { normalizeMessage } from "./normalize"

function readMessages(detail: UnknownRecord): TicketMessage[] {
  const raw = Array.isArray(detail.messages) ? detail.messages : []
  return raw
    .map((item) => asRecord(item))
    .filter((item): item is UnknownRecord => item !== null)
    .map(normalizeMessage)
}

function readCursor(detail: UnknownRecord): number | null {
  const cursor = Number(detail.nextBeforeMessageId)
  return Number.isSafeInteger(cursor) && cursor > 0 ? cursor : null
}

/**
 * All messages of a ticket, oldest first. A ticket detail holds the newest 100
 * and, when there are older ones, the `nextBeforeMessageId` to ask for them
 * with (`before_message_id`). `loadBefore` reads one such answer.
 */
export async function readAllTicketMessages(
  newest: UnknownRecord,
  loadBefore: (messageId: number) => Promise<UnknownRecord>,
): Promise<TicketMessage[]> {
  let messages = readMessages(newest)
  let cursor = readCursor(newest)
  while (cursor !== null) {
    const older = await loadBefore(cursor)
    messages = [...readMessages(older), ...messages]
    const next = readCursor(older)
    // The cursor walks back through the ids; one that does not would never end.
    cursor = next !== null && next < cursor ? next : null
  }
  return messages
}
