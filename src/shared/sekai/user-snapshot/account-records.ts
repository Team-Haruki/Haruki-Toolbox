import { forEachRecord, type IdbConnection } from "@/lib/idb"

/** What every cached record of a game account says about itself. */
export type AccountRecord = { toolboxUserId?: unknown; server?: unknown; gameUserId?: unknown; updatedAt?: unknown }

export function ownedBy(record: AccountRecord, toolboxUserId: string | number): boolean {
  return String(record.toolboxUserId ?? "").trim() === String(toolboxUserId).trim()
}

/** Whether a record holds data of that player, as this toolbox user read it. */
export function isRecordOf(
  record: AccountRecord,
  player: { toolboxUserId: string | number; server: string; gameUserId: string | number },
): boolean {
  return ownedBy(record, player.toolboxUserId)
    && record.server === player.server
    && String(record.gameUserId ?? "").trim() === String(player.gameUserId).trim()
}

export async function deleteAccountRecords(
  database: IdbConnection,
  stores: readonly string[],
  matches: (record: AccountRecord) => boolean,
): Promise<void> {
  await database.run(stores, "readwrite", (transaction) => Promise.all(stores.map((store) =>
    forEachRecord(transaction.objectStore(store), (record, cursor) => {
      if (matches(record as AccountRecord)) {
        cursor.delete()
      }
    }),
  )))
}
