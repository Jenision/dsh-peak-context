/** Host-side background sync and disk cache for Chinese public holidays and DeepSeek official pricing. */

import { readFileSync } from 'node:fs'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { getBuiltinHolidayYears, parseHolidayCnPayload } from './shared/holidays.ts'
import {
  BUILTIN_PRICING_CATALOG,
  parseDeepSeekPricingHtml,
  validateRateTierPair,
} from './shared/pricing.ts'
import { getBeijingDateParts } from './shared/schedule.ts'
import type {
  CurrencyCode,
  DataSourceKind,
  ModelPricingEntry,
  PeakContextStatusPayload,
  PricingCatalog,
  RateTier,
} from './shared/types.ts'

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000
const REQUEST_TIMEOUT_MS = 10_000

const HOLIDAY_CN_URLS = (year: number): readonly string[] => [
  `https://fastly.jsdelivr.net/gh/NateScarlet/holiday-cn@master/${year}.json`,
  `https://raw.githubusercontent.com/NateScarlet/holiday-cn/master/${year}.json`,
]

const PRICING_DOC_URLS: Readonly<Record<CurrencyCode, string>> = {
  CNY: 'https://api-docs.deepseek.com/zh-cn/quick_start/pricing',
  USD: 'https://api-docs.deepseek.com/quick_start/pricing',
}

export function getDshHome(): string {
  return process.env['DSH_HOME'] || join(homedir(), '.dsh')
}

export function getCacheFilePath(dshHome = getDshHome()): string {
  return join(dshHome, 'storages', 'peak-context-cache.json')
}

function cloneBuiltinCatalog(): PricingCatalog {
  const models: Record<string, ModelPricingEntry> = {}
  for (const [id, entry] of Object.entries(BUILTIN_PRICING_CATALOG.models)) {
    models[id] = {
      ...entry,
      cny: {
        peak: { ...entry.cny.peak },
        offPeak: { ...entry.cny.offPeak },
      },
      usd: {
        peak: { ...entry.usd.peak },
        offPeak: { ...entry.usd.offPeak },
      },
    }
  }
  return {
    models,
    aliases: { ...BUILTIN_PRICING_CATALOG.aliases },
  }
}

export function createBuiltinStatusPayload(): PeakContextStatusPayload {
  return {
    holidays: {
      years: getBuiltinHolidayYears(),
      source: 'builtin',
      updatedAt: null,
    },
    pricing: {
      catalog: cloneBuiltinCatalog(),
      source: 'builtin',
      updatedAt: null,
    },
  }
}

interface DiskCacheShape {
  holidays?: {
    years?: Record<string, string[]>
    updatedAt?: string | null
  }
  pricing?: {
    models?: Record<string, {
      cny?: { peak?: RateTier; offPeak?: RateTier }
      usd?: { peak?: RateTier; offPeak?: RateTier }
    }>
    updatedAt?: string | null
  }
}

function isIsoDateString(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
}

function isValidRateTier(value: unknown): value is RateTier {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return (
    typeof v['cacheHit'] === 'number'
    && typeof v['cacheMiss'] === 'number'
    && typeof v['output'] === 'number'
  )
}

function isValidTimestamp(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

type DiskPricingModels = NonNullable<NonNullable<DiskCacheShape['pricing']>['models']>

function mergeCatalog(
  overrides: DiskPricingModels | undefined,
): { catalog: PricingCatalog; hasCustom: boolean } {
  const cloned = cloneBuiltinCatalog()
  const mutableModels = cloned.models as Record<string, ModelPricingEntry>
  let hasCustom = false

  if (typeof overrides === 'object' && overrides !== null) {
    for (const [id, entry] of Object.entries(overrides)) {
      const target = mutableModels[id]
      if (target === undefined || typeof entry !== 'object' || entry === null) continue

      let cny = target.cny
      let usd = target.usd

      if (
        entry.cny !== undefined
        && isValidRateTier(entry.cny.peak)
        && isValidRateTier(entry.cny.offPeak)
        && validateRateTierPair(entry.cny.peak, entry.cny.offPeak)
      ) {
        cny = { peak: { ...entry.cny.peak }, offPeak: { ...entry.cny.offPeak } }
        hasCustom = true
      }

      if (
        entry.usd !== undefined
        && isValidRateTier(entry.usd.peak)
        && isValidRateTier(entry.usd.offPeak)
        && validateRateTierPair(entry.usd.peak, entry.usd.offPeak)
      ) {
        usd = { peak: { ...entry.usd.peak }, offPeak: { ...entry.usd.offPeak } }
        hasCustom = true
      }

      mutableModels[id] = { ...target, cny, usd }
    }
  }

  return { catalog: cloned, hasCustom }
}

function loadDiskCache(cachePath: string): PeakContextStatusPayload {
  const base = createBuiltinStatusPayload()
  try {
    const raw = readFileSync(cachePath, 'utf8')
    const parsed = JSON.parse(raw) as DiskCacheShape
    if (typeof parsed !== 'object' || parsed === null) return base

    const years = getBuiltinHolidayYears()
    let holidaySource: DataSourceKind = 'builtin'
    let holidayUpdatedAt: string | null = null

    if (parsed.holidays?.years && typeof parsed.holidays.years === 'object') {
      for (const [year, dates] of Object.entries(parsed.holidays.years)) {
        if (!/^\d{4}$/.test(year) || !Array.isArray(dates)) continue
        const validDates = dates.filter(isIsoDateString)
        if (validDates.length > 0) {
          years[year] = validDates
          holidaySource = 'cache'
        }
      }
      if (holidaySource === 'cache' && isValidTimestamp(parsed.holidays.updatedAt)) {
        holidayUpdatedAt = parsed.holidays.updatedAt
      }
    }

    const { catalog, hasCustom } = mergeCatalog(parsed.pricing?.models)
    const pricingSource: DataSourceKind = hasCustom ? 'cache' : 'builtin'
    const pricingUpdatedAt = pricingSource === 'cache' && isValidTimestamp(parsed.pricing?.updatedAt)
      ? parsed.pricing.updatedAt
      : null

    return {
      holidays: {
        years,
        source: holidaySource,
        updatedAt: holidayUpdatedAt,
      },
      pricing: {
        catalog,
        source: pricingSource,
        updatedAt: pricingUpdatedAt,
      },
    }
  } catch {
    return base
  }
}

async function fetchWithTimeout(
  fetchImpl: typeof fetch,
  url: string,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetchImpl(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'user-agent': 'dsh-peak-context/1.0',
      },
    })
  } finally {
    clearTimeout(timer)
  }
}

async function persistCacheAtomic(cachePath: string, status: PeakContextStatusPayload): Promise<void> {
  const modelsPayload: NonNullable<NonNullable<DiskCacheShape['pricing']>['models']> = {}
  for (const [id, entry] of Object.entries(status.pricing.catalog.models)) {
    modelsPayload[id] = {
      cny: entry.cny,
      usd: entry.usd,
    }
  }

  const diskData: DiskCacheShape = {
    holidays: {
      years: status.holidays.years as Record<string, string[]>,
      updatedAt: status.holidays.updatedAt,
    },
    pricing: {
      models: modelsPayload,
      updatedAt: status.pricing.updatedAt,
    },
  }

  await mkdir(dirname(cachePath), { recursive: true })
  const tmpPath = `${cachePath}.${process.pid}.${Date.now()}.tmp`
  try {
    await writeFile(tmpPath, JSON.stringify(diskData, null, 2), 'utf8')
    await rename(tmpPath, cachePath)
  } catch (err) {
    await rm(tmpPath, { force: true }).catch(() => undefined)
    throw err
  }
}

export interface PeakContextDataServiceOptions {
  readonly dshHome?: string
  readonly fetchImpl?: typeof fetch
  readonly now?: () => number
  readonly ttlMs?: number
}

export interface PeakContextDataService {
  getStatus: () => PeakContextStatusPayload
  isStale: () => boolean
  refreshIfStale: () => Promise<PeakContextStatusPayload>
}

export function createPeakContextDataService(
  options: PeakContextDataServiceOptions = {},
): PeakContextDataService {
  const dshHome = options.dshHome ?? getDshHome()
  const fetchImpl = options.fetchImpl ?? fetch
  const now = options.now ?? (() => Date.now())
  const ttlMs = options.ttlMs ?? DEFAULT_TTL_MS
  const cachePath = getCacheFilePath(dshHome)

  let currentStatus: PeakContextStatusPayload = loadDiskCache(cachePath)
  let inflight: Promise<PeakContextStatusPayload> | null = null

  const isFresh = (updatedAt: string | null): boolean => {
    if (updatedAt === null) return false
    const parsed = Date.parse(updatedAt)
    return Number.isFinite(parsed) && (now() - parsed) < ttlMs
  }

  const isStale = (): boolean => (
    !isFresh(currentStatus.holidays.updatedAt) || !isFresh(currentStatus.pricing.updatedAt)
  )

  const syncHolidays = async (years: Record<string, string[]>): Promise<boolean> => {
    const bjYear = getBeijingDateParts(now()).year
    const targetYears = [bjYear, bjYear + 1]
    let updatedAny = false

    for (const year of targetYears) {
      for (const url of HOLIDAY_CN_URLS(year)) {
        try {
          const response = await fetchWithTimeout(fetchImpl, url, REQUEST_TIMEOUT_MS)
          if (!response.ok) continue
          const json = await response.json()
          const dates = parseHolidayCnPayload(json)
          if (dates !== null) {
            years[String(year)] = dates
            updatedAny = true
            break
          }
        } catch {
          // Try mirror or retain built-in/cached dates.
        }
      }
    }
    return updatedAny
  }

  const syncPricing = async (
    baseCatalog: PricingCatalog,
  ): Promise<{ catalog: PricingCatalog; updated: boolean }> => {
    const nextModels: Record<string, ModelPricingEntry> = {}
    for (const [id, entry] of Object.entries(baseCatalog.models)) {
      nextModels[id] = {
        ...entry,
        cny: { peak: { ...entry.cny.peak }, offPeak: { ...entry.cny.offPeak } },
        usd: { peak: { ...entry.usd.peak }, offPeak: { ...entry.usd.offPeak } },
      }
    }

    let updated = false

    for (const currency of ['CNY', 'USD'] as const) {
      try {
        const response = await fetchWithTimeout(fetchImpl, PRICING_DOC_URLS[currency], REQUEST_TIMEOUT_MS)
        if (!response.ok) continue
        const html = await response.text()
        const parsed = parseDeepSeekPricingHtml(html, currency)
        if (parsed === null) continue

        for (const [modelId, schedule] of Object.entries(parsed)) {
          if (schedule === undefined) continue
          const existing = nextModels[modelId]
          if (existing === undefined) continue
          if (currency === 'CNY') {
            nextModels[modelId] = { ...existing, cny: schedule }
          } else {
            nextModels[modelId] = { ...existing, usd: schedule }
          }
          updated = true
        }
      } catch {
        // Retain built-in/cached pricing on fetch/parse error.
      }
    }

    return {
      catalog: {
        models: nextModels,
        aliases: { ...baseCatalog.aliases },
      },
      updated,
    }
  }

  const refreshIfStale = async (): Promise<PeakContextStatusPayload> => {
    if (!isStale()) return currentStatus
    if (inflight !== null) return inflight

    const operation = (async () => {
      const nextYears: Record<string, string[]> = {}
      for (const [y, dates] of Object.entries(currentStatus.holidays.years)) {
        nextYears[y] = [...dates]
      }

      const [holidaysUpdated, pricingResult] = await Promise.all([
        isFresh(currentStatus.holidays.updatedAt) ? Promise.resolve(false) : syncHolidays(nextYears),
        isFresh(currentStatus.pricing.updatedAt)
          ? Promise.resolve({ catalog: currentStatus.pricing.catalog, updated: false })
          : syncPricing(currentStatus.pricing.catalog),
      ])

      if (!holidaysUpdated && !pricingResult.updated) {
        return currentStatus
      }

      const timestamp = new Date(now()).toISOString()
      currentStatus = {
        holidays: holidaysUpdated
          ? { years: nextYears, source: 'remote', updatedAt: timestamp }
          : currentStatus.holidays,
        pricing: pricingResult.updated
          ? { catalog: pricingResult.catalog, source: 'remote', updatedAt: timestamp }
          : currentStatus.pricing,
      }

      try {
        await persistCacheAtomic(cachePath, currentStatus)
      } catch {
        // Non-fatal: in-memory status remains valid even if disk write fails.
      }

      return currentStatus
    })().finally(() => {
      if (inflight === operation) inflight = null
    })

    inflight = operation
    return operation
  }

  return {
    getStatus: () => currentStatus,
    isStale,
    refreshIfStale,
  }
}
