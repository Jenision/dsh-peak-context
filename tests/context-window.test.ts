import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { computeContextWindowSummary, formatCompactTokens } from '../src/index.ts'

describe('computeContextWindowSummary', () => {
  it('scales heuristic breakdown proportionally to provider-anchored usedTokens', () => {
    const summary = computeContextWindowSummary(
      { projectedTokens: 43_300, pressureTokens: 42_000, contextWindow: 512_000 },
      { systemTokens: 6_900, toolsTokens: 10_000, messageTokens: 26_400 },
    )
    assert.ok(summary !== null)
    assert.equal(summary.percent, 8)
    assert.equal(summary.usedTokens, 43_300)
    assert.equal(summary.contextWindow, 512_000)
    assert.equal(summary.instructionsAndToolsTokens, 16_900)
    assert.equal(summary.conversationTokens, 26_400)
    assert.equal(summary.remainingTokens, 468_700)
    assert.equal(summary.instructionsAndToolsTokens + summary.conversationTokens, summary.usedTokens)
    assert.equal(summary.usedTokens + summary.remainingTokens, summary.contextWindow)
  })

  it('falls back to model contextWindow when session pressure has no contextWindow yet', () => {
    const summary = computeContextWindowSummary(undefined, undefined, 1_048_576)
    assert.ok(summary !== null)
    assert.equal(summary.percent, 0)
    assert.equal(summary.usedTokens, 0)
    assert.equal(summary.contextWindow, 1_048_576)
    assert.equal(summary.remainingTokens, 1_048_576)
    assert.equal(summary.instructionsPct, 0)
    assert.equal(summary.conversationPct, 0)
  })

  it('returns null when neither pressure nor fallback contextWindow is known', () => {
    assert.equal(computeContextWindowSummary(undefined, undefined, undefined), null)
    assert.equal(computeContextWindowSummary({}, undefined, 0), null)
  })

  it('clamps percent and bar widths when usedTokens exceeds contextWindow', () => {
    const summary = computeContextWindowSummary(
      { projectedTokens: 120_000, contextWindow: 100_000 },
      { systemTokens: 10_000, toolsTokens: 20_000, messageTokens: 30_000 },
    )
    assert.ok(summary !== null)
    assert.equal(summary.percent, 100)
    assert.equal(summary.remainingTokens, 0)
    assert.ok(summary.instructionsPct + summary.conversationPct <= 100)
  })

  it('assigns usedTokens to conversation when breakdown is missing', () => {
    const summary = computeContextWindowSummary(
      { pressureTokens: 12_000, contextWindow: 128_000 },
      undefined,
    )
    assert.ok(summary !== null)
    assert.equal(summary.instructionsAndToolsTokens, 0)
    assert.equal(summary.conversationTokens, 12_000)
  })
})

describe('formatCompactTokens', () => {
  it('formats numbers using compact K and M suffixes matching the reference UI', () => {
    assert.equal(formatCompactTokens(0), '0')
    assert.equal(formatCompactTokens(999), '999')
    assert.equal(formatCompactTokens(16_900), '16.9K')
    assert.equal(formatCompactTokens(26_400), '26.4K')
    assert.equal(formatCompactTokens(43_300), '43.3K')
    assert.equal(formatCompactTokens(468_700), '468.7K')
    assert.equal(formatCompactTokens(512_000), '512K')
    assert.equal(formatCompactTokens(1_048_576), '1M')
  })
})
