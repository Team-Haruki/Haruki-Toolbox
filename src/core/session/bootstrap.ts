import { getCurrentUser, getSettings } from "@/core/session/account-api"
import {
  fetchKratosSessionState,
  resolveUserSettingsFromKratosSession,
  type KratosSessionState,
} from "@/core/session/kratos-client"
import type { UserSettings } from "@/types/get-settings"

export interface KratosSessionBootstrap {
  sessionUser: UserSettings | null
  fullUser: UserSettings | null
  hasKratosSession: boolean | null
  /** Set when the bootstrap had to ask Kratos itself; the backend path does not report the level. */
  sessionState?: KratosSessionState
}

export async function bootstrapUserSettingsFromKratosSession(): Promise<KratosSessionBootstrap> {
  try {
    const response = await getCurrentUser({ skipErrorToast: true, skipAuthRedirect: true })
    if (!response.updatedData) {
      throw new Error("current user response is missing updatedData")
    }

    return {
      sessionUser: response.updatedData,
      fullUser: response.updatedData,
      hasKratosSession: true,
    }
  } catch {
    const sessionState = await fetchKratosSessionState()
    if (sessionState.status === "second-factor-required") {
      // The first factor passed and the second is still owed: there is a
      // session, but nothing may be read with it yet.
      return { sessionUser: null, fullUser: null, hasKratosSession: true, sessionState }
    }

    const session = sessionState.status === "active" ? sessionState.session : null
    const sessionUser = resolveUserSettingsFromKratosSession(session)
    if (sessionUser?.userId) {
      try {
        const response = await getSettings(sessionUser.userId, { skipErrorToast: true, skipAuthRedirect: true })
        if (response.status === 200 && response.updatedData) {
          return {
            sessionUser: response.updatedData,
            fullUser: response.updatedData,
            hasKratosSession: true,
            sessionState,
          }
        }
      } catch {
      }
    }

    return {
      sessionUser,
      fullUser: null,
      hasKratosSession: session != null,
      sessionState,
    }
  }
}
