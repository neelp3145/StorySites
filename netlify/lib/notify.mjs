/**
 * Email Richard when a customer signs up.
 * Netlify Forms already notifies richard@foovision-llc.com for
 * storysite-inquiries. Posting that form keeps the email working even
 * when the browser submit path only called /api/inquiries.
 */

const FORM_NAME = "storysite-inquiries";
const ENTRY_ORIGIN = "https://storysite-entry.netlify.app";

function formEndpoint() {
  const base = (
    process.env.STORYSITES_FORM_NOTIFY_URL ||
    process.env.STORYSITES_PUBLIC_URL ||
    ENTRY_ORIGIN
  ).replace(/\/$/, "");
  return `${base}/`;
}

export async function notifySignupEmail(row) {
  if (!row || !row.email) return { ok: false, skipped: true };

  const body = new URLSearchParams({
    "form-name": FORM_NAME,
    full_name: row.full_name || "",
    email: row.email || "",
    phone: row.phone || "",
    request_type: row.request_type || "",
    service_type: row.service_type || "",
    hosting_preference: row.hosting_preference || "",
    project_details: row.project_details || "",
    contact_consent: row.contact_consent ? "yes" : "",
    terms_acknowledged: row.terms_acknowledged ? "yes" : "",
    terms_version: row.terms_version || "",
    quote_displayed: row.quote_displayed || "",
    inquiry_id: row.id != null ? String(row.id) : "",
  });

  const response = await fetch(formEndpoint(), {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "text/html,application/json",
    },
    body,
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(
      `Signup email notification failed: HTTP ${response.status} ${text.slice(0, 180)}`,
    );
  }

  return { ok: true, status: response.status };
}

export async function findRecentDuplicate(supabase, row, withinMs = 10 * 60 * 1000) {
  const since = new Date(Date.now() - withinMs).toISOString();
  const { data, error } = await supabase
    .from("inquiries")
    .select("id, email, project_details, created_at")
    .eq("email", row.email)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(8);
  if (error) throw error;
  const details = String(row.project_details || "").trim();
  return (data || []).find(
    (item) => String(item.project_details || "").trim() === details,
  ) || null;
}
