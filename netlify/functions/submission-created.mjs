/**
 * Netlify Forms hook: runs when the Drop frontend posts to `/`
 * (form name storysite-inquiries). Writes the same Supabase inquiry +
 * intake records the JSON /api/inquiries path creates — no frontend changes.
 *
 * Docs: https://docs.netlify.com/functions/trigger-on-events/
 */
import { getSupabaseAdmin } from "../lib/supabase.mjs";
import { syncIntakeFromInquiry } from "../lib/intake.mjs";
import { findRecentDuplicate } from "../lib/notify.mjs";

function asBool(value) {
  if (typeof value === "boolean") return value;
  if (value == null) return false;
  return ["1", "true", "yes", "on"].includes(String(value).trim().toLowerCase());
}

function clean(value, max = 2000) {
  if (value == null) return null;
  const s = String(value).trim();
  if (!s) return null;
  return s.slice(0, max);
}

function extractData(event) {
  let body = {};
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return null;
  }
  // Netlify may wrap as { payload: { data, form_name|name } } or nest further.
  const payload = body.payload || body;
  const data = payload.data || payload;
  const formName =
    payload.form_name ||
    payload.name ||
    data["form-name"] ||
    data.form_name ||
    "";
  return { formName: String(formName), data: data || {}, payload };
}

export async function handler(event) {
  try {
    const extracted = extractData(event);
    if (!extracted) {
      console.error("submission-created: invalid JSON body");
      return { statusCode: 400, body: "invalid body" };
    }

    const { formName, data } = extracted;
    // Ignore other forms on the site.
    if (
      formName &&
      !/storysite-inquiries/i.test(formName) &&
      formName !== "story-form"
    ) {
      console.log("submission-created: skipping form", formName);
      return { statusCode: 200, body: "skipped" };
    }

    // Honeypot
    if (clean(data["bot-field"] ?? data.bot_field, 100)) {
      return { statusCode: 200, body: "ok" };
    }

    const full_name = clean(data.full_name, 200);
    const email = clean(data.email, 320);
    const request_type = clean(data.request_type, 120);
    const service_type = clean(data.service_type, 120);
    const project_details = clean(data.project_details, 10000);
    const contact_consent = asBool(data.contact_consent);

    if (!full_name || !email || !request_type || !service_type || !project_details) {
      console.error("submission-created: missing required fields", {
        full_name: !!full_name,
        email: !!email,
        request_type: !!request_type,
        service_type: !!service_type,
        project_details: !!project_details,
      });
      return { statusCode: 422, body: "missing fields" };
    }
    if (!contact_consent) {
      console.error("submission-created: contact_consent required");
      return { statusCode: 422, body: "consent required" };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { statusCode: 422, body: "invalid email" };
    }

    const supabase = getSupabaseAdmin();
    const row = {
      full_name,
      email,
      phone: clean(data.phone, 50),
      request_type,
      service_type,
      hosting_preference: clean(data.hosting_preference, 120),
      project_details,
      contact_consent,
      terms_acknowledged: asBool(data.terms_acknowledged),
      terms_version: clean(data.terms_version, 80),
      quote_displayed: clean(data.quote_displayed, 255),
      status: "new",
    };

    const existing = await findRecentDuplicate(supabase, row);
    if (existing) {
      console.log("submission-created: inquiry already saved", existing.id);
      return {
        statusCode: 200,
        body: JSON.stringify({ ok: true, id: existing.id, duplicate: true }),
      };
    }

    const { data: inquiry, error } = await supabase
      .from("inquiries")
      .insert(row)
      .select("id")
      .single();
    if (error) {
      console.error("submission-created: inquiry insert failed", error);
      return { statusCode: 500, body: "db insert failed" };
    }

    try {
      await syncIntakeFromInquiry(supabase, {
        inquiryId: inquiry.id,
        row,
      });
    } catch (syncError) {
      console.error("submission-created: intake sync failed", syncError);
    }

    console.log("submission-created: inquiry saved", inquiry.id);
    return {
      statusCode: 200,
      body: JSON.stringify({ ok: true, id: inquiry.id }),
    };
  } catch (error) {
    console.error("submission-created error", error);
    return { statusCode: 500, body: "handler failed" };
  }
}
