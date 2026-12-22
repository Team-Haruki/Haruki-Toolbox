/** A bot as the registration page hands it to the form. */
export interface RegisteredBot {
  /** The QQ number it was registered with: shown, never written. */
  ownerId: string
  botId: number | null
  credential: string
}

// Kept in memory for the one navigation: the credential must not be part of an
// address, which the browser history, analytics and server logs would keep.
let pending: RegisteredBot | null = null

export function handOverRegisteredBot(bot: RegisteredBot) {
  pending = bot
}

/** The bot handed over by the registration page; a second read finds nothing. */
export function takeRegisteredBot(): RegisteredBot | null {
  const bot = pending
  pending = null
  return bot
}
