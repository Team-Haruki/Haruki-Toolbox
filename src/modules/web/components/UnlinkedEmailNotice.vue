<script setup lang="ts">
import { useI18n } from "vue-i18n"
import { Loader2, LogOut, Mail, UserX } from "lucide-vue-next"
import { Button } from "@/components/ui/button"
import { useSignOut } from "@/shared/lib/use-sign-out"
import { CONTACT_EMAIL } from "@/config/contact"

/**
 * On every page while the backend refuses the sign-in, because the account of
 * this address is not linked to it. Nothing the person does here changes that,
 * so there is no "try again" and no word about signing up.
 */
const { t } = useI18n()
const { signingOut, signOut } = useSignOut()
</script>

<template>
  <div
    role="alert"
    class="mb-4 flex w-full max-w-7xl min-w-0 flex-wrap items-center gap-x-4 gap-y-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3"
    data-testid="unlinked-email-notice"
  >
    <div class="flex min-w-0 flex-1 basis-64 items-start gap-2 text-sm">
      <UserX class="mt-0.5 size-4 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" />
      <p class="min-w-0 [overflow-wrap:anywhere]">{{ t("backendMessages.emailNotLinked") }}</p>
    </div>
    <div class="flex flex-wrap gap-2">
      <Button as-child variant="outline" size="sm" class="pointer-coarse:h-10">
        <a :href="`mailto:${CONTACT_EMAIL}`"><Mail class="size-4" aria-hidden="true" />{{ CONTACT_EMAIL }}</a>
      </Button>
      <Button variant="outline" size="sm" class="pointer-coarse:h-10" :disabled="signingOut" @click="signOut">
        <Loader2 v-if="signingOut" class="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />
        <LogOut v-else class="size-4" aria-hidden="true" />
        {{ t("sidebarUser.logout") }}
      </Button>
    </div>
  </div>
</template>
