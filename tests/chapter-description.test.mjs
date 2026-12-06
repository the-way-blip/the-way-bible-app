import test from "node:test";
import assert from "node:assert/strict";
import { books, chapterDescription } from "../seo/render.js";

test("chapter descriptions fit a search snippet with at most one ellipsis", () => {
  let count = 0;
  for (const b of books()) for (let c = 1; c <= b.chapters.length; c++) {
    const d = chapterDescription(b, c);
    count++;
    assert.ok(d.length <= 160, `${b.name} ${c} is ${d.length} chars`);
    assert.ok((d.match(/…/g) || []).length <= 1, `${b.name} ${c} has more than one ellipsis`);
    assert.ok(!/[,;:]…$/.test(d), `${b.name} ${c} ends on punctuation before the ellipsis`);
    assert.match(d, new RegExp(`in the King James Version, all ${b.chapters[c - 1].length} verses?\\. Verse 1: `));
  }
  assert.equal(count, 1189);
});

test("short verse 1 is quoted whole, long verse 1 is cut at a word", () => {
  const byName = (n) => books().find((b) => b.name === n);
  assert.equal(chapterDescription(byName("Genesis"), 1),
    "Genesis 1 in the King James Version, all 31 verses. Verse 1: In the beginning God created the heaven and the earth.");
  const rev = chapterDescription(byName("Revelation"), 19);
  assert.ok(rev.startsWith("Revelation 19 in the King James Version, all 21 verses. Verse 1: And after these things I heard a great voice"));
  assert.ok(rev.endsWith("…") && !rev.endsWith("……"));
});
