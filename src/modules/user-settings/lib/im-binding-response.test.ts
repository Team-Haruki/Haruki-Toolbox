import { describe, expect, test } from "bun:test"
import { extractUpdatedSocial } from "./im-binding-response"

describe("im binding response helpers", () => {
  test("extractUpdatedSocial supports nested snake_case payload", () => {
    const result = extractUpdatedSocial({
      data: {
        updatedData: {
          social_platform_info: {
            platform: "qq",
            user_id: "10086",
            verified: true,
          },
        },
      },
    })

    expect(result).toEqual({
      platform: "qq",
      userId: "10086",
      verified: true,
    })
  })
})
