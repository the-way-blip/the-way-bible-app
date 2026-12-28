# Reading plan campaign — TheWay Bible App

Two plans, one habit: keep meeting God in the Word.

- **Read the Bible in a Year** — all 66 books, 365 days, Old and New Testament kept together.
- **Read Your Bible Every Day** — one chapter a day, starting in John.

Signup lives on the website and in the iOS app. Daily notes go out by email, with a link for each chapter and a one-click unsubscribe.

Tone: warm, plain, grounded. Write **TheWay** as one word. Quote Scripture without naming the translation.

---

## Emails

These are the live sequence templates in `shared/readingPlanEmails.js`. The welcome note goes out at signup. After that, each subscriber gets the reading for their own current day.

### Welcome — Read the Bible in a Year

**Subject:** Read the Bible in a Year — Day 1

**Body:**

You’re signed up for Read the Bible in a Year.

Day 1 starts today. Each morning you’ll get the day’s chapters, with Old and New Testament kept together.

Today’s reading:
- Genesis 1 — https://thewaybible.app/bible/genesis/1
- Genesis 2 — https://thewaybible.app/bible/genesis/2
- Genesis 3 — https://thewaybible.app/bible/genesis/3
- Matthew 1 — https://thewaybible.app/bible/matthew/1

“This book of the law shall not depart out of thy mouth; but thou shalt meditate therein day and night.”
— Joshua 1:8

Read at your own pace. If a day slips, pick up with today’s portion. The point is to keep meeting God in the Word.

Unsubscribe any time.

### Welcome — Read Your Bible Every Day

**Subject:** Read Your Bible Every Day — Day 1

**Body:**

You’re signed up for Read Your Bible Every Day.

Day 1 starts today. One chapter a day, beginning in John. If you miss a morning, just read the next chapter when you can.

Today’s reading:
- John 1 — https://thewaybible.app/bible/john/1

“Thy word is a lamp unto my feet, and a light unto my path.”
— Psalm 119:105

### Daily note (example, Year plan)

**Subject:** Bible in a Year · Day 12: Genesis 32–34; Matthew 8

Today’s portion is Genesis 32–34; Matthew 8. Take the Old Testament reading and the New Testament reading as one day’s walk through the whole Bible.

Open each chapter on the site or in the app. Mark the day complete when you finish.

### Daily note (example, habit plan)

**Subject:** Every Day · Day 1: John 1

Today’s chapter is John 1. One chapter is enough. Open it, read slowly, and stop there if that is all the morning holds.

---

## Social posts

### Post 1 — Year plan

A year is a long time. A day is not.

Read the Bible in a Year with TheWay: all 66 books, with Old and New Testament readings kept together so the year stays steady.

Start on Day 1 whenever you are ready.
https://thewaybible.app

### Post 2 — Habit plan

You do not need a perfect morning. You need one chapter.

Read Your Bible Every Day starts in John, then Romans, Proverbs, Psalms, and the rest of the New Testament. Miss a day? Read the next chapter when you can. There is no catch-up pile.

### Post 3 — Both

Two ways in:

1. Read the whole Bible in a year.
2. Read one chapter a day until the habit is yours.

Either way, TheWay will send a short note with the day’s reading.

“Thy word is a lamp unto my feet, and a light unto my path.”
— Psalm 119:105

### Post 4 — Invitation

If you have meant to read Scripture and keep putting it off, start small or start wide. Both plans are free in TheWay Bible App, on the web and on iPhone.

---

## Video scripts

### Script A — 45 seconds, Year plan

**On screen:** TheWay home, then the reading-plan banner.

**Voice:**
Most people who try to read the Bible straight through stall somewhere in the long middle. This plan keeps the Old Testament and the New Testament together, so each day has both a root and a face.

Open TheWay. Choose Read the Bible in a Year. Day 1 is Genesis and Matthew. Start today, or start next Tuesday. The plan begins when you begin.

**Close card:** Read the Bible in a Year · thewaybible.app

### Script B — 40 seconds, habit plan

**On screen:** John 1 in the reader, then the plan’s Day 1 card.

**Voice:**
If a year-long plan feels like too much, take one chapter. John first. Then Romans. Then Proverbs, Psalms, and the rest of the New Testament.

One chapter. Mark it done. Come back tomorrow. If tomorrow gets away from you, read the next chapter when you can. The habit is the point.

**Close card:** Read Your Bible Every Day · thewaybible.app

### Script C — 60 seconds, both plans + email

**On screen:** Banner → choose a plan → email field → Day 1 reading.

**Voice:**
TheWay now has two reading plans you can start from the banner on the website or in the iPhone app.

Read the Bible in a Year if you want the whole counsel of Scripture, a few chapters a day.

Read Your Bible Every Day if you want a quieter start: one chapter, no guilt if a morning slips.

Leave your email and we will send the day’s reading with a short word of encouragement. Every note has a link to the chapter, and a link to unsubscribe.

Open the Word. Keep going.

**Close card:** Choose a plan · thewaybible.app

---

## Operator notes

Apply `supabase/migrations/20261226_reading_plan_subscriptions.sql` before turning the cron on.

Required environment variables:

- `CRON_SECRET`
- `VITE_SUPABASE_URL` (or `SUPABASE_URL`)
- `SUPABASE_SERVICE_ROLE_KEY`
- `RESEND_API_KEY`
- `RESEND_FROM_EMAIL` (optional; defaults to `TheWay Bible App <hello@thewaybible.app>`)

The iOS app loads `https://thewaybible.app`, so the banner and plans appear after the website deploy. For a new App Store binary, run `npm run ios:sync` and archive in Xcode as usual.
