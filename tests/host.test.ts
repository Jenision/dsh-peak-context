import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, describe, it } from 'node:test'
import type { Context } from '@deepseek-ai/cordis'
import {
  apply,
  BUILTIN_PRICING_CATALOG,
  createPeakContextDataService,
  getCacheFilePath,
  PEAK_CONTEXT_STATUS_PATH,
} from '../src/index.ts'

const tempDirs: string[] = []

after(async () => {
  await Promise.all(tempDirs.map(dir => rm(dir, { recursive: true, force: true })))
})

describe('createPeakContextDataService', () => {
  it('syncs holidays and pricing remotely, persists cache, and reloads it from disk', async () => {
    const dshHome = await mkdtemp(join(tmpdir(), 'dsh-peak-context-'))
    tempDirs.push(dshHome)

    const fakeFetch: typeof fetch = async (input) => {
      const url = String(input)
      if (url.includes('2026.json')) {
        return new Response(JSON.stringify({
          days: [
            { date: '2026-01-01', isOffDay: true },
            { date: '2026-01-04', isOffDay: false },
            { date: '2026-12-25', isOffDay: true },
          ],
        }), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      if (url.includes('2027.json')) {
        return new Response(JSON.stringify({
          days: [{ date: '2027-01-01', isOffDay: true }],
        }), { status: 200, headers: { 'content-type': 'application/json' } })
      }
      if (url.includes('/zh-cn/quick_start/pricing')) {
        return new Response(`
          <div>deepseek-flash: ¥0.03 ¥0.06 ¥1.50 ¥3.00 ¥5.00 ¥10.00</div>
        `, { status: 200 })
      }
      if (url.includes('/quick_start/pricing')) {
        return new Response(`
          <div>deepseek-flash: $0.004 $0.008 $0.20 $0.40 $0.80 $1.60</div>
        `, { status: 200 })
      }
      return new Response('not found', { status: 404 })
    }

    const fixedNow = Date.UTC(2026, 11, 9, 9, 0, 0)
    const service1 = createPeakContextDataService({
      dshHome,
      fetchImpl: fakeFetch,
      now: () => fixedNow,
    })

    assert.equal(service1.getStatus().holidays.source, 'builtin')
    const synced = await service1.refreshIfStale()
    assert.equal(synced.holidays.source, 'remote')
    assert.deepEqual(synced.holidays.years['2026'], ['2026-01-01', '2026-12-25'])
    assert.equal(synced.pricing.source, 'remote')
    assert.deepEqual(
      synced.pricing.catalog.models['deepseek-flash']?.cny.offPeak,
      { cacheHit: 0.03, cacheMiss: 1.5, output: 5.0 },
    )
    assert.deepEqual(
      synced.pricing.catalog.models['deepseek-flash']?.usd.peak,
      { cacheHit: 0.008, cacheMiss: 0.4, output: 1.6 },
    )

    const rawCache = await readFile(getCacheFilePath(dshHome), 'utf8')
    assert.ok(rawCache.includes('2026-12-25'))

    // Reload from disk while network is offline
    const offlineFetch: typeof fetch = async () => {
      throw new Error('offline')
    }
    const service2 = createPeakContextDataService({
      dshHome,
      fetchImpl: offlineFetch,
      now: () => fixedNow + 60_000,
    })
    const cached = service2.getStatus()
    assert.equal(cached.holidays.source, 'cache')
    assert.deepEqual(cached.holidays.years['2026'], ['2026-01-01', '2026-12-25'])
    assert.equal(cached.pricing.source, 'cache')
    assert.equal(service2.isStale(), false)
  })

  it('falls back cleanly to built-in data when network fails', async () => {
    const dshHome = await mkdtemp(join(tmpdir(), 'dsh-peak-context-offline-'))
    tempDirs.push(dshHome)

    const failingFetch: typeof fetch = async () => {
      throw new Error('network error')
    }

    const service = createPeakContextDataService({
      dshHome,
      fetchImpl: failingFetch,
    })
    const status = await service.refreshIfStale()
    assert.equal(status.holidays.source, 'builtin')
    assert.equal(status.pricing.source, 'builtin')
    assert.deepEqual(
      status.pricing.catalog.models['deepseek-flash']?.cny,
      BUILTIN_PRICING_CATALOG.models['deepseek-flash']?.cny,
    )
  })
})

describe('host apply()', () => {
  it('registers GET /api/peak-context.status and returns valid JSON status', async () => {
    const dshHome = await mkdtemp(join(tmpdir(), 'dsh-peak-context-route-'))
    tempDirs.push(dshHome)
    const prevHome = process.env['DSH_HOME']
    process.env['DSH_HOME'] = dshHome

    try {
      let registeredPath = ''
      let registeredMethods: string[] = []
      let registeredFetch: ((req: Request) => Promise<Response>) | undefined
      let effectDisposer: (() => void) | undefined

      const mockCtx = {
        connection: {
          fetch: {
            register(route: {
              path: string
              methods: string[]
              fetch: (req: Request) => Promise<Response>
            }) {
              registeredPath = route.path
              registeredMethods = route.methods
              registeredFetch = route.fetch
              return () => {
                registeredFetch = undefined
              }
            },
          },
        },
        effect(fn: () => () => void) {
          effectDisposer = fn()
        },
      } as unknown as Context

      apply(mockCtx)

      assert.equal(registeredPath, PEAK_CONTEXT_STATUS_PATH)
      assert.deepEqual(registeredMethods, ['GET'])
      assert.ok(registeredFetch !== undefined)

      const res = await registeredFetch(new Request('http://localhost/api/peak-context.status'))
      assert.equal(res.status, 200)
      const body = await res.json() as {
        holidays?: { years?: Record<string, string[]> }
        pricing?: { catalog?: { models?: Record<string, unknown> } }
      }
      assert.ok(Array.isArray(body.holidays?.years?.['2026']))
      assert.ok(body.pricing?.catalog?.models?.['deepseek-flash'] !== undefined)

      effectDisposer?.()
      assert.equal(registeredFetch, undefined)
    } finally {
      if (prevHome === undefined) delete process.env['DSH_HOME']
      else process.env['DSH_HOME'] = prevHome
    }
  })
})
