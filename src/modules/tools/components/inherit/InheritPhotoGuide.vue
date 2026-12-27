<script setup lang="ts">
import { useI18n } from "vue-i18n"
import { Camera, Vault } from "lucide-vue-next"
import { Button } from "@/components/ui/button"

/**
 * Stands above everything else when the MySekai data was refused because the
 * account has no photo yet: the owner has to play on, and another try before
 * that only uses up another code.
 */
defineProps<{
  /** The new code is shown below; without it the owner gets one from the vault. */
  hasNewCode: boolean
}>()

const emit = defineEmits<{ (event: "go-vault"): void }>()

const { t } = useI18n()
</script>

<template>
  <section
    id="inherit-photo-guide"
    tabindex="-1"
    class="scroll-mt-20 rounded-xl border-2 border-amber-500 bg-amber-500/10 p-4 text-amber-950 outline-none sm:p-5 dark:text-amber-50"
    aria-labelledby="inherit-photo-guide-title"
    data-testid="inherit-photo-guide"
  >
    <div class="flex items-start gap-3">
      <span class="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white dark:text-amber-950">
        <Camera class="size-5" aria-hidden="true" />
      </span>
      <div class="min-w-0 space-y-1">
        <h3 id="inherit-photo-guide-title" class="text-base font-semibold sm:text-lg">
          {{ t("tools.uploadData.inheritJob.photoGuide.title") }}
        </h3>
        <p class="text-sm font-medium">{{ t("tools.uploadData.inheritJob.errors.mysekai_photo_missing") }}</p>
      </div>
    </div>

    <ol class="mt-4 list-decimal space-y-1.5 ps-5 text-sm">
      <li>{{ hasNewCode ? t("tools.uploadData.inheritJob.photoGuide.restore") : t("tools.uploadData.inheritJob.photoGuide.restoreFromVault") }}</li>
      <li>{{ t("tools.uploadData.inheritJob.photoGuide.takePhoto") }}</li>
      <li>{{ t("tools.uploadData.inheritJob.photoGuide.uploadAgain") }}</li>
    </ol>
    <Button v-if="!hasNewCode" type="button" size="sm" variant="outline" class="mt-3 text-foreground" @click="emit('go-vault')">
      <Vault class="size-4" />
      {{ t("tools.uploadData.inheritJob.actions.goVault") }}
    </Button>

    <p class="mt-3 border-t border-amber-500/40 pt-3 text-sm font-medium">{{ t("tools.uploadData.inheritJob.photoGuide.noRetry") }}</p>
  </section>
</template>
