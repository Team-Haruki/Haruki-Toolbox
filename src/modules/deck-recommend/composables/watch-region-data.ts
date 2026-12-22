import { watch, type Ref } from "vue"
import type { SekaiRegion } from "@/types"

/** What the sekai data store says about one region, as far as the engines care. */
type RegionDataState = {
  masterFetchVersion: string | null
  musicMetasUpdatedAt: number | null
  files: readonly string[]
}

/**
 * Calls `load` when there is other data to load. The store replaces a region's
 * state on every download progress, so each value is a source of its own.
 */
export function watchRegionData(input: {
  region: Readonly<Ref<SekaiRegion>>
  ready: Readonly<Ref<boolean>>
  state: Readonly<Ref<RegionDataState>>
}, load: () => void) {
  const { region, ready, state } = input
  watch([
    region,
    ready,
    () => state.value.masterFetchVersion,
    () => state.value.musicMetasUpdatedAt,
    () => state.value.files.join(","),
  ], () => load())
}
