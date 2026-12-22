import { computed, onMounted } from "vue"
import { useLatestRequest } from "@/composables/useLatestRequest"
import { getFriendGroups } from "@/modules/navigation/api/friend-groups"

/** A failed load is rendered inline by the page (no toast: the page itself is the feedback). */
export function useFriendGroups() {
  const { data, loading, error, load } = useLatestRequest(async () =>
    (await getFriendGroups()).filter((group) => group.groupList.length > 0))

  onMounted(() => {
    void load()
  })

  return {
    groupData: computed(() => data.value ?? []),
    loading,
    error,
    reload: load,
  }
}
