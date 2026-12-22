<script setup lang="ts">
import { computed, onMounted } from "vue"
import { useRoute, useRouter } from "vue-router"
import { useI18n } from "vue-i18n"
import { toast } from "vue-sonner"
import ProfileSettingsCard from "@/modules/user-settings/components/settings/ProfileSettingsCard.vue"
import SecuritySettingsCard from "@/modules/user-settings/components/settings/SecuritySettingsCard.vue"
import KratosSettingsFlow from "@/modules/user-settings/components/settings/KratosSettingsFlow.vue"
import { getKratosPublicUrl } from "@/core/session/kratos-client"
import { syncAccount } from "@/core/session/bootstrap"
import AfdianBindingCard from "@/modules/user-settings/components/settings/AfdianBindingCard.vue"
import PageHeader from "@/shared/components/PageHeader.vue"
import { normalizeKratosSettingsSection as normalizeSection } from "@/modules/user-settings/lib/kratos-settings-section"
import {
  SECOND_FACTOR_REDIRECT_QUERY,
  buildSecondFactorEnrollLocation,
  loadSecondFactorGate,
  resolveSecondFactorRedirect,
} from "@/core/session/assurance"

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const hasKratosFlow = computed(() => typeof route.query.flow === "string" && route.query.flow.trim() !== "")
const hasIdentitySavedFlag = computed(() => route.query._identity_saved === "1")

const activeSection = computed(() => normalizeSection(route.query.section) || "profile")

function isSettingsSubmitReferrer(): boolean {
  if (typeof window === "undefined" || hasKratosFlow.value) {
    return false
  }

  const referrer = document.referrer?.trim()
  if (!referrer) {
    return false
  }

  try {
    const parsedReferrer = new URL(referrer)
    const kratosOrigin = new URL(getKratosPublicUrl(), window.location.origin).origin
    return parsedReferrer.origin === kratosOrigin && parsedReferrer.pathname === "/self-service/settings"
  } catch {
    return false
  }
}

// A failed refresh is ignored: the change itself was saved.
function refreshCurrentUserSettings() {
  void syncAccount().catch(() => false)
}

// A change was saved for a page that needs a second factor. Kratos is asked
// what the session is now: with a second factor it goes on to that page
// (whose guard opens it, or asks for the verification first); without one,
// the change was something else, so the setup page opens again.
async function continueToSecondFactorTarget(target: string) {
  const gate = await loadSecondFactorGate()
  await router.replace(gate === "enroll" ? buildSecondFactorEnrollLocation(target) : target)
}

onMounted(() => {
  if (!hasIdentitySavedFlag.value && !isSettingsSubmitReferrer()) {
    return
  }

  refreshCurrentUserSettings()

  const section = activeSection.value
  let descriptionKey = "userSettings.kratosFlow.toast.genericSavedDescription"
  if (section === "profile") {
    descriptionKey = "userSettings.kratosFlow.toast.profileSavedDescription"
  } else if (section === "password") {
    descriptionKey = "userSettings.kratosFlow.toast.passwordSavedDescription"
  } else if (section === "mfa") {
    descriptionKey = "userSettings.kratosFlow.toast.mfaSavedDescription"
  } else if (section === "oidc") {
    descriptionKey = "userSettings.kratosFlow.toast.socialSavedDescription"
  }

  toast.success(t("userSettings.kratosFlow.toast.savedTitle"), {
    description: t(descriptionKey),
  })

  if (hasIdentitySavedFlag.value) {
    const secondFactorTarget = resolveSecondFactorRedirect(route.query[SECOND_FACTOR_REDIRECT_QUERY])
    if (secondFactorTarget) {
      void continueToSecondFactorTarget(secondFactorTarget)
      return
    }

    const nextQuery = { ...route.query }
    delete nextQuery._identity_saved
    void router.replace({
      name: "user.settings",
      query: nextQuery,
    })
  }
})
</script>

<template>
  <div v-if="hasKratosFlow" class="flex w-full flex-1 flex-col px-0 py-4">
    <KratosSettingsFlow :section="activeSection" />
  </div>
  <div v-else class="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-0 py-4">
    <PageHeader
      size="compact"
      :title="t('userSettings.sections.accountTitle')" :description="t('userSettings.sections.accountDescription')"
    />

    <!-- Who you are, how you sign in, then the sponsor binding. -->
    <div class="flex w-full flex-col gap-5">
      <ProfileSettingsCard />
      <SecuritySettingsCard />
      <AfdianBindingCard />
    </div>
  </div>
</template>
