<script setup lang="ts">
import { useI18n } from "vue-i18n"
import LoadErrorState from "@/shared/components/LoadErrorState.vue"
import type { CatalogSectionState } from "@/shared/sekai/catalog-section-state"

/** The failed state of one section, with its retry; renders nothing without an error. */
defineProps<{ state: CatalogSectionState }>()

const { t } = useI18n()
</script>

<template>
  <LoadErrorState
    v-if="state.error.value != null"
    :description="t('catalog.detail.loadError')"
    :detail="state.error.value"
    :retrying="state.retrying.value"
    class="py-4"
    @retry="state.reload"
  />
</template>
