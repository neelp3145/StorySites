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

/** Stripe secret from Netlify `stripe_payment_key` only. */
export function stripeSecretKey() {
  return envValue("stripe_payment_key").value;
}

/** Safe summary of the configured secret (prefix + last 4 only). */
export function stripeKeyFingerprint() {
  const { name, value } = envValue("stripe_payment_key");
  if (!value) return "stripe_payment_key=(missing)";
  return `${name || "stripe_payment_key"}=${keyFingerprint(value)}`;
}

export function getStripe() {
  const { name, value } = envValue("stripe_payment_key");
  if (!value) {
    const present = stripeRelatedEnvNames() || "(none)";
    const err = new Error(
      `Missing stripe_payment_key on storysite-entry. Add it under Netlify → storysite-entry → Environment variables, then clear-cache redeploy. Stripe-related env keys visible to this function: ${present}.`
    );
    err.statusCode = 503;
    throw err;
  }

  if (!/^sk_(test|live)_/.test(value)) {
    const err = new Error(
      `stripe_payment_key must be a Stripe secret key starting with sk_test_ or sk_live_. Loaded ${name}=${keyFingerprint(value)}. Publishable (pk_) and restricted (rk_) keys will not work here.`
    );
    err.statusCode = 503;
    throw err;
  }

  const stripe = new Stripe(value);
  // Attach fingerprint for better function error messages (never log full secret).
  stripe._storysitesKeyFingerprint = `${name}=${keyFingerprint(value)}`;
  return stripe;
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
