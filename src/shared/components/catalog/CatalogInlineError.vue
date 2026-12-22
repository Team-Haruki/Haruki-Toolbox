<script setup lang="ts">
import { useI18n } from "vue-i18n"
import { LucideRefreshCcw, LucideTriangleAlert } from "lucide-vue-next"
import { Button } from "@/components/ui/button"
import type { CatalogSectionState } from "@/shared/sekai/catalog-section-state"

/**
 * One line with a retry, for data that failed to load inside a control: below
 * a picker that has no options, or at the end of a filter panel whose page
 * disabled some of its filters.
 */
defineProps<{
  state: CatalogSectionState
  message: string
}>()

const { t } = useI18n()
</script>

<template>
  <p v-if="state.error.value != null" class="flex flex-wrap items-center gap-2 text-xs text-muted-foreground" role="alert" data-slot="catalog-inline-error">
    <LucideTriangleAlert class="size-3.5 shrink-0 text-destructive/70" aria-hidden="true" />
    {{ message }}
    <Button type="button" variant="outline" size="sm" class="h-7 text-xs" :disabled="state.retrying.value" @click="state.reload">
      <LucideRefreshCcw :class="['size-3.5', state.retrying.value ? 'animate-spin' : '']" aria-hidden="true" />
      {{ t("catalog.results.retry") }}
    </Button>
  </p>
</template>
