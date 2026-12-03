/**
 * Articles section: /articles and /articles/<slug>.
 *
 * Each file in seo/content/articles/ is one article. Front matter supplies
 * title, slug, url, meta_description, and publish_date. Body copy is rendered
 * as written.
 *
 * publish_date is a calendar day in America/Chicago, the same gate /christmas
 * uses. An article merged ahead of its date stays out of the index, the
 * sitemap, in-body links, and the "Related article" notes on verse and topic
 * pages until that day.
 *
 * Set ARTICLES_AS_OF=YYYY-MM-DD to render as if that Chicago date were today
 * (local tests only; the HTTP API does not read a date parameter).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "content", "articles");
const SITE_NAME = "TheWay Bible";
const TZ = "America/Chicago";
const INDEX_LASTMOD = "2026-12-03";

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function asOfOverride() {
  const raw = globalThis.process?.env?.ARTICLES_AS_OF;
  const m = /^(\d{4}-\d{2}-\d{2})/.exec(String(raw || "").trim());
  return m ? m[1] : null;
}

/** YYYY-MM-DD in America/Chicago, or ARTICLES_AS_OF when set. */
export function articlesToday(now = new Date()) {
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

export function articlesCacheControl(now = new Date()) {
  const secs = Math.min(86400, Math.max(60, secondsUntilChicagoMidnight(now)));
  return `public, max-age=0, s-maxage=${secs}, stale-while-revalidate=600`;
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function formatArticlesDate(iso) {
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
  const m = /^https?:\/\/(?:www\.)?thewaybible\.app(\/articles\/[a-z0-9-]+)\/?$/.exec(url || "");
  return m ? m[1] : null;
}

function firstHeading(body) {
  const m = /^#\s+(.+)$/m.exec(body);
  return m ? m[1].trim() : "";
}

function stripFirstHeading(body) {
  return body.replace(/^\s*#\s+[^\n]*\n*/, "");
}

function normalizeHref(url) {
  if (!url || url.startsWith("#") || url.startsWith("/") || url.startsWith("mailto:")) return url;
  try {
    const u = new URL(url);
    if (u.hostname === "thewaybible.app" || u.hostname === "www.thewaybible.app") return (u.pathname || "/") + u.search + u.hash;
  } catch { /* leave external or malformed URLs alone */ }
  return url;
}

/** Verse and topic paths this article links, in order, duplicates kept out. */
function linkedPages(md) {
  const out = [];
  const seen = new Set();
  for (const m of md.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)/g)) {
    const href = normalizeHref(m[2]).split("#")[0].replace(/\/$/, "") || "/";
    const page = /^\/bible\/[a-z0-9-]+\/\d+\/\d+(?:-\d+)?$/.test(href) || /^\/verses-about\/[a-z0-9-]+$/.test(href);
    if (!page || seen.has(href)) continue;
    seen.add(href);
    out.push(href);
  }
  return out;
}

let _docs;
function loadDocs() {
  if (_docs) return _docs;
  const list = [];
  let names = [];
  try { names = fs.readdirSync(DIR).filter((n) => n.endsWith(".md")).sort(); }
  catch (err) {
    if (err && err.code === "ENOENT") names = [];
    else throw err;
  }
  for (const name of names) {
    const file = path.join(DIR, name);
    const parsed = parseFile(fs.readFileSync(file, "utf8"));
    const urlPath = pathFromUrl(parsed.fm.url);
    if (!urlPath) throw new Error(`Article file missing url: ${file}`);
    const slug = urlPath.slice("/articles/".length);
    if (parsed.fm.slug && parsed.fm.slug !== slug) throw new Error(`Article slug does not match url: ${file}`);
    if (!parsed.fm.title) throw new Error(`Article file missing title: ${file}`);
    if (!parsed.fm.meta_description) throw new Error(`Article file missing meta_description: ${file}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(parsed.fm.publish_date || "")) throw new Error(`Article file missing publish_date: ${file}`);
    const h1 = firstHeading(parsed.body) || parsed.fm.title;
    const body = stripFirstHeading(parsed.body);
    list.push({
      slug,
      path: urlPath,
      headline: parsed.fm.title,
      h1,
      titleTag: `${parsed.fm.title} | ${SITE_NAME}`,
      description: parsed.fm.meta_description,
      publish_date: parsed.fm.publish_date,
      body,
      links: linkedPages(body),
      source: name,
    });
  }
  const seen = new Set();
  for (const d of list) {
    if (seen.has(d.path)) throw new Error(`Duplicate article path ${d.path}`);
    seen.add(d.path);
  }
  _docs = list;
  return list;
}

export function articlesDoc(slug) {
  return loadDocs().find((d) => d.slug === String(slug || "")) || null;
}

export function articlesCatalog() {
  return loadDocs().map((d) => ({
    slug: d.slug, path: d.path, publish_date: d.publish_date,
    titleTag: d.titleTag, description: d.description, h1: d.h1,
  }));
}

export function articlesPublished(doc, today = articlesToday()) {
  return !doc.publish_date || doc.publish_date <= today;
}

export function hasUnpublishedArticles(today = articlesToday()) {
  return loadDocs().some((d) => d.publish_date && d.publish_date > today);
}

/** Published articles, newest first. Same-day ties break by slug, Z to A. */
export function articlesPublishedList(today = articlesToday()) {
  return loadDocs()
    .filter((d) => articlesPublished(d, today))
    .sort((a, b) => (a.publish_date < b.publish_date ? 1 : a.publish_date > b.publish_date ? -1 : a.slug < b.slug ? 1 : a.slug > b.slug ? -1 : 0))
    .map((d) => ({
      slug: d.slug, path: d.path, publish_date: d.publish_date,
      titleTag: d.titleTag, description: d.description, h1: d.h1, headline: d.headline,
    }));
}

function mdPlain(s) {
  return s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").replace(/\*/g, "").replace(/\s+/g, " ").trim();
}

export function articlesFaqs(doc) {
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
  const articles = new Set(loadDocs().map((d) => d.path));
  const live = new Set(loadDocs().filter((d) => articlesPublished(d, today)).map((d) => d.path));
  const articlePath = (href) => {
    const base = String(href).split("#")[0];
    return articles.has(base) ? base : null;
  };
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
  return html;
}

/** Rendered body (no h1). faqs is empty unless the draft marks questions in bold. */
export function articlesHtml(doc, today = articlesToday()) {
  return {
    html: gateHtml(renderMarkdown(doc.body), today),
    faqs: articlesFaqs(doc),
    dateLine: `<p class="sub"><time datetime="${doc.publish_date}">${esc(formatArticlesDate(doc.publish_date))}</time></p>`,
  };
}

export function articlesSitemapEntries(today = articlesToday()) {
  const live = loadDocs().filter((d) => articlesPublished(d, today));
  let last = INDEX_LASTMOD;
  for (const d of live) if (d.publish_date > last) last = d.publish_date;
  const ordered = [...live].sort((a, b) => (a.publish_date < b.publish_date ? -1 : a.publish_date > b.publish_date ? 1 : a.slug < b.slug ? -1 : 1));
  return [
    ["/articles", "0.7", last],
    ...ordered.map((d) => [d.path, "0.6", d.publish_date]),
  ];
}

function noteHtml(docs) {
  if (!docs.length) return "";
  const label = docs.length === 1 ? "Related article" : "Related articles";
  return `<p class="note">${label}<br>${docs.map((d) => `<a href="${esc(d.path)}">${esc(d.h1)}</a>`).join("<br>")}</p>`;
}

function notesFor(path, today) {
  const docs = loadDocs()
    .filter((d) => articlesPublished(d, today) && d.links.includes(path))
    .sort((a, b) => (a.publish_date < b.publish_date ? 1 : a.publish_date > b.publish_date ? -1 : a.slug < b.slug ? 1 : a.slug > b.slug ? -1 : 0));
  return noteHtml(docs);
}

/** Note for the exact verse or range page an article links. */
export function verseArticleNote(bookSlug, chapter, from, to, today = articlesToday()) {
  const path = `/bible/${bookSlug}/${chapter}/${from}${to && to !== from ? `-${to}` : ""}`;
  return notesFor(path, today);
}

/** Note for the exact topic page an article links. */
export function topicArticleNote(slug, today = articlesToday()) {
  return notesFor(`/verses-about/${slug}`, today);
}

export const ARTICLES_CSS = `
.essay p{font-size:17px;line-height:1.75;margin:0 0 16px}
.essay h2{font-family:Georgia,"Times New Roman",serif;font-size:26px;line-height:1.25;text-transform:none;letter-spacing:-.01em;color:var(--brown);font-weight:600;margin:34px 0 12px}
.essay h3{font-family:Georgia,"Times New Roman",serif;font-size:20px;line-height:1.3;text-transform:none;letter-spacing:0;color:var(--brown);font-weight:600;margin:26px 0 8px}
.essay ul,.essay ol{margin:0 0 18px;padding-left:1.3em}
.essay li{margin:0 0 8px;font-size:17px;line-height:1.6}
.essay blockquote{font-family:Georgia,"Times New Roman",serif;font-size:18px;line-height:1.6;margin:0 0 18px;padding:2px 0 2px 16px;border-left:3px solid var(--gold)}
.essay blockquote p{margin:0 0 8px}
.essay blockquote p.cite{font-family:Inter,system-ui,sans-serif;font-size:14px;color:var(--brown-light);margin:0}
.essay hr{border:0;border-top:1px solid var(--line);margin:28px 0}
.essay table{width:100%;border-collapse:collapse;margin:0 0 20px;font-size:15px}
.essay th,.essay td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--line);vertical-align:top}
.essay th{font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:var(--brown-light);font-weight:600}
.essay strong{font-weight:650}
.essay ul.index{list-style:none;padding:0;margin:0}
.essay ul.index li{margin:0 0 22px;padding:0 0 18px;border-bottom:1px solid var(--line)}
.essay ul.index a{font-family:Georgia,"Times New Roman",serif;font-size:22px;line-height:1.3}
.essay ul.index time{display:block;margin:6px 0 8px;font-size:13px;color:var(--brown-light)}
.essay ul.index p{font-size:15px;line-height:1.6;color:var(--brown-light);margin:0}
`;
