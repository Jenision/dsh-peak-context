import { readFileSync } from "node:fs";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
// src/shared/routes.ts
/** Shared HTTP route constants between the Host plugin and Browser client. */
/** Absolute pathname registered on the Host connection router. */
const PEAK_CONTEXT_STATUS_PATH = "/api/peak-context.status";
/** Document-relative route addressed by the browser client. */
const PEAK_CONTEXT_STATUS_ROUTE = PEAK_CONTEXT_STATUS_PATH.slice(1);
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
/**
* Parse and validate a `NateScarlet/holiday-cn` JSON payload.
* Filters strictly to `isOffDay === true` dates in `YYYY-MM-DD` format.
* Returns null if the payload is malformed or contains no valid holiday dates.
*/
function parseHolidayCnPayload(raw) {
	if (typeof raw !== "object" || raw === null) return null;
	const days = raw.days;
	if (!Array.isArray(days)) return null;
	const dates = /* @__PURE__ */ new Set();
	for (const item of days) {
		if (typeof item !== "object" || item === null) continue;
		const entry = item;
		if (entry.isOffDay === true && typeof entry.date === "string" && DATE_RE.test(entry.date)) dates.add(entry.date);
	}
	if (dates.size === 0) return null;
	return Array.from(dates).sort();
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
/** Sanity-check parsed peak and off-peak rate tiers before accepting them over built-in values. */
function validateRateTierPair(peak, offPeak) {
	if ([
		peak.cacheHit,
		peak.cacheMiss,
		peak.output,
		offPeak.cacheHit,
		offPeak.cacheMiss,
		offPeak.output
	].some((n) => !Number.isFinite(n) || n <= 0)) return false;
	if (!(peak.cacheHit < peak.cacheMiss && peak.cacheMiss < peak.output)) return false;
	if (!(offPeak.cacheHit < offPeak.cacheMiss && offPeak.cacheMiss < offPeak.output)) return false;
	if (offPeak.cacheHit > peak.cacheHit || offPeak.cacheMiss > peak.cacheMiss || offPeak.output > peak.output) return false;
	return true;
}
function stripHtmlToText(html) {
	return html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ").replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ").replace(/<\/(tr|p|div|li|h[1-6]|section|article)>/gi, "\n").replace(/<(td|th)\b[^>]*>/gi, " | ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&yen;/gi, "¥").replace(/&#165;/gi, "¥").replace(/&#36;/gi, "$").replace(/[ \t]+/g, " ").replace(/\n{2,}/g, "\n");
}
function extractNumbersForCurrency(text, currency) {
	const re = currency === "CNY" ? /(?:¥\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*元)/g : /\$\s*(\d+(?:\.\d+)?)/g;
	const values = [];
	let match;
	while ((match = re.exec(text)) !== null) {
		const raw = match[1] ?? match[2];
		if (raw === void 0) continue;
		const parsed = Number.parseFloat(raw);
		if (Number.isFinite(parsed) && parsed > 0) values.push(parsed);
	}
	return values;
}
function pairHalfRates(values) {
	if (values.length < 6) return null;
	for (let i = 0; i <= values.length - 6; i += 1) {
		const [a0, a1, b0, b1, c0, c1] = [
			values[i],
			values[i + 1],
			values[i + 2],
			values[i + 3],
			values[i + 4],
			values[i + 5]
		];
		const offPeakFirst = {
			offPeak: {
				cacheHit: a0,
				cacheMiss: b0,
				output: c0
			},
			peak: {
				cacheHit: a1,
				cacheMiss: b1,
				output: c1
			}
		};
		if (validateRateTierPair(offPeakFirst.peak, offPeakFirst.offPeak)) return offPeakFirst;
		const peakFirst = {
			peak: {
				cacheHit: a0,
				cacheMiss: b0,
				output: c0
			},
			offPeak: {
				cacheHit: a1,
				cacheMiss: b1,
				output: c1
			}
		};
		if (validateRateTierPair(peakFirst.peak, peakFirst.offPeak)) return peakFirst;
		const offPeakRowFirst = {
			offPeak: {
				cacheHit: a0,
				cacheMiss: a1,
				output: b0
			},
			peak: {
				cacheHit: b1,
				cacheMiss: c0,
				output: c1
			}
		};
		if (validateRateTierPair(offPeakRowFirst.peak, offPeakRowFirst.offPeak)) return offPeakRowFirst;
	}
	return null;
}
/**
* Best-effort parser for DeepSeek official pricing documentation HTML.
* Returns null if the expected model sections or valid rate pairs cannot be extracted.
*/
function parseDeepSeekPricingHtml(html, currency) {
	if (typeof html !== "string" || html.length === 0) return null;
	const text = stripHtmlToText(html);
	const lower = text.toLowerCase();
	const targets = [{
		id: "deepseek-flash",
		markers: ["deepseek-flash", "deepseek-v4.1-flash"]
	}, {
		id: "deepseek-v4-pro",
		markers: ["deepseek-v4-pro"]
	}];
	const positions = [];
	for (const target of targets) {
		let best = -1;
		for (const marker of target.markers) {
			const idx = lower.indexOf(marker);
			if (idx !== -1 && (best === -1 || idx < best)) best = idx;
		}
		if (best !== -1) positions.push({
			id: target.id,
			index: best
		});
	}
	if (positions.length === 0) return null;
	positions.sort((a, b) => a.index - b.index);
	const result = {};
	for (let i = 0; i < positions.length; i += 1) {
		const cur = positions[i];
		const end = i + 1 < positions.length ? positions[i + 1].index : Math.min(text.length, cur.index + 2500);
		const paired = pairHalfRates(extractNumbersForCurrency(text.slice(cur.index, Math.min(end, cur.index + 2500)), currency));
		if (paired !== null) result[cur.id] = paired;
	}
	return Object.keys(result).length > 0 ? result : null;
}
/** Format a per-million-token price cleanly for CNY or USD display. */
function formatPrice(value, currency) {
	if (currency === "USD" && value < .05) return value.toFixed(3);
	return value.toFixed(2);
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
// src/sync.ts
/** Host-side background sync and disk cache for Chinese public holidays and DeepSeek official pricing. */
const DEFAULT_TTL_MS = 864e5;
const REQUEST_TIMEOUT_MS = 1e4;
const HOLIDAY_CN_URLS = (year) => [`https://fastly.jsdelivr.net/gh/NateScarlet/holiday-cn@master/${year}.json`, `https://raw.githubusercontent.com/NateScarlet/holiday-cn/master/${year}.json`];
const PRICING_DOC_URLS = {
	CNY: "https://api-docs.deepseek.com/zh-cn/quick_start/pricing",
	USD: "https://api-docs.deepseek.com/quick_start/pricing"
};
function getDshHome() {
	return process.env["DSH_HOME"] || join(homedir(), ".dsh");
}
function getCacheFilePath(dshHome = getDshHome()) {
	return join(dshHome, "storages", "peak-context-cache.json");
}
function cloneBuiltinCatalog() {
	const models = {};
	for (const [id, entry] of Object.entries(BUILTIN_PRICING_CATALOG.models)) models[id] = {
		...entry,
		cny: {
			peak: { ...entry.cny.peak },
			offPeak: { ...entry.cny.offPeak }
		},
		usd: {
			peak: { ...entry.usd.peak },
			offPeak: { ...entry.usd.offPeak }
		}
	};
	return {
		models,
		aliases: { ...BUILTIN_PRICING_CATALOG.aliases }
	};
}
function createBuiltinStatusPayload() {
	return {
		holidays: {
			years: getBuiltinHolidayYears(),
			source: "builtin",
			updatedAt: null
		},
		pricing: {
			catalog: cloneBuiltinCatalog(),
			source: "builtin",
			updatedAt: null
		}
	};
}
function isIsoDateString(value) {
	return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}
function isValidRateTier(value) {
	if (typeof value !== "object" || value === null) return false;
	const v = value;
	return typeof v["cacheHit"] === "number" && typeof v["cacheMiss"] === "number" && typeof v["output"] === "number";
}
function isValidTimestamp(value) {
	return typeof value === "string" && Number.isFinite(Date.parse(value));
}
function mergeCatalog(overrides) {
	const cloned = cloneBuiltinCatalog();
	const mutableModels = cloned.models;
	let hasCustom = false;
	if (typeof overrides === "object" && overrides !== null) for (const [id, entry] of Object.entries(overrides)) {
		const target = mutableModels[id];
		if (target === void 0 || typeof entry !== "object" || entry === null) continue;
		let cny = target.cny;
		let usd = target.usd;
		if (entry.cny !== void 0 && isValidRateTier(entry.cny.peak) && isValidRateTier(entry.cny.offPeak) && validateRateTierPair(entry.cny.peak, entry.cny.offPeak)) {
			cny = {
				peak: { ...entry.cny.peak },
				offPeak: { ...entry.cny.offPeak }
			};
			hasCustom = true;
		}
		if (entry.usd !== void 0 && isValidRateTier(entry.usd.peak) && isValidRateTier(entry.usd.offPeak) && validateRateTierPair(entry.usd.peak, entry.usd.offPeak)) {
			usd = {
				peak: { ...entry.usd.peak },
				offPeak: { ...entry.usd.offPeak }
			};
			hasCustom = true;
		}
		mutableModels[id] = {
			...target,
			cny,
			usd
		};
	}
	return {
		catalog: cloned,
		hasCustom
	};
}
function loadDiskCache(cachePath) {
	const base = createBuiltinStatusPayload();
	try {
		const raw = readFileSync(cachePath, "utf8");
		const parsed = JSON.parse(raw);
		if (typeof parsed !== "object" || parsed === null) return base;
		const years = getBuiltinHolidayYears();
		let holidaySource = "builtin";
		let holidayUpdatedAt = null;
		if (parsed.holidays?.years && typeof parsed.holidays.years === "object") {
			for (const [year, dates] of Object.entries(parsed.holidays.years)) {
				if (!/^\d{4}$/.test(year) || !Array.isArray(dates)) continue;
				const validDates = dates.filter(isIsoDateString);
				if (validDates.length > 0) {
					years[year] = validDates;
					holidaySource = "cache";
				}
			}
			if (holidaySource === "cache" && isValidTimestamp(parsed.holidays.updatedAt)) holidayUpdatedAt = parsed.holidays.updatedAt;
		}
		const { catalog, hasCustom } = mergeCatalog(parsed.pricing?.models);
		const pricingSource = hasCustom ? "cache" : "builtin";
		const pricingUpdatedAt = pricingSource === "cache" && isValidTimestamp(parsed.pricing?.updatedAt) ? parsed.pricing.updatedAt : null;
		return {
			holidays: {
				years,
				source: holidaySource,
				updatedAt: holidayUpdatedAt
			},
			pricing: {
				catalog,
				source: pricingSource,
				updatedAt: pricingUpdatedAt
			}
		};
	} catch {
		return base;
	}
}
async function fetchWithTimeout(fetchImpl, url, timeoutMs) {
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), timeoutMs);
	try {
		return await fetchImpl(url, {
			method: "GET",
			signal: controller.signal,
			headers: { "user-agent": "dsh-peak-context/1.0" }
		});
	} finally {
		clearTimeout(timer);
	}
}
async function persistCacheAtomic(cachePath, status) {
	const modelsPayload = {};
	for (const [id, entry] of Object.entries(status.pricing.catalog.models)) modelsPayload[id] = {
		cny: entry.cny,
		usd: entry.usd
	};
	const diskData = {
		holidays: {
			years: status.holidays.years,
			updatedAt: status.holidays.updatedAt
		},
		pricing: {
			models: modelsPayload,
			updatedAt: status.pricing.updatedAt
		}
	};
	await mkdir(dirname(cachePath), { recursive: true });
	const tmpPath = `${cachePath}.${process.pid}.${Date.now()}.tmp`;
	try {
		await writeFile(tmpPath, JSON.stringify(diskData, null, 2), "utf8");
		await rename(tmpPath, cachePath);
	} catch (err) {
		await rm(tmpPath, { force: true }).catch(() => void 0);
		throw err;
	}
}
function createPeakContextDataService(options = {}) {
	const dshHome = options.dshHome ?? getDshHome();
	const fetchImpl = options.fetchImpl ?? fetch;
	const now = options.now ?? (() => Date.now());
	const ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
	const cachePath = getCacheFilePath(dshHome);
	let currentStatus = loadDiskCache(cachePath);
	let inflight = null;
	const isFresh = (updatedAt) => {
		if (updatedAt === null) return false;
		const parsed = Date.parse(updatedAt);
		return Number.isFinite(parsed) && now() - parsed < ttlMs;
	};
	const isStale = () => !isFresh(currentStatus.holidays.updatedAt) || !isFresh(currentStatus.pricing.updatedAt);
	const syncHolidays = async (years) => {
		const bjYear = getBeijingDateParts(now()).year;
		const targetYears = [bjYear, bjYear + 1];
		let updatedAny = false;
		for (const year of targetYears) for (const url of HOLIDAY_CN_URLS(year)) try {
			const response = await fetchWithTimeout(fetchImpl, url, REQUEST_TIMEOUT_MS);
			if (!response.ok) continue;
			const dates = parseHolidayCnPayload(await response.json());
			if (dates !== null) {
				years[String(year)] = dates;
				updatedAny = true;
				break;
			}
		} catch {}
		return updatedAny;
	};
	const syncPricing = async (baseCatalog) => {
		const nextModels = {};
		for (const [id, entry] of Object.entries(baseCatalog.models)) nextModels[id] = {
			...entry,
			cny: {
				peak: { ...entry.cny.peak },
				offPeak: { ...entry.cny.offPeak }
			},
			usd: {
				peak: { ...entry.usd.peak },
				offPeak: { ...entry.usd.offPeak }
			}
		};
		let updated = false;
		for (const currency of ["CNY", "USD"]) try {
			const response = await fetchWithTimeout(fetchImpl, PRICING_DOC_URLS[currency], REQUEST_TIMEOUT_MS);
			if (!response.ok) continue;
			const parsed = parseDeepSeekPricingHtml(await response.text(), currency);
			if (parsed === null) continue;
			for (const [modelId, schedule] of Object.entries(parsed)) {
				if (schedule === void 0) continue;
				const existing = nextModels[modelId];
				if (existing === void 0) continue;
				if (currency === "CNY") nextModels[modelId] = {
					...existing,
					cny: schedule
				};
				else nextModels[modelId] = {
					...existing,
					usd: schedule
				};
				updated = true;
			}
		} catch {}
		return {
			catalog: {
				models: nextModels,
				aliases: { ...baseCatalog.aliases }
			},
			updated
		};
	};
	const refreshIfStale = async () => {
		if (!isStale()) return currentStatus;
		if (inflight !== null) return inflight;
		const operation = (async () => {
			const nextYears = {};
			for (const [y, dates] of Object.entries(currentStatus.holidays.years)) nextYears[y] = [...dates];
			const [holidaysUpdated, pricingResult] = await Promise.all([isFresh(currentStatus.holidays.updatedAt) ? Promise.resolve(false) : syncHolidays(nextYears), isFresh(currentStatus.pricing.updatedAt) ? Promise.resolve({
				catalog: currentStatus.pricing.catalog,
				updated: false
			}) : syncPricing(currentStatus.pricing.catalog)]);
			if (!holidaysUpdated && !pricingResult.updated) return currentStatus;
			const timestamp = new Date(now()).toISOString();
			currentStatus = {
				holidays: holidaysUpdated ? {
					years: nextYears,
					source: "remote",
					updatedAt: timestamp
				} : currentStatus.holidays,
				pricing: pricingResult.updated ? {
					catalog: pricingResult.catalog,
					source: "remote",
					updatedAt: timestamp
				} : currentStatus.pricing
			};
			try {
				await persistCacheAtomic(cachePath, currentStatus);
			} catch {}
			return currentStatus;
		})().finally(() => {
			if (inflight === operation) inflight = null;
		});
		inflight = operation;
		return operation;
	};
	return {
		getStatus: () => currentStatus,
		isStale,
		refreshIfStale
	};
}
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
// src/index.ts
const name = "peak-context";
const inject = ["connection"];
function jsonResponse(body, status = 200) {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			"content-type": "application/json; charset=utf-8",
			"cache-control": "no-store"
		}
	});
}
function apply(ctx) {
	const connection = Reflect.get(ctx, "connection");
	if (!connection?.fetch?.register) return;
	const dataService = createPeakContextDataService();
	dataService.refreshIfStale().catch(() => void 0);
	const disposeRoute = connection.fetch.register({
		path: PEAK_CONTEXT_STATUS_PATH,
		methods: ["GET"],
		fetch: async () => {
			if (dataService.isStale()) dataService.refreshIfStale().catch(() => void 0);
			return jsonResponse(dataService.getStatus(), 200);
		}
	});
	ctx.effect(() => disposeRoute, "peak-context: http route");
}
export { BUILTIN_HOLIDAY_YEARS, BUILTIN_PRICING_CATALOG, PEAK_CONTEXT_STATUS_PATH, PEAK_CONTEXT_STATUS_ROUTE, apply, beijingEpochMs, buildHolidaySet, computeContextWindowSummary, createBuiltinStatusPayload, createPeakContextDataService, evaluatePeakStatus, formatCompactTokens, formatPrice, getBeijingDateParts, getBuiltinHolidayYears, getCacheFilePath, getDshHome, inject, isDeepSeekProvider, msUntilNextMinute, name, parseDeepSeekPricingHtml, parseHolidayCnPayload, resolveModelPricing, splitCountdownMinutes, validateRateTierPair };
