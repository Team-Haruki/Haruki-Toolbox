<script setup lang="ts">
import { nextTick, ref, useTemplateRef, watch } from "vue"
import { useI18n } from "vue-i18n"
import { Loader2 } from "lucide-vue-next"
import { Button } from "@/components/ui/button"
import { runAsyncAction } from "@/composables/useAsyncAction"
import { useTurnstileToken } from "@/composables/useTurnstileToken"
import { CLOUDFLARE_TURNSTILE_ENABLED } from "@/config/turnstile"
import { describeError } from "@/lib/error-utils"
import Turnstile from "@/shared/components/Turnstile.vue"
import { sendRecoveryEmail } from "@/modules/auth/api/recovery"
import KratosFieldInput from "@/modules/auth/components/KratosFieldInput.vue"
import KratosFlowMessages from "@/modules/auth/components/KratosFlowMessages.vue"
import type { KratosFlowMessage } from "@/modules/auth/composables/useKratosBrowserFlow"
import { isRecoveryAddress } from "@/modules/auth/lib/recovery-flow"

/**
 * The first step of account recovery: the address to mail. The backend sends
 * the mail, whose link opens the page again with the form for the code. What
 * is shown afterwards never says whether the address has an account.
 */
defineProps<{
  /** Why the person is here again (an expired link, a refused code). */
  messages: KratosFlowMessage[]
}>()

const { t } = useI18n()
const email = ref("")
const emailError = ref("")
const sendError = ref("")
const sending = ref(false)
/** The address of the last mail; the form is back when it is empty. */
const sentTo = ref("")
const sentPanel = useTemplateRef<HTMLDivElement>("sentPanel")
const {
  turnstileToken,
  onTurnstileVerify,
  onTurnstileInvalid,
  resetTurnstileState,
  triggerTurnstile,
} = useTurnstileToken()

const SEND_ERROR_ID = "recovery-send-error"

watch(email, () => {
  emailError.value = ""
  sendError.value = ""
})

async function send() {
  const address = email.value.trim()
  if (!isRecoveryAddress(address)) {
    emailError.value = t(address ? "auth.kratos.reasons.invalidEmail" : "auth.validation.required")
    return
  }
  if (CLOUDFLARE_TURNSTILE_ENABLED && !turnstileToken.value) {
    sendError.value = t("turnstile.required")
    triggerTurnstile()
    return
  }

  await runAsyncAction(sending, async () => {
    sendError.value = ""
    await sendRecoveryEmail(address, turnstileToken.value ?? undefined)
    return address
  }, {
    errorTitle: t("auth.resetPassword.sendFailed"),
    onSuccess: async (sentAddress) => {
      sentTo.value = sentAddress
      await nextTick()
      sentPanel.value?.focus()
    },
    onError(error) {
      sendError.value = describeError(error, t("auth.resetPassword.sendFailed")).message
      resetTurnstileState()
    },
  })
}

function sendAgain() {
  onTurnstileInvalid()
  sentTo.value = ""
}
</script>

<template>
  <div v-if="sentTo" ref="sentPanel" tabindex="-1" class="grid min-w-0 gap-4 p-4 outline-none">
    <KratosFlowMessages
      :messages="[{ key: 'sent', id: null, text: t('auth.resetPassword.sent', { email: sentTo }), tone: 'success' }]"
    />
    <Button type="button" variant="outline" size="lg" class="w-full" @click="sendAgain">
      {{ t("auth.resetPassword.sendAgain") }}
    </Button>
  </div>
  <form v-else novalidate class="divide-y divide-border/60" @submit.prevent="send">
    <div v-if="messages.length > 0" class="grid min-w-0 gap-3 p-4">
      <KratosFlowMessages :messages="messages" />
    </div>
    <div class="grid min-w-0 gap-4 p-4">
      <KratosFieldInput
        id="recovery-email"
        v-model="email"
        name="email"
        type="email"
        autocomplete="email"
        :label="t('auth.login.emailLabel')"
        :placeholder="t('auth.login.emailPlaceholder')"
        :error="emailError"
        required
        autofocus
        size="lg"
      />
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
          :disabled="sending"
          :aria-describedby="sendError ? SEND_ERROR_ID : undefined"
        >
          <Loader2 v-if="sending" class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          {{ t("auth.resetPassword.send") }}
        </Button>
        <p v-if="sendError" :id="SEND_ERROR_ID" class="min-w-0 text-xs text-destructive [overflow-wrap:anywhere]" role="alert">
          {{ sendError }}
        </p>
      </div>
    </div>
  </form>
</template>
