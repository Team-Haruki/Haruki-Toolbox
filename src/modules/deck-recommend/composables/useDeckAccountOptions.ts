import { computed, watch } from "vue"
import { useI18n } from "vue-i18n"
import { formatGameAccountLabel } from "@/lib/game-account-display"
import { resolveSekaiRegionLabel } from "@/lib/sekai-region"
import {
  ensureAccessibleGameAccountsLoaded,
  getAccessibleGameAccountsRef,
  getAccessibleGameAccountsSettledRef,
} from "@/shared/sekai/user-snapshot/accessible-accounts"
import { buildSelectableGameAccounts } from "@/shared/sekai/user-snapshot/selectable-accounts"
import { useSettingsStore } from "@/shared/stores/settings"
import { useUserStore } from "@/shared/stores/user"
import type { SekaiRegion } from "@/types"

export type DeckAccountOption = {
  key: string
  server: SekaiRegion
  uid: string
  label: string
  verified: boolean
  isDefault: boolean
  ownership?: "own" | "granted"
  ownerName: string | null
}

/** The accounts a deck can be built for: the player's own and the ones shared with them. */
export function useDeckAccountOptions() {
  const { t } = useI18n()
  const userStore = useUserStore()
  const settingsStore = useSettingsStore()
  const accessibleAccounts = getAccessibleGameAccountsRef()

  watch(
    () => userStore.userId,
    (userId) => {
      ensureAccessibleGameAccountsLoaded(userId || null)
    },
    { immediate: true },
  )

  const accountOptions = computed<DeckAccountOption[]>(() => {
    // Hold until the post-login sync hydrates bindings: a grants-only list in
    // that window would select a shared account over the player's own.
    if (!Array.isArray(userStore.gameAccountBindings)) {
      return []
    }
    // Every mode reads only the Suite upload (MySekai mode included), which the
    // "recommend" capability already requires.
    return buildSelectableGameAccounts(userStore.gameAccountBindings, accessibleAccounts.value, "recommend")
      .map((account) => {
        const uid = String(account.userId)
        return {
          key: account.key,
          server: account.server,
          uid,
          verified: account.verified === true,
          isDefault: account.isDefault === true,
          ownership: account.ownership,
          ownerName: account.owner?.name ?? null,
          label: formatGameAccountLabel({
            regionLabel: resolveSekaiRegionLabel(account.server, t),
            uid,
            hideUid: settingsStore.hideGameUserId,
          }),
        }
      })
  })

  return {
    accountOptions,
    /** Whether the accounts shared with the player are known yet. */
    accountsSettled: getAccessibleGameAccountsSettledRef(),
  }
}

/** The account a page starts with; "" without any. */
export function pickDefaultDeckAccountKey(accounts: readonly Pick<DeckAccountOption, "key" | "isDefault">[]): string {
  return (accounts.find((account) => account.isDefault) ?? accounts[0])?.key ?? ""
}
