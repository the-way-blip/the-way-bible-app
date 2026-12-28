import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Capacitor } from "@capacitor/core";
import PLANS, { getPlan, getCurrentDay, planDayDate, todaysCalendarDay } from "../data/readingPlans";
import { useReadingWpm, dayReadings, sumWords, sumVerses, minutesFor, planAverageWords, readingLabel } from "../utils/readingTime";
import { logEvent } from "../services/ga";
import { useApp } from "../stores/AppContext";
import useReadingPlanProgress from "../hooks/useReadingPlanProgress";
import useDocumentTitle from "../hooks/useDocumentTitle";
import usePageMeta from "../hooks/usePageMeta";
import { useToast } from "../components/Toast";
import useT from "../hooks/useT";
import { useAudio } from "../stores/AudioContext";

export default function ReadingPlan() {
  useDocumentTitle("Reading Plans");
  const t = useT();
  usePageMeta({
    description: "Structured Bible reading plans — Read the Bible in a Year, Read Your Bible Every Day, Gospel of John in 21 days, Proverbs in 31, Psalms in 60, NT in 90, M'Cheyne's classic calendar, or the Bible in chronological order.",
    ogTitle: "Reading Plans — TheWay Bible App",
  });
  const { activeRecord, records, loading, startPlan, markDayComplete, stopPlan, resetPlan } = useReadingPlanProgress();
  const [confirmingReset, setConfirmingReset] = useState(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const showToast = useToast();

  // (Above the early return: hooks must run in the same order every render.)
  // If a plan no longer exists in code, clean up the stale record
  useEffect(() => {
    if (activeRecord && !getPlan(activeRecord.id)) {
      stopPlan(activeRecord.id);
    }
  }, [activeRecord, stopPlan]);

  useEffect(() => {
    const startId = searchParams.get("start");
    if (!startId || loading) return;
    const plan = getPlan(startId);
    if (!plan) return;
    if (activeRecord?.id === startId) {
      setSearchParams({}, { replace: true });
      return;
    }
    startPlan(startId).then(() => {
      setSearchParams({}, { replace: true });
    }).catch(() => {});
  }, [searchParams, loading, activeRecord?.id, startPlan, setSearchParams]);

  if (loading) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12 text-center">
        <div className="w-6 h-6 border-2 border-gold border-t-transparent rounded-full animate-spin mx-auto" />
      </div>
    );
  }

  // If a plan is active, show that plan's daily view
  if (activeRecord) {
    const plan = getPlan(activeRecord.id);
    if (!plan) return null;
    return (
      <ActivePlanView
        plan={plan}
        record={activeRecord}
        onMarkComplete={(day) => markDayComplete(plan.id, day)}
        onStop={() => {
          stopPlan(plan.id);
          showToast("Plan paused — you can resume anytime.", { icon: "⏸️" });
        }}
        onReset={() => setConfirmingReset(plan.id)}
        showToast={showToast}
      />
    );
  }

  // Otherwise — show the picker
  return (
    <div className="max-w-lg mx-auto px-4 py-6 pb-24">
      <h1 className="text-xl font-bold text-warm-brown mb-1">{t("plans.title")}</h1>
      <p className="text-sm text-warm-brown-light mb-6">
        {t("plans.subtitle")}
      </p>

      <div className="space-y-3">
        {PLANS.map((plan) => {
          const existing = records.find((r) => r.id === plan.id);
          const completedCount = existing ? Object.keys(existing.completedDays || {}).length : 0;
          return (
            <PlanCard
              key={plan.id}
              plan={plan}
              completedCount={completedCount}
              onStart={async () => {
                logEvent("plan_start", { plan: plan.id, resumed: completedCount > 0 });
                await startPlan(plan.id);
                showToast(`Started ${plan.shortName} — let's go!`, { icon: "📖" });
              }}
            />
          );
        })}
      </div>

      {confirmingReset && (
        <ConfirmModal
          message={t("plans.resetConfirm")}
          onCancel={() => setConfirmingReset(null)}
          onConfirm={() => {
            resetPlan(confirmingReset);
            setConfirmingReset(null);
            showToast("Progress reset.", { icon: "🔄" });
          }}
        />
      )}
    </div>
  );
}

/* ─────────────────────────── Plan Card ─────────────────────────── */
function PlanCard({ plan, completedCount, onStart }) {
  const t = useT();
  const wpm = useReadingWpm();
  const pct = Math.round((completedCount / plan.duration) * 100);
  const hasProgress = completedCount > 0;
  const dailyMin = minutesFor(planAverageWords(plan), wpm);

  return (
    <div className="bg-white rounded-xl border border-cream-dark p-4 hover:border-gold/30 transition-colors">
      <div className="flex items-start gap-3 mb-3">
        <div className="w-12 h-12 rounded-xl bg-gold/10 flex items-center justify-center text-2xl shrink-0">
          {plan.cover}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-serif font-bold text-warm-brown">{plan.name}</h3>
          <p className="text-xs text-warm-brown-light mt-0.5 leading-relaxed">{plan.description}</p>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <div className="text-[11px] text-warm-brown-light flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span>{plan.duration} {t("plans.days")}</span>
          {dailyMin > 0 && (
            <>
              <span>·</span>
              <span>{t("plans.aboutMinDay", "about {n} min a day").replace("{n}", dailyMin)}</span>
            </>
          )}
          {hasProgress && (
            <>
              <span>·</span>
              <span className="text-gold font-medium">{completedCount} done ({pct}%)</span>
            </>
          )}
        </div>
        <button
          onClick={onStart}
          className="bg-gold text-white text-xs font-semibold px-4 py-2 rounded-full hover:bg-gold/90 transition-colors"
        >
          {hasProgress ? t("plans.resume") : t("plans.start")}
        </button>
      </div>
    </div>
  );
}

function maybeRequestReview() {
  try {
    const COOLDOWN_DAYS = 90;
    const MIN_DAYS_COMPLETED = 3;
    const totalKey  = "rpTotalDaysCompleted";
    const lastKey   = "rpLastReviewPrompt";
    const total     = parseInt(localStorage.getItem(totalKey) || "0", 10) + 1;
    localStorage.setItem(totalKey, String(total));
    if (total < MIN_DAYS_COMPLETED) return;
    const last = parseInt(localStorage.getItem(lastKey) || "0", 10);
    if (Date.now() - last < COOLDOWN_DAYS * 86400_000) return;
    localStorage.setItem(lastKey, String(Date.now()));
    if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "ios") {
      window.open("itms-apps://itunes.apple.com/app/id6762105782?action=write-review");
    }
  } catch {}
}

/* ─────────────────────────── Active Plan View ─────────────────────────── */
function ActivePlanView({ plan, record, onMarkComplete, onStop, onReset, showToast }) {
  const t = useT();
  const audioPlayer = useAudio();
  const { language } = useApp();
  const wpm = useReadingWpm();
  const currentDay = getCurrentDay(plan, record);
  const [viewingDay, setViewingDay] = useState(currentDay);
  const dayData = plan.days[viewingDay - 1];
  const isCompleted = !!(record.completedDays?.[viewingDay]);
  const completedCount = Object.keys(record.completedDays || {}).length;
  const pct = Math.round((completedCount / plan.duration) * 100);
  const readings = dayReadings(dayData);
  const dayMinutes = minutesFor(readings.reduce((a, rd) => a + sumWords(rd.refs), 0), wpm);
  const dayDate = planDayDate(plan, viewingDay, language);
  const calendarToday = plan.calendar ? todaysCalendarDay() : null;
  const chapterCount = dayData?.refs?.length || 0;

  return (
    <div className="max-w-lg mx-auto px-4 py-6 pb-24">
      {/* Plan header */}
      <div className="flex items-start gap-3 mb-4">
        <div className="w-12 h-12 rounded-xl bg-gold/10 flex items-center justify-center text-2xl shrink-0">
          {plan.cover}
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-lg font-bold text-warm-brown">{plan.name}</h1>
          <p className="text-xs text-warm-brown-light">{plan.description}</p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="bg-cream-dark rounded-full h-2 mb-1 overflow-hidden">
        <div className="bg-gold h-full transition-all" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-[11px] text-warm-brown-light mb-6">
        {t("plans.day")} {currentDay} {t("plans.of")} {plan.duration} · {completedCount} {t("plans.days")} {t("plans.doneCount")}
      </p>

      {/* Day picker */}
      <div className="flex items-center justify-between mb-3">
        <button
          onClick={() => setViewingDay(Math.max(1, viewingDay - 1))}
          disabled={viewingDay <= 1}
          className="text-xs text-warm-brown-light hover:text-warm-brown disabled:opacity-30 px-2 py-1"
        >
          {t("plans.prev")}
        </button>
        <div className="text-center">
          <p className="text-sm font-semibold text-warm-brown">
            {t("plans.day")} {viewingDay}
            {dayDate && <span className="font-normal text-warm-brown-light"> · {dayDate}</span>}
          </p>
          {calendarToday && calendarToday !== viewingDay && (
            <button
              type="button"
              onClick={() => setViewingDay(calendarToday)}
              className="text-[11px] text-gold hover:underline"
            >
              {t("plans.jumpToToday", "Jump to today")} · {planDayDate(plan, calendarToday, language)}
            </button>
          )}
        </div>
        <button
          onClick={() => setViewingDay(Math.min(plan.duration, viewingDay + 1))}
          disabled={viewingDay >= plan.duration}
          className="text-xs text-warm-brown-light hover:text-warm-brown disabled:opacity-30 px-2 py-1"
        >
          {t("plans.nextBtn")}
        </button>
      </div>

      {/* Today's reading */}
      <div className="bg-white rounded-xl border border-cream-dark p-4 mb-4">
        {dayData?.note && !plan.habit && (
          <p className="text-xs text-warm-brown-light italic mb-3 leading-relaxed">{dayData.note}</p>
        )}
        {plan.habit && (
          <p className="text-xs text-warm-brown-light italic mb-3 leading-relaxed">
            One chapter today. If yesterday slipped, read this one and keep going — there is no catch-up pile.
          </p>
        )}
        {dayData?.refs?.length > 0 && (
          <button
            type="button"
            onClick={() => audioPlayer?.openQueue(dayData.refs, `${plan.shortName || plan.name} · Day ${viewingDay}`)}
            className="w-full mb-3 flex items-center justify-center gap-2 py-2.5 rounded-full border border-gold/40 text-gold text-sm font-semibold hover:bg-gold/10 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
              <path d="M3 18v-6a9 9 0 0 1 18 0v6" /><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
            </svg>
            {chapterCount > 1 ? `Listen to all ${chapterCount} chapters` : "Listen to this reading"}
          </button>
        )}
        {readings.length > 0 && (
          <p className="text-[11px] text-warm-brown-light mb-2">
            {readings.length} {readings.length === 1 ? t("plans.reading", "reading") : t("plans.readings", "readings")} · {dayMinutes} {t("plans.min", "min")}
          </p>
        )}
        <div className="space-y-2">
          {readings.map((rd, i) => {
            const first = rd.refs[0];
            const verses = sumVerses(rd.refs);
            const mins = minutesFor(sumWords(rd.refs), wpm);
            return (
              <Link
                key={i}
                to={`/read/${encodeURIComponent(first.book)}/${first.chapter}${first.from > 1 ? `?v=${first.from}` : ""}`}
                className="flex items-center justify-between gap-3 bg-cream rounded-lg px-3 py-2.5 hover:bg-cream-dark/50 transition-colors"
              >
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-warm-brown">{readingLabel(rd.refs)}</span>
                  <span className="block text-[11px] text-warm-brown-light">
                    {rd.label && <>{t(`plans.label.${rd.label}`, rd.label)} · </>}
                    {verses} {verses === 1 ? t("plans.verse", "verse") : t("plans.verses", "verses")} · {mins} {t("plans.min", "min")}
                  </span>
                </span>
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4 shrink-0 text-warm-brown-light">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </Link>
            );
          })}
        </div>

        <button
          onClick={() => {
            const wasAlreadyDone = isCompleted;
            onMarkComplete(viewingDay);
            if (!wasAlreadyDone) {
              showToast("Day complete!", { icon: "✅" });
              maybeRequestReview();
            }
          }}
          className={`w-full mt-4 py-3 rounded-full text-sm font-semibold transition-colors ${
            isCompleted
              ? "bg-gold/20 text-gold border border-gold/40"
              : "bg-gold text-white hover:bg-gold/90 shadow-lg shadow-gold/20"
          }`}
        >
          {isCompleted ? t("plans.markedComplete") : t("plans.markDayComplete")}
        </button>
      </div>

      {/* Day grid */}
      <div className="bg-white rounded-xl border border-cream-dark p-4 mb-4">
        <p className="text-[10px] font-medium text-warm-brown-light uppercase tracking-wider mb-2">{t("plans.allDays")}</p>
        <div className="grid grid-cols-7 gap-1.5">
          {plan.days.map((_, i) => {
            const day = i + 1;
            const done = !!record.completedDays?.[day];
            const isCurrent = day === viewingDay;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setViewingDay(day)}
                aria-label={`${t("plans.day")} ${day}${done ? " (complete)" : ""}`}
                className={`aspect-square rounded-md text-[10px] font-medium transition-colors ${
                  done
                    ? "bg-gold text-white"
                    : isCurrent
                      ? "bg-gold/20 text-gold border border-gold/40"
                      : "bg-cream text-warm-brown-light hover:bg-cream-dark"
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>

      {/* Plan actions */}
      <div className="flex gap-2">
        <button
          onClick={onStop}
          className="flex-1 text-xs text-warm-brown-light hover:text-warm-brown py-2 px-3 rounded-lg border border-cream-dark hover:bg-cream-dark/40 transition-colors"
        >
          {t("plans.pausePlan")}
        </button>
        <button
          onClick={onReset}
          className="flex-1 text-xs text-warm-brown-light hover:text-red-500 py-2 px-3 rounded-lg border border-cream-dark hover:border-red-200 transition-colors"
        >
          {t("plans.resetProgress")}
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────── Confirm Modal ─────────────────────────── */
function ConfirmModal({ message, onCancel, onConfirm }) {
  const t = useT();
  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-50" onClick={onCancel} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 pointer-events-none">
        <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-5 pointer-events-auto animate-slide-up">
          <p className="text-sm text-warm-brown mb-4">{message}</p>
          <div className="flex gap-2">
            <button onClick={onCancel} className="flex-1 text-sm text-warm-brown-light hover:text-warm-brown py-2 rounded-lg border border-cream-dark">
              {t("general.cancel")}
            </button>
            <button onClick={onConfirm} className="flex-1 bg-red-500 text-white text-sm font-semibold py-2 rounded-lg hover:bg-red-600">
              {t("plans.reset")}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
