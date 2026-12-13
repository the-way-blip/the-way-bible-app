import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../stores/AuthContext";
import { savedInScroll } from "../services/scrollBridge";
import useBookmarks from "../hooks/useBookmarks";
import useDocumentTitle from "../hooks/useDocumentTitle";
import usePageMeta from "../hooks/usePageMeta";
import SkeletonList from "../components/SkeletonList";
import { useToast } from "../components/Toast";
import useT from "../hooks/useT";

export default function Bookmarks() {
  useDocumentTitle("Bookmarks");
  const t = useT();
  usePageMeta({
    description: "Saved chapters and verses to return to. Sync across devices.",
    ogTitle: "Bookmarks — TheWay Bible App",
  });
  const { bookmarks, loading, removeBookmark } = useBookmarks();
  const { user } = useAuth();
  const [fromScroll, setFromScroll] = useState([]);
  useEffect(() => { savedInScroll(user?.id).then(setFromScroll).catch(() => {}); }, [user?.id]);
  const showToast = useToast();

  const handleRemove = async (b) => {
    await removeBookmark(b.book, b.chapter, b.verse);
    showToast(t("reader.bookmarkRemoved"), { icon: "🔖" });
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-6 pb-24">
      <h1 className="text-xl font-bold text-warm-brown mb-1">{t("bookmarks.title")}</h1>
      <p className="text-sm text-warm-brown-light mb-6">{t("bookmarks.subtitle")}</p>

      {loading ? (
        <SkeletonList count={4} />
      ) : bookmarks.length === 0 ? (
        <div className="text-center py-16 px-4">
          <div className="w-16 h-16 mx-auto mb-5 rounded-full bg-gold/10 flex items-center justify-center">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-8 h-8 text-gold">
              <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <h2 className="font-serif text-xl font-bold text-warm-brown mb-2">{t("bookmarks.empty")}</h2>
          <p className="text-warm-brown-light text-sm mb-1 max-w-xs mx-auto leading-relaxed">
            {t("bookmarks.emptyMsg")}
          </p>
          <p className="text-xs text-warm-brown-light/70 mb-6">
            {t("bookmarks.syncNote")}
          </p>
          <Link
            to="/read/Genesis/1"
            className="inline-block bg-gold text-white rounded-full px-6 py-3 text-sm font-semibold hover:bg-gold/90 transition-colors shadow-lg shadow-gold/20"
          >
            {t("bookmarks.openChapter")}
          </Link>
        </div>
      ) : (
        <ul className="space-y-2">
          {bookmarks.map((b) => (
            <li key={b.id} className="bg-white rounded-xl border border-cream-dark p-3 flex items-center justify-between gap-3 hover:border-gold/30 transition-colors">
              <Link
                to={`/read/${encodeURIComponent(b.book)}/${b.chapter}${b.verse ? `?verse=${b.verse}` : ""}`}
                className="flex-1 min-w-0"
              >
                <p className="text-sm font-medium text-warm-brown truncate">
                  {b.book} {b.chapter}{b.verse ? `:${b.verse}` : ""}
                </p>
                {b.label && (
                  <p className="text-xs text-warm-brown-light truncate">{b.label}</p>
                )}
                <p className="text-[10px] text-warm-brown-light/60 mt-0.5">
                  {new Date(b.createdAt).toLocaleDateString()}
                </p>
              </Link>
              <button
                onClick={() => handleRemove(b).catch(() => {})}
                aria-label={`${t("bookmarks.remove")} ${b.book} ${b.chapter}`}
                className="p-2 text-warm-brown-light/40 hover:text-red-500 transition-colors shrink-0"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6" />
                  <path d="M10 11v6" />
                  <path d="M14 11v6" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
      {fromScroll.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm font-semibold text-warm-brown">Saved in Waybread</h2>
          <p className="text-xs text-warm-brown-light mb-3">Verses you saved in the Waybread app, on the same account.</p>
          <ul className="space-y-2">
            {fromScroll.map((v) => (
              <li key={v.ref}>
                <Link to={`/read/${encodeURIComponent(v.book)}/${v.chapter}${v.verse ? `?verse=${v.verse}` : ""}`}
                  className="block bg-white rounded-xl border border-cream-dark p-3 hover:border-gold/30 transition-colors">
                  <p className="text-sm font-medium text-warm-brown">{v.ref}</p>
                  {v.text && <p className="text-xs text-warm-brown-light line-clamp-2 mt-0.5">{v.text}</p>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
