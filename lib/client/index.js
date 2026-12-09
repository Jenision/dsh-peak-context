window.__ModuleLoader__.load({id:"dsh-peak-context",factory:require=>{var module={exports:{}};var exports=module.exports;
Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
let _deepseek_ai_dsh_client_store = require("@deepseek-ai/dsh-client-store");
let react = require("react");
let react_dom = require("react-dom");
let _deepseek_ai_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");
let react_jsx_runtime = require("react/jsx-runtime");
// src/shared/holidays.ts
/** Built-in Chinese public holiday dates (2026-2027) and holiday-cn parser. */
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
/**
* Official State Council public holiday off-days (`isOffDay === true`).
* Make-up workdays on weekends are intentionally excluded because DeepSeek API
* treats all Saturdays and Sundays as off-peak regardless of调休 workdays.
*/
const BUILTIN_HOLIDAY_YEARS = {
	"2026": [
		"2026-01-01",
		"2026-01-02",
		"2026-01-03",
		"2026-02-15",
		"2026-02-16",
		"2026-02-17",
		"2026-02-18",
		"2026-02-19",
		"2026-02-20",
		"2026-02-21",
		"2026-02-22",
		"2026-02-23",
		"2026-04-04",
		"2026-04-05",
		"2026-04-06",
		"2026-05-01",
		"2026-05-02",
		"2026-05-03",
		"2026-05-04",
		"2026-05-05",
		"2026-06-19",
		"2026-06-20",
		"2026-06-21",
		"2026-09-25",
		"2026-09-26",
		"2026-09-27",
		"2026-10-01",
		"2026-10-02",
		"2026-10-03",
		"2026-10-04",
		"2026-10-05",
		"2026-10-06",
		"2026-10-07"
	],
	"2027": [
		"2027-01-01",
		"2027-01-02",
		"2027-01-03",
		"2027-02-05",
		"2027-02-06",
		"2027-02-07",
		"2027-02-08",
		"2027-02-09",
		"2027-02-10",
		"2027-02-11",
		"2027-02-12",
		"2027-02-13",
		"2027-04-03",
		"2027-04-04",
		"2027-04-05",
		"2027-05-01",
		"2027-05-02",
		"2027-05-03",
		"2027-05-04",
		"2027-05-05",
		"2027-06-09",
		"2027-09-15",
		"2027-10-01",
		"2027-10-02",
		"2027-10-03",
		"2027-10-04",
		"2027-10-05",
		"2027-10-06",
		"2027-10-07"
	]
};
/** Return a mutable deep copy of the built-in holiday years map. */
function getBuiltinHolidayYears() {
	const result = {};
	for (const [year, dates] of Object.entries(BUILTIN_HOLIDAY_YEARS)) result[year] = [...dates];
	return result;
}
/** Merge built-in holiday years with cached/remote years (later entries override matching year keys). */
function buildHolidaySet(yearsMap) {
	const merged = { ...BUILTIN_HOLIDAY_YEARS };
	for (const [year, dates] of Object.entries(yearsMap)) if (Array.isArray(dates) && dates.length > 0) merged[year] = dates;
	const result = /* @__PURE__ */ new Set();
	for (const dates of Object.values(merged)) for (const d of dates) if (DATE_RE.test(d)) result.add(d);
	return result;
}
// src/shared/pricing.ts
const BUILTIN_PRICING_CATALOG = {
	models: {
		"deepseek-flash": {
			id: "deepseek-flash",
			displayName: "DeepSeek-V4.1-Flash",
			contextWindow: 1048576,
			cny: {
				peak: {
					cacheHit: .04,
					cacheMiss: 2,
					output: 8
				},
				offPeak: {
					cacheHit: .02,
					cacheMiss: 1,
					output: 4
				}
			},
			usd: {
				peak: {
					cacheHit: .006,
					cacheMiss: .3,
					output: 1.2
				},
				offPeak: {
					cacheHit: .003,
					cacheMiss: .15,
					output: .6
				}
			}
		},
		"deepseek-v4-pro": {
			id: "deepseek-v4-pro",
			displayName: "DeepSeek-V4-Pro",
			contextWindow: 1048576,
			cny: {
				peak: {
					cacheHit: .3,
					cacheMiss: 9,
					output: 27
				},
				offPeak: {
					cacheHit: .15,
					cacheMiss: 4.5,
					output: 13.5
				}
			},
			usd: {
				peak: {
					cacheHit: .044,
					cacheMiss: 1.32,
					output: 3.96
				},
				offPeak: {
					cacheHit: .022,
					cacheMiss: .66,
					output: 1.98
				}
			}
		}
	},
	aliases: {
		"deepseek-chat": "deepseek-flash",
		"deepseek-reasoner": "deepseek-flash",
		"deepseek-v4-flash": "deepseek-flash",
		"deepseek-v4.1-flash": "deepseek-flash"
	}
};
const DEEPSEEK_PROVIDER_RE = /^deepseek(?:[-_.]|$)/i;
/**
* Determine whether the active selection targets DeepSeek (either the built-in
* DeepSeek Account route, official API-key route, or a custom DeepSeek provider).
*/
function isDeepSeekProvider(providerId, providerName) {
	if (typeof providerId === "string") {
		const trimmed = providerId.trim();
		if (trimmed === "deepseek-account" || trimmed === "deepseek-official") return true;
		if (DEEPSEEK_PROVIDER_RE.test(trimmed)) return true;
	}
	if (typeof providerName === "string" && /deepseek/i.test(providerName)) return true;
	return false;
}
/** Resolve a DeepSeek model id (including aliases and dated snapshots) to pricing rates. */
function resolveModelPricing(catalog, modelId) {
	if (typeof modelId !== "string") return null;
	const normalized = modelId.trim().toLowerCase();
	if (!normalized) return null;
	const direct = catalog.models[normalized];
	if (direct !== void 0) return {
		entry: direct,
		exact: true
	};
	const aliased = catalog.aliases[normalized];
	if (aliased !== void 0 && catalog.models[aliased] !== void 0) return {
		entry: catalog.models[aliased],
		exact: true
	};
	const stripped = normalized.replace(/-\d{4,}$/, "");
	if (stripped !== normalized) {
		const strippedDirect = catalog.models[stripped];
		if (strippedDirect !== void 0) return {
			entry: strippedDirect,
			exact: true
		};
		const strippedAliased = catalog.aliases[stripped];
		if (strippedAliased !== void 0 && catalog.models[strippedAliased] !== void 0) return {
			entry: catalog.models[strippedAliased],
			exact: true
		};
	}
	if (normalized.includes("pro") && catalog.models["deepseek-v4-pro"] !== void 0) return {
		entry: catalog.models["deepseek-v4-pro"],
		exact: false
	};
	if ((normalized.includes("flash") || normalized.includes("chat") || normalized.includes("reasoner")) && catalog.models["deepseek-flash"] !== void 0) return {
		entry: catalog.models["deepseek-flash"],
		exact: false
	};
	return null;
}
/** Format a per-million-token price cleanly for CNY or USD display. */
function formatPrice(value, currency) {
	if (currency === "USD" && value < .05) return value.toFixed(3);
	return value.toFixed(2);
}
/** Document-relative route addressed by the browser client. */
const PEAK_CONTEXT_STATUS_ROUTE = "/api/peak-context.status".slice(1);
// src/client/locales.ts
/** Localized UI copy for the DeepSeek peak/off-peak & context indicator. */
const NS = "peak-context";
const zh = {
	"currency.code": "CNY",
	"currency.symbol": "¥",
	"currency.unit": "元 / 百万 Token",
	"period.offPeak": "空闲时段",
	"period.offPeakBadge": "5 折",
	"period.peak": "高峰时段",
	"period.peakBadge": "原价",
	"countdown.toPeak": "距高峰还有 {time}",
	"countdown.toOffPeak": "距空闲还有 {time}",
	"countdown.day": "{n} 天",
	"countdown.hour": "{n} 小时",
	"countdown.minute": "{n} 分钟",
	"pricing.title": "当前单价",
	"pricing.cacheHit": "输入（缓存命中）",
	"pricing.cacheMiss": "输入（缓存未命中）",
	"pricing.output": "输出",
	"pricing.estimatedModel": "按 {model} 参考计价",
	"pricing.unknownModel": "暂未收录该模型官方单价",
	"context.title": "上下文窗口",
	"context.usedPercent": "{percent}% 已使用",
	"context.figures": "{used} / {total} Token",
	"context.instructionsAndTools": "指令与工具",
	"context.conversation": "对话",
	"context.remaining": "剩余",
	"context.unavailable": "暂无上下文数据",
	"trigger.ariaOffPeak": "DeepSeek 空闲时段，点击查看价格与上下文",
	"trigger.ariaPeak": "DeepSeek 高峰时段，点击查看价格与上下文",
	"trigger.ariaContext": "点击查看上下文窗口"
};
const en = {
	"currency.code": "USD",
	"currency.symbol": "$",
	"currency.unit": "USD / 1M tokens",
	"period.offPeak": "Off-Peak",
	"period.offPeakBadge": "50% off",
	"period.peak": "Peak",
	"period.peakBadge": "Standard",
	"countdown.toPeak": "Peak in {time}",
	"countdown.toOffPeak": "Off-peak in {time}",
	"countdown.day": "{n}d",
	"countdown.hour": "{n}h",
	"countdown.minute": "{n}m",
	"pricing.title": "Current Pricing",
	"pricing.cacheHit": "Input (Cache Hit)",
	"pricing.cacheMiss": "Input (Cache Miss)",
	"pricing.output": "Output",
	"pricing.estimatedModel": "Reference rate: {model}",
	"pricing.unknownModel": "Official rate unavailable for this model",
	"context.title": "Context Window",
	"context.usedPercent": "{percent}% used",
	"context.figures": "{used} / {total} tokens",
	"context.instructionsAndTools": "Instructions & Tools",
	"context.conversation": "Conversation",
	"context.remaining": "Remaining",
	"context.unavailable": "Context usage unavailable",
	"trigger.ariaOffPeak": "DeepSeek off-peak hours, click for pricing and context",
	"trigger.ariaPeak": "DeepSeek peak hours, click for pricing and context",
	"trigger.ariaContext": "Click to view context window"
};
// src/shared/context-window.ts
/**
* Compute context window usage and proportional breakdown for the popover.
* Combines DSH's `contextPressure` (provider-anchored total) and `contextBreakdown`
* (system + tools vs messages), falling back to the selected model's catalog capacity
* on a blank session before any turn has reported usage.
*/
function computeContextWindowSummary(pressure, breakdown, fallbackContextWindow) {
	const rawWindow = pressure?.contextWindow ?? fallbackContextWindow ?? null;
	if (rawWindow === null || !Number.isFinite(rawWindow) || rawWindow <= 0) return null;
	const contextWindow = Math.round(rawWindow);
	const usedTokens = Math.max(0, Math.round(pressure?.projectedTokens ?? pressure?.pressureTokens ?? 0));
	const percent = Math.min(100, Math.round(usedTokens / contextWindow * 100));
	const remainingTokens = Math.max(0, contextWindow - usedTokens);
	const rawInst = Math.max(0, (breakdown?.systemTokens ?? 0) + (breakdown?.toolsTokens ?? 0));
	const rawTotal = rawInst + Math.max(0, breakdown?.messageTokens ?? 0);
	let instructionsAndToolsTokens = 0;
	let conversationTokens = 0;
	if (usedTokens > 0 && rawTotal > 0) {
		instructionsAndToolsTokens = Math.round(usedTokens * (rawInst / rawTotal));
		conversationTokens = Math.max(0, usedTokens - instructionsAndToolsTokens);
	} else if (usedTokens > 0) conversationTokens = usedTokens;
	const instructionsPct = Math.min(100, instructionsAndToolsTokens / contextWindow * 100);
	const conversationPct = Math.min(Math.max(0, 100 - instructionsPct), conversationTokens / contextWindow * 100);
	return {
		percent,
		usedTokens,
		contextWindow,
		instructionsAndToolsTokens,
		conversationTokens,
		remainingTokens,
		instructionsPct,
		conversationPct
	};
}
/** Format a token count compactly (e.g. `0`, `16.9K`, `26.4K`, `43.3K`, `468.7K`, `512K`, `1M`). */
function formatCompactTokens(value) {
	const safe = Math.max(0, Math.round(value));
	if (safe < 1e3) return String(safe);
	if (safe < 1e6) {
		const k = Math.round(safe / 1e3 * 10) / 10;
		return `${Number.isInteger(k) ? k : k.toFixed(1)}K`;
	}
	const m = Math.round(safe / 1e6 * 10) / 10;
	return `${Number.isInteger(m) ? m : m.toFixed(1)}M`;
}
// src/shared/schedule.ts
const UTC8_OFFSET_MS = 288e5;
const MORNING_PEAK_START_MIN = 540;
const MORNING_PEAK_END_MIN = 720;
const AFTERNOON_PEAK_START_MIN = 840;
const AFTERNOON_PEAK_END_MIN = 1080;
const MAX_FORWARD_DAYS = 31;
function pad2(n) {
	return n < 10 ? `0${n}` : String(n);
}
function formatDate(year, month, day) {
	return `${year}-${pad2(month)}-${pad2(day)}`;
}
/** Extract calendar and clock fields in Beijing Time (UTC+8) independent of host timezone. */
function getBeijingDateParts(epochMs) {
	const shifted = new Date(epochMs + UTC8_OFFSET_MS);
	const year = shifted.getUTCFullYear();
	const month = shifted.getUTCMonth() + 1;
	const day = shifted.getUTCDate();
	return {
		year,
		month,
		day,
		dayOfWeek: shifted.getUTCDay(),
		hour: shifted.getUTCHours(),
		minute: shifted.getUTCMinutes(),
		second: shifted.getUTCSeconds(),
		dateString: formatDate(year, month, day)
	};
}
/** Convert a Beijing calendar date + clock time into UTC epoch milliseconds. */
function beijingEpochMs(year, month, day, hour = 0, minute = 0) {
	return Date.UTC(year, month - 1, day, hour, minute, 0, 0) - UTC8_OFFSET_MS;
}
function addBeijingDays(year, month, day, offsetDays) {
	const dt = new Date(Date.UTC(year, month - 1, day + offsetDays));
	const ny = dt.getUTCFullYear();
	const nm = dt.getUTCMonth() + 1;
	const nd = dt.getUTCDate();
	return {
		year: ny,
		month: nm,
		day: nd,
		dayOfWeek: dt.getUTCDay(),
		dateString: formatDate(ny, nm, nd)
	};
}
function isPeakEligibleDay(dayOfWeek, dateString, holidaySet) {
	if (dayOfWeek === 0 || dayOfWeek === 6) return false;
	return !holidaySet.has(dateString);
}
/**
* Evaluate DeepSeek API peak vs off-peak period at `nowMs`.
*
* Official DeepSeek schedule (Beijing Time, UTC+8):
* - Peak: Mon-Fri (excluding Chinese public holidays) 09:00-12:00 and 14:00-18:00
* - Off-peak: All other hours, all weekends (including调休 workdays), and all Chinese public holidays
*/
function evaluatePeakStatus(nowMs, holidaySet) {
	const bj = getBeijingDateParts(nowMs);
	const isWeekend = bj.dayOfWeek === 0 || bj.dayOfWeek === 6;
	const isHoliday = holidaySet.has(bj.dateString);
	const eligibleToday = !isWeekend && !isHoliday;
	const minuteOfDay = bj.hour * 60 + bj.minute;
	let period = "off-peak";
	let nextPeriod = "peak";
	let nextTransitionMs;
	if (eligibleToday && minuteOfDay >= MORNING_PEAK_START_MIN && minuteOfDay < MORNING_PEAK_END_MIN) {
		period = "peak";
		nextPeriod = "off-peak";
		nextTransitionMs = beijingEpochMs(bj.year, bj.month, bj.day, 12, 0);
	} else if (eligibleToday && minuteOfDay >= AFTERNOON_PEAK_START_MIN && minuteOfDay < AFTERNOON_PEAK_END_MIN) {
		period = "peak";
		nextPeriod = "off-peak";
		nextTransitionMs = beijingEpochMs(bj.year, bj.month, bj.day, 18, 0);
	} else if (eligibleToday && minuteOfDay < MORNING_PEAK_START_MIN) nextTransitionMs = beijingEpochMs(bj.year, bj.month, bj.day, 9, 0);
	else if (eligibleToday && minuteOfDay >= MORNING_PEAK_END_MIN && minuteOfDay < AFTERNOON_PEAK_START_MIN) nextTransitionMs = beijingEpochMs(bj.year, bj.month, bj.day, 14, 0);
	else {
		let foundMs;
		for (let offset = 1; offset <= MAX_FORWARD_DAYS; offset += 1) {
			const next = addBeijingDays(bj.year, bj.month, bj.day, offset);
			if (isPeakEligibleDay(next.dayOfWeek, next.dateString, holidaySet)) {
				foundMs = beijingEpochMs(next.year, next.month, next.day, 9, 0);
				break;
			}
		}
		if (foundMs === void 0) {
			const fallback = addBeijingDays(bj.year, bj.month, bj.day, 32);
			foundMs = beijingEpochMs(fallback.year, fallback.month, fallback.day, 9, 0);
		}
		nextTransitionMs = foundMs;
	}
	const remainingMinutes = Math.max(1, Math.ceil((nextTransitionMs - nowMs) / 6e4));
	return {
		period,
		nextPeriod,
		nextTransitionMs,
		remainingMinutes,
		isWeekend,
		isHoliday,
		beijingDate: bj.dateString
	};
}
/** Split total countdown minutes into days, hours, and remaining minutes. */
function splitCountdownMinutes(totalMinutes) {
	const safe = Math.max(0, Math.floor(totalMinutes));
	return {
		days: Math.floor(safe / 1440),
		hours: Math.floor(safe % 1440 / 60),
		minutes: safe % 60
	};
}
/** Return milliseconds until just after the next wall-clock minute boundary. */
function msUntilNextMinute(nowMs) {
	return 6e4 - nowMs % 6e4 + 50;
}
// src/client/PeakContextIndicator.tsx
/** Minimal colored dot indicator and click-open popover in `conversation.input.right`. */
const VIEWPORT_PADDING = 12;
const TRIGGER_GAP = 8;
const ESTIMATED_PANEL_WIDTH = 296;
const MIN_SPACE_ABOVE = 230;
const RING_RADIUS = 5.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
function formatCountdown(remainingMinutes, t) {
	const { days, hours, minutes } = splitCountdownMinutes(remainingMinutes);
	const parts = [];
	if (days > 0) parts.push(t("countdown.day", { n: days }));
	if (hours > 0) parts.push(t("countdown.hour", { n: hours }));
	if (minutes > 0 || parts.length === 0) parts.push(t("countdown.minute", { n: minutes }));
	return parts.join(" ");
}
function PeakContextIndicator({ useDirectory, usePeakStatus, useProjection, t }) {
	const directory = useDirectory((state) => state);
	const status = usePeakStatus((state) => state);
	const pressure = useProjection("contextPressure");
	const breakdown = useProjection("contextBreakdown");
	const [open, setOpen] = (0, react.useState)(false);
	const [nowMs, setNowMs] = (0, react.useState)(() => Date.now());
	const [coords, setCoords] = (0, react.useState)(null);
	const rootRef = (0, react.useRef)(null);
	const triggerRef = (0, react.useRef)(null);
	const panelRef = (0, react.useRef)(null);
	(0, _deepseek_ai_dsh_client_ui_primitives.useDismissOnOutsidePointer)(rootRef, open, setOpen, panelRef);
	(0, react.useEffect)(() => {
		let timerId;
		const scheduleTick = () => {
			const now = Date.now();
			setNowMs(now);
			timerId = setTimeout(scheduleTick, msUntilNextMinute(now));
		};
		timerId = setTimeout(scheduleTick, msUntilNextMinute(Date.now()));
		return () => {
			if (timerId !== void 0) clearTimeout(timerId);
		};
	}, []);
	(0, react.useEffect)(() => {
		if (!open) return;
		const onKeyDown = (e) => {
			if (e.key === "Escape") setOpen(false);
		};
		document.addEventListener("keydown", onKeyDown);
		return () => {
			document.removeEventListener("keydown", onKeyDown);
		};
	}, [open]);
	const updatePosition = (0, react.useCallback)(() => {
		const trigger = triggerRef.current;
		if (trigger === null || typeof window === "undefined") return;
		const rect = trigger.getBoundingClientRect();
		const panelWidth = Math.min(ESTIMATED_PANEL_WIDTH, window.innerWidth - 24);
		const preferredLeft = rect.right - panelWidth;
		const maxLeft = Math.max(VIEWPORT_PADDING, window.innerWidth - panelWidth - VIEWPORT_PADDING);
		const left = Math.min(Math.max(VIEWPORT_PADDING, preferredLeft), maxLeft);
		const panelHeight = panelRef.current?.offsetHeight ?? MIN_SPACE_ABOVE;
		const spaceAbove = rect.top - VIEWPORT_PADDING;
		if (spaceAbove >= panelHeight + TRIGGER_GAP || spaceAbove >= window.innerHeight - rect.bottom) setCoords({
			left,
			bottom: Math.max(VIEWPORT_PADDING, window.innerHeight - rect.top + TRIGGER_GAP)
		});
		else setCoords({
			left,
			top: Math.min(window.innerHeight - VIEWPORT_PADDING, rect.bottom + TRIGGER_GAP)
		});
	}, []);
	(0, react.useLayoutEffect)(() => {
		if (!open) {
			setCoords(null);
			return;
		}
		updatePosition();
		window.addEventListener("resize", updatePosition);
		window.addEventListener("scroll", updatePosition, true);
		return () => {
			window.removeEventListener("resize", updatePosition);
			window.removeEventListener("scroll", updatePosition, true);
		};
	}, [open, updatePosition]);
	const currentProviderId = directory.current?.provider;
	const currentModelId = directory.current?.model;
	const isDeepSeek = isDeepSeekProvider(currentProviderId, (0, react.useMemo)(() => directory.groups.find((g) => g.id === currentProviderId), [directory.groups, currentProviderId])?.name);
	const holidaySet = (0, react.useMemo)(() => buildHolidaySet(status.holidays.years), [status.holidays.years]);
	const peakEval = (0, react.useMemo)(() => evaluatePeakStatus(nowMs, holidaySet), [nowMs, holidaySet]);
	const currency = t("currency.code") === "USD" ? "USD" : "CNY";
	const currencySymbol = t("currency.symbol");
	const pricingMatch = (0, react.useMemo)(() => isDeepSeek ? resolveModelPricing(status.pricing.catalog, currentModelId) : null, [
		isDeepSeek,
		status.pricing.catalog,
		currentModelId
	]);
	const activeTier = (0, react.useMemo)(() => {
		if (pricingMatch === null) return null;
		const schedule = currency === "USD" ? pricingMatch.entry.usd : pricingMatch.entry.cny;
		return peakEval.period === "peak" ? schedule.peak : schedule.offPeak;
	}, [
		pricingMatch,
		currency,
		peakEval.period
	]);
	const contextSummary = (0, react.useMemo)(() => computeContextWindowSummary(pressure, breakdown, isDeepSeek ? pricingMatch?.entry.contextWindow : void 0), [
		pressure,
		breakdown,
		isDeepSeek,
		pricingMatch
	]);
	const ringClass = !isDeepSeek ? "dsh-pc-ring dsh-pc-ring--neutral" : peakEval.period === "off-peak" ? "dsh-pc-ring dsh-pc-ring--off-peak" : "dsh-pc-ring dsh-pc-ring--peak";
	const ringPercent = contextSummary?.percent ?? 0;
	const ringOffset = RING_CIRCUMFERENCE * (1 - Math.min(100, Math.max(0, ringPercent)) / 100);
	const ariaLabel = !isDeepSeek ? t("trigger.ariaContext") : peakEval.period === "off-peak" ? t("trigger.ariaOffPeak") : t("trigger.ariaPeak");
	const panelStyle = coords === null ? {
		left: VIEWPORT_PADDING,
		bottom: VIEWPORT_PADDING,
		visibility: "hidden"
	} : {
		left: coords.left,
		...coords.top !== void 0 ? { top: coords.top } : {},
		...coords.bottom !== void 0 ? { bottom: coords.bottom } : {}
	};
	const countdownText = formatCountdown(peakEval.remainingMinutes, t);
	const countdownLine = peakEval.nextPeriod === "peak" ? t("countdown.toPeak", { time: countdownText }) : t("countdown.toOffPeak", { time: countdownText });
	return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
		ref: rootRef,
		className: "dsh-pc-root",
		children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("button", {
			ref: triggerRef,
			type: "button",
			className: "dsh-pc-trigger",
			"aria-label": ariaLabel,
			"aria-haspopup": "dialog",
			"aria-expanded": open,
			onClick: () => {
				setNowMs(Date.now());
				setOpen((prev) => !prev);
			},
			children: /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				className: ringClass,
				viewBox: "0 0 16 16",
				"aria-hidden": true,
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
					className: "dsh-pc-ring-track",
					cx: "8",
					cy: "8",
					r: RING_RADIUS
				}), ringPercent > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("circle", {
					className: "dsh-pc-ring-fill",
					cx: "8",
					cy: "8",
					r: RING_RADIUS,
					strokeDasharray: RING_CIRCUMFERENCE,
					strokeDashoffset: ringOffset,
					transform: "rotate(-90 8 8)"
				})]
			})
		}), open && typeof document !== "undefined" && (0, react_dom.createPortal)(/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
			ref: panelRef,
			className: "dsh-pc-panel",
			style: panelStyle,
			role: "dialog",
			"aria-label": ariaLabel,
			children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: "dsh-pc-section",
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "dsh-pc-section-title",
					children: t("context.title")
				}), contextSummary !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dsh-pc-ctx-summary",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dsh-pc-ctx-percent",
							children: t("context.usedPercent", { percent: contextSummary.percent })
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dsh-pc-ctx-figures",
							children: t("context.figures", {
								used: formatCompactTokens(contextSummary.usedTokens),
								total: formatCompactTokens(contextSummary.contextWindow)
							})
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dsh-pc-bar",
						"aria-hidden": true,
						children: [contextSummary.instructionsPct > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "dsh-pc-bar-seg dsh-pc-bar-seg--inst",
							style: { width: `${contextSummary.instructionsPct}%` }
						}), contextSummary.conversationPct > 0 && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
							className: "dsh-pc-bar-seg dsh-pc-bar-seg--conv",
							style: { width: `${contextSummary.conversationPct}%` }
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dl", {
						className: "dsh-pc-rows",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dsh-pc-row",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dt", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dsh-pc-legend-dot dsh-pc-legend-dot--inst",
									"aria-hidden": true
								}), t("context.instructionsAndTools")] }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: formatCompactTokens(contextSummary.instructionsAndToolsTokens) })]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dsh-pc-row",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dt", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dsh-pc-legend-dot dsh-pc-legend-dot--conv",
									"aria-hidden": true
								}), t("context.conversation")] }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: formatCompactTokens(contextSummary.conversationTokens) })]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dsh-pc-row",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dt", { children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dsh-pc-legend-dot dsh-pc-legend-dot--rem",
									"aria-hidden": true
								}), t("context.remaining")] }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: formatCompactTokens(contextSummary.remainingTokens) })]
							})
						]
					})
				] }) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					className: "dsh-pc-empty",
					children: t("context.unavailable")
				})]
			}), isDeepSeek && /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("section", {
				className: "dsh-pc-section",
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dsh-pc-period-head",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("span", {
							className: "dsh-pc-period-status",
							children: [
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: `dsh-pc-status-dot ${peakEval.period === "off-peak" ? "dsh-pc-status-dot--off-peak" : "dsh-pc-status-dot--peak"}`,
									"aria-hidden": true
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: "dsh-pc-period-label",
									children: peakEval.period === "off-peak" ? t("period.offPeak") : t("period.peak")
								}),
								/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
									className: `dsh-pc-badge ${peakEval.period === "off-peak" ? "dsh-pc-badge--off-peak" : "dsh-pc-badge--peak"}`,
									children: peakEval.period === "off-peak" ? t("period.offPeakBadge") : t("period.peakBadge")
								})
							]
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dsh-pc-countdown",
							children: countdownLine
						})]
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
						className: "dsh-pc-pricing-head",
						children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dsh-pc-section-title",
							children: t("pricing.title")
						}), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("span", {
							className: "dsh-pc-unit",
							children: t("currency.unit")
						})]
					}),
					pricingMatch !== null && !pricingMatch.exact && /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dsh-pc-model-note",
						children: t("pricing.estimatedModel", { model: pricingMatch.entry.displayName })
					}),
					activeTier !== null ? /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("dl", {
						className: "dsh-pc-rows",
						children: [
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dsh-pc-row",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("pricing.cacheHit") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: `${currencySymbol}${formatPrice(activeTier.cacheHit, currency)}` })]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dsh-pc-row",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("pricing.cacheMiss") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: `${currencySymbol}${formatPrice(activeTier.cacheMiss, currency)}` })]
							}),
							/* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
								className: "dsh-pc-row",
								children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("dt", { children: t("pricing.output") }), /* @__PURE__ */ (0, react_jsx_runtime.jsx)("dd", { children: `${currencySymbol}${formatPrice(activeTier.output, currency)}` })]
							})
						]
					}) : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
						className: "dsh-pc-empty",
						children: t("pricing.unknownModel")
					})
				]
			})]
		}), document.body)]
	});
}
// src/client/styles.ts
/** Idempotent `<style>` injector using DSH `--dsw-*` design tokens for light/dark themes. */
const STYLE_ELEMENT_ID = "dsh-peak-context-styles";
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
`;
let refCount = 0;
/** Inject shared plugin CSS into `document.head`, returning a ref-counted disposer. */
function mountStyles() {
	if (typeof document === "undefined") return () => void 0;
	refCount += 1;
	if (!document.getElementById(STYLE_ELEMENT_ID)) {
		const style = document.createElement("style");
		style.id = STYLE_ELEMENT_ID;
		style.textContent = CSS_TEXT;
		document.head.appendChild(style);
	}
	let disposed = false;
	return () => {
		if (disposed) return;
		disposed = true;
		refCount = Math.max(0, refCount - 1);
		if (refCount === 0) document.getElementById(STYLE_ELEMENT_ID)?.remove();
	};
}
// src/client/index.ts
const inject = [
	"slots",
	"locale",
	"modelDirectories"
];
function createBuiltinClientStatus() {
	return {
		holidays: {
			years: getBuiltinHolidayYears(),
			source: "builtin",
			updatedAt: null
		},
		pricing: {
			catalog: BUILTIN_PRICING_CATALOG,
			source: "builtin",
			updatedAt: null
		}
	};
}
function isValidStatusPayload(value) {
	if (typeof value !== "object" || value === null) return false;
	const obj = value;
	const holidays = obj["holidays"];
	const pricing = obj["pricing"];
	return typeof holidays === "object" && holidays !== null && typeof holidays["years"] === "object" && holidays["years"] !== null && typeof pricing === "object" && pricing !== null && typeof pricing["catalog"] === "object" && pricing["catalog"] !== null;
}
function apply(ctx) {
	const statusStore = (0, _deepseek_ai_dsh_client_store.createSnapshotStore)(createBuiltinClientStatus());
	const fallbackDirectoryStore = (0, _deepseek_ai_dsh_client_store.createSnapshotStore)({
		current: null,
		routable: null,
		groups: [],
		failures: [],
		status: "idle",
		pending: null,
		error: null
	});
	ctx.effect(() => ctx.locale.register(NS, {
		zh,
		en
	}), "peak-context: locale");
	ctx.effect(() => mountStyles(), "peak-context: styles");
	let disposed = false;
	ctx.effect(() => () => {
		disposed = true;
	}, "peak-context: lifecycle");
	const refreshStatus = () => {
		if (typeof fetch !== "function") return;
		fetch(PEAK_CONTEXT_STATUS_ROUTE, { method: "GET" }).then(async (response) => {
			if (!response.ok || disposed) return;
			const data = await response.json();
			if (!disposed && isValidStatusPayload(data)) statusStore.set(data);
		}).catch(() => {});
	};
	refreshStatus();
	ctx.on("connection/reset", refreshStatus);
	ctx.slots.inject("conversation.input.right", () => ctx.slots.register({
		name: "conversation.input.right",
		id: "peak-context.indicator",
		order: 900,
		locale: NS,
		inject: (sessionId) => {
			let directoryStore = fallbackDirectoryStore;
			try {
				directoryStore = ctx.modelDirectories.directoryFor(sessionId).store;
			} catch {}
			return { hooks: {
				directory: directoryStore,
				peakStatus: statusStore
			} };
		}
	}, PeakContextIndicator));
}
exports.apply = apply;
exports.inject = inject;

return module.exports}});
