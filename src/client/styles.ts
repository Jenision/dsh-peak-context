/** Idempotent `<style>` injector using DSH `--dsw-*` design tokens for light/dark themes. */

const STYLE_ELEMENT_ID = 'dsh-peak-context-styles'

const CSS_TEXT = `
.dsh-pc-root {
  display: inline-flex;
  align-items: center;
  flex: none;
}

.dsh-pc-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border: none;
  border-radius: 50%;
  corner-shape: round;
  background: transparent;
  cursor: pointer;
  transition: background-color 120ms ease;
}

.dsh-pc-trigger:hover,
.dsh-pc-trigger[aria-expanded='true'] {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.12));
}

.dsh-pc-trigger:focus-visible {
  outline: 2px solid var(--dsw-alias-button-info-fill, #3b82f6);
  outline-offset: 1px;
}

.dsh-pc-ring {
  display: block;
  width: 14px;
  height: 14px;
  flex: none;
  transition: transform 120ms ease;
}

.dsh-pc-trigger:hover .dsh-pc-ring,
.dsh-pc-trigger[aria-expanded='true'] .dsh-pc-ring {
  transform: scale(1.08);
}

.dsh-pc-ring--off-peak {
  --dsh-pc-tone: var(--dsw-static-blue-500, #3b82f6);
}

.dsh-pc-ring--peak {
  --dsh-pc-tone: var(--dsw-static-red-500, #ef4444);
}

.dsh-pc-ring--neutral {
  --dsh-pc-tone: var(--dsw-alias-label-tertiary, #8c919b);
}

.dsh-pc-ring-track {
  fill: none;
  stroke: color-mix(in srgb, var(--dsh-pc-tone) 30%, transparent);
  stroke-width: 2.2;
}

.dsh-pc-ring-fill {
  fill: none;
  stroke: var(--dsh-pc-tone);
  stroke-width: 2.2;
  stroke-linecap: round;
  transition: stroke-dashoffset 200ms ease, stroke 150ms ease;
}

.dsh-pc-panel {
  position: fixed;
  z-index: 1100;
  box-sizing: border-box;
  width: min(296px, calc(100vw - 24px));
  max-height: calc(100dvh - 24px);
  overflow-y: auto;
  padding: 14px;
  border-radius: var(--dsw-radius-lg, 14px);
  background: var(--dsw-specific-menu, #ffffff);
  backdrop-filter: var(--dsw-menu-backdrop-filter, none);
  border: 1px solid var(--dsw-alias-border-l2, rgba(0, 0, 0, 0.08));
  box-shadow: var(--dsw-elevation-prominent, 0 10px 28px rgba(0, 0, 0, 0.16));
  color: var(--dsw-alias-label-secondary, #4b5563);
  font-family: inherit;
  font-size: 12px;
  line-height: 18px;
}

.dsh-pc-section + .dsh-pc-section {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--dsw-alias-border-l2, rgba(128, 128, 128, 0.16));
}

.dsh-pc-period-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.dsh-pc-period-status {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.dsh-pc-status-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  corner-shape: round;
  flex: none;
}

.dsh-pc-status-dot--off-peak {
  background: var(--dsw-static-blue-500, #3b82f6);
}

.dsh-pc-status-dot--peak {
  background: var(--dsw-static-red-500, #ef4444);
}

.dsh-pc-period-label {
  font-size: 13px;
  font-weight: 600;
  color: var(--dsw-alias-label-primary, #111827);
}

.dsh-pc-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  line-height: 16px;
}

.dsh-pc-badge--off-peak {
  color: var(--dsw-static-blue-600, #2563eb);
  background: color-mix(in srgb, var(--dsw-static-blue-500, #3b82f6) 14%, transparent);
}

.dsh-pc-badge--peak {
  color: var(--dsw-static-red-600, #dc2626);
  background: color-mix(in srgb, var(--dsw-static-red-500, #ef4444) 14%, transparent);
}

.dsh-pc-countdown {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-tertiary, #6b7280);
  white-space: nowrap;
}

.dsh-pc-pricing-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-top: 10px;
  margin-bottom: 6px;
}

.dsh-pc-section-title {
  font-size: 12px;
  font-weight: 500;
  color: var(--dsw-alias-label-tertiary, #6b7280);
}

.dsh-pc-unit {
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary, #6b7280);
  white-space: nowrap;
}

.dsh-pc-model-note {
  margin-bottom: 6px;
  font-size: 11px;
  color: var(--dsw-alias-label-tertiary, #6b7280);
}

.dsh-pc-rows {
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
}

.dsh-pc-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  line-height: 20px;
}

.dsh-pc-row dt {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  color: var(--dsw-alias-label-secondary, #4b5563);
}

.dsh-pc-row dd {
  margin: 0;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-primary, #111827);
  white-space: nowrap;
}

.dsh-pc-ctx-summary {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  margin-top: 4px;
}

.dsh-pc-ctx-percent {
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-primary, #111827);
}

.dsh-pc-ctx-figures {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-tertiary, #6b7280);
  white-space: nowrap;
}

.dsh-pc-bar {
  display: flex;
  align-items: stretch;
  height: 6px;
  margin: 8px 0 10px;
  border-radius: 999px;
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.14));
  overflow: hidden;
}

.dsh-pc-bar-seg {
  flex: none;
  height: 100%;
  transition: width 150ms ease;
}

.dsh-pc-bar-seg--inst {
  background: color-mix(in srgb, var(--dsw-alias-label-secondary, #6e6f82) 78%, transparent);
}

.dsh-pc-bar-seg--conv {
  background: color-mix(in srgb, var(--dsw-alias-label-tertiary, #a5a7b5) 60%, transparent);
}

.dsh-pc-legend-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  corner-shape: round;
  flex: none;
}

.dsh-pc-legend-dot--inst {
  background: color-mix(in srgb, var(--dsw-alias-label-secondary, #6e6f82) 78%, transparent);
}

.dsh-pc-legend-dot--conv {
  background: color-mix(in srgb, var(--dsw-alias-label-tertiary, #a5a7b5) 60%, transparent);
}

.dsh-pc-legend-dot--rem {
  background: var(--dsw-alias-interactive-bg-hover, rgba(128, 128, 128, 0.16));
  box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l3, rgba(128, 128, 128, 0.25));
}

.dsh-pc-empty {
  margin-top: 6px;
  font-size: 12px;
  color: var(--dsw-alias-label-tertiary, #6b7280);
}
`

let refCount = 0

/** Inject shared plugin CSS into `document.head`, returning a ref-counted disposer. */
export function mountStyles(): () => void {
  if (typeof document === 'undefined') return () => undefined

  refCount += 1
  if (!document.getElementById(STYLE_ELEMENT_ID)) {
    const style = document.createElement('style')
    style.id = STYLE_ELEMENT_ID
    style.textContent = CSS_TEXT
    document.head.appendChild(style)
  }

  let disposed = false
  return () => {
    if (disposed) return
    disposed = true
    refCount = Math.max(0, refCount - 1)
    if (refCount === 0) {
      document.getElementById(STYLE_ELEMENT_ID)?.remove()
    }
  }
}
