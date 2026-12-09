/**
 * Browser plugin for DeepSeek peak/off-peak status, pricing, and context window indicator.
 *
 * Registers an inline status dot in `conversation.input.right` (to the left of
 * the composer model selector) with a click-open popover.
 */

import type { Context as ClientContext } from '@deepseek-ai/cordis'
import { createSnapshotStore, type SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { ModelDirectoryState } from '@deepseek-ai/dsh-client-ui-model-selection/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { getBuiltinHolidayYears } from '../shared/holidays.ts'
import { BUILTIN_PRICING_CATALOG } from '../shared/pricing.ts'
import { PEAK_CONTEXT_STATUS_ROUTE } from '../shared/routes.ts'
import type { PeakContextStatusPayload } from '../shared/types.ts'
import { en, NS, zh, type PeakContextKey } from './locales.ts'
import { PeakContextIndicator, type PeakContextInjected } from './PeakContextIndicator.tsx'
import { mountStyles } from './styles.ts'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    'peak-context': PeakContextKey
  }
}

export const inject = ['slots', 'locale', 'modelDirectories']

function createBuiltinClientStatus(): PeakContextStatusPayload {
  return {
    holidays: {
      years: getBuiltinHolidayYears(),
      source: 'builtin',
      updatedAt: null,
    },
    pricing: {
      catalog: BUILTIN_PRICING_CATALOG,
      source: 'builtin',
      updatedAt: null,
    },
  }
}

function isValidStatusPayload(value: unknown): value is PeakContextStatusPayload {
  if (typeof value !== 'object' || value === null) return false
  const obj = value as Record<string, unknown>
  const holidays = obj['holidays'] as Record<string, unknown> | undefined
  const pricing = obj['pricing'] as Record<string, unknown> | undefined
  return (
    typeof holidays === 'object'
    && holidays !== null
    && typeof holidays['years'] === 'object'
    && holidays['years'] !== null
    && typeof pricing === 'object'
    && pricing !== null
    && typeof pricing['catalog'] === 'object'
    && pricing['catalog'] !== null
  )
}

export function apply(ctx: ClientContext): void {
  const statusStore = createSnapshotStore<PeakContextStatusPayload>(createBuiltinClientStatus())
  const fallbackDirectoryStore: SnapshotStore<ModelDirectoryState> = createSnapshotStore<ModelDirectoryState>({
    current: null,
    routable: null,
    groups: [],
    failures: [],
    status: 'idle',
    pending: null,
    error: null,
  })

  ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'peak-context: locale')
  ctx.effect(() => mountStyles(), 'peak-context: styles')

  let disposed = false
  ctx.effect(() => () => {
    disposed = true
  }, 'peak-context: lifecycle')

  const refreshStatus = (): void => {
    if (typeof fetch !== 'function') return
    void fetch(PEAK_CONTEXT_STATUS_ROUTE, { method: 'GET' })
      .then(async (response) => {
        if (!response.ok || disposed) return
        const data: unknown = await response.json()
        if (!disposed && isValidStatusPayload(data)) {
          statusStore.set(data)
        }
      })
      .catch(() => {
        // Built-in holiday and pricing tables remain active when offline or unreachable.
      })
  }

  refreshStatus()
  ctx.on('connection/reset', refreshStatus)

  ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
    name: 'conversation.input.right',
    id: 'peak-context.indicator',
    order: 900,
    locale: NS,
    inject: (sessionId: SessionId): PeakContextInjected => {
      let directoryStore = fallbackDirectoryStore
      try {
        directoryStore = ctx.modelDirectories.directoryFor(sessionId).store
      } catch {
        // Subagent or tearing-down sessions may lack a model directory.
      }
      return {
        hooks: {
          directory: directoryStore,
          peakStatus: statusStore,
        },
      }
    },
  }, PeakContextIndicator))
}
