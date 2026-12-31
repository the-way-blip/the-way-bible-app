import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { render } from "../seo/render.js";

const robots = (q) => (render(q).body.match(/<meta name="robots" content="([^"]*)"/) || [])[1];

test("robots.txt is one rule group and still allows the preview image", () => {
  const txt = readFileSync(new URL("../public/robots.txt", import.meta.url), "utf8");
  assert.equal((txt.match(/^User-agent:/gm) || []).length, 1);
  assert.match(txt, /^User-agent: \*$/m);
  assert.match(txt, /^Allow: \/api\/og$/m);
  assert.match(txt, /^Disallow: \/api\/$/m);
  assert.doesNotMatch(txt, /^Disallow: \/read\/?$/m);
  const rules = txt.split("\n").filter((line) => line && !line.startsWith("#"));
  assert.ok(rules.indexOf("Allow: /api/og") < rules.indexOf("Disallow: /api/"));
  assert.match(txt, /^Sitemap: https:\/\/thewaybible\.app\/sitemap\.xml$/m);
  assert.equal((txt.match(/^Sitemap:/gm) || []).length, 1);
});

test("www host redirects permanently to the apex", () => {
  const cfg = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  const www = cfg.redirects.find((r) => r.has?.some((h) => h.value === "www.thewaybible.app"));
  assert.ok(www, "www host redirect is missing");
  assert.equal(www.statusCode, 308);
  assert.equal(www.destination, "https://thewaybible.app/:path*");
});

test("Luke 2 and Luke 2:11 are indexable, self-canonical, and in the sitemap", () => {
  const chapter = render({ kind: "chapter", book: "luke", chapter: "2" });
  assert.equal(chapter.status, 200);
  assert.match(robots({ kind: "chapter", book: "luke", chapter: "2" }), /^index/);
  assert.match(chapter.body, /rel="canonical" href="https:\/\/thewaybible\.app\/bible\/luke\/2"/);
  assert.match(chapter.body, /href="\/bible\/luke\/2\/11"/);

  const verse = render({ kind: "verse", book: "luke", chapter: "2", verse: "11" });
  assert.equal(verse.status, 200);
  assert.match(robots({ kind: "verse", book: "luke", chapter: "2", verse: "11" }), /^index/);
  assert.match(verse.body, /rel="canonical" href="https:\/\/thewaybible\.app\/bible\/luke\/2\/11"/);
  assert.doesNotMatch(verse.body, /noindex/);

  const pages = render({ kind: "sitemap", file: "pages" }).body;
  assert.match(pages, /<loc>https:\/\/thewaybible\.app\/bible\/luke\/2<\/loc>/);
  const verses = render({ kind: "sitemap", file: "verses-luke" }).body;
  assert.match(verses, /<loc>https:\/\/thewaybible\.app\/bible\/luke\/2\/11<\/loc>/);
  assert.match(verses, /<loc>https:\/\/thewaybible\.app\/bible\/luke\/2\/10-11<\/loc>/);
});

test("the Bible index and the homepage link the unknown Luke URLs directly", () => {
  const bible = render({ kind: "bible" }).body;
  for (const href of ["/bible/luke/2", "/bible/luke/2/11", "/bible/luke/2/10-11"]) {
    assert.ok(bible.includes(`href="${href}"`), href);
  }
  const home = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  for (const href of ["/bible/luke/2", "/bible/luke/2/11", "/bible/luke/2/10-11"]) {
    assert.ok(home.includes(`href="${href}"`), href);
  }
});
