import "@/core/session/session-test-storage"
import { afterEach, beforeAll, beforeEach, describe, expect, it, mock } from "bun:test"
import { FakeSessionServices, account, pendingReply, refused } from "@/core/session/session-test-support"
import { i18n, setI18nLocale } from "@/shared/i18n"
import zhCNAdmin from "@/shared/i18n/messages/zh-CN/zh-CN-admin"
import type { AdminUserDetail } from "@/types/admin"
import { createAdminUserDetailPrimaryActions } from "./useAdminUserDetailPrimaryActions"
import { createAdminUserDetailAsync } from "./useAdminUserDetailAsync"
import { createAdminUserDetailState } from "./useAdminUserDetailState"

interface ShownToast {
  kind: string
  title: string
  lasting: boolean
}
let toasts: ShownToast[] = []
let descriptions: (string | undefined)[] = []
const show = (kind: string) => (title: string, options: { duration?: number; description?: string } = {}) => {
  toasts.push({ kind, title, lasting: options.duration === Number.POSITIVE_INFINITY })
  descriptions.push(options.description)
}
void mock.module("vue-sonner", () => ({
  toast: Object.assign(show("info"), { error: show("error"), success: show("success"), info: show("info"), warning: show("warning"), dismiss: () => undefined }),
}))

let services: FakeSessionServices

beforeAll(async () => {
  i18n.global.mergeLocaleMessage("zh-CN", zhCNAdmin)
  await setI18nLocale("zh-CN")
})

beforeEach(() => {
  toasts = []
  descriptions = []
  services = new FakeSessionServices()
  services.install()
})

afterEach(() => services.restore())

/** The actions of the page of the user "Miku", with one answer still on its way. */
function openPage(action: string, { reloadFails = false } = {}) {
  const state = createAdminUserDetailState()
  state.refs.user.value = { userData: { userId: "u-1", name: "Miku" } } as AdminUserDetail
  const reloads: string[] = []
  const load = (name: string) => async () => void reloads.push(name)
  const { runTask, runAction, invalidateActions: leave } = createAdminUserDetailAsync(
    state.refs.actionLoading,
    state.refs.taskLoading,
    () => state.refs.user.value?.userData.name ?? "",
  )
  const actions = createAdminUserDetailPrimaryActions({
    userId: () => "u-1",
    state,
    runTask,
    runAction,
    loaders: {
      loadUser: reloadFails ? () => Promise.reject(new Error("offline")) : load("user"),
      loadOAuth: load("oauth"),
      loadGameBindings: load("game"),
      loadSocialPlatform: load("social"),
      loadAuthorizedSocials: load("auth-social"),
    },
  })
  const { reply, answer } = pendingReply()
  services.api.set(`/api/admin/users/u-1/${action}`, reply)
  return { actions, answer, leave, reloads, refs: state.refs }
}

const PASSWORD = "0f1e2d3c4b5a6978"

describe("an action of the user page", () => {
  it("tells its result on the page", async () => {
    const { actions, answer, reloads } = openPage("ban")
    const done = actions.handleBan()
    answer(account({ userId: "u-1", clearedSessions: true, revokedOAuthTokens: true }))
    await done
    expect(toasts).toEqual([{ kind: "success", title: "已封禁用户", lasting: false }])
    expect(reloads).toEqual(["user"])
  })

  it("names the user in what it left undone, on the page and after it", async () => {
    const warning = { kind: "warning", title: "Miku：已封禁，但清理没有完成", lasting: true }
    for (const leaves of [false, true]) {
      toasts = []
      const { actions, answer, leave, reloads } = openPage("ban")
      const done = actions.handleBan()
      if (leaves) leave()
      answer(account({ userId: "u-1", clearedSessions: false, revokedOAuthTokens: true }))
      await done
      expect(toasts).toEqual([warning])
      expect(reloads).toEqual(leaves ? [] : ["user"])
    }
  })

  it("still tells a success or a failure once the admin has left", async () => {
    const ban = openPage("ban")
    const banned = ban.actions.handleBan()
    ban.leave()
    ban.answer(account({ userId: "u-1", clearedSessions: true, revokedOAuthTokens: true }))
    await banned

    // On the page its dialog reports a failure; that dialog is gone.
    const logout = openPage("force-logout")
    const loggedOut = logout.actions.handleForceLogout()
    logout.leave()
    logout.answer(refused(503, "redis unavailable"))
    await loggedOut
    expect(toasts.map(({ kind, title }) => [kind, title])).toEqual([
      ["success", "Miku：已封禁用户"],
      ["error", "Miku：强制登出失败"],
    ])
  })
})

describe("an e-mail change", () => {
  it("that failed half-way says so after the page was left as well", async () => {
    const { actions, answer, leave, refs } = openPage("email")
    refs.emailChange.value = { from: "old@example.com", to: "new@example.com" }
    const done = actions.handleEmailUpdate()
    leave()
    answer(refused(500, "email updated in identity provider but failed to sync local record"))
    await done
    expect(toasts).toEqual([{ kind: "error", title: "Miku：更新邮箱失败", lasting: false }])
    expect(descriptions).toEqual([i18n.global.t("adminUsers.outcome.emailHalfUpdated")])
  })

  it("that may not have lasted is no success, and the same address can be saved again", async () => {
    const { actions, answer, refs } = openPage("email")
    const type = (email: string) => {
      refs.editEmail.value = email
      refs.emailConfirmOpen.value = false
      actions.requestEmailUpdate()
      return refs.emailConfirmOpen.value
    }
    refs.user.value!.userData.emailInfo = { email: "new@example.com", verified: false }
    expect(type("new@example.com")).toBe(false)

    refs.emailChange.value = { from: "old@example.com", to: "new@example.com" }
    const done = actions.handleEmailUpdate()
    answer(account({ userId: "u-1", email: "new@example.com", verified: false, changeUnconfirmed: true }))
    await done
    expect(toasts).toEqual([{ kind: "warning", title: "Miku：邮箱可能没有更新", lasting: true }])
    expect(descriptions).toEqual([i18n.global.t("adminUsers.outcome.changeUnconfirmed")])
    expect(type("new@example.com")).toBe(true)
    expect(type("New@Example.com")).toBe(true)

    // Once it is confirmed, there is nothing left to change.
    const again = openPage("email")
    again.refs.user.value!.userData.emailInfo = { email: "new@example.com", verified: false }
    again.refs.unconfirmedEmail.value = "new@example.com"
    again.refs.emailChange.value = { from: "new@example.com", to: "new@example.com" }
    const saved = again.actions.handleEmailUpdate()
    again.answer(account({ userId: "u-1", email: "new@example.com", verified: false }))
    await saved
    expect(toasts.at(-1)).toEqual({ kind: "success", title: "邮箱已更新", lasting: false })
    expect(again.refs.unconfirmedEmail.value).toBe("")
  })
})

describe("the ways to sign in that are left after an e-mail change", () => {
  const change = async (reloadFails: boolean, answered: object) => {
    toasts = []
    descriptions = []
    const { actions, answer, refs } = openPage("email", { reloadFails })
    refs.emailChange.value = { from: "old@example.com", to: "new@example.com" }
    const done = actions.handleEmailUpdate()
    answer(account({ userId: "u-1", email: "new@example.com", verified: false, ...answered }))
    await done
    return toasts.map(({ kind }, index) => [kind, descriptions[index]])
  }
  const note = "原来的登录方式仍然有效：通行密钥"

  it("are named once, whether or not the page can be loaded again", async () => {
    const methods = { remainingSignInMethods: ["passkey", "totp"] }
    expect(await change(false, methods)).toEqual([["success", note]])
    const [failed, ...others] = await change(true, methods)
    expect(others).toEqual([])
    expect(failed).toEqual(["warning", expect.stringMatching(new RegExp(`\\n${note}$`))])

    const unconfirmed = ["warning", `${i18n.global.t("adminUsers.outcome.changeUnconfirmed")}\n${note}`]
    const [first, second] = await change(true, { ...methods, changeUnconfirmed: true })
    expect(first).toEqual(unconfirmed)
    expect(second[1]).not.toContain(note)
  })

  it("are left out when nobody knows them", async () => {
    expect(await change(false, {})).toEqual([["success", undefined]])
  })
})

describe("a password reset", () => {
  it("shows the temporary password on the page only", async () => {
    const { actions, answer, refs } = openPage("reset-password")
    const done = actions.handleResetPassword()
    answer(account({ userId: "u-1", clearedSessions: true, temporaryPassword: PASSWORD }))
    await done
    expect(refs.temporaryPassword.value).toBe(PASSWORD)
    expect(toasts).toEqual([])
  })

  it("says that the password was lost when the admin has left", async () => {
    const { actions, answer, leave, refs } = openPage("reset-password")
    const done = actions.handleResetPassword()
    leave()
    answer(account({ userId: "u-1", clearedSessions: false, temporaryPassword: PASSWORD }))
    await done
    expect(refs.temporaryPassword.value).toBe("")
    expect(toasts).toEqual([{ kind: "warning", title: "Miku：密码已重置，但临时密码不再显示", lasting: true }])
  })

  it("that may not have lasted is no success, on the page and after it", async () => {
    const unconfirmed = i18n.global.t("adminUsers.outcome.changeUnconfirmed")
    for (const { leaves, temporaryPassword, description } of [
      { leaves: false, temporaryPassword: PASSWORD, description: unconfirmed },
      { leaves: false, temporaryPassword: undefined, description: unconfirmed },
      { leaves: true, temporaryPassword: PASSWORD, description: `${unconfirmed}\n${i18n.global.t("adminUsers.outcome.temporaryPasswordGone")}` },
      { leaves: true, temporaryPassword: undefined, description: unconfirmed },
    ]) {
      toasts = []
      descriptions = []
      const { actions, answer, leave } = openPage("reset-password")
      const done = actions.handleResetPassword()
      if (leaves) leave()
      answer(account({ userId: "u-1", clearedSessions: true, changeUnconfirmed: true, temporaryPassword }))
      await done
      expect(toasts).toEqual([{ kind: "warning", title: "Miku：密码可能没有重置", lasting: true }])
      expect(descriptions).toEqual([description])
    }
  })

  it("has nothing to lose without one", async () => {
    const { actions, answer, leave } = openPage("reset-password")
    const done = actions.handleResetPassword()
    leave()
    answer(account({ userId: "u-1", clearedSessions: true }))
    await done
    expect(toasts).toEqual([{ kind: "success", title: "Miku：已重置密码", lasting: false }])
  })
})

describe("a permanent deletion", () => {
  it("opens the list only from the page of that user", async () => {
    for (const leaves of [false, true]) {
      const { actions, answer, leave } = openPage("permanent")
      let opened = false
      const done = actions.handleDelete("u-1", async () => {
        opened = true
      })
      if (leaves) leave()
      answer(account({ userId: "u-1", deleted: true }))
      await done
      expect(opened).toBe(!leaves)
    }
    expect(toasts.map((shown) => shown.title)).toEqual(["账号及其绑定已永久删除", "Miku：账号及其绑定已永久删除"])
  })
})
