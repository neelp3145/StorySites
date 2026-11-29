import Stripe from "stripe";

/** Netlify may use stripe_payment_key (preferred) or the usual STRIPE_SECRET_KEY. */
export function stripeSecretKey() {
  return (
    process.env.stripe_payment_key ||
    process.env.STRIPE_PAYMENT_KEY ||
    process.env.STRIPE_SECRET_KEY ||
    ""
  ).trim();
}

export function getStripe() {
  const key = stripeSecretKey();
  if (!key) {
    const err = new Error(
      "Missing Stripe secret. Set stripe_payment_key (or STRIPE_SECRET_KEY) on storysite-entry."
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
