// Apply the CORS rules in infra/s3-cors.json to the bucket and verify access.
//
//   node --env-file=.env.local scripts/s3-setup.mjs
//
import { S3Client, PutBucketCorsCommand, GetBucketCorsCommand, HeadBucketCommand } from '@aws-sdk/client-s3'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const region = process.env.AWS_REGION
const bucket = process.env.AWS_S3_BUCKET
const accessKeyId = process.env.AWS_ACCESS_KEY_ID
const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY

for (const [k, v] of Object.entries({ AWS_REGION: region, AWS_S3_BUCKET: bucket, AWS_ACCESS_KEY_ID: accessKeyId, AWS_SECRET_ACCESS_KEY: secretAccessKey })) {
  if (!v) { console.error(`Missing ${k}.`); process.exit(1) }
}

const __dirname = dirname(fileURLToPath(import.meta.url))
const corsRules = JSON.parse(readFileSync(join(__dirname, '..', 'infra', 's3-cors.json'), 'utf8'))

const s3 = new S3Client({ region, credentials: { accessKeyId, secretAccessKey } })

try {
  await s3.send(new HeadBucketCommand({ Bucket: bucket }))
  console.log(`✓ Bucket reachable: ${bucket} (${region})`)

  await s3.send(new PutBucketCorsCommand({ Bucket: bucket, CORSConfiguration: { CORSRules: corsRules } }))
  console.log('✓ CORS applied.')

  const { CORSRules } = await s3.send(new GetBucketCorsCommand({ Bucket: bucket }))
  console.log('✓ CORS now on bucket:\n' + JSON.stringify(CORSRules, null, 2))
} catch (err) {
  console.error('✗ S3 setup failed:', err.name, '-', err.message)
  process.exit(1)
}
