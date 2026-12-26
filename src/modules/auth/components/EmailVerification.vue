<script setup lang="ts">
/**
 * Confirming the e-mail address of the signed-in person with a code that the
 * backend mails. Nothing is mailed before they ask for it: a few reloads would
 * use up the mails they may have. Every code of the last 30 minutes counts, so
 * who has one already can go straight to its field.
 *
 * Once the address is confirmed the browser loads the page they came from: the
 * app started while there was no account yet.
 */
import { computed, onBeforeUnmount, ref, watch } from "vue"
import { useI18n } from "vue-i18n"
import { useRoute, useRouter } from "vue-router"
import { Loader2 } from "lucide-vue-next"
import { Button } from "@/components/ui/button"
import { runAsyncAction } from "@/composables/useAsyncAction"
import { useRetryWait } from "@/composables/useRetryWait"
import { useTurnstileToken } from "@/composables/useTurnstileToken"
import { CLOUDFLARE_TURNSTILE_ENABLED } from "@/config/turnstile"
import { buildSecondFactorLoginLocation, forgetKratosSessionState, loadKratosSessionState } from "@/core/session/assurance"
import { syncAccount } from "@/core/session/bootstrap"
import { isAddressUnverified } from "@/core/session/email-verification"
import { resolveUserSettingsFromKratosSession } from "@/core/session/kratos-client"
import { checkLiveSession } from "@/core/session/live-session"
import { formatWait } from "@/lib/retry-after"
import { useUserStore } from "@/shared/stores/user"
import Turnstile from "@/shared/components/Turnstile.vue"
import { sendVerificationCode, submitVerificationCode } from "@/modules/auth/api/email-verification"
import AuthPageShell from "@/modules/auth/components/AuthPageShell.vue"
import KratosFieldInput from "@/modules/auth/components/KratosFieldInput.vue"
import KratosFlowMessages from "@/modules/auth/components/KratosFlowMessages.vue"
import { normalizeVerificationCode, readVerificationProblem } from "@/modules/auth/lib/email-verification"
import { redirectToKratosBrowserFlow } from "@/modules/auth/lib/kratos"
import { buildVerificationReturnTo, resolveBrowserOrigin, resolveVerificationTarget } from "@/modules/auth/lib/return-to"

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const step = ref<"loading" | "unreachable" | "send" | "code">("loading")
const address = ref("")
/** A code went out from this page; otherwise the person says that they have one. */
const codeSent = ref(false)
/** Why the page is back at its start. */
const notice = ref("")
const actionError = ref("")
const code = ref("")
const codeError = ref("")
const sending = ref(false)
const verifying = ref(false)
const { seconds: sendWait, start: startSendWait } = useRetryWait()
const { seconds: verifyWait, start: startVerifyWait } = useRetryWait()
const {
  turnstileToken,
  onTurnstileVerify,
  onTurnstileInvalid,
  resetTurnstileState,
  triggerTurnstile,
} = useTurnstileToken()

const ACTION_ERROR_ID = "verification-action-error"
const target = computed(() => resolveVerificationTarget(route.query.return_to, resolveBrowserOrigin()))

let gone = false
onBeforeUnmount(() => {
  gone = true
})

watch(code, () => {
  codeError.value = ""
})

function leave() {
  if (gone) {
    // They went on to another page, which stays and just gets the account.
    syncAccount().catch(() => false)
    return
  }
  step.value = "loading"
  window.location.replace(target.value)
}

// Confirmed in another tab.
watch(() => userStore.isVerificationRequired, (required) => {
  if (!required && userStore.userId) leave()
})

/** Nobody is signed in, or only with the first factor: the sign-in page comes first and leads back here. */
async function openSignIn(needsSecondFactor: boolean) {
  if (userStore.isLoggedIn) {
    await checkLiveSession(router, "request-refused")
  } else {
    await router.replace(needsSecondFactor
      ? buildSecondFactorLoginLocation(route.fullPath)
      : { name: "user.login", query: { redirect: route.fullPath } })
  }
}

/** Asks Kratos whose address this is and whether it still has to be confirmed. */
async function load(reason = "") {
  step.value = "loading"
  notice.value = reason
  actionError.value = ""
  forgetKratosSessionState()
  const state = await loadKratosSessionState()
  if (gone) return
  if (state?.status === "active") {
    if (!isAddressUnverified(state.session)) {
      leave()
      return
    }
    address.value = resolveUserSettingsFromKratosSession(state.session)?.emailInfo?.email ?? ""
    step.value = "send"
    return
  }
  if (state) {
    await openSignIn(state.status === "second-factor-required")
    if (gone) return
  }
  step.value = "unreachable"
}

function openCode(sent: boolean) {
  codeSent.value = sent
  notice.value = ""
  actionError.value = ""
  code.value = ""
  // The token is used up, and the widget goes away with the form.
  onTurnstileInvalid()
  step.value = "code"
}

function openSend() {
  actionError.value = ""
  step.value = "send"
}

async function report(error: unknown, action: "send" | "verify") {
  const { kind, message, seconds } = readVerificationProblem(error, action)
  switch (kind) {
    case "session":
    case "address":
      await load(message)
      return
    case "code":
      codeError.value = message
      return
    case "wait":
      (action === "send" ? startSendWait : startVerifyWait)(seconds)
  }
  actionError.value = message
}

async function send() {
  actionError.value = ""
  if (CLOUDFLARE_TURNSTILE_ENABLED && !turnstileToken.value) {
    actionError.value = t("turnstile.required")
    triggerTurnstile()
    return
  }
  await runAsyncAction(sending, () => sendVerificationCode(turnstileToken.value ?? undefined), {
    errorTitle: t("auth.verification.unavailable"),
    onSuccess(email) {
      if (email.verified) {
        leave()
        return
      }
      address.value = email.email
      openCode(true)
    },
    async onError(error) {
      resetTurnstileState()
      await report(error, "send")
    },
  })
}

async function verify() {
  actionError.value = ""
  const digits = normalizeVerificationCode(code.value)
  if (!digits) {
    codeError.value = t(code.value.trim() ? "auth.verification.codeFormat" : "auth.validation.required")
    return
  }
  await runAsyncAction(verifying, () => submitVerificationCode(digits), {
    errorTitle: t("auth.verification.unavailable"),
    onSuccess: leave,
    onError: (error) => report(error, "verify"),
  })
}

/** Kratos changes the address, and its settings come back to this page. */
function changeAddress() {
  const inner = route.query.return_to === undefined ? null : target.value
  const returnTo = new URL(buildVerificationReturnTo(inner, resolveBrowserOrigin()))
  // The settings page reads from here which part to show.
  returnTo.searchParams.set("section", "profile")
  redirectToKratosBrowserFlow("settings", { returnTo: returnTo.toString() })
}

void load()
</script>

<template>
  <AuthPageShell
    :title="t('auth.verification.title')"
    :description="t('auth.verification.description')"
    :loading="step === 'loading'"
    :load-error="step === 'unreachable' ? t('core.auth.sessionUnconfirmedTitle') : ''"
    :retry-label="t('core.loadError.retry')"
    @restart="load()"
  >
    <form v-if="step === 'send'" novalidate class="grid min-w-0 gap-4 p-4" @submit.prevent="send">
      <KratosFlowMessages v-if="notice" :messages="[{ key: 'notice', id: null, text: notice, tone: 'error' }]" />
      <dl class="grid min-w-0 gap-1">
        <dt class="text-xs text-muted-foreground">{{ t("auth.login.emailLabel") }}</dt>
        <dd class="text-sm font-medium [overflow-wrap:anywhere]" data-testid="verification-address">{{ address }}</dd>
      </dl>
      <Turnstile
        v-if="CLOUDFLARE_TURNSTILE_ENABLED"
        ref="turnstileRef"
        @verify="onTurnstileVerify"
        @invalid="onTurnstileInvalid"
      />
      <div class="grid min-w-0 gap-1.5">
        <Button
          type="submit"
          size="lg"
          class="w-full"
          :disabled="sending || sendWait > 0"
          :aria-describedby="actionError ? ACTION_ERROR_ID : undefined"
        >
          <Loader2 v-if="sending" class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          <span v-if="sendWait > 0" class="tabular-nums">{{ t("core.wait.retryIn", { wait: formatWait(sendWait) }) }}</span>
          <template v-else>{{ t("auth.verification.send") }}</template>
        </Button>
        <p v-if="actionError" :id="ACTION_ERROR_ID" class="min-w-0 text-xs text-destructive [overflow-wrap:anywhere]" role="alert">
          {{ actionError }}
        </p>
      </div>
      <Button type="button" variant="ghost" size="lg" class="w-full" :disabled="sending" @click="openCode(false)">
        {{ t("auth.verification.haveCode") }}
      </Button>
    </form>

    <form v-else novalidate class="grid min-w-0 gap-4 p-4" @submit.prevent="verify">
      <p class="min-w-0 text-sm [overflow-wrap:anywhere]" role="status">
        {{ t(codeSent ? "auth.verification.sent" : "auth.verification.enterCode", { email: address }) }}
      </p>
      <KratosFieldInput
        id="verification-code"
        v-model="code"
        name="code"
        type="text"
        inputmode="numeric"
        autocomplete="one-time-code"
        :label="t('auth.kratos.labels.code')"
        :placeholder="t('auth.verification.codePlaceholder')"
        :error="codeError"
        required
        autofocus
        size="lg"
      />
      <div class="grid min-w-0 gap-1.5">
        <Button
          type="submit"
          size="lg"
          class="w-full"
          :disabled="verifying || verifyWait > 0"
          :aria-describedby="actionError ? ACTION_ERROR_ID : undefined"
        >
          <Loader2 v-if="verifying" class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          <span v-if="verifyWait > 0" class="tabular-nums">{{ t("core.wait.retryIn", { wait: formatWait(verifyWait) }) }}</span>
          <template v-else>{{ t("auth.verification.submit") }}</template>
        </Button>
        <p v-if="actionError" :id="ACTION_ERROR_ID" class="min-w-0 text-xs text-destructive [overflow-wrap:anywhere]" role="alert">
          {{ actionError }}
        </p>
      </div>
      <Button type="button" variant="ghost" size="lg" class="w-full" :disabled="verifying" @click="openSend">
        {{ t("auth.verification.sendAgain") }}
      </Button>
    </form>

    <template v-if="step === 'send' || step === 'code'" #footer>
      <button
        type="button"
        class="underline-offset-4 hover:text-foreground hover:underline pointer-coarse:min-h-10"
        @click="changeAddress"
      >
        {{ t("auth.verification.wrongAddress") }}
      </button>
    </template>
  </AuthPageShell>
</template>
