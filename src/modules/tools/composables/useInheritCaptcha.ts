import { onScopeDispose, ref } from "vue"
import { useSettingsStore } from "@/shared/stores/settings"
import type { InheritServer } from "@/types"
import {
  parseInheritCaptchaMessage,
  resolveInheritCaptchaUrl,
  type InheritCaptchaStatus,
} from "@/modules/tools/lib/inherit-captcha"

/** How a captcha attempt ended: a status from the page, or closed by the owner. */
export type InheritCaptchaOutcome = InheritCaptchaStatus | "closed"

/**
 * Drives the captcha dialog: open() shows the backend-served challenge for a
 * server and resolves when the owner solves it, the page reports an error, or
 * the dialog is closed. Only messages from the challenge page's own origin
 * are trusted, and the page never sends the token through them.
 */
export function useInheritCaptcha() {
  const settingsStore = useSettingsStore()

  const visible = ref(false)
  const url = ref("")
  const status = ref<"solving" | InheritCaptchaStatus>("solving")

  let resolver: ((outcome: InheritCaptchaOutcome) => void) | null = null
  let expectedOrigin = ""

  function settle(outcome: InheritCaptchaOutcome) {
    const resolve = resolver
    resolver = null
    visible.value = false
    if (resolve) resolve(outcome)
  }

  function onMessage(event: MessageEvent) {
    if (!visible.value) return
    if (expectedOrigin && event.origin !== expectedOrigin) return
    const message = parseInheritCaptchaMessage(event.data)
    if (!message) return
    status.value = message.status
    if (message.status === "success") settle("success")
    else if (message.status === "error") settle("error")
    // store_failed keeps the dialog open so the owner can solve again.
  }

  if (typeof window !== "undefined") {
    window.addEventListener("message", onMessage)
    onScopeDispose(() => window.removeEventListener("message", onMessage))
  }

  function open(server: InheritServer): Promise<InheritCaptchaOutcome> {
    settle("closed")
    const origin = typeof window !== "undefined" ? window.location.origin : undefined
    const target = resolveInheritCaptchaUrl(settingsStore.currentEndpoint, server, origin)
    try {
      expectedOrigin = new URL(target).origin
    } catch {
      expectedOrigin = ""
    }
    url.value = target
    status.value = "solving"
    visible.value = true
    return new Promise<InheritCaptchaOutcome>((resolve) => {
      resolver = resolve
    })
  }

  function close() {
    settle("closed")
  }

  return { visible, url, status, open, close }
}
