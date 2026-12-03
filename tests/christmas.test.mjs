import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { render } from "../seo/render.js";
import { routeToQuery } from "../seo/dev-server.mjs";
import { christmasCatalog } from "../seo/christmas.js";

const saved = process.env.CHRISTMAS_AS_OF;
const on = (day) => { process.env.CHRISTMAS_AS_OF = day; };
const reset = () => { if (saved == null) delete process.env.CHRISTMAS_AS_OF; else process.env.CHRISTMAS_AS_OF = saved; };

const jsonld = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const types = (html) => jsonld(html)["@graph"].map((n) => n["@type"]);
const meta = (html, name) => (html.match(new RegExp(`<meta name="${name}" content="([^"]*)"`)) || [])[1];
const canon = (html) => (html.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];

function follow(pathname) {
  const q = routeToQuery(pathname.split("#")[0]);
  assert.ok(q, `no route for ${pathname}`);
  let out = render(q);
  if (out.status === 301 || out.status === 302) {
    const next = out.headers.Location;
    assert.ok(next.startsWith("/"), `${pathname} redirected off-site to ${next}`);
    out = render(routeToQuery(next.split("#")[0]));
  }
  return out;
}

describe("christmas section", { concurrency: 1 }, () => {
  test("catalog is the hub, 10 guides, and 20 dated articles", () => {
    const all = christmasCatalog();
    assert.equal(all.filter((d) => d.kind === "hub").length, 1);
    assert.equal(all.filter((d) => d.kind === "page").length, 10);
    const articles = all.filter((d) => d.kind === "article");
    assert.equal(articles.length, 20);
    assert.deepEqual(articles.map((d) => d.publish_date), [
      "2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09",
      "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14",
      "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19",
      "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24",
    ]);
  });

  test("guides and the hub are live before the series starts", () => {
    on("2026-12-03");
    try {
      const hub = render({ kind: "christmas" });
      assert.equal(hub.status, 200);
      assert.match(meta(hub.body, "robots"), /^index/);
      assert.equal(canon(hub.body), "https://thewaybible.app/christmas");
      assert.match(hub.body, /<title>Christmas Bible Verses, Readings and the People of Christmas \| TheWay Bible<\/title>/);
      assert.ok(hub.body.includes("50 Christmas Bible verses"));
      assert.ok(hub.body.includes('href="/christmas/bible-verses"'));
      assert.ok(hub.body.includes('href="/christmas/names-of-jesus-isaiah-9-6"'));
      assert.ok(!hub.body.includes("isaiah-christmas-prophecy"));
      assert.ok(!hub.body.includes("<h2>The People of Christmas"));
      assert.ok(hub.body.includes('href="/#signup"'));
      assert.ok(!hub.body.includes("Dillon"));
      assert.ok(!hub.body.includes("point this at"));
      assert.ok(types(hub.body).includes("CollectionPage"));
      assert.ok(types(hub.body).includes("BreadcrumbList"));

      const verses = render({ kind: "christmas", slug: "bible-verses" });
      assert.equal(verses.status, 200);
      assert.match(verses.body, /<title>50 Christmas Bible Verses \(KJV\): Scripture for Christmas \| TheWay Bible<\/title>/);
      assert.equal(meta(verses.body, "description"), "50 Christmas Bible verses (KJV): the prophecies, the angel's announcement, the birth in Bethlehem, and verses about joy, peace, hope and love.");
      assert.equal(canon(verses.body), "https://thewaybible.app/christmas/bible-verses");
      assert.ok(verses.body.includes('property="og:title"'));
      assert.equal((verses.body.match(/<h1/g) || []).length, 1);
      assert.ok(verses.body.includes('id="promise"'));
      assert.ok(verses.body.includes("Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel."));
      assert.ok(verses.body.includes('href="/bible/isaiah/7/14"'));
      const graph = jsonld(verses.body)["@graph"];
      assert.ok(graph.some((n) => n["@type"] === "FAQPage"));
      const faq = graph.find((n) => n["@type"] === "FAQPage");
      assert.ok(faq.mainEntity.some((q) => q.name === "What is the most famous Christmas Bible verse?"));
      assert.ok(!verses.body.includes('href="/christmas/isaiah-christmas-prophecy"'));

      const hidden = render({ kind: "christmas", slug: "isaiah-christmas-prophecy" });
      assert.equal(hidden.status, 404);
      assert.equal(meta(hidden.body, "robots"), "noindex,follow");
      assert.equal(hidden.headers["X-Robots-Tag"], "noindex");
      assert.match(hidden.headers["Cache-Control"], /s-maxage=\d+/);
      assert.ok(!hidden.body.includes("For unto us a child is born"));
      const when = render({ kind: "christmas", slug: "when-was-jesus-born" }).body;
      assert.equal((when.match(/<h1/g) || []).length, 1);
      assert.ok(when.includes("Quirinius"));
      const names = render({ kind: "christmas", slug: "names-of-jesus-isaiah-9-6" }).body;
      assert.ok(names.includes("God with us"));
      assert.ok(!names.includes('href="/christmas/emmanuel-meaning"'));

      assert.equal(render({ kind: "christmas", slug: "no-such-page" }).status, 404);
      const odd = render({ kind: "christmas", slug: "Bible-Verses" });
      assert.equal(odd.status, 301);
      assert.equal(odd.headers.Location, "/christmas/bible-verses");
    } finally { reset(); }
  });

  test("an article goes live on its Chicago publish date and not before", () => {
    try {
      on("2026-12-04");
      assert.equal(render({ kind: "christmas", slug: "isaiah-christmas-prophecy" }).status, 404);
      on("2026-12-05");
      const isaiah = render({ kind: "christmas", slug: "isaiah-christmas-prophecy" });
      assert.equal(isaiah.status, 200);
      assert.match(meta(isaiah.body, "robots"), /^index/);
      assert.match(isaiah.body, /<title>Isaiah: The Prophet Who Saw Christmas Coming \| TheWay Bible<\/title>/);
      assert.ok(isaiah.body.includes('datetime="2026-12-05"'));
      assert.ok(isaiah.body.includes("For unto us a child is born, unto us a son is given"));
      assert.ok(isaiah.body.includes('href="/bible/isaiah/9/6"'));
      assert.ok(isaiah.body.includes('href="/bible/matthew/1/22-23"'));
      const graph = jsonld(isaiah.body)["@graph"];
      const article = graph.find((n) => n["@type"] === "Article");
      assert.equal(article.datePublished, "2026-12-05");
      assert.equal(article.headline, "Isaiah: The Prophet Who Saw Christmas Coming");
      assert.ok(graph.some((n) => n["@type"] === "BreadcrumbList"));
      assert.ok(!isaiah.body.includes('href="/christmas/micah-bethlehem-prophecy"'));
      const hub = render({ kind: "christmas" }).body;
      assert.ok(hub.includes('href="/christmas/isaiah-christmas-prophecy"'));
      assert.ok(!hub.includes("micah-bethlehem-prophecy"));
      assert.equal(render({ kind: "christmas", slug: "micah-bethlehem-prophecy" }).status, 404);

      on("2026-12-24");
      assert.equal(render({ kind: "christmas", slug: "jesus-why-he-came" }).status, 200);
      const full = render({ kind: "christmas" }).body;
      for (const d of christmasCatalog().filter((d) => d.kind === "article")) {
        assert.ok(full.includes(`href="${d.path}"`), `hub missing ${d.path}`);
      }
    } finally { reset(); }
  });

  test("sitemap includes only pages that are published that day", () => {
    try {
      on("2026-12-03");
      const early = render({ kind: "sitemap", file: "pages" }).body;
      assert.ok(early.includes("<loc>https://thewaybible.app/christmas</loc>"));
      assert.ok(early.includes("<loc>https://thewaybible.app/christmas/bible-verses</loc>"));
      assert.ok(early.includes("<loc>https://thewaybible.app/christmas/when-was-jesus-born</loc>"));
      assert.ok(!early.includes("/christmas/isaiah-christmas-prophecy"));
      assert.ok(early.includes("<loc>https://thewaybible.app/bible</loc>"));
      on("2026-12-05");
      const day = render({ kind: "sitemap", file: "pages" }).body;
      assert.ok(day.includes("<loc>https://thewaybible.app/christmas/isaiah-christmas-prophecy</loc>"));
      assert.ok(day.includes("<lastmod>2026-12-05</lastmod>"));
      assert.ok(!day.includes("/christmas/micah-bethlehem-prophecy"));
      on("2026-12-24");
      const done = render({ kind: "sitemap", file: "pages" }).body;
      for (const d of christmasCatalog()) assert.ok(done.includes(`<loc>https://thewaybible.app${d.path}</loc>`), d.path);
    } finally { reset(); }
  });

  test("existing Christmas topic and the named verse pages link in", () => {
    on("2026-12-03");
    try {
      const topic = render({ kind: "topic", topic: "christmas" });
      assert.equal(topic.status, 200);
      assert.ok(topic.body.includes('href="/christmas"'));
      assert.ok(topic.body.includes('href="/christmas/bible-verses"'));
      assert.ok(topic.body.includes("Luke 2:10-11"));
      assert.ok(topic.body.includes("For unto you is born this day"));

      const birth = render({ kind: "topic", topic: "birth-of-jesus" });
      assert.equal(birth.status, 301);
      assert.equal(birth.headers.Location, "/christmas/bible-verses-about-the-birth-of-jesus");
      const eve = render({ kind: "topic", topic: "christmas-eve" });
      assert.equal(eve.status, 301);
      assert.equal(eve.headers.Location, "/christmas/christmas-eve-bible-reading");
      const nativity = render({ kind: "topic", topic: "the-nativity" });
      assert.equal(nativity.status, 301);
      assert.equal(nativity.headers.Location, "/christmas/the-christmas-story");
      const xmas = render({ kind: "topic", topic: "xmas" });
      assert.equal(xmas.status, 301);
      assert.equal(xmas.headers.Location, "/verses-about/christmas");

      const isaiah = render({ kind: "verse", book: "isaiah", chapter: "9", verse: "6" });
      assert.equal(isaiah.status, 200);
      assert.ok(isaiah.body.includes('href="/christmas/names-of-jesus-isaiah-9-6"'));
      const virgin = render({ kind: "verse", book: "isaiah", chapter: "7", verse: "14" });
      assert.ok(virgin.body.includes('href="/christmas/prophecies-about-jesus-birth"'));
      const micah = render({ kind: "verse", book: "micah", chapter: "5", verse: "2" });
      assert.ok(micah.body.includes('href="/christmas/prophecies-about-jesus-birth"'));
      const luke = render({ kind: "chapter", book: "luke", chapter: "2" });
      assert.equal(luke.status, 200);
      assert.ok(luke.body.includes('href="/christmas/the-christmas-story"'));
      const glory = render({ kind: "verse", book: "luke", chapter: "2", verse: "14" });
      assert.ok(glory.body.includes('href="/christmas/the-christmas-story"'));
      assert.ok(!glory.body.includes("/christmas/the-angels-heavenly-host"));
      const word = render({ kind: "verse", book: "john", chapter: "1", verse: "14" });
      assert.ok(word.body.includes('href="/christmas/bible-verses"'));

      on("2026-12-23");
      const wordLater = render({ kind: "verse", book: "john", chapter: "1", verse: "14" });
      assert.ok(wordLater.body.includes('href="/christmas/the-word-became-flesh"'));
      const gloryLater = render({ kind: "verse", book: "luke", chapter: "2", verse: "14" });
      assert.ok(gloryLater.body.includes('href="/christmas/the-angels-heavenly-host"'));

      assert.equal(render({ kind: "verse", book: "john", chapter: "3", verse: "16" }).status, 200);
      assert.equal(render({ kind: "book", book: "luke" }).status, 200);
    } finally { reset(); }
  });

  test("every scripture and on-site link in the section resolves", () => {
    on("2026-12-24");
    try {
      const hrefs = new Set();
      for (const d of christmasCatalog()) {
        const slug = d.path === "/christmas" ? undefined : d.path.slice("/christmas/".length);
        const html = render({ kind: "christmas", slug }).body;
        for (const m of html.matchAll(/href="(\/(?:bible|verses-about|christmas)\/[^"#]*)/g)) hrefs.add(m[1]);
        for (const m of html.matchAll(/href="(\/(?:bible|verses-about|christmas))"/g)) hrefs.add(m[1]);
      }
      assert.ok(hrefs.size > 50, `only ${hrefs.size} links`);
      const bad = [];
      for (const href of hrefs) {
        const out = follow(href);
        if (out.status !== 200) bad.push(`${href} -> ${out.status}`);
      }
      assert.deepEqual(bad, []);
    } finally { reset(); }
  });

  test("meta descriptions are the drafted text", () => {
    on("2026-12-24");
    try {
      const unescape = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
      for (const d of christmasCatalog()) {
        const slug = d.path === "/christmas" ? undefined : d.path.slice("/christmas/".length);
        assert.equal(unescape(meta(render({ kind: "christmas", slug }).body, "description")), d.description, d.path);
      }
    } finally { reset(); }
  });

  test("dev server routes the section", () => {
    assert.deepEqual(routeToQuery("/christmas"), { kind: "christmas" });
    assert.deepEqual(routeToQuery("/christmas/bible-verses"), { kind: "christmas", slug: "bible-verses" });
    assert.deepEqual(routeToQuery("/christmas/"), { kind: "christmas" });
    assert.equal(routeToQuery("/bible/john/3/16").kind, "verse");
  });
});
