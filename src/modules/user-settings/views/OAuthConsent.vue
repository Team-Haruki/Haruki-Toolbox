<script setup lang="ts">
import { computed } from "vue"
import { useRouter } from "vue-router"
import { useI18n } from "vue-i18n"
import { Button } from "@/components/ui/button"
import { CircleAlert, Loader2 } from "lucide-vue-next"
import { formatWait } from "@/lib/retry-after"
import { useUserStore } from "@/shared/stores/user"
import { useOAuthConsent } from "@/modules/oauth-provider/composables/useOAuthConsent"
import { isPublicClient, readClientName, readReturnTarget } from "@/modules/oauth-provider/lib/authorize-request"
import OAuthAccountRow from "@/modules/user-settings/components/oauth/OAuthAccountRow.vue"
import OAuthAppRow from "@/modules/user-settings/components/oauth/OAuthAppRow.vue"
import OAuthFlowShell from "@/modules/user-settings/components/oauth/OAuthFlowShell.vue"
import OAuthFlowState from "@/modules/user-settings/components/oauth/OAuthFlowState.vue"
import OAuthRequestError from "@/modules/user-settings/components/oauth/OAuthRequestError.vue"
import OAuthScopeList from "@/modules/user-settings/components/oauth/OAuthScopeList.vue"
import { buildConsentScopeRows } from "@/modules/user-settings/lib/oauth-scope-rows"

const router = useRouter()
const userStore = useUserStore()
const { t } = useI18n()

const {
  request,
  isLoading,
  isLeaving,
  loadError,
  canRetryLoad,
  retryWaitSeconds,
  load,
  actionError,
  pending,
  isSubmitting,
  subjectMismatch,
  allow,
  deny,
  switchAccount,
} = useOAuthConsent()

const client = computed(() => request.value?.client)
const clientName = computed(() => readClientName(client.value) || t("oauth.consent.unknownApp"))
const accountName = computed(() => userStore.name || userStore.userId || "")
/** The requested scopes as rows of the permission list, in the read → write → other order. */
const scopeRows = computed(() => buildConsentScopeRows(request.value?.requested_scope ?? []))
const hasWriteScope = computed(() => scopeRows.value.some((row) => row.attention === "write"))
const audience = computed(() => request.value?.requested_access_token_audience ?? [])
const returnTarget = computed(() => readReturnTarget(request.value?.request_url))
const returnText = computed(() => {
  if (!returnTarget.value) {
    return t("oauth.consent.returnToUnknown")
  }
  return returnTarget.value.kind === "website" ? returnTarget.value.host : t("oauth.consent.returnToDevice")
})
</script>

<template>
  <OAuthFlowShell
    :title="t('oauth.consent.title')"
    :loading="isLoading || isLeaving"
    :loading-label="isLeaving ? t('oauth.common.leaving') : t('oauth.common.loading')"
  >
    <!-- The request was started by another account: nothing can be approved here. -->
    <template v-if="subjectMismatch">
      <OAuthFlowState
        tone="attention"
        :icon="CircleAlert"
        :title="t('oauth.consent.subjectMismatchTitle')"
        :description="t('oauth.consent.subjectMismatchDescription')"
        data-testid="consent-subject-mismatch"
      />
      <dl v-if="accountName">
        <OAuthAccountRow :name="accountName" data-testid="consent-account" />
      </dl>
      <div class="grid min-w-0 gap-4 p-4">
        <p v-if="actionError" role="alert" class="text-sm whitespace-pre-line text-destructive [overflow-wrap:anywhere]">
          {{ actionError }}
        </p>
        <div class="flex flex-col gap-2 @min-[22rem]:flex-row-reverse">
          <Button size="lg" class="w-full @min-[22rem]:flex-1" :disabled="isSubmitting" @click="switchAccount">
            <Loader2 v-if="pending === 'switch'" class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            {{ t("oauth.common.switchAccount") }}
          </Button>
          <Button
            variant="outline"
            size="lg"
            class="w-full @min-[22rem]:w-auto @min-[22rem]:min-w-28"
            :disabled="isSubmitting"
            @click="router.push({ name: 'home' })"
          >
            {{ t("oauth.common.backHome") }}
          </Button>
        </div>
      </div>
    </template>

    <template v-else-if="request">
      <!-- Who is asking, where the answer goes, and who is answering. -->
      <dl class="divide-y divide-border/60">
        <OAuthAppRow
          :name="clientName"
          :client-id="client?.client_id"
          :public-app="isPublicClient(client)"
          :warn-public="returnTarget?.kind === 'device'"
          data-testid="consent-client"
        />
        <div class="min-w-0 px-4 py-3" data-testid="consent-return">
          <dt class="text-[11px] text-muted-foreground">{{ t("oauth.consent.returnTo") }}</dt>
          <dd class="mt-0.5 text-sm font-medium [overflow-wrap:anywhere]">{{ returnText }}</dd>
        </div>
        <div v-if="audience.length > 0" class="min-w-0 px-4 py-3" data-testid="consent-audience">
          <dt class="text-[11px] text-muted-foreground">{{ t("oauth.consent.audience") }}</dt>
          <dd v-for="service in audience" :key="service" class="mt-0.5 text-sm font-medium [overflow-wrap:anywhere]">{{ service }}</dd>
        </div>
        <OAuthAccountRow
          v-if="accountName"
          :name="accountName"
          switchable
          :switching="pending === 'switch'"
          :disabled="isSubmitting"
          data-testid="consent-account"
          @switch="switchAccount"
        />
      </dl>

      <!-- What it asks for, one row per permission. -->
      <OAuthScopeList :rows="scopeRows" :warn-write="hasWriteScope" />

      <!-- The decision. -->
      <div class="grid min-w-0 gap-4 p-4">
        <p v-if="actionError" role="alert" class="text-sm whitespace-pre-line text-destructive [overflow-wrap:anywhere]">
          {{ actionError }}
        </p>
        <div class="flex flex-col gap-2 @min-[22rem]:flex-row-reverse">
          <Button
            size="lg"
            class="w-full @min-[22rem]:flex-1"
            :disabled="isSubmitting || retryWaitSeconds > 0"
            @click="allow"
          >
            <Loader2
              v-if="pending === 'allow'"
              class="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            <template v-if="retryWaitSeconds > 0">{{ t("core.wait.retryIn", { wait: formatWait(retryWaitSeconds) }) }}</template>
            <template v-else>{{ pending === "allow" ? t("oauth.consent.authorizing") : t("oauth.consent.authorize") }}</template>
          </Button>
          <Button
            variant="outline"
            size="lg"
            class="w-full @min-[22rem]:w-auto @min-[22rem]:min-w-28"
            :disabled="isSubmitting || retryWaitSeconds > 0"
            @click="deny"
          >
            <Loader2
              v-if="pending === 'deny'"
              class="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            {{ t("oauth.consent.reject") }}
          </Button>
        </div>
      </div>
    </template>

    <OAuthRequestError
      v-else
      :title="t('oauth.consent.invalidTitle')"
      :description="loadError || t('oauth.consent.invalidDescription')"
      :retryable="canRetryLoad"
      :wait-seconds="retryWaitSeconds"
      @retry="load"
    />
  </OAuthFlowShell>
</template>
