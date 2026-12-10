# StorySites Netlify frontend

Public marketing + contact form live at
[storysite-entry.netlify.app](https://storysite-entry.netlify.app)
(contact: [/#contact](https://storysite-entry.netlify.app/#contact)).

**Do not copy the live Drop HTML into this repo.** Production page content is
maintained via **Netlify Drop**. GitHub holds APIs/functions, portal, and a
thin `site/` route that points at the live `#contact` URL.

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

Without these, inquiry intake returns **503** (“Inquiry service is not configured yet.”).

## Production frontend (Netlify Drop)

Keep the **Drop** marketing build on **storysite-entry**. Contact submissions
post `application/x-www-form-urlencoded` to `/` (Netlify Forms).

`netlify/functions/submission-created.mjs` runs on each Form submission:

1. Visitor submits `#contact` → Netlify Forms accepts the POST
2. Netlify invokes `submission-created`
3. Function inserts into Supabase `inquiries` and runs intake sync
4. Management portal loads the row via `/api/admin/inquiries`

Do not remove `submission-created` while the Drop form posts to `/`.
Keep `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` on **storysite-entry**.

When linking this GitHub repo for **functions**, keep Drop as the published
HTML. Avoid a Git publish that replaces Drop with repo `site/` content. Use
`site/` only as the contact route pointer and for Stripe `site/pay/*` pages.

## Contact route

- Live form: https://storysite-entry.netlify.app/#contact
- Repo pointer: [`site/index.html`](../site/index.html) routes there (no HTML copy)

## Functions deploy

```bash
# Prefer deploying functions without overwriting Drop HTML when possible.
npx netlify deploy --prod --dir=site --functions=netlify/functions
```

Netlify settings when Git is linked:

- **Base directory:** *(repo root — leave blank)*
- **Publish directory:** `site` (route + pay pages only — not a Drop HTML mirror)
- **Functions directory:** `netlify/functions`
