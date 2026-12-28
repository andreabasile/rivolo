/** Largest KiB/s value that still fits the server's 32-bit byte count; above it qBittorrent would read 0, unlimited. */
export const MAX_KIB = 2097151

export const limitKeys = ['dl_limit', 'up_limit', 'alt_dl_limit', 'alt_up_limit'] as const
export type Limits = Record<(typeof limitKeys)[number], number>

/** Bytes/s to the text of a KiB/s field; empty means unlimited. */
export const toField = (bytes: number) => (bytes > 0 ? String(Math.max(1, Math.round(bytes / 1024))) : '')

/** Field text to bytes/s, or null when it is not a valid limit. */
export function fromField(text: string): number | null {
  if (!/^\d*$/.test(text.trim())) return null
  const kib = Number(text)
  return kib <= MAX_KIB ? kib * 1024 : null
}
