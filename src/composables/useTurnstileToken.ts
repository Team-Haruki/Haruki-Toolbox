import { ref, useTemplateRef } from "vue"

type TurnstileInstance = {
  execute?: () => void
  reset?: () => void
}

/** The token of a view's `<Turnstile ref="turnstileRef">`: single-use, so reset it after every request that carried it. */
export function useTurnstileToken() {
  const turnstileToken = ref<string | null>(null)
  // Bound to the view's `ref="turnstileRef"` widget.
  const turnstileRef = useTemplateRef<TurnstileInstance>("turnstileRef")

  function onTurnstileVerify(token: string) {
    turnstileToken.value = token
  }

  function onTurnstileInvalid() {
    turnstileToken.value = null
  }

  function resetTurnstileState() {
    try {
      turnstileRef.value?.reset?.()
    } catch {
    }
    turnstileToken.value = null
  }

  function triggerTurnstile() {
    try {
      turnstileRef.value?.execute?.()
    } catch {
    }
  }

  return {
    turnstileToken,
    onTurnstileVerify,
    onTurnstileInvalid,
    resetTurnstileState,
    triggerTurnstile,
  }
}
