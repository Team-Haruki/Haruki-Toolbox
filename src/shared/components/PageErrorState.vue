<script setup lang="ts">
import { useI18n } from "vue-i18n"
import { Button } from "@/components/ui/button"
import LoadErrorState from "@/shared/components/LoadErrorState.vue"

/** What stands in for a page (or, `compact`, for a bar) that an error in the app has stopped. */
defineProps<{ compact?: boolean }>()

const emit = defineEmits<{ retry: [] }>()

const { t } = useI18n()
</script>

<template>
  <div
    v-if="compact"
    role="alert"
    class="pointer-events-auto flex items-center justify-center gap-3 border-t bg-background px-4 py-2 text-sm"
  >
    {{ t("core.pwa.chunkErrorTitle") }}
    <Button variant="outline" size="sm" @click="emit('retry')">{{ t("core.loadError.retry") }}</Button>
  </div>
  <div v-else data-slot="page-error-state" class="flex w-full flex-1 flex-col items-center justify-center px-4 py-10">
    <LoadErrorState
      class="pb-3"
      :title="t('core.pageError.title')"
      :description="t('core.pageError.description')"
      @retry="emit('retry')"
    />
    <!-- A new document, so that nothing of what failed is left. -->
    <Button as-child variant="link" size="sm">
      <a href="/">{{ t("core.pageError.home") }}</a>
    </Button>
  </div>
</template>
