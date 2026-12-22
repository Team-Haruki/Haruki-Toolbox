<script setup lang="ts">
/**
 * The frame of the OAuth2 flow pages (sign-in hand-off, consent, device
 * authorization, sign-out): one centred column holding the page heading and
 * a single panel, the same shape as the sign-in pages.
 *
 *   <OAuthFlowShell :title="…" :loading="…" :loading-label="…">
 *     <template #notice>…a panel of its own above the main one…</template>
 *     …the panel's content (default slot), sections split by hairlines…
 *   </OAuthFlowShell>
 *
 * While the request loads the panel shows that instead of the slot. Inside a
 * frame it only ever offers to open the page in a new window: one click on
 * these pages decides something, and another site must not be able to steer it.
 * `data-oauth-page` marks the column for the layout checks.
 */
import { useI18n } from "vue-i18n"
import { AppWindow, ExternalLink, Loader2 } from "lucide-vue-next"
import { Button } from "@/components/ui/button"
import PageHeader from "@/shared/components/PageHeader.vue"
import OAuthFlowState from "@/modules/user-settings/components/oauth/OAuthFlowState.vue"
import { isFramedWindow } from "@/modules/user-settings/lib/device-code"

withDefaults(defineProps<{
  title: string
  description?: string | null
  loading?: boolean
  /** What is being read, shown next to the spinner. */
  loadingLabel?: string
  /** What a new window opens when the page runs in a frame; the page itself by default. */
  windowHref?: string
}>(), {
  description: null,
  loading: false,
  loadingLabel: "",
  windowHref: () => `${window.location.pathname}${window.location.search}`,
})

const { t } = useI18n()
const framed = isFramedWindow(window)
</script>

<template>
  <div class="flex w-full flex-1 flex-col items-center justify-center px-0 py-4">
    <div class="flex w-full max-w-md min-w-0 flex-col gap-4" data-oauth-page>
      <PageHeader :title="title" :description="description" class="px-1" />
      <slot v-if="!framed" name="notice" />
      <section class="@container min-w-0 overflow-hidden rounded-xl border bg-card">
        <OAuthFlowState v-if="framed" :icon="AppWindow" :title="t('oauth.device.framed.title')">
          <Button as-child>
            <a :href="windowHref" target="_blank" rel="noopener noreferrer">
              {{ t("oauth.device.framed.open") }}
              <ExternalLink class="size-4" aria-hidden="true" />
            </a>
          </Button>
        </OAuthFlowState>
        <p
          v-else-if="loading"
          class="flex items-center justify-center gap-2 px-4 py-12 text-sm text-muted-foreground"
          role="status"
        >
          <Loader2 class="size-4 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          {{ loadingLabel }}
        </p>
        <div v-else class="divide-y divide-border/60">
          <slot />
        </div>
      </section>
    </div>
  </div>
</template>
