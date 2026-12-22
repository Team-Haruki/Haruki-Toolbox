<script setup lang="ts">
import { computed } from "vue"
import { RouterLink, useRoute, useRouter } from "vue-router"
import { useI18n } from "vue-i18n"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-vue-next"
import { formatWait } from "@/lib/retry-after"
import { useUserStore } from "@/shared/stores/user"
import { useOAuthLogin } from "@/modules/oauth-provider/composables/useOAuthLogin"
import { readClientName } from "@/modules/oauth-provider/lib/authorize-request"
import OAuthAccountRow from "@/modules/user-settings/components/oauth/OAuthAccountRow.vue"
import OAuthAppRow from "@/modules/user-settings/components/oauth/OAuthAppRow.vue"
import OAuthFlowShell from "@/modules/user-settings/components/oauth/OAuthFlowShell.vue"
import OAuthRequestError from "@/modules/user-settings/components/oauth/OAuthRequestError.vue"

const route = useRoute()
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
  isLoggedIn,
  needsFreshLogin,
  continueLogin,
  cancelLogin,
  signInAgain,
} = useOAuthLogin()

const clientName = computed(() => readClientName(request.value?.client) || t("oauth.login.unknownApp"))
const accountName = computed(() => userStore.name || userStore.userId || "")

// A plain router link, not a click handler: the signed-out card is swapped
// out while the challenge (re)loads, and a handler on a button that is being
// replaced mid-click was dropped. The link target is computed once per route.
const loginRoute = computed(() => ({
  name: "user.login",
  query: { redirect: route.fullPath },
}))
</script>

<template>
  <OAuthFlowShell
    :title="t('oauth.login.title')"
    :loading="isLoading || isLeaving"
    :loading-label="isLeaving ? t('oauth.common.leaving') : t('oauth.common.loading')"
  >
    <!-- Signed out: one decision, sign in to go on. -->
    <template v-if="request && !isLoggedIn">
      <dl>
        <OAuthAppRow :name="clientName" />
      </dl>
      <div class="grid min-w-0 gap-2 p-4">
        <Button as-child size="lg" class="w-full">
          <RouterLink :to="loginRoute" data-testid="oauth-login-sign-in">
            {{ t("oauth.login.signInButton") }}
          </RouterLink>
        </Button>
        <Button variant="outline" size="lg" class="w-full" @click="router.push({ name: 'home' })">
          {{ t("oauth.common.backHome") }}
        </Button>
      </div>
    </template>

    <!-- Signed in: the page continues by itself; this is what stays when that
         failed or the app wants a newer sign-in. -->
    <template v-else-if="request">
      <dl class="divide-y divide-border/60">
        <OAuthAppRow :name="clientName" />
        <OAuthAccountRow v-if="accountName" :name="accountName" />
      </dl>
      <div class="grid min-w-0 gap-4 p-4">
        <p v-if="needsFreshLogin" class="text-sm" data-testid="oauth-login-fresh">{{ t("oauth.login.freshLogin") }}</p>
        <p v-if="actionError" role="alert" class="text-sm whitespace-pre-line text-destructive [overflow-wrap:anywhere]">
          {{ actionError }}
        </p>
        <div class="flex flex-col gap-2 @min-[22rem]:flex-row-reverse">
          <Button
            size="lg"
            class="w-full @min-[22rem]:flex-1"
            :disabled="isSubmitting || retryWaitSeconds > 0"
            @click="needsFreshLogin ? signInAgain() : continueLogin()"
          >
            <Loader2
              v-if="pending === 'continue'"
              class="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            <template v-if="retryWaitSeconds > 0">{{ t("core.wait.retryIn", { wait: formatWait(retryWaitSeconds) }) }}</template>
            <template v-else>{{ needsFreshLogin ? t("oauth.login.signInAgain") : t("oauth.login.continueButton") }}</template>
          </Button>
          <Button
            variant="outline"
            size="lg"
            class="w-full @min-[22rem]:w-auto @min-[22rem]:min-w-28"
            :disabled="isSubmitting || retryWaitSeconds > 0"
            @click="cancelLogin"
          >
            <Loader2
              v-if="pending === 'cancel'"
              class="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            {{ t("oauth.login.cancel") }}
          </Button>
        </div>
      </div>
    </template>

    <OAuthRequestError
      v-else
      :title="t('oauth.login.invalidTitle')"
      :description="loadError || t('oauth.login.invalidDescription')"
      :retryable="canRetryLoad"
      :wait-seconds="retryWaitSeconds"
      @retry="load"
    />
  </OAuthFlowShell>
</template>
