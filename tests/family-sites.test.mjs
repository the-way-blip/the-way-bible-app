import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { FAMILY_SITES, familySitesHtml } from "../shared/familySites.js";

test("family site list covers every TheWay property with a local logo", async () => {
  assert.equal(FAMILY_SITES.length, 7);
  const urls = FAMILY_SITES.map((site) => site.url);
  assert.deepEqual(urls, [
    "https://bigrapids.church",
    "https://thewaybible.app",
    "https://waybread.app",
    "https://thewaylibrary.com",
    "https://thewayhelp.com",
    "https://churchesinmichigan.com",
    "https://roomofprayer.com",
  ]);
  for (const site of FAMILY_SITES) {
    assert.match(site.name, /TheWay|Waybread|Churches in Michigan|Room of Prayer/);
    assert.doesNotMatch(site.name + site.descriptor, /Lampstand/i);
    const logoPath = new URL(`../public${site.logo}`, import.meta.url);
    const bytes = await readFile(logoPath);
    assert.ok(bytes.length > 50, `${site.logo} should be a real logo file`);
  }
  const church = FAMILY_SITES.find((site) => site.id === "theway");
  assert.doesNotMatch(church.descriptor, /\bfree\b/i);
});

test("SEO pages render the family footer with logos and names", async () => {
  const { render } = await import("../seo/render.js");
  const result = render({ kind: "verse", book: "john", chapter: "3", verse: "16" });
  assert.equal(result.status, 200);
  assert.match(result.body, /TheWay family of sites/);
  for (const site of FAMILY_SITES) {
    assert.match(result.body, new RegExp(site.url.replace(/\./g, "\\.")));
    assert.match(result.body, new RegExp(`alt="${site.name}"`));
    assert.match(result.body, new RegExp(site.logo.replace(/\./g, "\\.")));
  }
  const html = familySitesHtml();
  assert.match(html, /aria-current="page"/);
});
