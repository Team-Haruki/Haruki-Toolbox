<script setup lang="ts">
/** The heart: puts a song in the account's favorites, or takes it out. */
import { computed, ref, watch } from "vue"
import { useI18n } from "vue-i18n"
import { Heart } from "lucide-vue-next"
import { reportPlaylistError, usePlaylistLoginGate, usePlaylists } from "@/modules/music-library/composables/usePlaylists"
import type { PlaylistItemInput } from "@/modules/music-library/lib/playlists"

const props = defineProps<{
  item: PlaylistItemInput
}>()

const { t } = useI18n()
const playlists = usePlaylists()
const signedIn = usePlaylistLoginGate()

const active = computed(() => playlists.isFavorite(props.item.musicId))
const pending = ref(false)

// The hearts of a signed-in visit share one read of the favorites.
watch(playlists.signedIn, (value) => { if (value) void playlists.loadFavorites() }, { immediate: true })

async function toggle() {
  if (pending.value || !await signedIn()) return
  pending.value = true
  try {
    await playlists.toggleFavorite(props.item)
  } catch (error) {
    reportPlaylistError(error)
  } finally {
    pending.value = false
  }
}

const label = computed(() => t(active.value ? "musicPlaylists.unfavorite" : "musicPlaylists.favorite"))
</script>

<template>
  <button
    type="button"
    :aria-label="label"
    :title="label"
    :aria-pressed="active"
    data-testid="music-favorite"
    @click="toggle"
  >
    <Heart :class="['size-4.5', active ? 'fill-rose-500 text-rose-500' : '']" />
    <slot :active="active" />
  </button>
</template>
