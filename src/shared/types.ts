/** Shared domain types for DeepSeek peak/off-peak status, pricing, and context window data. */

export type PeriodKind = 'peak' | 'off-peak'

export type CurrencyCode = 'CNY' | 'USD'

export interface RateTier {
  readonly cacheHit: number
  readonly cacheMiss: number
  readonly output: number
}

export interface CurrencyRateSchedule {
  readonly peak: RateTier
  readonly offPeak: RateTier
}

export interface ModelPricingEntry {
  readonly id: string
  readonly displayName: string
  readonly contextWindow: number
  readonly cny: CurrencyRateSchedule
  readonly usd: CurrencyRateSchedule
}

export interface PricingCatalog {
  readonly models: Readonly<Record<string, ModelPricingEntry>>
  readonly aliases: Readonly<Record<string, string>>
}

export type DataSourceKind = 'builtin' | 'cache' | 'remote'

export interface PeakContextStatusPayload {
  readonly holidays: {
    readonly years: Readonly<Record<string, readonly string[]>>
    readonly source: DataSourceKind
    readonly updatedAt: string | null
  }
  readonly pricing: {
    readonly catalog: PricingCatalog
    readonly source: DataSourceKind
    readonly updatedAt: string | null
  }
}
