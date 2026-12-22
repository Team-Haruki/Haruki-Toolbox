<script setup lang="ts">
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/**
 * The header block of a detail page while its data loads: the art, then the
 * title and facts, side by side on a wide page. The caller gives it the height
 * its header usually has, so that nothing moves when that takes its place.
 */
const props = defineProps<{ class?: string }>()
</script>

<template>
  <div :class="cn('flex w-full flex-col overflow-hidden rounded-2xl border bg-card lg:flex-row', props.class)" aria-hidden="true">
    <Skeleton class="aspect-[16/9] w-full shrink-0 rounded-none lg:aspect-auto lg:w-1/2" />
    <div class="flex min-w-0 flex-1 flex-col gap-3 px-4 py-5 sm:px-5">
      <Skeleton class="h-7 w-3/4" />
      <Skeleton class="h-5 w-2/5" />
      <Skeleton v-for="line in 4" :key="line" class="h-5 w-3/5" />
    </div>
  </div>
</template>
