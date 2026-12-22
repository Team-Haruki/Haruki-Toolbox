import { forEachRecord, type IdbConnection } from "@/lib/idb"

/** What every cached record of a game account says about itself. */
export type AccountRecord = { toolboxUserId?: unknown; updatedAt?: unknown }

export function ownedBy(record: AccountRecord, toolboxUserId: string | number): boolean {
  return String(record.toolboxUserId ?? "").trim() === String(toolboxUserId).trim()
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
