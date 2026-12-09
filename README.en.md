# dsh-peak-context

A **DeepSeek Harness (DSH)** plugin that adds a minimal SVG hollow progress ring to the left of the model switcher button (color indicates peak/off-peak status, arc shows context usage), opening a popover on click with:

1. **Context Window Breakdown** (top section)
   - Displays usage percentage, used/total tokens, segmented progress bar, and Instructions & Tools / Conversation / Remaining rows.
2. **DeepSeek Peak / Off-Peak Status & Live Pricing** (bottom section, Beijing Time UTC+8)
   - **Blue ring**: Off-Peak (50% off) — outside peak hours on workdays, all weekends (including make-up workdays), and all Chinese public holidays
   - **Red ring**: Peak (standard rate) — Monday–Friday `09:00–12:00` and `14:00–18:00` (excluding Chinese public holidays)
   - **Neutral gray ring**: Non-DeepSeek model selected (hides DeepSeek pricing/countdown, keeps the Context Window section)
   - Minute-precision countdown to the next period transition and live per-1M-token rates (cache hit, cache miss, output) in CNY (`¥`) or USD (`$`) following the active DSH locale.
3. **Background Sync & Offline Fallback**
   - Ships with built-in 2026–2027 Chinese public holidays and DeepSeek official pricing tables.
   - Syncs `holiday-cn` (`isOffDay === true`) and DeepSeek official pricing pages in the background on the Host side and caches to `$DSH_HOME/storages/peak-context-cache.json`.

## Installation

```bash
dsh plugin add D:\Projects\dsh-peak-context
```

## Development

```bash
npm install
npm run typecheck
npm run build
npm test
```
