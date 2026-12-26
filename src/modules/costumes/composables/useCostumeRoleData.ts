import { computed, ref, shallowRef, watch, type Ref } from "vue"
import { describeErrorCause } from "@/lib/error-utils"
import type { SekaiRegion } from "@/types"
import {
  buildRuntimeCostumeNameMap,
  listRuntimeCostumeOptions,
  resolveRoleDefaults,
  type CostumeRoleDefaults,
  type CostumeSlot,
  type RuntimeCostumeOption,
} from "../lib/costume-options"
import type { CostumeContentLease } from "../lib/costume-content"
import { indexCostumeSources, isCostumeReleased } from "../lib/costume-filters"
import { RecentPromises } from "../lib/recent-promises"
import type {
  HarukiCostumeShopContent,
  HarukiCostumeSource,
  HarukiMotionEntry,
} from "../vendor/haruki-3d-engine/haruki-3d-engine-costume-shop.js"
import { useCostumeContent } from "./useCostumeContent"

export type CostumeRoleData = {
  options: Record<CostumeSlot, RuntimeCostumeOption[]>
  defaults: CostumeRoleDefaults | null
  /** costume3dId → display name/color, sourced from the 3D kernel's part list. */
  nameById: Map<number, { name: string; colorName: string }>
  /** The character's units; a Virtual Singer has one role (models, preset, motion) per unit. */
  units: string[]
  /** `${headCostume3dId}|${hairCostume3dId}` pairs of this unit that cannot be worn together. */
  notAvailable: Set<string>
  /** Every motion the content has, for any role (the stage's motion picker). */
  motions: HarukiMotionEntry[]
  /** head costume3dId → the hair it brings (costume3dModelDefaultHairs of this unit). */
  defaultHairs: Map<number, number>
  /** costume3dId → its source (the rack's filters); empty when the mirror's slices carry none. */
  sourceById: Map<number, HarukiCostumeSource>
}

/** Roles kept per content (thousands of parts each), for going back to one: they go with the content. */
const KEPT_ROLES = 8
const rolesByContent = new WeakMap<HarukiCostumeShopContent, RecentPromises<CostumeRoleData>>()

async function fetchCostumeRoleData(lease: CostumeContentLease, characterId: number, unit: string): Promise<CostumeRoleData> {
  const role = await lease.read(({ engine, content }) => {
    const roles = rolesByContent.get(content) ?? new RecentPromises<CostumeRoleData>(KEPT_ROLES)
    rolesByContent.set(content, roles)
    return roles.get(`${characterId}:${unit}`, async (): Promise<CostumeRoleData> => {
      // The parts the kernel builds this role from (master rows checked against the AssetBundleInfo).
      const { role, parts, units, notAvailablePatterns, defaultHairs, motions, sources } = await engine.listRoleParts(
        content,
        `${characterId}:${unit}`,
      )
      return {
        options: {
          body: listRuntimeCostumeOptions(parts, characterId, "body"),
          hair: listRuntimeCostumeOptions(parts, characterId, "hair"),
          head: listRuntimeCostumeOptions(parts, characterId, "head"),
        },
        defaults: resolveRoleDefaults([role], characterId, unit),
        nameById: buildRuntimeCostumeNameMap(parts, characterId),
        units,
        notAvailable: new Set(notAvailablePatterns.map((p) => `${p.headCostume3dId}|${p.hairCostume3dId}`)),
        motions,
        defaultHairs: new Map((defaultHairs ?? []).map((pair) => [pair.headCostume3dId, pair.hairCostume3dId])),
        sourceById: indexCostumeSources(sources),
      }
    })
  })
  // A costume the region has not released yet stays off the rack (and out of the counts) until its date: asked at every
  // read, so a kept role shows it from then on.
  const now = Date.now()
  const released = (options: RuntimeCostumeOption[]) => options.filter((option) => isCostumeReleased(role.sourceById.get(option.id), now))
  return {
    ...role,
    options: { body: released(role.options.body), hair: released(role.options.hair), head: released(role.options.head) },
  }
}

/**
 * Loads the selectable costume parts and stock defaults of one `<characterId>:<unit>` role, as the 3D kernel
 * builds them from the raw-bundle mirror on the asset CDN. `data` is the asked role's or null, never the previous
 * role's while the new one loads.
 */
export function useCostumeRoleData(
  region: Ref<SekaiRegion>,
  characterId: Ref<number | null>,
  unit: Ref<string | null>,
) {
  const { baseUrl, lease } = useCostumeContent(region)
  const target = computed(() => characterId.value != null && unit.value != null
    ? { key: `${baseUrl.value}|${characterId.value}:${unit.value}`, characterId: characterId.value, unit: unit.value }
    : null)
  const loaded = shallowRef<{ key: string; data: CostumeRoleData } | null>(null)
  const failure = shallowRef<{ key: string; message: string } | null>(null)
  const reloading = ref(false)

  const data = computed(() => (loaded.value != null && loaded.value.key === target.value?.key ? loaded.value.data : null))
  const error = computed(() => (failure.value != null && failure.value.key === target.value?.key ? failure.value.message : null))
  const loading = computed(() => reloading.value || (target.value != null && data.value == null && error.value == null))

  let loadToken = 0

  async function load() {
    const asked = target.value
    const token = ++loadToken
    failure.value = null
    reloading.value = asked != null
    if (asked == null) {
      if (characterId.value != null) {
        // The unit is still being looked up: the engine and the catalog are needed whichever it is.
        lease().open().catch(() => {})
      }
      return
    }
    try {
      const result = await fetchCostumeRoleData(lease(), asked.characterId, asked.unit)
      if (token === loadToken) {
        loaded.value = { key: asked.key, data: result }
      }
    } catch (loadError) {
      if (token === loadToken) {
        failure.value = { key: asked.key, message: describeErrorCause(loadError) }
      }
    } finally {
      if (token === loadToken) {
        reloading.value = false
      }
    }
  }

  /** Loads again; after an error from the mirror's current version. */
  function reload() {
    if (error.value != null) {
      lease().renew()
    }
    return load()
  }

  watch(() => target.value?.key, () => {
    void load()
  }, { immediate: true })

  return { data, loading, error, reload }
}
