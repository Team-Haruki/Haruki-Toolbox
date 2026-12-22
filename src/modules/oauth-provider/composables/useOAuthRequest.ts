import { computed, ref, shallowRef, watch } from "vue"
import { useRoute } from "vue-router"
import { useI18n } from "vue-i18n"
import { useEventListener } from "@vueuse/core"
import { extractErrorMessage, readApiErrorStatus } from "@/lib/error-utils"
import { isFramedWindow } from "@/lib/framed-window"
import { readRetryAfter } from "@/lib/retry-after"
import { useRetryWait } from "@/composables/useRetryWait"
import { getOAuthRequest, type OAuthRequestKind, type OAuthRequests } from "@/modules/oauth-provider/api/challenges"

/**
 * The request an OAuth page was opened with (`?login_challenge=`,
 * `?consent_challenge=` or `?logout_challenge=`), and answering it.
 *
 * An answer uses the request up and takes the browser to another address, so
 * one is sent at a time, and after it nothing more can be pressed here.
 */
export function useOAuthRequest<K extends OAuthRequestKind>(kind: K) {
  const route = useRoute()
  const { t } = useI18n()

  const challenge = computed(() => {
    const value = route.query[`${kind}_challenge`]
    return typeof value === "string" ? value.trim() : ""
  })
  const request = shallowRef<OAuthRequests[K] | null>(null)
  const isLoading = ref(false)
  const loadError = ref("")
  /** HTTP status of a failed load, null when no answer arrived. */
  const loadErrorStatus = ref<number | null>(null)
  const actionError = ref("")
  /** The answer being worked on, for the button that carries the spinner. */
  const pending = ref<string | null>(null)
  /** The browser is on its way to another address. */
  const isLeaving = ref(false)
  const isSubmitting = computed(() => pending.value !== null)
  /** The service did not answer, or not now: the request itself may be fine. */
  const canRetryLoad = computed(() =>
    loadError.value !== "" && (loadErrorStatus.value === null || loadErrorStatus.value === 429 || loadErrorStatus.value >= 500)
  )
  /** Until the service takes the refused load or answer again. */
  const { seconds: retryWaitSeconds, start: startRetryWait } = useRetryWait()

  async function load() {
    const current = challenge.value
    request.value = null
    loadError.value = ""
    loadErrorStatus.value = null
    actionError.value = ""
    pending.value = null
    isLeaving.value = false
    startRetryWait(0)
    // The shell shows none of this in a frame. Without the request the page decides nothing by itself either.
    const readable = current !== "" && !isFramedWindow(window)
    isLoading.value = readable
    if (!readable) {
      return
    }
    try {
      const loaded = await getOAuthRequest(kind, current)
      if (challenge.value !== current) return
      request.value = loaded
      if (!loaded) {
        loadError.value = t(`oauth.${kind}.invalidDescription`)
      }
    } catch (error: unknown) {
      if (challenge.value !== current) return
      loadErrorStatus.value = readApiErrorStatus(error)
      loadError.value = extractErrorMessage(error, t(`oauth.${kind}.invalidDescription`))
      startRetryWait(readRetryAfter(error) ?? 0)
    }
    isLoading.value = false
  }

  watch(challenge, load, { immediate: true })
  // "Back" can bring this document back as it was left, with the answer gone out.
  useEventListener(window, "pageshow", (event) => {
    if (event.persisted) {
      void load()
    }
  })

  /**
   * Runs one answer. `step` returns where the browser goes next, or null when
   * the page goes on by itself. A failure stays on the page as an inline line.
   */
  async function answer(name: string, step: (challenge: string) => Promise<string | null>) {
    if (isSubmitting.value || !challenge.value) {
      return
    }
    pending.value = name
    actionError.value = ""
    try {
      const next = await step(challenge.value)
      if (next) {
        isLeaving.value = true
        window.location.assign(next)
        return
      }
      if (next === "") {
        actionError.value = t(`oauth.${kind}.toast.missingRedirect`)
      }
    } catch (error: unknown) {
      actionError.value = extractErrorMessage(error, t(`oauth.${kind}.toast.retry`))
      startRetryWait(readRetryAfter(error) ?? 0)
    }
    pending.value = null
  }

  return {
    challenge,
    request,
    isLoading,
    loadError,
    loadErrorStatus,
    canRetryLoad,
    retryWaitSeconds,
    actionError,
    pending,
    isSubmitting,
    isLeaving,
    load,
    answer,
  }
}
