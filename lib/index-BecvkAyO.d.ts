import { Context } from "@deepseek-ai/cordis";
import { ContextBreakdownProjection, ContextPressureProjection } from "@deepseek-ai/dsh-token-meter/client";

// src/shared/routes.d.ts
/** Shared HTTP route constants between the Host plugin and Browser client. */
/** Absolute pathname registered on the Host connection router. */
declare const PEAK_CONTEXT_STATUS_PATH = "/api/peak-context.status";
/** Document-relative route addressed by the browser client. */
declare const PEAK_CONTEXT_STATUS_ROUTE: string;
/** Built-in Chinese public holiday dates (2026-2027) and holiday-cn parser. */
/**
 * Official State Council public holiday off-days (`isOffDay === true`).
 * Make-up workdays on weekends are intentionally excluded because DeepSeek API
 * treats all Saturdays and Sundays as off-peak regardless of调休 workdays.
 */
declare const BUILTIN_HOLIDAY_YEARS: Readonly<Record<string, readonly string[]>>;
/** Return a mutable deep copy of the built-in holiday years map. */
declare function getBuiltinHolidayYears(): Record<string, string[]>;
/**
 * Parse and validate a `NateScarlet/holiday-cn` JSON payload.
 * Filters strictly to `isOffDay === true` dates in `YYYY-MM-DD` format.
 * Returns null if the payload is malformed or contains no valid holiday dates.
 */
declare function parseHolidayCnPayload(raw: unknown): string[] | null;
/** Merge built-in holiday years with cached/remote years (later entries override matching year keys). */
declare function buildHolidaySet(yearsMap: Readonly<Record<string, readonly string[]>>): Set<string>;
/** Shared domain types for DeepSeek peak/off-peak status, pricing, and context window data. */
type PeriodKind = 'peak' | 'off-peak';
type CurrencyCode = 'CNY' | 'USD';
interface RateTier {
  readonly cacheHit: number;
  readonly cacheMiss: number;
  readonly output: number;
}
interface CurrencyRateSchedule {
  readonly peak: RateTier;
  readonly offPeak: RateTier;
}
interface ModelPricingEntry {
  readonly id: string;
  readonly displayName: string;
  readonly contextWindow: number;
  readonly cny: CurrencyRateSchedule;
  readonly usd: CurrencyRateSchedule;
}
interface PricingCatalog {
  readonly models: Readonly<Record<string, ModelPricingEntry>>;
  readonly aliases: Readonly<Record<string, string>>;
}
type DataSourceKind = 'builtin' | 'cache' | 'remote';
interface PeakContextStatusPayload {
  readonly holidays: {
    readonly years: Readonly<Record<string, readonly string[]>>;
    readonly source: DataSourceKind;
    readonly updatedAt: string | null;
  };
  readonly pricing: {
    readonly catalog: PricingCatalog;
    readonly source: DataSourceKind;
    readonly updatedAt: string | null;
  };
}
declare const BUILTIN_PRICING_CATALOG: PricingCatalog;
/**
 * Determine whether the active selection targets DeepSeek (either the built-in
 * DeepSeek Account route, official API-key route, or a custom DeepSeek provider).
 */
declare function isDeepSeekProvider(providerId: string | undefined, providerName?: string): boolean;
interface ResolvedModelPricing {
  readonly entry: ModelPricingEntry;
  readonly exact: boolean;
}
/** Resolve a DeepSeek model id (including aliases and dated snapshots) to pricing rates. */
declare function resolveModelPricing(catalog: PricingCatalog, modelId: string | undefined): ResolvedModelPricing | null;
/** Sanity-check parsed peak and off-peak rate tiers before accepting them over built-in values. */
declare function validateRateTierPair(peak: RateTier, offPeak: RateTier): boolean;
/**
 * Best-effort parser for DeepSeek official pricing documentation HTML.
 * Returns null if the expected model sections or valid rate pairs cannot be extracted.
 */
declare function parseDeepSeekPricingHtml(html: string, currency: CurrencyCode): Partial<Record<string, {
  peak: RateTier;
  offPeak: RateTier;
}>> | null;
/** Format a per-million-token price cleanly for CNY or USD display. */
declare function formatPrice(value: number, currency: CurrencyCode): string;
interface BeijingDateParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly dayOfWeek: number;
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly dateString: string;
}
interface PeakEvaluation {
  readonly period: PeriodKind;
  readonly nextPeriod: PeriodKind;
  readonly nextTransitionMs: number;
  readonly remainingMinutes: number;
  readonly isWeekend: boolean;
  readonly isHoliday: boolean;
  readonly beijingDate: string;
}
interface CountdownParts {
  readonly days: number;
  readonly hours: number;
  readonly minutes: number;
}
/** Extract calendar and clock fields in Beijing Time (UTC+8) independent of host timezone. */
declare function getBeijingDateParts(epochMs: number): BeijingDateParts;
/** Convert a Beijing calendar date + clock time into UTC epoch milliseconds. */
declare function beijingEpochMs(year: number, month: number, day: number, hour?: number, minute?: number): number;
/**
 * Evaluate DeepSeek API peak vs off-peak period at `nowMs`.
 *
 * Official DeepSeek schedule (Beijing Time, UTC+8):
 * - Peak: Mon-Fri (excluding Chinese public holidays) 09:00-12:00 and 14:00-18:00
 * - Off-peak: All other hours, all weekends (including调休 workdays), and all Chinese public holidays
 */
declare function evaluatePeakStatus(nowMs: number, holidaySet: ReadonlySet<string>): PeakEvaluation;
/** Split total countdown minutes into days, hours, and remaining minutes. */
declare function splitCountdownMinutes(totalMinutes: number): CountdownParts;
/** Return milliseconds until just after the next wall-clock minute boundary. */
declare function msUntilNextMinute(nowMs: number): number;
interface ContextWindowSummary {
  readonly percent: number;
  readonly usedTokens: number;
  readonly contextWindow: number;
  readonly instructionsAndToolsTokens: number;
  readonly conversationTokens: number;
  readonly remainingTokens: number;
  readonly instructionsPct: number;
  readonly conversationPct: number;
}
/**
 * Compute context window usage and proportional breakdown for the popover.
 * Combines DSH's `contextPressure` (provider-anchored total) and `contextBreakdown`
 * (system + tools vs messages), falling back to the selected model's catalog capacity
 * on a blank session before any turn has reported usage.
 */
declare function computeContextWindowSummary(pressure: ContextPressureProjection | undefined, breakdown: ContextBreakdownProjection | undefined, fallbackContextWindow?: number): ContextWindowSummary | null;
/** Format a token count compactly (e.g. `0`, `16.9K`, `26.4K`, `43.3K`, `468.7K`, `512K`, `1M`). */
declare function formatCompactTokens(value: number): string;
declare function getDshHome(): string;
declare function getCacheFilePath(dshHome?: string): string;
declare function createBuiltinStatusPayload(): PeakContextStatusPayload;
interface PeakContextDataServiceOptions {
  readonly dshHome?: string;
  readonly fetchImpl?: typeof fetch;
  readonly now?: () => number;
  readonly ttlMs?: number;
}
interface PeakContextDataService {
  getStatus: () => PeakContextStatusPayload;
  isStale: () => boolean;
  refreshIfStale: () => Promise<PeakContextStatusPayload>;
}
declare function createPeakContextDataService(options?: PeakContextDataServiceOptions): PeakContextDataService;
declare const name = "peak-context";
declare const inject: string[];
declare function apply(ctx: Context): void;
export { BUILTIN_HOLIDAY_YEARS, BUILTIN_PRICING_CATALOG, type BeijingDateParts, type ContextWindowSummary, type CountdownParts, CurrencyCode, CurrencyRateSchedule, DataSourceKind, ModelPricingEntry, PEAK_CONTEXT_STATUS_PATH, PEAK_CONTEXT_STATUS_ROUTE, type PeakContextDataService, type PeakContextDataServiceOptions, PeakContextStatusPayload, type PeakEvaluation, PeriodKind, PricingCatalog, RateTier, type ResolvedModelPricing, apply, beijingEpochMs, buildHolidaySet, computeContextWindowSummary, createBuiltinStatusPayload, createPeakContextDataService, evaluatePeakStatus, formatCompactTokens, formatPrice, getBeijingDateParts, getBuiltinHolidayYears, getCacheFilePath, getDshHome, inject, isDeepSeekProvider, msUntilNextMinute, name, parseDeepSeekPricingHtml, parseHolidayCnPayload, resolveModelPricing, splitCountdownMinutes, validateRateTierPair };