<script setup lang="ts">
import { useI18n } from "vue-i18n"
import { toast } from "vue-sonner"
import { LucideCopy } from "lucide-vue-next"
import { Button } from "@/components/ui/button"
import ConfirmDialog from "@/shared/components/ConfirmDialog.vue"
import { copyTextToClipboard } from "@/lib/clipboard"

/**
 * The password a reset generated. It is shown exactly once, so only the
 * "handed over" button closes the dialog, and the caller then drops it.
 */
const props = defineProps<{
  password: string
  userName?: string
}>()

const emit = defineEmits<{ (event: "close"): void }>()

const { t } = useI18n()

async function copyPassword() {
  if (await copyTextToClipboard(props.password)) {
    toast.success(t("adminUsers.detail.dialog.temporaryPassword.copied"))
  } else {
    toast.error(t("adminUsers.common.copyFailed"))
  }
}
</script>

<template>
  <ConfirmDialog
    :open="password !== ''"
    non-dismissable
    :title="t('adminUsers.detail.dialog.temporaryPassword.title')"
    :description="t('adminUsers.detail.dialog.temporaryPassword.description', { name: userName })"
    :confirm-label="t('adminUsers.detail.dialog.temporaryPassword.confirm')"
    @update:open="emit('close')"
  >
    <div class="flex items-center justify-between gap-2 rounded-xl border bg-muted/40 px-3 py-2.5">
      <span class="min-w-0 font-mono text-sm text-foreground select-all [overflow-wrap:anywhere]" data-testid="admin-user-temporary-password">{{ password }}</span>
      <Button variant="outline" size="sm" class="shrink-0" @click="copyPassword">
        <LucideCopy class="size-4" aria-hidden="true" /> {{ t("adminUsers.detail.dialog.temporaryPassword.copy") }}
      </Button>
    </div>
  </ConfirmDialog>
</template>
