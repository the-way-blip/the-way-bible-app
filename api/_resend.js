import process from "node:process";

export async function sendResendEmail({ to, subject, html, text, idempotencyKey }) {
  const apiKey = (process.env.RESEND_API_KEY || "").trim();
  if (!apiKey) return { ok: false, skipped: true, error: "RESEND_API_KEY is not configured" };
  const from = (process.env.RESEND_FROM_EMAIL || "TheWay Bible App <hello@thewaybible.app>").trim();
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json",
  };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey.slice(0, 256);
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers,
    body: JSON.stringify({ from, to: [to], subject, html, text }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    return { ok: false, error: body?.message || `Resend ${res.status}` };
  }
  return { ok: true, id: body?.id || null };
}
