<script setup lang="ts">
import { imageCrossOrigin } from "@/lib/sekai-image-hosts"
import { handleSekaiImageError } from "@/shared/sekai/image-recovery"
import { shownPictureUrl } from "@/shared/sekai/picture-copies"

/**
 * A game picture at one address, shaped by the caller's classes: its WebP copy
 * where there is one, the picture itself when that fails. It is asked
 * for without the login cookie where the host allows that, and retried when
 * it fails. Several candidate addresses are `SekaiAssetImage`.
 */
defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  src: string
  alt?: string
  /** Tried first when `src` fails. */
  fallbackSrc?: string | null
}>(), {
  alt: "",
  fallbackSrc: null,
})

const emit = defineEmits<{
  /** The host has no such file, or every retry is used up. */
  failed: []
}>()

function onError(event: Event) {
  handleSekaiImageError(event, props.src, props.fallbackSrc, () => emit("failed"))
}
</script>

<template>
  <!-- `src` comes last: Safari starts to load as soon as it is set, with the attributes set by then. -->
  <img
    loading="lazy"
    decoding="async"
    v-bind="$attrs"
    :alt="alt"
    :crossorigin="imageCrossOrigin(src)"
    :src="shownPictureUrl(src)"
    @error="onError"
  >
</template>
