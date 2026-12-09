import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  beijingEpochMs,
  BUILTIN_HOLIDAY_YEARS,
  buildHolidaySet,
  evaluatePeakStatus,
  getBeijingDateParts,
  msUntilNextMinute,
  splitCountdownMinutes,
} from '../src/index.ts'

const holidays = buildHolidaySet(BUILTIN_HOLIDAY_YEARS)

describe('evaluatePeakStatus', () => {
  it('detects weekday peak and off-peak boundaries in Beijing time', () => {
    // 2026-12-09 is a Wednesday (non-holiday)
    const beforeMorning = beijingEpochMs(2026, 12, 9, 8, 59)
    const s1 = evaluatePeakStatus(beforeMorning, holidays)
    assert.equal(s1.period, 'off-peak')
    assert.equal(s1.nextPeriod, 'peak')
    assert.equal(s1.remainingMinutes, 1)

    const morningStart = beijingEpochMs(2026, 12, 9, 9, 0)
    const s2 = evaluatePeakStatus(morningStart, holidays)
    assert.equal(s2.period, 'peak')
    assert.equal(s2.nextPeriod, 'off-peak')
    assert.equal(s2.remainingMinutes, 180)

    const morningLastMin = beijingEpochMs(2026, 12, 9, 11, 59)
    const s3 = evaluatePeakStatus(morningLastMin, holidays)
    assert.equal(s3.period, 'peak')
    assert.equal(s3.remainingMinutes, 1)

    const lunchStart = beijingEpochMs(2026, 12, 9, 12, 0)
    const s4 = evaluatePeakStatus(lunchStart, holidays)
    assert.equal(s4.period, 'off-peak')
    assert.equal(s4.nextPeriod, 'peak')
    assert.equal(s4.remainingMinutes, 120)

    const beforeAfternoon = beijingEpochMs(2026, 12, 9, 13, 59)
    const s5 = evaluatePeakStatus(beforeAfternoon, holidays)
    assert.equal(s5.period, 'off-peak')
    assert.equal(s5.remainingMinutes, 1)

    const afternoonStart = beijingEpochMs(2026, 12, 9, 14, 0)
    const s6 = evaluatePeakStatus(afternoonStart, holidays)
    assert.equal(s6.period, 'peak')
    assert.equal(s6.remainingMinutes, 240)

    const afternoonLastMin = beijingEpochMs(2026, 12, 9, 17, 59)
    const s7 = evaluatePeakStatus(afternoonLastMin, holidays)
    assert.equal(s7.period, 'peak')
    assert.equal(s7.remainingMinutes, 1)

    const eveningStart = beijingEpochMs(2026, 12, 9, 18, 0)
    const s8 = evaluatePeakStatus(eveningStart, holidays)
    assert.equal(s8.period, 'off-peak')
    assert.equal(s8.nextPeriod, 'peak')
    // 18:00 -> next day 09:00 = 15 hours = 900 minutes
    assert.equal(s8.remainingMinutes, 900)
  })

  it('treats weekends and weekend make-up workdays as full-day off-peak', () => {
    // 2026-01-04 (Sun), 2026-09-20 (Sun), 2026-10-10 (Sat) are official make-up workdays
    for (const [y, m, d] of [[2026, 1, 4], [2026, 9, 20], [2026, 10, 10]] as const) {
      const morning = beijingEpochMs(y, m, d, 10, 30)
      const afternoon = beijingEpochMs(y, m, d, 15, 30)
      const evalM = evaluatePeakStatus(morning, holidays)
      const evalA = evaluatePeakStatus(afternoon, holidays)
      assert.equal(evalM.period, 'off-peak', `${y}-${m}-${d} 10:30 must be off-peak`)
      assert.equal(evalA.period, 'off-peak', `${y}-${m}-${d} 15:30 must be off-peak`)
      assert.equal(evalM.isWeekend, true)
    }
  })

  it('treats 2026 and 2027 Chinese public holidays as full-day off-peak and skips them in countdown', () => {
    // 2026-05-01 is Friday (Labor Day), holiday continues through 2026-05-05 (Tuesday)
    const laborDay = beijingEpochMs(2026, 5, 1, 10, 0)
    const eval1 = evaluatePeakStatus(laborDay, holidays)
    assert.equal(eval1.period, 'off-peak')
    assert.equal(eval1.isHoliday, true)
    // Next peak is 2026-05-06 (Wednesday) 09:00 -> 4 days 23 hours = 7140 minutes
    assert.equal(eval1.nextTransitionMs, beijingEpochMs(2026, 5, 6, 9, 0))
    assert.equal(eval1.remainingMinutes, 7140)

    // 2027-06-09 is Wednesday (Dragon Boat Festival)
    const dragonBoat2027 = beijingEpochMs(2027, 6, 9, 15, 0)
    const eval2 = evaluatePeakStatus(dragonBoat2027, holidays)
    assert.equal(eval2.period, 'off-peak')
    assert.equal(eval2.isHoliday, true)
    // Next peak is Thursday 2027-06-10 09:00 -> 18 hours = 1080 minutes
    assert.equal(eval2.nextTransitionMs, beijingEpochMs(2027, 6, 10, 9, 0))
    assert.equal(eval2.remainingMinutes, 1080)
  })

  it('counts down across a normal weekend from Friday 18:00 to Monday 09:00', () => {
    // 2026-12-11 is Friday
    const fridayEvening = beijingEpochMs(2026, 12, 11, 18, 0)
    const evalFri = evaluatePeakStatus(fridayEvening, holidays)
    assert.equal(evalFri.period, 'off-peak')
    assert.equal(evalFri.nextTransitionMs, beijingEpochMs(2026, 12, 14, 9, 0))
    // 2 days 15 hours = 63 hours = 3780 minutes
    assert.equal(evalFri.remainingMinutes, 3780)
  })

  it('rounds partial seconds up and aligns to at least 1 minute before transition', () => {
    const thirtySecondsBeforeNoon = beijingEpochMs(2026, 12, 9, 11, 59) + 30_000
    const evalRes = evaluatePeakStatus(thirtySecondsBeforeNoon, holidays)
    assert.equal(evalRes.period, 'peak')
    assert.equal(evalRes.remainingMinutes, 1)
  })

  it('computes UTC+8 calendar fields independent of local timezone', () => {
    // 2026-12-09 01:30 UTC == 2026-12-09 09:30 Beijing Time
    const utcMs = Date.UTC(2026, 11, 9, 1, 30, 0)
    const bj = getBeijingDateParts(utcMs)
    assert.equal(bj.dateString, '2026-12-09')
    assert.equal(bj.hour, 9)
    assert.equal(bj.minute, 30)
  })
})

describe('countdown helpers', () => {
  it('splits minutes into days, hours, and minutes', () => {
    assert.deepEqual(splitCountdownMinutes(45), { days: 0, hours: 0, minutes: 45 })
    assert.deepEqual(splitCountdownMinutes(90), { days: 0, hours: 1, minutes: 30 })
    assert.deepEqual(splitCountdownMinutes(3785), { days: 2, hours: 15, minutes: 5 })
  })

  it('computes ms until next minute boundary with safety buffer', () => {
    assert.equal(msUntilNextMinute(60_000), 60_050)
    assert.equal(msUntilNextMinute(119_500), 550)
  })
})
