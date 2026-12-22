<script setup lang="ts">
/**
 * What a batch action left behind: the counts, then every item that failed or
 * was only partly done, with its reason. It replaces the success toast and
 * stays until it is dismissed or the next batch starts.
 */
import { computed } from "vue"
import { useI18n } from "vue-i18n"
import { Loader2, LucideTriangleAlert, LucideX } from "lucide-vue-next"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { describeBatchCounts, type AdminBatchReport } from "@/shared/lib/admin/batch-result"

const props = defineProps<{
  report: AdminBatchReport
  /** Offers to send those of the listed items again that it can help; left out when there are none. */
  retryLabel?: string
  retrying?: boolean
}>()
const emit = defineEmits<{ (event: "dismiss"): void; (event: "retry"): void }>()

const { t } = useI18n()

const summary = computed(() => describeBatchCounts(props.report, t))
</script>

<template>
  <Alert class="relative rounded-none border-x-0 border-t-0 bg-amber-500/5 pr-12" data-testid="admin-batch-result">
    <LucideTriangleAlert class="text-amber-600 dark:text-amber-400" aria-hidden="true" />
    <AlertTitle>{{ report.title }}</AlertTitle>
    <AlertDescription class="gap-2">
      <p class="tabular-nums">{{ summary }}</p>
      <ul class="max-h-60 w-full divide-y divide-border/60 overflow-y-auto">
        <li
          v-for="problem in report.problems"
          :key="problem.key"
          :data-problem="problem.key"
          class="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 py-1.5"
        >
          <span class="min-w-0 font-medium text-foreground [overflow-wrap:anywhere]">{{ problem.name }}</span>
          <span class="font-mono text-xs [overflow-wrap:anywhere]">{{ problem.id }}</span>
          <span class="basis-full text-xs">{{ problem.reason }}</span>
        </li>
      </ul>
      <Button v-if="retryLabel" type="button" variant="outline" size="sm" :disabled="retrying" @click="emit('retry')">
        <Loader2 v-if="retrying" class="size-4 animate-spin" aria-hidden="true" />
        {{ retryLabel }}
      </Button>
    </AlertDescription>
    <Button
      type="button"
      variant="ghost"
      size="icon"
      class="absolute top-2 right-2 size-7 pointer-coarse:size-10"
      :aria-label="t('common.close')"
      :title="t('common.close')"
      @click="emit('dismiss')"
    >
      <LucideX class="size-4" aria-hidden="true" />
    </Button>
  </Alert>
</template>
