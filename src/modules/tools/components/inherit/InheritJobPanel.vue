<script setup lang="ts">
import { computed } from "vue"
import { useI18n } from "vue-i18n"
import { toast } from "vue-sonner"
import {
  CircleCheck,
  CircleX,
  Info,
  Loader2,
  LucideAlertTriangle,
  RefreshCw,
  ServerCog,
  ShieldCheck,
  Vault,
  Wifi,
  WifiOff,
  X,
} from "lucide-vue-next"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import UploadPanelHeader from "@/modules/tools/components/upload/UploadPanelHeader.vue"
import { toInheritApiError } from "@/modules/tools/api/inherit"
import {
  canCancelJob,
  enteredCodeValidity,
  findJobStep,
  hasJobWarning,
  isNewCodeUnsaved,
  isPhotoMissing,
  isTerminalJobStatus,
  type InheritJob,
  type InheritNewCode,
} from "@/modules/tools/lib/inherit-job"
import type { InheritConnectionState } from "@/modules/tools/lib/inherit-job-connection"
import type { InheritUnlockInput, InheritVaultKeyStatus } from "@/modules/tools/lib/inherit-vault"
import { describeInheritApiError, describeJobError, describeJobWarning } from "@/modules/tools/lib/inherit-messages"
import InheritJobConfirm from "@/modules/tools/components/inherit/InheritJobConfirm.vue"
import InheritJobSteps from "@/modules/tools/components/inherit/InheritJobSteps.vue"
import InheritJobPhases from "@/modules/tools/components/inherit/InheritJobPhases.vue"
import InheritNewCodeCard from "@/modules/tools/components/inherit/InheritNewCodeCard.vue"
import InheritPhotoGuide from "@/modules/tools/components/inherit/InheritPhotoGuide.vue"

const props = defineProps<{
  job: InheritJob
  newCode: InheritNewCode | null
  codeAcknowledged: boolean
  connectionState: InheritConnectionState
  commandPending: "confirm" | "cancel" | null
  expired: boolean
  canDismiss: boolean
  /** The live vault key status, for the confirm step's password-or-PIN choice. */
  keyStatus: InheritVaultKeyStatus | null
  onConfirm: (unlock: InheritUnlockInput) => Promise<void>
  onCancel: () => Promise<void>
}>()

const emit = defineEmits<{
  (event: "acknowledge"): void
  (event: "dismiss"): void
  (event: "refresh"): void
  (event: "go-vault"): void
  (event: "reset-vault"): void
  (event: "open-captcha"): void
}>()

const { t } = useI18n()

const STATUS_VARIANT = {
  running: "sky",
  awaiting_confirm: "amber",
  solving_captcha: "sky",
  awaiting_captcha: "amber",
  succeeded: "emerald",
  failed: "destructive",
  cancelled: "muted",
  expired: "muted",
} as const

const terminal = computed(() => isTerminalJobStatus(props.job.status))
// An expired record is not "in progress" any more, whatever its last snapshot said.
const statusKey = computed<keyof typeof STATUS_VARIANT>(() => props.expired && !terminal.value ? "expired" : props.job.status)
const awaitingCaptcha = computed(() => props.job.status === "awaiting_captcha" && !props.expired)
// A job waiting for the CAPTCHA has not sent the call it waits for, so it can
// still be stopped, even after the confirmation.
const showCancel = computed(() => awaitingCaptcha.value || ((props.job.status === "running" || props.job.status === "solving_captcha") && canCancelJob(props.job)))
const codeUnsaved = computed(() => isNewCodeUnsaved(props.job))
const codeInVault = computed(() => findJobStep(props.job, "vault_store_code")?.status === "done")
const issueFailed = computed(() => hasJobWarning(props.job, "issue_code_failed"))
const otherWarnings = computed(() => props.job.warnings.filter((warning) =>
  warning.code !== "issue_code_failed" && !(warning.code === "vault_store_failed" && props.newCode)))
const validity = computed(() => enteredCodeValidity(props.job))
const photoMissing = computed(() => isPhotoMissing(props.job))
const connectionLive = computed(() => props.connectionState === "live")

/**
 * How loud a stopped job is: danger only when the entered code is or may be
 * gone with nothing to show for it (the transfer may have happened unseen), a
 * warning for other failures, plain for a cancellation.
 */
const failureTone = computed<"danger" | "warning" | "info">(() => {
  if (props.job.status !== "failed") return "info"
  return props.job.error?.code === "execute_uncertain" || props.job.error?.code === "credential_lost" ? "danger" : "warning"
})

const summary = computed(() => t("tools.uploadData.inheritJob.summary", {
  server: t(`tools.uploadData.region.${props.job.server}`),
  dataType: t(`tools.uploadData.dataTypes.${props.job.uploadType}`),
}))

async function cancelRunning() {
  try {
    await props.onCancel()
    toast.success(t("tools.uploadData.inheritJob.toast.cancelled"))
  } catch (error) {
    toast.error(describeInheritApiError(t, toInheritApiError(error)))
  }
}

async function cancelFromConfirm() {
  await props.onCancel()
  toast.success(t("tools.uploadData.inheritJob.toast.cancelled"))
}

function dismiss() {
  if (!props.canDismiss) {
    toast.warning(t("tools.uploadData.inheritJob.ackRequired"))
    return
  }
  emit("dismiss")
}
</script>

<template>
  <Card
    id="inherit-job"
    tabindex="-1"
    class="scroll-mt-20 outline-none"
    aria-labelledby="inherit-job-title"
    data-testid="inherit-job"
    :data-job-status="job.status"
    :data-expired="expired ? 'true' : undefined"
  >
    <CardHeader>
      <UploadPanelHeader :icon="ServerCog" :title="t('tools.uploadData.inheritJob.title')" :description="summary" title-id="inherit-job-title">
        <template #action>
          <Badge :variant="STATUS_VARIANT[statusKey]" data-testid="inherit-job-status" :data-status="statusKey">
            {{ t(`tools.uploadData.inheritJob.status.${statusKey}`) }}
          </Badge>
          <Badge
            v-if="!terminal && !expired"
            :variant="connectionLive ? 'emerald' : 'muted'"
            size="sm"
            data-testid="inherit-job-connection"
            :data-state="connectionState"
          >
            <Wifi v-if="connectionLive" />
            <WifiOff v-else-if="connectionState === 'polling'" />
            <Loader2 v-else class="animate-spin" />
            {{ t(`tools.uploadData.inheritJob.connection.${connectionState}`) }}
          </Badge>
        </template>
      </UploadPanelHeader>
    </CardHeader>

    <CardContent class="space-y-4">
      <InheritJobPhases :job="job" />

      <InheritPhotoGuide v-if="photoMissing" :has-new-code="newCode !== null" @go-vault="emit('go-vault')" />

      <InheritNewCodeCard
        v-if="newCode"
        :inherit-id="newCode.inheritId"
        :password="newCode.password"
        :expires-at="newCode.expiresAt"
        :unsaved="codeUnsaved"
        :saved-to-vault="codeInVault"
        :acknowledged="codeAcknowledged"
        next-steps
        id-prefix="inherit-job-code"
        @acknowledge="emit('acknowledge')"
      />

      <Alert v-if="issueFailed" variant="destructive" class="border-destructive/50 bg-destructive/5" data-testid="inherit-issue-failed">
        <LucideAlertTriangle />
        <AlertTitle>{{ t("tools.uploadData.inheritJob.issueFailedTitle") }}</AlertTitle>
        <AlertDescription class="space-y-2">
          <p>{{ describeJobWarning(t, { code: "issue_code_failed", message: "" }) }}</p>
          <Button type="button" size="sm" variant="destructive" @click="emit('go-vault')">
            <Vault class="size-4" />
            {{ t("tools.uploadData.inheritJob.actions.goVault") }}
          </Button>
        </AlertDescription>
      </Alert>

      <Alert
        v-for="warning in otherWarnings"
        :key="warning.code"
        :variant="warning.code === 'vault_store_failed' ? 'destructive' : 'default'"
        data-testid="inherit-job-warning"
        :data-code="warning.code"
      >
        <LucideAlertTriangle v-if="warning.code === 'vault_store_failed'" />
        <Info v-else />
        <AlertDescription>{{ describeJobWarning(t, warning) }}</AlertDescription>
      </Alert>

      <InheritJobConfirm
        v-if="job.status === 'awaiting_confirm' && !expired"
        :job="job"
        :key-status="keyStatus"
        :pending="commandPending"
        :on-confirm="onConfirm"
        :on-cancel="cancelFromConfirm"
        @reset-vault="emit('reset-vault')"
      />

      <Alert
        v-if="awaitingCaptcha"
        class="border-amber-500/40 bg-amber-500/5 text-amber-900 dark:text-amber-100"
        data-testid="inherit-captcha-pending"
      >
        <ShieldCheck />
        <AlertTitle>{{ t("tools.uploadData.inheritTab.captcha.pendingTitle") }}</AlertTitle>
        <AlertDescription class="space-y-2 text-current">
          <p>{{ t("tools.uploadData.inheritTab.captcha.pendingDescription") }}</p>
          <Button type="button" size="sm" data-testid="inherit-captcha-open" @click="emit('open-captcha')">
            <ShieldCheck class="size-4" />
            {{ t("tools.uploadData.inheritTab.captcha.open") }}
          </Button>
        </AlertDescription>
      </Alert>

      <Alert v-if="job.status === 'succeeded'" class="border-emerald-500/40 bg-emerald-500/5 text-emerald-900 dark:text-emerald-100">
        <CircleCheck />
        <AlertTitle>{{ t("tools.uploadData.inheritJob.succeededTitle") }}</AlertTitle>
        <AlertDescription class="text-current">{{ t("tools.uploadData.inheritJob.succeededDescription") }}</AlertDescription>
      </Alert>

      <Alert
        v-else-if="(job.status === 'failed' || job.status === 'cancelled') && job.error && !photoMissing"
        :variant="failureTone === 'danger' ? 'destructive' : 'default'"
        :class="failureTone === 'danger' ? 'border-destructive/50 bg-destructive/5' : failureTone === 'warning' ? 'border-amber-500/40 bg-amber-500/5 text-amber-900 dark:text-amber-100' : ''"
        :data-tone="failureTone"
        data-testid="inherit-job-error"
        :data-code="job.error.code"
      >
        <CircleX v-if="failureTone === 'danger'" />
        <LucideAlertTriangle v-else-if="failureTone === 'warning'" />
        <Info v-else />
        <AlertTitle>
          {{ job.status === "failed" ? t("tools.uploadData.inheritJob.errorTitle") : t("tools.uploadData.inheritJob.cancelledTitle") }}
        </AlertTitle>
        <AlertDescription :class="['space-y-1', failureTone === 'warning' ? 'text-current' : '']">
          <p>{{ describeJobError(t, job.error, job) }}</p>
          <p v-if="validity" class="font-medium" data-testid="inherit-code-validity" :data-validity="validity">
            {{ t(`tools.uploadData.inheritJob.codeValidity.${validity}`) }}
          </p>
          <Button v-if="job.error.code === 'execute_uncertain' || job.error.code === 'login_failed'" type="button" size="sm" variant="outline" class="mt-1" @click="emit('go-vault')">
            <Vault class="size-4" />
            {{ t("tools.uploadData.inheritJob.actions.goVault") }}
          </Button>
        </AlertDescription>
      </Alert>

      <Alert v-if="expired">
        <Info />
        <AlertDescription>{{ t("tools.uploadData.inheritJob.expired") }}</AlertDescription>
      </Alert>

      <InheritJobSteps :job="job" :frozen="expired" />
    </CardContent>

    <CardFooter class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <Button v-if="!terminal && !expired && !connectionLive" type="button" variant="ghost" size="sm" @click="emit('refresh')">
        <RefreshCw class="size-4" />
        {{ t("tools.uploadData.inheritJob.actions.refresh") }}
      </Button>
      <Button v-if="showCancel" type="button" variant="outline" :disabled="commandPending !== null" @click="cancelRunning">
        <Loader2 v-if="commandPending === 'cancel'" class="size-4 animate-spin" />
        <X v-else class="size-4" />
        {{ t("tools.uploadData.inheritJob.confirm.cancel") }}
      </Button>
      <Button v-if="terminal || expired" type="button" :variant="canDismiss ? 'default' : 'outline'" :aria-disabled="!canDismiss || undefined" @click="dismiss">
        {{ t("tools.uploadData.inheritJob.actions.startNew") }}
      </Button>
    </CardFooter>
  </Card>
</template>
