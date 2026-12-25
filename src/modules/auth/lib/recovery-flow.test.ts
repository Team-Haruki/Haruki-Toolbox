import { describe, expect, test } from "bun:test"
import { resolveRecoveryStep } from "./recovery-flow"

const loaded = { hasFlow: true, loading: false, failed: false, failedStatus: null, state: "sent_email", fieldNames: ["code"] }

describe("resolveRecoveryStep", () => {
  test("asks for the address without a flow, whatever an earlier flow left behind", () => {
    expect(resolveRecoveryStep({ ...loaded, hasFlow: false })).toBe("address")
    expect(resolveRecoveryStep({ ...loaded, hasFlow: false, loading: true })).toBe("address")
  })

  test("takes the code of a flow that has the field", () => {
    expect(resolveRecoveryStep({ ...loaded, loading: true })).toBe("loading")
    expect(resolveRecoveryStep(loaded)).toBe("code")
    expect(resolveRecoveryStep({ ...loaded, state: "" })).toBe("code")
  })

  test("goes back to the address when the flow takes no code", () => {
    expect(resolveRecoveryStep({ ...loaded, state: "choose_method", fieldNames: ["email"] })).toBe("address-after-flow")
    expect(resolveRecoveryStep({ ...loaded, fieldNames: [] })).toBe("address-after-flow")
  })

  test("does not offer the code form of a finished flow again", () => {
    expect(resolveRecoveryStep({ ...loaded, state: "passed_challenge" })).toBe("link-used")
  })

  test("tells a link that is gone from a Kratos that does not answer", () => {
    for (const failedStatus of [403, 404, 410]) {
      expect(resolveRecoveryStep({ ...loaded, failed: true, failedStatus })).toBe("link-expired")
    }
    for (const failedStatus of [null, 429, 500, 502, 503]) {
      expect(resolveRecoveryStep({ ...loaded, failed: true, failedStatus })).toBe("unreachable")
    }
  })
})
