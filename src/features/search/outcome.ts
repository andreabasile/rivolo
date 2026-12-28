import type { LogEntry } from './log'
import type { SearchResult } from './results'

const WARNING = 4
export const isMagnet = (url: string) => /^magnet:/i.test(url)

export interface Tally {
  added: number; duplicates: number; failed: number
  /** links the log names as failed */
  failedUrls: string[]
  /** still without an answer */
  open: number
}

/**
 * What became of a batch of downloads. A plugin hands qBittorrent a temporary file, so the log names
 * that file instead of the link: such lines count, but cannot be tied to one result.
 */
export function tally(items: readonly SearchResult[], log: readonly LogEntry[], growth: number, refused: ReadonlySet<string>): Tally {
  const failedUrls = new Set(refused)
  const known = new Set<string>()
  let badFiles = 0, knownFiles = 0
  for (const { type, message } of log) {
    const owner = items.find((r) => message.includes(`"${r.fileUrl}"`) || message.includes(`: ${r.fileUrl}. `))?.fileUrl
    if (owner) {
      if (type === WARNING) failedUrls.add(owner)
      else if (isMagnet(owner)) known.add(owner)
    } else if (type === WARNING) {
      if (/^[^"]*"(\/|[a-z]:[\\/]|magnet:)/i.test(message)) badFiles++
    } else if (/^[^"]*?: (\/\S+|[a-z]:[\\/]\S+|magnet:\S+)\. /i.test(message)) knownFiles++
  }
  const added = Math.max(0, Math.min(growth, items.length))
  const duplicates = Math.min(known.size + knownFiles, items.length - added)
  const failed = items.length - added - duplicates
  return { added, duplicates, failed, failedUrls: [...failedUrls], open: Math.max(0, failed - failedUrls.size - badFiles) }
}
