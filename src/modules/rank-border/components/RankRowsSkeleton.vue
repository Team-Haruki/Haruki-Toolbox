<script setup lang="ts">
import { Skeleton } from "@/components/ui/skeleton"

/** Rows of either list while the first standings are on their way: two lines each, as on a narrow page. */
const ROWS = 12
</script>

<template>
  <ul class="divide-y divide-border/60" role="status" aria-busy="true">
    <li v-for="row in ROWS" :key="row" class="flex h-12 items-center gap-2 px-3">
      <Skeleton class="h-6 w-11 shrink-0" />
      <Skeleton class="ml-auto h-4 w-2/5" />
      <Skeleton class="ml-4 h-4 w-20 shrink-0" />
    </li>
  </ul>
</template>
