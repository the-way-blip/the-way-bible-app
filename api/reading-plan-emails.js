/**
 * Hourly cron: send each active subscriber the reading for their current plan day
 * once their local morning has begun, if that day has not already gone out.
 *
 * Needs CRON_SECRET, SUPABASE_SERVICE_ROLE_KEY, VITE_SUPABASE_URL, RESEND_API_KEY.
 * GET ?dry=1 with the secret returns who would be mailed without sending.
 */
import process from "node:process";
import { getServiceSupabase } from "./_supabaseAdmin.js";
import { sendResendEmail } from "./_resend.js";
import { getFeaturedPlan, localDateString, localHour, planDayFromStart } from "../shared/featuredPlans.js";
import { dailyEmail } from "../shared/readingPlanEmails.js";

const SEND_HOUR = 7;

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  const secret = process.env.CRON_SECRET;
  if (!secret) return res.status(500).json({ error: "CRON_SECRET is not configured" });
  if (req.headers.authorization !== `Bearer ${secret}`) return res.status(401).json({ error: "Unauthorized" });

  const supabase = getServiceSupabase();
  if (!supabase) return res.status(500).json({ error: "Server misconfigured" });

  const dry = Boolean(req.query && req.query.dry);
  const now = new Date();
  const { data, error } = await supabase
    .from("reading_plan_subscriptions")
    .select("id, email, plan_id, timezone, start_date, last_sent_day, unsubscribe_token, active")
    .eq("active", true);
  if (error) {
    console.error("reading-plan-emails list", error.message);
    return res.status(502).json({ error: "Could not load subscriptions" });
  }

  const due = [];
  for (const row of data || []) {
    const plan = getFeaturedPlan(row.plan_id);
    if (!plan) continue;
    if (localHour(row.timezone, now) < SEND_HOUR) continue;
    const day = planDayFromStart(row.start_date, row.timezone, now, plan.duration);
    if (day <= (row.last_sent_day || 0)) continue;
    due.push({ row, plan, day, localDate: localDateString(row.timezone, now) });
  }

  if (dry) {
    return res.status(200).json({
      dry: true,
      due: due.map(({ row, day }) => ({ email: row.email, plan: row.plan_id, day })),
    });
  }

  const results = { sent: 0, failed: 0, skipped: 0 };
  for (const item of due) {
    const mail = dailyEmail({ planId: item.row.plan_id, day: item.day, token: item.row.unsubscribe_token });
    const sent = await sendResendEmail({
      to: item.row.email,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      idempotencyKey: `reading-plan-daily/${item.row.id}/${item.day}`,
    });
    if (!sent.ok) {
      results.failed += 1;
      if (!sent.skipped) console.error("reading-plan-emails send", item.row.email, sent.error);
      continue;
    }
    const finished = item.day >= item.plan.duration;
    const { error: updateError } = await supabase
      .from("reading_plan_subscriptions")
      .update({
        last_sent_day: item.day,
        last_sent_at: new Date().toISOString(),
        current_day: item.day,
        active: finished ? false : true,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.row.id);
    if (updateError) {
      results.failed += 1;
      console.error("reading-plan-emails update", updateError.message);
    } else {
      results.sent += 1;
    }
  }

  return res.status(200).json({ ok: true, due: due.length, ...results });
}
