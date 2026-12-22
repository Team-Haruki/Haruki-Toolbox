import { onScopeDispose, ref, shallowRef, watch } from "vue"
import { useSettingsStore } from "@/shared/stores/settings"
import {
  INHERIT_CAPTCHA_BUSY_RETRY_MS,
  INHERIT_CAPTCHA_RESULT_GRACE_MS,
  INHERIT_CAPTCHA_WS_PATH,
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
  let timer: ReturnType<typeof setTimeout> | null = null

  function clearTimer() {
    if (timer !== null) {
      clearTimeout(timer)
      timer = null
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

  function whileWaiting(ms: number, action: () => void) {
    clearTimer()
    timer = setTimeout(() => {
      timer = null
      if (visible.value && needed()) action()
    }, ms)
  }

  function connect() {
    clearTimer()
    disconnect()
    status.value = "connecting"
    errorReason.value = null
    frame.value = null
    let current: WebSocket
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : undefined
      current = new WebSocket(resolveInheritCaptchaWsUrl(settings.resolveApiBaseUrl(INHERIT_CAPTCHA_WS_PATH), origin))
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
          // awaiting_captcha, which closes the dialog.
          disconnect()
          status.value = "solved"
          whileWaiting(INHERIT_CAPTCHA_RESULT_GRACE_MS, () => fail("verification_lost"))
          break
        case "busy":
          disconnect()
          status.value = "busy"
          whileWaiting(INHERIT_CAPTCHA_BUSY_RETRY_MS, connect)
          break
        case "error":
          fail(inheritCaptchaErrorReason(message.status))
          break
      }
    }
    // A refused handshake and a dropped session both end here.
    current.onclose = () => {
      if (socket === current && needed()) {
        fail(frame.value ? "verification_lost" : "unavailable")
      }
    }
  }

  function stop() {
    clearTimer()
    disconnect()
    visible.value = false
    frame.value = null
  }

  function dismiss() {
    clearTimer()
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
