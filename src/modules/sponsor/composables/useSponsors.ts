import { computed, onMounted } from "vue"
import { useLatestRequest } from "@/composables/useLatestRequest"
import { getSponsorPageData } from "@/modules/sponsor/api/sponsors"
import type { SponsorSummary } from "@/modules/sponsor/types"

const EMPTY_SUMMARY: SponsorSummary = {
  totalAmount: null,
  supporterCount: 0,
  generatedAt: "",
}

export function useSponsors() {
  const { data, loading, error, load } = useLatestRequest(getSponsorPageData)

  onMounted(() => {
    void load()
  })

  return {
    supporters: computed(() => data.value?.supporters ?? []),
    summary: computed(() => data.value?.summary ?? EMPTY_SUMMARY),
    loading,
    loadFailed: computed(() => error.value !== null),
    retry: load,
  }
}
