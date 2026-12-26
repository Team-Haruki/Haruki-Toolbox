import type { AuthorizeSocialPlatformInfo, GameAccountBinding } from "@/types/store"
import type { EntityId, UserRole } from "@/types/common"
import type { UploadLog } from "./statistics"

export interface AdminUser {
  userId: string
  name: string
  email?: string
  role: UserRole
  banned: boolean
  banReason?: string
  createdAt?: string
  /** Derived client-side from `banReason` (see admin-users/lib/soft-delete). */
  deleted?: boolean
  allowCNMysekai?: boolean
}

export interface AdminTicketNotificationRecipient {
  userId: string
  name: string
  email: string
  role: UserRole
  banned: boolean
  ticketEmailNotificationsEnabled: boolean
}

export interface AdminUserDetail {
  userData: {
    userId: string
    name: string
    role: UserRole
    avatarPath?: string
    allowCNMysekai?: boolean
    emailInfo?: {
      email: string
      verified: boolean
    }
    authorizeSocialPlatformInfo?: AuthorizeSocialPlatformInfo[] | null
    gameAccountBindings?: GameAccountBinding[] | null
    iosUploadCode?: string | null
  }
  banned: boolean
  banReason?: string
  /** Derived client-side from `banReason` (see admin-users/lib/soft-delete). */
  deleted?: boolean
  createdAt?: string
  activitySummary?: {
    windowHours: number
    from: string
    to: string
    systemLogTotal: number
    uploadLogTotal: number
    uploadSuccess: number
    uploadFailure: number
    lastSystemLog?: string
    lastUploadLog?: string
  }
}

/** One user's outcome in a batch action; see `readBatchOutcome` for `success` with a `message`. */
export interface AdminUserBatchItem {
  userId: string
  success: boolean
  code?: string
  message?: string
}

/** Body of a ban or unban. The two flags are only sent for a ban. */
export interface AdminBanResult {
  userId: string
  role: UserRole
  banned: boolean
  banReason?: string
  clearedSessions?: boolean
  revokedOAuthTokens?: boolean
}

export interface AdminForceLogoutResult {
  userId: string
  clearedSessions: boolean
}

export interface AdminResetPasswordResult {
  userId: string
  /** The generated password, when the backend hands it to the admin. */
  temporaryPassword?: string
  forceLogout: boolean
  clearedSessions?: boolean
  /** Another change of the account may have undone this one. */
  changeUnconfirmed?: boolean
}

export interface UserActivity {
  id: EntityId
  eventTime: string
  action: string
  result?: "success" | "failure"
  actorUserId?: string
  actorRole?: string
  actorType?: string
  targetType?: string
  targetId?: string
  userAgent?: string
  method?: string
  path?: string
  metadata?: Record<string, unknown>
}

export interface UserActivityResponse {
  generatedAt: string
  userId: string
  from: string
  to: string
  systemLogLimit: number
  uploadLogLimit: number
  summary: {
    systemLogTotal: number
    uploadLogTotal: number
    uploadSuccess: number
    uploadFailure: number
  }
  systemLogs: UserActivity[]
  uploadLogs: UploadLog[]
}

export interface UserSocialPlatform {
  platform: string
  userId: string
  verified: boolean
}

/** An authorised account as the user page holds it; `id` is the backend's `platformId` slot. */
export interface AuthorizedSocialPlatform {
  id: EntityId
  platform: string
  userId: string
  comment?: string
}
