<script setup lang="ts">
import { nextTick, ref, shallowRef, useTemplateRef, watch } from "vue"
import { LucideLoader2 } from "lucide-vue-next"
import { useI18n } from "vue-i18n"
import { reportLazyPartError } from "@/pwa"
import type ImageLightbox from "./ImageLightbox.vue"
import type { ImageLightboxItem } from "./ImageLightbox.vue"

/**
 * The picture viewer for a page that shows pictures: the viewer and its
 * editor are more code than the page itself, so they load when a picture is
 * opened. The screen goes dark at once, as it does with the viewer there, and
 * until it is there that dark layer is the dialog: Escape and a click close it.
 */
defineProps<{
  items: readonly ImageLightboxItem[]
  title?: string | null
  description?: string | null
}>()

const open = defineModel<boolean>("open", { default: false })
const index = defineModel<number>("index", { default: 0 })

const { t } = useI18n()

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

// Focus moves into the layer and goes back when it leaves, also to make way
// for the viewer: that one remembers where focus was before it.
const layer = useTemplateRef<HTMLElement>("layer")
let previousFocus: HTMLElement | null = null
watch(layer, (element) => {
  if (element) {
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    element.focus({ preventScroll: true })
  } else {
    previousFocus?.focus({ preventScroll: true })
    previousFocus = null
  }
}, { flush: "sync" })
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
    <!-- There is nothing in it to move to, so Tab stays. -->
    <div
      ref="layer"
      role="dialog"
      aria-modal="true"
      aria-busy="true"
      :aria-label="title || t('catalog.lightbox.description')"
      tabindex="-1"
      class="fixed inset-0 z-50 grid place-items-center bg-black text-white outline-none"
      data-testid="image-viewer-loading"
      @click="open = false"
      @keydown.esc.prevent="open = false"
      @keydown.tab.prevent
    >
      <LucideLoader2 class="size-6 animate-spin opacity-60" aria-hidden="true" />
    </div>
  </Teleport>
</template>
