import { CURRENT_FAMILY_SITE_ID, FAMILY_SITES } from "../../shared/familySites.js";

/**
 * Cross-links to every TheWay property. `tone` matches the surrounding footer:
 * "dark" for the landing-page footer, "light" for the in-app footer.
 */
export default function FamilySites({ tone = "light", className = "" }) {
  const dark = tone === "dark";
  return (
    <nav
      className={`family-sites ${className}`.trim()}
      aria-label="TheWay family of sites"
    >
      <p
        className={`mb-3 text-xs font-semibold uppercase tracking-wider ${
          dark ? "text-[#faf7f2]" : "text-warm-brown"
        }`}
      >
        TheWay family of sites
      </p>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 list-none p-0 m-0">
        {FAMILY_SITES.map((site) => {
          const current = site.id === CURRENT_FAMILY_SITE_ID;
          return (
            <li key={site.id}>
              <a
                href={site.url}
                aria-current={current ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-2.5 py-2 min-h-[44px] transition-colors ${
                  dark
                    ? "hover:bg-[#faf7f2]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c9a84c]"
                    : "hover:bg-cream-dark/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                } ${current ? (dark ? "ring-1 ring-[#faf7f2]/25" : "ring-1 ring-warm-brown/20") : ""}`}
              >
                <img
                  src={site.logo}
                  alt={site.name}
                  width={40}
                  height={40}
                  className="w-10 h-10 rounded-[9px] object-cover shrink-0 bg-black"
                />
                <span className="min-w-0 text-left">
                  <span
                    className={`block text-sm font-semibold leading-tight ${
                      dark ? "text-[#faf7f2]" : "text-warm-brown"
                    }`}
                  >
                    {site.name}
                  </span>
                  <span
                    className={`block text-xs leading-snug mt-0.5 ${
                      dark ? "text-[#faf7f2]/65" : "text-warm-brown-light"
                    }`}
                  >
                    {site.descriptor}
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
