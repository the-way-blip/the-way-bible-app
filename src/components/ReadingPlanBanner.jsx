import { useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import useT from "../hooks/useT";
import { YEAR_PLAN_ID, DAILY_PLAN_ID } from "../../shared/featuredPlans.js";
import useReadingPlanProgress from "../hooks/useReadingPlanProgress";
import { logEvent } from "../services/ga";

const DISMISS_KEY = "readingPlanBannerDismissed";

function shouldHide(pathname) {
  if (pathname.startsWith("/read/")) return true;
  if (pathname.startsWith("/onboarding")) return true;
  if (pathname.startsWith("/reset-password") || pathname.startsWith("/auth/")) return true;
  return false;
}

export default function ReadingPlanBanner() {
  const t = useT();
  const location = useLocation();
  const navigate = useNavigate();
  const { startPlan } = useReadingPlanProgress();
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(DISMISS_KEY) === "true"; } catch { return false; }
  });
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(true);
  const [daily, setDaily] = useState(false);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");

  const hidden = dismissed || shouldHide(location.pathname);
  const timezone = useMemo(() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"; } catch { return "UTC"; }
  }, []);

  if (hidden && !open) return null;

  const dismiss = () => {
    setDismissed(true);
    setOpen(false);
    try { localStorage.setItem(DISMISS_KEY, "true"); } catch { /* private mode */ }
  };

  const submit = async (e) => {
    e.preventDefault();
    const plans = [...(year ? [YEAR_PLAN_ID] : []), ...(daily ? [DAILY_PLAN_ID] : [])];
    if (!plans.length) {
      setError("Choose at least one plan.");
      return;
    }
    setStatus("saving");
    setError("");
    try {
      const res = await fetch("/api/reading-plan-signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, plans, timezone }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "signup failed");
      logEvent("reading_plan_email_signup", { plans: plans.join(",") });
      const startId = plans.includes(YEAR_PLAN_ID) ? YEAR_PLAN_ID : DAILY_PLAN_ID;
      await startPlan(startId);
      try { localStorage.setItem(DISMISS_KEY, "true"); } catch { /* private mode */ }
      setDismissed(true);
      setOpen(false);
      setStatus("idle");
      navigate(`/plans?start=${encodeURIComponent(startId)}`);
    } catch {
      setStatus("idle");
      setError(t("signup.error"));
    }
  };

  return (
    <>
      {!hidden && (
        <div
          className="sticky top-0 z-[60] border-b border-gold/30 bg-white/95 backdrop-blur"
          style={{ paddingTop: Capacitor.isNativePlatform() ? "0px" : undefined }}
        >
          <div className="max-w-[1440px] mx-auto px-3 py-2.5 flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-warm-brown">{t("banner.plansTitle")}</p>
              <p className="text-xs text-warm-brown-light leading-relaxed">{t("banner.plansBody")}</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="shrink-0 bg-gold text-white text-xs font-semibold px-3 py-2 rounded-full hover:bg-gold/90"
            >
              {t("banner.plansCta")}
            </button>
            <button
              type="button"
              onClick={dismiss}
              aria-label={t("banner.dismiss")}
              className="shrink-0 w-9 h-9 -mr-1 flex items-center justify-center text-warm-brown-light hover:text-warm-brown"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {open && (
        <>
          <div className="fixed inset-0 bg-black/40 z-[70]" onClick={() => setOpen(false)} />
          <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4 pointer-events-none">
            <form
              onSubmit={submit}
              className="pointer-events-auto w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
            >
              <h2 className="font-serif text-lg font-bold text-warm-brown">{t("signup.plansTitle")}</h2>
              <p className="text-sm text-warm-brown-light mt-1 mb-4 leading-relaxed">{t("signup.plansBody")}</p>

              <label className={`flex items-start gap-3 p-3 rounded-xl border mb-2 cursor-pointer ${year ? "border-gold bg-gold/5" : "border-cream-dark"}`}>
                <input type="checkbox" checked={year} onChange={(e) => setYear(e.target.checked)} className="mt-1 accent-gold" />
                <span>
                  <span className="block text-sm font-semibold text-warm-brown">{t("signup.year")}</span>
                  <span className="block text-xs text-warm-brown-light mt-0.5">{t("signup.yearDesc")}</span>
                </span>
              </label>
              <label className={`flex items-start gap-3 p-3 rounded-xl border mb-4 cursor-pointer ${daily ? "border-gold bg-gold/5" : "border-cream-dark"}`}>
                <input type="checkbox" checked={daily} onChange={(e) => setDaily(e.target.checked)} className="mt-1 accent-gold" />
                <span>
                  <span className="block text-sm font-semibold text-warm-brown">{t("signup.daily")}</span>
                  <span className="block text-xs text-warm-brown-light mt-0.5">{t("signup.dailyDesc")}</span>
                </span>
              </label>

              <label htmlFor="reading-plan-email" className="block text-xs font-medium text-warm-brown-light mb-1">{t("signup.email")}</label>
              <input
                id="reading-plan-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-cream border border-cream-dark rounded-xl px-3 py-2.5 text-sm text-warm-brown mb-3 focus:outline-none focus:border-gold"
              />
              {error && <p role="alert" className="text-sm text-red-500 mb-3">{error}</p>}
              <button
                type="submit"
                disabled={status === "saving"}
                className="w-full bg-gold text-white text-sm font-semibold py-3 rounded-full hover:bg-gold/90 disabled:opacity-50"
              >
                {status === "saving" ? "Saving…" : t("signup.submit")}
              </button>
              <button type="button" onClick={() => setOpen(false)} className="w-full mt-2 text-xs text-warm-brown-light py-2">
                {t("general.cancel", "Cancel")}
              </button>
            </form>
          </div>
        </>
      )}
    </>
  );
}
