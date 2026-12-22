<script setup lang="ts">
import { useI18n } from "vue-i18n"
import { resolveSekaiDifficultyLabel } from "@/shared/sekai/labels"
import { resolveMusicDifficultyChipClass } from "@/modules/music-library/lib/music-difficulties"
import { musicLevelLabel } from "@/modules/music-library/lib/music-level"
import type { MusicDifficultyPill } from "@/modules/music-library/lib/music-view"

/** Tinted level pills (EASY green … APPEND pink) in canonical difficulty order. */
withDefaults(defineProps<{
  pills: readonly MusicDifficultyPill[]
  /** Show the difficulty name next to the level (detail table); tiles show the level only. */
  showLabel?: boolean
}>(), {
  showLabel: false,
})

const { t, te } = useI18n()
</script>

<template>
  <!-- Six chips fit the catalog's 188px row even with both MASTER and APPEND pluses. -->
  <div class="flex flex-wrap gap-1 max-sm:gap-0.5 @max-[8.5rem]/music-tile:gap-px" data-slot="music-difficulty-pills">
    <span
      v-for="pill in pills"
      :key="pill.difficulty"
      :class="[
        resolveMusicDifficultyChipClass(pill.difficulty),
        'min-w-7 gap-1 px-0.5 py-1 max-sm:min-w-5 max-sm:px-px',
        '@max-[8.5rem]/music-tile:min-w-4 @max-[8.5rem]/music-tile:text-[11px]',
      ]"
      :title="resolveSekaiDifficultyLabel({ t, te }, pill.difficulty)"
    >
      <span v-if="showLabel">{{ resolveSekaiDifficultyLabel({ t, te }, pill.difficulty) }}</span>
      {{ musicLevelLabel(pill) ?? "-" }}
    </span>
  </div>
</template>
