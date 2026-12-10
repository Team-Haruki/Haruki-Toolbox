<script setup lang="ts">
/**
 * A song's lyrics. With `synced` the lines follow the site-wide player: the
 * one being sung is lit and kept in the middle, and a line seeks to itself.
 * Without it (the song is not the one loaded) they are plain text.
 */
import { computed, nextTick, onMounted, useTemplateRef, watch } from "vue"
import { useI18n } from "vue-i18n"
import { Languages } from "lucide-vue-next"
import { useCatalogViewPreference } from "@/composables/useCatalogViewPreference"
import { useSettingsStore } from "@/shared/stores/settings"
import { useGlobalMusicPlayer } from "@/modules/music-library/composables/useGlobalMusicPlayer"
import { findLyricPosition, lyricSourceLabel, type LyricLine, type SongLyrics } from "@/modules/music-library/lib/lyrics"

const props = defineProps<{
  lyrics: SongLyrics
  synced: boolean
}>()

/** After the reader scrolls by hand, the view leaves them alone this long. */
const SCROLL_HOLD_MS = 4000
const LYRICS_PROJECT_URL = "https://github.com/watagashi-uni/sekai-lyrics"

const { t, locale } = useI18n()
const settingsStore = useSettingsStore()
const player = useGlobalMusicPlayer()

// The translation is Simplified Chinese: on by default for Chinese readers.
const showTranslation = useCatalogViewPreference<boolean>("music", "lyricsTranslation", () => locale.value.startsWith("zh"))

const position = computed(() => (
  props.synced ? findLyricPosition(props.lyrics.lines, player.state.mediaTime) : { current: -1, active: [] }
))
const activeLines = computed(() => new Set(position.value.active))

const scroller = useTemplateRef<HTMLElement>("scroller")
let scrolledByHandAt = 0

function centerOn(index: number, smooth: boolean) {
  const container = scroller.value
  const line = container?.querySelector<HTMLElement>(`[data-line="${index}"]`)
  if (!container || !line) return
  const reduced = settingsStore.reducedVisualEffects
    || globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches
  container.scrollTo({
    top: line.offsetTop - (container.clientHeight - line.offsetHeight) / 2,
    behavior: smooth && !reduced ? "smooth" : "auto",
  })
}

watch(() => position.value.current, (index) => {
  if (index < 0 || Date.now() - scrolledByHandAt < SCROLL_HOLD_MS) return
  void nextTick(() => centerOn(index, true))
})

// Another song, or the translation folding in or out, moves every line.
watch(() => [props.lyrics, showTranslation.value], () => {
  void nextTick(() => {
    if (position.value.current >= 0) centerOn(position.value.current, false)
    else scroller.value?.scrollTo({ top: 0 })
  })
})

onMounted(() => {
  if (position.value.current >= 0) centerOn(position.value.current, false)
})

function seekTo(line: LyricLine) {
  scrolledByHandAt = 0
  player.seek(line.start - (player.state.track?.fillerSec ?? 0))
}
</script>

<template>
  <div class="relative flex min-h-0 flex-col" data-testid="music-lyrics">
    <button
      v-if="lyrics.hasTranslation"
      type="button"
      :class="[
        'absolute top-1.5 right-2 z-10 inline-flex size-8 items-center justify-center rounded-full outline-none transition-colors hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 pointer-coarse:size-10',
        showTranslation ? 'text-primary' : 'text-muted-foreground',
      ]"
      :aria-label="t('musicPlayer.lyrics.translation')"
      :title="t('musicPlayer.lyrics.translation')"
      :aria-pressed="showTranslation"
      data-testid="music-lyrics-translation"
      @click="showTranslation = !showTranslation"
    >
      <Languages class="size-4" />
    </button>

    <div
      ref="scroller"
      class="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5"
      @wheel.passive="scrolledByHandAt = Date.now()"
      @touchmove.passive="scrolledByHandAt = Date.now()"
    >
      <ol class="flex flex-col gap-3.5 pr-8">
        <li
          v-for="(line, index) in lyrics.lines"
          :key="index"
          :data-line="index"
          :data-active="activeLines.has(index) ? 'true' : undefined"
        >
          <component
            :is="synced ? 'button' : 'div'"
            :type="synced ? 'button' : undefined"
            :class="[
              'block w-full rounded text-left outline-none [overflow-wrap:anywhere] motion-safe:transition-colors',
              synced ? 'cursor-pointer hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50' : '',
              !synced ? 'text-foreground' : activeLines.has(index) ? 'text-primary' : 'text-muted-foreground',
            ]"
            @click="synced ? seekTo(line) : undefined"
          >
            <span lang="ja" :class="['block text-[15px] leading-snug', activeLines.has(index) ? 'font-semibold' : 'font-medium']">{{ line.text }}</span>
            <span
              v-if="showTranslation && line.translation"
              lang="zh-CN"
              :class="['mt-0.5 block text-xs leading-snug', synced && !activeLines.has(index) ? 'opacity-80' : !synced ? 'text-muted-foreground' : '']"
            >{{ line.translation }}</span>
          </component>
        </li>
      </ol>

      <p class="mt-6 flex flex-wrap gap-x-3 gap-y-1 text-[11px] leading-relaxed text-muted-foreground">
        <span v-if="lyrics.translator">{{ t("musicPlayer.lyrics.credit.translation", { name: lyrics.translator }) }}</span>
        <span v-for="source in lyrics.sources" :key="source.url">
          <a :href="source.url" target="_blank" rel="noopener noreferrer" class="underline underline-offset-2 hover:text-foreground">{{ lyricSourceLabel(source.url) }}</a>
          <template v-if="source.license">
            (<a v-if="source.licenseUrl" :href="source.licenseUrl" target="_blank" rel="noopener noreferrer" class="underline underline-offset-2 hover:text-foreground">{{ source.license }}</a><template v-else>{{ source.license }}</template>)
          </template>
        </span>
        <a :href="LYRICS_PROJECT_URL" target="_blank" rel="noopener noreferrer" class="underline underline-offset-2 hover:text-foreground">sekai-lyrics</a>
      </p>
    </div>
  </div>
</template>
