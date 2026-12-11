# StorySites Netlify frontend

Static site for https://storysite-entry.netlify.app with the contact form posting to `/api/inquiries` (Netlify Function → Supabase).

## One-time Supabase setup

1. Open your project: https://mvlmryudxtoqimaktayh.supabase.co  
2. SQL Editor → run [`../supabase/migrations/001_create_inquiries.sql`](../supabase/migrations/001_create_inquiries.sql)  
3. Project Settings → API → copy **Project URL** and **anon public** key  

## Netlify env vars

In Site settings → Environment variables (then **redeploy**):

| Name | Value |
| --- | --- |
| `SUPABASE_URL` | `https://mvlmryudxtoqimaktayh.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | your service_role / secret API key |
| `SUPABASE_ANON_KEY` | optional fallback (anon/publishable key) |

Without these, `POST /api/inquiries` returns **503** (“Inquiry service is not configured yet.”).

## Deploy

From the repo root (`site/` is the publish directory — do not put secrets or env docs inside `site/`):

```bash
# Link this GitHub repo to the existing storysite-entry Netlify site, with:
#   Base directory: (repo root)
#   Publish directory: site
#   Functions directory: netlify/functions
# Or:
npx netlify deploy --prod --dir=site --functions=netlify/functions
```

## Stable contact route (Function — preferred)

Use **`/contact`** for a contact form that does **not** depend on Drop HTML:

- URL: https://storysite-entry.netlify.app/contact
- Served by `netlify/functions/contact-form.mjs` (rewrite in `netlify.toml`)
- Submits JSON to `POST /api/inquiries` → Supabase → management portal

Redeploy **functions** after pulling this change. The Drop marketing page can
change freely; `/contact` stays available.

## Drop `#contact` form (optional parallel path)

If the Drop page still has a Netlify Form at `/#contact`, keep
`submission-created.mjs` so those posts also land in Supabase.

Do not remove `submission-created` while the Drop form posts to `/`.
Keep `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` on **storysite-entry**.

## Publish settings

- **Base directory:** *(repo root — leave blank)*
- **Publish directory:** `site` (pay pages / optional static assets)
- **Functions directory:** `netlify/functions`

Prefer keeping Drop as the marketing homepage. Avoid replacing Drop with a
full vendored copy of the marketing HTML in Git.
