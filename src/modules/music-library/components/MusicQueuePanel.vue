<script setup lang="ts">
/**
 * The queue behind the player bar: every song lined up, the current one
 * marked. A row plays its song; the grip reorders (drag, or the arrow keys
 * while it has focus); repeat and shuffle sit in the header.
 */
import { computed, onMounted, useTemplateRef, watch } from "vue"
import { useI18n } from "vue-i18n"
import { AudioLines, GripVertical, ListPlus, Repeat, Repeat1, Shuffle, X } from "lucide-vue-next"
import MusicJacket from "@/modules/music-library/components/MusicJacket.vue"
import { useGlobalMusicPlayer } from "@/modules/music-library/composables/useGlobalMusicPlayer"
import { useMusicQueue } from "@/modules/music-library/composables/useMusicQueue"
import { usePlaylistLoginGate, usePlaylists } from "@/modules/music-library/composables/usePlaylists"
import { useRowReorder } from "@/modules/music-library/composables/useRowReorder"
import { useSongLookup } from "@/modules/music-library/composables/useSongLookup"
import { queueItemKey, type QueueItem } from "@/modules/music-library/player/play-queue"

/** Every row is this tall (`h-13`): see useRowReorder. */
const ROW_HEIGHT = 52

const { t } = useI18n()
const player = useGlobalMusicPlayer()
const queue = useMusicQueue()

const items = queue.items
const mixedRegions = computed(() => new Set(items.value.map((item) => item.region)).size > 1)

// Titles and jackets come from each server's song index, fetched when the
// panel opens (a music page of that server usually has it in memory).
const songs = useSongLookup()
watch(() => [...new Set(items.value.map((item) => item.region))], (regions) => songs.ensure(regions), { immediate: true })

type QueueRow = {
  key: string
  item: QueueItem
  title: string
  jacketUrl: string | null
  current: boolean
}

const rows = computed<QueueRow[]>(() => items.value.map((item, index) => {
  const current = index === queue.index.value
  const loaded = current && player.state.track?.musicId === item.musicId && player.state.track.region === item.region
    ? player.state.track
    : null
  return {
    key: queueItemKey(item),
    item,
    title: loaded?.title ?? songs.titleOf(item.region, item.musicId),
    jacketUrl: loaded?.jacketUrl ?? songs.jacketOf(item.region, item.musicId),
    current,
  }
}))

const playlists = usePlaylists()
const signedIn = usePlaylistLoginGate()

async function saveAsPlaylist() {
  if (await signedIn()) playlists.requestAdd(items.value)
}

const repeatLabel = computed(() => t(`musicPlayer.queue.repeat.${queue.repeat.value}`))

const listEl = useTemplateRef<HTMLElement>("list")
const { drag, handleGripDown, handleGripMove, handleGripUp, handleGripCancel, handleGripKey, rowShift } = useRowReorder({
  list: listEl,
  rowHeight: ROW_HEIGHT,
  count: () => items.value.length,
  keyOf: (index) => rows.value[index].key,
  move: (from, to) => queue.move(from, to),
})

onMounted(() => {
  listEl.value?.querySelector<HTMLElement>("[aria-current='true']")?.scrollIntoView({ block: "center" })
})

const headerButtonClass = "inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 pointer-coarse:size-10"
</script>

<template>
  <div data-testid="music-queue-panel">
    <div class="flex items-center gap-1 py-1 pr-1.5 pl-3.5">
      <p class="min-w-0 flex-1 truncate text-xs tabular-nums text-muted-foreground">
        {{ t("musicPlayer.queue.count", { count: items.length }) }}
      </p>
      <button
        type="button"
        :class="headerButtonClass"
        :aria-label="t('musicPlaylists.saveQueue')"
        :title="t('musicPlaylists.saveQueue')"
        data-testid="music-queue-save"
        @click="saveAsPlaylist"
      >
        <ListPlus class="size-4" />
      </button>
      <button
        type="button"
        :class="[headerButtonClass, queue.repeat.value !== 'off' ? 'text-primary hover:text-primary' : '']"
        :aria-label="repeatLabel"
        :title="repeatLabel"
        data-testid="music-queue-repeat"
        :data-repeat="queue.repeat.value"
        @click="queue.cycleRepeat()"
      >
        <Repeat1 v-if="queue.repeat.value === 'one'" class="size-4" />
        <Repeat v-else class="size-4" />
      </button>
      <button
        type="button"
        :class="[headerButtonClass, 'disabled:pointer-events-none disabled:opacity-40']"
        :disabled="items.length - queue.index.value < 3"
        :aria-label="t('musicPlayer.queue.shuffle')"
        :title="t('musicPlayer.queue.shuffle')"
        data-testid="music-queue-shuffle"
        @click="queue.shuffle()"
      >
        <Shuffle class="size-4" />
      </button>
    </div>

    <ul
      ref="list"
      class="max-h-[min(56vh,24rem)] overflow-y-auto overscroll-contain px-1.5 pb-1.5"
      data-testid="music-queue-list"
    >
      <li
        v-for="(row, index) in rows"
        :key="row.key"
        :class="[
          'relative flex h-13 items-center gap-1 rounded-md pr-1 [contain-intrinsic-size:auto_52px] [content-visibility:auto]',
          row.current ? 'bg-primary/5' : '',
          drag?.from === index ? 'z-10 bg-popover ring-1 ring-inset ring-border' : drag ? 'transition-transform motion-reduce:transition-none' : '',
        ]"
        :style="{ transform: rowShift(index) }"
        :aria-current="row.current ? 'true' : undefined"
        :data-reorder-key="row.key"
      >
        <button
          type="button"
          class="flex h-full shrink-0 cursor-grab touch-none items-center rounded-md px-1 text-muted-foreground/60 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing pointer-coarse:px-2"
          :aria-label="t('musicPlayer.queue.move', { title: row.title })"
          data-reorder-grip
          @pointerdown="handleGripDown($event, index)"
          @pointermove="handleGripMove"
          @pointerup="handleGripUp"
          @pointercancel="handleGripCancel"
          @keydown="handleGripKey($event, index)"
        >
          <GripVertical class="size-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          class="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-md px-1 text-left outline-none hover:bg-accent focus-visible:bg-accent"
          :data-music-id="row.item.musicId"
          @click="queue.jumpTo(index)"
        >
          <span class="relative shrink-0">
            <MusicJacket :url="row.jacketUrl" alt="" class="size-10 rounded" />
            <span
              v-if="row.current"
              class="absolute inset-0 flex items-center justify-center rounded bg-black/45 text-white"
            >
              <AudioLines class="size-4.5" :class="player.playing.value ? 'animate-pulse motion-reduce:animate-none' : ''" aria-hidden="true" />
            </span>
          </span>
          <span class="min-w-0 flex-1">
            <span :class="['block truncate text-sm', row.current ? 'font-semibold text-primary' : 'font-medium']">{{ row.title }}</span>
            <span v-if="mixedRegions" class="block text-xs uppercase text-muted-foreground">{{ row.item.region }}</span>
          </span>
        </button>
        <button
          type="button"
          class="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 pointer-coarse:size-10"
          :aria-label="t('musicPlayer.queue.remove', { title: row.title })"
          :title="t('musicPlayer.queue.removeShort')"
          data-testid="music-queue-remove"
          @click="queue.remove(index)"
        >
          <X class="size-4" />
        </button>
      </li>
    </ul>
  </div>
</template>
