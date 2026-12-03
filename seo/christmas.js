/**
 * Christmas 2026 section: /christmas and /christmas/<slug>.
 *
 * Evergreen pages (the hub and the ten guides) are public immediately.
 * "People of Christmas" articles carry publish_date and stay unpublished
 * until that calendar day in America/Chicago. Unpublished articles are
 * omitted from the hub, the sitemap, and in-body links.
 *
 * Set CHRISTMAS_AS_OF=YYYY-MM-DD to render as if that Chicago date were
 * today (local tests only; the HTTP API does not read a date parameter).
 *
 * Body copy is the drafted markdown in seo/content/christmas/, rendered
 * as written. KJV quotations in those files were expanded from seo/data/kjv.json.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "content", "christmas");
const SITE_NAME = "TheWay Bible";
const TZ = "America/Chicago";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function asOfOverride() {
  const raw = globalThis.process?.env?.CHRISTMAS_AS_OF;
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(raw || "").trim());
  return m ? m[1] : null;
}

/** YYYY-MM-DD in America/Chicago, or CHRISTMAS_AS_OF when set. */
export function christmasToday(now = new Date()) {
  return asOfOverride() || new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
}

/** Whole seconds until the next midnight in America/Chicago. At least 1. */
export function secondsUntilChicagoMidnight(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  const g = (t) => +parts.find((p) => p.type === t).value;
  let hour = g("hour");
  if (hour === 24) hour = 0;
  const asUtc = Date.UTC(g("year"), g("month") - 1, g("day"), hour, g("minute"), g("second"));
  const offset = asUtc - now.getTime();
  const next = Date.UTC(g("year"), g("month") - 1, g("day") + 1) - offset;
  return Math.max(1, Math.floor((next - now.getTime()) / 1000));
}

export function christmasCacheControl(now = new Date()) {
  const secs = Math.min(86400, Math.max(60, secondsUntilChicagoMidnight(now)));
  return `public, max-age=0, s-maxage=${secs}, stale-while-revalidate=600`;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function formatChristmasDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${d}, ${y}`;
}

function unquote(v) {
  v = v.trim();
  if (v.length >= 2 && v.startsWith('"') && v.endsWith('"')) return v.slice(1, -1);
  return v;
}

function parseFile(raw) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(raw);
  if (!m) return { fm: {}, body: raw };
  const fm = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z0-9_]+):\s*(.*)$/.exec(line);
    if (!kv || !kv[2].trim()) continue;
    fm[kv[1]] = unquote(kv[2]);
  }
  return { fm, body: m[2] };
}

function pathFromUrl(url) {
  const m = /^https?:\/\/(?:www\.)?thewaybible\.app(\/christmas(?:\/[a-z0-9-]+)?)\/?$/.exec(url || "");
  return m ? m[1] : null;
}

function firstHeading(body) {
  const m = /^#\s+(.+)$/m.exec(body);
  return m ? m[1].trim() : "";
}

function stripFirstHeading(body) {
  return body.replace(/^\s*#\s+[^\n]*\n*/, "");
}

let _docs;
function loadDocs() {
  if (_docs) return _docs;
  const list = [];
  const take = (file, kind) => {
    const parsed = parseFile(fs.readFileSync(file, "utf8"));
    const urlPath = pathFromUrl(parsed.fm.url);
    if (!urlPath) throw new Error(`Christmas file missing url: ${file}`);
    const slug = urlPath === "/christmas" ? "" : urlPath.slice("/christmas/".length);
    const headline = kind === "article" ? parsed.fm.title : (parsed.fm.h1 || firstHeading(parsed.body));
    if (!headline) throw new Error(`Christmas file missing title: ${file}`);
    if (!parsed.fm.meta_description) throw new Error(`Christmas file missing meta_description: ${file}`);
    if (kind === "article" && !/^\d{4}-\d{2}-\d{2}$/.test(parsed.fm.publish_date || "")) {
      throw new Error(`Christmas article missing publish_date: ${file}`);
    }
    const h1 = firstHeading(parsed.body) || parsed.fm.h1 || headline;
    list.push({
      kind: urlPath === "/christmas" ? "hub" : kind,
      slug,
      path: urlPath,
      headline: kind === "article" ? parsed.fm.title : h1,
      h1,
      titleTag: kind === "article" ? `${parsed.fm.title} | ${SITE_NAME}` : parsed.fm.title_tag,
      description: parsed.fm.meta_description,
      publish_date: kind === "article" ? parsed.fm.publish_date : null,
      body: stripFirstHeading(parsed.body),
      source: path.basename(file),
    });
  };
  for (const name of fs.readdirSync(path.join(DIR, "pages")).filter((n) => n.endsWith(".md")).sort()) {
    take(path.join(DIR, "pages", name), "page");
  }
  for (const name of fs.readdirSync(path.join(DIR, "articles")).filter((n) => n.endsWith(".md")).sort()) {
    take(path.join(DIR, "articles", name), "article");
  }
  const seen = new Set();
  for (const d of list) {
    if (seen.has(d.path)) throw new Error(`Duplicate Christmas path ${d.path}`);
    seen.add(d.path);
    if (!d.titleTag) throw new Error(`Christmas file missing title tag: ${d.source}`);
  }
  _docs = list;
  return list;
}

const bySlug = () => {
  const map = new Map();
  for (const d of loadDocs()) map.set(d.slug, d);
  return map;
};

/** Hub when slug is empty. Null when the slug is not a Christmas page. */
export function christmasDoc(slug) {
  return bySlug().get(String(slug || "")) || null;
}

export function christmasCatalog() {
  return loadDocs().map((d) => ({ kind: d.kind, path: d.path, publish_date: d.publish_date, titleTag: d.titleTag, description: d.description, h1: d.h1 }));
}

export function christmasPublished(doc, today = christmasToday()) {
  return !doc.publish_date || doc.publish_date <= today;
}

export function hasUnpublishedChristmas(today = christmasToday()) {
  return loadDocs().some((d) => d.publish_date && d.publish_date > today);
}

function articlePathSet() {
  return new Set(loadDocs().filter((d) => d.kind === "article").map((d) => d.path));
}

function mdPlain(s) {
  return s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*/g, "").replace(/\s+/g, " ").trim();
}

export function christmasFaqs(doc) {
  const faqs = [];
  const lines = doc.body.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const same = /^\*\*(.+?\?)\*\*\s*(.*)$/.exec(lines[i]);
    if (!same) continue;
    let answer = same[2].trim();
    if (!answer) {
      const acc = [];
      for (let j = i + 1; j < lines.length; j++) {
        const line = lines[j];
        if (!line.trim()) { if (acc.length) break; continue; }
        if (/^\*\*.+\?\*\*/.test(line) || /^#{1,3}\s/.test(line) || /^---\s*$/.test(line) || line.startsWith(">") || /^[-*] /.test(line) || /^\d+\.\s/.test(line)) break;
        acc.push(line.trim());
      }
      answer = acc.join(" ");
    }
    answer = mdPlain(answer);
    if (answer) faqs.push({ q: mdPlain(same[1]), a: answer });
  }
  return faqs;
}

function normalizeHref(url) {
  if (!url || url.startsWith("#") || url.startsWith("/") || url.startsWith("mailto:")) return url;
  try {
    const u = new URL(url);
    if (u.hostname === "thewaybible.app" || u.hostname === "www.thewaybible.app") return (u.pathname || "/") + u.search + u.hash;
  } catch { /* leave external or malformed URLs alone */ }
  return url;
}

function inline(src) {
  let i = 0;
  let out = "";
  while (i < src.length) {
    if (src[i] === "[") {
      const m = /^\[([^\]]+)\]\(([^)\s]+)\)/.exec(src.slice(i));
      if (m) {
        const href = normalizeHref(m[2]);
        if (/^\s*javascript:/i.test(href)) out += inline(m[1]);
        else out += `<a href="${esc(href)}">${inline(m[1])}</a>`;
        i += m[0].length;
        continue;
      }
    }
    if (src.startsWith("**", i)) {
      const end = src.indexOf("**", i + 2);
      if (end !== -1) { out += `<strong>${inline(src.slice(i + 2, end))}</strong>`; i = end + 2; continue; }
    }
    if (src[i] === "*") {
      const end = src.indexOf("*", i + 1);
      if (end !== -1 && !src.slice(i + 1, end).includes("\n")) { out += `<em>${inline(src.slice(i + 1, end))}</em>`; i = end + 1; continue; }
    }
    const next = src.slice(i + 1).search(/[[*]/);
    const end = next === -1 ? src.length : i + 1 + next;
    out += esc(src.slice(i, end));
    i = end;
  }
  return out;
}

function quoteHtml(paras) {
  return `<blockquote>${paras.map((p) => {
    const cite = /^[—–-]/.test(p.trim());
    return `<p${cite ? ' class="cite"' : ""}>${inline(p)}</p>`;
  }).join("")}</blockquote>`;
}

function renderMarkdown(md) {
  const lines = md.replace(/\r\n/g, "\n").split("\n");
  const blocks = [];
  let i = 0;
  const isSpecial = (line) => /^(#{1,3}\s|>|\||---\s*$|[-*] |\d+\.\s)/.test(line);
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    if (/^---\s*$/.test(line)) { blocks.push("<hr>"); i++; continue; }
    const heading = /^(#{1,3})\s+(.+?)(?:\s*\{#([A-Za-z0-9_-]+)\})?\s*$/.exec(line);
    if (heading) {
      const level = heading[1].length;
      const id = heading[3] ? ` id="${esc(heading[3])}"` : "";
      blocks.push(`<h${level}${id}>${inline(heading[2])}</h${level}>`);
      i++;
      continue;
    }
    if (line.startsWith(">")) {
      const raw = [];
      while (i < lines.length && lines[i].startsWith(">")) { raw.push(lines[i].replace(/^>\s?/, "")); i++; }
      const paras = [];
      let cur = [];
      for (const part of raw) {
        if (!part.trim()) { if (cur.length) { paras.push(cur.join(" ")); cur = []; } }
        else cur.push(part.trim());
      }
      if (cur.length) paras.push(cur.join(" "));
      if (paras.length) blocks.push(quoteHtml(paras));
      continue;
    }
    if (line.startsWith("|")) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith("|")) { rows.push(lines[i]); i++; }
      const split = (row) => row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
      const isSep = (cells) => cells.length > 0 && cells.every((c) => /^:?-{3,}:?$/.test(c));
      const parsed = rows.map(split);
      let header = null;
      let body = parsed;
      if (parsed.length > 1 && isSep(parsed[1])) { header = parsed[0]; body = parsed.slice(2); }
      else body = parsed.filter((cells) => !isSep(cells));
      const cells = (arr, tag) => arr.map((c) => `<${tag}>${inline(c)}</${tag}>`).join("");
      blocks.push(`<table>${header ? `<thead><tr>${cells(header, "th")}</tr></thead>` : ""}<tbody>${body.map((r) => `<tr>${cells(r, "td")}</tr>`).join("")}</tbody></table>`);
      continue;
    }
    if (/^[-*] /.test(line) || /^\d+\.\s/.test(line)) {
      const ordered = /^\d+\.\s/.test(line);
      const items = [];
      const marker = ordered ? /^\d+\.\s+/ : /^[-*] /;
      while (i < lines.length && marker.test(lines[i])) { items.push(lines[i].replace(marker, "")); i++; }
      const tag = ordered ? "ol" : "ul";
      blocks.push(`<${tag}>${items.map((item) => `<li>${inline(item)}</li>`).join("")}</${tag}>`);
      continue;
    }
    const para = [];
    while (i < lines.length && lines[i].trim() && !isSpecial(lines[i])) { para.push(lines[i].trim()); i++; }
    if (para.length) blocks.push(`<p>${inline(para.join(" "))}</p>`);
  }
  return blocks.join("\n");
}

function gateHtml(html, today) {
  const articles = articlePathSet();
  const live = new Set(loadDocs().filter((d) => d.kind === "article" && christmasPublished(d, today)).map((d) => d.path));
  const articlePath = (href) => {
    const base = String(href).split("#")[0];
    return articles.has(base) ? base : null;
  };
  // Drop a list item only when it is nothing but a link to an unpublished
  // article (the hub schedule, and "Tomorrow:" / "Yesterday:" teasers).
  // A bullet that says something and also links keeps its words; the link
  // itself is removed below so it can't be followed to a 404.
  html = html.replace(/<li>([\s\S]*?)<\/li>/g, (full, inner) => {
    const hrefs = [...inner.matchAll(/href="([^"]*)"/g)].map((m) => articlePath(m[1])).filter(Boolean);
    if (!hrefs.length || hrefs.some((p) => live.has(p))) return full;
    const leftover = inner
      .replace(/<a href="[^"]*">([\s\S]*?)<\/a>/g, "")
      .replace(/<[^>]+>/g, "")
      .replace(/^(Yesterday|Tomorrow):\s*/i, "")
      .replace(/\s+/g, " ")
      .trim();
    return leftover ? full : "";
  });
  html = html.replace(/<a href="([^"]*)">([\s\S]*?)<\/a>/g, (full, href, text) => {
    const p = articlePath(href);
    if (p && !live.has(p)) return text;
    return full;
  });
  html = html.replace(/<h2>The People of Christmas[\s\S]*?<\/h2>\s*<ol>\s*<\/ol>/g, "");
  return html;
}

/** Rendered body (no h1) plus FAQ pairs taken from the drafted questions. */
export function christmasHtml(doc, today = christmasToday()) {
  return {
    html: gateHtml(renderMarkdown(doc.body), today),
    faqs: christmasFaqs(doc),
    dateLine: doc.publish_date ? `<p class="sub"><time datetime="${doc.publish_date}">${esc(formatChristmasDate(doc.publish_date))}</time></p>` : "",
  };
}

const EVERGREEN_LASTMOD = "2026-12-03";

export function christmasSitemapEntries(today = christmasToday()) {
  const urls = [];
  let hubLast = EVERGREEN_LASTMOD;
  for (const d of loadDocs()) {
    if (d.kind === "article") {
      if (!christmasPublished(d, today)) continue;
      if (d.publish_date > hubLast) hubLast = d.publish_date;
      urls.push([d.path, "0.6", d.publish_date]);
    }
  }
  const hub = loadDocs().find((d) => d.kind === "hub");
  const pages = loadDocs().filter((d) => d.kind === "page");
  return [
    [hub.path, "0.8", hubLast],
    ...pages.map((d) => [d.path, "0.7", EVERGREEN_LASTMOD]),
    ...urls,
  ];
}

/**
 * Verse pages that should point at a live Christmas page.
 * Gated articles are used only once their publish date has arrived;
 * until then the link stays on an evergreen page that is already public.
 */
const VERSE_NOTES = [
  { book: "isaiah", chapter: 9, verse: 6, href: "/christmas/names-of-jesus-isaiah-9-6", label: "Isaiah 9:6 meaning: Wonderful, Counsellor, Mighty God, Prince of Peace" },
  { book: "isaiah", chapter: 7, verse: 14, href: "/christmas/prophecies-about-jesus-birth", label: "Old Testament prophecies about Jesus' birth, including Isaiah 7:14" },
  { book: "micah", chapter: 5, verse: 2, href: "/christmas/prophecies-about-jesus-birth", label: "Micah 5:2 and the prophecies about Jesus' birth" },
  {
    book: "luke", chapter: 2, verse: 14,
    href: "/christmas/the-angels-heavenly-host", label: "What “Glory to God in the highest” means",
    fallback: "/christmas/the-christmas-story", fallbackLabel: "The Christmas story in the Bible (Luke 2)",
  },
  {
    book: "john", chapter: 1, verse: 14,
    href: "/christmas/the-word-became-flesh", label: "The Word became flesh: John's Christmas story (John 1:14)",
    fallback: "/christmas/bible-verses", fallbackLabel: "Christmas Bible verses, including John 1:14",
  },
];

function noteHtml(links) {
  if (!links.length) return "";
  return `<p class="note">${links.map((l) => `<a href="${esc(l.href)}">${esc(l.label)}</a>`).join("<br>")}</p>`;
}

function resolveNote(rule, today) {
  if (!rule.fallback) return { href: rule.href, label: rule.label };
  const doc = christmasDoc(rule.href.slice("/christmas/".length));
  if (doc && christmasPublished(doc, today)) return { href: rule.href, label: rule.label };
  return { href: rule.fallback, label: rule.fallbackLabel };
}

const STORY = { href: "/christmas/the-christmas-story", label: "The Christmas story in the Bible: Luke 2 and Matthew 1–2" };

export function verseChristmasNote(bookSlug, chapter, from, to, today = christmasToday()) {
  const links = [];
  const seen = new Set();
  for (const rule of VERSE_NOTES) {
    if (rule.book !== bookSlug || rule.chapter !== chapter || from > rule.verse || to < rule.verse) continue;
    const link = resolveNote(rule, today);
    if (seen.has(link.href)) continue;
    seen.add(link.href);
    links.push(link);
  }
  // The rest of the nativity chapters (every verse of Luke 2 and Matthew 1–2)
  // point at the Christmas story, which quotes both accounts.
  if (!links.length && ((bookSlug === "luke" && chapter === 2) || (bookSlug === "matthew" && (chapter === 1 || chapter === 2)))) {
    links.push(STORY);
  }
  return noteHtml(links);
}

export function chapterChristmasNote(bookSlug, chapter) {
  if ((bookSlug === "luke" && chapter === 2) || (bookSlug === "matthew" && (chapter === 1 || chapter === 2))) {
    return noteHtml([STORY]);
  }
  return "";
}

export function topicChristmasNote(slug, today = christmasToday()) {
  if (slug === "christmas") {
    return `<div class="keyv"><p class="r">Christmas on TheWay</p><p><a href="/christmas">Christmas verses, readings, and the People of Christmas</a> · <a href="/christmas/bible-verses">50 Christmas Bible verses (KJV)</a></p></div>`;
  }
  const link = slug === "emmanuel"
    ? resolveNote({ href: "/christmas/emmanuel-meaning", label: "What Emmanuel means", fallback: "/christmas/names-of-jesus-isaiah-9-6", fallbackLabel: "The names of Jesus in Isaiah 9:6, including Emmanuel" }, today)
    : slug === "prince-of-peace"
      ? { href: "/christmas/names-of-jesus-isaiah-9-6", label: "Isaiah 9:6 meaning: Wonderful, Counsellor, Mighty God, Prince of Peace" }
      : slug === "the-word"
        ? resolveNote({ href: "/christmas/the-word-became-flesh", label: "The Word became flesh: John's Christmas story (John 1:14)", fallback: "/christmas/bible-verses", fallbackLabel: "Christmas Bible verses, including John 1:14" }, today)
        : null;
  return link ? noteHtml([link]) : "";
}

export const CHRISTMAS_CSS = `
.xmas p{font-size:17px;line-height:1.75;margin:0 0 16px}
.xmas h2{font-family:Georgia,"Times New Roman",serif;font-size:26px;line-height:1.25;text-transform:none;letter-spacing:-.01em;color:var(--brown);font-weight:600;margin:34px 0 12px}
.xmas h3{font-family:Georgia,"Times New Roman",serif;font-size:20px;line-height:1.3;text-transform:none;letter-spacing:0;color:var(--brown);font-weight:600;margin:26px 0 8px}
.xmas ul,.xmas ol{margin:0 0 18px;padding-left:1.3em}
.xmas li{margin:0 0 8px;font-size:17px;line-height:1.6}
.xmas blockquote{font-family:Georgia,"Times New Roman",serif;font-size:18px;line-height:1.6;margin:0 0 18px;padding:2px 0 2px 16px;border-left:3px solid var(--gold)}
.xmas blockquote p{margin:0 0 8px}
.xmas blockquote p.cite{font-family:Inter,system-ui,sans-serif;font-size:14px;color:var(--brown-light);margin:0}
.xmas hr{border:0;border-top:1px solid var(--line);margin:28px 0}
.xmas table{width:100%;border-collapse:collapse;margin:0 0 20px;font-size:15px}
.xmas th,.xmas td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--line);vertical-align:top}
.xmas th{font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:var(--brown-light);font-weight:600}
.xmas strong{font-weight:650}
`;
