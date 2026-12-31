import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { render, books, parseRef } from "../seo/render.js";
import { TOPIC_ESSAYS, ESSAY_BYLINE } from "../seo/topic-essays.js";

const robots = (q) => (render(q).body.match(/<meta name="robots" content="([^"]*)"/) || [])[1];
const words = (s) => s.split(/\s+/).filter(Boolean).length;

const ESSAY_SLUGS = [
  "el-roi", "jehovah-nissi", "god-most-high", "jehovah-sabaoth", "el-shaddai",
  "king-of-kings", "spiritual-dryness", "jehovah-rohi", "jehovah-shalom",
  "surgery", "i-am", "jonah-and-the-whale",
];

test("every chapter page is indexable, including thin chapters, and listed in the sitemap", () => {
  assert.equal(render({ kind: "chapter", book: "luke", chapter: "2" }).status, 200);
  assert.match(robots({ kind: "chapter", book: "luke", chapter: "2" }), /^index/);
  assert.match(robots({ kind: "chapter", book: "psalms", chapter: "23" }), /^index/);
  assert.equal(render({ kind: "chapter", book: "numbers", chapter: "7" }).status, 200);
  assert.match(robots({ kind: "chapter", book: "genesis", chapter: "1" }), /^index/);
  assert.match(robots({ kind: "chapter", book: "ephesians", chapter: "1" }), /^index/);
  assert.match(robots({ kind: "chapter", book: "numbers", chapter: "7" }), /^index/);
  assert.match(robots({ kind: "verse", book: "luke", chapter: "2", verse: "10-11" }), /^index/);
  assert.match(robots({ kind: "verse", book: "john", chapter: "3", verse: "16" }), /^index/);
  assert.match(robots({ kind: "verse", book: "psalms", chapter: "23", verse: "1" }), /^index/);
  const pages = render({ kind: "sitemap", file: "pages" }).body;
  assert.match(pages, /<loc>https:\/\/thewaybible\.app\/bible\/luke\/2<\/loc>/);
  assert.match(pages, /<loc>https:\/\/thewaybible\.app\/bible\/psalms\/23<\/loc>/);
  assert.match(pages, /<loc>https:\/\/thewaybible\.app\/bible\/genesis\/1<\/loc>/);
  assert.match(pages, /<loc>https:\/\/thewaybible\.app\/bible\/ephesians\/1<\/loc>/);
  assert.match(pages, /<loc>https:\/\/thewaybible\.app\/bible\/numbers\/7<\/loc>/);
  const chapterLocs = [...pages.matchAll(/<loc>https:\/\/thewaybible\.app\/bible\/[^<]+<\/loc>/g)]
    .map((m) => m[0])
    .filter((loc) => /\/bible\/[^/]+\/\d+<\/loc>$/.test(loc));
  const chapterCount = books().reduce((n, b) => n + b.chapters.length, 0);
  assert.equal(chapterLocs.length, chapterCount);
});

test("the indexable set stays well below the old 47,000-URL flood", () => {
  const pages = render({ kind: "sitemap", file: "pages" }).body;
  const pageCount = (pages.match(/<loc>/g) || []).length;
  const strongs = ["strongs-hebrew", "strongs-greek"].reduce((n, file) => n + ((render({ kind: "sitemap", file }).body.match(/<loc>/g) || []).length), 0);
  let verses = 0;
  for (const b of books()) verses += (render({ kind: "sitemap", file: `verses-${b.slug}` }).body.match(/<loc>/g) || []).length;
  const total = pageCount + strongs + verses;
  assert.ok(total >= 5500 && total <= 7000, `indexable URLs ${total} (pages ${pageCount}, strongs ${strongs}, verses ${verses})`);
  assert.ok(strongs < 400, `strongs ${strongs} should be the demand set, not the 20-use set`);
  assert.ok(pageCount > 1800 && pageCount < 2200, `pages ${pageCount} should include every chapter`);
});

test("the twelve clicked topic pages carry a 300–500 word essay and a byline", () => {
  for (const slug of ESSAY_SLUGS) {
    const essay = TOPIC_ESSAYS[slug];
    assert.ok(essay, slug);
    const text = essay.paragraphs.join(" ");
    const n = words(text);
    assert.ok(n >= 300 && n <= 500, `${slug} is ${n} words`);
    const body = render({ kind: "topic", topic: slug }).body;
    assert.equal(render({ kind: "topic", topic: slug }).status, 200);
    assert.match(body, new RegExp(essay.heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.match(body, new RegExp(ESSAY_BYLINE));
    assert.match(robots({ kind: "topic", topic: slug }), /^index/);
  }
});

test("essay quotations are the King James text", () => {
  const quotes = [];
  for (const essay of Object.values(TOPIC_ESSAYS)) {
    for (const p of essay.paragraphs) {
      for (const q of p.matchAll(/"([^"]+)"/g)) quotes.push(q[1]);
    }
  }
  assert.ok(quotes.length > 20);
  const kj = books().flatMap((b) => b.chapters.flat().map((v) => v.toLowerCase().replace(/[’‘]/g, "'")));
  const norm = (s) => s.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().replace(/^[\s,;:.]+|[\s,;:.]+$/g, "");
  for (const q of quotes) {
    for (const part of q.split(/\.{3}|…/).map(norm).filter(Boolean)) {
      assert.ok(kj.some((verse) => verse.includes(part)), `not in the KJV: ${part}`);
    }
  }
});

test("/about is a real page with Organization data, not the app shell", () => {
  const page = render({ kind: "about" });
  assert.equal(page.status, 200);
  assert.match(page.body, /rel="canonical" href="https:\/\/thewaybible\.app\/about"/);
  assert.match(page.body, /Big Rapids/);
  assert.match(page.body, /King James Version, unchanged/);
  assert.match(page.body, /"@type":"Organization"/);
  assert.match(page.body, /hello@thewaybible\.app/);
  assert.doesNotMatch(page.body, /id="root"/);
  assert.match(robots({ kind: "about" }), /^index/);
  const pages = render({ kind: "sitemap", file: "pages" }).body;
  assert.match(pages, /<loc>https:\/\/thewaybible\.app\/about<\/loc>/);
});

test("nativity pages link to the live Christmas section", () => {
  assert.equal(existsSync(new URL("../seo/christmas.js", import.meta.url)), true);
  assert.match(render({ kind: "verse", book: "luke", chapter: "2", verse: "11" }).body, /href="\/christmas\/the-christmas-story"/);
  assert.match(render({ kind: "chapter", book: "matthew", chapter: "2" }).body, /href="\/christmas\/the-christmas-story"/);
  assert.match(render({ kind: "verse", book: "isaiah", chapter: "9", verse: "6" }).body, /href="\/christmas\/names-of-jesus-isaiah-9-6"/);
  assert.match(render({ kind: "topic", topic: "emmanuel" }).body, /href="\/christmas\/names-of-jesus-isaiah-9-6"/);
  assert.match(render({ kind: "topic", topic: "prince-of-peace" }).body, /href="\/christmas\/names-of-jesus-isaiah-9-6"/);
  assert.match(render({ kind: "topic", topic: "the-word" }).body, /href="\/christmas\/bible-verses"/);
  assert.ok(parseRef("Luke 2:11"));
});
