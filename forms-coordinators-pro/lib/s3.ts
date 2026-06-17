import 'server-only'

// S3 access — SERVER ONLY. Presigns PUT (upload) and GET (playback) URLs, and
// streams objects for the /media proxy. AWS credentials never leave the server.
import {
  S3Client,
  GetObjectCommand,
  PutObjectCommand,
  type GetObjectCommandOutput,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { serverEnv } from '@/lib/env'

let cached: S3Client | null = null

export function s3Client(): S3Client {
  if (!cached) {
    cached = new S3Client({
      region: serverEnv.awsRegion,
      credentials: {
        accessKeyId: serverEnv.awsAccessKeyId,
        secretAccessKey: serverEnv.awsSecretAccessKey,
      },
    })
  }
  return cached
}

export function bucket(): string {
  return serverEnv.awsBucket
}

/** Presigned PUT URL for a direct browser upload. ContentType must match the PUT. */
export function presignPut(key: string, contentType: string, expiresIn = 300): Promise<string> {
  const cmd = new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType })
  return getSignedUrl(s3Client(), cmd, { expiresIn })
}

/** Short-lived presigned GET URL (used by the redirect variant of /media). */
export function presignGet(key: string, expiresIn = 300): Promise<string> {
  const cmd = new GetObjectCommand({ Bucket: bucket(), Key: key })
  return getSignedUrl(s3Client(), cmd, { expiresIn })
}

/** Fetch an object (optionally a byte range) for streaming through /media. */
export function getObject(key: string, range?: string): Promise<GetObjectCommandOutput> {
  const cmd = new GetObjectCommand({ Bucket: bucket(), Key: key, Range: range })
  return s3Client().send(cmd)
}
