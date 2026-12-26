<script setup lang="ts">
import { computed, ref } from "vue"
import { useI18n } from "vue-i18n"
import { useEventListener, useTimeoutFn } from "@vueuse/core"
import { useKratosActionList } from "@/modules/auth/composables/useKratosActionList"
import { useKratosBrowserFlow, type KratosFlowMessage } from "@/modules/auth/composables/useKratosBrowserFlow"
import { KRATOS_RESEND_CODE_LABEL_ID } from "@/modules/auth/lib/kratos-labels"
import { resolveRecoveryStep } from "@/modules/auth/lib/recovery-flow"
import AuthPageShell from "@/modules/auth/components/AuthPageShell.vue"
import KratosAuthForm from "@/modules/auth/components/KratosAuthForm.vue"
import RecoveryEmailForm from "@/modules/auth/components/RecoveryEmailForm.vue"

const {
  flowId,
  loading,
  loadError,
  loadErrorStatus,
  fieldValues,
  fieldErrors,
  validateVisibleFields,
  generalMessages,
  hiddenFields,
  visibleFields,
  buttonFields,
  submitFields,
  submitLabel,
  action,
  flowState,
  method,
  invokeVisibleFieldAction,
  reloadFlow,
} = useKratosBrowserFlow("recovery", {
  // The backend begins every recovery: without a flow the page asks for the address.
  startFlow: () => undefined,
})
const { t } = useI18n()

const step = computed(() => resolveRecoveryStep({
  hasFlow: flowId.value !== "",
  loading: loading.value,
  failed: loadError.value !== "",
  failedStatus: loadErrorStatus.value,
  state: flowState.value,
  fieldNames: visibleFields.value.map((field) => field.name),
}))

function notice(key: string): KratosFlowMessage[] {
  return [{ key, id: null, text: t(key), tone: "error" }]
}

const requestMessages = computed<KratosFlowMessage[]>(() => {
  switch (step.value) {
    case "link-expired":
      return notice("auth.resetPassword.linkExpired")
    case "link-used":
      return notice("auth.resetPassword.linkUsed")
    case "address-after-flow":
      return [...generalMessages.value, ...visibleFields.value.flatMap((field) => field.messages)]
    default:
      return []
  }
})

// "验证" is the one button. Kratos adds a "resend" to a flow of its own, but
// the mail to use is the backend's: the link in the footer asks for that one.
const codeSubmitFields = computed(() => submitFields.value.filter((field) => field.labelId !== KRATOS_RESEND_CODE_LABEL_ID))
const orderedActions = useKratosActionList(codeSubmitFields, buttonFields)

// The browser posts the form itself, and the answer can take 15 seconds.
const posting = ref(false)
// Nothing tells the page that the person stopped the navigation, so it does not wait forever.
const { start: expectAnswer } = useTimeoutFn(() => {
  posting.value = false
}, 30_000, { immediate: false })

function handleSubmit(event: Event) {
  if (posting.value || !validateVisibleFields(event)) {
    event.preventDefault()
    return
  }
  // Not yet: a disabled button would be missing from what is about to be posted.
  setTimeout(() => {
    posting.value = true
    expectAnswer()
  })
}

// "Back" can bring the page back as it was left.
useEventListener(window, "pageshow", (event) => {
  if (event.persisted) posting.value = false
})

function setFieldValue(name: string, value: string) {
  fieldValues[name] = value
}
</script>

<template>
  <AuthPageShell
    :title="t('auth.resetPassword.title')" :description="t('auth.resetPassword.description')"
    :loading="step === 'loading'"
    :load-error="step === 'unreachable' ? t('auth.resetPassword.unreachable') : ''"
    :retry-label="t('core.loadError.retry')"
    @restart="reloadFlow"
  >
    <KratosAuthForm
      v-if="step === 'code'"
      :action="action"
      :method="method"
      :hidden-fields="hiddenFields"
      :messages="generalMessages"
      :fields="visibleFields"
      :actions="orderedActions"
      :values="fieldValues"
      :errors="fieldErrors"
      :ready="action !== ''"
      :posting="posting"
      :alternatives-label="t('auth.common.otherMethods')"
      :fallback-submit-label="submitLabel || t('auth.resetPassword.submit')"
      @submit="handleSubmit"
      @trigger="invokeVisibleFieldAction"
      @update:value="setFieldValue"
    />
    <RecoveryEmailForm v-else :messages="requestMessages" />

    <template v-if="step !== 'loading'" #footer>
      <router-link to="/user/login" class="font-medium text-foreground underline-offset-4 hover:underline">
        {{ t("auth.register.goLogin") }}
      </router-link>
      <router-link v-if="step === 'code'" to="/user/recovery" class="underline-offset-4 hover:text-foreground hover:underline">
        {{ t("auth.resetPassword.resend") }}
      </router-link>
    </template>
  </AuthPageShell>
</template>
