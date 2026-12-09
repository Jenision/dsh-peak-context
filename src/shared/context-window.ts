/** Context window summary computation and compact token formatting. */

import type { ContextBreakdownProjection, ContextPressureProjection } from '@deepseek-ai/dsh-token-meter/client'

export interface ContextWindowSummary {
  readonly percent: number
  readonly usedTokens: number
  readonly contextWindow: number
  readonly instructionsAndToolsTokens: number
  readonly conversationTokens: number
  readonly remainingTokens: number
  readonly instructionsPct: number
  readonly conversationPct: number
}

/**
 * Compute context window usage and proportional breakdown for the popover.
 * Combines DSH's `contextPressure` (provider-anchored total) and `contextBreakdown`
 * (system + tools vs messages), falling back to the selected model's catalog capacity
 * on a blank session before any turn has reported usage.
 */
export function computeContextWindowSummary(
  pressure: ContextPressureProjection | undefined,
  breakdown: ContextBreakdownProjection | undefined,
  fallbackContextWindow?: number,
): ContextWindowSummary | null {
  const rawWindow = pressure?.contextWindow ?? fallbackContextWindow ?? null
  if (rawWindow === null || !Number.isFinite(rawWindow) || rawWindow <= 0) {
    return null
  }
  const contextWindow = Math.round(rawWindow)
  const usedTokens = Math.max(0, Math.round(pressure?.projectedTokens ?? pressure?.pressureTokens ?? 0))
  const percent = Math.min(100, Math.round((usedTokens / contextWindow) * 100))
  const remainingTokens = Math.max(0, contextWindow - usedTokens)

  const rawInst = Math.max(0, (breakdown?.systemTokens ?? 0) + (breakdown?.toolsTokens ?? 0))
  const rawMsg = Math.max(0, breakdown?.messageTokens ?? 0)
  const rawTotal = rawInst + rawMsg

  let instructionsAndToolsTokens = 0
  let conversationTokens = 0

  if (usedTokens > 0 && rawTotal > 0) {
    instructionsAndToolsTokens = Math.round(usedTokens * (rawInst / rawTotal))
    conversationTokens = Math.max(0, usedTokens - instructionsAndToolsTokens)
  } else if (usedTokens > 0) {
    conversationTokens = usedTokens
  }

  const instructionsPct = Math.min(100, (instructionsAndToolsTokens / contextWindow) * 100)
  const conversationPct = Math.min(
    Math.max(0, 100 - instructionsPct),
    (conversationTokens / contextWindow) * 100,
  )

  return {
    percent,
    usedTokens,
    contextWindow,
    instructionsAndToolsTokens,
    conversationTokens,
    remainingTokens,
    instructionsPct,
    conversationPct,
  }
}

/** Format a token count compactly (e.g. `0`, `16.9K`, `26.4K`, `43.3K`, `468.7K`, `512K`, `1M`). */
export function formatCompactTokens(value: number): string {
  const safe = Math.max(0, Math.round(value))
  if (safe < 1_000) return String(safe)
  if (safe < 1_000_000) {
    const k = Math.round((safe / 1_000) * 10) / 10
    return `${Number.isInteger(k) ? k : k.toFixed(1)}K`
  }
  const m = Math.round((safe / 1_000_000) * 10) / 10
  return `${Number.isInteger(m) ? m : m.toFixed(1)}M`
}
