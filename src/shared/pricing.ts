/** DeepSeek official pricing catalog, model matching, HTML parser, and provider checks. */

import type { CurrencyCode, ModelPricingEntry, PricingCatalog, RateTier } from './types.ts'

export const BUILTIN_PRICING_CATALOG: PricingCatalog = {
  models: {
    'deepseek-flash': {
      id: 'deepseek-flash',
      displayName: 'DeepSeek-V4.1-Flash',
      contextWindow: 1_048_576,
      cny: {
        peak: { cacheHit: 0.04, cacheMiss: 2.0, output: 8.0 },
        offPeak: { cacheHit: 0.02, cacheMiss: 1.0, output: 4.0 },
      },
      usd: {
        peak: { cacheHit: 0.006, cacheMiss: 0.30, output: 1.20 },
        offPeak: { cacheHit: 0.003, cacheMiss: 0.15, output: 0.60 },
      },
    },
    'deepseek-v4-pro': {
      id: 'deepseek-v4-pro',
      displayName: 'DeepSeek-V4-Pro',
      contextWindow: 1_048_576,
      cny: {
        peak: { cacheHit: 0.30, cacheMiss: 9.0, output: 27.0 },
        offPeak: { cacheHit: 0.15, cacheMiss: 4.5, output: 13.5 },
      },
      usd: {
        peak: { cacheHit: 0.044, cacheMiss: 1.32, output: 3.96 },
        offPeak: { cacheHit: 0.022, cacheMiss: 0.66, output: 1.98 },
      },
    },
  },
  aliases: {
    'deepseek-chat': 'deepseek-flash',
    'deepseek-reasoner': 'deepseek-flash',
    'deepseek-v4-flash': 'deepseek-flash',
    'deepseek-v4.1-flash': 'deepseek-flash',
  },
}

const DEEPSEEK_PROVIDER_RE = /^deepseek(?:[-_.]|$)/i

/**
 * Determine whether the active selection targets DeepSeek (either the built-in
 * DeepSeek Account route, official API-key route, or a custom DeepSeek provider).
 */
export function isDeepSeekProvider(
  providerId: string | undefined,
  providerName?: string,
): boolean {
  if (typeof providerId === 'string') {
    const trimmed = providerId.trim()
    if (trimmed === 'deepseek-account' || trimmed === 'deepseek-official') return true
    if (DEEPSEEK_PROVIDER_RE.test(trimmed)) return true
  }
  if (typeof providerName === 'string' && /deepseek/i.test(providerName)) {
    return true
  }
  return false
}

export interface ResolvedModelPricing {
  readonly entry: ModelPricingEntry
  readonly exact: boolean
}

/** Resolve a DeepSeek model id (including aliases and dated snapshots) to pricing rates. */
export function resolveModelPricing(
  catalog: PricingCatalog,
  modelId: string | undefined,
): ResolvedModelPricing | null {
  if (typeof modelId !== 'string') return null
  const normalized = modelId.trim().toLowerCase()
  if (!normalized) return null

  const direct = catalog.models[normalized]
  if (direct !== undefined) return { entry: direct, exact: true }

  const aliased = catalog.aliases[normalized]
  if (aliased !== undefined && catalog.models[aliased] !== undefined) {
    return { entry: catalog.models[aliased], exact: true }
  }

  // Strip trailing dated/revision suffix (e.g. deepseek-v4-pro-0813 or deepseek-v4.1-flash-1017)
  const stripped = normalized.replace(/-\d{4,}$/, '')
  if (stripped !== normalized) {
    const strippedDirect = catalog.models[stripped]
    if (strippedDirect !== undefined) return { entry: strippedDirect, exact: true }
    const strippedAliased = catalog.aliases[stripped]
    if (strippedAliased !== undefined && catalog.models[strippedAliased] !== undefined) {
      return { entry: catalog.models[strippedAliased], exact: true }
    }
  }

  if (normalized.includes('pro') && catalog.models['deepseek-v4-pro'] !== undefined) {
    return { entry: catalog.models['deepseek-v4-pro'], exact: false }
  }
  if (
    (normalized.includes('flash') || normalized.includes('chat') || normalized.includes('reasoner'))
    && catalog.models['deepseek-flash'] !== undefined
  ) {
    return { entry: catalog.models['deepseek-flash'], exact: false }
  }

  return null
}

/** Sanity-check parsed peak and off-peak rate tiers before accepting them over built-in values. */
export function validateRateTierPair(peak: RateTier, offPeak: RateTier): boolean {
  const nums = [
    peak.cacheHit, peak.cacheMiss, peak.output,
    offPeak.cacheHit, offPeak.cacheMiss, offPeak.output,
  ]
  if (nums.some(n => !Number.isFinite(n) || n <= 0)) return false
  if (!(peak.cacheHit < peak.cacheMiss && peak.cacheMiss < peak.output)) return false
  if (!(offPeak.cacheHit < offPeak.cacheMiss && offPeak.cacheMiss < offPeak.output)) return false
  if (offPeak.cacheHit > peak.cacheHit || offPeak.cacheMiss > peak.cacheMiss || offPeak.output > peak.output) {
    return false
  }
  return true
}

function stripHtmlToText(html: string): string {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(tr|p|div|li|h[1-6]|section|article)>/gi, '\n')
    .replace(/<(td|th)\b[^>]*>/gi, ' | ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&yen;/gi, '¥')
    .replace(/&#165;/gi, '¥')
    .replace(/&#36;/gi, '$')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
}

function extractNumbersForCurrency(text: string, currency: CurrencyCode): number[] {
  const re = currency === 'CNY'
    ? /(?:¥\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*元)/g
    : /\$\s*(\d+(?:\.\d+)?)/g
  const values: number[] = []
  let match: RegExpExecArray | null
  while ((match = re.exec(text)) !== null) {
    const raw = match[1] ?? match[2]
    if (raw === undefined) continue
    const parsed = Number.parseFloat(raw)
    if (Number.isFinite(parsed) && parsed > 0) values.push(parsed)
  }
  return values
}

function pairHalfRates(values: readonly number[]): { peak: RateTier; offPeak: RateTier } | null {
  if (values.length < 6) return null

  // Scan sliding 6-number windows for 3 off-peak/peak pairs (either offPeak-first or peak-first).
  for (let i = 0; i <= values.length - 6; i += 1) {
    const [a0, a1, b0, b1, c0, c1] = [
      values[i]!, values[i + 1]!,
      values[i + 2]!, values[i + 3]!,
      values[i + 4]!, values[i + 5]!,
    ]
    // Pattern A: [offPeakHit, peakHit, offPeakMiss, peakMiss, offPeakOut, peakOut]
    const offPeakFirst: { peak: RateTier; offPeak: RateTier } = {
      offPeak: { cacheHit: a0, cacheMiss: b0, output: c0 },
      peak: { cacheHit: a1, cacheMiss: b1, output: c1 },
    }
    if (validateRateTierPair(offPeakFirst.peak, offPeakFirst.offPeak)) {
      return offPeakFirst
    }
    // Pattern B: [peakHit, offPeakHit, peakMiss, offPeakMiss, peakOut, offPeakOut]
    const peakFirst: { peak: RateTier; offPeak: RateTier } = {
      peak: { cacheHit: a0, cacheMiss: b0, output: c0 },
      offPeak: { cacheHit: a1, cacheMiss: b1, output: c1 },
    }
    if (validateRateTierPair(peakFirst.peak, peakFirst.offPeak)) {
      return peakFirst
    }

    // Pattern C: row-grouped [offPeakHit, offPeakMiss, offPeakOut, peakHit, peakMiss, peakOut]
    const offPeakRowFirst: { peak: RateTier; offPeak: RateTier } = {
      offPeak: { cacheHit: a0, cacheMiss: a1, output: b0 },
      peak: { cacheHit: b1, cacheMiss: c0, output: c1 },
    }
    if (validateRateTierPair(offPeakRowFirst.peak, offPeakRowFirst.offPeak)) {
      return offPeakRowFirst
    }
  }

  return null
}

/**
 * Best-effort parser for DeepSeek official pricing documentation HTML.
 * Returns null if the expected model sections or valid rate pairs cannot be extracted.
 */
export function parseDeepSeekPricingHtml(
  html: string,
  currency: CurrencyCode,
): Partial<Record<string, { peak: RateTier; offPeak: RateTier }>> | null {
  if (typeof html !== 'string' || html.length === 0) return null
  const text = stripHtmlToText(html)
  const lower = text.toLowerCase()

  const targets: Array<{ id: 'deepseek-flash' | 'deepseek-v4-pro'; markers: string[] }> = [
    { id: 'deepseek-flash', markers: ['deepseek-flash', 'deepseek-v4.1-flash'] },
    { id: 'deepseek-v4-pro', markers: ['deepseek-v4-pro'] },
  ]

  const positions: Array<{ id: 'deepseek-flash' | 'deepseek-v4-pro'; index: number }> = []
  for (const target of targets) {
    let best = -1
    for (const marker of target.markers) {
      const idx = lower.indexOf(marker)
      if (idx !== -1 && (best === -1 || idx < best)) best = idx
    }
    if (best !== -1) positions.push({ id: target.id, index: best })
  }
  if (positions.length === 0) return null

  positions.sort((a, b) => a.index - b.index)
  const result: Partial<Record<string, { peak: RateTier; offPeak: RateTier }>> = {}

  for (let i = 0; i < positions.length; i += 1) {
    const cur = positions[i]!
    const end = i + 1 < positions.length ? positions[i + 1]!.index : Math.min(text.length, cur.index + 2500)
    const slice = text.slice(cur.index, Math.min(end, cur.index + 2500))
    const numbers = extractNumbersForCurrency(slice, currency)
    const paired = pairHalfRates(numbers)
    if (paired !== null) {
      result[cur.id] = paired
    }
  }

  return Object.keys(result).length > 0 ? result : null
}

/** Format a per-million-token price cleanly for CNY or USD display. */
export function formatPrice(value: number, currency: CurrencyCode): string {
  if (currency === 'USD' && value < 0.05) {
    return value.toFixed(3)
  }
  return value.toFixed(2)
}
