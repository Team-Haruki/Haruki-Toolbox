import { onScopeDispose, ref, shallowRef } from "vue"
import { useSettingsStore } from "@/shared/stores/settings"
import {
  parseInheritCaptchaMessage,
  resolveInheritCaptchaWsUrl,
  type InheritCaptchaStatus,
} from "@/modules/tools/lib/inherit-captcha"

/** How a captcha attempt ended. */
export type InheritCaptchaOutcome = "solved" | "already_valid" | "error" | "closed"

/**
 * Drives the captcha screencast dialog: open() connects the WebSocket to the
 * backend captcha proxy, exposes the latest JPEG frame and status, forwards
 * clicks, and resolves when the challenge is solved (or the owner closes it).
 */
export function useInheritCaptcha() {
  const settings = useSettingsStore()

  const visible = ref(false)
  const status = ref<InheritCaptchaStatus>("connecting")
  const frame = shallowRef<string>("")

  let ws: WebSocket | null = null
  let resolver: ((outcome: InheritCaptchaOutcome) => void) | null = null

  function cleanup() {
    if (ws) {
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null
      try {
        ws.close()
      } catch {
        // ignore
      }
      ws = null
    }
  }

  function settle(outcome: InheritCaptchaOutcome) {
    const resolve = resolver
    resolver = null
    cleanup()
    visible.value = false
    if (resolve) resolve(outcome)
  }

  function open(): Promise<InheritCaptchaOutcome> {
    settle("closed")
    visible.value = true
    status.value = "connecting"
    frame.value = ""
    let url: string
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : undefined
      url = resolveInheritCaptchaWsUrl(settings.currentEndpoint, origin)
      ws = new WebSocket(url)
    } catch {
      settle("error")
      return Promise.resolve("error")
    }
    ws.onopen = () => {
      if (status.value === "connecting") status.value = "solving"
    }
    ws.onmessage = (event) => {
      const message = parseInheritCaptchaMessage(event.data)
      if (!message) return
      switch (message.type) {
        case "frame":
          status.value = "solving"
          if (message.data) frame.value = message.data
          break
        case "solved":
          status.value = "solved"
          settle("solved")
          break
        case "already_valid":
          status.value = "already_valid"
          settle("already_valid")
          break
        case "busy":
          status.value = "busy"
          break
        case "error":
          status.value = "error"
          break
      }
    }
    ws.onerror = () => {
      if (status.value !== "solved") status.value = "error"
    }
    ws.onclose = () => {
      if (resolver) settle(status.value === "solved" ? "solved" : "error")
    }
    return new Promise<InheritCaptchaOutcome>((resolve) => {
      resolver = resolve
    })
  }

  function sendClick(x: number, y: number) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "click", x, y }))
    }
  }

  function close() {
    settle("closed")
  }

  onScopeDispose(() => settle("closed"))

  return { visible, status, frame, open, sendClick, close }
}
