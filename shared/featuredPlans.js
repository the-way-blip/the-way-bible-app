import { CANON, flattenBooks, readingLabel, spreadCounts } from "./bibleCanon.js";

export const YEAR_PLAN_ID = "bible-year";
export const DAILY_PLAN_ID = "bible-daily";
export const FEATURED_PLAN_IDS = [YEAR_PLAN_ID, DAILY_PLAN_ID];

const OT_BOOKS = CANON.filter((b) => b.testament === "OT");
const NT_BOOKS = CANON.filter((b) => b.testament === "NT");

function take(list, index, count) {
  return list.slice(index, index + count);
}

function dayFromRefs(otRefs, ntRefs) {
  const readings = [];
  if (otRefs.length) readings.push({ label: "Old Testament", refs: otRefs });
  if (ntRefs.length) readings.push({ label: "New Testament", refs: ntRefs });
  return { refs: [...otRefs, ...ntRefs], readings };
}

/** 365 days: Old Testament and New Testament kept in step so the year stays mixed. */
export function buildYearPlan() {
  const ot = flattenBooks(OT_BOOKS);
  const nt = flattenBooks(NT_BOOKS);
  const otCounts = spreadCounts(ot.length, 365);
  const ntCounts = spreadCounts(nt.length, 365);
  const days = [];
  let oi = 0;
  let ni = 0;
  for (let d = 0; d < 365; d++) {
    const otRefs = take(ot, oi, otCounts[d]);
    const ntRefs = take(nt, ni, ntCounts[d]);
    oi += otCounts[d];
    ni += ntCounts[d];
    days.push(dayFromRefs(otRefs, ntRefs));
  }
  return days;
}

const DAILY_HABIT_ORDER = [
  "John",
  "Romans",
  "Proverbs",
  "Psalms",
  ...NT_BOOKS.map((b) => b.name).filter((name) => name !== "John" && name !== "Romans"),
];

/** One chapter a day: John → Romans → Proverbs → Psalms → rest of the New Testament. */
export function buildDailyHabitPlan() {
  const days = [];
  for (const name of DAILY_HABIT_ORDER) {
    const book = CANON.find((b) => b.name === name);
    for (let c = 1; c <= book.chapters; c++) {
      const refs = [{ book: name, chapter: c }];
      days.push({ refs, readings: [{ refs }], note: readingLabel(refs) });
    }
  }
  return days;
}

let _yearDays;
let _dailyDays;

export function getFeaturedPlan(id) {
  if (id === YEAR_PLAN_ID) {
    _yearDays ??= buildYearPlan();
    return {
      id: YEAR_PLAN_ID,
      name: "Read the Bible in a Year",
      shortName: "Bible in a Year",
      description: "All 66 books in 365 days, with Old and New Testament readings kept together so the year stays steady.",
      duration: 365,
      cover: "📅",
      featured: true,
      days: _yearDays,
    };
  }
  if (id === DAILY_PLAN_ID) {
    _dailyDays ??= buildDailyHabitPlan();
    return {
      id: DAILY_PLAN_ID,
      name: "Read Your Bible Every Day",
      shortName: "Every Day",
      description: "One chapter a day, starting in John. A quiet habit with no catch-up pile if you miss a morning.",
      duration: _dailyDays.length,
      cover: "☀️",
      featured: true,
      habit: true,
      days: _dailyDays,
    };
  }
  return null;
}

export function isFeaturedPlanId(id) {
  return FEATURED_PLAN_IDS.includes(id);
}

export function isValidTimeZone(tz) {
  if (typeof tz !== "string" || !tz || tz.length > 80) return false;
  try {
    Intl.DateTimeFormat("en-US", { timeZone: tz }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function localDateString(timeZone, now = new Date()) {
  const tz = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type) => parts.find((p) => p.type === type)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function utcDayNumber(isoDate) {
  const [y, m, d] = String(isoDate).split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

/** 1-indexed plan day from the subscriber's start date. Day 1 is the start date itself. */
export function planDayFromStart(startDate, timeZone, now = new Date(), duration = 365) {
  const today = localDateString(timeZone, now);
  const day = utcDayNumber(today) - utcDayNumber(startDate) + 1;
  if (!Number.isFinite(day)) return 1;
  return Math.min(duration, Math.max(1, day));
}

export function localHour(timeZone, now = new Date()) {
  const tz = isValidTimeZone(timeZone) ? timeZone : "UTC";
  const hour = new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(now);
  return Number(hour);
}
