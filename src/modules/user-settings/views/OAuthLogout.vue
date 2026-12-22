<script setup lang="ts">
import { computed, ref, watch } from "vue"
import { useRouter } from "vue-router"
import { useI18n } from "vue-i18n"
import { Button } from "@/components/ui/button"
import { Loader2 } from "lucide-vue-next"
import { formatWait } from "@/lib/retry-after"
import { extractErrorMessage } from "@/lib/error-utils"
import { loadKratosSessionState } from "@/core/session/assurance"
import { signOutAndLeave } from "@/core/session/end-session"
import { useUserStore } from "@/shared/stores/user"
import { useOAuthLogout } from "@/modules/oauth-provider/composables/useOAuthLogout"
import { readClientName } from "@/modules/oauth-provider/lib/authorize-request"
import OAuthAccountRow from "@/modules/user-settings/components/oauth/OAuthAccountRow.vue"
import OAuthAppRow from "@/modules/user-settings/components/oauth/OAuthAppRow.vue"
import OAuthFlowShell from "@/modules/user-settings/components/oauth/OAuthFlowShell.vue"
import OAuthRequestError from "@/modules/user-settings/components/oauth/OAuthRequestError.vue"

const router = useRouter()
const { t } = useI18n()
const userStore = useUserStore()

const {
  challenge,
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
  confirm,
  cancel,
} = useOAuthLogout()

// `/logout` typed by hand (no Hydra challenge) is just a sign-out request:
// offer the ordinary confirmation instead of a "missing challenge" error.
const isPlainLogout = computed(() => challenge.value === "")
const isSigningOut = ref(false)
const plainError = ref("")

const clientName = computed(() => readClientName(request.value?.client))
const accountName = computed(() => (userStore.isLoggedIn ? userStore.name || userStore.userId || "" : ""))
// Signed out on every other page, and still a session in Kratos: one that owes
// its second factor, or one that a ban could not end. This is the page that ends it.
const isAliveInKratos = ref(false)
watch(
  () => userStore.sessionStatus,
  async (status) => {
    const state = status === "signed-out" ? await loadKratosSessionState() : null
    isAliveInKratos.value = state !== null && state.status !== "none"
  },
  { immediate: true }
)
// Only once it is known: a session nobody could confirm can still be ended.
const isSignedOut = computed(() => userStore.sessionStatus === "signed-out" && !isAliveInKratos.value)

async function confirmPlainLogout() {
  if (isSigningOut.value) return
  plainError.value = ""
  isSigningOut.value = true
  try {
    await signOutAndLeave()
  } catch (error: unknown) {
    plainError.value = extractErrorMessage(error, t("oauth.logout.toast.retry"))
    isSigningOut.value = false
  }
}
</script>

<template>
  <OAuthFlowShell
    :title="t('oauth.logout.title')"
    :loading="isLoading || isLeaving"
    :loading-label="isLeaving ? t('oauth.common.leaving') : t('oauth.common.loading')"
  >
    <!-- An app asked for the sign-out (Hydra logout challenge). -->
    <template v-if="request">
      <dl v-if="clientName || accountName" class="divide-y divide-border/60">
        <OAuthAppRow v-if="clientName" :name="clientName" />
        <OAuthAccountRow v-if="accountName" :name="accountName" />
      </dl>
      <div class="grid min-w-0 gap-4 p-4">
        <p class="text-sm text-muted-foreground">{{ t("oauth.logout.confirmHint") }}</p>
        <p v-if="actionError" role="alert" class="text-sm whitespace-pre-line text-destructive [overflow-wrap:anywhere]">
          {{ actionError }}
        </p>
        <div class="flex flex-col gap-2 @min-[22rem]:flex-row-reverse">
          <Button
            size="lg"
            class="w-full @min-[22rem]:flex-1"
            :disabled="isSubmitting || retryWaitSeconds > 0"
            @click="confirm"
          >
            <Loader2
              v-if="pending === 'confirm'"
              class="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            <template v-if="retryWaitSeconds > 0">{{ t("core.wait.retryIn", { wait: formatWait(retryWaitSeconds) }) }}</template>
            <template v-else>{{ pending === "confirm" ? t("oauth.logout.loggingOut") : t("oauth.logout.confirm") }}</template>
          </Button>
          <Button
            variant="outline"
            size="lg"
            class="w-full @min-[22rem]:w-auto @min-[22rem]:min-w-28"
            :disabled="isSubmitting"
            @click="cancel"
          >
            <Loader2
              v-if="pending === 'cancel'"
              class="size-4 animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            {{ t("oauth.logout.cancel") }}
          </Button>
        </div>
      </div>
    </template>

    <!-- /logout opened by hand: an ordinary sign-out of this site. -->
    <template v-else-if="isPlainLogout">
      <dl v-if="accountName">
        <OAuthAccountRow :name="accountName" />
      </dl>
      <div class="grid min-w-0 gap-4 p-4">
        <p v-if="isSignedOut" class="text-sm text-muted-foreground">
          {{ t("oauth.logout.localSignedOutDescription") }}
        </p>
        <p v-if="plainError" role="alert" class="text-sm whitespace-pre-line text-destructive [overflow-wrap:anywhere]">
          {{ plainError }}
        </p>
        <div class="flex flex-col gap-2 @min-[22rem]:flex-row-reverse">
          <Button
            v-if="!isSignedOut"
            size="lg"
            class="w-full @min-[22rem]:flex-1"
            :disabled="isSigningOut"
            @click="confirmPlainLogout"
          >
            <Loader2 v-if="isSigningOut" class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
            {{ isSigningOut ? t("oauth.logout.loggingOut") : t("oauth.logout.confirm") }}
          </Button>
          <Button
            variant="outline"
            size="lg"
            :class="isSignedOut ? 'w-full' : 'w-full @min-[22rem]:w-auto @min-[22rem]:min-w-28'"
            :disabled="isSigningOut"
            @click="router.push({ name: 'home' })"
          >
            {{ isSignedOut ? t("oauth.common.backHome") : t("oauth.logout.cancel") }}
          </Button>
        </div>
      </div>
    </template>

    <OAuthRequestError
      v-else
      :title="t('oauth.logout.invalidTitle')"
      :description="loadError || t('oauth.logout.invalidDescription')"
      :retryable="canRetryLoad"
      :wait-seconds="retryWaitSeconds"
      @retry="load"
    />
  </OAuthFlowShell>
</template>
