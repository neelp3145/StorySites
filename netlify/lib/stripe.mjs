import Stripe from "stripe";

function envValue(...names) {
  for (const name of names) {
    const value = process.env[name];
    if (value != null && String(value).trim()) return String(value).trim();
  }
  // Case-insensitive fallback (Netlify UI name is stripe_payment_key).
  const wanted = new Set(names.map((n) => n.toLowerCase()));
  for (const [key, value] of Object.entries(process.env)) {
    if (wanted.has(key.toLowerCase()) && value != null && String(value).trim()) {
      return String(value).trim();
    }
  }
  return "";
}

function stripeRelatedEnvNames() {
  return Object.keys(process.env)
    .filter((key) => /stripe/i.test(key))
    .sort()
    .join(", ");
}

/** Stripe secret from Netlify `stripe_payment_key` (STRIPE_SECRET_KEY as fallback). */
export function stripeSecretKey() {
  return envValue(
    "stripe_payment_key",
    "STRIPE_PAYMENT_KEY",
    "STRIPE_SECRET_KEY"
  );
}

export function getStripe() {
  const key = stripeSecretKey();
  if (!key) {
    const present = stripeRelatedEnvNames() || "(none)";
    const err = new Error(
      `Missing stripe_payment_key on storysite-entry. Add it under Netlify → storysite-entry → Environment variables (not the portal site), then clear-cache redeploy. Stripe-related env keys visible to this function: ${present}.`
    );
    err.statusCode = 503;
    throw err;
  }
  return new Stripe(key);
}

export function appOrigin(event) {
  const fromEnv = (process.env.STORYSITES_PUBLIC_URL || "").replace(/\/$/, "");
  if (fromEnv) return fromEnv;
  const headers = event.headers || {};
  const host = headers["x-forwarded-host"] || headers.host;
  const proto = headers["x-forwarded-proto"] || "https";
  if (host) return `${proto}://${host}`;
  return "https://storysite-entry.netlify.app";
}
