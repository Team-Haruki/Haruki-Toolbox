<script setup lang="ts">
/**
 * "Add to playlist", opened by `usePlaylists().requestAdd`. For one song it
 * is a checklist: a tap puts the song in a playlist or takes it out. For
 * several songs (a whole queue) a tap adds them all and closes. Either way
 * a new playlist can be made on the spot, holding what was asked for.
 */
import { computed, ref, shallowRef, watch } from "vue"
import { useI18n } from "vue-i18n"
import { toast } from "vue-sonner"
import { Check, LoaderCircle, Plus } from "lucide-vue-next"
import { Button } from "@/components/ui/button"
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import LoadErrorState from "@/shared/components/LoadErrorState.vue"
import { describeError } from "@/lib/error-utils"
import { listPlaylists } from "@/modules/music-library/api/playlists"
import MusicPlaylistCover from "@/modules/music-library/components/MusicPlaylistCover.vue"
import MusicPlaylistNameDialog from "@/modules/music-library/components/MusicPlaylistNameDialog.vue"
import { reportPlaylistError, usePlaylists } from "@/modules/music-library/composables/usePlaylists"
import type { PlaylistItemInput, PlaylistSummary } from "@/modules/music-library/lib/playlists"

const { t } = useI18n()
const playlists = usePlaylists()

const request = playlists.addRequest
const single = computed(() => (request.value?.items.length === 1 ? request.value.items[0] : null))
const open = computed({
  get: () => request.value != null,
  set: (value) => { if (!value) request.value = null },
})

const rows = shallowRef<PlaylistSummary[]>([])
const loading = ref(false)
const failure = shallowRef<unknown>(null)
// Playlists holding the one song; a tap flips membership here first.
const containing = ref(new Set<string>())
const busy = ref(new Set<string>())
const naming = ref(false)

const nameOf = (playlist: PlaylistSummary) => (playlist.kind === "favorites" ? t("musicPlaylists.favorites") : playlist.name)

let token = 0
async function load() {
  const userId = playlists.userId()
  if (!request.value || !userId) return
  const current = ++token
  loading.value = true
  failure.value = null
  try {
    const list = await listPlaylists(userId, single.value?.musicId)
    if (current !== token) return
    rows.value = list.items
    playlists.limits.value = list.limits
    containing.value = new Set(list.items.filter((item) => item.containsMusic).map((item) => item.id))
  } catch (error) {
    if (current !== token) return
    failure.value = error
  } finally {
    if (current === token) loading.value = false
  }
}

watch(request, (value) => {
  if (value) {
    rows.value = []
    busy.value = new Set()
    void load()
  } else {
    token += 1
  }
}, { immediate: true })

function patchRow(summary: PlaylistSummary) {
  rows.value = rows.value.map((row) => (row.id === summary.id ? summary : row))
}

function setBusy(id: string, value: boolean) {
  const next = new Set(busy.value)
  if (value) next.add(id)
  else next.delete(id)
  busy.value = next
}

/** What one request can carry; the songs past it are named in the toast instead of dropped unsaid. */
function fitting(items: readonly PlaylistItemInput[]): PlaylistItemInput[] {
  return items.slice(0, Math.max(0, playlists.limits.value.maxItemsPerPlaylist))
}

function reportAdded(count: number, name: string, left: number) {
  if (left > 0) toast.warning(t("musicPlaylists.add.addedPartial", { count, name, left }))
  else toast.success(t("musicPlaylists.add.added", { count, name }))
}

async function choose(playlist: PlaylistSummary) {
  const asked = request.value
  if (!asked || busy.value.has(playlist.id)) return
  // The dialog may be closed, or opened for other songs, before the write returns:
  // what was saved stays saved, but only the request that made it is updated.
  const stillAsked = () => request.value === asked
  setBusy(playlist.id, true)
  try {
    const song = single.value
    if (song) {
      const had = containing.value.has(playlist.id)
      const summary = had
        ? await playlists.removeItem(playlist.id, song.musicId)
        : (await playlists.addItems(playlist.id, [song])).playlist
      if (!stillAsked()) return
      if (summary) patchRow(summary)
      const next = new Set(containing.value)
      if (had) next.delete(playlist.id)
      else next.add(playlist.id)
      containing.value = next
      return
    }
    const sent = fitting(asked.items)
    const result = await playlists.addItems(playlist.id, sent)
    reportAdded(result.added.length, nameOf(playlist), asked.items.length - sent.length)
    if (stillAsked()) open.value = false
  } catch (error) {
    reportPlaylistError(error)
  } finally {
    if (stillAsked()) setBusy(playlist.id, false)
  }
}

async function createWith(name: string) {
  const asked = request.value
  if (!asked) return
  const sent = fitting(asked.items)
  const detail = await playlists.create(name, sent)
  reportAdded(detail.items.length, detail.name, asked.items.length - sent.length)
  if (request.value === asked) open.value = false
}

const full = computed(() => rows.value.length >= playlists.limits.value.maxPlaylists)
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent size="sm">
      <DialogHeader>
        <DialogTitle>{{ t("musicPlaylists.add.title") }}</DialogTitle>
        <DialogDescription v-if="request">
          {{ single ? request.title : t("musicPlaylists.songCount", { count: request.items.length }) }}
        </DialogDescription>
      </DialogHeader>

      <DialogBody class="gap-1 px-2 sm:px-2" data-testid="music-playlist-add-dialog">
        <div v-if="loading && rows.length === 0" class="flex flex-col gap-2 px-2" aria-busy="true">
          <Skeleton v-for="n in 3" :key="n" class="h-12 w-full" />
        </div>
        <LoadErrorState
          v-else-if="failure"
          :description="describeError(failure).message"
          :detail="describeError(failure).detail"
          @retry="load"
        />
        <ul v-else class="flex max-h-[min(50vh,22rem)] flex-col gap-0.5 overflow-y-auto overscroll-contain" data-testid="music-playlist-add-list">
          <li v-for="playlist in rows" :key="playlist.id">
            <button
              type="button"
              class="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left outline-none hover:bg-accent focus-visible:bg-accent disabled:opacity-60"
              :disabled="busy.has(playlist.id)"
              :aria-pressed="single ? containing.has(playlist.id) : undefined"
              :data-playlist-kind="playlist.kind"
              @click="choose(playlist)"
            >
              <MusicPlaylistCover :items="playlist.coverItems" :kind="playlist.kind" class="size-11 shrink-0 rounded-md" />
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm font-medium">{{ nameOf(playlist) }}</span>
                <span class="block text-xs tabular-nums text-muted-foreground">{{ t("musicPlaylists.songCount", { count: playlist.itemCount }) }}</span>
              </span>
              <LoaderCircle v-if="busy.has(playlist.id)" class="size-4.5 shrink-0 animate-spin text-muted-foreground" aria-hidden="true" />
              <Check v-else-if="single && containing.has(playlist.id)" class="size-4.5 shrink-0 text-primary" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </DialogBody>

      <DialogFooter class="sm:justify-between">
        <Button variant="outline" :disabled="full || loading || failure != null" data-testid="music-playlist-add-new" @click="naming = true">
          <Plus aria-hidden="true" />
          {{ t("musicPlaylists.create") }}
        </Button>
        <Button v-if="single" @click="open = false">{{ t("musicPlaylists.add.done") }}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>

  <MusicPlaylistNameDialog
    v-model:open="naming"
    :title="t('musicPlaylists.create')"
    :submit-label="t('musicPlaylists.createSubmit')"
    :submit="createWith"
  />
</template>
