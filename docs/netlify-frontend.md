# StorySites Netlify frontend + contact Function

## Option 2 — Function at `/contact` (use this)

Stable contact form that does **not** require copying the Drop marketing page
into GitHub:

| Item | Value |
| --- | --- |
| URL | https://storysite-entry.netlify.app/contact |
| Function | `netlify/functions/contact-form.mjs` |
| Submit | `POST /api/inquiries` → Supabase → management portal |

The Drop homepage at `/` can change freely. `/contact` stays available as long
as functions are deployed.

## Netlify link settings (storysite-entry)

| Field | Value |
| --- | --- |
| Branch | `main` |
| Base directory | *(empty)* |
| Build command | `npm install` |
| Publish directory | `site` |
| Functions directory | `netlify/functions` |

`site/` holds a **stub** homepage pointer + Stripe `pay/` pages — **not** a
vendored copy of the Drop marketing HTML.

If a Git deploy replaces your Drop homepage, restore/publish the Drop deploy
for `/`. `/contact` still comes from the Function.

## Env vars

| Name | Value |
| --- | --- |
| `SUPABASE_URL` | `https://mvlmryudxtoqimaktayh.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | your service_role key |
| `SUPABASE_ANON_KEY` | optional fallback |

## Optional: Drop `#contact` form

If Drop still has a Netlify Form at `/#contact`, keep
`submission-created.mjs` so those submissions also reach Supabase.
