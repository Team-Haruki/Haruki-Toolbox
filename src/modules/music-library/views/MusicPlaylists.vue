<script setup lang="ts">
/** The signed-in user's playlists: favorites first, then their own in the order they were made. */
import { onMounted, ref } from "vue"
import { useI18n } from "vue-i18n"
import { RouterLink, useRouter } from "vue-router"
import { Plus } from "lucide-vue-next"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import LoadErrorState from "@/shared/components/LoadErrorState.vue"
import PageHeader from "@/shared/components/PageHeader.vue"
import { describeError } from "@/lib/error-utils"
import MusicPlaylistCover from "@/modules/music-library/components/MusicPlaylistCover.vue"
import MusicPlaylistNameDialog from "@/modules/music-library/components/MusicPlaylistNameDialog.vue"
import { usePlaylists } from "@/modules/music-library/composables/usePlaylists"
import type { PlaylistSummary } from "@/modules/music-library/lib/playlists"

const { t } = useI18n()
const router = useRouter()
const playlists = usePlaylists()
const { summaries, status, loadError, full } = playlists

const naming = ref(false)
const nameOf = (playlist: PlaylistSummary) => (playlist.kind === "favorites" ? t("musicPlaylists.favorites") : playlist.name)

// Always asked again on entry: another device may have changed them.
onMounted(() => void playlists.load(true))

async function create(name: string) {
  const detail = await playlists.create(name)
  void router.push({ name: "musicLibrary.playlistDetail", params: { playlistId: detail.id } })
}
</script>

<template>
  <div class="mx-auto flex w-full min-w-0 max-w-6xl flex-1 flex-col gap-4 py-4">
    <PageHeader :title="t('musicPlaylists.title')" :back="{ name: 'musicLibrary.list' }" :back-label="t('route.musicLibrary.list')">
      <template #actions>
        <Button :disabled="status !== 'ready' || full" data-testid="music-playlist-create" @click="naming = true">
          <Plus aria-hidden="true" />
          {{ t("musicPlaylists.create") }}
        </Button>
      </template>
    </PageHeader>

    <div
      v-if="status === 'loading' || status === 'idle'"
      class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
      aria-busy="true"
    >
      <Skeleton v-for="n in 5" :key="n" class="aspect-[4/5] w-full rounded-xl" />
    </div>
    <LoadErrorState
      v-else-if="status === 'error'"
      :description="describeError(loadError).message"
      :detail="describeError(loadError).detail"
      @retry="playlists.load(true)"
    />
    <ul v-else class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5" data-testid="music-playlist-grid">
      <li v-for="playlist in summaries" :key="playlist.id">
        <RouterLink
          :to="{ name: 'musicLibrary.playlistDetail', params: { playlistId: playlist.id } }"
          class="flex flex-col gap-2 rounded-xl border bg-card p-2.5 shadow-xs outline-none transition-colors hover:bg-accent/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:p-3 dark:hover:bg-accent/30"
          :data-playlist-kind="playlist.kind"
        >
          <MusicPlaylistCover :items="playlist.coverItems" :kind="playlist.kind" />
          <span class="min-w-0">
            <span class="block truncate text-sm font-medium" :title="nameOf(playlist)">{{ nameOf(playlist) }}</span>
            <span class="block text-xs tabular-nums text-muted-foreground">{{ t("musicPlaylists.songCount", { count: playlist.itemCount }) }}</span>
          </span>
        </RouterLink>
      </li>
    </ul>

    <MusicPlaylistNameDialog
      v-model:open="naming"
      :title="t('musicPlaylists.create')"
      :submit-label="t('musicPlaylists.createSubmit')"
      :submit="create"
    />
  </div>
</template>
