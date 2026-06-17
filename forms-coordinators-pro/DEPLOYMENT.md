# Deployment & Setup — forms.coordinators.pro

A multi-form testimonial **platform**. The testimonial form is the first
`form_types` row; new forms are added without a schema migration (see
[Adding a new form type](#adding-a-new-form-type)).

- **Next.js 16 (App Router) + TypeScript** on Vercel
- **Supabase** (Postgres + Auth) for metadata & admin auth
- **AWS S3** for video/audio (never exposed; proxied via `/media/[id]`)
- **Tailwind CSS v4**

---

## 0. Environment variables

Copy `.env.example` → `.env.local` (in this directory, next to `package.json`)
and fill in real values. All 8 are required in production.

| Variable | Used by | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | client + server | `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | browser (anon INSERT) | public/publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | `/media` proxy, public page read | **secret**, server-only |
| `SUPABASE_DB_URL` | migration scripts only | direct Postgres URI |
| `AWS_REGION` | S3 | e.g. `us-east-1` |
| `AWS_S3_BUCKET` | S3 | bucket name |
| `AWS_ACCESS_KEY_ID` | S3 | **secret** |
| `AWS_SECRET_ACCESS_KEY` | S3 | **secret** |
| `NEXT_PUBLIC_SITE_URL` | showcase URLs | `https://forms.coordinators.pro` |

Optional: `MEDIA_PROXY_MODE=stream` (default) or `redirect` — see
[Media URL strategy](#media-url-strategy).

`.env*` is gitignored (except `.env.example`). Never commit real secrets.

---

## 1. Database

The schema lives in [`supabase/migrations/0001_init.sql`](./supabase/migrations/0001_init.sql).
It is idempotent and **non-destructive** (`CREATE TABLE IF NOT EXISTS`, policy
recreate, seed upsert) — it never drops a table or column.

```bash
# Inspect existing tables first (read-only) to reconcile, not overwrite:
node --env-file=.env.local scripts/db-inspect.mjs

# Apply the schema, indexes, RLS, and seed the first form type:
node --env-file=.env.local scripts/db-migrate.mjs
```

This creates `form_types`, `form_submissions`, `form_media`, `admin_users`,
their indexes, RLS policies, and seeds `slug = submit-a-testimonial`.

### RLS summary

- **anon** (public form): `INSERT` only into `form_submissions` + `form_media`.
  No `SELECT` (revoked).
- **authenticated** (admin): `SELECT` everything, `UPDATE` submission status,
  manage `form_types`.
- **service_role**: bypasses RLS — used only by `/media/[id]` and the public
  page's form-type lookup, server-side.

---

## 2. S3

See [`infra/README.md`](./infra/README.md). In short:

```bash
node --env-file=.env.local scripts/s3-setup.mjs   # applies + verifies CORS
```

Attach [`infra/s3-iam-policy.json`](./infra/s3-iam-policy.json) (with the real
bucket name) to the IAM user. Keep **Block all public access ON**.

---

## 3. Create an admin user

```bash
node --env-file=.env.local scripts/create-admin.mjs admin@coordinators.pro 'StrongPass!23' 'Jane Admin' admin
```

This creates a Supabase Auth user (email pre-confirmed) and an `admin_users`
profile. They can now sign in at `/login`.

---

## 4. Run locally

```bash
npm install
npm run dev      # http://localhost:3000  → redirects to /recordatestimonial
npm run build    # production build
```

---

## 5. Deploy to Vercel

1. Push this repo to GitHub/GitLab (the project is in `forms-coordinators-pro/`;
   set that as the Vercel **Root Directory** if the repo root is one level up).
2. **New Project** → import the repo → Framework preset: **Next.js**.
3. **Environment Variables**: add all 8 from the table above (Production +
   Preview). `SUPABASE_DB_URL` is only needed for migrations, not at runtime,
   but it's harmless to include.
4. **Function region**: set the project region close to your S3 bucket region
   (Project → Settings → Functions) so the `/media` proxy streams with low
   latency.
5. Deploy. The build command is `next build` (default).

> `vercel.json` adds `X-Robots-Tag: noindex` to the admin routes; the whole app
> is also `noindex` via the root layout metadata.

---

## 6. Connect the domain `forms.coordinators.pro`

1. Vercel → Project → **Settings → Domains** → add `forms.coordinators.pro`.
2. At your DNS provider for `coordinators.pro`, add the record Vercel shows —
   typically a **CNAME** `forms` → `cname.vercel-dns.com` (or the A record
   Vercel provides for an apex; this is a subdomain, so CNAME).
3. Wait for verification + automatic SSL.
4. Set `NEXT_PUBLIC_SITE_URL=https://forms.coordinators.pro` in Vercel env so the
   "Copy showcase URL" buttons output the correct absolute URLs.
5. Add `https://forms.coordinators.pro` to the S3 CORS `AllowedOrigins` (already
   in `infra/s3-cors.json`).

---

## Media URL strategy

`https://forms.coordinators.pro/media/{public_media_id}` is the **only** media
URL ever exposed. The flow:

1. Browser asks `POST /api/upload-url` for a presigned **PUT** URL + a generated
   `s3_key` and short `public_media_id`.
2. Browser uploads the file **directly to S3** (never through our server).
3. `form_media` stores the private `s3_key` + the public `public_media_id`.
4. `GET /media/{public_media_id}` resolves the slug to its S3 key with the
   service-role key, then **streams** the bytes back (with HTTP Range support
   for video seeking). The raw S3 path is never revealed.

`MEDIA_PROXY_MODE=redirect` switches `/media` to a 302 → short-lived presigned
GET (cheaper/faster, but the S3 URL becomes visible in browser dev tools). The
default `stream` honors the "never expose S3" requirement. For high traffic,
put a CDN in front of `/media` or use the redirect mode behind a signed CDN.

---

## Adding a new form type

No schema migration needed:

1. Insert a `form_types` row (`slug`, `name`, `is_active = true`) — e.g. via the
   SQL editor or a future admin "New form" screen.
2. Add a new page (e.g. `app/<your-route>/page.tsx`) that renders a form posting
   to the same flow, putting form-specific fields into
   `form_submissions.metadata` (jsonb).
3. It automatically appears on the dashboard and gets a
   `/submissions/<slug>` list + detail view — those routes are generic.

---

## End-to-end test checklist (all four media paths)

For each of **video-record, video-upload, audio-record, audio-upload**:

1. Open `/recordatestimonial`, pick the media type, capture/upload, fill name +
   rating, tick consent, **Submit** → thank-you screen.
2. Sign in at `/login` → `/dashboard` → open the form → the submission appears
   (status `pending`).
3. Open the detail view → the `<video>`/`<audio>` plays via `/media/[id]`.
4. Click **Copy showcase URL** → paste into a test page as
   `<video src="https://forms.coordinators.pro/media/...">` → it plays.
5. Open browser **DevTools → Network** during playback and confirm **no
   `*.s3.*.amazonaws.com` URL** appears (stream mode).
