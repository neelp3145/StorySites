# StorySites management portal

Same UI as https://portal-experiment.netlify.app.

Data loads from Supabase through this site's own `/api/admin/*` functions.
If those functions are not deployed yet, the UI falls back to
[storysite-entry](https://storysite-entry.netlify.app).
Layout and styling are unchanged — only the data source was wired.

| Portal view | Live source |
| --- | --- |
| New inquiries | Inquiries still awaiting first outreach (`status=New`) |
| Customers | Contacted / active journey records |
| Completed Customers | Customers with a delivered / closed project |
| Overview metrics | Derived from the same people list |
| File library | Still browser-local in this UI (unchanged) |

Confirm Contact creates/updates the Supabase customer (never treats an
inquiry id as a customer id) and marks the inquiry `Contacted`, then
reloads from `/api/admin/*`.

## Local preview

```bash
npm run portal:dev
# or: npx --yes serve portal -l 8890
```

Open http://127.0.0.1:8890 — `api-config.js` points at storysite-entry.
Use `?api=local` only when Netlify Functions are running locally.

## Deploy (portal-experiment)

| Setting | Value |
| --- | --- |
| Base directory | `portal` |
| Publish directory | `.` |
| Functions | `functions` (copied from `netlify/functions` during the build) |
| Environment | Same Supabase and Stripe variables as storysite-entry |

Ensure **storysite-entry** allows origin `https://portal-experiment.netlify.app`
(already listed in `netlify/lib/origins.mjs`).

## Stripe (Approve Proposal & Cost)

Use this portal to create and send offers. The customer button calls
`https://portal-experiment.netlify.app/api/offer-checkout` so a Drop on the
marketing site cannot remove checkout. Set `STRIPE_SECRET_KEY` to a Stripe
**secret** key (`sk_live_…` or `sk_test_…`) on **portal-experiment**. Do not
paste a merchant id (`mk_…`), publishable key (`pk_…`), or restricted key
(`rk_…`). After changing the value, redeploy so Functions pick it up.
