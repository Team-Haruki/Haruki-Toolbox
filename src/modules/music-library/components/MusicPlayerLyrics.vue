<script setup lang="ts">
/** The lyrics of the song in the player bar, following it. */
import { computed } from "vue"
import { useI18n } from "vue-i18n"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import MusicLyricsView from "@/modules/music-library/components/MusicLyricsView.vue"
import { useGlobalMusicPlayer } from "@/modules/music-library/composables/useGlobalMusicPlayer"
import { useSongLyrics } from "@/modules/music-library/composables/useSongLyrics"
import { lyricsFollowAudio } from "@/modules/music-library/lib/lyrics"

const { t } = useI18n()
const player = useGlobalMusicPlayer()
const { lyrics, status, reload } = useSongLyrics(() => player.state.track?.musicId ?? null)

// A version cut to another length (a live recording) cannot be followed.
const synced = computed(() => lyricsFollowAudio(lyrics.value?.duration ?? null, player.state.mediaDuration))
</script>

<template>
  <div class="flex h-[min(60vh,26rem)] flex-col" data-testid="music-player-lyrics" :data-status="status">
    <MusicLyricsView v-if="lyrics" :lyrics="lyrics" :synced="synced" class="flex-1" />
    <div v-else-if="status === 'loading' || status === 'idle'" class="flex flex-col gap-3.5 px-4 py-5" aria-busy="true">
      <Skeleton v-for="width in ['w-3/4', 'w-1/2', 'w-2/3', 'w-3/5', 'w-1/2']" :key="width" :class="['h-4', width]" />
    </div>
    <div v-else class="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-sm text-muted-foreground">
      <p>{{ status === "error" ? t("musicPlayer.lyrics.error") : t("musicPlayer.lyrics.none") }}</p>
      <Button v-if="status === 'error'" variant="outline" size="sm" @click="reload">{{ t("musicPlayer.lyrics.retry") }}</Button>
    </div>
  </div>
</template>
