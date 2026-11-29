import Stripe from "stripe";

/** Stripe secret from Netlify env var `stripe_payment_key`. */
export function stripeSecretKey() {
  return String(process.env.stripe_payment_key || "").trim();
}

export function getStripe() {
  const key = stripeSecretKey();
  if (!key) {
    const err = new Error(
      "Missing stripe_payment_key. Set it on storysite-entry in Netlify."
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
