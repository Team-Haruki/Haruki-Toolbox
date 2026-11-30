<script setup lang="ts">
import { useI18n } from "vue-i18n"
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import type { InheritCaptchaStatus } from "@/modules/tools/lib/inherit-captcha"

defineProps<{
  open: boolean
  url: string
  status: "solving" | InheritCaptchaStatus
}>()

const emit = defineEmits<{
  (event: "update:open", value: boolean): void
}>()

const { t } = useI18n()

function onOpenChange(value: boolean) {
  if (!value) emit("update:open", false)
}
</script>

<template>
  <Dialog :open="open" @update:open="onOpenChange">
    <DialogContent data-testid="inherit-captcha-dialog" class="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{{ t("tools.uploadData.inheritTab.captcha.title") }}</DialogTitle>
        <DialogDescription>{{ t("tools.uploadData.inheritTab.captcha.description") }}</DialogDescription>
      </DialogHeader>
      <DialogBody>
        <iframe
          v-if="open && url"
          :src="url"
          :title="t('tools.uploadData.inheritTab.captcha.title')"
          class="h-80 w-full rounded-md border bg-background"
          referrerpolicy="no-referrer"
        />
        <p v-if="status === 'store_failed'" class="mt-2 text-sm text-destructive" data-testid="inherit-captcha-store-failed">
          {{ t("tools.uploadData.inheritTab.captcha.storeFailed") }}
        </p>
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" @click="onOpenChange(false)">{{ t("tools.uploadData.inheritTab.captcha.close") }}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
