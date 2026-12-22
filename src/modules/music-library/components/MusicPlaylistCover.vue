<script setup lang="ts">
/** A playlist's cover: its first song's jacket, or its first four in a grid. */
import { computed, watch } from "vue"
import { Heart, ListMusic } from "lucide-vue-next"
import MusicJacket from "@/modules/music-library/components/MusicJacket.vue"
import { useSongLookup } from "@/modules/music-library/composables/useSongLookup"
import type { PlaylistCoverItem, PlaylistKind } from "@/modules/music-library/lib/playlists"

const props = defineProps<{
  items: readonly PlaylistCoverItem[]
  kind: PlaylistKind
}>()

const songs = useSongLookup()
watch(() => props.items.map((item) => item.region), (regions) => songs.ensure(regions), { immediate: true })

const shown = computed(() => (props.items.length >= 4 ? props.items.slice(0, 4) : props.items.slice(0, 1)))
</script>

<template>
  <div class="relative aspect-square overflow-hidden rounded-lg bg-muted" data-slot="playlist-cover">
    <div v-if="shown.length === 4" class="grid size-full grid-cols-2 grid-rows-2">
      <MusicJacket
        v-for="item in shown"
        :key="item.musicId"
        :url="songs.jacketOf(item.region, item.musicId)"
        alt=""
        class="size-full"
      />
    </div>
    <MusicJacket v-else-if="shown.length === 1" :url="songs.jacketOf(shown[0].region, shown[0].musicId)" alt="" class="size-full" />
    <div v-else class="flex size-full items-center justify-center text-muted-foreground/50">
      <Heart v-if="kind === 'favorites'" class="size-1/3" aria-hidden="true" />
      <ListMusic v-else class="size-1/3" aria-hidden="true" />
    </div>
  </div>
</template>
