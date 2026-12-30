/**
 * TheWay family of sites. Update this list when a property is added or renamed.
 * Logos live in public/family/ and are local copies of each site's real icon.
 */
export const CURRENT_FAMILY_SITE_ID = "bible";

export const FAMILY_SITES = [
  {
    id: "theway",
    name: "TheWay",
    url: "https://bigrapids.church",
    descriptor: "Church in Big Rapids, MI",
    logo: "/family/theway.png",
  },
  {
    id: "bible",
    name: "TheWay Bible",
    url: "https://thewaybible.app",
    descriptor: "Read, study, grow, and follow Jesus",
    logo: "/family/theway-bible.png",
  },
  {
    id: "waybread",
    name: "Waybread",
    url: "https://waybread.app",
    descriptor: "The timeless Bible feed",
    logo: "/family/waybread.png",
  },
  {
    id: "library",
    name: "TheWay Library",
    url: "https://thewaylibrary.com",
    descriptor: "Free public-domain Christian classics",
    logo: "/family/theway-library.svg",
  },
  {
    id: "help",
    name: "TheWay Help",
    url: "https://thewayhelp.com",
    descriptor: "Honest answers and real help for hard moments",
    logo: "/family/theway-help.png",
  },
  {
    id: "churches",
    name: "Churches in Michigan",
    url: "https://churchesinmichigan.com",
    descriptor: "Free directory of Michigan churches",
    logo: "/family/churches-in-michigan.svg",
  },
  {
    id: "prayer",
    name: "Room of Prayer",
    url: "https://roomofprayer.com",
    descriptor: "A TheWay ministry",
    logo: "/family/room-of-prayer.png",
  },
];

const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (char) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]
  ));

/** Crawlable HTML for server-rendered and static pages. */
export function familySitesHtml({ currentId = CURRENT_FAMILY_SITE_ID } = {}) {
  const items = FAMILY_SITES.map((site) => {
    const current = site.id === currentId;
    return `<a class="family-site${current ? " is-current" : ""}" href="${escapeHtml(site.url)}"${current ? ' aria-current="page"' : ""}>
<img src="${escapeHtml(site.logo)}" alt="${escapeHtml(site.name)}" width="48" height="48" loading="lazy" decoding="async">
<span class="family-copy"><strong>${escapeHtml(site.name)}</strong><span>${escapeHtml(site.descriptor)}</span></span>
</a>`;
  }).join("");
  return `<nav class="family-sites" aria-label="TheWay family of sites"><p class="family-heading">TheWay family of sites</p><div class="family-grid">${items}</div></nav>`;
}

export const FAMILY_SITES_CSS = `
.family-sites{margin:0 0 18px;text-align:left}
.family-heading{margin:0 0 12px;font-size:13px;font-weight:600;letter-spacing:.04em;text-transform:uppercase}
.family-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}
.family-site{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:12px;text-decoration:none;min-height:44px}
.family-site:hover{text-decoration:none}
.family-site:focus-visible{outline:2px solid #c9a84c;outline-offset:2px}
.family-site img{width:40px;height:40px;border-radius:9px;object-fit:cover;flex:none;background:#111}
.family-copy{display:flex;flex-direction:column;gap:1px;min-width:0}
.family-copy strong{font-size:13px;font-weight:600;line-height:1.25}
.family-copy span{font-size:12px;line-height:1.35}
.family-site.is-current{box-shadow:inset 0 0 0 1px currentColor;opacity:.92}
`.trim();
