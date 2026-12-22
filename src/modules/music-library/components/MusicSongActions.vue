<script setup lang="ts">
/** What can be done with one song besides playing it now: favorite it, file it in a playlist, line it up. */
import { useI18n } from "vue-i18n"
import { toast } from "vue-sonner"
import { ListEnd, ListPlus, ListStart } from "lucide-vue-next"
import type { SekaiRegion } from "@/types"
import { Button } from "@/components/ui/button"
import MusicFavoriteButton from "@/modules/music-library/components/MusicFavoriteButton.vue"
import { useMusicQueue } from "@/modules/music-library/composables/useMusicQueue"
import { usePlaylistLoginGate, usePlaylists } from "@/modules/music-library/composables/usePlaylists"

const props = defineProps<{
  region: SekaiRegion
  musicId: number
  title: string
  /** The song has audio: offers the queue. */
  playable: boolean
}>()

const { t } = useI18n()
const queue = useMusicQueue()
const playlists = usePlaylists()
const signedIn = usePlaylistLoginGate()

const item = () => ({ region: props.region, musicId: props.musicId, vocalId: null })

async function addToPlaylist() {
  if (await signedIn()) playlists.requestAdd([item()], props.title)
}

function playNext() {
  queue.enqueueNext([item()])
  toast.success(t("musicPlayer.queue.addedNext"))
}

function addToQueue() {
  queue.enqueue([item()])
  toast.success(t("musicPlayer.queue.added"))
}
</script>

<template>
  <div class="flex flex-wrap gap-2" data-testid="music-song-actions">
    <Button as-child variant="outline" size="sm">
      <MusicFavoriteButton v-slot="{ active }" :item="item()">
        {{ active ? t("musicPlaylists.favorited") : t("musicPlaylists.favorite") }}
      </MusicFavoriteButton>
    </Button>
    <Button variant="outline" size="sm" data-testid="music-add-to-playlist" @click="addToPlaylist">
      <ListPlus aria-hidden="true" />
      {{ t("musicPlaylists.add.title") }}
    </Button>
    <template v-if="playable">
      <Button variant="outline" size="sm" data-testid="music-play-next" @click="playNext">
        <ListStart aria-hidden="true" />
        {{ t("musicPlayer.queue.playNext") }}
      </Button>
      <Button variant="outline" size="sm" data-testid="music-enqueue" @click="addToQueue">
        <ListEnd aria-hidden="true" />
        {{ t("musicPlayer.queue.add") }}
      </Button>
    </template>
  </div>
</template>
