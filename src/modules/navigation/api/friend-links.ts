import { requestWithResponse } from "@/core/http/call-api"
import type { FriendLinkItem } from "@/modules/navigation/types"
import { normalizeFriendLink, normalizeList } from "./normalize"

/** Every friend link. The backend answers in pages of 100 and names the next one in `X-Next-Page`. */
export async function getFriendLinks() {
  const links: FriendLinkItem[] = []
  let page: number | undefined
  do {
    const response = await requestWithResponse<unknown>("/api/misc/friend_links", {
      method: "GET",
      params: page ? { page } : undefined,
    })
    links.push(...normalizeList(response.data, normalizeFriendLink))
    const next = Number(response.headers["x-next-page"])
    page = next > (page ?? 1) ? next : undefined
  } while (page)
  return links
}
