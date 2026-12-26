# StorySites: Drop homepage + `/contact` Function

## Goal

- **Netlify Drop** stays the marketing site at `/` (not stored in GitHub).
- `#contact` and `/contact` both submit to  
  **`POST /api/inquiries`** → Supabase → management portal.

### Why `#contact` breaks after a new Drop

A new Netlify Drop publishes **only** the dropped files on the marketing site
([story-sites.com](https://story-sites.com/), also reachable at
storysite-entry.netlify.app). That removes Functions, `_redirects`, and `/pay`
pages from that site. The durable API lives on **portal-experiment**, so a Drop
upload does not delete the backend itself.

The live Drop form posts to `https://portal-experiment.netlify.app/api/inquiries`.
Browsers only allow that cross-origin call when the portal replies with
`Access-Control-Allow-Origin` for the page's domain. After the public domain
changed to `https://story-sites.com`, that origin has to be on the allowlist.
If it is missing, the form falls through and can show the thank-you page
without saving the inquiry.

A Git deploy of the marketing site rebuilds from the live Drop homepage, so a
backend code push does not replace the marketing HTML.

Each saved signup also posts the existing `storysite-inquiries` Netlify Form,
which emails `richard@foovision-llc.com`.

The current Drop form also POSTs to `/storysite-request-confirmed/` with no
`data-netlify`. Visitors can see “Thank you” even though **nothing is saved**
to Supabase. Older Drop builds posted to `/thank-you`; that path is still handled.

`npm run deploy:keep-drop` restores Functions and wires:

- `#contact` JS → `POST /api/inquiries`
- native Drop POST `/storysite-request-confirmed/` → save inquiry, then the confirmation page
- native Drop POST `/thank-you` → save inquiry, then `/thank-you.html`

Re-run it after **every** new Drop.

## Do not use Git “publish directory: site” over Drop

On Netlify’s **Link to Git** screen, **Cancel** (or stop continuous production
builds). A normal Git deploy with `publish = site` **replaces** Drop’s HTML.

GitHub should not contain a copy of the Drop page. `site/` only has:

- `_redirects` (includes `/contact` → Function)
- `pay/` (Stripe pages)
- `api-config.js`

## Deploy functions while keeping Drop

1. Ensure Drop is the **published** production deploy (Netlify → Deploys).
2. Set env on the site: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`.
3. From this repo:

```bash
npx netlify login
npx netlify link   # choose storysite-entry
npm run deploy:keep-drop
```

That script:

1. Downloads the **current live** Drop files (not from Git). Non-public
   deploy files such as `/netlify.toml` are skipped if the live site 404s them.
2. Adds `_redirects` + `pay/` from the repo
3. Deploys those files **plus** `netlify/functions` (including `contact-form`)

4. Verify:

- https://story-sites.com/ — Drop homepage unchanged  
- https://story-sites.com/#contact — submit saves a row  
- https://story-sites.com/contact — Function form (after keep-drop)  
- Submit → row in Supabase / portal **New inquiries**

## If Drop was already overwritten by a Git deploy

1. Netlify → **Deploys** → find the Drop deploy → **Publish deploy**
2. Run `npm run deploy:keep-drop` again

## Optional: Drop `#contact` form

If Drop still has a Netlify Form at `/#contact`, keep
`submission-created.mjs`. The stable path for backend wiring is still
**`/contact`**.
