import { getSupabaseAdmin, json } from "../lib/supabase.mjs";
import { appOrigin, getStripe, stripeKeyFingerprint } from "../lib/stripe.mjs";

const PROJECT_MARKER = "PROJECT_ID=";

function htmlPage(statusCode, title, message) {
  return {
    statusCode,
    headers: { "Content-Type": "text/html; charset=utf-8" },
    body: `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} — StorySites</title>
<style>
body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui,sans-serif;background:#f6f4f0;color:#1c1f24;padding:24px}
.card{max-width:480px;background:#fff;border:1px solid #e6dfd4;padding:32px;box-shadow:0 12px 40px rgba(0,0,0,.06)}
h1{font-size:28px;margin:0 0 12px;letter-spacing:-.03em}
p{margin:0 0 18px;line-height:1.55;color:#555b63}
a{color:#c45a38;font-weight:700}
</style></head>
<body><div class="card"><h1>${title}</h1><p>${message}</p>
<p><a href="/">Back to StorySites</a></p></div></body></html>`,
  };
}

function redirect(url) {
  return {
    statusCode: 302,
    headers: { Location: url, "Cache-Control": "no-store" },
    body: "",
  };
}

function parseParams(event) {
  if (event.httpMethod === "GET") {
    return event.queryStringParameters || {};
  }
  try {
    return JSON.parse(event.body || "{}");
  } catch {
    return null;
  }
}

function moneyAmount(raw) {
  const n = Number(String(raw || "").replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(n)) return NaN;
  return Math.round(n * 100) / 100;
}

function notesForOffer({ projectId, proposalVersion, termsVersion, email }) {
  return [
    "StorySites offer checkout",
    `${PROJECT_MARKER}${projectId}`,
    `PROPOSAL_VERSION=${proposalVersion}`,
    termsVersion ? `TERMS_VERSION=${termsVersion}` : "",
    email ? `CUSTOMER_EMAIL=${email}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

async function findOrCreateInvoice(supabase, {
  email,
  name,
  amount,
  projectId,
  proposalVersion,
  termsVersion,
  customerIdHint,
}) {
  let customer = null;
  if (customerIdHint && /^\d+$/.test(String(customerIdHint))) {
    const { data } = await supabase
      .from("customers")
      .select("id, full_name, email")
      .eq("id", customerIdHint)
      .maybeSingle();
    customer = data || null;
  }
  if (!customer && email) {
    const { data } = await supabase
      .from("customers")
      .select("id, full_name, email")
      .ilike("email", email)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    customer = data || null;
  }

  const customerName =
    String(name || customer?.full_name || "").trim() || "StorySites customer";
  const customerId = customer?.id || null;
  const marker = `${PROJECT_MARKER}${projectId}`;

  let candidates = [];
  if (customerId) {
    const { data } = await supabase
      .from("invoices")
      .select("*")
      .eq("customer_id", customerId)
      .not("status", "eq", "cancelled")
      .order("created_at", { ascending: false })
      .limit(25);
    candidates = data || [];
  }
  if (!candidates.length) {
    const { data } = await supabase
      .from("invoices")
      .select("*")
      .ilike("customer_name", customerName)
      .not("status", "eq", "cancelled")
      .order("created_at", { ascending: false })
      .limit(25);
    candidates = data || [];
  }

  const byProject = candidates.filter((inv) =>
    String(inv.notes || "").includes(marker)
  );
  let invoice =
    byProject.find((inv) => String(inv.status).toLowerCase() === "paid") ||
    byProject.find(
      (inv) => Math.abs(Number(inv.amount || 0) - amount) < 0.015
    ) ||
    byProject[0] ||
    null;

  if (invoice && String(invoice.status).toLowerCase() === "paid") {
    return { invoice, alreadyPaid: true };
  }

  if (invoice) {
    const patch = {
      updated_at: new Date().toISOString(),
      amount,
      customer_name: customerName,
      notes: [
        invoice.notes,
        `Offer checkout refreshed for proposal v${proposalVersion}`,
      ]
        .filter(Boolean)
        .join("\n"),
    };
    if (customerId && !invoice.customer_id) patch.customer_id = customerId;
    const { data: updated, error } = await supabase
      .from("invoices")
      .update(patch)
      .eq("id", invoice.id)
      .select("*")
      .single();
    if (error) throw error;
    return { invoice: updated, alreadyPaid: false };
  }

  const insert = {
    customer_name: customerName,
    amount,
    status: "unpaid",
    customer_id: customerId,
    notes: notesForOffer({
      projectId,
      proposalVersion,
      termsVersion,
      email,
    }),
  };
  const { data: created, error } = await supabase
    .from("invoices")
    .insert(insert)
    .select("*")
    .single();
  if (error) throw error;
  return { invoice: created, alreadyPaid: false };
}

async function createSession(event, invoice, email, meta) {
  const stripe = getStripe();
  const supabase = getSupabaseAdmin();
  const amountCents = Math.round(Number(invoice.amount || 0) * 100);
  if (!Number.isFinite(amountCents) || amountCents < 50) {
    const err = new Error("Invoice amount must be at least $0.50.");
    err.statusCode = 422;
    throw err;
  }

  const base = appOrigin(event);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: email || undefined,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          unit_amount: amountCents,
          product_data: {
            name: `StorySites — ${invoice.customer_name}`,
            description:
              `Project ${meta.project_id} · proposal v${meta.proposal_version}`.slice(
                0,
                400
              ),
          },
        },
      },
    ],
    success_url: `${base}/pay/success.html?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/pay/cancel.html`,
    metadata: {
      invoice_id: String(invoice.id),
      customer_name: invoice.customer_name || "",
      project_id: meta.project_id || "",
      proposal_version: meta.proposal_version || "",
      terms_version: meta.terms_version || "",
      type: "offer_checkout",
    },
    payment_intent_data: {
      metadata: {
        invoice_id: String(invoice.id),
        project_id: meta.project_id || "",
        type: "offer_checkout",
      },
    },
  });

  await supabase
    .from("invoices")
    .update({
      status: "sent",
      stripe_session_id: session.id,
      updated_at: new Date().toISOString(),
      notes: [invoice.notes, `Stripe Checkout created: ${session.id}`]
        .filter(Boolean)
        .join("\n"),
    })
    .eq("id", invoice.id);

  return session;
}

export async function handler(event) {
  const origin = event.headers.origin || event.headers.Origin || "";

  if (event.httpMethod === "OPTIONS") {
    return json(204, {}, origin);
  }
  if (event.httpMethod !== "GET" && event.httpMethod !== "POST") {
    return json(405, { ok: false, message: "Method not allowed." }, origin);
  }

  const wantsJson =
    event.httpMethod === "POST" ||
    String(event.headers.accept || "").includes("application/json");

  try {
    const raw = parseParams(event);
    if (raw == null) {
      if (wantsJson) return json(400, { ok: false, message: "Invalid JSON body." }, origin);
      return htmlPage(400, "Invalid request", "Could not read checkout details.");
    }

    const email = String(raw.email || raw.customer_email || "")
      .trim()
      .toLowerCase();
    const name = String(raw.name || raw.customer_name || "").trim();
    const projectId = String(raw.project_id || raw.projectId || "").trim();
    const proposalVersion = String(
      raw.proposal_version || raw.proposalVersion || raw.version || ""
    ).trim();
    const termsVersion = String(
      raw.terms_version || raw.termsVersion || ""
    ).trim();
    const customerIdHint = String(
      raw.customer_id || raw.customerId || ""
    ).trim();
    const amount = moneyAmount(raw.amount || raw.total);

    if (!projectId || !proposalVersion) {
      const message = "project_id and proposal_version are required.";
      if (wantsJson) return json(422, { ok: false, message }, origin);
      return htmlPage(422, "Missing offer details", message);
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      const message = "A valid customer email is required.";
      if (wantsJson) return json(422, { ok: false, message }, origin);
      return htmlPage(422, "Missing email", message);
    }
    if (!Number.isFinite(amount) || amount < 0.5) {
      const message = "Offer total must be at least $0.50.";
      if (wantsJson) return json(422, { ok: false, message }, origin);
      return htmlPage(422, "Invalid amount", message);
    }
    if (amount > 50000) {
      const message = "Offer total exceeds the checkout limit.";
      if (wantsJson) return json(422, { ok: false, message }, origin);
      return htmlPage(422, "Amount too large", message);
    }

    const supabase = getSupabaseAdmin();
    const { invoice, alreadyPaid } = await findOrCreateInvoice(supabase, {
      email,
      name,
      amount,
      projectId,
      proposalVersion,
      termsVersion,
      customerIdHint,
    });

    if (alreadyPaid) {
      const base = appOrigin(event);
      if (wantsJson) {
        return json(
          200,
          {
            ok: true,
            already_paid: true,
            invoice_id: String(invoice.id),
            url: `${base}/pay/success.html`,
          },
          origin
        );
      }
      return redirect(`${base}/pay/success.html`);
    }

    const session = await createSession(event, invoice, email, {
      project_id: projectId,
      proposal_version: proposalVersion,
      terms_version: termsVersion,
    });

    if (wantsJson) {
      return json(
        200,
        {
          ok: true,
          id: session.id,
          url: session.url,
          invoice_id: String(invoice.id),
        },
        origin
      );
    }
    return redirect(session.url);
  } catch (error) {
    console.error("offer-checkout error", error);
    const status = Number(error.statusCode) || 500;
    const raw = String(error.message || "Could not start checkout.");
    const fingerprint = stripeKeyFingerprint();
    const expiredKey = /expired api key/i.test(raw);
    const invalidKey = /invalid api key|invalid_api_key/i.test(raw);
    const missingKey =
      status === 503 ||
      /missing stripe_payment_key/i.test(raw) ||
      /must be a stripe secret key/i.test(raw);
    let message = raw;
    if (expiredKey) {
      message = `Stripe rejected stripe_payment_key as expired (${fingerprint}). In Stripe Dashboard → Developers → API keys, roll/create a new Secret key (sk_live_… or sk_test_…), paste it into Netlify storysite-entry → stripe_payment_key for all contexts, then Clear cache and deploy.`;
    } else if (invalidKey) {
      message = `Stripe rejected stripe_payment_key as invalid (${fingerprint}). Confirm the full secret was pasted with no spaces/quotes, then Clear cache and deploy storysite-entry.`;
    } else if (missingKey) {
      message = raw || "Stripe is not configured yet. Set stripe_payment_key on storysite-entry.";
    }
    const code = expiredKey || invalidKey || missingKey ? 503 : status;
    if (wantsJson) {
      return json(code, { ok: false, message }, origin);
    }
    return htmlPage(code, "Checkout unavailable", message);
  }
}
