import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  BUILTIN_PRICING_CATALOG,
  formatPrice,
  isDeepSeekProvider,
  parseDeepSeekPricingHtml,
  parseHolidayCnPayload,
  resolveModelPricing,
  validateRateTierPair,
} from '../src/index.ts'

describe('isDeepSeekProvider', () => {
  it('matches built-in DeepSeek account, official API, and custom DeepSeek providers', () => {
    assert.equal(isDeepSeekProvider('deepseek-account'), true)
    assert.equal(isDeepSeekProvider('deepseek-official'), true)
    assert.equal(isDeepSeekProvider('deepseek-custom'), true)
    assert.equal(isDeepSeekProvider('custom-proxy', 'My DeepSeek Relay'), true)
  })

  it('returns false for non-DeepSeek providers', () => {
    assert.equal(isDeepSeekProvider('openai', 'OpenAI'), false)
    assert.equal(isDeepSeekProvider('anthropic', 'Anthropic'), false)
    assert.equal(isDeepSeekProvider(undefined, undefined), false)
  })
})

describe('resolveModelPricing', () => {
  it('resolves exact ids, legacy aliases, and dated snapshots', () => {
    const flash = resolveModelPricing(BUILTIN_PRICING_CATALOG, 'deepseek-flash')
    assert.equal(flash?.entry.id, 'deepseek-flash')
    assert.equal(flash?.exact, true)

    const pro = resolveModelPricing(BUILTIN_PRICING_CATALOG, 'deepseek-v4-pro')
    assert.equal(pro?.entry.id, 'deepseek-v4-pro')
    assert.equal(pro?.exact, true)

    const chatAlias = resolveModelPricing(BUILTIN_PRICING_CATALOG, 'deepseek-chat')
    assert.equal(chatAlias?.entry.id, 'deepseek-flash')
    assert.equal(chatAlias?.exact, true)

    const reasonerAlias = resolveModelPricing(BUILTIN_PRICING_CATALOG, 'deepseek-reasoner')
    assert.equal(reasonerAlias?.entry.id, 'deepseek-flash')
    assert.equal(reasonerAlias?.exact, true)

    const datedPro = resolveModelPricing(BUILTIN_PRICING_CATALOG, 'deepseek-v4-pro-0813')
    assert.equal(datedPro?.entry.id, 'deepseek-v4-pro')
    assert.equal(datedPro?.exact, true)

    const fuzzyFlash = resolveModelPricing(BUILTIN_PRICING_CATALOG, 'deepseek-experimental-flash-preview')
    assert.equal(fuzzyFlash?.entry.id, 'deepseek-flash')
    assert.equal(fuzzyFlash?.exact, false)
  })

  it('keeps official CNY and USD rates accurate for peak and off-peak', () => {
    const flash = BUILTIN_PRICING_CATALOG.models['deepseek-flash']!
    assert.deepEqual(flash.cny.offPeak, { cacheHit: 0.02, cacheMiss: 1.0, output: 4.0 })
    assert.deepEqual(flash.cny.peak, { cacheHit: 0.04, cacheMiss: 2.0, output: 8.0 })
    assert.deepEqual(flash.usd.offPeak, { cacheHit: 0.003, cacheMiss: 0.15, output: 0.60 })
    assert.deepEqual(flash.usd.peak, { cacheHit: 0.006, cacheMiss: 0.30, output: 1.20 })

    const pro = BUILTIN_PRICING_CATALOG.models['deepseek-v4-pro']!
    assert.deepEqual(pro.cny.offPeak, { cacheHit: 0.15, cacheMiss: 4.5, output: 13.5 })
    assert.deepEqual(pro.cny.peak, { cacheHit: 0.30, cacheMiss: 9.0, output: 27.0 })
    assert.deepEqual(pro.usd.offPeak, { cacheHit: 0.022, cacheMiss: 0.66, output: 1.98 })
    assert.deepEqual(pro.usd.peak, { cacheHit: 0.044, cacheMiss: 1.32, output: 3.96 })
  })
})

describe('parseHolidayCnPayload', () => {
  it('filters strictly to isOffDay === true and ignores调休 workdays', () => {
    const parsed = parseHolidayCnPayload({
      year: 2026,
      days: [
        { name: '元旦', date: '2026-01-01', isOffDay: true },
        { name: '元旦', date: '2026-01-04', isOffDay: false },
        { name: '春节', date: '2026-02-15', isOffDay: true },
        { name: 'bad', date: 'not-a-date', isOffDay: true },
      ],
    })
    assert.deepEqual(parsed, ['2026-01-01', '2026-02-15'])
  })

  it('returns null for malformed payloads', () => {
    assert.equal(parseHolidayCnPayload(null), null)
    assert.equal(parseHolidayCnPayload({ days: [] }), null)
    assert.equal(parseHolidayCnPayload({ days: [{ date: '2026-01-04', isOffDay: false }] }), null)
  })
})

describe('parseDeepSeekPricingHtml', () => {
  it('parses valid CNY and USD pricing HTML tables', () => {
    const zhHtml = `
      <section>
        <h2>deepseek-flash</h2>
        <table>
          <tr><td>输入（缓存命中）</td><td>0.02 元</td><td>0.04 元</td></tr>
          <tr><td>输入（缓存未命中）</td><td>1.00 元</td><td>2.00 元</td></tr>
          <tr><td>输出</td><td>4.00 元</td><td>8.00 元</td></tr>
        </table>
      </section>
      <section>
        <h2>deepseek-v4-pro</h2>
        <table>
          <tr><td>输入（缓存命中）</td><td>0.15 元</td><td>0.30 元</td></tr>
          <tr><td>输入（缓存未命中）</td><td>4.50 元</td><td>9.00 元</td></tr>
          <tr><td>输出</td><td>13.50 元</td><td>27.00 元</td></tr>
        </table>
      </section>
    `
    const parsedZh = parseDeepSeekPricingHtml(zhHtml, 'CNY')
    assert.deepEqual(parsedZh?.['deepseek-flash']?.offPeak, { cacheHit: 0.02, cacheMiss: 1.0, output: 4.0 })
    assert.deepEqual(parsedZh?.['deepseek-flash']?.peak, { cacheHit: 0.04, cacheMiss: 2.0, output: 8.0 })
    assert.deepEqual(parsedZh?.['deepseek-v4-pro']?.offPeak, { cacheHit: 0.15, cacheMiss: 4.5, output: 13.5 })
    assert.deepEqual(parsedZh?.['deepseek-v4-pro']?.peak, { cacheHit: 0.3, cacheMiss: 9.0, output: 27.0 })

    const enHtml = `
      <div>
        <h3>deepseek-flash</h3>
        <p>Cache Hit: $0.003 / $0.006; Cache Miss: $0.15 / $0.30; Output: $0.60 / $1.20</p>
      </div>
    `
    const parsedEn = parseDeepSeekPricingHtml(enHtml, 'USD')
    assert.deepEqual(parsedEn?.['deepseek-flash']?.offPeak, { cacheHit: 0.003, cacheMiss: 0.15, output: 0.6 })
    assert.deepEqual(parsedEn?.['deepseek-flash']?.peak, { cacheHit: 0.006, cacheMiss: 0.3, output: 1.2 })
  })

  it('returns null when HTML changes or numbers fail sanity validation', () => {
    assert.equal(parseDeepSeekPricingHtml('<html><body>No pricing here</body></html>', 'CNY'), null)
    const bogus = `
      <div>deepseek-flash: ¥100.00 ¥50.00 ¥1.00 ¥2.00 ¥0.10 ¥0.20</div>
    `
    assert.equal(parseDeepSeekPricingHtml(bogus, 'CNY'), null)
    assert.equal(
      validateRateTierPair({ cacheHit: 0.01, cacheMiss: 2, output: 1 }, { cacheHit: 0.01, cacheMiss: 1, output: 2 }),
      false,
    )
  })
})

describe('formatPrice', () => {
  it('formats CNY with 2 decimals and small USD values with 3 decimals', () => {
    assert.equal(formatPrice(0.02, 'CNY'), '0.02')
    assert.equal(formatPrice(4, 'CNY'), '4.00')
    assert.equal(formatPrice(0.003, 'USD'), '0.003')
    assert.equal(formatPrice(0.022, 'USD'), '0.022')
    assert.equal(formatPrice(0.15, 'USD'), '0.15')
  })
})
