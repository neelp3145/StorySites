# StorySites

StorySites is a marketing and intake product for custom story-driven websites. Visitors explore the service on the public landing page, then submit a contact / quote request describing what they want built, how they prefer hosting, and project details.

This repository is the **Netlify-hosted** site and inquiry backend. Submissions are stored in **Supabase**.

## What it does

1. **Landing page** — Netlify Drop at `/` (keep intact; **not** stored in GitHub).
2. **Contact wiring** — Drop `#contact` on [story-sites.com](https://story-sites.com/) posts to the durable portal API. `/contact` on the marketing site still works after keep-drop.
3. **Database** — rows land in Supabase `inquiries` for the portal.

## Architecture

```
Drop marketing site (/)     ← leave as-is (Netlify Drop)
#contact submit / POST /storysite-request-confirmed/ / Function form (/contact)
        │
        │  POST /api/inquiries  or  POST /storysite-request-confirmed/
        ▼
inquiries Function → Supabase → management portal
```

| Path | Role |
| --- | --- |
| *Netlify Drop* | Production marketing HTML — never replaced by a Git copy |
| [`site/`](site/) | `_redirects` + Stripe `pay/` only (no Drop HTML) |
| [`portal/`](portal/) | Management dashboard |
| [`netlify/functions/`](netlify/functions/) | `contact-form`, APIs, Forms hook |
| [`scripts/deploy-keep-drop.mjs`](scripts/deploy-keep-drop.mjs) | Deploy functions while preserving live Drop files |

## Keep Drop + ship `/contact`

**Do not** finish Netlify “Link to Git” with publish directory `site` for
production — that overwrites Drop. Cancel continuous Git publish, then:

```bash
npx netlify link
npm run deploy:keep-drop
```

Details: [`docs/netlify-frontend.md`](docs/netlify-frontend.md).

## Local testing (mock frontend → Supabase)

```bash
cp .env.netlify.example .env   # set SUPABASE_URL + SUPABASE_ANON_KEY
npm install
npm run test:dev
```

Open http://127.0.0.1:8888 — labeled **TEST REPLICA**. Use **Fill test data**, submit `#contact`, then confirm the row in Supabase. Details: [`test-site/README.md`](test-site/README.md).

## Management portal (live Inquiries)

Contact form submissions create an inquiry, upsert the related portal records,
and email `richard@foovision-llc.com` through the Netlify Forms notification
already set on storysite-entry. The management portal reads and writes through
its own `/api/admin/*` functions on portal-experiment, so a new Drop upload
does not remove the backend.

```bash
# Also run supabase/migrations/002_expand_inquiry_status.sql once in Supabase
npm run portal:dev
```

Open http://127.0.0.1:8890 → **Inquiries**.

Deploy the management UI to https://portal-experiment.netlify.app with
**Base directory = `portal`** (so the root config does not publish the
marketing `site/`). Details: [`portal/README.md`](portal/README.md).

On **portal-experiment**, set `STORYSITES_PUBLIC_URL=https://story-sites.com`
and `STORYSITES_PORTAL_URL=https://portal-experiment.netlify.app`
so Stripe return URLs and signup email notifications use the live marketing site.

## Stripe Checkout

Invoices can be paid through [Stripe Checkout](https://docs.stripe.com/payments/checkout).

1. Run `supabase/migrations/005_invoice_stripe_fields.sql`
2. On **portal-experiment** Netlify env, set `STRIPE_SECRET_KEY` (Stripe secret
   key, `sk_test_…` or `sk_live_…`) and `STRIPE_WEBHOOK_SECRET`. A new Drop
   removes Functions from the marketing site, so checkout must live on the portal.
3. In Stripe Dashboard → Developers → Webhooks, add endpoint:
   `https://portal-experiment.netlify.app/api/stripe-webhook`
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
3. Keep Drop as the published homepage. Do **not** use Git continuous deploy
   with publish=`site` over production (it replaces Drop).
4. After a new Drop, confirm https://story-sites.com/#contact still saves a row
   in Supabase / portal **New inquiries**. The form posts to portal-experiment,
   so the marketing deploy does not need to keep Functions for that path.
   `npm run deploy:keep-drop` is only needed if you also want `/contact` and
   same-origin marketing Functions restored.

More detail: [`docs/netlify-frontend.md`](docs/netlify-frontend.md).
