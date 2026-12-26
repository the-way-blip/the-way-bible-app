import { FEATURED_PLAN_IDS, isValidTimeZone } from "../shared/featuredPlans.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email) {
  return typeof email === "string" && email.length <= 254 && EMAIL_RE.test(email);
}

export function parseSignupBody(body) {
  if (!body || typeof body !== "object") return null;
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!isValidEmail(email)) return null;
  const rawPlans = Array.isArray(body.plans) ? body.plans : [];
  const plans = [];
  for (const id of rawPlans) {
    if (FEATURED_PLAN_IDS.includes(id) && !plans.includes(id)) plans.push(id);
  }
  if (!plans.length) return null;
  const timezone = isValidTimeZone(body.timezone) ? body.timezone : "UTC";
  return { email, plans, timezone };
}
