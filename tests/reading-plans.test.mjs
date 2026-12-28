// Two featured reading plans, signup payload, and coordinated daily emails.
// Run: node --test tests/reading-plans.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { CANON, TOTAL_CHAPTERS, bookSlug, chapterUrl, readerPath } from "../shared/bibleCanon.js";
import {
  YEAR_PLAN_ID,
  DAILY_PLAN_ID,
  buildYearPlan,
  buildDailyHabitPlan,
  getFeaturedPlan,
  planDayFromStart,
  localDateString,
} from "../shared/featuredPlans.js";
import { parseSignupBody, isValidEmail } from "../api/_readingPlanSignup.js";
import { welcomeEmail, dailyEmail, unsubscribeUrl } from "../shared/readingPlanEmails.js";

const flattenRefs = (days) => days.flatMap((d) => d.refs);
const key = (r) => `${r.book}|${r.chapter}`;

test("canon has 66 books and 1,189 chapters", () => {
  assert.equal(CANON.length, 66);
  assert.equal(CANON.reduce((n, b) => n + b.chapters, 0), 1189);
  assert.equal(TOTAL_CHAPTERS, 1189);
});

test("book slugs match the public /bible/<slug>/<chapter> URLs", () => {
  assert.equal(bookSlug("Genesis"), "genesis");
  assert.equal(bookSlug("1 Samuel"), "1-samuel");
  assert.equal(bookSlug("Song of Solomon"), "song-of-solomon");
  assert.equal(bookSlug("John"), "john");
  assert.equal(chapterUrl("John", 1), "https://thewaybible.app/bible/john/1");
  assert.equal(readerPath("John", 1), "/read/John/1");
});

test("Read the Bible in a Year covers every chapter once across 365 balanced days", () => {
  const days = buildYearPlan();
  assert.equal(days.length, 365);
  const refs = flattenRefs(days);
  assert.equal(refs.length, 1189);
  const seen = new Set(refs.map(key));
  assert.equal(seen.size, 1189);
  for (const book of CANON) {
    for (let c = 1; c <= book.chapters; c++) {
      assert.ok(seen.has(`${book.name}|${c}`), `missing ${book.name} ${c}`);
    }
  }
  const mixedDays = days.filter((d) => {
    const testaments = new Set(d.refs.map((r) => CANON.find((b) => b.name === r.book).testament));
    return testaments.has("OT") && testaments.has("NT");
  });
  assert.ok(mixedDays.length >= 250, `expected most days to pair OT and NT, got ${mixedDays.length}`);
  for (const day of days) {
    assert.ok(day.refs.length >= 2 && day.refs.length <= 5, `unbalanced day with ${day.refs.length} chapters`);
    assert.ok(day.readings?.length >= 1);
  }
  assert.equal(days[0].refs[0].book, "Genesis");
  assert.equal(days[0].refs[0].chapter, 1);
  assert.ok(days[0].refs.some((r) => r.book === "Matthew" && r.chapter === 1));
});

test("Read Your Bible Every Day is one chapter a day, starting in John", () => {
  const days = buildDailyHabitPlan();
  assert.ok(days.length >= 200);
  for (const day of days) {
    assert.equal(day.refs.length, 1);
  }
  assert.deepEqual(days[0].refs[0], { book: "John", chapter: 1 });
  assert.deepEqual(days[20].refs[0], { book: "John", chapter: 21 });
  assert.deepEqual(days[21].refs[0], { book: "Romans", chapter: 1 });
  const booksInOrder = [];
  for (const day of days) {
    const name = day.refs[0].book;
    if (booksInOrder[booksInOrder.length - 1] !== name) booksInOrder.push(name);
  }
  assert.deepEqual(booksInOrder.slice(0, 4), ["John", "Romans", "Proverbs", "Psalms"]);
  assert.ok(booksInOrder.includes("Matthew"));
  assert.ok(booksInOrder.includes("Revelation"));
  const seen = new Set(flattenRefs(days).map(key));
  assert.equal(seen.size, flattenRefs(days).length);
});

test("featured plans expose stable ids and can start on day 1 anytime", () => {
  const year = getFeaturedPlan(YEAR_PLAN_ID);
  const daily = getFeaturedPlan(DAILY_PLAN_ID);
  assert.equal(year.id, "bible-year");
  assert.equal(year.name, "Read the Bible in a Year");
  assert.equal(year.duration, 365);
  assert.equal(daily.id, "bible-daily");
  assert.equal(daily.name, "Read Your Bible Every Day");
  assert.equal(daily.days[0].refs[0].chapter, 1);
  assert.equal(getFeaturedPlan("nope"), null);
});

test("plan day is counted from the subscriber start date in their timezone", () => {
  assert.equal(planDayFromStart("2026-01-01", "UTC", new Date("2026-01-01T12:00:00Z"), 365), 1);
  assert.equal(planDayFromStart("2026-01-01", "UTC", new Date("2026-01-02T00:30:00Z"), 365), 2);
  assert.equal(planDayFromStart("2026-01-01", "America/New_York", new Date("2026-01-02T04:30:00Z"), 365), 1);
  assert.equal(planDayFromStart("2026-01-01", "UTC", new Date("2027-06-01T00:00:00Z"), 365), 365);
  assert.equal(localDateString("Pacific/Auckland", new Date("2026-01-01T12:00:00Z")), "2026-01-02");
});

test("signup payload accepts one or both plans and rejects bad email", () => {
  assert.equal(isValidEmail("reader@example.com"), true);
  assert.equal(isValidEmail("not-an-email"), false);
  const one = parseSignupBody({ email: " Reader@Example.com ", plans: ["bible-year"], timezone: "America/Chicago" });
  assert.equal(one.email, "reader@example.com");
  assert.deepEqual(one.plans, ["bible-year"]);
  assert.equal(one.timezone, "America/Chicago");
  const both = parseSignupBody({ email: "a@b.co", plans: ["bible-daily", "bible-year", "bible-year"] });
  assert.deepEqual(both.plans, ["bible-daily", "bible-year"]);
  assert.equal(parseSignupBody({ email: "bad", plans: ["bible-year"] }), null);
  assert.equal(parseSignupBody({ email: "a@b.co", plans: [] }), null);
  assert.equal(parseSignupBody({ email: "a@b.co", plans: ["john-21"] }), null);
});

test("welcome and daily emails carry day links, TheWay spelling, and unsubscribe", () => {
  const token = "tok_abc";
  const welcome = welcomeEmail({
    email: "reader@example.com",
    planId: YEAR_PLAN_ID,
    token,
    startDate: "2026-03-01",
  });
  assert.match(welcome.subject, /Read the Bible in a Year/);
  assert.match(welcome.html, /TheWay/);
  assert.doesNotMatch(welcome.html, /The Way Bible/);
  assert.doesNotMatch(welcome.html, /\bKJV\b/);
  assert.doesNotMatch(welcome.html, /King James/);
  assert.match(welcome.html, /https:\/\/thewaybible.app\/bible\/genesis\/1/);
  assert.match(welcome.html, /https:\/\/thewaybible.app\/bible\/matthew\/1/);
  assert.match(welcome.html, /\/api\/reading-plan-unsubscribe\?token=tok_abc/);
  assert.match(welcome.text, /unsubscribe/i);

  const daily = dailyEmail({
    email: "reader@example.com",
    planId: DAILY_PLAN_ID,
    day: 1,
    token,
  });
  assert.match(daily.subject, /Day 1/);
  assert.match(daily.html, /https:\/\/thewaybible.app\/bible\/john\/1/);
  assert.match(daily.html, /TheWay/);
  assert.doesNotMatch(daily.html, /\bKJV\b/);
  assert.equal(unsubscribeUrl(token), "https://thewaybible.app/api/reading-plan-unsubscribe?token=tok_abc");

  const yearDay40 = dailyEmail({ planId: YEAR_PLAN_ID, day: 40, token });
  const plan = getFeaturedPlan(YEAR_PLAN_ID);
  const first = plan.days[39].refs[0];
  assert.match(yearDay40.html, new RegExp(`https://thewaybible.app/bible/${bookSlug(first.book)}/${first.chapter}`));
});
