<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from "vue"
import type { UploadDataType } from "@/types"
import { useI18n } from "vue-i18n"
import { RouterLink, useRoute } from "vue-router"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card"
import UploadPanelHeader from "@/modules/tools/components/upload/UploadPanelHeader.vue"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { formatWait } from "@/lib/retry-after"
import FieldError from "@/shared/components/FieldError.vue"
import GameAccountOption from "@/shared/components/GameAccountOption.vue"
import type { UploadTargetAccount } from "@/modules/tools/lib/upload-targets"
import type { UploadDisabledReasonKind } from "@/modules/tools/composables/useUploadDataAccounts"
import {
  Database,
  FileUp,
  FolderOpen,
  Loader2,
  LogIn,
  LucideAlertTriangle,
  LucideRefreshCw,
  LucideShieldAlert,
  UploadCloud,
} from "lucide-vue-next"

const props = withDefaults(
  defineProps<{
    dataType: UploadDataType
    uploadAccounts: UploadTargetAccount[]
    selectedAccount: UploadTargetAccount | null
    selectedAccountKey: string | null
    selectedFileName: string
    fileError: string
    /** Seconds until the server takes the refused upload again. */
    retryWaitSeconds: number
    targetsLoading: boolean
    targetsFailed: boolean
    canShowMySekaiDataType: boolean
    canSelectSuiteDataType: boolean
    canSelectMySekaiDataType: boolean
    disabledReason: string | null
    disabledReasonKind: UploadDisabledReasonKind | null
    isCnMySekaiForbidden: boolean
    isSubmittingFile: boolean
    uploadProgress: number
    uploadStatus: string
  }>(),
  {
    selectedAccountKey: null,
    disabledReason: null,
    disabledReasonKind: null,
  }
)

const { t, locale } = useI18n()
const route = useRoute()

const FILE_INPUT_ID = "file-upload"
const FILE_ERROR_ID = "file-upload-error"
const fileInput = ref<HTMLInputElement | null>(null)

function openFilePicker() {
  if (controlsDisabled.value) return
  fileInput.value?.click()
}

// Desktop users used to drop the file onto the native file control; the styled
// picker hides that control, so the whole field accepts drops again.
const isDragOver = ref(false)
let dragDepth = 0

function carriesFiles(event: DragEvent): boolean {
  return Array.from(event.dataTransfer?.types ?? []).includes("Files")
}

function onDragEnter(event: DragEvent) {
  if (controlsDisabled.value || !carriesFiles(event)) return
  event.preventDefault()
  dragDepth += 1
  isDragOver.value = true
}

function onDragOver(event: DragEvent) {
  if (controlsDisabled.value || !carriesFiles(event)) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = "copy"
}

function onDragLeave() {
  dragDepth = Math.max(0, dragDepth - 1)
  if (dragDepth === 0) isDragOver.value = false
}

function onDrop(event: DragEvent) {
  dragDepth = 0
  isDragOver.value = false
  if (controlsDisabled.value) return
  const files = event.dataTransfer?.files
  if (!files || files.length === 0) return
  event.preventDefault()
  const input = fileInput.value
  if (!input) return
  // Hand the file to the hidden input so the existing change path picks it up.
  input.files = files
  input.dispatchEvent(new Event("change", { bubbles: true }))
}

// A file that misses the field would otherwise replace the page with itself.
function blockPageDrop(event: DragEvent) {
  if (carriesFiles(event)) event.preventDefault()
}

onMounted(() => {
  window.addEventListener("dragover", blockPageDrop)
  window.addEventListener("drop", blockPageDrop)
})

onBeforeUnmount(() => {
  window.removeEventListener("dragover", blockPageDrop)
  window.removeEventListener("drop", blockPageDrop)
})

const ownAccounts = computed(() => props.uploadAccounts.filter((account) => account.ownership === "own"))
const grantedAccounts = computed(() => props.uploadAccounts.filter((account) => account.ownership === "granted"))
const isGrantedTarget = computed(() => props.selectedAccount?.ownership === "granted")
const controlsDisabled = computed(() => !!props.disabledReason || props.targetsLoading)
const loginRoute = computed(() => ({ name: "user.login", query: { redirect: route.fullPath } }))

const emit = defineEmits<{
  (event: "update:dataType", value: UploadDataType): void
  (event: "update:selectedAccountKey", value: string | null): void
  (event: "fileChange", payload: Event): void
  (event: "refreshTargets"): void
  (event: "submit"): void
}>()

function handleAccountChange(value: unknown) {
  emit("update:selectedAccountKey", typeof value === "string" && value !== "" ? value : null)
}

function handleDataTypeChange(value: unknown) {
  if (value === "suite" && props.canSelectSuiteDataType) {
    emit("update:dataType", value)
  } else if (value === "mysekai" && props.canSelectMySekaiDataType) {
    emit("update:dataType", value)
  }
}

function accountOptionTitle(account: UploadTargetAccount): string | undefined {
  return account.canUpload ? undefined : t("tools.uploadData.fileTab.accountNotWritable")
}
</script>

<template>
  <Card class="dark:green">
    <CardHeader>
      <UploadPanelHeader :icon="FileUp" :title="t('tools.uploadData.fileTab.title')" :description="t('tools.uploadData.fileTab.description')" />
    </CardHeader>
    <CardContent>
      <!-- "Sign in first" is a plain next step, not a failure: it stays neutral. -->
      <Alert
        v-if="disabledReason"
        :variant="disabledReasonKind === 'loginRequired' ? 'default' : 'destructive'"
        :class="['mb-3', disabledReasonKind === 'loginRequired' ? 'bg-muted/20' : '']"
        data-testid="file-tab-unavailable"
        :data-kind="disabledReasonKind ?? undefined"
      >
        <LogIn v-if="disabledReasonKind === 'loginRequired'" class="h-5 w-5" />
        <LucideAlertTriangle v-else class="h-5 w-5" />
        <AlertTitle>{{ disabledReasonKind === 'loginRequired' ? t("tools.uploadData.fileTab.loginRequiredTitle") : t("tools.uploadData.fileTab.unavailableTitle") }}</AlertTitle>
        <AlertDescription class="space-y-2">
          <p>{{ disabledReason }}</p>
          <!-- The next step, not just the reason. -->
          <Button v-if="disabledReasonKind === 'loginRequired'" as-child variant="outline" size="sm">
            <RouterLink :to="loginRoute">{{ t("tools.uploadData.fileTab.actions.goLogin") }}</RouterLink>
          </Button>
          <Button v-else-if="disabledReasonKind" as-child variant="outline" size="sm">
            <RouterLink to="/user/game-account-bindings">{{ t("tools.uploadData.fileTab.actions.goBind") }}</RouterLink>
          </Button>
        </AlertDescription>
      </Alert>
      <Alert v-else-if="isCnMySekaiForbidden" variant="destructive" class="mb-3">
        <LucideShieldAlert class="h-5 w-5" />
        <AlertTitle>{{ t("tools.uploadData.fileTab.forbiddenTitle") }}</AlertTitle>
        <AlertDescription>{{ t("tools.uploadData.fileTab.forbiddenDescription") }}</AlertDescription>
      </Alert>
      <Alert v-if="targetsFailed" variant="default" class="mb-3 bg-muted/20">
        <LucideAlertTriangle class="h-5 w-5" />
        <AlertTitle>{{ t("tools.uploadData.fileTab.targetsFailedTitle") }}</AlertTitle>
        <AlertDescription>{{ t("tools.uploadData.fileTab.targetsFailedDescription") }}</AlertDescription>
      </Alert>
      <form id="upload-data-file-form" @submit.prevent="emit('submit')">
        <div class="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2">
          <div class="flex min-w-0 flex-col space-y-1.5 sm:col-span-2">
            <Label :for="FILE_INPUT_ID">{{ t("tools.uploadData.fileTab.fields.file") }}</Label>
            <!-- Styled picker: the native control's label is browser-language, not ours.
                 A real button (not a label) so the disabled state is visible and announced. -->
            <div
              class="flex flex-wrap items-center gap-2 rounded-md border px-3 py-2 transition-colors"
              :class="isDragOver ? 'border-dashed border-primary bg-primary/5' : ''"
              data-testid="upload-drop-zone"
              :data-drag-over="isDragOver ? 'true' : undefined"
              @dragenter="onDragEnter"
              @dragover="onDragOver"
              @dragleave="onDragLeave"
              @drop="onDrop"
            >
              <Button
                type="button"
                variant="outline"
                size="sm"
                :disabled="controlsDisabled"
                :aria-describedby="fileError ? FILE_ERROR_ID : undefined"
                @click="openFilePicker"
              >
                <FolderOpen class="h-4 w-4" aria-hidden="true" />
                {{ t("tools.uploadData.fileTab.fields.chooseFile") }}
              </Button>
              <span
                class="min-w-0 flex-1 truncate text-sm"
                :class="selectedFileName ? 'text-foreground' : 'text-muted-foreground'"
                data-testid="upload-file-name"
              >
                {{ isDragOver ? t("tools.uploadData.fileTab.fields.dropActive") : (selectedFileName || t("tools.uploadData.fileTab.fields.noFile")) }}
              </span>
              <input
                :id="FILE_INPUT_ID"
                ref="fileInput"
                type="file"
                class="sr-only"
                tabindex="-1"
                :disabled="controlsDisabled"
                @change="emit('fileChange', $event)"
              />
            </div>
            <FieldError :id="FILE_ERROR_ID" :message="fileError" />
          </div>
          <div class="flex min-w-0 flex-col space-y-1.5">
            <div class="flex min-h-7 flex-wrap items-center justify-between gap-2 pointer-coarse:min-h-10">
              <Label for="account-select">{{ t("tools.uploadData.fileTab.fields.account") }}</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                class="h-7 px-2 text-xs"
                :disabled="targetsLoading"
                :title="t('tools.uploadData.fileTab.refreshTargets')"
                @click="emit('refreshTargets')"
              >
                <LucideRefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': targetsLoading }" />
                {{ t("tools.uploadData.fileTab.refreshTargets") }}
              </Button>
            </div>
            <Select :key="locale"
              id="account-select"
              :model-value="selectedAccountKey ?? ''"
              :disabled="controlsDisabled"
              @update:model-value="handleAccountChange"
            >
              <SelectTrigger class="w-full">
                <GameAccountOption
                  v-if="selectedAccount"
                  :server="selectedAccount.server"
                  :user-id="selectedAccount.uid"
                  :verified="selectedAccount.verified"
                  :is-default="selectedAccount.isDefault"
                  :ownership="selectedAccount.ownership"
                />
                <span v-else class="text-sm text-muted-foreground">
                  {{ targetsLoading ? t("tools.uploadData.fileTab.targetsLoading") : t("tools.uploadData.fileTab.fields.accountPlaceholder") }}
                </span>
              </SelectTrigger>
              <SelectContent>
                <template v-if="grantedAccounts.length === 0">
                  <SelectItem
                    v-for="acc in ownAccounts"
                    :key="acc.key"
                    :value="acc.key"
                    :disabled="!acc.canUpload"
                    :title="accountOptionTitle(acc)"
                  >
                    <GameAccountOption
                      :server="acc.server"
                      :user-id="acc.uid"
                      :verified="acc.verified"
                      :is-default="acc.isDefault"
                    />
                    <Badge v-if="!acc.canUpload" size="sm" variant="muted" class="ml-2">{{ t("tools.uploadData.fileTab.unavailableChip") }}</Badge>
                  </SelectItem>
                </template>
                <template v-else>
                  <SelectGroup v-if="ownAccounts.length > 0">
                    <SelectLabel class="text-xs text-muted-foreground">{{ t("gameAccountSelect.groups.own") }}</SelectLabel>
                    <SelectItem
                      v-for="acc in ownAccounts"
                      :key="acc.key"
                      :value="acc.key"
                      :disabled="!acc.canUpload"
                      :title="accountOptionTitle(acc)"
                    >
                      <GameAccountOption
                        :server="acc.server"
                        :user-id="acc.uid"
                        :verified="acc.verified"
                        :is-default="acc.isDefault"
                      />
                      <Badge v-if="!acc.canUpload" size="sm" variant="muted" class="ml-2">{{ t("tools.uploadData.fileTab.unavailableChip") }}</Badge>
                    </SelectItem>
                  </SelectGroup>
                  <SelectGroup>
                    <SelectLabel class="text-xs text-muted-foreground">{{ t("gameAccountSelect.groups.granted") }}</SelectLabel>
                    <SelectItem
                      v-for="acc in grantedAccounts"
                      :key="acc.key"
                      :value="acc.key"
                      :disabled="!acc.canUpload"
                      :title="accountOptionTitle(acc)"
                    >
                      <GameAccountOption
                        :server="acc.server"
                        :user-id="acc.uid"
                        :verified="acc.verified"
                        ownership="granted"
                      />
                      <Badge v-if="!acc.canUpload" size="sm" variant="muted" class="ml-2">{{ t("tools.uploadData.fileTab.unavailableChip") }}</Badge>
                    </SelectItem>
                  </SelectGroup>
                </template>
              </SelectContent>
            </Select>
            <p v-if="selectedAccount && !selectedAccount.canUpload" class="text-xs text-destructive" role="alert">
              {{ t("tools.uploadData.fileTab.accountNotWritable") }}
            </p>
            <p v-else-if="isGrantedTarget" class="text-xs text-muted-foreground">
              {{ t("tools.uploadData.fileTab.grantedTargetNotice") }}
            </p>
            <p v-else-if="uploadAccounts.some((account) => !account.canUpload)" class="text-xs text-muted-foreground">
              {{ t("tools.uploadData.fileTab.someAccountsUnavailable") }}
            </p>
          </div>
          <div class="flex min-w-0 flex-col space-y-1.5">
            <div class="flex min-h-7 items-center pointer-coarse:min-h-10">
              <Label for="data-type-select">{{ t("tools.uploadData.fileTab.fields.dataType") }}</Label>
            </div>
            <div class="relative min-w-0 w-full items-center">
              <Select :key="locale"
                id="data-type-select"
                :model-value="dataType"
                :disabled="controlsDisabled"
                @update:model-value="handleDataTypeChange"
              >
                <SelectTrigger class="w-full pl-10">
                  <SelectValue :placeholder="t('tools.uploadData.fileTab.fields.dataTypePlaceholder')" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="suite" :disabled="!canSelectSuiteDataType">
                    {{ t("tools.uploadData.dataTypes.suite") }}
                  </SelectItem>
                  <SelectItem v-if="canShowMySekaiDataType" value="mysekai" :disabled="!canSelectMySekaiDataType">
                    {{ t("tools.uploadData.dataTypes.mysekai") }}
                  </SelectItem>
                </SelectContent>
              </Select>
              <span class="absolute start-0 inset-y-0 flex items-center justify-center px-2 pointer-events-none">
                <Database class="size-4 text-muted-foreground" />
              </span>
            </div>
            <p
              v-if="selectedAccount?.canUpload && (!canSelectSuiteDataType || (canShowMySekaiDataType && !canSelectMySekaiDataType && selectedAccount.server !== 'cn'))"
              class="text-xs text-muted-foreground"
            >
              {{ t("tools.uploadData.fileTab.dataTypeLimited") }}
            </p>
          </div>
        </div>
      </form>
    </CardContent>
    <CardFooter class="flex items-center justify-end">
      <Button
        type="submit"
        form="upload-data-file-form"
        variant="default"
        :disabled="isSubmittingFile || !!fileError || retryWaitSeconds > 0 || controlsDisabled || isCnMySekaiForbidden || !selectedAccount?.canUpload"
        data-testid="upload-submit"
      >
        <Loader2 v-if="isSubmittingFile" class="mr-2 h-4 w-4 animate-spin" />
        <UploadCloud v-else class="mr-2 h-4 w-4" />
        <template v-if="isSubmittingFile">{{ t("tools.uploadData.fileTab.submitting") }}</template>
        <span v-else-if="retryWaitSeconds > 0" class="tabular-nums">{{ t("core.wait.retryIn", { wait: formatWait(retryWaitSeconds) }) }}</span>
        <template v-else>{{ t("tools.uploadData.fileTab.submit") }}</template>
      </Button>
    </CardFooter>
    <div v-if="isSubmittingFile || uploadStatus" class="w-full px-6">
      <Progress :model-value="uploadProgress" class="w-full h-3 rounded" />
      <div class="flex justify-between mt-2 text-sm font-medium">
        <span>{{ uploadStatus }}</span>
        <span v-if="isSubmittingFile">{{ uploadProgress }}%</span>
      </div>
    </div>
  </Card>
</template>
