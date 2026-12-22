import { expect, test } from "bun:test"
import {
  buildEventOptions,
  buildMasterRecordMap,
  buildWorldBloomCharacterOptions,
  readMasterRecords,
  type SekaiEvent,
  type SekaiGameCharacter,
  type SekaiWorldBloom,
} from "./master-data-types"

test("null rows of a master file are left out of the option lists", () => {
  const events = readMasterRecords<SekaiEvent>([null, { id: 1, name: "Event", eventType: "world_bloom", startAt: 1_000 }])
  const chapters = readMasterRecords<SekaiWorldBloom>([{ eventId: 1, gameCharacterId: 21, chapterNo: 1 }, null])
  const characters = readMasterRecords<SekaiGameCharacter>([null, { id: 21, givenName: "Miku" }])

  expect(buildEventOptions(events, chapters).map((option) => option.label)).toEqual(["Event"])
  expect(buildWorldBloomCharacterOptions("1", chapters, characters).map((option) => option.id)).toEqual([21])
  expect([...buildMasterRecordMap(events).keys()]).toEqual([1])
  expect(readMasterRecords({ data: [] })).toEqual([])
})
