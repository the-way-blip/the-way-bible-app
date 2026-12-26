import { SITE, chapterUrl, readerPath, readingLabel } from "./bibleCanon.js";
import { DAILY_PLAN_ID, YEAR_PLAN_ID, getFeaturedPlan } from "./featuredPlans.js";

const FROM_NOTE = "TheWay Bible App";

const ENCOURAGEMENTS = [
  { ref: "Joshua 1:8", text: "This book of the law shall not depart out of thy mouth; but thou shalt meditate therein day and night." },
  { ref: "Psalm 119:105", text: "Thy word is a lamp unto my feet, and a light unto my path." },
  { ref: "Matthew 4:4", text: "Man shall not live by bread alone, but by every word that proceedeth out of the mouth of God." },
  { ref: "Romans 15:4", text: "For whatsoever things were written aforetime were written for our learning, that we through patience and comfort of the scriptures might have hope." },
  { ref: "2 Timothy 3:16-17", text: "All scripture is given by inspiration of God, and is profitable for doctrine, for reproof, for correction, for instruction in righteousness." },
  { ref: "James 1:22", text: "But be ye doers of the word, and not hearers only, deceiving your own selves." },
  { ref: "Psalm 1:2", text: "But his delight is in the law of the LORD; and in his law doth he meditate day and night." },
  { ref: "Isaiah 40:8", text: "The grass withereth, the flower fadeth: but the word of our God shall stand for ever." },
  { ref: "John 8:31-32", text: "If ye continue in my word, then are ye my disciples indeed; And ye shall know the truth, and the truth shall make you free." },
  { ref: "Colossians 3:16", text: "Let the word of Christ dwell in you richly in all wisdom." },
];

export function unsubscribeUrl(token) {
  return `${SITE}/api/reading-plan-unsubscribe?token=${encodeURIComponent(token)}`;
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function encouragementFor(day) {
  return ENCOURAGEMENTS[(Math.max(1, day) - 1) % ENCOURAGEMENTS.length];
}

function chapterLinks(refs) {
  return refs.map((r) => {
    const label = `${r.book} ${r.chapter}`;
    const bible = chapterUrl(r.book, r.chapter);
    const app = `${SITE}${readerPath(r.book, r.chapter)}`;
    return { label, bible, app };
  });
}

function linksHtml(refs) {
  return chapterLinks(refs)
    .map((l) => `<li style="margin:0 0 8px"><a href="${escapeHtml(l.bible)}" style="color:#8a6d2b">${escapeHtml(l.label)}</a> · <a href="${escapeHtml(l.app)}" style="color:#8a6d2b">Open in the app</a></li>`)
    .join("");
}

function linksText(refs) {
  return chapterLinks(refs).map((l) => `- ${l.label}: ${l.bible}`).join("\n");
}

function wrapHtml({ title, intro, day, refs, token, extra }) {
  const verse = encouragementFor(day);
  const unsub = unsubscribeUrl(token);
  return `<!DOCTYPE html>
<html><body style="margin:0;padding:0;background:#faf7f2;color:#5c4033;font-family:Georgia,serif">
  <div style="max-width:560px;margin:0 auto;padding:28px 20px">
    <p style="font-family:Inter,Arial,sans-serif;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:#c9a84c;margin:0 0 12px">${FROM_NOTE}</p>
    <h1 style="font-size:24px;line-height:1.3;margin:0 0 16px">${escapeHtml(title)}</h1>
    <p style="font-size:16px;line-height:1.6;margin:0 0 16px">${escapeHtml(intro)}</p>
    ${extra || ""}
    <p style="font-size:16px;line-height:1.6;margin:0 0 8px"><strong>Today’s reading</strong></p>
    <ul style="padding-left:18px;margin:0 0 20px">${linksHtml(refs)}</ul>
    <blockquote style="margin:0 0 20px;padding:12px 16px;border-left:3px solid #c9a84c;background:#fff">
      <p style="margin:0 0 8px;font-size:16px;line-height:1.6">“${escapeHtml(verse.text)}”</p>
      <p style="margin:0;font-size:13px;color:#806252">${escapeHtml(verse.ref)}</p>
    </blockquote>
    <p style="font-size:14px;line-height:1.6;color:#806252">Read at your own pace. If a day slips, pick up with today’s portion. The point is to keep meeting God in the Word.</p>
    <p style="font-size:12px;line-height:1.5;color:#806252;margin-top:28px">You asked TheWay to send these reading notes. <a href="${escapeHtml(unsub)}" style="color:#806252">Unsubscribe</a> any time.</p>
  </div>
</body></html>`;
}

function wrapText({ title, intro, day, refs, token }) {
  const verse = encouragementFor(day);
  return `${title}

${intro}

Today's reading:
${linksText(refs)}

"${verse.text}"
— ${verse.ref}

Read at your own pace. If a day slips, pick up with today's portion.

Unsubscribe: ${unsubscribeUrl(token)}
`;
}

function planDay(planId, day) {
  const plan = getFeaturedPlan(planId);
  if (!plan) return null;
  const idx = Math.min(plan.duration, Math.max(1, day)) - 1;
  return { plan, day: idx + 1, data: plan.days[idx] };
}

export function welcomeEmail({ planId, token, startDate }) {
  const info = planDay(planId, 1);
  if (!info) throw new Error("Unknown plan");
  const { plan, data } = info;
  const title = planId === YEAR_PLAN_ID
    ? "You’re signed up for Read the Bible in a Year"
    : "You’re signed up for Read Your Bible Every Day";
  const intro = planId === YEAR_PLAN_ID
    ? `Day 1 starts ${startDate || "today"}. Each morning you’ll get the day’s chapters, with Old and New Testament kept together.`
    : `Day 1 starts ${startDate || "today"}. One chapter a day, beginning in John. If you miss a morning, just read the next chapter when you can.`;
  const payload = { title, intro, day: 1, refs: data.refs, token };
  return {
    subject: `${plan.name} — Day 1`,
    html: wrapHtml(payload),
    text: wrapText(payload),
  };
}

export function dailyEmail({ planId, day, token }) {
  const info = planDay(planId, day);
  if (!info) throw new Error("Unknown plan");
  const { plan, data } = info;
  const label = readingLabel(data.refs);
  const title = `${plan.name} · Day ${info.day}`;
  const intro = planId === DAILY_PLAN_ID
    ? `Today’s chapter is ${label}. One chapter is enough. Open it, read slowly, and stop there if that is all the morning holds.`
    : `Today’s portion is ${label}. Take the Old Testament reading and the New Testament reading as one day’s walk through the whole Bible.`;
  const payload = { title, intro, day: info.day, refs: data.refs, token };
  return {
    subject: `${plan.shortName} · Day ${info.day}: ${label}`,
    html: wrapHtml(payload),
    text: wrapText(payload),
  };
}
