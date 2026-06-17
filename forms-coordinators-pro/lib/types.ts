// Shared domain types. The DB is intentionally generic so new form types need
// no schema change — form-specific fields live in form_submissions.metadata.

export type SubmissionStatus = 'pending' | 'reviewed' | 'published' | 'archived'
export const SUBMISSION_STATUSES: SubmissionStatus[] = ['pending', 'reviewed', 'published', 'archived']

/** The order a submission moves through; used by the status toggle. */
export const STATUS_FLOW: SubmissionStatus[] = ['pending', 'reviewed', 'published', 'archived']

export type MediaType = 'video' | 'audio'

export interface FormType {
  id: string
  slug: string
  name: string
  description: string | null
  is_active: boolean
  created_at: string
}

export interface FormSubmission {
  id: string
  form_type_id: string
  status: SubmissionStatus
  submitter_name: string | null
  submitter_email: string | null
  submitter_role: string | null
  text_content: string | null
  metadata: Record<string, unknown>
  created_at: string
  updated_at: string
}

export interface FormMedia {
  id: string
  submission_id: string
  media_type: MediaType
  s3_bucket: string
  s3_key: string
  public_media_id: string
  mime_type: string
  duration_seconds: number | null
  file_size_bytes: number | null
  created_at: string
}

/** A submission joined with its media, as the admin views it. */
export interface SubmissionWithMedia extends FormSubmission {
  form_media: FormMedia[]
}

/** Metadata shape for the testimonial form specifically. */
export interface TestimonialMetadata {
  rating?: number
  capture_method?: 'record' | 'upload'
  agreed_to_terms?: boolean
}
