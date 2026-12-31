/**
 * /sitemaps/recrawl.xml — pages taken out of the index that Google still held
 * when last asked (seo_urls, kept by /api/seo-crawl).
 *
 * A page marked noindex stays in Google until Google reads it again, and once it
 * leaves the sitemap there is little reason to. This lists those pages, with the
 * date they changed, so they are read again. It empties itself: a URL drops out
 * when an inspection reports it is no longer indexed.
 *
 * It is intentionally omitted from sitemap.xml. Search Console treats a
 * submitted sitemap URL that answers noindex as an error. The crawl job
 * already skips this file (seo/crawl.js isRecrawlSitemap).
 *
 * Only pages that answer noindex are listed, checked against the same rules the
 * pages use, so a page put back in the index is never called removed here.
 */
import process from "node:process";
import { createClient } from "@supabase/supabase-js";
import { isNoindexPath } from "../seo/render.js";

const SITE = "https://thewaybible.app";
const MAX = 10000;
const CHANGED = "2026-12-03"; // the trim that made these pages noindex

export default async function handler(req, res) {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const urls = [];
  try {
    if (!url || !key) throw new Error("Supabase env missing");
    const sb = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
    for (let from = 0; from < MAX; from += 1000) {
      const { data, error } = await sb.from("seo_urls").select("url").eq("site", "bible").eq("in_sitemap", false).eq("verdict", "PASS")
        .order("last_crawl").order("url").range(from, from + 999);
      if (error) throw new Error(error.message);
      for (const { url: u } of data) if (isNoindexPath(u.replace(SITE, ""))) urls.push(u);
      if (data.length < 1000) break;
    }
  } catch (e) {
    // An empty list would read as "nothing left to do"; say it failed instead.
    console.error("seo-recrawl", e.message);
    return res.status(503).setHeader("Retry-After", "3600").send("Temporarily unavailable");
  }
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  // Short, so a list read just before the daily sync is not served all day.
  res.setHeader("Cache-Control", "public, max-age=0, s-maxage=1800");
  return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc><lastmod>${CHANGED}</lastmod></url>`).join("\n")}\n</urlset>`);
}
