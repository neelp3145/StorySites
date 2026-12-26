import Stripe from "stripe";

function normalizeSecret(value) {
  return String(value || "")
    .trim()
    .replace(/^["']+|["']+$/g, "")
    .replace(/^Bearer\s+/i, "")
    .trim();
}

function envValue(...names) {
  for (const name of names) {
    const value = normalizeSecret(process.env[name]);
    if (value) return { name, value };
  }
  const wanted = new Set(names.map((n) => n.toLowerCase()));
  for (const [key, raw] of Object.entries(process.env)) {
    if (!wanted.has(key.toLowerCase())) continue;
    const value = normalizeSecret(raw);
    if (value) return { name: key, value };
  }
  return { name: "", value: "" };
}

function stripeRelatedEnvNames() {
  return Object.keys(process.env)
    .filter((key) => /stripe/i.test(key))
    .sort()
    .join(", ");
}

function keyFingerprint(value) {
  if (!value) return "(empty)";
  const prefix = value.slice(0, Math.min(8, value.length));
  const suffix = value.length > 4 ? value.slice(-4) : value;
  return `${prefix}…${suffix} (len ${value.length})`;
}

/** Stripe secret from Netlify `STRIPE_SECRET_KEY`. */
export function stripeSecretKey() {
  return envValue("STRIPE_SECRET_KEY").value;
}

/** Safe summary of the configured secret (prefix + last 4 only). */
export function stripeKeyFingerprint() {
  const { name, value } = envValue("STRIPE_SECRET_KEY");
  if (!value) return "STRIPE_SECRET_KEY=(missing)";
  return `${name || "STRIPE_SECRET_KEY"}=${keyFingerprint(value)}`;
}

export function getStripe() {
  const { name, value } = envValue("STRIPE_SECRET_KEY");
  if (!value) {
    const present = stripeRelatedEnvNames() || "(none)";
    const err = new Error(
      `Missing STRIPE_SECRET_KEY. Add a Stripe secret key (sk_test_… or sk_live_…) under Netlify → Environment variables for this site, then redeploy. Stripe-related env keys visible to this function: ${present}.`
    );
    err.statusCode = 503;
    throw err;
  }

  if (!/^sk_(test|live)_/.test(value)) {
    const hint = /^mk_/i.test(value)
      ? " That value looks like a Stripe merchant/account id (mk_…), not a secret key."
      : /^pk_/i.test(value)
        ? " Publishable keys (pk_…) will not work here."
        : /^rk_/i.test(value)
          ? " Restricted keys (rk_…) will not work here."
          : "";
    const err = new Error(
      `STRIPE_SECRET_KEY must be a Stripe secret key starting with sk_test_ or sk_live_. Loaded ${name}=${keyFingerprint(value)}.${hint} Paste the Secret key from Stripe Dashboard → Developers → API keys, then redeploy.`
    );
    err.statusCode = 503;
    throw err;
  }

  const stripe = new Stripe(value);
  stripe._storysitesKeyFingerprint = `${name}=${keyFingerprint(value)}`;
  return stripe;
}

export function appOrigin(event) {
  const fromEnv = (process.env.STORYSITES_PUBLIC_URL || "").replace(/\/$/, "");
  if (fromEnv) return fromEnv;
  const headers = event.headers || {};
  const host = headers["x-forwarded-host"] || headers.host || "";
  // Checkout return pages live on the Drop site. Portal-hosted functions
  // should still send customers back to those static pages.
  if (/portal-experiment|storysites-mgmt-portal/i.test(host)) {
    // Drop uploads wipe marketing-site functions and /pay pages.
    // Portal-hosted checkout should return customers to pages this site serves.
    return "https://portal-experiment.netlify.app";
  }
  const proto = headers["x-forwarded-proto"] || "https";
  if (host) return `${proto}://${host}`;
  return "https://story-sites.com";
}
