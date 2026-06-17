# Infrastructure setup (S3)

The platform stores video/audio in S3 and never exposes the bucket. Browsers
upload directly to S3 with a presigned PUT URL; playback goes through
`/media/[id]`, which streams the bytes from S3 server-side.

## 1. CORS (required for direct browser uploads)

Apply [`s3-cors.json`](./s3-cors.json) to the bucket. It allows `PUT`, `GET`,
`HEAD` from the production domain and `http://localhost:3000` for local dev.

**Option A — script (uses your .env.local):**

```bash
node --env-file=.env.local scripts/s3-setup.mjs
```

**Option B — AWS CLI:**

```bash
aws s3api put-bucket-cors --bucket <BUCKET> --cors-configuration file://infra/s3-cors.json
```

**Option C — Console:** S3 → bucket → Permissions → CORS → paste the JSON.

> If you serve the form from any other origin, add it to `AllowedOrigins`.

## 2. IAM policy (presigned GET/PUT)

The IAM user whose keys are in `.env.local` needs the permissions in
[`s3-iam-policy.json`](./s3-iam-policy.json). Replace `REPLACE_WITH_BUCKET_NAME`
with the real bucket, then attach it to the user (IAM → Users → Permissions →
Add inline policy → JSON).

- `s3:PutObject` + `s3:GetObject` on `arn:aws:s3:::<BUCKET>/*` — the only
  permissions strictly required to presign uploads and stream playback.
- The second statement (`Get/PutBucketCors`, `GetBucketLocation`) is only needed
  if you apply CORS with `scripts/s3-setup.mjs`. You can drop it after setup.

## 3. Recommended bucket settings

- **Block all public access: ON.** The bucket should stay fully private — all
  access is mediated by presigned URLs / the `/media` proxy.
- No bucket policy is needed for public reads (there are none).
- Lifecycle (optional): the `submissions/` prefix can have a transition to
  cheaper storage after N days if desired.

## What gets stored where

```
s3://<BUCKET>/submissions/<form-slug>/<public_media_id>.<ext>
```

The `<public_media_id>` is the same short slug used at
`https://forms.coordinators.pro/media/<public_media_id>`.
