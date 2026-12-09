/** Minimal colored dot indicator and click-open popover in `conversation.input.right`. */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { ModelDirectoryState } from '@deepseek-ai/dsh-client-ui-model-selection/client'
import { useDismissOnOutsidePointer } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsHooks, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import type {} from '@deepseek-ai/dsh-token-meter/client'
import { computeContextWindowSummary, formatCompactTokens } from '../shared/context-window.ts'
import { buildHolidaySet } from '../shared/holidays.ts'
import { formatPrice, isDeepSeekProvider, resolveModelPricing } from '../shared/pricing.ts'
import { evaluatePeakStatus, msUntilNextMinute, splitCountdownMinutes } from '../shared/schedule.ts'
import type { CurrencyCode, PeakContextStatusPayload } from '../shared/types.ts'
import type { NS } from './locales.ts'

export interface PeakContextInjected {
  readonly hooks: {
    readonly directory: SnapshotStore<ModelDirectoryState>
    readonly peakStatus: SnapshotStore<PeakContextStatusPayload>
  }
}

export type PeakContextIndicatorProps = PropsRuntime<'conversation.input.right'>
  & PropsHooks<PeakContextInjected['hooks']>
  & PropsLocale<typeof NS>

interface PopoverCoords {
  readonly top?: number
  readonly bottom?: number
  readonly left: number
}

const VIEWPORT_PADDING = 12
const TRIGGER_GAP = 8
const ESTIMATED_PANEL_WIDTH = 296
const MIN_SPACE_ABOVE = 230
const RING_RADIUS = 5.5
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS

function formatCountdown(
  remainingMinutes: number,
  t: PeakContextIndicatorProps['t'],
): string {
  const { days, hours, minutes } = splitCountdownMinutes(remainingMinutes)
  const parts: string[] = []
  if (days > 0) parts.push(t('countdown.day', { n: days }))
  if (hours > 0) parts.push(t('countdown.hour', { n: hours }))
  if (minutes > 0 || parts.length === 0) parts.push(t('countdown.minute', { n: minutes }))
  return parts.join(' ')
}

export function PeakContextIndicator({
  useDirectory,
  usePeakStatus,
  useProjection,
  t,
}: PeakContextIndicatorProps) {
  const directory = useDirectory(state => state)
  const status = usePeakStatus(state => state)
  const pressure = useProjection('contextPressure')
  const breakdown = useProjection('contextBreakdown')

  const [open, setOpen] = useState(false)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [coords, setCoords] = useState<PopoverCoords | null>(null)

  const rootRef = useRef<HTMLSpanElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const panelRef = useRef<HTMLDivElement | null>(null)

  useDismissOnOutsidePointer(rootRef, open, setOpen, panelRef)

  // Keep Beijing-time status and countdown aligned to wall-clock minute boundaries.
  useEffect(() => {
    let timerId: ReturnType<typeof setTimeout> | undefined
    const scheduleTick = (): void => {
      const now = Date.now()
      setNowMs(now)
      timerId = setTimeout(scheduleTick, msUntilNextMinute(now))
    }
    timerId = setTimeout(scheduleTick, msUntilNextMinute(Date.now()))
    return () => {
      if (timerId !== undefined) clearTimeout(timerId)
    }
  }, [])

  // Close on Escape key while open.
  useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => { document.removeEventListener('keydown', onKeyDown) }
  }, [open])

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current
    if (trigger === null || typeof window === 'undefined') return
    const rect = trigger.getBoundingClientRect()
    const panelWidth = Math.min(ESTIMATED_PANEL_WIDTH, window.innerWidth - VIEWPORT_PADDING * 2)
    const preferredLeft = rect.right - panelWidth
    const maxLeft = Math.max(VIEWPORT_PADDING, window.innerWidth - panelWidth - VIEWPORT_PADDING)
    const left = Math.min(Math.max(VIEWPORT_PADDING, preferredLeft), maxLeft)

    const panelHeight = panelRef.current?.offsetHeight ?? MIN_SPACE_ABOVE
    const spaceAbove = rect.top - VIEWPORT_PADDING
    if (spaceAbove >= panelHeight + TRIGGER_GAP || spaceAbove >= window.innerHeight - rect.bottom) {
      setCoords({
        left,
        bottom: Math.max(VIEWPORT_PADDING, window.innerHeight - rect.top + TRIGGER_GAP),
      })
    } else {
      setCoords({
        left,
        top: Math.min(
          window.innerHeight - VIEWPORT_PADDING,
          rect.bottom + TRIGGER_GAP,
        ),
      })
    }
  }, [])

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null)
      return
    }
    updatePosition()
    window.addEventListener('resize', updatePosition)
    window.addEventListener('scroll', updatePosition, true)
    return () => {
      window.removeEventListener('resize', updatePosition)
      window.removeEventListener('scroll', updatePosition, true)
    }
  }, [open, updatePosition])

  const currentProviderId = directory.current?.provider
  const currentModelId = directory.current?.model
  const activeGroup = useMemo(
    () => directory.groups.find(g => g.id === currentProviderId),
    [directory.groups, currentProviderId],
  )
  const isDeepSeek = isDeepSeekProvider(currentProviderId, activeGroup?.name)

  const holidaySet = useMemo(
    () => buildHolidaySet(status.holidays.years),
    [status.holidays.years],
  )
  const peakEval = useMemo(
    () => evaluatePeakStatus(nowMs, holidaySet),
    [nowMs, holidaySet],
  )

  const currency: CurrencyCode = t('currency.code') === 'USD' ? 'USD' : 'CNY'
  const currencySymbol = t('currency.symbol')
  const pricingMatch = useMemo(
    () => (isDeepSeek ? resolveModelPricing(status.pricing.catalog, currentModelId) : null),
    [isDeepSeek, status.pricing.catalog, currentModelId],
  )

  const activeTier = useMemo(() => {
    if (pricingMatch === null) return null
    const schedule = currency === 'USD' ? pricingMatch.entry.usd : pricingMatch.entry.cny
    return peakEval.period === 'peak' ? schedule.peak : schedule.offPeak
  }, [pricingMatch, currency, peakEval.period])

  const contextSummary = useMemo(
    () => computeContextWindowSummary(
      pressure,
      breakdown,
      isDeepSeek ? pricingMatch?.entry.contextWindow : undefined,
    ),
    [pressure, breakdown, isDeepSeek, pricingMatch],
  )

  const ringClass = !isDeepSeek
    ? 'dsh-pc-ring dsh-pc-ring--neutral'
    : peakEval.period === 'off-peak'
      ? 'dsh-pc-ring dsh-pc-ring--off-peak'
      : 'dsh-pc-ring dsh-pc-ring--peak'

  const ringPercent = contextSummary?.percent ?? 0
  const ringOffset = RING_CIRCUMFERENCE * (1 - Math.min(100, Math.max(0, ringPercent)) / 100)

  const ariaLabel = !isDeepSeek
    ? t('trigger.ariaContext')
    : peakEval.period === 'off-peak'
      ? t('trigger.ariaOffPeak')
      : t('trigger.ariaPeak')

  const panelStyle: CSSProperties = coords === null
    ? { left: VIEWPORT_PADDING, bottom: VIEWPORT_PADDING, visibility: 'hidden' }
    : {
        left: coords.left,
        ...(coords.top !== undefined ? { top: coords.top } : {}),
        ...(coords.bottom !== undefined ? { bottom: coords.bottom } : {}),
      }

  const countdownText = formatCountdown(peakEval.remainingMinutes, t)
  const countdownLine = peakEval.nextPeriod === 'peak'
    ? t('countdown.toPeak', { time: countdownText })
    : t('countdown.toOffPeak', { time: countdownText })

  return (
    <span ref={rootRef} className="dsh-pc-root">
      <button
        ref={triggerRef}
        type="button"
        className="dsh-pc-trigger"
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          setNowMs(Date.now())
          setOpen(prev => !prev)
        }}
      >
        <svg className={ringClass} viewBox="0 0 16 16" aria-hidden>
          <circle className="dsh-pc-ring-track" cx="8" cy="8" r={RING_RADIUS} />
          {ringPercent > 0 && (
            <circle
              className="dsh-pc-ring-fill"
              cx="8"
              cy="8"
              r={RING_RADIUS}
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={ringOffset}
              transform="rotate(-90 8 8)"
            />
          )}
        </svg>
      </button>
      {open && typeof document !== 'undefined' && createPortal(
        <div
          ref={panelRef}
          className="dsh-pc-panel"
          style={panelStyle}
          role="dialog"
          aria-label={ariaLabel}
        >
          <section className="dsh-pc-section">
            <div className="dsh-pc-section-title">{t('context.title')}</div>
            {contextSummary !== null ? (
              <>
                <div className="dsh-pc-ctx-summary">
                  <span className="dsh-pc-ctx-percent">
                    {t('context.usedPercent', { percent: contextSummary.percent })}
                  </span>
                  <span className="dsh-pc-ctx-figures">
                    {t('context.figures', {
                      used: formatCompactTokens(contextSummary.usedTokens),
                      total: formatCompactTokens(contextSummary.contextWindow),
                    })}
                  </span>
                </div>
                <div className="dsh-pc-bar" aria-hidden>
                  {contextSummary.instructionsPct > 0 && (
                    <div
                      className="dsh-pc-bar-seg dsh-pc-bar-seg--inst"
                      style={{ width: `${contextSummary.instructionsPct}%` }}
                    />
                  )}
                  {contextSummary.conversationPct > 0 && (
                    <div
                      className="dsh-pc-bar-seg dsh-pc-bar-seg--conv"
                      style={{ width: `${contextSummary.conversationPct}%` }}
                    />
                  )}
                </div>
                <dl className="dsh-pc-rows">
                  <div className="dsh-pc-row">
                    <dt>
                      <span className="dsh-pc-legend-dot dsh-pc-legend-dot--inst" aria-hidden />
                      {t('context.instructionsAndTools')}
                    </dt>
                    <dd>{formatCompactTokens(contextSummary.instructionsAndToolsTokens)}</dd>
                  </div>
                  <div className="dsh-pc-row">
                    <dt>
                      <span className="dsh-pc-legend-dot dsh-pc-legend-dot--conv" aria-hidden />
                      {t('context.conversation')}
                    </dt>
                    <dd>{formatCompactTokens(contextSummary.conversationTokens)}</dd>
                  </div>
                  <div className="dsh-pc-row">
                    <dt>
                      <span className="dsh-pc-legend-dot dsh-pc-legend-dot--rem" aria-hidden />
                      {t('context.remaining')}
                    </dt>
                    <dd>{formatCompactTokens(contextSummary.remainingTokens)}</dd>
                  </div>
                </dl>
              </>
            ) : (
              <div className="dsh-pc-empty">{t('context.unavailable')}</div>
            )}
          </section>

          {isDeepSeek && (
            <section className="dsh-pc-section">
              <div className="dsh-pc-period-head">
                <span className="dsh-pc-period-status">
                  <span
                    className={`dsh-pc-status-dot ${
                      peakEval.period === 'off-peak'
                        ? 'dsh-pc-status-dot--off-peak'
                        : 'dsh-pc-status-dot--peak'
                    }`}
                    aria-hidden
                  />
                  <span className="dsh-pc-period-label">
                    {peakEval.period === 'off-peak' ? t('period.offPeak') : t('period.peak')}
                  </span>
                  <span
                    className={`dsh-pc-badge ${
                      peakEval.period === 'off-peak'
                        ? 'dsh-pc-badge--off-peak'
                        : 'dsh-pc-badge--peak'
                    }`}
                  >
                    {peakEval.period === 'off-peak' ? t('period.offPeakBadge') : t('period.peakBadge')}
                  </span>
                </span>
                <span className="dsh-pc-countdown">{countdownLine}</span>
              </div>

              <div className="dsh-pc-pricing-head">
                <span className="dsh-pc-section-title">{t('pricing.title')}</span>
                <span className="dsh-pc-unit">{t('currency.unit')}</span>
              </div>

              {pricingMatch !== null && !pricingMatch.exact && (
                <div className="dsh-pc-model-note">
                  {t('pricing.estimatedModel', { model: pricingMatch.entry.displayName })}
                </div>
              )}

              {activeTier !== null ? (
                <dl className="dsh-pc-rows">
                  <div className="dsh-pc-row">
                    <dt>{t('pricing.cacheHit')}</dt>
                    <dd>{`${currencySymbol}${formatPrice(activeTier.cacheHit, currency)}`}</dd>
                  </div>
                  <div className="dsh-pc-row">
                    <dt>{t('pricing.cacheMiss')}</dt>
                    <dd>{`${currencySymbol}${formatPrice(activeTier.cacheMiss, currency)}`}</dd>
                  </div>
                  <div className="dsh-pc-row">
                    <dt>{t('pricing.output')}</dt>
                    <dd>{`${currencySymbol}${formatPrice(activeTier.output, currency)}`}</dd>
                  </div>
                </dl>
              ) : (
                <div className="dsh-pc-empty">{t('pricing.unknownModel')}</div>
              )}
            </section>
          )}
        </div>,
        document.body,
      )}
    </span>
  )
}
