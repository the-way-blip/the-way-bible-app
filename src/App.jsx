import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import { Analytics } from "@vercel/analytics/react";
import bibleBooks from "./data/bibleBooks";
import { AppProvider } from "./stores/AppContext";
import { AuthProvider, useAuth } from "./stores/AuthContext";
import { ToastProvider } from "./components/Toast";
import Layout from "./components/Layout";
import ErrorBoundary from "./components/ErrorBoundary";
import OfflineBanner from "./components/OfflineBanner";
import InstallPrompt from "./components/InstallPrompt";
import UpdatePrompt from "./components/UpdatePrompt";
import ReadingPlanBanner from "./components/ReadingPlanBanner";

// Eagerly loaded (critical path)
import Home from "./pages/Home";
const Reader = lazy(() => import("./pages/Reader"));

// Lazy loaded (secondary routes)
const MemoryVerses = lazy(() => import("./pages/MemoryVerses"));
const Flashcard = lazy(() => import("./pages/Flashcard"));
const WordStudy = lazy(() => import("./pages/WordStudy"));
const Journal = lazy(() => import("./pages/Journal"));
const JournalEntry = lazy(() => import("./pages/JournalEntry"));
const Progress = lazy(() => import("./pages/Progress"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
const Login = lazy(() => import("./pages/Login"));
const Search = lazy(() => import("./pages/Search"));
const ReadingPlan = lazy(() => import("./pages/ReadingPlan"));
const PrayerList = lazy(() => import("./pages/PrayerList"));
const Topics = lazy(() => import("./pages/Topics"));
const Dictionary = lazy(() => import("./pages/Dictionary"));
const Devotional = lazy(() => import("./pages/Devotional"));
const Hymns = lazy(() => import("./pages/Hymns"));
const Library = lazy(() => import("./pages/Library"));
const StudyGuide = lazy(() => import("./pages/StudyGuide"));
const People = lazy(() => import("./pages/People"));
const Timeline = lazy(() => import("./pages/Timeline"));
const Settings = lazy(() => import("./pages/Settings"));
const Groups = lazy(() => import("./pages/Groups"));
const GroupDetail = lazy(() => import("./pages/GroupDetail"));
const Meditation = lazy(() => import("./pages/Meditation"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const Welcome = lazy(() => import("./pages/Welcome"));
const Terms = lazy(() => import("./pages/Terms"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Bookmarks = lazy(() => import("./pages/Bookmarks"));

// Kept mounted across routes so reader/private pages cannot inherit a previous canonical.
function RouteMetadata() {
  const { pathname } = useLocation();
  useEffect(() => {
    // The crawlable page for a Strong's word is /strongs/<id>, as the server's canonical says.
    // /read/<book>/<chapter> is the in-app reader; the indexable copy is /bible/<slug>/<chapter>.
    const read = /^\/read\/([^/]+)\/(\d+)\/?$/.exec(pathname);
    let canonicalPath = pathname.replace(/^\/word\/([GH]\d+)$/i, (_, id) => `/strongs/${id.toLowerCase()}`);
    if (read) {
      const name = decodeURIComponent(read[1]);
      const book = bibleBooks.find((b) => b.name.toLowerCase() === name.toLowerCase() || b.abbrev.toLowerCase() === name.toLowerCase());
      const chapter = Number(read[2]);
      canonicalPath = book && chapter >= 1 && chapter <= book.chapters
        ? `/bible/${book.name.toLowerCase().replace(/\s+/g, "-")}/${chapter}`
        : "/bible";
    } else if (pathname === "/read" || pathname === "/read/") {
      canonicalPath = "/bible";
    }
    const url = `https://thewaybible.app${canonicalPath}`;
    const definitions = [
      ['link[rel="canonical"]', 'link', 'rel', 'canonical', 'href', url],
      ['meta[property="og:url"]', 'meta', 'property', 'og:url', 'content', url],
      ['meta[name="robots"]', 'meta', 'name', 'robots', 'content', /^\/($|word\/|(timeline|how-to-study-the-bible|hymns|poems|library|privacy|terms)$)/.test(pathname) ? 'index, follow' : 'noindex, follow'],
    ];
    for (const [selector, tag, key, name, attribute, value] of definitions) {
      let element = document.querySelector(selector);
      if (!element) {
        element = document.createElement(tag);
        element.setAttribute(key, name);
        document.head.appendChild(element);
      }
      element.setAttribute(attribute, value);
    }
  }, [pathname]);
  return null;
}

function PageLoader() {
  return (
    <div className="flex items-center justify-center py-20">
      <div className="w-6 h-6 border-2 border-gold border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

/**
 * Smart root route at "/":
 * - Logged out + web  → render <Welcome /> inline (the marketing landing page,
 *                       served from the root URL — no /welcome redirect)
 * - Logged in         → redirect to /home (the app dashboard)
 * - Native iOS        → redirect to /login (skip marketing — they're already in the app)
 * - Loading auth      → loader to avoid flicker
 */
function RootRoute() {
  const { isLoggedIn, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (isLoggedIn) {
    // In the iOS app a relaunch opens at "/": go back to the chapter being read
    const last = Capacitor.isNativePlatform() ? localStorage.getItem("lastReaderPath") : null;
    return <Navigate to={last && last.startsWith("/read/") ? last : "/home"} replace />;
  }
  if (Capacitor.isNativePlatform()) return <Navigate to="/login" replace />;
  return <Welcome />;
}

export default function App() {
  return (
    <AuthProvider>
      <AppProvider>
        <BrowserRouter>
          <RouteMetadata />
          <ToastProvider>
            <OfflineBanner />
            <InstallPrompt />
            <ReadingPlanBanner />
            {!Capacitor.isNativePlatform() && <UpdatePrompt />}
            <ErrorBoundary>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                {/* Public root — landing page for logged-out web users (no app shell) */}
                <Route path="/" element={<RootRoute />} />
                {/* Back-compat: anyone hitting /welcome bounces to / */}
                <Route path="/welcome" element={<Navigate to="/" replace />} />
                <Route element={<Layout />}>
                  <Route path="/home" element={<Home />} />
                  <Route path="/read/:book/:chapter" element={<Reader />} />
                  <Route path="/word/:strongsId" element={<WordStudy />} />
                  <Route path="/memory" element={<MemoryVerses />} />
                  <Route path="/memory/practice" element={<Flashcard />} />
                  <Route path="/journal" element={<Journal />} />
                  <Route path="/journal/:id" element={<JournalEntry />} />
                  <Route path="/progress" element={<Progress />} />
                  <Route path="/onboarding" element={<Onboarding />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/search" element={<Search />} />
                  <Route path="/plans" element={<ReadingPlan />} />
                  <Route path="/prayers" element={<PrayerList />} />
                  <Route path="/commentaries" element={<Navigate to="/library" replace />} />
                  <Route path="/dictionary" element={<Dictionary />} />
                  <Route path="/dictionary/:term" element={<Dictionary />} />
                  <Route path="/devotional" element={<Devotional />} />
                  <Route path="/hymns" element={<Hymns />} />
                  <Route path="/hymns/:id" element={<Hymns />} />
                  <Route path="/poems" element={<Hymns />} />
                  <Route path="/poems/:id" element={<Hymns />} />
                  <Route path="/how-to-study-the-bible" element={<StudyGuide />} />
                  <Route path="/people" element={<People />} />
                  <Route path="/people/:slug" element={<People />} />
                  <Route path="/timeline" element={<Timeline />} />
                  <Route path="/library" element={<Library />} />
                  <Route path="/library/:bookId" element={<Library />} />
                  <Route path="/library/:bookId/:section" element={<Library />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/groups" element={<Groups />} />
                  <Route path="/groups/:id" element={<GroupDetail />} />
                  <Route path="/topics" element={<Topics />} />
                  <Route path="/bookmarks" element={<Bookmarks />} />
                  <Route path="/meditation" element={<Meditation />} />
                  <Route path="/privacy" element={<PrivacyPolicy />} />
                  <Route path="/terms" element={<Terms />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route path="/auth/callback" element={<AuthCallback />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </Suspense>
          </ErrorBoundary>
          </ToastProvider>
        </BrowserRouter>
        {/* Vercel Analytics — disabled on native iOS where it isn't needed */}
        {!Capacitor.isNativePlatform() && <Analytics />}
      </AppProvider>
    </AuthProvider>
  );
}
