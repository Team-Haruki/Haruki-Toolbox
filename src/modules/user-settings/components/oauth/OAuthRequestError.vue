<script setup lang="ts">
/**
 * What an OAuth2 page shows instead of the request it was opened with: the
 * request is missing, used up or expired, or it could not be read (`retryable`).
 */
import { useRouter } from "vue-router"
import { useI18n } from "vue-i18n"
import { Button } from "@/components/ui/button"
import { formatWait } from "@/lib/retry-after"
import OAuthFlowState from "@/modules/user-settings/components/oauth/OAuthFlowState.vue"

defineProps<{
  /** Heading for a request that cannot be answered. */
  title: string
  description: string
  retryable: boolean
  /** Seconds until the service takes the request again. */
  waitSeconds: number
}>()

const emit = defineEmits<{ retry: [] }>()

const router = useRouter()
const { t } = useI18n()
</script>

<template>
  <OAuthFlowState tone="error" :title="retryable ? t('oauth.common.loadFailed') : title" :description="description">
    <Button v-if="retryable" :disabled="waitSeconds > 0" class="tabular-nums" @click="emit('retry')">
      {{ waitSeconds > 0 ? t("core.wait.retryIn", { wait: formatWait(waitSeconds) }) : t("oauth.common.retry") }}
    </Button>
    <Button variant="outline" @click="router.push({ name: 'home' })">{{ t("oauth.common.backHome") }}</Button>
  </OAuthFlowState>
</template>
