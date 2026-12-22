<script setup lang="ts">
import type { AvatarImageProps } from "reka-ui"
import { AvatarImage } from "reka-ui"
import { imageCrossOrigin } from "@/lib/sekai-image-hosts"

const props = defineProps<AvatarImageProps>()
</script>

<template>
  <AvatarImage
    data-slot="avatar-image"
    v-bind="props"
    :cross-origin="props.crossOrigin ?? imageCrossOrigin(props.src)"
    class="aspect-square size-full"
  >
    <slot />
  </AvatarImage>
</template>
