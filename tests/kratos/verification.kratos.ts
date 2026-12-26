import { expect, test, type APIRequestContext, type Page } from "@playwright/test"
import { randomUUID } from "node:crypto"
import { KRATOS_ADMIN_URL, KRATOS_PUBLIC_URL, probeSession } from "./helpers"

// Signing up and confirming the address, up to the page the person came for.
// Kratos sends the code itself while its verification is on. The backend does
// once it is off, which is what the second half needs:
//   SELFSERVICE_FLOWS_VERIFICATION_ENABLED=false bun run e2e:kratos verification
const KRATOS_VERIFIES = process.env.SELFSERVICE_FLOWS_VERIFICATION_ENABLED !== "false"
const BACKEND = "http://127.0.0.1:9"
const TARGET = "/tos?from=a%2Bb"
const CODE = "12345678"

interface NewPerson {
  email: string
  password: string
}

let person: NewPerson

async function findIdentity(request: APIRequestContext): Promise<{ id: string; verified: boolean }> {
  const response = await request.get(`${KRATOS_ADMIN_URL}/admin/identities`, { params: { credentials_identifier: person.email } })
  const [identity] = await response.json() as Array<{ id: string; verifiable_addresses: Array<{ verified: boolean }> }>
  return { id: identity!.id, verified: identity!.verifiable_addresses[0]!.verified }
}

/** The backend of a person who has no account until the address is confirmed. */
async function mockBackend(page: Page) {
  const calls: string[] = []
  await page.route(`${BACKEND}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname
    const session = await (await page.context().request.get(`${KRATOS_PUBLIC_URL}/sessions/whoami`)).json() as {
      identity?: { id: string; verifiable_addresses: Array<{ verified: boolean }> }
    }
    const answer = (status: number, message: string, updatedData?: object) => route.fulfill({ status, json: { status, message, updatedData } })
    if (path === "/api/user/me") {
      return session.identity?.verifiable_addresses[0]?.verified
        ? answer(200, "ok", { userId: "user-1", name: "New", emailInfo: { email: person.email, verified: true } })
        : answer(401, "invalid user session")
    }
    if (path.startsWith("/api/user/me/email-verification/")) {
      calls.push(path)
      if (path.endsWith("/verify")) {
        const changed = await page.context().request.patch(`${KRATOS_ADMIN_URL}/admin/identities/${session.identity!.id}`, {
          data: [
            { op: "replace", path: "/verifiable_addresses/0/verified", value: true },
            { op: "replace", path: "/verifiable_addresses/0/status", value: "completed" },
          ],
        })
        expect(changed.status(), await changed.text()).toBe(200)
      }
      return answer(200, "ok", { emailInfo: { email: person.email, verified: path.endsWith("/verify") } })
    }
    return answer(503, "backend not running in this test")
  })
  return calls
}

async function signUp(page: Page, path: string) {
  await page.goto(path)
  await page.locator('input[name="traits.email"]').fill(person.email)
  await page.locator('input[name="traits.name"]').fill("New")
  await page.locator('button[type="submit"][name="method"][value="profile"]').click()
  await page.locator('input[name="password"]').fill(person.password)
  await page.locator('button[type="submit"][name="method"][value="password"]').click()
  await page.waitForURL(/\/user\/verification/)
}

const confirmed = (page: Page) => page.waitForURL((url) => url.pathname + url.search === TARGET)

test.beforeEach(() => {
  person = { email: `new-${randomUUID().slice(0, 8)}@example.com`, password: `Pw-${randomUUID()}` }
})

test.afterEach(async ({ request }) => {
  await request.delete(`${KRATOS_ADMIN_URL}/admin/identities/${(await findIdentity(request)).id}`)
})

test.describe("while Kratos verifies addresses", () => {
  test.skip(!KRATOS_VERIFIES, "its verification is off")

  test("its own code leads on to the target", async ({ page, request }) => {
    const calls = await mockBackend(page)
    await signUp(page, `/user/register?redirect=${encodeURIComponent(TARGET)}`)
    await expect(page).toHaveURL(/[?&]flow=/)
    let mailed = ""
    await expect.poll(async () => {
      const messages = await (await request.get(`${KRATOS_ADMIN_URL}/admin/courier/messages`, { params: { recipient: person.email } })).json() as Array<{ body: string }>
      mailed = /\b\d{6}\b/.exec(messages[0]?.body ?? "")?.[0] ?? ""
      return mailed
    }).not.toBe("")
    await page.getByLabel("验证码", { exact: true }).fill(mailed)
    await page.getByRole("button", { name: "提交验证" }).click()
    await page.getByRole("link", { name: "继续" }).click()
    await confirmed(page)
    expect((await findIdentity(request)).verified).toBe(true)
    expect(calls).toEqual([])
  })

  test("the page without a flow takes the backend's code", async ({ page, request }) => {
    await mockBackend(page)
    await signUp(page, "/user/register")
    await page.goto(TARGET)
    // Asked once, on the first page after the sign-up.
    await expect(page.getByTestId("verification-address")).toHaveText(person.email)
    await page.getByRole("button", { name: "发送验证码", exact: true }).click()
    await page.getByLabel("验证码", { exact: true }).fill(CODE)
    await page.getByRole("button", { name: "提交验证" }).click()
    await confirmed(page)
    expect((await findIdentity(request)).verified).toBe(true)
  })
})

test.describe("once Kratos does not verify addresses any more", () => {
  test.skip(KRATOS_VERIFIES, "its verification is on")

  test("sign-up leads to the backend's code and on to the target", async ({ page, request }) => {
    const calls = await mockBackend(page)
    await signUp(page, `/user/register?redirect=${encodeURIComponent(TARGET)}`)
    expect(new URL(page.url()).searchParams.get("flow")).toBeNull()
    await expect(page.getByTestId("verification-address")).toHaveText(person.email)
    await page.getByRole("button", { name: "发送验证码", exact: true }).click()
    await page.getByLabel("验证码", { exact: true }).fill(CODE)
    await page.getByRole("button", { name: "提交验证" }).click()
    await confirmed(page)
    expect((await probeSession(page)).status).toBe(200)
    expect((await findIdentity(request)).verified).toBe(true)
    expect(calls.map((path) => path.split("/").at(-1))).toEqual(["send", "verify"])
  })

  test("an old link with a flow gives way to the new page", async ({ page }) => {
    await mockBackend(page)
    await signUp(page, "/user/register")
    await page.goto(`/user/verification?flow=${randomUUID()}&return_to=${encodeURIComponent(TARGET)}`)
    await expect(page.getByTestId("verification-address")).toHaveText(person.email)
    expect(new URL(page.url()).searchParams.get("flow")).toBeNull()
  })
})

test("a wrong address is changed in the settings, which come back to the page", async ({ page }) => {
  await mockBackend(page)
  await signUp(page, "/user/register")
  await page.goto(`/user/verification?return_to=${encodeURIComponent(TARGET)}`)
  await page.getByRole("button", { name: "邮箱写错了？" }).click()
  const field = page.locator('input[name="traits.email"]')
  await expect(field).toHaveValue(person.email)
  await expect(page.locator("[data-kratos-group]")).toHaveCount(1)
  person.email = `right-${randomUUID().slice(0, 8)}@example.com`
  await field.fill(person.email)
  await page.locator('button[type="submit"][name="method"][value="profile"]').click()
  await page.waitForURL(/\/user\/verification/)
  if (new URL(page.url()).searchParams.has("flow")) {
    // Kratos starts a verification of the new address by itself.
    expect(KRATOS_VERIFIES).toBe(true)
    return
  }
  await expect(page.getByTestId("verification-address")).toHaveText(person.email)
  expect(new URL(page.url()).searchParams.get("return_to")).toBe(TARGET)
})
