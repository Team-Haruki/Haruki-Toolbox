export { default as EventBannerImage } from "./components/EventBannerImage.vue"
export {
  resolveEventBackgroundUrl,
  resolveEventBannerUrl,
  resolveEventLogoUrl,
} from "@/shared/sekai/indexes/event-assets"
export { default as EventStatusBadge } from "./components/EventStatusBadge.vue"
export { default as EventTypeBadge } from "./components/EventTypeBadge.vue"
export { useEventCatalog } from "./composables/useEventCatalog"
export {
  SEKAI_EVENT_TYPES,
  collectEventYears,
  excludeUnreleasedEvents,
  filterEvents,
  isEventUnreleased,
  isSekaiEventType,
  normalizeEventItems,
  resolveEventStatus,
  resolveEventYear,
  sortEventsByStartAtDesc,
  type EventFilterOptions,
  type SekaiEventItem,
  type SekaiEventStatus,
  type SekaiEventType,
} from "@/shared/sekai/indexes/event-filter"

export {
  EVENTS_INDEX_FILES,
  EVENTS_INDEX_KEY,
  buildEventsIndex,
  useEventsIndex,
  type EventCardLink,
  type EventsIndex,
} from "@/shared/sekai/indexes/use-events-index"
