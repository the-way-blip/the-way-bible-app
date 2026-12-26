import { randomBytes } from "node:crypto";
import { rateLimit, checkOrigin } from "./_rateLimit.js";
import { parseSignupBody } from "./_readingPlanSignup.js";
import { getServiceSupabase } from "./_supabaseAdmin.js";
import { sendResendEmail } from "./_resend.js";
import { localDateString } from "../shared/featuredPlans.js";
import { welcomeEmail } from "../shared/readingPlanEmails.js";

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (!checkOrigin(req)) return res.status(403).json({ error: "Forbidden" });
  if (rateLimit(req, { windowMs: 60_000, max: 8 })) return res.status(429).json({ error: "Too many requests" });

  const parsed = parseSignupBody(req.body);
  if (!parsed) return res.status(400).json({ error: "A valid email and at least one plan are required" });

  const supabase = getServiceSupabase();
  if (!supabase) return res.status(500).json({ error: "Server misconfigured" });

  const startDate = localDateString(parsed.timezone);
  const saved = [];

  for (const planId of parsed.plans) {
    const { data: existing, error: readError } = await supabase
      .from("reading_plan_subscriptions")
      .select("id, unsubscribe_token, active, start_date, last_sent_day")
      .eq("email", parsed.email)
      .eq("plan_id", planId)
      .maybeSingle();
    if (readError) {
      console.error("reading-plan-signup read", readError.message);
      return res.status(502).json({ error: "Could not save signup" });
    }

    const token = existing?.unsubscribe_token || randomBytes(24).toString("hex");
    const restart = !existing || existing.active === false;
    const row = {
      email: parsed.email,
      plan_id: planId,
      timezone: parsed.timezone,
      unsubscribe_token: token,
      active: true,
      unsubscribed_at: null,
      start_date: restart ? startDate : existing.start_date,
      last_sent_day: restart ? 0 : existing.last_sent_day,
      updated_at: new Date().toISOString(),
    };

    const { error: writeError } = await supabase
      .from("reading_plan_subscriptions")
      .upsert(row, { onConflict: "email,plan_id" });
    if (writeError) {
      console.error("reading-plan-signup write", writeError.message);
      return res.status(502).json({ error: "Could not save signup" });
    }

    if (restart || !existing?.last_sent_day) {
      const mail = welcomeEmail({ planId, token, startDate: row.start_date });
      const sent = await sendResendEmail({
        to: parsed.email,
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
        idempotencyKey: `reading-plan-welcome/${parsed.email}/${planId}/${row.start_date}`,
      });
      if (sent.ok) {
        await supabase
          .from("reading_plan_subscriptions")
          .update({ last_sent_day: 1, last_sent_at: new Date().toISOString(), welcome_sent_at: new Date().toISOString() })
          .eq("email", parsed.email)
          .eq("plan_id", planId);
      } else if (!sent.skipped) {
        console.error("reading-plan-signup welcome", sent.error);
      }
    }

    saved.push(planId);
  }

  return res.status(200).json({ ok: true, plans: saved, startDate });
}
