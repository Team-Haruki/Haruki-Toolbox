import { computed, onMounted } from "vue"
import { useLatestRequest } from "@/composables/useLatestRequest"
import { getFriendLinks } from "@/modules/navigation/api/friend-links"

/** A failed load is rendered inline by the page (no toast: the page itself is the feedback). */
export function useFriendLinks() {
  const { data, loading, error, load } = useLatestRequest(getFriendLinks)

  onMounted(() => {
    void load()
  })

  return {
    friendLinks: computed(() => data.value ?? []),
    loading,
    error,
    reload: load,
  }
}
