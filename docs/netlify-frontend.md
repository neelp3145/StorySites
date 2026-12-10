# StorySites Netlify frontend + intake

## Keep the Drop frontend as-is

Production marketing HTML lives on **Netlify Drop** at
[storysite-entry.netlify.app](https://storysite-entry.netlify.app/).
**Do not copy that HTML into GitHub.** This repo only provides Netlify
Functions, the management portal, Stripe pay pages under `site/pay/`, and a
non-marketing stub at `site/index.html`.

## Contact form → management portal

The live form is at
[storysite-entry.netlify.app/#contact](https://storysite-entry.netlify.app/#contact).

Route (no frontend edits required):

1. Visitor submits `#contact` → Netlify Forms (`POST /`, form
   `storysite-inquiries`)
2. Netlify runs [`submission-created`](../netlify/functions/submission-created.mjs)
3. Function writes Supabase `inquiries` (+ intake sync)
4. [portal-experiment](https://portal-experiment.netlify.app/) loads rows via
   `GET /api/admin/inquiries` on storysite-entry

Do not remove `submission-created` while the Drop form posts to `/`.

## One-time Supabase setup

1. Open your project: https://mvlmryudxtoqimaktayh.supabase.co
2. SQL Editor → run [`../supabase/migrations/001_create_inquiries.sql`](../supabase/migrations/001_create_inquiries.sql)
3. Project Settings → API → copy **Project URL** and **anon public** key

## Netlify env vars (storysite-entry)

| Name | Value |
| --- | --- |
| `SUPABASE_URL` | `https://mvlmryudxtoqimaktayh.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | your service_role / secret API key |
| `SUPABASE_ANON_KEY` | optional fallback (anon/publishable key) |

Without these, inquiry intake fails.

## Deploy functions without replacing Drop

Link GitHub for **functions** (`netlify/functions`). Keep the **Drop** deploy
as the live marketing HTML — do not publish a GitHub copy of the frontend over
it.

```bash
npx netlify deploy --prod --dir=site --functions=netlify/functions
```

`site/` publish content here is only the stub + `site/pay/*` (Stripe), not the
Drop marketing page.
