/** Largest KiB/s value that still fits the server's 32-bit byte count; above it qBittorrent would read 0, unlimited. */
export const MAX_KIB = 2097151

export const limitKeys = ['dl_limit', 'up_limit', 'alt_dl_limit', 'alt_up_limit'] as const
export type Limits = Record<(typeof limitKeys)[number], number>
