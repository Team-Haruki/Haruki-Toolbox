import { defineStore } from "pinia"
import { ref, computed } from "vue"

import { openBrowserStorage } from "@/lib/browser-storage"
import type { UserRole } from "@/types/common"
import type { UserSettings } from "@/types/get-settings"
import type {
    EmailInfo,
    GameAccountBinding,
    SocialPlatformInfo,
    AuthorizeSocialPlatformInfo,
} from "@/types/store";

/**
 * What is known about the session of this browser:
 * - `unknown`: nobody was asked yet, or neither the backend nor Kratos answered.
 * - `checking`: the session bootstrap is asking.
 * - `signed-in` / `signed-out`: the answer.
 *
 * Only `src/core/session/` changes it. It is never persisted: the cached
 * account of a reload says who was signed in, not that they still are.
 */
export type UserSessionStatus = "unknown" | "checking" | "signed-in" | "signed-out"

export type UserSettingsSyncState = "idle" | "loading" | "synced" | "failed"

function setRefIfDefined<T>(target: { value: T }, value: T | undefined): void {
    if (value !== undefined) {
        target.value = value
    }
}

export const useUserStore = defineStore("user", () => {
    const name = ref<string>("")
    const userId = ref<string | null>(null)
    const kratosIdentityId = ref<string | null>(null)
    const avatarPath = ref<string>("")
    const allowCNMysekai = ref<boolean | null>(null)
    const role = ref<UserRole>('user')
    const emailInfo = ref<EmailInfo | null>(null)
    const socialPlatformInfo = ref<SocialPlatformInfo | null>(null)
    const authorizeSocialPlatformInfo = ref<AuthorizeSocialPlatformInfo[] | null>(null)
    const gameAccountBindings = ref<GameAccountBinding[] | null>(null)
    const iosUploadCode = ref<string | null>(null)
    const sessionStatus = ref<UserSessionStatus>("unknown")
    const settingsSyncState = ref<UserSettingsSyncState>("idle")
    /**
     * The backend refused the sign-in: an account has this e-mail address, but
     * is not linked to it. Only an administrator can change that.
     */
    const isEmailUnlinked = ref(false)
    /** This document showed an account that it had to forget. */
    const hasForgottenAccount = ref(false)
    /** Signed in for the first time: the backend sets the account up once the e-mail address is confirmed. */
    const isVerificationRequired = ref(false)
    const isLoggedIn = computed(() => sessionStatus.value === "signed-in")
    /** Neither signed in nor signed out yet: show a neutral placeholder, not the signed-out page. */
    const isSessionPending = computed(() => sessionStatus.value === "checking")
    /** The account's record may still arrive: a missing binding or role does not mean there is none. */
    const isAccountPending = computed(() =>
        isSessionPending.value
        || (isLoggedIn.value && settingsSyncState.value !== "synced" && settingsSyncState.value !== "failed")
    )
    /**
     * False until somebody has said who is signed in: the cached account of a
     * reload may be another person's. One that nobody could confirm is used,
     * also while it is asked again, so that the pages work without a connection.
     */
    const isAccountUsable = ref(false)
    /** Whose data a page may ask for; null while that is not known. */
    const activeUserId = computed(() => (isAccountUsable.value ? userId.value : null))
    /** The game accounts of `activeUserId`: what a page shows or offers to choose from. */
    const activeGameAccountBindings = computed(() => (activeUserId.value ? gameAccountBindings.value : null))
    const isAdmin = computed(() => role.value === 'admin' || role.value === 'super_admin')
    const isSuperAdmin = computed(() => role.value === 'super_admin')

    /** Updates the fields the payload has; the others keep their value. */
    function setUser(payload: UserSettings) {
        setRefIfDefined(name, payload.name)
        setRefIfDefined(userId, payload.userId)
        setRefIfDefined(kratosIdentityId, payload.kratosIdentityId)
        setRefIfDefined(avatarPath, payload.avatarPath)
        setRefIfDefined(allowCNMysekai, payload.allowCNMysekai)
        setRefIfDefined(role, payload.role)
        setRefIfDefined(emailInfo, payload.emailInfo)
        setRefIfDefined(socialPlatformInfo, payload.socialPlatformInfo)
        setRefIfDefined(authorizeSocialPlatformInfo, payload.authorizeSocialPlatformInfo)
        setRefIfDefined(gameAccountBindings, payload.gameAccountBindings)
        setRefIfDefined(iosUploadCode, payload.iosUploadCode)
    }

    /**
     * Takes over a complete account record (`GET /api/user/me`). The backend
     * leaves empty fields out, so a missing field is empty, not unchanged.
     */
    function replaceUser(account: UserSettings) {
        // Only Kratos reports the identity id; it stays while the account does.
        kratosIdentityId.value = account.kratosIdentityId
            ?? (account.userId === userId.value ? kratosIdentityId.value : null)
        userId.value = account.userId ?? null
        name.value = account.name ?? ""
        avatarPath.value = account.avatarPath ?? ""
        allowCNMysekai.value = account.allowCNMysekai ?? null
        role.value = account.role ?? 'user'
        emailInfo.value = account.emailInfo ?? null
        socialPlatformInfo.value = account.socialPlatformInfo ?? null
        authorizeSocialPlatformInfo.value = account.authorizeSocialPlatformInfo ?? null
        gameAccountBindings.value = account.gameAccountBindings ?? null
        iosUploadCode.value = account.iosUploadCode ?? null
    }

    function setSessionStatus(status: UserSessionStatus) {
        sessionStatus.value = status
        if (status !== "checking") {
            isAccountUsable.value = status !== "signed-out"
        }
    }

    function setSettingsSyncState(state: UserSettingsSyncState) {
        settingsSyncState.value = state
    }

    /** Forgets the account and marks the session as over. */
    function clearUser() {
        hasForgottenAccount.value ||= isLoggedIn.value || userId.value !== null
        replaceUser({})
        kratosIdentityId.value = null
        setSessionStatus("signed-out")
        settingsSyncState.value = "idle"
    }

    function setEmailUnlinked(unlinked: boolean) {
        isEmailUnlinked.value = unlinked
    }

    function setVerificationRequired(required: boolean) {
        isVerificationRequired.value = required
    }

    function setIOSUploadCode(code: string | null) {
        iosUploadCode.value = code
    }

    return {
        name,
        userId,
        kratosIdentityId,
        avatarPath,
        emailInfo,
        allowCNMysekai,
        role,
        socialPlatformInfo,
        authorizeSocialPlatformInfo,
        gameAccountBindings,
        iosUploadCode,
        sessionStatus,
        settingsSyncState,
        isEmailUnlinked,
        hasForgottenAccount,
        isVerificationRequired,
        isLoggedIn,
        isSessionPending,
        isAccountPending,
        activeUserId,
        activeGameAccountBindings,
        isAdmin,
        isSuperAdmin,
        setUser,
        replaceUser,
        setSessionStatus,
        setSettingsSyncState,
        setEmailUnlinked,
        setVerificationRequired,
        setIOSUploadCode,
        clearUser,
    }
}, {
    persist: {
        beforeHydrate: ({ store }) => {
            try {
                localStorage.removeItem(store.$id)
            } catch {
            }
        },
        storage: openBrowserStorage("sessionStorage"),
        pick: [
            'name',
            'userId',
            'kratosIdentityId',
            'avatarPath',
            'allowCNMysekai',
            'role',
            'emailInfo',
            'socialPlatformInfo',
            'authorizeSocialPlatformInfo',
            'gameAccountBindings',
            'iosUploadCode',
        ]
    }
})
