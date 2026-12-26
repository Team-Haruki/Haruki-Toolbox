import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { forwardToIdentityService, isOwnRequest, localCookie, type DevServices } from './dev-services-plugin'

const SITE = 'https://site.example'
const LOCAL = 'http://localhost:5173'

describe('isOwnRequest', () => {
    test('takes the page, an address typed in and a tool', () => {
        expect(isOwnRequest({ origin: LOCAL, 'sec-fetch-site': 'same-origin' }, LOCAL)).toBe(true)
        expect(isOwnRequest({ 'sec-fetch-site': 'none' }, LOCAL)).toBe(true)
        expect(isOwnRequest({}, LOCAL)).toBe(true)
    })

    test('refuses every other page, one on another local port too', () => {
        expect(isOwnRequest({ origin: 'https://evil.example' }, LOCAL)).toBe(false)
        expect(isOwnRequest({ origin: 'http://localhost:3000' }, LOCAL)).toBe(false)
        expect(isOwnRequest({ origin: 'null' }, LOCAL)).toBe(false)
        expect(isOwnRequest({ 'sec-fetch-site': 'same-site' }, LOCAL)).toBe(false)
        expect(isOwnRequest({ 'sec-fetch-site': 'cross-site' }, LOCAL)).toBe(false)
    })
})

test('localCookie keeps a cookie usable on http://localhost', () => {
    expect(localCookie('a=1; Path=/; Domain=site.example; Max-Age=60; HttpOnly; Secure; SameSite=Lax'))
        .toBe('a=1; Path=/; Max-Age=60; HttpOnly; SameSite=Lax')
    expect(localCookie('b=2; SameSite=None; Secure; Path=/')).toBe('b=2; SameSite=Lax; Path=/')
    expect(localCookie('c=Secure; Path=/')).toBe('c=Secure; Path=/')
})

describe('forwardToIdentityService', () => {
    const seen: { url: string, headers: Headers, body: string }[] = []
    let upstream: ReturnType<typeof Bun.serve>
    let bridge: Server
    let address = ''

    beforeAll(async () => {
        upstream = Bun.serve({
            port: 0,
            hostname: '127.0.0.1',
            async fetch(request) {
                seen.push({ url: request.url, headers: request.headers, body: await request.text() })
                const self = upstream.url.origin
                if (request.method === 'POST') {
                    const headers = new Headers({ location: `${SITE}/user/login?return_to=${encodeURIComponent(`${SITE}/cards`)}` })
                    headers.append('set-cookie', 'one=1; Domain=site.example; Secure')
                    headers.append('set-cookie', 'two=2; Secure')
                    return new Response(null, { status: 303, headers })
                }
                return Response.json({ return_to: `${SITE}/cards`, ui: { action: `${self}/self-service/login?flow=x` } })
            },
        })
        const services: DevServices = { site: SITE, auth: upstream.url.origin, apis: {} }
        bridge = createServer((req, res) => void forwardToIdentityService(req, res, services, LOCAL))
        await new Promise<void>((resolve) => bridge.listen(0, '127.0.0.1', resolve))
        address = `http://127.0.0.1:${(bridge.address() as AddressInfo).port}`
    })

    afterAll(async () => {
        bridge.close()
        await upstream.stop(true)
    })

    test('asks under the address of the site and answers with the local one', async () => {
        const target = encodeURIComponent(`${LOCAL}/cards`)
        const answer = await fetch(`${address}/self-service/login/flows?id=x&return_to=${target}`, {
            headers: { cookie: 's=1', accept: 'application/json', 'x-other': '1' },
        })
        const { url, headers } = seen.at(-1)!
        expect(url).toEndWith(`/self-service/login/flows?id=x&return_to=${encodeURIComponent(`${SITE}/cards`)}`)
        expect(headers.get('cookie')).toBe('s=1')
        expect(headers.get('referer')).toBe(`${SITE}/`)
        expect(headers.has('origin')).toBe(false)
        expect(headers.has('x-other')).toBe(false)
        expect(await answer.json()).toEqual({ return_to: `${LOCAL}/cards`, ui: { action: `${LOCAL}/self-service/login?flow=x` } })
    })

    test('passes a form on and brings the browser back', async () => {
        const answer = await fetch(`${address}/self-service/login?flow=x`, {
            method: 'POST',
            redirect: 'manual',
            headers: { origin: LOCAL, 'content-type': 'application/x-www-form-urlencoded' },
            body: `identifier=a&return_to=${encodeURIComponent(LOCAL)}`,
        })
        expect(seen.at(-1)!.headers.get('origin')).toBe(SITE)
        expect(seen.at(-1)!.body).toBe(`identifier=a&return_to=${encodeURIComponent(SITE)}`)
        expect(answer.status).toBe(303)
        expect(answer.headers.get('location')).toBe(`${LOCAL}/user/login?return_to=${encodeURIComponent(`${LOCAL}/cards`)}`)
        expect(answer.headers.getSetCookie()).toEqual(['one=1', 'two=2'])
    })
})
