/**
 * Host plugin for DeepSeek peak/off-peak status, official pricing, and holiday sync.
 *
 * Exposes `GET /api/peak-context.status` on the DSH connection router and refreshes
 * Chinese public holiday data (`holiday-cn`) and DeepSeek official pricing in the
 * background with disk caching under `$DSH_HOME/storages/peak-context-cache.json`.
 */

import type { Context } from '@deepseek-ai/cordis'
import { PEAK_CONTEXT_STATUS_PATH } from './shared/routes.ts'
import {
  createBuiltinStatusPayload,
  createPeakContextDataService,
  getCacheFilePath,
  getDshHome,
} from './sync.ts'

export { PEAK_CONTEXT_STATUS_PATH, PEAK_CONTEXT_STATUS_ROUTE } from './shared/routes.ts'
export {
  BUILTIN_HOLIDAY_YEARS,
  buildHolidaySet,
  getBuiltinHolidayYears,
  parseHolidayCnPayload,
} from './shared/holidays.ts'
export {
  BUILTIN_PRICING_CATALOG,
  formatPrice,
  isDeepSeekProvider,
  parseDeepSeekPricingHtml,
  resolveModelPricing,
  validateRateTierPair,
} from './shared/pricing.ts'
export {
  beijingEpochMs,
  evaluatePeakStatus,
  getBeijingDateParts,
  msUntilNextMinute,
  splitCountdownMinutes,
} from './shared/schedule.ts'
export {
  computeContextWindowSummary,
  formatCompactTokens,
} from './shared/context-window.ts'
export {
  createBuiltinStatusPayload,
  createPeakContextDataService,
  getCacheFilePath,
  getDshHome,
} from './sync.ts'
export type * from './shared/types.ts'
export type { ContextWindowSummary } from './shared/context-window.ts'
export type { BeijingDateParts, CountdownParts, PeakEvaluation } from './shared/schedule.ts'
export type { ResolvedModelPricing } from './shared/pricing.ts'
export type { PeakContextDataService, PeakContextDataServiceOptions } from './sync.ts'

export const name = 'peak-context'
export const inject = ['connection']

interface PeakContextConnection {
  fetch: {
    register(route: {
      path: string
      methods: string[]
      requestBody?: 'buffered' | 'stream'
      fetch: (request: Request) => Promise<Response>
    }): () => void
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
  })
}

export function apply(ctx: Context): void {
  const connection = Reflect.get(ctx, 'connection') as PeakContextConnection | undefined
  if (!connection?.fetch?.register) return

  const dataService = createPeakContextDataService()

  // Trigger non-blocking background sync on startup.
  void dataService.refreshIfStale().catch(() => undefined)

  const disposeRoute = connection.fetch.register({
    path: PEAK_CONTEXT_STATUS_PATH,
    methods: ['GET'],
    fetch: async (): Promise<Response> => {
      if (dataService.isStale()) {
        void dataService.refreshIfStale().catch(() => undefined)
      }
      return jsonResponse(dataService.getStatus(), 200)
    },
  })

  ctx.effect(() => disposeRoute, 'peak-context: http route')
}
