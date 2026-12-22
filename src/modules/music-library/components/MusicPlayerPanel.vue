<script lang="ts">
import { ref } from "vue"

// Outside the component: the panel reopens on the tab it was left on.
const tab = ref<"queue" | "lyrics">("queue")
</script>

<script setup lang="ts">
/** What opens from the player bar: the queue and the current song's lyrics. */
import { useI18n } from "vue-i18n"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import MusicPlayerLyrics from "@/modules/music-library/components/MusicPlayerLyrics.vue"
import MusicQueuePanel from "@/modules/music-library/components/MusicQueuePanel.vue"

const { t } = useI18n()
</script>

<template>
  <Tabs v-model="tab" class="gap-0" data-testid="music-player-panel">
    <div class="border-b p-1.5">
      <TabsList class="grid w-full grid-cols-2">
        <TabsTrigger value="queue" data-testid="music-player-tab-queue">{{ t("musicPlayer.queue.title") }}</TabsTrigger>
        <TabsTrigger value="lyrics" data-testid="music-player-tab-lyrics">{{ t("musicPlayer.lyrics.title") }}</TabsTrigger>
      </TabsList>
    </div>
    <TabsContent value="queue">
      <MusicQueuePanel />
    </TabsContent>
    <TabsContent value="lyrics">
      <MusicPlayerLyrics />
    </TabsContent>
  </Tabs>
</template>
