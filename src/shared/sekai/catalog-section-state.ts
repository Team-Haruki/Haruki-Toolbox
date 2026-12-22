import { computed, type ComputedRef } from "vue"
import type { CatalogResource } from "@/shared/sekai/use-catalog-resource"

/**
 * Load state of the resources one section of a page depends on, so the
 * section can show a skeleton, an error with retry, or its content.
 */
export type CatalogSectionState = {
  /** A first load is in flight and there is nothing to show yet. */
  loading: ComputedRef<boolean>
  /** A backing resource failed and has no (stale) data to fall back on. */
  error: ComputedRef<string | null>
  /** A retry or background refresh is running. */
  retrying: ComputedRef<boolean>
  /** Force-reloads every backing resource of the section. */
  reload: () => Promise<void>
}

export type CatalogSectionResource = Pick<CatalogResource<unknown>, "loading" | "refreshing" | "error" | "reload"> & {
  data: { value: unknown }
}

/**
 * Combines the resources behind one section. `relevant` lets a section opt
 * out when it has nothing to resolve (an event without cards does not care
 * whether the cards index loaded).
 */
export function combineSectionState(
  resources: readonly CatalogSectionResource[],
  relevant: () => boolean = () => true,
): CatalogSectionState {
  return {
    loading: computed(() => relevant() && resources.some((resource) => resource.loading.value)),
    error: computed(() => {
      if (!relevant()) {
        return null
      }
      const failed = resources.find((resource) => resource.data.value == null && resource.error.value != null)
      return failed?.error.value ?? null
    }),
    retrying: computed(() => resources.some((resource) => resource.refreshing.value)),
    reload: async () => {
      await Promise.all(resources.map((resource) => resource.reload()))
    },
  }
}

/**
 * True once every given resource has its data or has failed: the `enabled` of
 * a big table that would otherwise share the line with them.
 */
export function whenSettled(
  ...resources: readonly (Pick<CatalogSectionResource, "error"> & { data: { value: unknown } })[]
): ComputedRef<boolean> {
  return computed(() => resources.every((resource) => resource.data.value != null || resource.error.value != null))
}
