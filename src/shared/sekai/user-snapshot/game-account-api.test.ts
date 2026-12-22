import { describe, expect, it } from "bun:test"

const storage = {
  length: 0,
  clear: () => undefined,
  getItem: () => null,
  key: () => null,
  removeItem: () => undefined,
  setItem: () => undefined,
}

Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true })
Object.defineProperty(globalThis, "sessionStorage", { value: storage, configurable: true })

const {
  unwrapGameAccountDataResponse,
  unwrapUserProfileResponse,
} = await import("./game-account-api")

describe("game account api helpers", () => {
  it("unwraps direct or updatedData user profile responses", () => {
    const directProfile = {
      userDeck: {
        leader: 101,
        member1: 101,
        member2: 102,
        member3: 103,
        member4: 104,
        member5: 105,
      },
    }
    expect(unwrapUserProfileResponse(directProfile)).toBe(directProfile)

    const wrappedProfile = {
      updatedData: directProfile,
    }
    expect(unwrapUserProfileResponse(wrappedProfile)).toBe(directProfile)
  })

  it("unwraps direct or updatedData game account data responses", () => {
    const directData = { userCards: [{ cardId: 1 }] }
    expect(unwrapGameAccountDataResponse(directData)).toBe(directData)
    expect(unwrapGameAccountDataResponse({ updatedData: directData })).toBe(directData)
  })

  it("unwraps Mongo-exported array game account data responses", () => {
    const directData = { userCards: [{ cardId: 1 }] }
    expect(unwrapGameAccountDataResponse([directData])).toBe(directData)
    expect(unwrapGameAccountDataResponse({ updatedData: [directData] })).toBe(directData)
  })

  it("unwraps nested API envelope game account data responses", () => {
    const directData = { userCards: [{ cardId: 1 }] }
    expect(unwrapGameAccountDataResponse({ data: { updatedData: [directData] } })).toBe(directData)
    expect(unwrapGameAccountDataResponse({ payload: { data: directData } })).toBe(directData)
  })
})
