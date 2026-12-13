/**
 * Renders src/pages/StudyGuide.jsx to static HTML (seo/data/study-guide.html) so
 * /how-to-study-the-bible reaches crawlers as the full guide, not the app shell.
 * Rerun after editing the guide: node seo/build-study-guide.mjs
 */
import { writeFileSync } from "node:fs";
import { createServer } from "vite";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

const vite = await createServer({ server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
try {
  const { default: StudyGuide } = await vite.ssrLoadModule("/src/pages/StudyGuide.jsx");
  const html = renderToStaticMarkup(h(MemoryRouter, null, h(StudyGuide)));
  writeFileSync(new URL("./data/study-guide.html", import.meta.url), html + "\n");
  console.log(`study-guide.html: ${html.length} bytes, ${html.replace(/<[^>]+>/g, " ").split(/\s+/).length} words`);
} finally { await vite.close(); }
