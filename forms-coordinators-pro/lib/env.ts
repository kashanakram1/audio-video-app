// Centralized, validated environment access. Server-only secrets are read
// lazily and throw a clear error if missing, so a misconfigured deploy fails
// loudly instead of behaving mysteriously.

function required(name: string, value: string | undefined): string {
  if (!value || value.trim() === '') {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

/** Public values — safe to reference from the browser bundle. */
export const publicEnv = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '',
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://forms.coordinators.pro',
}

/** Server-only secrets. Never import the result into a client component. */
export const serverEnv = {
  get supabaseUrl() {
    return required('NEXT_PUBLIC_SUPABASE_URL', process.env.NEXT_PUBLIC_SUPABASE_URL)
  },
  get supabaseAnonKey() {
    return required('NEXT_PUBLIC_SUPABASE_ANON_KEY', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  },
  get supabaseServiceRoleKey() {
    return required('SUPABASE_SERVICE_ROLE_KEY', process.env.SUPABASE_SERVICE_ROLE_KEY)
  },
  get awsRegion() {
    return required('AWS_REGION', process.env.AWS_REGION)
  },
  get awsBucket() {
    return required('AWS_S3_BUCKET', process.env.AWS_S3_BUCKET)
  },
  get awsAccessKeyId() {
    return required('AWS_ACCESS_KEY_ID', process.env.AWS_ACCESS_KEY_ID)
  },
  get awsSecretAccessKey() {
    return required('AWS_SECRET_ACCESS_KEY', process.env.AWS_SECRET_ACCESS_KEY)
  },
}

/** Absolute base URL used when building public /media links. */
export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? 'https://forms.coordinators.pro').replace(/\/$/, '')
}
