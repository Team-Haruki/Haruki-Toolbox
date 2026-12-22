<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch } from "vue"
import { useI18n } from "vue-i18n"
import { LucideArrowUpRight, LucideShirt } from "lucide-vue-next"
import type { SekaiRegion } from "@/types"
import type { SekaiAssetEndpointPreference } from "@/shared/sekai/types"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import CatalogDetailSection from "@/shared/components/catalog/CatalogDetailSection.vue"
import ErrorBoundary from "@/shared/components/ErrorBoundary.vue"
import SekaiAssetImage from "@/shared/components/SekaiAssetImage.vue"
import { resolveCostumeThumbnailUrl } from "@/shared/sekai/data-sources"
import { useCardCostumes } from "@/modules/cards/composables/useCardCostumes"
import type { CardCostumeColor, CardCostumeGroup } from "@/modules/cards/lib/card-detail"

/**
 * Costume groups unlocked by the card, one thumbnail per color, with an
 * inline 3D preview of the clicked color. Hidden when the card unlocks nothing.
 */
const props = defineProps<{
  region: SekaiRegion
  assetEndpoint: SekaiAssetEndpointPreference
  cardId: number | null
  characterId: number | null
  unit: string | null
}>()

// The 3D engine and the character's part list load with the first preview.
const CostumePreview = defineAsyncComponent(() => import("@/modules/costumes/components/CostumePreview.vue"))

const { t } = useI18n()

const region = computed(() => props.region)
const cardId = computed(() => props.cardId)

const { groups, state } = useCardCostumes(region, cardId)

function groupName(group: CardCostumeGroup): string {
  if (group.name) {
    return group.name
  }
  // A slot label reads better than a raw group id.
  const slot = group.colors[0]?.slot
  return slot ? t(`cards.detail.costumeSlot.${slot}`) : `#${group.costume3dGroupId}`
}

// Regional mirrors miss some costume thumbnails; the jp mirror is the fallback.
function thumbnailSources(color: CardCostumeColor): (string | null)[] {
  return [
    resolveCostumeThumbnailUrl(props.region, color.assetbundleName, props.assetEndpoint),
    props.region === "jp" ? null : resolveCostumeThumbnailUrl("jp", color.assetbundleName, props.assetEndpoint),
  ]
}

const selectedCostume3dId = ref<number | null>(null)

watch([cardId, region], () => {
  selectedCostume3dId.value = null
})

const selectedColor = computed(() => {
  if (selectedCostume3dId.value == null) {
    return null
  }
  for (const group of groups.value) {
    const color = group.colors.find((candidate) => candidate.costume3dId === selectedCostume3dId.value)
    if (color) {
      return color
    }
  }
  return null
})

const dressupRoute = computed(() => {
  if (props.characterId == null) {
    return null
  }
  const query: Record<string, string> = { characterId: String(props.characterId) }
  const selected = selectedColor.value
  if (selected?.bodyCostume3dId != null) {
    query.body = String(selected.bodyCostume3dId)
  }
  if (selected?.headCostume3dId != null) {
    query.head = String(selected.headCostume3dId)
  }
  if (selected?.hairCostume3dId != null) {
    query.hair = String(selected.hairCostume3dId)
  }
  return { name: "costumes.dressup", query }
})

function togglePreview(costume3dId: number) {
  selectedCostume3dId.value = selectedCostume3dId.value === costume3dId ? null : costume3dId
}
</script>

<template>
  <CatalogDetailSection
    v-if="state.loading.value || state.error.value != null || groups.length > 0"
    :title="t('cards.detail.costumes')"
    :icon="LucideShirt"
    :state="state"
    content-class="flex flex-col gap-4"
  >
    <template #action>
      <Button v-if="dressupRoute" as-child variant="ghost" size="sm" class="h-7 gap-1 text-xs font-normal text-muted-foreground">
        <RouterLink :to="dressupRoute">
          {{ t("cards.detail.costumeDressup") }}
          <LucideArrowUpRight class="size-3.5" />
        </RouterLink>
      </Button>
    </template>

    <template #skeleton>
      <div class="flex gap-3">
        <Skeleton v-for="index in 4" :key="index" class="size-20 rounded-md" />
      </div>
    </template>

    <!-- Two groups to a line on wide screens: one group rarely fills half the card. -->
    <div class="grid gap-x-8 gap-y-4 lg:grid-cols-2">
    <div v-for="group in groups" :key="group.costume3dGroupId" class="flex min-w-0 flex-col gap-2">
      <p class="text-sm font-medium">{{ groupName(group) }}</p>
      <div class="flex flex-wrap gap-3">
        <figure v-for="color in group.colors" :key="color.costume3dId" class="flex w-20 flex-col gap-1">
          <button
            type="button"
            :class="[
              'relative block aspect-square w-full overflow-hidden rounded-md border bg-muted/20 transition-shadow',
              selectedCostume3dId === color.costume3dId ? 'ring-2 ring-primary' : 'hover:ring-1 hover:ring-border',
            ]"
            :aria-pressed="selectedCostume3dId === color.costume3dId"
            :title="t('cards.detail.costumePreviewHint')"
            @click="togglePreview(color.costume3dId)"
          >
            <SekaiAssetImage
              :sources="thumbnailSources(color)"
              :alt="color.colorName || groupName(group)"
              fit="contain"
              placeholder-class="bg-transparent"
            />
          </button>
          <figcaption
            v-if="color.colorName"
            class="truncate text-center text-[11px] text-muted-foreground"
            :title="color.colorName"
          >
            {{ color.colorName }}
          </figcaption>
        </figure>
      </div>
    </div>
    </div>

    <ErrorBoundary v-if="selectedColor && characterId != null && unit != null" name="costume preview" fallback="bar">
      <CostumePreview
        class="mx-auto w-full max-w-xl"
        :region="region"
        :character-id="characterId"
        :unit="unit"
        :body-costume3d-id="selectedColor.bodyCostume3dId"
        :head-costume3d-id="selectedColor.headCostume3dId"
        :hair-costume3d-id="selectedColor.hairCostume3dId"
      />
    </ErrorBoundary>
  </CatalogDetailSection>
</template>
