<script setup lang="ts">
import { computed, ref, watch } from "vue"
import { useI18n } from "vue-i18n"
import { LucideChevronRight, LucideTicket } from "lucide-vue-next"
import type { SekaiRegion } from "@/types"
import type { SekaiAssetEndpointPreference } from "@/shared/sekai/types"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { formatLocalizedDateRange } from "@/lib/date-time"
import CatalogSectionError from "@/shared/components/catalog/CatalogSectionError.vue"
import SekaiAssetImage from "@/shared/components/SekaiAssetImage.vue"
import type { CatalogSectionState } from "@/shared/sekai/catalog-section-state"
import { resolveSekaiGachaTypeLabel } from "@/shared/sekai/labels"
import type { CatalogGachaSummary } from "@/shared/sekai/indexes/use-gachas-index"
import { buildGachaImageCandidates } from "@/shared/sekai/indexes/gacha-catalog"
import { CARD_GACHA_LIMIT } from "@/modules/cards/lib/card-detail"

/**
 * Gachas that pick up the card, original run first; of a long list the
 * original and the latest one, the rest behind "show more". Banner candidates
 * follow the gacha module's rules (rerun banners alias their original run).
 */
const props = defineProps<{
  gachas: readonly CatalogGachaSummary[]
  bannerAliasMap: ReadonlyMap<number, number>
  region: SekaiRegion
  assetEndpoint: SekaiAssetEndpointPreference
  state: CatalogSectionState
  /** Lines the list will most likely have: their place is kept while it loads. */
  expected: number
}>()

const pending = computed(() => props.expected > 0 && props.state.loading.value)
// Beside the events the place stays as it was kept: what is below must not move once it can be read.
const keptLines = ref(0)
watch(pending, (value) => {
  if (value) keptLines.value = props.expected
}, { immediate: true })

const expanded = ref(false)
watch(() => props.gachas, () => {
  expanded.value = false
})
// One fewer when folded, so that "show more" completes the last line.
const folded = computed(() => !expanded.value && props.gachas.length > CARD_GACHA_LIMIT)
const visibleGachas = computed(() => (
  folded.value ? [...props.gachas.slice(0, CARD_GACHA_LIMIT - 2), ...props.gachas.slice(-1)] : props.gachas
))

const { t, te } = useI18n()

function imageSources(gacha: CatalogGachaSummary): string[] {
  return buildGachaImageCandidates(gacha, props.region, props.assetEndpoint, props.bannerAliasMap.get(gacha.id))
}

function typeLabel(gacha: CatalogGachaSummary): string | null {
  return gacha.gachaType ? resolveSekaiGachaTypeLabel({ t, te }, gacha.gachaType) : null
}

function period(gacha: CatalogGachaSummary): string {
  return formatLocalizedDateRange(gacha.startAt, gacha.endAt, "date", "?")
}
</script>

<template>
  <div v-if="pending || state.error.value != null || gachas.length > 0" class="flex min-w-0 flex-col gap-1.5" data-testid="card-related-gachas">
    <p class="flex items-center gap-1.5 text-sm text-muted-foreground">
      <LucideTicket class="size-4 shrink-0" aria-hidden="true" />
      {{ t("cardCatalog.detail.relatedGachas.title") }}
    </p>
    <CatalogSectionError :state="state" />
    <div v-if="pending" class="flex flex-col gap-1.5" aria-hidden="true">
      <Skeleton v-for="line in expected" :key="line" class="h-14 w-full rounded-lg" />
    </div>
    <ul
      v-else-if="gachas.length > 0"
      class="flex flex-col gap-1.5 lg:min-h-[calc(var(--kept-lines)*3.875rem-0.375rem)]"
      :style="{ '--kept-lines': keptLines }"
    >
      <li v-for="gacha in visibleGachas" :key="gacha.id">
        <RouterLink
          :to="{ name: 'gachas.detail', params: { gachaId: gacha.id } }"
          class="flex items-center gap-2.5 rounded-lg border bg-background/70 p-1.5 pr-2 outline-none transition-colors hover:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-accent/30"
        >
          <div class="relative aspect-[488/208] w-24 shrink-0 overflow-hidden rounded-md bg-muted">
            <SekaiAssetImage :sources="imageSources(gacha)" :alt="gacha.name" fit="contain" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium">{{ gacha.name }}</p>
            <div class="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-muted-foreground">
              <span class="tabular-nums">{{ period(gacha) }}</span>
              <Badge v-if="typeLabel(gacha)" variant="muted" size="sm">{{ typeLabel(gacha) }}</Badge>
            </div>
          </div>
          <LucideChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </RouterLink>
      </li>
      <li v-if="folded || expanded">
        <button
          type="button"
          class="flex min-h-14 w-full items-center justify-center rounded-lg border border-dashed px-3 text-xs text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          {{ expanded ? t("eventCatalog.gachas.showLess") : t("eventCatalog.gachas.showMore", { count: gachas.length - visibleGachas.length }) }}
        </button>
      </li>
    </ul>
  </div>
</template>
