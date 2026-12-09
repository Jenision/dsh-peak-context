/** Built-in Chinese public holiday dates (2026-2027) and holiday-cn parser. */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/**
 * Official State Council public holiday off-days (`isOffDay === true`).
 * Make-up workdays on weekends are intentionally excluded because DeepSeek API
 * treats all Saturdays and Sundays as off-peak regardless of调休 workdays.
 */
export const BUILTIN_HOLIDAY_YEARS: Readonly<Record<string, readonly string[]>> = {
  '2026': [
    // 元旦: 1月1日-3日
    '2026-01-01', '2026-01-02', '2026-01-03',
    // 春节: 2月15日-23日
    '2026-02-15', '2026-02-16', '2026-02-17', '2026-02-18', '2026-02-19',
    '2026-02-20', '2026-02-21', '2026-02-22', '2026-02-23',
    // 清明节: 4月4日-6日
    '2026-04-04', '2026-04-05', '2026-04-06',
    // 劳动节: 5月1日-5日
    '2026-05-01', '2026-05-02', '2026-05-03', '2026-05-04', '2026-05-05',
    // 端午节: 6月19日-21日
    '2026-06-19', '2026-06-20', '2026-06-21',
    // 中秋节: 9月25日-27日
    '2026-09-25', '2026-09-26', '2026-09-27',
    // 国庆节: 10月1日-7日
    '2026-10-01', '2026-10-02', '2026-10-03', '2026-10-04', '2026-10-05',
    '2026-10-06', '2026-10-07',
  ],
  '2027': [
    // 元旦: 1月1日-3日
    '2027-01-01', '2027-01-02', '2027-01-03',
    // 春节: 2月5日-13日
    '2027-02-05', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09',
    '2027-02-10', '2027-02-11', '2027-02-12', '2027-02-13',
    // 清明节: 4月3日-5日
    '2027-04-03', '2027-04-04', '2027-04-05',
    // 劳动节: 5月1日-5日
    '2027-05-01', '2027-05-02', '2027-05-03', '2027-05-04', '2027-05-05',
    // 端午节: 6月9日
    '2027-06-09',
    // 中秋节: 9月15日
    '2027-09-15',
    // 国庆节: 10月1日-7日
    '2027-10-01', '2027-10-02', '2027-10-03', '2027-10-04', '2027-10-05',
    '2027-10-06', '2027-10-07',
  ],
}

/** Return a mutable deep copy of the built-in holiday years map. */
export function getBuiltinHolidayYears(): Record<string, string[]> {
  const result: Record<string, string[]> = {}
  for (const [year, dates] of Object.entries(BUILTIN_HOLIDAY_YEARS)) {
    result[year] = [...dates]
  }
  return result
}

/**
 * Parse and validate a `NateScarlet/holiday-cn` JSON payload.
 * Filters strictly to `isOffDay === true` dates in `YYYY-MM-DD` format.
 * Returns null if the payload is malformed or contains no valid holiday dates.
 */
export function parseHolidayCnPayload(raw: unknown): string[] | null {
  if (typeof raw !== 'object' || raw === null) return null
  const days = (raw as { days?: unknown }).days
  if (!Array.isArray(days)) return null

  const dates = new Set<string>()
  for (const item of days) {
    if (typeof item !== 'object' || item === null) continue
    const entry = item as { date?: unknown; isOffDay?: unknown }
    if (entry.isOffDay === true && typeof entry.date === 'string' && DATE_RE.test(entry.date)) {
      dates.add(entry.date)
    }
  }

  if (dates.size === 0) return null
  return Array.from(dates).sort()
}

/** Merge built-in holiday years with cached/remote years (later entries override matching year keys). */
export function buildHolidaySet(yearsMap: Readonly<Record<string, readonly string[]>>): Set<string> {
  const merged: Record<string, readonly string[]> = { ...BUILTIN_HOLIDAY_YEARS }
  for (const [year, dates] of Object.entries(yearsMap)) {
    if (Array.isArray(dates) && dates.length > 0) {
      merged[year] = dates
    }
  }

  const result = new Set<string>()
  for (const dates of Object.values(merged)) {
    for (const d of dates) {
      if (DATE_RE.test(d)) result.add(d)
    }
  }
  return result
}
