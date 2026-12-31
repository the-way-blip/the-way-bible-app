/**
 * Server HTML for the app screens worth finding in search: the timeline, the
 * study guide, the hymn and poem lists and the library. Each is the app shell
 * with its own title, description, canonical and full text in #root; React
 * replaces the text when it loads (api/_appPageHtml.js).
 *
 * Single hymns and poems get their own title and text too, so a shared link
 * previews properly, but stay noindex: the words are on many sites already, and
 * the index is being kept to pages with writing or work of ours (see
 * "Finishing the trim" in docs/SEO-LONGTAIL-BACKLOG.md).
 */
import { LIBRARY, formatYear } from "../src/services/libraryService.js";
import bibleBooks from "../src/data/bibleBooks.js";

const bookSlug = (name) => String(name).trim().toLowerCase().replace(/%20|\s+|_/g, "-");

/** In-app reader URLs duplicate /bible chapter pages. Stay noindex, point canonical at the chapter. */
export function readPageMetadata(book, chapter) {
  const raw = book ? decodeURIComponent(String(book)) : "";
  const found = raw && bibleBooks.find((b) => {
    const q = raw.toLowerCase();
    return b.name.toLowerCase() === q || b.abbrev.toLowerCase() === q || bookSlug(b.name) === bookSlug(raw);
  });
  const c = parseInt(chapter, 10);
  if (found && Number.isInteger(c) && c >= 1 && c <= found.chapters) {
    const canonical = `/bible/${bookSlug(found.name)}/${c}`;
    const label = `${found.name} ${c}`;
    return {
      title: `${label} | TheWay Bible App`,
      description: `Read ${label} in the King James Version. The indexable chapter text is at ${canonical}.`,
      path: `/read/${found.name}/${c}`,
      canonical,
      noindex: true,
      content: `<main class="max-w-2xl mx-auto px-4 py-8"><h1>${esc(label)}</h1><p>This is the in-app reader. The crawlable chapter page is <a href="${canonical}">${esc(label)} (KJV)</a>.</p></main>`,
    };
  }
  return {
    title: "Read the Bible | TheWay Bible App",
    description: "The in-app Bible reader. Indexable chapter text is at /bible.",
    path: "/read",
    canonical: "/bible",
    noindex: true,
  };
}

const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const main = (html) => `<main class="max-w-2xl mx-auto px-4 py-8 text-warm-brown">${html}</main>`;
const h1 = (t) => `<h1 class="text-2xl font-bold mb-3">${esc(t)}</h1>`;
const h2 = (t) => `<h2 class="text-lg font-bold mt-8 mb-2">${esc(t)}</h2>`;
const p = (t) => `<p class="text-sm leading-relaxed mb-3">${t}</p>`;
const a = (href, t) => `<a class="text-gold" href="${esc(href)}">${esc(t)}</a>`;
const plural = (n, one) => `${n} ${one}${n === 1 ? "" : "s"}`;

function timeline(load) {
  const { eras, world, bible } = load("public/data/chrono.json");
  const events = [...load("public/data/timeline.json"), ...bible];
  const row = (y, text) => `<li class="mb-1.5"><strong>${esc(y)}</strong> ${text}</li>`;
  const sections = eras.map((era, i) => {
    const inEra = (y) => y >= era.from && (i === eras.length - 1 ? true : y < eras[i + 1].from);
    const b = events.filter((e) => inEra(e.year)).sort((x, y) => x.year - y.year);
    const w = world.filter((e) => inEra(e.s)).sort((x, y) => x.s - y.s);
    return `<section>${h2(`${era.name} (${formatYear(era.from)} – ${formatYear(era.to)})`)}`
      + (b.length ? `<h3 class="font-semibold mt-3 mb-1">In the Bible</h3><ul class="text-sm">${b.map((e) => row(formatYear(e.year), `${esc(e.title)}${e.ref ? ` (${esc(e.ref)})` : ""}`)).join("")}</ul>` : "")
      + (w.length ? `<h3 class="font-semibold mt-3 mb-1">In the rest of the world</h3><ul class="text-sm">${w.map((e) => row(e.e > e.s ? `${formatYear(e.s)} – ${formatYear(e.e)}` : formatYear(e.s), `${esc(e.t)}${e.d ? `: ${esc(e.d)}` : ""}`)).join("")}</ul>` : "")
      + "</section>";
  }).join("");
  return {
    title: "Bible Timeline with World History | TheWay Bible App",
    description: `Bible events beside world history, from Creation to the early church: ${events.length} events with their Scripture references and ${world.length} from Egypt, Greece, Rome, China and beyond.`,
    path: "/timeline",
    content: main(h1("Bible Timeline with World History")
      + p(`What was happening in Egypt while Joseph was there? Who ruled Persia when Esther was queen? This timeline sets ${events.length} events of Scripture beside ${world.length} from the rest of the world.`)
      + p("Bible dates follow the chronology printed in the margins of the King James Bible, worked out by James Ussher. World dates are the conventional ones, except that anything before about 1650 BC is fitted to the Bible’s shorter span.")
      + sections + p(`${a("/bible", "Read the Bible")} · ${a("/how-to-study-the-bible", "How to study the Bible")}`)),
  };
}

function list(kind, load) {
  const poems = kind === "poems";
  const items = load(`public/data/${kind}/${kind}.json`);
  const row = (x) => `<li class="mb-1">${a(`/${kind}/${x.id}`, x.title)}${x.author ? ` — ${esc(x.author)}` : ""}</li>`;
  const groups = new Map();
  const put = (k, x) => groups.set(k, [...(groups.get(k) || []), x]);
  for (const x of items) if (poems) put(`${x.author}${x.lifespan ? ` (${x.lifespan})` : ""}`, x); else for (const t of x.topics?.length ? x.topics : ["Other hymns"]) put(t, x);
  const body = [...groups].map(([name, xs]) => `${h2(name)}<ul class="text-sm">${xs.map(row).join("")}</ul>`).join("");
  return poems ? {
    title: `${items.length} Classic Christian Poems to Read | TheWay Bible App`,
    description: "Christian poems by George Herbert, John Donne, John Milton, Christina Rossetti and others, each checked word for word against a second edition. Free to read.",
    path: "/poems",
    content: main(h1("Classic Christian Poems") + p(`${items.length} poems by ${groups.size} poets, in their original spelling. Every text was checked word for word against a second edition.`) + p(a("/hymns", "Hymns to read")) + body),
  } : {
    title: `${items.length} Public Domain Hymns to Read | TheWay Bible App`,
    description: `The words of ${items.length} public domain hymns by subject, from Christmas and the Cross to heaven, with authors, dates and Scripture references. Free to read.`,
    path: "/hymns",
    content: main(h1("Hymns to Read") + p(`The words of ${items.length} hymns, all in the public domain, with the author, the year and the Scripture behind them. ${items.filter((x) => x.source?.number).length} come from The Army and Navy Hymnal of 1920, and each of those was checked against the printed page.`) + p(a("/poems", "Classic Christian poems")) + body),
  };
}

function library() {
  const groups = LIBRARY.map((g) => `${h2(g.group)}<ul class="text-sm">${g.books.map((b) => `<li class="mb-2">${a(`/library/${b.id}`, b.title)} — ${esc(b.author)}. ${esc(b.blurb)}</li>`).join("")}</ul>`).join("");
  const n = LIBRARY.reduce((s, g) => s + g.books.length, 0);
  return {
    title: "Free Christian Classics and Confessions to Read | TheWay Bible App",
    description: "Read Pilgrim’s Progress, the 1689 Baptist Confession, Owen, Edwards, Ryle, Calvin’s Institutes and Josephus in full, free.",
    path: "/library",
    content: main(h1("Library") + p(`${plural(n, "book")} to read in full: confessions of faith, Christian classics and history.`) + groups),
  };
}

function reading(kind, id, load) {
  const x = load(`public/data/${kind}/${kind}.json`).find((i) => i.id === id);
  if (!x) return null;
  const stanzas = (x.verses || x.stanzas).map((v, i) => `<p class="mb-4">${v.map(esc).join("<br>")}</p>${i === 0 && x.refrain ? `<p class="mb-4 italic">${x.refrain.map(esc).join("<br>")}</p>` : ""}`).join("");
  const by = x.author ? ` by ${x.author}` : "";
  return {
    title: `${x.title}${by} | TheWay Bible App`,
    description: `${(x.verses || x.stanzas)[0].slice(0, 2).map((l) => l.trim()).join(" / ")} — ${kind === "hymns" ? "hymn" : "poem"}${by}.`,
    path: `/${kind}/${x.id}`, noindex: true,
    content: main(h1(x.title) + (x.author ? p(esc(x.author)) : "") + stanzas + p(a(`/${kind}`, kind === "hymns" ? "More hymns" : "More poems"))),
  };
}

/** Page metadata for an app screen, or null if there is no such page. `load` reads a repo file (JSON parsed). */
export function appPage({ page, id }, load) {
  if (id && (page === "hymns" || page === "poems")) return reading(page, id, load);
  switch (page) {
    case "timeline": return timeline(load);
    case "hymns": case "poems": return list(page, load);
    case "library": return library();
    case "how-to-study-the-bible": return {
      title: "How to Study the Bible: Why, How and With What | TheWay Bible App",
      description: "A guide to studying the Bible in four parts: why we study it, how to read it, the tools to use, and what to do with what you learn.",
      path: "/how-to-study-the-bible", content: load("seo/data/study-guide.html"),
    };
    default: return null;
  }
}
