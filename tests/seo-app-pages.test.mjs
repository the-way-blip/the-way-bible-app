import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { appPage } from "../api/_appPages.js";
import { render, isNoindexPath } from "../seo/render.js";
import { removedUrls, isRecrawlSitemap } from "../seo/crawl.js";

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), "utf8");
const load = (f) => (f.endsWith(".json") ? JSON.parse(read(f)) : read(f));
const cfg = JSON.parse(read("vercel.json"));
const INDEXED = ["timeline", "how-to-study-the-bible", "hymns", "poems", "library"];
const words = (html) => html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;

test("indexable app pages have their own title, canonical path and full text, and are in the sitemap", () => {
  const sitemap = render({ kind: "sitemap", file: "pages" }).body;
  const home = read("index.html");
  const titles = new Set();
  for (const page of INDEXED) {
    const m = appPage({ page }, load);
    assert.equal(m.path, `/${page}`);
    assert.ok(!m.noindex, page);
    assert.ok(words(m.content) > 200, `${page} has ${words(m.content)} words`);
    assert.equal((m.content.match(/<h1/g) || []).length, 1, page);
    assert.ok(sitemap.includes(`<loc>https://thewaybible.app/${page}</loc>`), page);
    assert.ok(home.includes(`href="/${page}"`), `homepage links ${page}`);
    assert.ok(cfg.rewrites.some((r) => r.source === `/${page}` && r.destination === `/api/app-page?page=${page}`), page);
    titles.add(m.title);
  }
  assert.equal(titles.size, INDEXED.length);
});

test("the timeline carries every Bible and world event", () => {
  const { content } = appPage({ page: "timeline" }, load);
  const { world, bible } = load("public/data/chrono.json");
  assert.equal((content.match(/<li/g) || []).length, load("public/data/timeline.json").length + bible.length + world.length);
});

test("single hymns and poems render their text but stay out of the index; unknown ones are null", () => {
  const hymn = appPage({ page: "hymns", id: "it-is-well-with-my-soul" }, load);
  assert.equal(hymn.noindex, true);
  assert.match(hymn.content, /When peace, like a river/);
  assert.equal(appPage({ page: "poems", id: "herbert-love-iii" }, load).noindex, true);
  assert.equal(appPage({ page: "hymns", id: "nope" }, load), null);
  assert.equal(appPage({ page: "nope" }, load), null);
});

test("every app route has a rewrite, and nothing else falls through to the app shell", () => {
  const routes = [...read("src/App.jsx").matchAll(/<Route path="\/([a-z-]+)/g)].map((m) => m[1]);
  const first = new Set(cfg.rewrites.flatMap((r) => r.source.match(/^\/:screen\(([^)]+)\)/)?.[1].split("|") ?? [r.source.split("/")[1]]));
  for (const r of new Set(routes)) assert.ok(first.has(r), `/${r} would 404`);
  assert.ok(!cfg.rewrites.some((r) => r.source.includes("(?!")), "no catch-all");
  assert.match(read("public/404.html"), /noindex/);
});

test("isNoindexPath agrees with the robots tag each page sends", () => {
  const robots = (q) => /noindex/.test(render(q).body.match(/<meta name="robots" content="([^"]*)"/)[1]);
  for (const [path, q] of [
    ["/bible/numbers/7/42", { kind: "verse", book: "numbers", chapter: "7", verse: "42" }],
    ["/bible/john/3/16", { kind: "verse", book: "john", chapter: "3", verse: "16" }],
    ["/bible/luke/2/10-11", { kind: "verse", book: "luke", chapter: "2", verse: "10-11" }],
    ["/bible/numbers/7", { kind: "chapter", book: "numbers", chapter: "7" }],
    ["/bible/luke/2", { kind: "chapter", book: "luke", chapter: "2" }],
    ["/strongs/h12", { kind: "strongs", id: "h12" }],
    ["/strongs/g1466", { kind: "strongs", id: "g1466" }],
  ]) assert.equal(isNoindexPath(path), robots(q), path);
  for (const bad of ["/bible/john/99", "/bible/john/3/999", "/bible/nope/1/1", "/strongs/h99999", "/", "/churches/x"]) assert.equal(isNoindexPath(bad), false, bad);
});

test("the recrawl list stays off the sitemap index, routed before the generic sitemap, and ignored by the crawl job", () => {
  assert.doesNotMatch(render({ kind: "sitemap-index" }).body, /\/sitemaps\/recrawl\.xml/);
  const at = (s) => cfg.rewrites.findIndex((r) => r.source === s);
  assert.ok(at("/sitemaps/recrawl.xml") >= 0 && at("/sitemaps/recrawl.xml") < at("/sitemaps/:file"));
  assert.ok(isRecrawlSitemap("https://thewaybible.app/sitemaps/recrawl.xml"));
  const stored = new Map([["a", { url: "a", in_sitemap: true }], ["b", { url: "b", in_sitemap: true }], ["c", { url: "c", in_sitemap: false }]]);
  assert.deepEqual(removedUrls([{ loc: "a" }], stored), ["b"]);
});

test("in-app /read chapter URLs are rewritten to the app-page handler before the SPA shell", () => {
  const at = (s) => cfg.rewrites.findIndex((r) => r.source === s);
  assert.ok(at("/read/:book/:chapter") >= 0 && at("/read/:book/:chapter") < at("/:screen(home|welcome|read|word|memory|journal|progress|onboarding|search|plans|prayers|commentaries|dictionary|devotional|people|library|settings|groups|topics|bookmarks|meditation|reset-password|auth)/:rest*"));
  assert.ok(cfg.headers.some((h) => h.source === "/read/:path*" && h.headers.some((x) => x.key === "X-Robots-Tag" && /noindex/.test(x.value))));
});
