<script setup lang="ts">
import { imageCrossOrigin } from "@/lib/sekai-image-hosts"
import { hideBrokenImage, resetRecoveredImage } from "../lib/image-retry"

/** One layer of an honor's SVG: position and size come from the caller. */
withDefaults(defineProps<{
  href: string
  preserveAspectRatio?: string
}>(), {
  preserveAspectRatio: "none",
})
</script>

<template>
  <image
    :crossorigin="imageCrossOrigin(href)"
    :href="href"
    :preserveAspectRatio="preserveAspectRatio"
    @load="resetRecoveredImage"
    @error="hideBrokenImage"
  />
</template>
