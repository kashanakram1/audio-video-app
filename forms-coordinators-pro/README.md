# forms.coordinators.pro

A multi-form testimonial **platform** for The Coordinators. The first form lets
people record (or upload) a short **video or audio** testimonial; an admin
dashboard reviews submissions and copies a clean showcase URL to embed on the
main site. New form types can be added with no schema migration.

- **Next.js 16 (App Router) + TypeScript**, Tailwind CSS v4
- **Supabase** — Postgres (metadata) + Auth (admin)
- **AWS S3** — media storage, never exposed (proxied via `/media/[id]`)

> 👉 **Setup, migration, S3, Vercel, and domain instructions are in
> [DEPLOYMENT.md](./DEPLOYMENT.md).**

## Routes

| Route | Who | Purpose |
| --- | --- | --- |
| `/recordatestimonial` | public | Record/upload a video or audio testimonial |
| `/api/upload-url` | public (POST) | Issues presigned S3 **PUT** URLs |
| `/media/[id]` | public | The only media URL exposed; streams from S3 |
| `/login` | admin | Supabase email/password sign-in |
| `/dashboard` | admin | Lists active form types |
| `/submissions/[formType]` | admin | Submissions list |
| `/submissions/[formType]/[id]` | admin | Detail + player + copy/status |

## Project layout

```
app/
  recordatestimonial/      public form (server) + redirect from /
  api/upload-url/          presign route handler
  media/[id]/              streaming media proxy (Node runtime)
  login/                   admin sign-in
  (admin)/                 auth-guarded group: dashboard + submissions
components/
  brand/  testimonial/  admin/  ui/
lib/
  supabase/ (client, server, service, middleware)  s3.ts  media.ts  env.ts  types.ts
  actions/ (auth, submissions — server actions)
proxy.ts                   Next 16 "middleware" — session refresh + admin gate
supabase/migrations/       0001_init.sql (schema, RLS, seed)
infra/                     S3 CORS + IAM + setup notes
scripts/                   db-inspect, db-migrate, s3-setup, create-admin
```

## Quick start

```bash
cp .env.example .env.local          # then fill in real values
npm install
node --env-file=.env.local scripts/db-migrate.mjs     # create schema + seed
node --env-file=.env.local scripts/s3-setup.mjs        # apply S3 CORS
node --env-file=.env.local scripts/create-admin.mjs you@coordinators.pro 'Pass!23'
npm run dev
```

See [DEPLOYMENT.md](./DEPLOYMENT.md) for the full walkthrough and the
four-media-path test checklist.
