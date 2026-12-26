import { getServiceSupabase } from "./_supabaseAdmin.js";

function page(title, body) {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} — TheWay Bible App</title>
<style>
  body { margin:0; background:#faf7f2; color:#5c4033; font-family: Georgia, serif; }
  main { max-width: 32rem; margin: 12vh auto; padding: 0 1.25rem; }
  h1 { font-size: 1.5rem; }
  p { line-height: 1.6; }
  a { color: #8a6d2b; }
</style></head>
<body><main>
  <h1>${title}</h1>
  <p>${body}</p>
  <p><a href="https://thewaybible.app/">Back to TheWay</a></p>
</main></body></html>`;
}

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).send("Method not allowed");
  }
  const token = typeof req.query?.token === "string" ? req.query.token.trim() : "";
  if (!/^[a-f0-9]{32,80}$/i.test(token)) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.status(400).send(page("That unsubscribe link is not valid", "Open the link from the email again, or write to hello@thewaybible.app."));
  }

  const supabase = getServiceSupabase();
  if (!supabase) {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.status(500).send(page("Unsubscribe is unavailable", "Please try again later, or write to hello@thewaybible.app."));
  }

  const { data, error } = await supabase
    .from("reading_plan_subscriptions")
    .update({ active: false, unsubscribed_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("unsubscribe_token", token)
    .select("id, plan_id");

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  if (error) {
    console.error("reading-plan-unsubscribe", error.message);
    return res.status(502).send(page("Could not unsubscribe", "Please try again later, or write to hello@thewaybible.app."));
  }
  if (!data?.length) {
    return res.status(404).send(page("That unsubscribe link is not valid", "You may already be unsubscribed. Write to hello@thewaybible.app if you still receive mail."));
  }
  return res.status(200).send(page("You’re unsubscribed", "TheWay will stop sending this reading-plan email. You can still read in the app any time."));
}
