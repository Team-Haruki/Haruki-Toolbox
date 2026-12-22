/**
 * Tells the other tabs of this browser who is signed in. Kratos keeps one
 * session per browser, so a sign-in or sign-out in one tab changes the
 * account of all of them. The message is only a hint: a tab that hears about
 * another account asks Kratos before it does anything.
 */
const CHANNEL_NAME = "haruki-toolbox:session"

interface SessionMessage {
  /** The signed-in toolbox user, null after a sign-out. */
  userId: string | null
}

let channel: BroadcastChannel | null = null

function openChannel(): BroadcastChannel | null {
  if (!channel && typeof window !== "undefined" && typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(CHANNEL_NAME)
  }
  return channel
}

export function announceSession(userId: string | null) {
  openChannel()?.postMessage({ userId } satisfies SessionMessage)
}

export function onSessionAnnounced(listener: (userId: string | null) => void) {
  openChannel()?.addEventListener("message", (event: MessageEvent<Partial<SessionMessage> | null>) => {
    const userId = event.data?.userId
    if (userId === null || typeof userId === "string") {
      listener(userId)
    }
  })
}
