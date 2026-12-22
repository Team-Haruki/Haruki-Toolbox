import { computed, type Ref } from "vue"
import { useCatalogResource } from "@/shared/sekai/use-catalog-resource"
import type { SekaiRegion } from "@/types"
import {
  buildEventOptions,
  buildWorldBloomCharacterOptions,
  readMasterRecords,
  type RankBorderEventOption,
  type RankBorderWorldBloomCharacterOption,
  type SekaiEvent,
  type SekaiGameCharacter,
  type SekaiWorldBloom,
} from "../lib/master-data-types"

/**
 * Not the shared events index: the pickers need neither the bonus cards nor
 * the deck bonuses that come with it, and this page is often the first one a
 * phone opens. The builder leaves out the reward tables of `events` as well.
 */
const EVENTS_KEY = "rank-border/events"
const EVENTS_FILES = ["events", "worldBlooms", "gameCharacters"] as const

type EventTables = {
  events: SekaiEvent[]
  worldBlooms: SekaiWorldBloom[]
  gameCharacters: SekaiGameCharacter[]
}

function buildEventTables(files: Record<string, unknown>): EventTables {
  return {
    events: readMasterRecords<SekaiEvent>(files.events).map((event) => ({
      id: event.id,
      name: event.name,
      eventType: event.eventType,
      startAt: event.startAt,
      aggregateAt: event.aggregateAt,
      closedAt: event.closedAt,
      assetbundleName: event.assetbundleName,
    })),
    worldBlooms: readMasterRecords<SekaiWorldBloom>(files.worldBlooms),
    gameCharacters: readMasterRecords<SekaiGameCharacter>(files.gameCharacters),
  }
}

/** The events of a region that have started, and the World Link chapters of the selected one. */
export function useRankBorderMasterData(region: Ref<SekaiRegion>, selectedEventId: Ref<string | null>) {
  const { data, loading, error } = useCatalogResource(region, EVENTS_KEY, EVENTS_FILES, buildEventTables, { keepRaw: false })

  const eventOptions = computed<RankBorderEventOption[]>(() =>
    data.value ? buildEventOptions(data.value.events, data.value.worldBlooms) : [],
  )
  const selectedEvent = computed(() =>
    eventOptions.value.find((option) => option.value === selectedEventId.value) ?? null,
  )
  const worldBloomCharacterOptions = computed<RankBorderWorldBloomCharacterOption[]>(() =>
    data.value
      ? buildWorldBloomCharacterOptions(selectedEventId.value, data.value.worldBlooms, data.value.gameCharacters)
      : [],
  )

  return {
    eventOptions,
    selectedEvent,
    worldBloomCharacterOptions,
    loading,
    error,
  }
}
