<script setup lang="ts">
import { computed, defineAsyncComponent, ref, watch, watchEffect } from "vue"
import { useGlobalMusicPlayer } from "@/modules/music-library/composables/useGlobalMusicPlayer"
import { useMusicQueue } from "@/modules/music-library/composables/useMusicQueue"
import { usePlaylists } from "@/modules/music-library/composables/usePlaylists"
import ErrorBoundary from "@/shared/components/ErrorBoundary.vue"

/**
 * What the layout keeps for music on every page: the player bar while there
 * is a song, and the "add to playlist" dialog. The layout loads it after the
 * page, and it loads those two when they are first needed.
 */
defineOptions({ inheritAttrs: false })

/** Whether the bar is on screen. */
const barVisible = defineModel<boolean>("barVisible", { default: false })
const emit = defineEmits<{ dialogFailed: [error: unknown] }>()

const GlobalMusicPlayer = defineAsyncComponent(() => import("@/modules/music-library/components/GlobalMusicPlayer.vue"))
const player = useGlobalMusicPlayer()
const hasTrack = computed(() => player.state.track != null)
watchEffect(() => {
  barVisible.value = hasTrack.value
})
// Brings back the queue this tab had before a reload (the bar then shows it, paused).
useMusicQueue()

// "Add to playlist" can be asked for from any page.
const MusicPlaylistAddDialog = defineAsyncComponent(() => import("@/modules/music-library/components/MusicPlaylistAddDialog.vue"))
const playlistDialogRequested = ref(false)
watch(usePlaylists().addRequest, (request) => {
  if (request) playlistDialogRequested.value = true
}, { immediate: true })

function forgetPlaylistDialog(error: unknown) {
  playlistDialogRequested.value = false
  emit("dialogFailed", error)
}
</script>

<template>
  <ErrorBoundary v-if="playlistDialogRequested" name="add to playlist" fallback="none" @failed="forgetPlaylistDialog">
    <MusicPlaylistAddDialog />
  </ErrorBoundary>
  <ErrorBoundary v-if="hasTrack" name="music player" fallback="bar">
    <GlobalMusicPlayer class="pointer-events-auto" />
  </ErrorBoundary>
</template>
