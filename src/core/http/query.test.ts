import { expect, test } from "bun:test"
import { createPageQuery, setQueryValue, setTrimmedQueryValue } from "@/core/http/query"

test("a query carries what was given and nothing for what was not", () => {
  const params = createPageQuery(2, 50)
  setQueryValue(params, "success", false)
  setQueryValue(params, "from", undefined)
  setQueryValue(params, "to", null)
  setTrimmedQueryValue(params, "game_user_id", " 12 ")
  setTrimmedQueryValue(params, "search", "  ")

  expect(params).toEqual({ page: 2, page_size: 50, success: false, game_user_id: "12" })
})
