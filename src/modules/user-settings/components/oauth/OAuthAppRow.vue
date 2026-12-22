<script setup lang="ts">
/**
 * "Who is asking": the app's name as the largest text of the panel, a tag
 * after it (public app, or the page's own one in the `tag` slot), and under it
 * the client id and the warning about public apps where the page has them. A
 * child of the panel's `<dl>`. The name is the app's own claim and wraps
 * anywhere: it is never cut short and never widens the panel.
 */
import { useI18n } from "vue-i18n"
import OAuthTag from "@/modules/user-settings/components/oauth/OAuthTag.vue"

withDefaults(defineProps<{
  name: string
  clientId?: string
  /** The app has no secret: whoever knows its client id can use its name. */
  publicApp?: boolean
  /** Say so in words, because nothing else on the page tells who really asks. */
  warnPublic?: boolean
}>(), {
  clientId: "",
  publicApp: false,
  warnPublic: false,
})

const { t } = useI18n()
</script>

<template>
  <div class="min-w-0 px-4 py-3" data-slot="oauth-app-row">
    <dt class="text-[11px] text-muted-foreground">{{ t("oauth.common.app") }}</dt>
    <dd class="mt-0.5 min-w-0">
      <p class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span class="min-w-0 text-base leading-snug font-semibold [overflow-wrap:anywhere]" data-slot="oauth-app-name">{{ name }}</span>
        <OAuthTag v-if="publicApp" tone="attention">{{ t("oauth.device.review.badge.public") }}</OAuthTag>
        <slot v-else name="tag" />
      </p>
      <div v-if="clientId || warnPublic" class="mt-1 grid min-w-0 gap-1 text-xs text-muted-foreground">
        <p v-if="clientId" class="min-w-0">
          {{ t("oauth.device.review.clientId") }}
          <code class="font-mono text-foreground [overflow-wrap:anywhere]">{{ clientId }}</code>
        </p>
        <p v-if="warnPublic" class="text-amber-700 dark:text-amber-300">{{ t("oauth.device.review.publicHint") }}</p>
      </div>
    </dd>
  </div>
</template>
