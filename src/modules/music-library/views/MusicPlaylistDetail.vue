<script setup lang="ts">
/**
 * One playlist: play it, reorder it (the grip, or the arrow keys on it),
 * take songs out, rename or delete it. A song is shown and played from the
 * viewer's server when that server has it, else from the server it was
 * added on.
 */
import { computed, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from "vue"
import { useI18n } from "vue-i18n"
import { RouterLink, useRouter } from "vue-router"
import { toast } from "vue-sonner"
import { AudioLines, GripVertical, ListEnd, MoreHorizontal, Pencil, Play, Shuffle, Trash2, X } from "lucide-vue-next"
import type { SekaiRegion } from "@/types"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import ConfirmDialog from "@/shared/components/ConfirmDialog.vue"
import EmptyState from "@/shared/components/EmptyState.vue"
import LoadErrorState from "@/shared/components/LoadErrorState.vue"
import PageHeader from "@/shared/components/PageHeader.vue"
import { describeError, isNotFoundError } from "@/lib/error-utils"
import { useEffectiveCatalogRegion } from "@/shared/sekai/catalog-region"
import { getPlaylist, reorderPlaylist } from "@/modules/music-library/api/playlists"
import MusicJacket from "@/modules/music-library/components/MusicJacket.vue"
import MusicPlaylistNameDialog from "@/modules/music-library/components/MusicPlaylistNameDialog.vue"
import { useGlobalMusicPlayer } from "@/modules/music-library/composables/useGlobalMusicPlayer"
import { useMusicQueue } from "@/modules/music-library/composables/useMusicQueue"
import { loadMusicsIndex } from "@/modules/music-library/composables/useMusicsIndex"
import { reportPlaylistError, usePlaylists } from "@/modules/music-library/composables/usePlaylists"
import { useRowReorder } from "@/modules/music-library/composables/useRowReorder"
import { useSongLookup } from "@/modules/music-library/composables/useSongLookup"
import { playlistItemsToQueue, type PlaylistDetail, type PlaylistItem } from "@/modules/music-library/lib/playlists"
import { shuffleQueueItems, type QueueItem } from "@/modules/music-library/player/play-queue"

const props = defineProps<{
  playlistId: string
}>()

/** Every row is this tall (`h-14`): see useRowReorder. */
const ROW_HEIGHT = 56

const { t } = useI18n()
const router = useRouter()
const player = useGlobalMusicPlayer()
const queue = useMusicQueue()
const playlists = usePlaylists()
const { region: viewerRegion } = useEffectiveCatalogRegion()

const detail = shallowRef<PlaylistDetail | null>(null)
const status = ref<"loading" | "ready" | "missing" | "error">("loading")
const failure = shallowRef<unknown>(null)

let token = 0
async function load() {
  const userId = playlists.userId()
  if (!userId) return
  const current = ++token
  const readAt = playlists.favoritesReadMark()
  if (!detail.value) status.value = "loading"
  try {
    const loaded = await getPlaylist(userId, props.playlistId)
    if (current !== token || playlists.userId() !== userId) return
    detail.value = loaded
    status.value = "ready"
    playlists.noteDetail(loaded, readAt)
  } catch (error) {
    if (current !== token) return
    failure.value = error
    status.value = isNotFoundError(error) ? "missing" : "error"
  }
}

// An answer that arrives after the page is gone is nobody's any more.
onBeforeUnmount(() => {
  token += 1
})

watch(() => [props.playlistId, playlists.signedIn.value], () => {
  detail.value = null
  void load()
}, { immediate: true })

const isFavorites = computed(() => detail.value?.kind === "favorites")
const name = computed(() => (
  !detail.value ? t("musicPlaylists.title") : isFavorites.value ? t("musicPlaylists.favorites") : detail.value.name
))

// --- Songs ---------------------------------------------------------------------

const songs = useSongLookup()
watch(
  () => [viewerRegion.value, ...(detail.value?.items.map((item) => item.region) ?? [])],
  (regions) => songs.ensure(new Set(regions)),
  { immediate: true },
)

type Row = { item: PlaylistItem; region: SekaiRegion; title: string; jacketUrl: string | null; current: boolean }

const rows = computed<Row[]>(() => (detail.value?.items ?? []).map((item) => {
  const region = songs.has(viewerRegion.value, item.musicId) ? viewerRegion.value : item.region
  return {
    item,
    region,
    title: songs.titleOf(region, item.musicId),
    jacketUrl: songs.jacketOf(region, item.musicId),
    current: player.state.track?.musicId === item.musicId,
  }
}))
// A song the viewer's server lacks says which server it comes from.
const showRegion = (row: Row) => songs.ready(viewerRegion.value) && row.region !== viewerRegion.value

/** The playlist as queue items; waits for the viewer's song list so each song lands on the right server. */
async function queueItems(): Promise<QueueItem[]> {
  const items = detail.value?.items ?? []
  const region = viewerRegion.value
  const index = await loadMusicsIndex(region).catch(() => null)
  return playlistItemsToQueue(items, region, (musicId) => index?.byId.has(musicId) ?? false)
}

async function playFrom(index: number) {
  const items = await queueItems()
  if (items.length > 0) queue.playAll(items, index)
}

async function playShuffled() {
  const items = shuffleQueueItems(await queueItems())
  if (items.length > 0) queue.playAll(items, 0)
}

async function addToQueue() {
  const items = await queueItems()
  if (items.length === 0) return
  queue.enqueue(items)
  toast.success(t("musicPlayer.queue.added"))
}

// --- Changes -------------------------------------------------------------------

// One write at a time, in the order they were made: each carries the
// revision the one before it returned.
let writes: Promise<void> = Promise.resolve()
let orderDirty = false

/** Runs after every write before it; settles with what `run` does. */
function serialized(run: (current: PlaylistDetail, userId: string) => Promise<void>): Promise<void> {
  const result = writes.then(async () => {
    const current = detail.value
    const userId = playlists.userId()
    if (current && userId) await run(current, userId)
  })
  writes = result.catch(() => undefined)
  return result
}

function write(run: (current: PlaylistDetail, userId: string) => Promise<void>) {
  void serialized(async (current, userId) => {
    try {
      await run(current, userId)
    } catch (error) {
      reportPlaylistError(error)
      // Whatever the server has is the truth again.
      orderDirty = false
      await load()
    }
  })
}

function move(from: number, to: number) {
  const current = detail.value
  if (!current || from === to) return
  const items = current.items.slice()
  const [moved] = items.splice(from, 1)
  items.splice(to, 0, moved)
  detail.value = { ...current, items }
  if (orderDirty) return
  orderDirty = true
  write(async (latest, userId) => {
    // Several moves made while a write was in flight are saved as one.
    orderDirty = false
    const saved = await reorderPlaylist(userId, latest.id, latest.revision, latest.items.map((item) => item.musicId))
    const now = detail.value
    if (now) detail.value = { ...now, revision: saved.revision, updatedAt: saved.updatedAt }
    playlists.noteSummary(saved)
  })
}

function removeSong(row: Row) {
  const current = detail.value
  if (!current) return
  const without = (items: PlaylistItem[]) => items.filter((item) => item.musicId !== row.item.musicId)
  const items = without(current.items)
  detail.value = { ...current, items, itemCount: items.length }
  write(async (latest) => {
    const summary = await playlists.removeItem(latest.id, row.item.musicId)
    const now = detail.value
    if (!now) return
    // Taken out again here: an earlier write that failed reloads the list, this song included.
    const left = without(now.items)
    detail.value = { ...now, items: left, itemCount: left.length, revision: summary.revision, coverItems: summary.coverItems, updatedAt: summary.updatedAt }
  })
}

const listEl = useTemplateRef<HTMLElement>("list")
const { drag, handleGripDown, handleGripMove, handleGripUp, handleGripCancel, handleGripKey, rowShift } = useRowReorder({
  list: listEl,
  rowHeight: ROW_HEIGHT,
  count: () => rows.value.length,
  keyOf: (index) => String(rows.value[index].item.musicId),
  move,
})

// --- Rename and delete -----------------------------------------------------------

const renaming = ref(false)
const deleting = ref(false)

/** In line with the other writes, so the revision it returns is not overtaken; the dialog waits on it. */
function rename(next: string): Promise<void> {
  return serialized(async (current) => {
    const summary = await playlists.rename(current.id, next)
    const now = detail.value
    if (now) detail.value = { ...now, name: summary.name, revision: summary.revision, updatedAt: summary.updatedAt }
  })
}

async function remove() {
  const current = detail.value
  if (!current) return
  await playlists.remove(current.id)
  void router.replace({ name: "musicLibrary.playlists" })
}
</script>

<template>
  <div class="mx-auto flex w-full min-w-0 max-w-4xl flex-1 flex-col gap-4 py-4">
    <PageHeader
      :title="name"
      :description="detail ? t('musicPlaylists.songCount', { count: detail.items.length }) : null"
      :back="{ name: 'musicLibrary.playlists' }"
      :back-label="t('musicPlaylists.title')"
    >
      <template v-if="detail" #actions>
        <div class="flex flex-wrap items-center gap-2">
          <Button :disabled="rows.length === 0" data-testid="music-playlist-play" @click="playFrom(0)">
            <Play aria-hidden="true" />
            {{ t("musicPlayer.playAll") }}
          </Button>
          <Button variant="outline" :disabled="rows.length < 2" data-testid="music-playlist-shuffle" @click="playShuffled">
            <Shuffle aria-hidden="true" />
            {{ t("musicPlaylists.detail.shuffle") }}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger as-child>
              <Button variant="outline" size="icon" :aria-label="t('musicPlaylists.detail.more')" data-testid="music-playlist-more">
                <MoreHorizontal aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem :disabled="rows.length === 0" @select="addToQueue">
                <ListEnd aria-hidden="true" />
                {{ t("musicPlayer.queue.add") }}
              </DropdownMenuItem>
              <template v-if="!isFavorites">
                <DropdownMenuItem data-testid="music-playlist-rename" @select="renaming = true">
                  <Pencil aria-hidden="true" />
                  {{ t("musicPlaylists.rename") }}
                </DropdownMenuItem>
                <DropdownMenuItem variant="destructive" data-testid="music-playlist-delete" @select="deleting = true">
                  <Trash2 aria-hidden="true" />
                  {{ t("musicPlaylists.delete") }}
                </DropdownMenuItem>
              </template>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </template>
    </PageHeader>

    <div v-if="status === 'loading'" class="flex flex-col gap-2" aria-busy="true">
      <Skeleton v-for="n in 6" :key="n" class="h-12 w-full" />
    </div>
    <EmptyState v-else-if="status === 'missing'" :title="t('musicPlaylists.detail.notFound')">
      <template #action>
        <Button as-child variant="outline" size="sm">
          <RouterLink :to="{ name: 'musicLibrary.playlists' }">{{ t("musicPlaylists.title") }}</RouterLink>
        </Button>
      </template>
    </EmptyState>
    <LoadErrorState
      v-else-if="status === 'error'"
      :description="describeError(failure).message"
      :detail="describeError(failure).detail"
      @retry="load"
    />
    <EmptyState v-else-if="rows.length === 0" :title="t('musicPlaylists.detail.empty')">
      <template #action>
        <Button as-child variant="outline" size="sm">
          <RouterLink :to="{ name: 'musicLibrary.list' }">{{ t("route.musicLibrary.list") }}</RouterLink>
        </Button>
      </template>
    </EmptyState>

    <ul v-else ref="list" class="flex flex-col" data-testid="music-playlist-items">
      <li
        v-for="(row, index) in rows"
        :key="row.item.musicId"
        :class="[
          'relative flex h-14 items-center gap-1 rounded-md pr-1 [contain-intrinsic-size:auto_56px] [content-visibility:auto]',
          row.current ? 'bg-primary/5' : '',
          drag?.from === index ? 'z-10 bg-card ring-1 ring-inset ring-border' : drag ? 'transition-transform motion-reduce:transition-none' : '',
        ]"
        :style="{ transform: rowShift(index) }"
        :data-reorder-key="row.item.musicId"
      >
        <button
          type="button"
          class="flex h-full shrink-0 cursor-grab touch-none items-center rounded-md px-1.5 text-muted-foreground/60 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 active:cursor-grabbing pointer-coarse:px-2.5"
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
          class="flex h-full min-w-0 flex-1 items-center gap-3 rounded-md px-1.5 text-left outline-none hover:bg-accent focus-visible:bg-accent"
          :data-music-id="row.item.musicId"
          @click="playFrom(index)"
        >
          <span class="relative shrink-0">
            <MusicJacket :url="row.jacketUrl" alt="" class="size-10 rounded" />
            <span v-if="row.current" class="absolute inset-0 flex items-center justify-center rounded bg-black/45 text-white">
              <AudioLines class="size-4.5" :class="player.playing.value ? 'animate-pulse motion-reduce:animate-none' : ''" aria-hidden="true" />
            </span>
          </span>
          <span class="min-w-0 flex-1">
            <span :class="['block truncate text-sm', row.current ? 'font-semibold text-primary' : 'font-medium']">{{ row.title }}</span>
            <span v-if="showRegion(row)" class="block text-xs uppercase text-muted-foreground">{{ row.region }}</span>
          </span>
        </button>
        <button
          type="button"
          class="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 pointer-coarse:size-10"
          :aria-label="t('musicPlaylists.detail.remove', { title: row.title })"
          :title="t('musicPlaylists.detail.removeShort')"
          data-testid="music-playlist-item-remove"
          @click="removeSong(row)"
        >
          <X class="size-4" />
        </button>
      </li>
    </ul>

    <MusicPlaylistNameDialog
      v-if="detail"
      v-model:open="renaming"
      :title="t('musicPlaylists.rename')"
      :submit-label="t('common.save')"
      :initial-name="detail.name"
      :submit="rename"
    />
    <ConfirmDialog
      v-model:open="deleting"
      :title="t('musicPlaylists.deleteConfirm', { name })"
      :confirm-label="t('musicPlaylists.delete')"
      destructive
      :on-confirm="remove"
    />
  </div>
</template>
