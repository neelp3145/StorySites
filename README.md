# StorySites

StorySites is a marketing and intake product for custom story-driven websites. Visitors explore the service on the public landing page, then submit a contact / quote request describing what they want built, how they prefer hosting, and project details.

This repository is the **Netlify-hosted** site and inquiry backend. Submissions are stored in **Supabase**.

## What it does

1. **Landing page** — Netlify Drop at [storysite-entry.netlify.app](https://storysite-entry.netlify.app) (not stored in this repo). Contact form: [`/#contact`](https://storysite-entry.netlify.app/#contact).
2. **Inquiry intake** — Drop form → Netlify Forms → `submission-created` → Supabase → management portal. `POST /api/inquiries` remains for JSON clients.
3. **Database** — rows land in a Supabase Postgres `inquiries` table for follow-up.

## Architecture

```
Drop frontend  (#contact form)
        │
        │  Netlify Forms POST /
        ▼
submission-created  (netlify/functions)
        │
        ▼
Supabase Postgres  (inquiries + intake)
        │
        ▼
Management portal  (portal-experiment → /api/admin/*)
```

| Path | Role |
| --- | --- |
| *Netlify Drop* | Production marketing HTML (keep as-is; do not copy into GitHub) |
| [`site/`](site/) | Stub + Stripe `pay/` pages only — not a Drop HTML mirror |
| [`portal/`](portal/) | Management dashboard — reads live Supabase via storysite-entry |
| [`netlify/functions/`](netlify/functions/) | Forms hook, inquiry API, admin APIs |
| [`supabase/migrations/`](supabase/migrations/) | `inquiries` schema + RLS / status migrations |
| [`netlify.toml`](netlify.toml) | Publish/functions config and API redirects |

## Contact form → portal

Submit at https://storysite-entry.netlify.app/#contact. Backend route (no Drop HTML changes): Forms → [`submission-created`](netlify/functions/submission-created.mjs) → Supabase → https://portal-experiment.netlify.app/

## Local portal testing

```bash
cp .env.netlify.example .env   # set SUPABASE_URL + keys
npm install
npm run portal:dev
```

Open http://127.0.0.1:8890. Use the live `#contact` form (or `POST /api/inquiries`) so rows appear in Supabase.

## Management portal (live Inquiries)

Contact form submissions on storysite-entry create an inquiry and automatically
upsert a customer plus linked project, draft invoice, and hosting records in
Supabase. The management portal reads and writes all of those through
`/api/admin/*` on the entry site.

```bash
# Also run supabase/migrations/002_expand_inquiry_status.sql once in Supabase
npm run portal:dev
```

Open http://127.0.0.1:8890 → **Inquiries**.

Deploy the management UI to https://portal-experiment.netlify.app with
**Base directory = `portal`** (so the root config does not publish the
marketing `site/`). Details: [`portal/README.md`](portal/README.md).

On **storysite-entry**, set `STORYSITES_PORTAL_URL=https://portal-experiment.netlify.app`
so Stripe cancel URLs and CORS point at the live portal.

## Stripe Checkout

Invoices can be paid through [Stripe Checkout](https://docs.stripe.com/payments/checkout).

1. Run `supabase/migrations/005_invoice_stripe_fields.sql`
2. On **storysite-entry** Netlify env (not portal-experiment — the portal has no
   functions), set `STRIPE_SECRET_KEY` (Stripe secret key, `sk_test_…` or
   `sk_live_…`) and `STRIPE_WEBHOOK_SECRET`
3. In Stripe Dashboard → Developers → Webhooks, add endpoint:
   `https://storysite-entry.netlify.app/api/stripe-webhook`
   for event `checkout.session.completed` (and optionally `checkout.session.async_payment_succeeded`)
4. In the management portal **Invoices** tab, click **Collect payment**, **or** use the branded offer
   **Approve Proposal & Cost** button, which opens `/api/offer-checkout` and creates (or reuses) the
   matching invoice before redirecting to Stripe Checkout

## Production setup

1. In Supabase SQL Editor, run the migrations under [`supabase/migrations/`](supabase/migrations/)
   (including `006_deleted_customers.sql` for the portal Deleted customers tab).
2. On the Netlify site, set:
   - `SUPABASE_URL` = `https://mvlmryudxtoqimaktayh.supabase.co`
   - `SUPABASE_ANON_KEY` = your project’s anon public key  
   (see [`.env.netlify.example`](.env.netlify.example))
3. Keep the **Netlify Drop** marketing frontend on storysite-entry. Link this
   GitHub repo for **functions** (`netlify/functions`); do not replace Drop with
   a copied marketing page from GitHub.
4. Redeploy functions so `submission-created` is live, submit a test at
   https://storysite-entry.netlify.app/#contact, then confirm the row in
   Supabase and in the management portal **New inquiries**.

More detail: [`docs/netlify-frontend.md`](docs/netlify-frontend.md).
