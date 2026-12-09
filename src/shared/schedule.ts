/** Beijing-time (UTC+8) peak/off-peak schedule evaluation and countdown helpers. */

import type { PeriodKind } from './types.ts'

const UTC8_OFFSET_MS = 8 * 3_600_000
const MORNING_PEAK_START_MIN = 9 * 60
const MORNING_PEAK_END_MIN = 12 * 60
const AFTERNOON_PEAK_START_MIN = 14 * 60
const AFTERNOON_PEAK_END_MIN = 18 * 60
const MAX_FORWARD_DAYS = 31

export interface BeijingDateParts {
  readonly year: number
  readonly month: number
  readonly day: number
  readonly dayOfWeek: number
  readonly hour: number
  readonly minute: number
  readonly second: number
  readonly dateString: string
}

export interface PeakEvaluation {
  readonly period: PeriodKind
  readonly nextPeriod: PeriodKind
  readonly nextTransitionMs: number
  readonly remainingMinutes: number
  readonly isWeekend: boolean
  readonly isHoliday: boolean
  readonly beijingDate: string
}

export interface CountdownParts {
  readonly days: number
  readonly hours: number
  readonly minutes: number
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

function formatDate(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`
}

/** Extract calendar and clock fields in Beijing Time (UTC+8) independent of host timezone. */
export function getBeijingDateParts(epochMs: number): BeijingDateParts {
  const shifted = new Date(epochMs + UTC8_OFFSET_MS)
  const year = shifted.getUTCFullYear()
  const month = shifted.getUTCMonth() + 1
  const day = shifted.getUTCDate()
  return {
    year,
    month,
    day,
    dayOfWeek: shifted.getUTCDay(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    dateString: formatDate(year, month, day),
  }
}

/** Convert a Beijing calendar date + clock time into UTC epoch milliseconds. */
export function beijingEpochMs(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
): number {
  return Date.UTC(year, month - 1, day, hour, minute, 0, 0) - UTC8_OFFSET_MS
}

function addBeijingDays(
  year: number,
  month: number,
  day: number,
  offsetDays: number,
): { year: number; month: number; day: number; dayOfWeek: number; dateString: string } {
  const dt = new Date(Date.UTC(year, month - 1, day + offsetDays))
  const ny = dt.getUTCFullYear()
  const nm = dt.getUTCMonth() + 1
  const nd = dt.getUTCDate()
  return {
    year: ny,
    month: nm,
    day: nd,
    dayOfWeek: dt.getUTCDay(),
    dateString: formatDate(ny, nm, nd),
  }
}

function isPeakEligibleDay(
  dayOfWeek: number,
  dateString: string,
  holidaySet: ReadonlySet<string>,
): boolean {
  if (dayOfWeek === 0 || dayOfWeek === 6) return false
  return !holidaySet.has(dateString)
}

/**
 * Evaluate DeepSeek API peak vs off-peak period at `nowMs`.
 *
 * Official DeepSeek schedule (Beijing Time, UTC+8):
 * - Peak: Mon-Fri (excluding Chinese public holidays) 09:00-12:00 and 14:00-18:00
 * - Off-peak: All other hours, all weekends (including调休 workdays), and all Chinese public holidays
 */
export function evaluatePeakStatus(nowMs: number, holidaySet: ReadonlySet<string>): PeakEvaluation {
  const bj = getBeijingDateParts(nowMs)
  const isWeekend = bj.dayOfWeek === 0 || bj.dayOfWeek === 6
  const isHoliday = holidaySet.has(bj.dateString)
  const eligibleToday = !isWeekend && !isHoliday
  const minuteOfDay = bj.hour * 60 + bj.minute

  let period: PeriodKind = 'off-peak'
  let nextPeriod: PeriodKind = 'peak'
  let nextTransitionMs: number

  if (eligibleToday && minuteOfDay >= MORNING_PEAK_START_MIN && minuteOfDay < MORNING_PEAK_END_MIN) {
    period = 'peak'
    nextPeriod = 'off-peak'
    nextTransitionMs = beijingEpochMs(bj.year, bj.month, bj.day, 12, 0)
  } else if (eligibleToday && minuteOfDay >= AFTERNOON_PEAK_START_MIN && minuteOfDay < AFTERNOON_PEAK_END_MIN) {
    period = 'peak'
    nextPeriod = 'off-peak'
    nextTransitionMs = beijingEpochMs(bj.year, bj.month, bj.day, 18, 0)
  } else if (eligibleToday && minuteOfDay < MORNING_PEAK_START_MIN) {
    nextTransitionMs = beijingEpochMs(bj.year, bj.month, bj.day, 9, 0)
  } else if (eligibleToday && minuteOfDay >= MORNING_PEAK_END_MIN && minuteOfDay < AFTERNOON_PEAK_START_MIN) {
    nextTransitionMs = beijingEpochMs(bj.year, bj.month, bj.day, 14, 0)
  } else {
    let foundMs: number | undefined
    for (let offset = 1; offset <= MAX_FORWARD_DAYS; offset += 1) {
      const next = addBeijingDays(bj.year, bj.month, bj.day, offset)
      if (isPeakEligibleDay(next.dayOfWeek, next.dateString, holidaySet)) {
        foundMs = beijingEpochMs(next.year, next.month, next.day, 9, 0)
        break
      }
    }
    if (foundMs === undefined) {
      const fallback = addBeijingDays(bj.year, bj.month, bj.day, MAX_FORWARD_DAYS + 1)
      foundMs = beijingEpochMs(fallback.year, fallback.month, fallback.day, 9, 0)
    }
    nextTransitionMs = foundMs
  }

  const remainingMinutes = Math.max(1, Math.ceil((nextTransitionMs - nowMs) / 60_000))

  return {
    period,
    nextPeriod,
    nextTransitionMs,
    remainingMinutes,
    isWeekend,
    isHoliday,
    beijingDate: bj.dateString,
  }
}

/** Split total countdown minutes into days, hours, and remaining minutes. */
export function splitCountdownMinutes(totalMinutes: number): CountdownParts {
  const safe = Math.max(0, Math.floor(totalMinutes))
  const days = Math.floor(safe / 1440)
  const hours = Math.floor((safe % 1440) / 60)
  const minutes = safe % 60
  return { days, hours, minutes }
}

/** Return milliseconds until just after the next wall-clock minute boundary. */
export function msUntilNextMinute(nowMs: number): number {
  return 60_000 - (nowMs % 60_000) + 50
}
