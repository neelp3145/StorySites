# StorySites

StorySites is a marketing and intake product for custom story-driven websites. Visitors explore the service on the public landing page, then submit a contact / quote request describing what they want built, how they prefer hosting, and project details.

This repository is the **Netlify-hosted** site and inquiry backend. Submissions are stored in **Supabase**.

## What it does

1. **Landing page** — Netlify Drop at [storysite-entry.netlify.app](https://storysite-entry.netlify.app) (not stored in GitHub).
2. **Contact route (option 2)** — Function form at [`/contact`](https://storysite-entry.netlify.app/contact) → `POST /api/inquiries` → Supabase → management portal.
3. **Database** — rows land in a Supabase Postgres `inquiries` table for follow-up.

## Architecture

```
Drop marketing site (/)          Function form (/contact)
                                        │
                                        │  POST /api/inquiries
                                        ▼
                              inquiries Function → Supabase
                                        │
                                        ▼
                              Management portal (New inquiries)
```

| Path | Role |
| --- | --- |
| *Netlify Drop* | Production marketing HTML (keep as-is; do not copy into GitHub) |
| [`site/`](site/) | Stub + Stripe `pay/` only — not a Drop HTML mirror |
| [`portal/`](portal/) | Management dashboard — live Supabase via storysite-entry APIs |
| [`netlify/functions/`](netlify/functions/) | `/contact` form, inquiry API, admin APIs, Forms hook |
| [`supabase/migrations/`](supabase/migrations/) | `inquiries` schema + RLS / status migrations |
| [`netlify.toml`](netlify.toml) | Publish/functions config and API redirects |

## Local testing (mock frontend → Supabase)

```bash
cp .env.netlify.example .env   # set SUPABASE_URL + SUPABASE_ANON_KEY
npm install
npm run test:dev
```

Open http://127.0.0.1:8888 — labeled **TEST REPLICA**. Use **Fill test data**, submit `#contact`, then confirm the row in Supabase. Details: [`test-site/README.md`](test-site/README.md).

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
3. Link GitHub with publish directory `site` and functions `netlify/functions`.
   Keep Drop as the marketing homepage when possible; do not vendor Drop HTML
   into GitHub. `site/` is only a stub + `pay/` pages.
4. Deploy, open https://storysite-entry.netlify.app/contact, submit a test, and
   confirm the row in Supabase and portal **New inquiries**.

More detail: [`docs/netlify-frontend.md`](docs/netlify-frontend.md).
