<script setup lang="ts">
import { computed } from "vue"
import { useI18n } from "vue-i18n"
import type { SekaiRegion } from "@/types"
import { Progress } from "@/components/ui/progress"
import { useSekaiDataStore } from "@/shared/stores/sekai-data"

/**
 * The region's master download, for pages sitting on a skeleton: "downloading
 * game data… 42 %". It comes and goes with the worker's work, so a page puts
 * its skeleton in the slot: the box then lies over that instead of pushing it
 * down. Without one it is a block of its own, or nothing.
 */
const props = defineProps<{
  region: SekaiRegion
}>()

const { t } = useI18n()
const sekaiDataStore = useSekaiDataStore()

const state = computed(() => sekaiDataStore.regionStates[props.region])
const visible = computed(() => state.value?.refreshing === true)
const progress = computed(() => Math.max(0, Math.min(100, Math.round(state.value?.progress ?? 0))))
</script>

<template>
  <div v-if="$slots.default || visible" :class="$slots.default && 'relative'">
    <div
      v-if="visible"
      :class="[
        'grid gap-2 rounded-md border p-3',
        $slots.default ? 'absolute inset-x-0 top-4 z-10 mx-auto w-64 max-w-[calc(100%-2rem)] bg-background shadow-md' : 'bg-muted/20',
      ]"
      role="status"
      aria-live="polite"
      data-slot="catalog-download-progress"
    >
      <p class="text-xs text-muted-foreground tabular-nums">
        {{ t("catalog.results.downloading", { progress }) }}
      </p>
      <Progress :model-value="progress" />
    </div>
    <slot />
  </div>
</template>
