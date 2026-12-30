<script setup lang="ts">
import { computed, nextTick, onScopeDispose, ref, shallowRef, useId, useTemplateRef, watch } from "vue"
import { useI18n } from "vue-i18n"
import { useRoute, useRouter } from "vue-router"
import {
  LucideChevronDown,
  LucideCrown,
  LucideEllipsis,
  LucideImage,
  LucideImageDown,
  LucideFlaskConical,
  LucideLink,
  LucidePersonStanding,
  LucideRefreshCcw,
  LucideRotateCcw,
  LucideRotateCw,
  LucideZoomIn,
  LucideZoomOut,
  LucideScissors,
  LucideSearch,
  LucideShirt,
  LucideUndo2,
  LucideUsers,
} from "lucide-vue-next"
import type { AcceptableValue } from "reka-ui"
import { toast } from "vue-sonner"
import { describeErrorCause } from "@/lib/error-utils"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { Skeleton } from "@/components/ui/skeleton"
import { usePagedSlice } from "@/composables/usePagedSlice"
import Combobox, { type ComboboxOption } from "@/shared/components/Combobox.vue"
import CatalogCharacterPicker from "@/shared/components/catalog/CatalogCharacterPicker.vue"
import CatalogChipsField from "@/shared/components/catalog/CatalogChipsField.vue"
import CatalogDownloadProgress from "@/shared/components/catalog/CatalogDownloadProgress.vue"
import CatalogFilterPanel, { type CatalogActiveChip } from "@/shared/components/catalog/CatalogFilterPanel.vue"
import type { CatalogFieldOption } from "@/shared/components/catalog/types"
import CatalogErrorState from "@/shared/components/catalog/CatalogErrorState.vue"
import CatalogPagination from "@/shared/components/catalog/CatalogPagination.vue"
import CatalogRegionSelect from "@/shared/components/catalog/CatalogRegionSelect.vue"
import { buildCatalogCharacterMap, resolveSekaiCharacterColor, type CatalogCharacter } from "@/shared/sekai/catalog"
import { resolveSekaiUnitLabel } from "@/shared/sekai/labels"
import { knownCharacterUnit } from "@/shared/sekai/rules/roster"
import { isSekaiUnit } from "@/shared/sekai/rules/units"
import { loadMasterFilesCacheFirst } from "@/shared/sekai/master-loader"
import SekaiAssetImage from "@/shared/components/SekaiAssetImage.vue"
import SekaiCharacterAvatar from "@/shared/components/SekaiCharacterAvatar.vue"
import { resolveCharacterIconUrl, resolveCostumeThumbnailUrls } from "@/shared/sekai/data-sources"
import { applyCatalogRegionQuery, useCatalogRegionQuerySync, useEffectiveCatalogRegion } from "@/shared/sekai/catalog-region"
import { useSekaiDataStore } from "@/shared/stores/sekai-data"
import { downloadFile } from "@/lib/download-file"
import { useSettingsStore } from "@/shared/stores/settings"
import type { SekaiRegion } from "@/types"
import CostumeViewer, { type CostumeViewerBackground, type CostumeViewerRecipe } from "../components/CostumeViewer.vue"
import { useCostumeRoleData, type CostumeRoleData } from "../composables/useCostumeRoleData"
import { useDefaultOutfits } from "../composables/useDefaultOutfits"
import { COSTUME_SLOTS, type CostumeSlot, type RuntimeCostumeOption } from "../lib/costume-options"
import {
  defaultOutfit,
  NOTHING_BORROWED,
  partLender,
  settleHeadUnderBorrowedHair,
  settleLenders,
  settleLentBody,
  settleLentParts,
  settleOwnParts,
  type CostumeOutfit,
} from "../lib/costume-outfit"
import { isSameSetCell, NONE_HEAD_COSTUME3D_IDS, orderBySeries, type SeriesContext, type WornPart } from "../lib/costume-series-order"
import { fitsWornHair, hairForHead, headForHair, type HeadHairRules } from "../lib/costume-head-hair"
import { hairDonors, MULTI_TONE_HAIR_CHARACTER_IDS } from "../lib/costume-borrowed-hair"
import { availableMotion, MOTION_FOLLOW, motionValue, orderMotions, parseMotionValue } from "../lib/costume-motions"
import {
  CARD_SUPPLIES,
  COSTUME_SOURCES,
  costumeFilterCount,
  costumeRegionBadge,
  costumeYearOptions,
  emptyCostumeFilters,
  isCostumeReleased,
  matchesCostumeFilters,
  UNKNOWN_YEAR,
  type CardSupplyFilter,
  type CostumeFilters,
  type CostumeSourceKind,
} from "../lib/costume-filters"

const { t, te } = useI18n()
const route = useRoute()
const router = useRouter()
const settingsStore = useSettingsStore()
const sekaiDataStore = useSekaiDataStore()

// A shared link names its server (`?region=`): apply it before the region is
// read, and keep the address bar naming the server in use.
applyCatalogRegionQuery()
const { region } = useEffectiveCatalogRegion()
useCatalogRegionQuerySync(region)
const assetEndpoint = computed(() => settingsStore.currentAssetEndpoint)

// Only character names/units come from masterdata; the selectable parts and
// per-role defaults come from the deployed 3D runtime registry instead.
const DRESSUP_MASTER_FILES = ["gameCharacters"] as const

const loading = ref(false)
const error = ref<string | null>(null)
const characterMap = shallowRef<Map<number, CatalogCharacter>>(new Map())
/**
 * Characters whose CostumeShop changes unit (gameCharacters.supportUnitType "full", CostumeUtility.IsChangeableUnit:
 * only Miku); every other character, the other Virtual Singers included, stays on its own unit.
 */
const unitChangeableIds = shallowRef<Set<number>>(new Set())
/** gameCharacters.gender, for the experimental borrowed hair (same gender only). */
const genderById = shallowRef<Map<number, string>>(new Map())

let loadToken = 0

async function loadMaster(targetRegion: SekaiRegion) {
  const token = ++loadToken
  loading.value = true
  error.value = null
  try {
    // Cache first: a cached roster renders at once and a failed remote check
    // keeps it, instead of the strip waiting out the retries on a dead CDN.
    await loadMasterFilesCacheFirst({
      region: targetRegion,
      files: DRESSUP_MASTER_FILES,
      ensure: () => sekaiDataStore.ensureRegionData(targetRegion, { files: DRESSUP_MASTER_FILES, musicMetas: false }),
      isCurrent: () => token === loadToken,
      apply: (files) => {
        characterMap.value = buildCatalogCharacterMap(files.gameCharacters)
        unitChangeableIds.value = new Set(
          (files.gameCharacters as { id?: unknown; supportUnitType?: unknown }[])
            .filter((character) => character.supportUnitType === "full" && typeof character.id === "number")
            .map((character) => character.id as number),
        )
        genderById.value = new Map(
          (files.gameCharacters as { id?: unknown; gender?: unknown }[])
            .filter((character) => typeof character.id === "number" && typeof character.gender === "string")
            .map((character) => [character.id as number, character.gender as string]),
        )
      },
    })
  } catch (loadError) {
    if (token === loadToken) {
      error.value = describeErrorCause(loadError)
    }
  } finally {
    if (token === loadToken) {
      loading.value = false
    }
  }
}

watch(region, (nextRegion) => {
  void loadMaster(nextRegion)
}, { immediate: true })

function queryNumber(name: string): number | null {
  const raw = route.query[name]
  const value = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isInteger(value) && value > 0 ? value : null
}

/** The outfit a link names, not checked yet (settleOutfit does, once the lists are there). */
function queryOutfit(): CostumeOutfit {
  return {
    body: queryNumber("body"),
    head: queryNumber("head"),
    hair: queryNumber("hair"),
    hairFrom: queryNumber("hairFrom"),
    hairFromHair: queryNumber("hairFromHair"),
    headFrom: queryNumber("headFrom"),
    headFromHead: queryNumber("headFromHead"),
    bodyFrom: queryNumber("bodyFrom"),
    bodyFromUnit: queryUnit("bodyFromUnit"),
    bodyFromBody: queryNumber("bodyFromBody"),
  }
}

const linkedOutfit = queryOutfit()
const characterId = ref<number>(queryNumber("characterId") ?? 1)
const bodyId = ref(linkedOutfit.body)
const headId = ref(linkedOutfit.head)
const hairId = ref(linkedOutfit.hair)
/**
 * Experimental (the toolbar's experiments menu): another character's default hairstyle, recoloured by the engine with
 * this character's own default hair colours (`hairFrom`, the lending character; `hairFromHair`, which of its hairs,
 * absent: its default). Overrides the hair while set.
 */
const hairFrom = ref(linkedOutfit.hairFrom)
const hairFromHair = ref(linkedOutfit.hairFromHair)
/** Experimental too: another character's exclusive head (a full head set, `headFrom` / `headFromHead`). */
const headFrom = ref(linkedOutfit.headFrom)
const headFromHead = ref(linkedOutfit.headFromHead)
/**
 * Experimental too: another character's default outfit (`bodyFrom`, in that character's figure; `bodyFromUnit`, which
 * unit's: Miku has one per unit; absent: the lender's own unit; `bodyFromBody`, which of the unit's default outfits: the
 * second ones; absent: the unit's first).
 */
const bodyFrom = ref(linkedOutfit.bodyFrom)
const bodyFromUnit = ref(linkedOutfit.bodyFromUnit)
const bodyFromBody = ref(linkedOutfit.bodyFromBody)
const borrowHairEnabled = ref(hairFrom.value != null || headFrom.value != null || bodyFrom.value != null)

/** All of the above as one outfit, for the rules in costume-outfit.ts. */
const outfit = computed<CostumeOutfit>({
  get: () => ({
    body: bodyId.value,
    head: headId.value,
    hair: hairId.value,
    hairFrom: hairFrom.value,
    hairFromHair: hairFromHair.value,
    headFrom: headFrom.value,
    headFromHead: headFromHead.value,
    bodyFrom: bodyFrom.value,
    bodyFromUnit: bodyFromUnit.value,
    bodyFromBody: bodyFromBody.value,
  }),
  set: (next) => {
    bodyId.value = next.body
    headId.value = next.head
    hairId.value = next.hair
    hairFrom.value = next.hairFrom
    hairFromHair.value = next.hairFromHair
    headFrom.value = next.headFrom
    headFromHead.value = next.headFromHead
    bodyFrom.value = next.bodyFrom
    bodyFromUnit.value = next.bodyFromUnit
    bodyFromBody.value = next.bodyFromBody
  },
})

function queryUnit(key = "unit"): string | null {
  const raw = route.query[key]
  const value = Array.isArray(raw) ? raw[0] : raw
  return isSekaiUnit(value) ? value : null
}

function queryMotion(): string {
  const raw = route.query.motion
  const value = Array.isArray(raw) ? raw[0] : raw
  return typeof value === "string" && parseMotionValue(value) != null ? value : MOTION_FOLLOW
}

/**
 * A Virtual Singer's unit version (`?unit=`): each unit is a role of its own, with its own models of the same
 * costumes, preset and CostumeShop motion. Null is the character's own unit.
 */
const unitOverride = ref<string | null>(queryUnit())
/**
 * The motion the stage plays (`?motion=<type>:<characterId>:<unit>`): any character's CostumeShop or Live result
 * motion, or a preview loop; by default the current role's own CostumeShop motion.
 */
const motionChoice = ref<string>(queryMotion())

const BACKGROUNDS = ["archive", "transparent"] as const satisfies readonly CostumeViewerBackground[]

/** `?bg=plain`: the plain frame instead of the game's backdrop. */
function queryBackground(): CostumeViewerBackground {
  return route.query.bg === "plain" ? "transparent" : "archive"
}

const background = ref<CostumeViewerBackground>(queryBackground())

/** `?part=accessory`: only the head accessory's model, loaded without the character. */
const accessoryOnly = ref(route.query.part === "accessory")

function setBackground(value: AcceptableValue) {
  if (typeof value === "string" && (BACKGROUNDS as readonly string[]).includes(value)) {
    background.value = value as CostumeViewerBackground
  }
}

// Before the names are there, the parts of a known character can already load; another unit's (a link to Miku's) wait.
const defaultUnit = computed<string | null>(() => characterMap.value.get(characterId.value)?.unit
  ?? (characterMap.value.size === 0 && unitOverride.value == null ? knownCharacterUnit(characterId.value) : null))
const roleCharacterId = computed<number | null>(() => characterId.value)
// Only a character whose CostumeShop changes unit (Miku) has other unit versions.
const roleUnit = computed<string | null>(() =>
  unitChangeableIds.value.has(characterId.value) && unitOverride.value != null ? unitOverride.value : defaultUnit.value,
)

const {
  data: roleData,
  loading: roleLoading,
  error: roleError,
  reload: reloadRole,
} = useCostumeRoleData(region, roleCharacterId, roleUnit)

/** The last role that loaded: the unit and motion pickers keep their lists while the next one loads. */
const lastRole = shallowRef<{ characterId: number; data: CostumeRoleData } | null>(null)
watch(roleData, (data) => {
  if (data != null) {
    lastRole.value = { characterId: characterId.value, data }
  }
}, { immediate: true })

const hairDonorIds = computed(() => hairDonors(characterId.value, genderById.value))

// The worn borrowed parts are checked against their lenders' lists: a link or another server can name a part the
// lender does not have.
const wornLender = computed(() => partLender(outfit.value))
const wornLenderUnit = computed(() => (wornLender.value != null ? characterMap.value.get(wornLender.value)?.unit ?? null : null))
const {
  data: wornLenderData,
  loading: wornLenderLoading,
  error: wornLenderError,
  reload: reloadWornLender,
} = useCostumeRoleData(region, wornLender, wornLenderUnit)
const wornBodyLenders = computed(() => (bodyFrom.value != null ? [bodyFrom.value] : []))
const { outfits: lentOutfits, loading: lentOutfitsLoading, errors: lentOutfitErrors, reload: reloadLentOutfits } =
  useDefaultOutfits(region, wornBodyLenders, computed(() => bodyFrom.value != null))
const checkingBorrowed = computed(() => wornLenderLoading.value || lentOutfitsLoading.value.size > 0)
/** Whether the lists of everyone who lends a worn part are there: without one, its part is not known to exist. */
const borrowedChecked = computed(() => !checkingBorrowed.value
  && (wornLender.value == null || wornLenderData.value != null)
  && (bodyFrom.value == null || lentOutfits.value.has(bodyFrom.value)))
/** Why the worn borrowed parts could not be checked. */
const lenderError = computed(() => wornLenderError.value ?? [...lentOutfitErrors.value.values()][0] ?? null)

/** Brings the outfit and the motion to what the role, the server and the lenders have. */
function settleOutfit() {
  const role = roleData.value
  // Who may lend is only known with the characters.
  const borrows = hairFrom.value != null || headFrom.value != null || bodyFrom.value != null
  if (role == null || (borrows && characterMap.value.size === 0)) {
    return
  }
  let next = settleLenders(settleOwnParts(outfit.value, role), hairDonorIds.value)
  next = settleHeadUnderBorrowedHair(next, role)
  if (wornLenderData.value != null && partLender(next) === wornLender.value) {
    next = settleLentParts(next, wornLenderData.value)
  }
  const lent = next.bodyFrom != null ? lentOutfits.value.get(next.bodyFrom) : undefined
  if (lent) {
    next = settleLentBody(next, lent)
  }
  outfit.value = next
  motionChoice.value = availableMotion(motionChoice.value, role.motions)
}

watch([roleData, outfit, motionChoice, hairDonorIds, wornLenderData, lentOutfits], settleOutfit, { immediate: true })

function resetToDefaults() {
  if (roleData.value != null) {
    outfit.value = defaultOutfit(roleData.value)
  }
}

/** The unit versions the stage offers: the character's units, when it has more than one. */
const unitOptions = computed<string[]>(() => {
  const units = lastRole.value?.characterId === characterId.value ? lastRole.value.data.units : []
  return units.length > 1 ? units : []
})

function setUnit(value: AcceptableValue) {
  if (typeof value === "string") {
    unitOverride.value = value === defaultUnit.value ? null : value
  }
}

function setMotion(value: string | null) {
  if (value != null && parseMotionValue(value) != null) {
    motionChoice.value = value
  }
}

/** Every motion of the content, each character's together, with the character's icon; the default first. */
const motionOptions = computed<ComboboxOption[]>(() => {
  const typeLabel = (type: string) => t(`costumes.dressup.motions.${type}`)
  const options: ComboboxOption[] = [{
    value: MOTION_FOLLOW,
    label: t("costumes.dressup.motions.follow"),
    description: t("costumes.dressup.motions.followHint"),
  }]
  for (const motion of orderMotions(lastRole.value?.data.motions ?? [])) {
    if (motion.characterId == null) {
      options.push({
        value: motionValue(motion),
        label: t(`costumes.dressup.motions.preview_${motion.figure}`),
      })
      continue
    }
    const character = characterMap.value.get(motion.characterId)
    const name = character?.name ?? `#${motion.characterId}`
    // A Virtual Singer's motion in another unit names that unit.
    const unitLabel = motion.unit != null && motion.unit !== character?.unit ? resolveSekaiUnitLabel({ t, te }, motion.unit) : null
    // The type leads, so the closed picker still says which of the character's motions plays.
    options.push({
      value: motionValue(motion),
      label: [typeLabel(motion.motionType), name, ...(unitLabel ? [unitLabel] : [])].join(" · "),
      // Miku's unit versions have their own icons.
      iconUrl: resolveCharacterIconUrl(motion.characterId, motion.unit),
      keywords: [typeLabel(motion.motionType), ...(motion.unit ? [resolveSekaiUnitLabel({ t, te }, motion.unit)] : [])],
    })
  }
  return options
})

const characters = computed<CatalogCharacter[]>(() =>
  [...characterMap.value.values()].sort((a, b) => a.id - b.id),
)
const characterOptions = characters
const currentCharacter = computed(() => characterMap.value.get(characterId.value) ?? null)

// A link can name a character the server does not have.
watch([characters, characterId], ([list, id]) => {
  if (list.length > 0 && !characterMap.value.has(id)) {
    selectCharacter(list[0]!.id)
  }
})

// --- The rack: one slot at a time, thumbnails, a search box ---------------

const SLOT_ICONS = { body: LucideShirt, head: LucideCrown, hair: LucideScissors } as const

const activeSlot = ref<CostumeSlot>("body")
const query = ref("")

function setActiveSlot(value: AcceptableValue | AcceptableValue[] | undefined) {
  if (typeof value === "string" && (COSTUME_SLOTS as readonly string[]).includes(value)) {
    activeSlot.value = value as CostumeSlot
  }
}

function slotOptions(slot: CostumeSlot): RuntimeCostumeOption[] {
  return roleData.value?.options[slot] ?? []
}

// --- Filters: source, origin character, year, region exclusivity ---------
// From the mirror's costume3dSources (jp's values for every costume jp has too); a mirror whose slices carry none
// shows no filter panel.

const filterId = useId()
const filters = ref<CostumeFilters>(emptyCostumeFilters())
const sourceById = computed(() => roleData.value?.sourceById ?? new Map())
const hasSources = computed(() => sourceById.value.size > 0)
/** jp is the reference: it has no exclusive costumes. */
const exclusiveAvailable = computed(() => region.value !== "jp")
const effectiveFilters = computed<CostumeFilters>(() =>
  exclusiveAvailable.value ? filters.value : { ...filters.value, regionExclusive: false })
/** Head list only: the accessories that fit the hair worn now (not a full head set, not a pair the unit forbids). */
const onlyFittingHair = ref(false)
const hairFitActive = computed(() => onlyFittingHair.value && activeSlot.value === "head")
const filterCount = computed(() =>
  (hasSources.value ? costumeFilterCount(effectiveFilters.value) : 0) + Number(hairFitActive.value))

const sourceOptions = computed<CatalogFieldOption[]>(() =>
  COSTUME_SOURCES.map((value) => ({ value, label: t(`costumes.dressup.filters.sources.${value}`) })))
const yearOptions = computed<CatalogFieldOption[]>(() =>
  // The years of the costumes on the rack (an unreleased one is held back, its year too).
  costumeYearOptions([...sourceById.value.values()].filter((source) => isCostumeReleased(source, Date.now())))
    .map((value) => ({ value, label: yearLabel(value) })))

function yearLabel(year: string): string {
  return year === UNKNOWN_YEAR ? t("costumes.dressup.filters.unknownYear") : year
}

function patchFilters(patch: Partial<CostumeFilters>) {
  filters.value = { ...filters.value, ...patch }
}

function setSources(values: string[]) {
  patchFilters({ sources: values.filter((value): value is CostumeSourceKind => (COSTUME_SOURCES as readonly string[]).includes(value)) })
}

function setCardSupply(value: AcceptableValue | AcceptableValue[] | undefined) {
  // Deselecting the active chip goes back to all.
  patchFilters({ cardSupply: (CARD_SUPPLIES as readonly unknown[]).includes(value) ? (value as CardSupplyFilter) : "all" })
}

function resetFilters() {
  filters.value = emptyCostumeFilters()
  onlyFittingHair.value = false
}

/** The active filters as chips, shown while the panel is collapsed. */
const filterChips = computed<CatalogActiveChip[]>(() => {
  const state = hasSources.value ? effectiveFilters.value : emptyCostumeFilters()
  const chips: CatalogActiveChip[] = state.sources.map((source) => ({
    key: `source:${source}`,
    label: source === "card" && state.cardSupply !== "all"
      ? `${t("costumes.dressup.filters.sources.card")} · ${t(`costumes.dressup.filters.cardSupplies.${state.cardSupply}`)}`
      : t(`costumes.dressup.filters.sources.${source}`),
  }))
  for (const id of state.originCharacterIds) {
    chips.push({ key: `origin:${id}`, label: characterMap.value.get(id)?.name ?? `#${id}` })
  }
  for (const year of state.years) {
    chips.push({ key: `year:${year}`, label: yearLabel(year) })
  }
  if (state.regionExclusive) {
    chips.push({ key: "exclusive", label: t("costumes.dressup.filters.regionExclusive") })
  }
  if (hairFitActive.value) {
    chips.push({ key: "hair-fit", label: t("costumes.dressup.filters.fitsHair") })
  }
  return chips
})

function removeFilterChip(key: string) {
  const [kind, value = ""] = key.split(":")
  const state = filters.value
  if (kind === "source") {
    patchFilters({ sources: state.sources.filter((source) => source !== value), ...(value === "card" ? { cardSupply: "all" } : {}) })
  } else if (kind === "origin") {
    patchFilters({ originCharacterIds: state.originCharacterIds.filter((id) => String(id) !== value) })
  } else if (kind === "year") {
    patchFilters({ years: state.years.filter((year) => year !== value) })
  } else if (kind === "exclusive") {
    patchFilters({ regionExclusive: false })
  } else if (kind === "hair-fit") {
    onlyFittingHair.value = false
  }
}

function regionBadge(option: RuntimeCostumeOption): string | null {
  return costumeRegionBadge(sourceById.value.get(option.id))
}

const visibleOptions = computed<RuntimeCostumeOption[]>(() => {
  const needle = query.value.trim().toLowerCase()
  const filtering = hasSources.value && costumeFilterCount(effectiveFilters.value) > 0
  const rules = headHairRules()
  const options = slotOptions(activeSlot.value).filter((option) =>
    (!filtering || matchesCostumeFilters(sourceById.value.get(option.id), effectiveFilters.value))
    && (!hairFitActive.value || rules == null || fitsWornHair(option, hairId.value, rules)))
  if (!needle) {
    return options
  }
  return options.filter((option) =>
    String(option.id).includes(needle)
    || option.name.toLowerCase().includes(needle)
    || option.colorName.toLowerCase().includes(needle),
  )
})

/**
 * One rack tile per costume, its colour variants folded in. The runtime
 * registry lists every colour as its own `costume3dId`, which is what the
 * old dropdown showed as four adjacent "スクールロック" rows; the shared
 * `costume3dGroupId` is the costume.
 */
type RackGroup = { key: string; name: string; options: RuntimeCostumeOption[] }

function groupKey(option: RuntimeCostumeOption): string {
  return option.costume3dGroupId != null ? `g:${option.costume3dGroupId}` : `id:${option.id}`
}

/**
 * The game's list order (CostumeSelectSortOrder): the worn costume first, then the costumes of the same series as the
 * other two worn parts. Taken when a list opens (slot, character or unit change), like the game, so picking within a
 * list does not reshuffle it under the pointer.
 */
const seriesRank = shallowRef<Map<string, number>>(new Map())

function wornPart(slot: CostumeSlot, id: number | null): WornPart {
  if (id == null) {
    return null
  }
  const option = roleData.value?.options[slot].find((candidate) => candidate.id === id)
  return { id, costume3dGroupId: option?.costume3dGroupId ?? null }
}

/**
 * The character's own parts worn now, for SET and the series order. A slot holding another character's part (the
 * experimental borrowing; a borrowed head set brings its hair too) wears none of the character's own.
 */
function wornSeriesContext(notAvailable: ReadonlySet<string>): SeriesContext {
  const borrowing = borrowHairEnabled.value
  const borrowedHead = borrowing && headFrom.value != null && headFromHead.value != null
  return {
    body: borrowing && bodyFrom.value != null ? null : wornPart("body", bodyId.value),
    head: borrowedHead ? null : wornPart("head", headId.value),
    hair: borrowedHead || (borrowing && hairFrom.value != null) ? null : wornPart("hair", hairId.value),
    notAvailable,
  }
}

function rankSeries() {
  const data = roleData.value
  if (data == null) {
    seriesRank.value = new Map()
    return
  }
  const slot = activeSlot.value
  const cells = new Map<string, RuntimeCostumeOption[]>()
  for (const option of data.options[slot]) {
    const key = groupKey(option)
    cells.set(key, [...(cells.get(key) ?? []), option])
  }
  const context = wornSeriesContext(data.notAvailable)
  const ordered = orderBySeries([...cells.entries()], slot, context, ([, options]) => {
    // The cell's default costume: its first colour.
    const first = [...options].sort((a, b) => (a.colorId ?? 0) - (b.colorId ?? 0) || a.id - b.id)[0]!
    return { representativeId: first.id, costume3dGroupId: first.costume3dGroupId, ids: options.map((option) => option.id) }
  })
  seriesRank.value = new Map(ordered.map(([key], index) => [key, index]))
}

const visibleGroups = computed<RackGroup[]>(() => {
  const groups = new Map<string, RackGroup>()
  for (const option of visibleOptions.value) {
    const key = groupKey(option)
    const group = groups.get(key)
    if (group) {
      group.options.push(option)
    } else {
      groups.set(key, { key, name: option.name, options: [option] })
    }
  }
  for (const group of groups.values()) {
    group.options.sort((a, b) => (a.colorId ?? 0) - (b.colorId ?? 0) || a.id - b.id)
  }
  const rank = seriesRank.value
  return [...groups.values()]
    .map((group, index) => ({ group, index, rank: rank.get(group.key) ?? Number.MAX_SAFE_INTEGER }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.group)
})

// The body and accessory slots hold every colour variant the runtime ships —
// ~2.7k entries for a character — so the rack pages, and follows the current
// selection to whatever page it sits on when the slot or character changes.
const RACK_PAGE_SIZE = 48
/** The thumbnails past the first rows wait for the model: they share its connection, and it is what the page is for. */
const FIRST_THUMBNAILS = 12
const THUMBNAILS_WAIT_MS = 4_000
const allThumbnails = ref(false)
const thumbnailTimer = setTimeout(() => {
  allThumbnails.value = true
}, THUMBNAILS_WAIT_MS)
onScopeDispose(() => clearTimeout(thumbnailTimer))
const page = ref(1)
const pageSize = ref(RACK_PAGE_SIZE)
const rackAnchor = ref<HTMLElement | null>(null)
const { pageItems: pagedGroups, totalPages, currentPage } = usePagedSlice(visibleGroups, page, pageSize)

const selectedId = computed(() => {
  switch (activeSlot.value) {
    case "body": return bodyId.value
    case "head": return headId.value
    default: return hairId.value
  }
})

function showSelectedPage() {
  const index = visibleGroups.value.findIndex((group) => group.options.some((option) => option.id === selectedId.value))
  page.value = index >= 0 ? Math.floor(index / pageSize.value) + 1 : 1
}

/** The colour a tile shows: the selected one when the group is worn, else its first. */
function activeOption(group: RackGroup): RuntimeCostumeOption {
  return group.options.find((option) => option.id === selectedId.value) ?? group.options[0]
}

function isOptionWorn(option: RuntimeCostumeOption): boolean {
  // A borrowed part stands in for the slot while set: none of the character's own is worn there.
  const borrowed = { hair: hairFrom.value ?? headFrom.value, head: headFrom.value, body: bodyFrom.value }[activeSlot.value]
  return borrowed == null && option.id === selectedId.value
}

function isGroupSelected(group: RackGroup): boolean {
  return group.options.some(isOptionWorn)
}

watch([query, effectiveFilters, hairFitActive], () => {
  page.value = 1
})
// After the stock-part watcher above has filled the selection of a new role.
watch([activeSlot, () => roleData.value], rankSeries, { immediate: true })
watch([activeSlot, () => roleData.value, selectedId, seriesRank], showSelectedPage, { immediate: true })

function headHairRules(): HeadHairRules | null {
  const data = roleData.value
  return data ? { notAvailable: data.notAvailable, defaultHairs: data.defaultHairs } : null
}

/**
 * Wearing a head that overrides the hair (a full head set, or one the hair cannot go with) also picks the hair it
 * brings; picking a hair the worn head overrides takes the head off (the unset head, or the role's default).
 */
function selectOption(id: number) {
  const rules = headHairRules()
  const options = roleData.value?.options
  switch (activeSlot.value) {
    case "body":
      bodyId.value = id
      bodyFrom.value = null
      break
    case "head": {
      headId.value = id
      headFrom.value = null
      const head = options?.head.find((option) => option.id === id)
      if (rules && head && options) {
        hairId.value = hairForHead(head, hairId.value, rules, new Set(options.hair.map((option) => option.id)))
      }
      // A full head set brings its own hairstyle: it replaces a borrowed hair too.
      if (head?.includesHair) {
        hairFrom.value = null
      }
      break
    }
    default: {
      hairId.value = id
      hairFrom.value = null
      // A borrowed full head set brings its own hairstyle: picking a hair takes it off.
      headFrom.value = null
      if (rules && options) {
        const head = options.head.find((option) => option.id === headId.value) ?? null
        headId.value = headForHair(head, id, rules, options.head, roleData.value?.defaults?.headCostume3dId ?? null)
      }
    }
  }
}

// --- Experimental: borrowed hair ------------------------------------------

/** The lending character whose hairs the experimental section lists (the worn one, or the first). */
const browsedDonor = ref<number | null>(null)
const shownDonor = computed<number | null>(() => {
  if (!borrowHairEnabled.value || (activeSlot.value !== "hair" && activeSlot.value !== "head")) {
    return null
  }
  const donors = hairDonorIds.value
  for (const id of [browsedDonor.value, activeSlot.value === "head" ? headFrom.value : null, hairFrom.value, headFrom.value]) {
    if (id != null && donors.includes(id)) {
      return id
    }
  }
  return donors[0] ?? null
})
const shownDonorUnit = computed<string | null>(() => (shownDonor.value != null ? characterMap.value.get(shownDonor.value)?.unit ?? null : null))
const { data: donorData, loading: donorLoading, error: donorError, reload: reloadDonor } = useCostumeRoleData(region, shownDonor, shownDonorUnit)
const donorHairs = computed(() => donorData.value?.options.hair ?? [])
/** The shown character's exclusive heads: its full head sets (its hair with its accessories). */
const donorHeads = computed(() => (donorData.value?.options.head ?? []).filter((option) => option.includesHair))
/** The items the borrowing section lists in the active slot. */
const donorItems = computed(() => (activeSlot.value === "head" ? donorHeads.value : donorHairs.value))
/** The borrowing section's tiles: one per costume, its colours folded in under it as in the rack. */
const donorGroups = computed<RackGroup[]>(() => {
  const groups = new Map<string, RackGroup>()
  for (const option of donorItems.value) {
    const key = groupKey(option)
    const group = groups.get(key)
    if (group) {
      group.options.push(option)
    } else {
      groups.set(key, { key, name: option.name, options: [option] })
    }
  }
  for (const group of groups.values()) {
    group.options.sort((a, b) => (a.colorId ?? 0) - (b.colorId ?? 0) || a.id - b.id)
  }
  return [...groups.values()]
})

function isDonorOptionSelected(option: RuntimeCostumeOption) {
  return shownDonor.value != null && isBorrowedSelected(shownDonor.value, option.id)
}

/** The colour a borrowing tile shows: the borrowed one when the costume is worn, else its first. */
function donorActiveOption(group: RackGroup): RuntimeCostumeOption {
  return group.options.find(isDonorOptionSelected) ?? group.options[0]!
}

/**
 * Other characters' default outfits for the body slot: the borrowed hair's (or head's) character first, then the
 * character's unit mates, then the rest by id.
 */
const outfitDonorIds = computed(() => {
  const unit = characterMap.value.get(characterId.value)?.unit ?? null
  const lead = hairFrom.value ?? headFrom.value
  const rank = (id: number) => (id === lead ? 0 : unit != null && characterMap.value.get(id)?.unit === unit ? 1 : 2)
  return [...hairDonorIds.value].sort((a, b) => rank(a) - rank(b) || a - b)
})
const showOutfitDonors = computed(() => activeSlot.value === "body" && borrowHairEnabled.value)
const { outfits: donorOutfits, errors: donorOutfitErrors, reload: reloadDonorOutfits } =
  useDefaultOutfits(region, outfitDonorIds, showOutfitDonors)

type OutfitTile = {
  donorId: number
  unit: string | null
  /** The lender's own unit. */
  ownUnit: boolean
  /** The unit's first default outfit (its preset); else a second one, `bodyId`. */
  preset: boolean
  bodyId: number | null
  name: string | null
  thumbnail: string | null
}

/**
 * Each lender's default outfits, its own unit's first: per unit the first (Miku has one per unit) and the second ones;
 * one plain tile while they load, and when they could not be.
 */
const outfitTiles = computed<OutfitTile[]>(() =>
  outfitDonorIds.value.flatMap((donorId): OutfitTile[] => {
    const outfits = donorOutfits.value.get(donorId)
    if (!outfits?.length) {
      return [{ donorId, unit: null, ownUnit: true, preset: true, bodyId: null, name: null, thumbnail: null }]
    }
    return outfits.map((outfit) => ({
      donorId,
      unit: outfit.unit,
      ownUnit: outfit.unit === outfits[0]!.unit,
      preset: outfit.preset,
      bodyId: outfit.bodyCostume3dId,
      name: outfit.name,
      thumbnail: outfit.thumbnailAssetbundleName,
    }))
  }),
)

function outfitTileKey(tile: OutfitTile) {
  return `${tile.donorId}:${tile.unit ?? ""}:${tile.bodyId ?? ""}`
}

function outfitTileThumbnail(tile: OutfitTile): string[] {
  return tile.thumbnail ? thumbnailSources({ thumbnailAssetbundleName: tile.thumbnail } as RuntimeCostumeOption) : []
}

/** The tile's name: the lender, and a second outfit's name or the unit of another unit's first outfit. */
function outfitTileName(tile: OutfitTile) {
  const name = characterMap.value.get(tile.donorId)?.name ?? `#${tile.donorId}`
  if (!tile.preset && tile.name) {
    return `${name} · ${tile.name}`
  }
  return tile.ownUnit || tile.unit == null ? name : `${name} · ${resolveSekaiUnitLabel({ t, te }, tile.unit)}`
}

function isOutfitTileSelected(tile: OutfitTile) {
  return bodyFrom.value === tile.donorId &&
    (tile.ownUnit ? bodyFromUnit.value == null : bodyFromUnit.value === tile.unit) &&
    (tile.preset ? bodyFromBody.value == null : bodyFromBody.value === tile.bodyId)
}

function isBorrowedSelected(donorId: number, id: number) {
  return activeSlot.value === "head"
    ? headFrom.value === donorId && headFromHead.value === id
    : hairFrom.value === donorId && hairFromHair.value === id
}

function selectBorrowed(donorId: number, id: number) {
  if (activeSlot.value === "head") {
    headFrom.value = donorId
    headFromHead.value = id
    // The head set brings its own hairstyle.
    hairFrom.value = null
  } else {
    selectBorrowedHair(donorId, id)
  }
}

/** The borrowing sections folded away (the hair / head one, the outfit one); per page visit. */
const borrowCollapsed = ref({ hair: false, body: false })

/** What a folded borrowing section has on: the borrowed outfit's tile name, or the borrowed hair / head's lender. */
const borrowedSummary = computed(() => ({
  hair: (() => {
    const id = activeSlot.value === "head" ? headFrom.value : hairFrom.value
    return id != null ? characterMap.value.get(id)?.name ?? `#${id}` : null
  })(),
  body: (() => {
    const tile = bodyFrom.value != null ? outfitTiles.value.find(isOutfitTileSelected) : undefined
    return tile ? outfitTileName(tile) : bodyFrom.value != null ? characterMap.value.get(bodyFrom.value)?.name ?? null : null
  })(),
}))

function selectBorrowedBody(tile: OutfitTile) {
  const selected = isOutfitTileSelected(tile)
  bodyFrom.value = selected ? null : tile.donorId
  // The lender's own unit and the unit's first outfit stay implicit (a shorter URL).
  bodyFromUnit.value = selected || tile.ownUnit ? null : tile.unit
  bodyFromBody.value = selected || tile.preset ? null : tile.bodyId
}
/** This character's default hair is a gradient or two-tone: recoloured hair only approximates it. */
const approximatePalette = computed(() => MULTI_TONE_HAIR_CHARACTER_IDS.has(characterId.value))

function setBorrowHair(enabled: boolean) {
  borrowHairEnabled.value = enabled
  if (enabled) {
    activeSlot.value = "hair"
  } else {
    outfit.value = { ...outfit.value, ...NOTHING_BORROWED }
  }
}

/** Wears `donorId`'s hair `hair`; a full head set (its own hairstyle) comes off for it. */
function selectBorrowedHair(donorId: number, hair: number) {
  hairFrom.value = donorId
  hairFromHair.value = hair
  headFrom.value = null
  const rules = headHairRules()
  const options = roleData.value?.options
  const head = options?.head.find((option) => option.id === headId.value) ?? null
  if (rules && options && head?.includesHair && hairId.value != null) {
    headId.value = headForHair(head, hairId.value, rules, options.head, roleData.value?.defaults?.headCostume3dId ?? null)
  }
}

function thumbnailSources(option: RuntimeCostumeOption): string[] {
  return resolveCostumeThumbnailUrls(region.value, option.thumbnailAssetbundleName, assetEndpoint.value)
}

/** What is on the model right now, by name, for the caption under the stage. */
const currentOutfit = computed(() => {
  const names = roleData.value?.nameById
  const label = (id: number | null) => (id != null ? names?.get(id)?.name ?? `#${id}` : null)
  const donorName = hairFrom.value != null ? characterMap.value.get(hairFrom.value)?.name ?? `#${hairFrom.value}` : null
  const lentName = (id: number | null) => (id != null ? wornLenderData.value?.nameById.get(id)?.name ?? null : null)
  const borrowedHairName = lentName(hairFromHair.value)
  const borrowed = donorName != null
    ? t("costumes.dressup.experimental.borrowedHairCaption", { name: borrowedHairName ? `${donorName}「${borrowedHairName}」` : donorName })
    : null
  const characterName = (id: number) => characterMap.value.get(id)?.name ?? `#${id}`
  const borrowedHeadName = lentName(headFromHead.value)
  const head = headFrom.value != null
    ? t("costumes.dressup.experimental.borrowedHeadCaption", {
        name: borrowedHeadName ? `${characterName(headFrom.value)}「${borrowedHeadName}」` : characterName(headFrom.value),
      })
    : label(headId.value)
  const bodyFromTile = bodyFrom.value != null ? outfitTiles.value.find(isOutfitTileSelected) : undefined
  const body = bodyFrom.value != null
    ? t("costumes.dressup.experimental.borrowedBodyCaption", { name: bodyFromTile ? outfitTileName(bodyFromTile) : characterName(bodyFrom.value) })
    : label(bodyId.value)
  return { body, head, hair: headFrom.value != null ? null : borrowed ?? label(hairId.value) }
})

// --- Stage controls ---------------------------------------------------------

const viewerRef = ref<InstanceType<typeof CostumeViewer> | null>(null)

async function copyLink() {
  try {
    await navigator.clipboard.writeText(window.location.href)
    toast.success(t("costumes.dressup.linkCopied"))
  } catch {
    toast.error(t("costumes.dressup.linkCopyFailed"))
  }
}

const savingImage = ref(false)

/** Saves the stage as a PNG rendered off screen at 2048 px high, named by character and parts. */
async function saveImage() {
  if (savingImage.value) {
    return
  }
  savingImage.value = true
  try {
    const blob = await viewerRef.value?.captureImage()
    if (blob == null) {
      return
    }
    const parts = [bodyId.value, headId.value, hairId.value].map((id) => id ?? 0).join("-")
    downloadFile(`costume-${characterId.value}-${parts}.png`, blob, "image/png")
  } catch {
    toast.error(t("costumes.dressup.saveImageFailed"))
  } finally {
    savingImage.value = false
  }
}

function selectCharacter(id: number) {
  if (id !== characterId.value && characterMap.value.has(id)) {
    characterId.value = id
    unitOverride.value = null
    outfit.value = { body: null, head: null, hair: null, ...NOTHING_BORROWED }
    query.value = ""
  }
}

/**
 * The head slot holds an accessory of its own. A full head set, a borrowed one too, has none to show alone: its head
 * piece is part of the set's Hair mesh.
 */
const hasStandaloneAccessory = computed(() => {
  if (headFrom.value != null) {
    return false
  }
  const option = roleData.value?.options.head.find((candidate) => candidate.id === headId.value)
  return option != null && !option.includesHair && !NONE_HEAD_COSTUME3D_IDS.has(option.id)
})

const showingAccessoryOnly = computed(() => accessoryOnly.value && hasStandaloneAccessory.value)

/**
 * The character's own head of a costume (a head_and_hair set for this role's unit, thumbnail `*_unique_head`), not
 * the accessory every character gets with it.
 */
function isExclusiveHead(group: RackGroup): boolean {
  return activeOption(group).includesHair
}

/** SET: this costume is of the same series as one of the other two parts worn now (the worn one too). */
function isSetGroup(group: RackGroup): boolean {
  const data = roleData.value
  if (data == null) {
    return false
  }
  const first = group.options[0]!
  return isSameSetCell(activeSlot.value, {
    representativeId: first.id,
    costume3dGroupId: first.costume3dGroupId,
    ids: group.options.map((option) => option.id),
  }, wornSeriesContext(data.notAvailable))
}

type TileLabel = { key: string; text: string; hint: string; emphasis: boolean }

/** The labels at a tile's top left, stacked: SET, then the head's Exclusive and Hairstyle; any of them may combine. */
function tileLabels(group: RackGroup): TileLabel[] {
  const labels: TileLabel[] = []
  if (isSetGroup(group)) {
    labels.push({ key: "set", text: t("costumes.dressup.setBadge"), hint: t("costumes.dressup.setBadgeHint"), emphasis: true })
  }
  if (activeSlot.value === "head" && isExclusiveHead(group)) {
    labels.push({ key: "exclusive", text: t("costumes.dressup.headExclusive"), hint: t("costumes.dressup.headExclusiveHint"), emphasis: false })
  }
  if (activeSlot.value === "head" && isHairStyleHead(group)) {
    labels.push({ key: "hairstyle", text: t("costumes.dressup.headHairStyle"), hint: t("costumes.dressup.headHairStyleHint"), emphasis: false })
  }
  return labels
}

/**
 * The game's hairstyle label (CostumeSelectCell.labelHairStyle): this head cannot be worn with the hair worn now
 * (costume3dModelNotAvailablePatterns), so wearing it changes the hair.
 */
function isHairStyleHead(group: RackGroup): boolean {
  const notAvailable = roleData.value?.notAvailable
  return notAvailable != null && hairId.value != null && notAvailable.has(`${activeOption(group).id}|${hairId.value}`)
}

const hairLocked = computed(() =>
  headFrom.value != null || roleData.value?.options.head.find((option) => option.id === headId.value)?.includesHair === true,
)

/** Held back until every part in it is known to exist (settleOutfit). */
const recipe = computed<CostumeViewerRecipe | null>(() => {
  const unit = roleUnit.value
  if (unit == null || roleData.value == null || !borrowedChecked.value
    || bodyId.value == null || headId.value == null || hairId.value == null) {
    return null
  }

  return {
    characterId: characterId.value,
    unit,
    bodyCostume3dId: bodyId.value,
    headCostume3dId: headId.value,
    hairCostume3dId: hairId.value,
    ...parseMotionValue(motionChoice.value),
    accessoryOnly: showingAccessoryOnly.value,
    hairFromCharacterId: hairFrom.value,
    hairFromCostume3dId: hairFromHair.value,
    ...(headFrom.value != null && headFromHead.value != null
      ? { headCostume3dId: headFromHead.value, headFromCharacterId: headFrom.value }
      : {}),
    bodyFromCharacterId: bodyFrom.value,
    bodyFromUnit: bodyFromUnit.value,
    bodyFromCostume3dId: bodyFromBody.value,
  }
})
const recipePending = computed(() => roleLoading.value || checkingBorrowed.value)

/** For the viewer's Retry and the borrowing sections': a lender can fail in several lists at once. */
function reloadFailedLists() {
  if (roleError.value != null) {
    void reloadRole()
  }
  if (wornLenderError.value != null) {
    void reloadWornLender()
  }
  if (donorError.value != null) {
    void reloadDonor()
  }
  if (lentOutfitErrors.value.size > 0) {
    void reloadLentOutfits()
  }
  if (donorOutfitErrors.value.size > 0) {
    void reloadDonorOutfits()
  }
}

// On a phone the cast runs off the strip's side: bring the current character into it, without moving the page.
const castStrip = useTemplateRef<HTMLElement>("castStrip")
watch([castStrip, characterId, () => characters.value.length], ([strip]) => {
  const current = strip?.querySelector<HTMLElement>("[aria-checked=true]")
  if (strip && current) {
    const offset = current.getBoundingClientRect().left - strip.getBoundingClientRect().left
    strip.scrollLeft += offset - (strip.clientWidth - current.offsetWidth) / 2
  }
}, { flush: "post" })

/**
 * On narrow screens the pinned stage lets go while the search is typed in: the phone's keyboard needs the room.
 * It comes back only after the tap that ended the typing, or it would slide under the finger and take the tap.
 */
const searching = ref(false)
const stageRef = useTemplateRef<HTMLElement>("stageRef")
const SEARCH_TAP_MS = 300
let searchEnd: number | undefined
let wornBeforeSearch: number | null = null

function startSearch() {
  window.clearTimeout(searchEnd)
  if (!searching.value) {
    searching.value = true
    wornBeforeSearch = selectedId.value
  }
}

function endSearch() {
  window.clearTimeout(searchEnd)
  searchEnd = window.setTimeout(async () => {
    searching.value = false
    await nextTick()
    const rack = rackAnchor.value
    if (rack == null || stageRef.value == null || getComputedStyle(stageRef.value).position !== "sticky") {
      return
    }
    // What the stage now covers comes out from under it: the costume just picked, else the first results.
    if (selectedId.value !== wornBeforeSearch) {
      rack.querySelector("[aria-checked=true]")?.scrollIntoView({ block: "nearest" })
    } else if (rack.getBoundingClientRect().top > 0 && rack.getBoundingClientRect().top < stageRef.value.getBoundingClientRect().bottom) {
      rack.scrollIntoView({ block: "start" })
    }
  }, SEARCH_TAP_MS)
}
onScopeDispose(() => window.clearTimeout(searchEnd))

// Keep the URL shareable without polluting history.
watch([characterId, bodyId, headId, hairId, unitOverride, motionChoice, background, accessoryOnly, hairFrom, hairFromHair, headFrom, headFromHead, bodyFrom, bodyFromUnit, bodyFromBody], ([nextCharacter, nextBody, nextHead, nextHair, nextUnit, nextMotion, nextBackground, nextAccessoryOnly, nextHairFrom, nextHairFromHair, nextHeadFrom, nextHeadFromHead, nextBodyFrom, nextBodyFromUnit, nextBodyFromBody]) => {
  void router.replace({
    query: {
      ...route.query,
      characterId: String(nextCharacter),
      unit: nextUnit ?? undefined,
      motion: nextMotion !== MOTION_FOLLOW ? nextMotion : undefined,
      bg: nextBackground === "transparent" ? "plain" : undefined,
      part: nextAccessoryOnly ? "accessory" : undefined,
      body: nextBody != null ? String(nextBody) : undefined,
      head: nextHead != null ? String(nextHead) : undefined,
      hair: nextHair != null ? String(nextHair) : undefined,
      hairFrom: nextHairFrom != null ? String(nextHairFrom) : undefined,
      hairFromHair: nextHairFrom != null && nextHairFromHair != null ? String(nextHairFromHair) : undefined,
      headFrom: nextHeadFrom != null && nextHeadFromHead != null ? String(nextHeadFrom) : undefined,
      headFromHead: nextHeadFrom != null && nextHeadFromHead != null ? String(nextHeadFromHead) : undefined,
      bodyFrom: nextBodyFrom != null ? String(nextBodyFrom) : undefined,
      bodyFromUnit: nextBodyFrom != null && nextBodyFromUnit != null ? nextBodyFromUnit : undefined,
      bodyFromBody: nextBodyFrom != null && nextBodyFromBody != null ? String(nextBodyFromBody) : undefined,
    },
  })
})

// URL → state: the layout no longer remounts on query-only navigations, so
// deep links and back/forward through the replace-written URLs resync here.
// Same-value writes change nothing, which also breaks the loop with the
// state → URL watcher above; settleOutfit fills in what the URL leaves out.
watch(() => route.query, () => {
  characterId.value = queryNumber("characterId") ?? characterId.value
  unitOverride.value = queryUnit()
  motionChoice.value = queryMotion()
  background.value = queryBackground()
  accessoryOnly.value = route.query.part === "accessory"
  outfit.value = queryOutfit()
  if (hairFrom.value != null || headFrom.value != null || bodyFrom.value != null) {
    borrowHairEnabled.value = true
  }
})
</script>

<template>
  <div class="mx-auto flex w-full min-w-0 max-w-7xl flex-1 flex-col gap-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold">{{ t("costumes.dressup.title") }}</h1>
        <p class="text-sm text-muted-foreground">{{ t("costumes.dressup.description") }}</p>
      </div>
      <!-- The shared catalog selector: names the server in use and the
           "following" state exactly like /cards, /events, /gachas, /music. -->
      <CatalogRegionSelect />
    </div>

    <!-- Localized message with the raw error as a muted detail line, like
         every catalog page; a cached roster keeps rendering through a failed
         refresh, so this only shows on a cold cache. -->
    <CatalogErrorState
      v-if="error && characterOptions.length === 0"
      :message="t('costumes.dressup.loadError')"
      :detail="error"
      :retry-label="t('costumes.dressup.retry')"
      :retrying="loading"
      @retry="loadMaster(region)"
    />

    <template v-else-if="loading && characterOptions.length === 0">
      <CatalogDownloadProgress :region="region" />
      <Skeleton class="h-12 w-full rounded-lg" />
      <div class="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Skeleton class="h-[max(38svh,11rem)] w-full rounded-lg lg:h-[calc(100vh-11rem)] lg:min-h-96" />
        <Skeleton class="h-96 w-full rounded-lg" />
      </div>
    </template>

    <template v-else>
      <!-- Who: every character in one strip, the current one ringed in their
           colour. A dropdown hid the cast; a strip shows it. -->
      <div
        ref="castStrip"
        class="flex gap-1.5 overflow-x-auto rounded-lg border bg-card px-3 py-2 lg:flex-wrap"
        role="radiogroup"
        :aria-label="t('costumes.dressup.character')"
      >
        <button
          v-for="character in characters"
          :key="character.id"
          type="button"
          role="radio"
          :aria-checked="character.id === characterId"
          :title="character.name"
          :class="[
            'flex shrink-0 items-center justify-center rounded-full ring-2 ring-offset-2 ring-offset-card transition pointer-coarse:min-h-10 pointer-coarse:min-w-10',
            character.id === characterId ? 'ring-current' : 'ring-transparent opacity-70 hover:opacity-100 hover:ring-border',
          ]"
          :style="character.id === characterId ? { color: resolveSekaiCharacterColor(character.id) ?? undefined } : undefined"
          @click="selectCharacter(character.id)"
        >
          <SekaiCharacterAvatar :character-id="character.id" :name="character.name" size="md" class="ring-0" />
        </button>
      </div>

      <!-- One column on narrow screens: the stage stays under the app header there, so a pick shows at once, and the
           slot tabs under it (--stage-bottom). Not on a phone held sideways, which has no height to spare. -->
      <div
        :data-searching="searching"
        class="group/dressup flex flex-col gap-3 [--stage-bottom:calc(4.25rem+var(--stage-height))] [--stage-height:max(38svh,11rem)] lg:grid lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-4 [@media(max-height:30rem)]:[--stage-bottom:3.25rem]"
      >
        <!-- The stage. Tall, and pinned with its controls on wide screens so
             the model stays in view while the rack scrolls. -->
        <div class="contents lg:sticky lg:top-17 lg:flex lg:flex-col lg:gap-2">
          <div
            ref="stageRef"
            data-testid="costume-stage"
            class="sticky top-13 z-20 -mx-1 -my-2 bg-background px-1 py-2 group-data-[searching=true]/dressup:static lg:static lg:m-0 lg:p-0 [@media(max-height:30rem)]:static"
          >
            <CostumeViewer
              ref="viewerRef"
              :region="region"
              :recipe="recipe"
              :pending="recipePending"
              :error="roleError ?? lenderError"
              :background="background"
              class="aspect-auto h-(--stage-height) lg:h-[calc(100vh-11rem)] lg:min-h-96"
              @retry="reloadFailedLists"
              @settled="allThumbnails = true"
            />
          </div>
          <div class="flex flex-col gap-2">
            <div class="flex flex-wrap items-center gap-1.5">
              <Button variant="outline" size="sm" :title="t('costumes.dressup.rotateLeft')" @click="viewerRef?.rotateBy(-45)">
                <LucideRotateCcw class="size-4" />
                <span class="sr-only">{{ t("costumes.dressup.rotateLeft") }}</span>
              </Button>
              <Button variant="outline" size="sm" :title="t('costumes.dressup.rotateRight')" @click="viewerRef?.rotateBy(45)">
                <LucideRotateCw class="size-4" />
                <span class="sr-only">{{ t("costumes.dressup.rotateRight") }}</span>
              </Button>
              <Button variant="outline" size="sm" :title="t('costumes.dressup.zoomIn')" @click="viewerRef?.zoomBy(1.25)">
                <LucideZoomIn class="size-4" />
                <span class="sr-only">{{ t("costumes.dressup.zoomIn") }}</span>
              </Button>
              <Button variant="outline" size="sm" :title="t('costumes.dressup.zoomOut')" @click="viewerRef?.zoomBy(1 / 1.25)">
                <LucideZoomOut class="size-4" />
                <span class="sr-only">{{ t("costumes.dressup.zoomOut") }}</span>
              </Button>
              <Button variant="outline" size="sm" @click="viewerRef?.resetView()">
                <LucideUndo2 class="size-4" /> {{ t("costumes.dressup.resetView") }}
              </Button>
              <span class="flex-1" />
              <!-- Phones: the rarer actions in one menu, so the rack starts higher. -->
              <DropdownMenu>
                <DropdownMenuTrigger as-child>
                  <Button variant="outline" size="sm" class="sm:hidden" :title="t('costumes.dressup.more')">
                    <LucideEllipsis class="size-4" />
                    <span class="sr-only">{{ t("costumes.dressup.more") }}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" class="w-72">
                  <DropdownMenuItem :disabled="savingImage" @select="saveImage">
                    <LucideImageDown /> {{ t("costumes.dressup.saveImage") }}
                  </DropdownMenuItem>
                  <DropdownMenuItem @select="copyLink">
                    <LucideLink /> {{ t("costumes.dressup.copyLink") }}
                  </DropdownMenuItem>
                  <DropdownMenuItem @select="resetToDefaults">
                    <LucideRefreshCcw /> {{ t("costumes.dressup.reset") }}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuCheckboxItem
                    :model-value="showingAccessoryOnly"
                    :disabled="!hasStandaloneAccessory"
                    @update:model-value="accessoryOnly = !!$event"
                    @select.prevent
                  >
                    {{ t("costumes.dressup.accessoryOnly") }}
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel class="text-xs font-normal text-muted-foreground">
                    {{ t("costumes.dressup.experimental.note") }}
                  </DropdownMenuLabel>
                  <DropdownMenuCheckboxItem
                    :model-value="borrowHairEnabled"
                    @update:model-value="setBorrowHair(!!$event)"
                    @select.prevent
                  >
                    {{ t("costumes.dressup.experimental.borrowHair") }}
                  </DropdownMenuCheckboxItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <DropdownMenu>
                <DropdownMenuTrigger as-child>
                  <Button variant="outline" size="sm" class="max-sm:hidden">
                    <LucideFlaskConical class="size-4" /> {{ t("costumes.dressup.experimental.title") }}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" class="w-72">
                  <DropdownMenuLabel class="text-xs font-normal text-muted-foreground">
                    {{ t("costumes.dressup.experimental.note") }}
                  </DropdownMenuLabel>
                  <DropdownMenuCheckboxItem
                    :model-value="borrowHairEnabled"
                    @update:model-value="setBorrowHair(!!$event)"
                    @select.prevent
                  >
                    {{ t("costumes.dressup.experimental.borrowHair") }}
                  </DropdownMenuCheckboxItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button variant="outline" size="sm" class="max-sm:hidden" :disabled="savingImage" @click="saveImage">
                <LucideImageDown class="size-4" /> {{ t("costumes.dressup.saveImage") }}
              </Button>
              <Button variant="outline" size="sm" class="max-sm:hidden" @click="copyLink">
                <LucideLink class="size-4" /> {{ t("costumes.dressup.copyLink") }}
              </Button>
              <Button variant="ghost" size="sm" class="text-muted-foreground max-sm:hidden" @click="resetToDefaults">
                <LucideRefreshCcw class="size-4" /> {{ t("costumes.dressup.reset") }}
              </Button>
            </div>
            <!-- What the stage shows: the unit version (Virtual Singers), the motion and the backdrop. -->
            <div class="flex flex-wrap items-center gap-1.5">
              <!-- A Virtual Singer's unit version: its own models of the same costumes, preset and motion. -->
              <Select v-if="unitOptions.length > 0" :model-value="roleUnit ?? undefined" :aria-label="t('costumes.dressup.unit')" @update:model-value="setUnit">
                <SelectTrigger size="sm" class="w-auto gap-1.5" :aria-label="t('costumes.dressup.unit')" :title="t('costumes.dressup.unit')">
                  <LucideUsers class="size-4" aria-hidden="true" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="unit in unitOptions" :key="unit" :value="unit">
                    {{ resolveSekaiUnitLabel({ t, te }, unit) }}
                  </SelectItem>
                </SelectContent>
              </Select>
              <span id="costume-motion-label" class="sr-only">{{ t("costumes.dressup.motion") }}</span>
              <Combobox
                :model-value="motionChoice"
                :options="motionOptions"
                :clearable="false"
                :placeholder="t('costumes.dressup.motion')"
                :search-placeholder="t('costumes.dressup.motionSearch')"
                :empty-text="t('costumes.dressup.motionEmpty')"
                :icon-component="LucidePersonStanding"
                trigger-aria-labelledby="costume-motion-label"
                trigger-class="h-8 w-auto max-w-72 px-3 font-normal"
                content-class="w-72"
                @update:model-value="setMotion"
              />
              <!-- The accessory's model alone; only for an accessory of its own (a full head carries the hair). -->
              <Button
                variant="outline"
                size="sm"
                :aria-pressed="showingAccessoryOnly"
                :disabled="!hasStandaloneAccessory"
                :title="hasStandaloneAccessory ? t('costumes.dressup.accessoryOnlyHint') : t('costumes.dressup.accessoryOnlyUnavailable')"
                :class="['max-sm:hidden', showingAccessoryOnly && 'bg-accent text-accent-foreground']"
                @click="accessoryOnly = !accessoryOnly"
              >
                <LucideCrown class="size-4" /> {{ t("costumes.dressup.accessoryOnly") }}
              </Button>
              <Select :model-value="background" :aria-label="t('costumes.dressup.background')" @update:model-value="setBackground">
                <SelectTrigger size="sm" class="w-auto gap-1.5" :aria-label="t('costumes.dressup.background')" :title="t('costumes.dressup.background')">
                  <LucideImage class="size-4" aria-hidden="true" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem v-for="option in BACKGROUNDS" :key="option" :value="option">
                    {{ t(`costumes.dressup.backgrounds.${option}`) }}
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p v-if="currentCharacter && recipe" class="text-xs text-muted-foreground">
              <span class="font-medium text-foreground">{{ currentCharacter.name }}</span>
              <template v-for="slot in COSTUME_SLOTS" :key="slot">
                <span class="mx-1.5 opacity-50">/</span>
                <span>{{ t(`costumes.dressup.${slot}`) }} {{ currentOutfit[slot] ?? "—" }}</span>
              </template>
            </p>
          </div>
        </div>

        <!-- The rack: one slot at a time, every option as a thumbnail. -->
        <Card size="compact" class="min-w-0">
          <CardContent class="flex min-w-0 flex-col gap-3">
            <div
              v-if="roleError"
              class="flex flex-col gap-2 rounded-md border border-dashed p-3 text-center"
            >
              <p class="text-xs text-muted-foreground">{{ t("costumes.dressup.roleLoadError") }}</p>
              <p class="max-w-full truncate font-mono text-[11px] text-muted-foreground" :title="roleError">
                {{ roleError }}
              </p>
              <Button variant="outline" size="sm" class="mx-auto" @click="reloadRole">
                <LucideRefreshCcw class="mr-1 size-4" /> {{ t("costumes.dressup.retry") }}
              </Button>
            </div>
            <template v-else-if="roleData == null">
              <Skeleton class="h-9 w-full rounded-md" />
              <div class="grid grid-cols-3 gap-2 sm:grid-cols-4">
                <Skeleton v-for="index in 8" :key="index" class="aspect-square w-full rounded-md" />
              </div>
            </template>
            <template v-else>
              <div class="sticky top-(--stage-bottom) z-10 -my-1 bg-card py-1 group-data-[searching=true]/dressup:static lg:static">
                <ToggleGroup
                  type="single"
                  variant="segment"
                  size="sm"
                  :model-value="activeSlot"
                  class="w-full"
                  :aria-label="t('costumes.dressup.partPlaceholder')"
                  @update:model-value="setActiveSlot"
                >
                  <ToggleGroupItem v-for="slot in COSTUME_SLOTS" :key="slot" :value="slot" class="flex-1 gap-1.5">
                    <component :is="SLOT_ICONS[slot]" class="size-3.5" aria-hidden="true" />
                    {{ t(`costumes.dressup.${slot}`) }}
                    <span class="text-[11px] text-muted-foreground tabular-nums">{{ slotOptions(slot).length }}</span>
                  </ToggleGroupItem>
                </ToggleGroup>
              </div>

              <div class="relative">
                <LucideSearch class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <Input
                  v-model="query"
                  type="search"
                  class="h-9 pl-9"
                  @focus="startSearch"
                  @blur="endSearch"
                  :placeholder="t('costumes.dressup.searchPlaceholder')"
                  :aria-label="t('costumes.dressup.searchPlaceholder')"
                />
              </div>

              <CatalogFilterPanel
                v-if="hasSources || activeSlot === 'head'"
                :title="t('catalog.filters.title')"
                :reset-label="t('catalog.filters.reset')"
                :count-label="t('costumes.dressup.filters.count', { count: visibleGroups.length })"
                page-key="costumes"
                :active-count="filterCount"
                :active-chips="filterChips"
                content-class="flex flex-col gap-3"
                @reset="resetFilters"
                @remove-chip="removeFilterChip"
              >
                <div v-if="activeSlot === 'head'" class="flex items-center gap-2">
                  <Switch :id="`${filterId}-hair-fit`" v-model="onlyFittingHair" />
                  <Label :for="`${filterId}-hair-fit`" class="text-xs font-medium">
                    {{ t("costumes.dressup.filters.fitsHair") }}
                  </Label>
                  <span class="text-[11px] text-muted-foreground">{{ t("costumes.dressup.filters.fitsHairHint") }}</span>
                </div>
                <CatalogChipsField
                  v-if="hasSources"
                  :model-value="filters.sources"
                  :label="t('costumes.dressup.filters.source')"
                  :options="sourceOptions"
                  compact
                  @update:model-value="setSources"
                />
                <div v-if="hasSources && filters.sources.includes('card')" class="flex flex-wrap items-center gap-1.5">
                  <p :id="`${filterId}-supply`" class="mr-1 min-w-14 text-xs font-medium text-muted-foreground">
                    {{ t("costumes.dressup.filters.cardSupply") }}
                  </p>
                  <ToggleGroup
                    type="single"
                    variant="chip"
                    size="sm"
                    :model-value="filters.cardSupply"
                    :aria-labelledby="`${filterId}-supply`"
                    @update:model-value="setCardSupply"
                  >
                    <ToggleGroupItem v-for="supply in CARD_SUPPLIES" :key="supply" :value="supply">
                      {{ t(`costumes.dressup.filters.cardSupplies.${supply}`) }}
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>
                <CatalogChipsField
                  v-if="hasSources"
                  :model-value="filters.years"
                  :label="t('costumes.dressup.filters.year')"
                  :options="yearOptions"
                  compact
                  @update:model-value="patchFilters({ years: $event })"
                />
                <div v-if="hasSources && exclusiveAvailable" class="flex items-center gap-2">
                  <Switch
                    :id="`${filterId}-exclusive`"
                    :model-value="filters.regionExclusive"
                    @update:model-value="patchFilters({ regionExclusive: $event === true })"
                  />
                  <Label :for="`${filterId}-exclusive`" class="text-xs font-medium">
                    {{ t("costumes.dressup.filters.regionExclusive") }}
                  </Label>
                  <span class="text-[11px] text-muted-foreground">{{ t("costumes.dressup.filters.regionExclusiveHint") }}</span>
                </div>
                <CatalogCharacterPicker
                  v-if="hasSources"
                  :model-value="filters.originCharacterIds"
                  :characters="characters"
                  :label="t('costumes.dressup.filters.origin')"
                  size="sm"
                  @update:model-value="patchFilters({ originCharacterIds: $event })"
                />
              </CatalogFilterPanel>

              <section
                v-if="(activeSlot === 'hair' || activeSlot === 'head') && borrowHairEnabled && hairDonorIds.length > 0"
                class="flex flex-col gap-2 rounded-md border border-dashed p-2"
              >
                <button
                  type="button"
                  class="flex w-full min-w-0 items-center gap-2 text-left text-xs font-medium pointer-coarse:min-h-10"
                  :aria-expanded="!borrowCollapsed.hair"
                  @click="borrowCollapsed.hair = !borrowCollapsed.hair"
                >
                  <span class="min-w-0 flex-1 truncate">
                    {{ t(activeSlot === "head" ? "costumes.dressup.experimental.borrowHeadTitle" : "costumes.dressup.experimental.borrowHairTitle") }}
                    <span class="font-normal text-muted-foreground">· {{ t(activeSlot === "head" ? "costumes.dressup.experimental.borrowHeadHint" : "costumes.dressup.experimental.borrowHairHint") }}</span>
                  </span>
                  <span v-if="borrowCollapsed.hair && borrowedSummary.hair" class="max-w-[40%] truncate font-normal text-primary">{{ borrowedSummary.hair }}</span>
                  <LucideChevronDown
                    class="size-4 shrink-0 text-muted-foreground transition-transform duration-200"
                    :class="borrowCollapsed.hair ? '-rotate-90' : ''"
                    aria-hidden="true"
                  />
                  <span class="sr-only">{{ borrowCollapsed.hair ? t("catalog.detail.showMore") : t("catalog.detail.showLess") }}</span>
                </button>
                <template v-if="!borrowCollapsed.hair">
                <p v-if="approximatePalette" class="text-[11px] text-muted-foreground">
                  {{ t("costumes.dressup.experimental.approximateHint") }}
                </p>
                <div class="flex flex-wrap gap-1" role="tablist" :aria-label="t('costumes.dressup.experimental.borrowHairTitle')">
                  <button
                    v-for="donorId in hairDonorIds"
                    :key="donorId"
                    type="button"
                    role="tab"
                    :aria-selected="shownDonor === donorId"
                    :title="characterMap.get(donorId)?.name ?? `#${donorId}`"
                    :class="[
                      'relative flex shrink-0 items-center justify-center rounded-full ring-2 ring-offset-1 ring-offset-card transition',
                      shownDonor === donorId ? 'ring-primary' : 'ring-transparent opacity-70 hover:opacity-100 hover:ring-border',
                    ]"
                    @click="browsedDonor = donorId"
                  >
                    <SekaiCharacterAvatar :character-id="donorId" :name="characterMap.get(donorId)?.name ?? ''" size="sm" class="ring-0" />
                    <span v-if="(activeSlot === 'head' ? headFrom : hairFrom) === donorId" class="absolute -right-0.5 -bottom-0.5 size-2 rounded-full bg-primary ring-2 ring-card" />
                  </button>
                </div>
                <div v-if="donorError" class="flex flex-col items-center gap-2 py-3 text-center text-xs text-muted-foreground">
                  <p>{{ t("costumes.dressup.roleLoadError") }}</p>
                  <Button variant="outline" size="sm" @click="reloadFailedLists">
                    <LucideRefreshCcw class="size-4" /> {{ t("costumes.dressup.retry") }}
                  </Button>
                </div>
                <p v-else-if="donorLoading && donorItems.length === 0" class="py-3 text-center text-xs text-muted-foreground">
                  {{ t("costumes.dressup.experimental.loadingHairs") }}
                </p>
                <p v-else-if="donorItems.length === 0" class="py-3 text-center text-xs text-muted-foreground">
                  {{ t("costumes.dressup.empty") }}
                </p>
                <!-- The rack's own tiles: one per costume, its colours as chips under it. -->
                <div v-else class="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" :aria-label="characterMap.get(shownDonor ?? 0)?.name ?? ''">
                  <div v-for="group in donorGroups" :key="group.key" class="flex min-w-0 flex-col gap-1">
                    <button
                      type="button"
                      role="radio"
                      :aria-checked="group.options.some(isDonorOptionSelected)"
                      :title="donorActiveOption(group).colorName ? `${group.name} · ${donorActiveOption(group).colorName}` : group.name"
                      class="group flex min-w-0 flex-col gap-1 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      @click="shownDonor != null && selectBorrowed(shownDonor, donorActiveOption(group).id)"
                    >
                      <span
                        :class="[
                          'relative block aspect-square w-full overflow-hidden rounded-md bg-muted/40 ring-2 transition',
                          group.options.some(isDonorOptionSelected) ? 'ring-primary' : 'ring-transparent group-hover:ring-border',
                        ]"
                      >
                        <SekaiAssetImage :sources="thumbnailSources(donorActiveOption(group))" :alt="group.name" fit="contain" placeholder-class="bg-transparent" />
                        <span
                          v-if="group.options.length > 1"
                          class="absolute top-1 right-1 rounded bg-background/85 px-1 text-[10px] leading-4 text-muted-foreground tabular-nums shadow-sm"
                        >
                          {{ t("costumes.dressup.colorCount", { count: group.options.length }) }}
                        </span>
                      </span>
                      <span class="truncate text-[11px] leading-tight" :class="group.options.some(isDonorOptionSelected) ? 'font-medium' : 'text-muted-foreground'">
                        {{ group.name }}
                      </span>
                    </button>
                    <!-- Colour variants, one tap each; the borrowed one is ringed. -->
                    <div v-if="group.options.length > 1" class="grid grid-cols-4 gap-1 sm:flex sm:flex-wrap" role="radiogroup" :aria-label="group.name">
                      <button
                        v-for="option in group.options"
                        :key="option.id"
                        type="button"
                        role="radio"
                        :aria-checked="isDonorOptionSelected(option)"
                        :title="option.colorName || option.name"
                        :class="[
                          'relative aspect-square shrink-0 overflow-hidden rounded bg-muted/40 sm:size-6 ring-2 transition',
                          isDonorOptionSelected(option) ? 'ring-primary' : 'ring-transparent hover:ring-border',
                        ]"
                        @click="shownDonor != null && selectBorrowed(shownDonor, option.id)"
                      >
                        <SekaiAssetImage :sources="thumbnailSources(option)" :alt="option.colorName || option.name" fit="contain" placeholder-class="bg-transparent" />
                      </button>
                    </div>
                    <span v-else-if="donorActiveOption(group).colorName" class="truncate text-[10px] leading-tight text-muted-foreground">
                      {{ donorActiveOption(group).colorName }}
                    </span>
                  </div>
                </div>
                </template>
              </section>

              <section
                v-if="showOutfitDonors && outfitTiles.length > 0"
                class="flex flex-col gap-2 rounded-md border border-dashed p-2"
              >
                <button
                  type="button"
                  class="flex w-full min-w-0 items-center gap-2 text-left text-xs font-medium pointer-coarse:min-h-10"
                  :aria-expanded="!borrowCollapsed.body"
                  @click="borrowCollapsed.body = !borrowCollapsed.body"
                >
                  <span class="min-w-0 flex-1 truncate">
                    {{ t("costumes.dressup.experimental.borrowBodyTitle") }}
                    <span class="font-normal text-muted-foreground">· {{ t("costumes.dressup.experimental.borrowBodyHint") }}</span>
                  </span>
                  <span v-if="borrowCollapsed.body && borrowedSummary.body" class="max-w-[40%] truncate font-normal text-primary">{{ borrowedSummary.body }}</span>
                  <LucideChevronDown
                    class="size-4 shrink-0 text-muted-foreground transition-transform duration-200"
                    :class="borrowCollapsed.body ? '-rotate-90' : ''"
                    aria-hidden="true"
                  />
                  <span class="sr-only">{{ borrowCollapsed.body ? t("catalog.detail.showMore") : t("catalog.detail.showLess") }}</span>
                </button>
                <div
                  v-if="!borrowCollapsed.body && donorOutfitErrors.size > 0"
                  class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground"
                >
                  <p>{{ t("costumes.dressup.experimental.outfitsLoadError") }}</p>
                  <Button variant="outline" size="sm" @click="reloadFailedLists">
                    <LucideRefreshCcw class="size-4" /> {{ t("costumes.dressup.retry") }}
                  </Button>
                </div>
                <div v-if="!borrowCollapsed.body" class="grid grid-cols-4 gap-1.5 sm:grid-cols-5" role="radiogroup" :aria-label="t('costumes.dressup.experimental.borrowBodyTitle')">
                  <button
                    v-for="tile in outfitTiles"
                    :key="outfitTileKey(tile)"
                    type="button"
                    role="radio"
                    :aria-checked="isOutfitTileSelected(tile)"
                    :title="outfitTileName(tile)"
                    class="group flex min-w-0 flex-col items-center gap-0.5 rounded-md text-center outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    @click="selectBorrowedBody(tile)"
                  >
                    <span
                      :class="[
                        'relative block aspect-square w-full overflow-hidden rounded-md bg-muted/40 ring-2 transition',
                        isOutfitTileSelected(tile) ? 'ring-primary' : 'ring-transparent group-hover:ring-border',
                      ]"
                    >
                      <SekaiAssetImage :sources="outfitTileThumbnail(tile)" :alt="outfitTileName(tile)" fit="contain" placeholder-class="bg-transparent" />
                    </span>
                    <span class="w-full truncate text-[10px] leading-tight text-muted-foreground">{{ outfitTileName(tile) }}</span>
                  </button>
                </div>
              </section>

              <p v-if="activeSlot === 'hair' && hairLocked" class="rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                {{ t("costumes.dressup.hairLockedHint") }}
              </p>

              <p v-if="visibleOptions.length === 0" class="py-8 text-center text-sm text-muted-foreground">
                {{ t("costumes.dressup.empty") }}
              </p>
              <div
                v-else
                ref="rackAnchor"
                class="grid scroll-mt-[calc(var(--stage-bottom)+3.5rem)] grid-cols-3 gap-2 sm:grid-cols-4 lg:scroll-mt-18"
                role="radiogroup"
                :aria-label="t(`costumes.dressup.${activeSlot}`)"
              >
                <div
                  v-for="(group, index) in pagedGroups"
                  :key="group.key"
                  class="flex min-w-0 flex-col gap-1"
                >
                  <button
                    type="button"
                    role="radio"
                    :aria-checked="isGroupSelected(group)"
                    :title="activeOption(group).colorName ? `${group.name} · ${activeOption(group).colorName}` : group.name"
                    class="group flex min-w-0 scroll-mt-[calc(var(--stage-bottom)+3.5rem)] scroll-mb-12 flex-col gap-1 rounded-md text-left outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 lg:scroll-mt-18"
                    @click="selectOption(activeOption(group).id)"
                  >
                    <span
                      :class="[
                        'relative block aspect-square w-full overflow-hidden rounded-md bg-muted/40 ring-2 transition',
                        isGroupSelected(group) ? 'ring-primary' : 'ring-transparent group-hover:ring-border',
                      ]"
                    >
                      <SekaiAssetImage v-if="allThumbnails || index < FIRST_THUMBNAILS" :sources="thumbnailSources(activeOption(group))" :alt="group.name" fit="contain" placeholder-class="bg-transparent" />
                      <span v-if="tileLabels(group).length > 0" class="absolute top-1 left-1 flex flex-col items-start gap-0.5">
                        <span
                          v-for="label in tileLabels(group)"
                          :key="label.key"
                          :class="[
                            'rounded px-1 text-[10px] leading-4 shadow-sm',
                            label.emphasis ? 'bg-primary font-semibold tracking-wide text-primary-foreground' : 'bg-background/85 text-muted-foreground',
                          ]"
                          :title="label.hint"
                        >
                          {{ label.text }}
                        </span>
                      </span>
                      <span
                        v-if="regionBadge(activeOption(group))"
                        class="absolute bottom-1 left-1 rounded bg-background/85 px-1 font-mono text-[10px] leading-4 text-muted-foreground shadow-sm"
                        :title="t('costumes.dressup.filters.regionBadgeHint', { regions: regionBadge(activeOption(group)) })"
                      >
                        {{ regionBadge(activeOption(group)) }}
                      </span>
                      <span
                        v-if="group.options.length > 1"
                        class="absolute top-1 right-1 rounded bg-background/85 px-1 text-[10px] leading-4 text-muted-foreground tabular-nums shadow-sm"
                      >
                        {{ t("costumes.dressup.colorCount", { count: group.options.length }) }}
                      </span>
                    </span>
                    <span class="truncate text-[11px] leading-tight" :class="isGroupSelected(group) ? 'font-medium' : 'text-muted-foreground'">
                      {{ group.name }}
                    </span>
                  </button>
                  <!-- Colour variants, one tap each; the worn one is ringed. -->
                  <div v-if="group.options.length > 1" class="grid grid-cols-4 gap-1 sm:flex sm:flex-wrap" role="radiogroup" :aria-label="group.name">
                    <button
                      v-for="option in group.options"
                      :key="option.id"
                      type="button"
                      role="radio"
                      :aria-checked="isOptionWorn(option)"
                      :title="option.colorName || option.name"
                      :class="[
                        'relative aspect-square shrink-0 overflow-hidden rounded bg-muted/40 sm:size-6 ring-2 transition disabled:cursor-not-allowed',
                        isOptionWorn(option) ? 'ring-primary' : 'ring-transparent hover:ring-border',
                      ]"
                      @click="selectOption(option.id)"
                    >
                      <SekaiAssetImage v-if="allThumbnails" :sources="thumbnailSources(option)" :alt="option.colorName || option.name" fit="contain" placeholder-class="bg-transparent" />
                    </button>
                  </div>
                  <span v-else-if="activeOption(group).colorName" class="truncate text-[10px] leading-tight text-muted-foreground">
                    {{ activeOption(group).colorName }}
                  </span>
                </div>
              </div>
              <CatalogPagination
                v-if="totalPages > 1"
                v-model:page="page"
                v-model:page-size="pageSize"
                :total-pages="totalPages"
                :total="visibleGroups.length"
                :page-size-options="[24, 48, 96]"
                :anchor="rackAnchor"
              />
              <span class="sr-only">{{ currentPage }}</span>
            </template>
          </CardContent>
        </Card>
      </div>
    </template>
  </div>
</template>
