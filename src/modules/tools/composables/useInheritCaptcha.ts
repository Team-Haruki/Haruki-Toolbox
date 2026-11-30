import { onScopeDispose, ref, shallowRef, watch } from "vue"
import { useSettingsStore } from "@/shared/stores/settings"
import {
  INHERIT_CAPTCHA_BUSY_RETRY_MS,
  INHERIT_CAPTCHA_SOLVED_RETRY_MS,
  inheritCaptchaErrorReason,
  parseInheritCaptchaMessage,
  resolveInheritCaptchaWsUrl,
  type InheritCaptchaErrorReason,
  type InheritCaptchaFrame,
  type InheritCaptchaStatus,
} from "@/modules/tools/lib/inherit-captcha"

/**
 * Drives the captcha dialog from the job: while `needed()` holds (the job
 * waits in `awaiting_captcha`) the dialog is open on a session of the captcha
 * socket, showing its newest frame and forwarding clicks. It asks again by
 * itself while someone else is solving, and closes once the job goes on.
 * Dismissing the dialog leaves the job waiting; `reopen()` brings it back.
 */
export function useInheritCaptcha(needed: () => boolean) {
  const settings = useSettingsStore()

  const visible = ref(false)
  const status = ref<InheritCaptchaStatus>("connecting")
  const errorReason = ref<InheritCaptchaErrorReason | null>(null)
  const frame = shallowRef<InheritCaptchaFrame | null>(null)

  let socket: WebSocket | null = null
  let retryTimer: ReturnType<typeof setTimeout> | null = null

  function clearRetry() {
    if (retryTimer !== null) {
      clearTimeout(retryTimer)
      retryTimer = null
    }
  }

  function disconnect() {
    const current = socket
    socket = null
    if (!current) return
    current.onopen = current.onmessage = current.onerror = current.onclose = null
    try {
      current.close()
    } catch {
      // Closing a socket that never opened can throw; there is nothing to undo.
    }
  }

  function fail(reason: InheritCaptchaErrorReason) {
    disconnect()
    status.value = "error"
    errorReason.value = reason
  }

  function retryIn(ms: number) {
    clearRetry()
    retryTimer = setTimeout(() => {
      retryTimer = null
      if (visible.value && needed()) connect()
    }, ms)
  }

  function connect() {
    clearRetry()
    disconnect()
    status.value = "connecting"
    errorReason.value = null
    frame.value = null
    let current: WebSocket
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : undefined
      current = new WebSocket(resolveInheritCaptchaWsUrl(settings.currentEndpoint, origin))
    } catch {
      fail("unavailable")
      return
    }
    socket = current
    current.onmessage = (event) => {
      const message = parseInheritCaptchaMessage(event.data)
      if (!message) return
      switch (message.type) {
        case "frame":
          if (!message.data) return
          status.value = "solving"
          frame.value = {
            data: message.data,
            width: message.width ?? frame.value?.width ?? 0,
            height: message.height ?? frame.value?.height ?? 0,
          }
          break
        case "solved":
        case "already_valid":
          // The job takes the token within a moment and leaves
          // awaiting_captcha, which closes the dialog. If it is still waiting
          // after a while the token ran out first: start over.
          disconnect()
          status.value = "solved"
          retryIn(INHERIT_CAPTCHA_SOLVED_RETRY_MS)
          break
        case "busy":
          disconnect()
          status.value = "busy"
          retryIn(INHERIT_CAPTCHA_BUSY_RETRY_MS)
          break
        case "error":
          fail(inheritCaptchaErrorReason(message.status))
          break
      }
    }
    // A refused handshake and a dropped session both end here.
    current.onclose = () => {
      if (socket === current) fail("unavailable")
    }
  }

  function stop() {
    clearRetry()
    disconnect()
    visible.value = false
    frame.value = null
  }

  function dismiss() {
    clearRetry()
    disconnect()
    visible.value = false
  }

  function reopen() {
    if (!needed()) return
    visible.value = true
    connect()
  }

  function retry() {
    if (needed()) connect()
  }

  function sendClick(x: number, y: number) {
    if (status.value === "solving" && socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: "click", x, y }))
    }
  }

  watch(needed, (now) => {
    if (now) reopen()
    else stop()
  }, { immediate: true })

  onScopeDispose(stop)

  return { visible, status, errorReason, frame, sendClick, dismiss, reopen, retry }
}
