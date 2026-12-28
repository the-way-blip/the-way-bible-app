import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { render } from "../seo/render.js";
import { routeToQuery } from "../seo/dev-server.mjs";
import { articlesCatalog } from "../seo/articles.js";

const saved = process.env.ARTICLES_AS_OF;
const on = (day) => { process.env.ARTICLES_AS_OF = day; };
const reset = () => { if (saved == null) delete process.env.ARTICLES_AS_OF; else process.env.ARTICLES_AS_OF = saved; };

const jsonld = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const types = (html) => jsonld(html)["@graph"].map((n) => n["@type"]);
const meta = (html, name) => (html.match(new RegExp(`<meta name="${name}" content="([^"]*)"`)) || [])[1];
const prop = (html, name) => (html.match(new RegExp(`<meta property="${name}" content="([^"]*)"`)) || [])[1];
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

describe("articles section", { concurrency: 1 }, () => {
  test("catalog is the dated articles, without a draft flag", () => {
    const all = articlesCatalog();
    assert.deepEqual(all.map((d) => d.slug), [
      "bible-fame-fortune-eternity",
      "bible-grace-not-what-we-deserve",
      "bible-new-year-fresh-start",
      "bible-wealth-and-eternity",
    ]);
    assert.deepEqual(all.map((d) => d.publish_date), ["2026-12-03", "2026-12-28", "2026-12-28", "2026-12-03"]);
    assert.equal(all.find((d) => d.slug === "bible-wealth-and-eternity").h1, "What the Bible Says About Wealth and Eternity");
    assert.equal(all.find((d) => d.slug === "bible-fame-fortune-eternity").h1, "The Bible on Fame, Fortune, and Eternity");
    assert.equal(all.find((d) => d.slug === "bible-grace-not-what-we-deserve").h1, "Deserve's Got Nothing to Do With It: What the Bible Says About Grace");
    assert.equal(all.find((d) => d.slug === "bible-new-year-fresh-start").h1, "New Every Morning: What the Bible Says About a Fresh Start in the New Year");
    for (const name of [
      "bible-wealth-and-eternity.md",
      "bible-fame-fortune-eternity.md",
      "bible-grace-not-what-we-deserve.md",
      "bible-new-year-fresh-start.md",
    ]) {
      const raw = fs.readFileSync(new URL(`../seo/content/articles/${name}`, import.meta.url), "utf8");
      assert.equal(raw.includes("status:"), false, name);
      assert.equal(raw.includes("DRAFT"), false, name);
      assert.equal(raw.includes("seo_title:"), false, name);
      assert.equal(raw.includes("news_hook:"), false, name);
    }
  });

  test("future articles stay hidden, then go live on their Chicago date", () => {
    try {
      on("2026-12-02");
      const earlyIndex = render({ kind: "articles" });
      assert.equal(earlyIndex.status, 200);
      assert.match(meta(earlyIndex.body, "robots"), /^index/);
      assert.equal(canon(earlyIndex.body), "https://thewaybible.app/articles");
      assert.ok(!earlyIndex.body.includes("bible-wealth-and-eternity"));
      assert.ok(!earlyIndex.body.includes("Warren Buffett"));
      assert.ok(earlyIndex.body.includes("New articles are posted here"));
      assert.ok(types(earlyIndex.body).includes("CollectionPage"));
      assert.ok(types(earlyIndex.body).includes("BreadcrumbList"));
      assert.ok(earlyIndex.body.includes('href="/articles"'));

      const hidden = render({ kind: "articles", slug: "bible-wealth-and-eternity" });
      assert.equal(hidden.status, 404);
      assert.equal(meta(hidden.body, "robots"), "noindex,follow");
      assert.equal(hidden.headers["X-Robots-Tag"], "noindex");
      assert.match(hidden.headers["Cache-Control"], /s-maxage=\d+/);
      assert.ok(!hidden.body.includes("Warren Buffett"));
      assert.ok(!hidden.body.includes("What the Bible Says About Wealth and Eternity"));
      assert.equal(render({ kind: "articles", slug: "bible-fame-fortune-eternity" }).status, 404);

      const earlyMap = render({ kind: "sitemap", file: "pages" }).body;
      assert.ok(earlyMap.includes("<loc>https://thewaybible.app/articles</loc>"));
      assert.ok(!earlyMap.includes("/articles/bible-wealth-and-eternity"));
      assert.ok(!earlyMap.includes("/articles/bible-fame-fortune-eternity"));
      assert.ok(earlyMap.includes("<loc>https://thewaybible.app/bible</loc>"));
      assert.ok(earlyMap.includes("<loc>https://thewaybible.app/christmas</loc>"));

      const verse = render({ kind: "verse", book: "matthew", chapter: "6", verse: "19-21" });
      assert.equal(verse.status, 200);
      assert.ok(!verse.body.includes("/articles/bible-wealth-and-eternity"));
      const topic = render({ kind: "topic", topic: "money-and-finances" });
      assert.ok(!topic.body.includes("/articles/bible-wealth-and-eternity"));

      on("2026-12-03");
      const index = render({ kind: "articles" });
      assert.equal(index.status, 200);
      const wealthAt = index.body.indexOf('href="/articles/bible-wealth-and-eternity"');
      const fameAt = index.body.indexOf('href="/articles/bible-fame-fortune-eternity"');
      assert.ok(wealthAt !== -1 && fameAt !== -1 && wealthAt < fameAt);
      assert.ok(index.body.includes('datetime="2026-12-03"'));
      assert.ok(index.body.includes("What the Bible Says About Wealth and Eternity"));
      assert.ok(index.body.includes("The Bible on Fame, Fortune, and Eternity"));

      const wealth = render({ kind: "articles", slug: "bible-wealth-and-eternity" });
      assert.equal(wealth.status, 200);
      assert.match(meta(wealth.body, "robots"), /^index/);
      assert.match(wealth.body, /<title>What the Bible Says About Wealth and Eternity \| TheWay Bible<\/title>/);
      assert.equal(canon(wealth.body), "https://thewaybible.app/articles/bible-wealth-and-eternity");
      assert.equal(prop(wealth.body, "og:title"), "What the Bible Says About Wealth and Eternity | TheWay Bible");
      assert.equal(prop(wealth.body, "og:url"), "https://thewaybible.app/articles/bible-wealth-and-eternity");
      assert.ok(prop(wealth.body, "og:description").includes("Warren Buffett died at 96"));
      assert.equal((wealth.body.match(/<h1/g) || []).length, 1);
      assert.ok(wealth.body.includes('datetime="2026-12-03"'));
      assert.ok(wealth.body.includes("Be not thou afraid when one is made rich"));
      assert.ok(wealth.body.includes('href="/bible/psalms/49/16-17"'));
      assert.ok(wealth.body.includes('href="/bible/matthew/6/19-21"'));
      assert.ok(wealth.body.includes("<ol>"));
      assert.ok(wealth.body.includes('href="/articles">Articles</a>'));
      const graph = jsonld(wealth.body)["@graph"];
      const article = graph.find((n) => n["@type"] === "Article");
      assert.equal(article.headline, "What the Bible Says About Wealth and Eternity");
      assert.equal(article.datePublished, "2026-12-03");
      assert.equal(article.url, "https://thewaybible.app/articles/bible-wealth-and-eternity");
      const crumbs = graph.find((n) => n["@type"] === "BreadcrumbList");
      assert.deepEqual(crumbs.itemListElement.map((n) => n.name), ["Home", "Articles", "What the Bible Says About Wealth and Eternity"]);
      assert.ok(!wealth.body.includes("status:"));
      assert.ok(!wealth.body.includes("DRAFT"));

      const fame = render({ kind: "articles", slug: "bible-fame-fortune-eternity" });
      assert.equal(fame.status, 200);
      assert.match(fame.body, /<title>The Bible on Fame, Fortune, and Eternity \| TheWay Bible<\/title>/);
      assert.equal(canon(fame.body), "https://thewaybible.app/articles/bible-fame-fortune-eternity");
      assert.ok(fame.body.includes("For what shall it profit a man, if he shall gain the whole world"));
      assert.ok(fame.body.includes("<em>The Muppet Christmas Carol</em>"));
      assert.ok(fame.body.includes('href="/bible/mark/8/36-37"'));
      const fameLd = jsonld(fame.body)["@graph"].find((n) => n["@type"] === "Article");
      assert.equal(fameLd.datePublished, "2026-12-03");
      assert.equal(fameLd.headline, "The Bible on Fame, Fortune, and Eternity");

      const day = render({ kind: "sitemap", file: "pages" }).body;
      assert.ok(day.includes("<loc>https://thewaybible.app/articles</loc>"));
      assert.ok(day.includes("<loc>https://thewaybible.app/articles/bible-wealth-and-eternity</loc>"));
      assert.ok(day.includes("<loc>https://thewaybible.app/articles/bible-fame-fortune-eternity</loc>"));
      assert.ok(day.includes("<lastmod>2026-12-03</lastmod>"));

      on("2026-12-04");
      assert.equal(render({ kind: "articles", slug: "bible-wealth-and-eternity" }).status, 200);
      assert.equal(render({ kind: "articles", slug: "no-such-page" }).status, 404);
      const odd = render({ kind: "articles", slug: "Bible-Wealth-And-Eternity" });
      assert.equal(odd.status, 301);
      assert.equal(odd.headers.Location, "/articles/bible-wealth-and-eternity");
      assert.equal(render({ kind: "articles", slug: "bible-grace-not-what-we-deserve" }).status, 404);
      assert.equal(render({ kind: "articles", slug: "bible-new-year-fresh-start" }).status, 404);
      const stillEarly = render({ kind: "articles" }).body;
      assert.ok(!stillEarly.includes("bible-grace-not-what-we-deserve"));
      assert.ok(!stillEarly.includes("bible-new-year-fresh-start"));
      const stillEarlyMap = render({ kind: "sitemap", file: "pages" }).body;
      assert.ok(!stillEarlyMap.includes("/articles/bible-grace-not-what-we-deserve"));
      assert.ok(!stillEarlyMap.includes("/articles/bible-new-year-fresh-start"));

      on("2026-12-28");
      const liveIndex = render({ kind: "articles" });
      assert.equal(liveIndex.status, 200);
      const newYearAt = liveIndex.body.indexOf('href="/articles/bible-new-year-fresh-start"');
      const graceAt = liveIndex.body.indexOf('href="/articles/bible-grace-not-what-we-deserve"');
      const wealthLiveAt = liveIndex.body.indexOf('href="/articles/bible-wealth-and-eternity"');
      const fameLiveAt = liveIndex.body.indexOf('href="/articles/bible-fame-fortune-eternity"');
      assert.ok(newYearAt !== -1 && graceAt !== -1 && wealthLiveAt !== -1 && fameLiveAt !== -1);
      assert.ok(newYearAt < graceAt && graceAt < wealthLiveAt && wealthLiveAt < fameLiveAt);
      assert.ok(liveIndex.body.includes("Deserve's Got Nothing to Do With It: What the Bible Says About Grace"));
      assert.ok(liveIndex.body.includes("New Every Morning: What the Bible Says About a Fresh Start in the New Year"));
      assert.ok(liveIndex.body.includes('datetime="2026-12-28"'));

      const grace = render({ kind: "articles", slug: "bible-grace-not-what-we-deserve" });
      assert.equal(grace.status, 200);
      assert.match(meta(grace.body, "robots"), /^index/);
      assert.match(grace.body, /<title>Deserve's Got Nothing to Do With It: What the Bible Says About Grace \| TheWay Bible<\/title>/);
      assert.equal(meta(grace.body, "description"), "Clint Eastwood's Unforgiven asked what we deserve. The Bible answers with grace. Verses from Romans, Ephesians, Psalm 103, and Luke 23 on undeserved mercy.");
      assert.equal(canon(grace.body), "https://thewaybible.app/articles/bible-grace-not-what-we-deserve");
      assert.equal(prop(grace.body, "og:url"), "https://thewaybible.app/articles/bible-grace-not-what-we-deserve");
      assert.equal((grace.body.match(/<h1/g) || []).length, 1);
      assert.ok(grace.body.includes('datetime="2026-12-28"'));
      assert.ok(grace.body.includes("For all have sinned, and come short of the glory of God"));
      assert.ok(grace.body.includes('href="/bible/romans/3/23"'));
      assert.ok(grace.body.includes('href="/bible/luke/23/40-43"'));
      assert.ok(grace.body.includes("<em>Unforgiven</em>"));
      const graceLd = jsonld(grace.body)["@graph"].find((n) => n["@type"] === "Article");
      assert.equal(graceLd.headline, "Deserve's Got Nothing to Do With It: What the Bible Says About Grace");
      assert.equal(graceLd.datePublished, "2026-12-28");
      assert.equal(graceLd.url, "https://thewaybible.app/articles/bible-grace-not-what-we-deserve");
      assert.ok(!grace.body.includes("status:"));
      assert.ok(!grace.body.includes("DRAFT"));

      const fresh = render({ kind: "articles", slug: "bible-new-year-fresh-start" });
      assert.equal(fresh.status, 200);
      assert.match(meta(fresh.body, "robots"), /^index/);
      assert.match(fresh.body, /<title>New Every Morning: What the Bible Says About a Fresh Start in the New Year \| TheWay Bible<\/title>/);
      assert.equal(canon(fresh.body), "https://thewaybible.app/articles/bible-new-year-fresh-start");
      assert.equal(prop(fresh.body, "og:url"), "https://thewaybible.app/articles/bible-new-year-fresh-start");
      assert.equal((fresh.body.match(/<h1/g) || []).length, 1);
      assert.ok(fresh.body.includes("They are new every morning: great is thy faithfulness"));
      assert.ok(fresh.body.includes('href="/bible/lamentations/3/22-23"'));
      assert.ok(fresh.body.includes('href="/how-to-study-the-bible"'));
      const freshLd = jsonld(fresh.body)["@graph"].find((n) => n["@type"] === "Article");
      assert.equal(freshLd.datePublished, "2026-12-28");
      assert.equal(freshLd.headline, "New Every Morning: What the Bible Says About a Fresh Start in the New Year");

      const liveMap = render({ kind: "sitemap", file: "pages" }).body;
      assert.ok(liveMap.includes("<loc>https://thewaybible.app/articles/bible-grace-not-what-we-deserve</loc>"));
      assert.ok(liveMap.includes("<loc>https://thewaybible.app/articles/bible-new-year-fresh-start</loc>"));
      assert.ok(liveMap.includes("<lastmod>2026-12-28</lastmod>"));
    } finally { reset(); }
  });

  test("linked verse and topic pages carry a related article once it is published", () => {
    try {
      on("2026-12-03");
      const range = render({ kind: "verse", book: "matthew", chapter: "6", verse: "19-21" }).body;
      assert.ok(range.includes("Related article"));
      assert.ok(range.includes('href="/articles/bible-wealth-and-eternity"'));
      assert.ok(!range.includes("/articles/bible-fame-fortune-eternity"));

      const money = render({ kind: "topic", topic: "money-and-finances" }).body;
      assert.ok(money.includes('href="/articles/bible-wealth-and-eternity">What the Bible Says About Wealth and Eternity</a>'));
      assert.ok(!money.includes("/articles/bible-fame-fortune-eternity"));

      const success = render({ kind: "topic", topic: "success" }).body;
      assert.ok(success.includes('href="/articles/bible-fame-fortune-eternity"'));
      assert.ok(!success.includes("/articles/bible-wealth-and-eternity"));

      const john = render({ kind: "verse", book: "john", chapter: "3", verse: "16" }).body;
      assert.ok(john.includes("Related articles"));
      const wealthAt = john.indexOf('href="/articles/bible-wealth-and-eternity"');
      const fameAt = john.indexOf('href="/articles/bible-fame-fortune-eternity"');
      assert.ok(wealthAt !== -1 && fameAt !== -1 && wealthAt < fameAt);

      const heaven = render({ kind: "topic", topic: "heaven-and-eternity" }).body;
      assert.ok(heaven.includes("/articles/bible-wealth-and-eternity"));
      assert.ok(heaven.includes("/articles/bible-fame-fortune-eternity"));

      const untouched = render({ kind: "verse", book: "john", chapter: "3", verse: "17" }).body;
      assert.ok(!untouched.includes("/articles/bible-"));
      const luke = render({ kind: "verse", book: "luke", chapter: "2", verse: "11" }).body;
      assert.ok(luke.includes('href="/christmas/the-christmas-story"'));
      assert.ok(!luke.includes("/articles/bible-"));
    } finally { reset(); }
  });

  test("every scripture and topic link in the articles resolves", () => {
    on("2026-12-28");
    try {
      const hrefs = new Set();
      for (const slug of [
        "bible-wealth-and-eternity",
        "bible-fame-fortune-eternity",
        "bible-grace-not-what-we-deserve",
        "bible-new-year-fresh-start",
      ]) {
        const html = render({ kind: "articles", slug }).body;
        for (const m of html.matchAll(/href="(\/(?:bible|verses-about|articles)\/[^"#]*)/g)) hrefs.add(m[1]);
        for (const m of html.matchAll(/href="(\/(?:bible|verses-about|articles))"/g)) hrefs.add(m[1]);
        for (const m of html.matchAll(/href="(\/how-to-study-the-bible)"/g)) hrefs.add(m[1]);
      }
      assert.ok(hrefs.size > 20, `only ${hrefs.size} links`);
      const bad = [];
      for (const href of hrefs) {
        if (href === "/how-to-study-the-bible") continue;
        const out = follow(href);
        if (out.status !== 200) bad.push(`${href} -> ${out.status}`);
      }
      assert.deepEqual(bad, []);
    } finally { reset(); }
  });

  test("meta descriptions are the drafted text", () => {
    on("2026-12-28");
    try {
      const unescape = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">");
      for (const d of articlesCatalog()) {
        assert.equal(unescape(meta(render({ kind: "articles", slug: d.slug }).body, "description")), d.description, d.path);
      }
    } finally { reset(); }
  });

  test("dev server routes the section and the shell links it", () => {
    assert.deepEqual(routeToQuery("/articles"), { kind: "articles" });
    assert.deepEqual(routeToQuery("/articles/bible-wealth-and-eternity"), { kind: "articles", slug: "bible-wealth-and-eternity" });
    assert.deepEqual(routeToQuery("/articles/bible-grace-not-what-we-deserve"), { kind: "articles", slug: "bible-grace-not-what-we-deserve" });
    assert.deepEqual(routeToQuery("/articles/bible-new-year-fresh-start"), { kind: "articles", slug: "bible-new-year-fresh-start" });
    assert.deepEqual(routeToQuery("/articles/"), { kind: "articles" });
    assert.equal(routeToQuery("/bible/john/3/16").kind, "verse");
    assert.equal(routeToQuery("/christmas").kind, "christmas");
    const home = render({ kind: "bible" }).body;
    assert.ok(home.includes('href="/articles"'));
    assert.ok(home.includes('href="/christmas"'));
  });
});
