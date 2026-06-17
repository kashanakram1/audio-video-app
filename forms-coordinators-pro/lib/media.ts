// Pure media helpers — safe to import from client OR server (no secrets/SDK).
import type { MediaType } from '@/lib/types'

// Soft caps. Enforced in the presign request; also used for client-side UX.
export const MAX_VIDEO_BYTES = 200 * 1024 * 1024 // 200 MB
export const MAX_AUDIO_BYTES = 50 * 1024 * 1024 // 50 MB

export function maxBytesFor(mediaType: MediaType): number {
  return mediaType === 'video' ? MAX_VIDEO_BYTES : MAX_AUDIO_BYTES
}

// Map a MIME type to a file extension for the S3 key. Falls back sensibly.
const MIME_EXT: Record<string, string> = {
  'video/webm': 'webm',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/x-matroska': 'mkv',
  'audio/webm': 'weba',
  'audio/ogg': 'ogg',
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/wav': 'wav',
  'audio/wave': 'wav',
  'audio/x-wav': 'wav',
  'audio/aac': 'aac',
}

export function mimeToExt(mime: string): string {
  const base = mime.split(';')[0].trim().toLowerCase()
  return MIME_EXT[base] ?? (base.startsWith('video/') ? 'webm' : 'weba')
}

export function isAllowedMime(mediaType: MediaType, mime: string): boolean {
  const base = mime.split(';')[0].trim().toLowerCase()
  return mediaType === 'video' ? base.startsWith('video/') : base.startsWith('audio/')
}

/** S3 object key. The key is private; never exposed to end users. */
export function buildMediaKey(formSlug: string, publicMediaId: string, ext: string): string {
  return `submissions/${formSlug}/${publicMediaId}.${ext}`
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes && bytes !== 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let v = bytes / 1024
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v.toFixed(1)} ${units[i]}`
}

export function formatDuration(seconds: number | null | undefined): string {
  if (!seconds && seconds !== 0) return '—'
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${s.toString().padStart(2, '0')}`
}
