import { expect, test } from "bun:test"
import { qqOfAccountEmail } from "./account-email-qq"

test("only a QQ number's own mailbox names the number", () => {
  expect(qqOfAccountEmail("123456@qq.com")).toBe("123456")
  expect(qqOfAccountEmail(" 1234567890@QQ.com ")).toBe("1234567890")
  for (const email of ["1234@qq.com", "12345678901@qq.com", "0123456@qq.com", "kanade@qq.com", "123456@vip.qq.com", "a123456@qq.com", "123456@qq.com.example", "", null, undefined]) {
    expect(qqOfAccountEmail(email)).toBe("")
  }
})
