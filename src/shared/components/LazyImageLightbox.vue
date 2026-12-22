<script setup lang="ts">
import { nextTick, ref, shallowRef, watch } from "vue"
import { LucideLoader2 } from "lucide-vue-next"
import { reportLazyPartError } from "@/pwa"
import type ImageLightbox from "./ImageLightbox.vue"
import type { ImageLightboxItem } from "./ImageLightbox.vue"

/**
 * The picture viewer for a page that shows pictures: the viewer and its
 * editor are more code than the page itself, so they load when a picture is
 * opened. The screen goes dark at once, as it does with the viewer there.
 */
defineProps<{
  items: readonly ImageLightboxItem[]
  title?: string | null
  description?: string | null
}>()

const open = defineModel<boolean>("open", { default: false })
const index = defineModel<number>("index", { default: 0 })

const viewer = shallowRef<typeof ImageLightbox | null>(null)
// The viewer acts on `open` changing, so it is mounted closed.
const mounted = ref(false)

watch(open, async (value) => {
  if (!value || viewer.value) {
    return
  }
  try {
    viewer.value = (await import("./ImageLightbox.vue")).default
    await nextTick()
    mounted.value = true
  } catch (error) {
    open.value = false
    reportLazyPartError(error)
  }
}, { immediate: true })
</script>

<template>
  <component
    :is="viewer"
    v-if="viewer"
    v-model:index="index"
    :open="open && mounted"
    :items="items"
    :title="title"
    :description="description"
    @update:open="open = $event"
  />
  <Teleport v-else-if="open" to="body">
    <div class="fixed inset-0 z-50 grid place-items-center bg-black text-white" aria-busy="true" @click="open = false">
      <LucideLoader2 class="size-6 animate-spin opacity-60" aria-hidden="true" />
    </div>
  </Teleport>
</template>
