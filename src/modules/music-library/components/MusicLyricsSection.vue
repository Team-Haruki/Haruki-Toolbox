<script setup lang="ts">
/**
 * The song page's lyrics, folded until asked for. The section exists only
 * for songs the lyrics manifest lists; while this song is the one in the
 * player the lines follow it.
 */
import { computed, ref } from "vue"
import { useI18n } from "vue-i18n"
import { TextQuote } from "lucide-vue-next"
import { Button } from "@/components/ui/button"
import CatalogDetailSection from "@/shared/components/catalog/CatalogDetailSection.vue"
import MusicLyricsView from "@/modules/music-library/components/MusicLyricsView.vue"
import { useGlobalMusicPlayer } from "@/modules/music-library/composables/useGlobalMusicPlayer"
import { useLyricsAvailability, useSongLyrics } from "@/modules/music-library/composables/useSongLyrics"
import { lyricsFollowAudio } from "@/modules/music-library/lib/lyrics"

const props = defineProps<{
  musicId: number
}>()

const { t } = useI18n()
const player = useGlobalMusicPlayer()
const available = useLyricsAvailability(() => props.musicId)

const opened = ref(false)
const { lyrics, status, reload } = useSongLyrics(() => props.musicId, opened)

// The timeline is the same on every server, so the server does not matter here.
const synced = computed(() => (
  player.state.track?.musicId === props.musicId
  && lyricsFollowAudio(lyrics.value?.duration ?? null, player.state.mediaDuration)
))
</script>

<template>
  <CatalogDetailSection
    v-if="available"
    :title="t('musicPlayer.lyrics.title')"
    :icon="TextQuote"
    collapsible
    :default-open="false"
    :loading="status === 'loading'"
    content-class="px-2"
    data-testid="music-lyrics-section"
    @open="opened = true"
  >
    <MusicLyricsView v-if="lyrics" :lyrics="lyrics" :synced="synced" class="max-h-[28rem]" />
    <div v-else class="flex flex-col items-start gap-3 px-4 text-sm text-muted-foreground">
      <p>{{ status === "error" ? t("musicPlayer.lyrics.error") : t("musicPlayer.lyrics.none") }}</p>
      <Button v-if="status === 'error'" variant="outline" size="sm" @click="reload">{{ t("musicPlayer.lyrics.retry") }}</Button>
    </div>
  </CatalogDetailSection>
</template>
