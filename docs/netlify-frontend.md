# StorySites: Drop homepage + `/contact` Function

## Goal

- **Netlify Drop** stays the marketing site at `/` (not stored in GitHub).
- `#contact` and `/contact` both submit to  
  **`POST /api/inquiries`** → Supabase → management portal.

### Why `#contact` looked broken

Without Functions deployed, the Drop form `POST`s to `/`, gets a normal HTML
**200**, and shows success even though **nothing was saved**.  
`/api/inquiries` and `/contact` also 404 until Functions are deployed.

`npm run deploy:keep-drop` deploys Functions and rewires the Drop form submit
handler to `/api/inquiries` (layout unchanged).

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

1. Downloads the **current live** Drop files (not from Git)
2. Adds `_redirects` + `pay/` from the repo
3. Deploys those files **plus** `netlify/functions` (including `contact-form`)

4. Verify:

- https://storysite-entry.netlify.app/ — Drop homepage unchanged  
- https://storysite-entry.netlify.app/contact — Function form  
- Submit → row in Supabase / portal **New inquiries**

## If Drop was already overwritten by a Git deploy

1. Netlify → **Deploys** → find the Drop deploy → **Publish deploy**
2. Run `npm run deploy:keep-drop` again

## Optional: Drop `#contact` form

If Drop still has a Netlify Form at `/#contact`, keep
`submission-created.mjs`. The stable path for backend wiring is still
**`/contact`**.
