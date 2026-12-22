import { onBeforeUnmount, onMounted, watch } from "vue"
import { createAdminUserDetailActions } from "@/modules/admin-users/composables/useAdminUserDetailActions"
import { createAdminUserDetailAsync } from "@/modules/admin-users/composables/useAdminUserDetailAsync"
import { createAdminUserDetailLoaders } from "@/modules/admin-users/composables/useAdminUserDetailLoaders"
import { createAdminUserDetailState } from "@/modules/admin-users/composables/useAdminUserDetailState"
import { describeTemporaryPasswordGone } from "@/modules/admin-users/lib/action-outcome"
import { translate } from "@/shared/i18n"
import { showPersistentWarning } from "@/shared/lib/admin/persistent-warning"

type ValueOrGetter<T> = T | (() => T)

function resolveValue<T>(value: ValueOrGetter<T>): T {
  return typeof value === "function" ? (value as () => T)() : value
}

export function useAdminUserDetail(userId: ValueOrGetter<string>) {
  const state = createAdminUserDetailState()
  const { refs } = state
  const resolvedUserId = () => resolveValue(userId)
  let latestUserRouteRequestId = 0

  // Of the user on screen: the route can already name the next one.
  const userLabel = () => {
    const shown = refs.user.value?.userData
    return shown?.name || shown?.userId || resolvedUserId()
  }

  const { runLoad, runTask, runAction, invalidateLoads, invalidateActions } = createAdminUserDetailAsync(refs.actionLoading, refs.taskLoading, userLabel)
  const loaders = createAdminUserDetailLoaders({ userId: resolvedUserId, state, runLoad })
  const actions = createAdminUserDetailActions({
    userId: resolvedUserId,
    state,
    runTask,
    runAction,
    loaders,
  })

  function leaveUser() {
    invalidateLoads()
    invalidateActions()
    // The dialog with the password goes with the page.
    if (refs.temporaryPassword.value) {
      const { title, description } = describeTemporaryPasswordGone(translate)
      showPersistentWarning(translate("adminUsers.detail.toast.aboutUser", { user: userLabel(), message: title }), description)
    }
  }

  async function loadUserForCurrentRoute() {
    const requestId = ++latestUserRouteRequestId
    leaveUser()
    state.resetForUserChange()
    await loaders.loadUser()
    if (requestId !== latestUserRouteRequestId) return
    // Nothing to show the sections under when the user itself did not load.
    if (refs.user.value) {
      loaders.loadSections()
    }
  }

  watch(
    () => resolvedUserId(),
    (nextUserId, previousUserId) => {
      if (nextUserId === previousUserId) return
      void loadUserForCurrentRoute()
    }
  )

  onMounted(() => {
    void loadUserForCurrentRoute()
  })

  onBeforeUnmount(() => {
    latestUserRouteRequestId += 1
    leaveUser()
  })

  return {
    ...refs,
    sectionLoaded: state.sectionLoaded,
    reloadUser: () => {
      void loadUserForCurrentRoute()
    },
    // A section's inline retry.
    reloadActivity: () => {
      void loaders.loadActivities()
    },
    reloadOAuth: () => {
      void loaders.loadOAuth()
    },
    reloadGameBindings: () => {
      void loaders.loadGameBindings()
    },
    reloadSocial: () => {
      void loaders.loadSocialPlatform()
    },
    reloadAuthorizedSocials: () => {
      void loaders.loadAuthorizedSocials()
    },
    ...actions,
  }
}
