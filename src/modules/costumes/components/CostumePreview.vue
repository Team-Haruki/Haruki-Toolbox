<script setup lang="ts">
import { computed, useTemplateRef } from "vue"
import { useI18n } from "vue-i18n"
import { LucideUndo2, LucideZoomIn, LucideZoomOut } from "lucide-vue-next"
import { Button } from "@/components/ui/button"
import type { SekaiRegion } from "@/types"
import { useCostumeRoleData } from "../composables/useCostumeRoleData"
import { dressCostume } from "../lib/costume-outfit"
import CostumeViewer, { type CostumeViewerRecipe } from "./CostumeViewer.vue"

/**
 * One costume on its character, for a page about something else: the character's stock parts fill the slots the
 * costume leaves open. Mount it on demand, it loads the 3D engine.
 */
const props = defineProps<{
  region: SekaiRegion
  characterId: number
  unit: string
  bodyCostume3dId: number | null
  headCostume3dId: number | null
  hairCostume3dId: number | null
}>()

/** The whole character: the page's scroll keeps the wheel, so the view has to start on the full outfit. */
const WHOLE_CHARACTER_ZOOM = 0.5

const { t } = useI18n()
const viewer = useTemplateRef<InstanceType<typeof CostumeViewer>>("viewer")
const { data, loading, error, reload } = useCostumeRoleData(
  computed(() => props.region),
  computed(() => props.characterId),
  computed(() => props.unit),
)

const recipe = computed<CostumeViewerRecipe | null>(() => {
  const parts = data.value != null
    ? dressCostume({ body: props.bodyCostume3dId, head: props.headCostume3dId, hair: props.hairCostume3dId }, data.value)
    : null
  return parts != null
    ? {
        characterId: props.characterId,
        unit: props.unit,
        bodyCostume3dId: parts.body,
        headCostume3dId: parts.head,
        hairCostume3dId: parts.hair,
      }
    : null
})

function reloadFailedList() {
  if (error.value != null) {
    void reload()
  }
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <CostumeViewer
      ref="viewer"
      :region="region"
      :recipe="recipe"
      :pending="loading"
      :error="error"
      :wheel-zoom="false"
      :start-zoom="WHOLE_CHARACTER_ZOOM"
      @retry="reloadFailedList"
    />
    <div class="flex flex-wrap items-center justify-center gap-1.5">
      <Button variant="outline" size="sm" :title="t('costumes.dressup.zoomIn')" @click="viewer?.zoomBy(1.25)">
        <LucideZoomIn class="size-4" />
        <span class="sr-only">{{ t("costumes.dressup.zoomIn") }}</span>
      </Button>
      <Button variant="outline" size="sm" :title="t('costumes.dressup.zoomOut')" @click="viewer?.zoomBy(1 / 1.25)">
        <LucideZoomOut class="size-4" />
        <span class="sr-only">{{ t("costumes.dressup.zoomOut") }}</span>
      </Button>
      <Button variant="outline" size="sm" @click="viewer?.resetView()">
        <LucideUndo2 class="size-4" /> {{ t("costumes.dressup.resetView") }}
      </Button>
    </div>
  </div>
</template>
