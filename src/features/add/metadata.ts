import { post } from '@/lib/api'

export interface Metadata {
  infohash_v1?: string; infohash_v2?: string; hash?: string
  comment?: string; creation_date?: number
  /** missing until qBittorrent has the torrent's contents */
  info?: { name: string; length: number; files: { path: string; length: number; priority?: number }[] }
}

export const metadataIds = (m?: Metadata) => [m?.hash, m?.infohash_v1, m?.infohash_v2].filter((id): id is string => !!id)

export async function parseFile(file: File): Promise<Metadata> {
  const body = new FormData()
  body.append('file', file, 'file')
  return (await post<Metadata[]>('torrents/parseMetadata', body))[0]!
}

export const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Asks qBittorrent to look at a link until `ready`, or null after about 20 seconds.
 * It answers "still working" for ever when a download fails, and each new request starts it again: hence the growing pauses.
 */
export async function resolveSource(source: string, downloader: string | undefined, ready: (m: Metadata) => boolean) {
  for (const pause of [500, 1000, 2000, 3000, 4000, 5000, 5000]) {
    const metadata = await post<Metadata>('torrents/fetchMetadata', { source, downloader })
    if (ready(metadata)) return metadata
    await wait(pause)
  }
  return null
}
