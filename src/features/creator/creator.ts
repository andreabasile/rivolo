export type TaskStatus = 'Queued' | 'Running' | 'Finished' | 'Failed'
export interface Task {
  taskID: string; status: TaskStatus; progress?: number; errorMessage?: string
  sourcePath: string; torrentFilePath?: string; format?: string; pieceSize: number
  private: boolean; ignoreDotfiles: boolean; optimizeAlignment?: boolean; paddedFileSizeLimit?: number
  timeAdded: number; timeStarted?: number; timeFinished?: number
  trackers?: string[]; urlSeeds?: string[]; comment?: string; source?: string
}

/** Last values used; same shape and clientdata key ("torrent_creator") as the stock WebUI. */
export const defaultForm = {
  sourcePath: '', torrentFormat: 'hybrid', pieceSize: 0, ignoreDotfiles: true, privateTorrent: false, startSeeding: false,
  optimizeAlignment: false, paddedFileSizeLimit: 0, trackerURLs: '', webSeedURLs: '', comments: '', source: '',
}
export type CreatorForm = typeof defaultForm

/** Takes the known keys, converting them: the stock WebUI stores its numbers as strings. */
export function restoreForm(saved: unknown): CreatorForm {
  const form: Record<string, unknown> = { ...defaultForm }
  for (const [key, value] of Object.entries((saved ?? {}) as Record<string, unknown>)) {
    if (!(key in form)) continue
    if (typeof form[key] === 'number') form[key] = Number(value) || 0
    else if (typeof value === typeof form[key]) form[key] = value
  }
  return form as CreatorForm
}

/** URLs travel percent-encoded and joined by "|"; empty lines matter, they separate tracker tiers. */
const urlList = (text: string) =>
  text.trim() ? text.trim().split('\n').map((line) => encodeURIComponent(line.trim())).join('|') : undefined

export const taskParams = (form: CreatorForm, torrentFilePath: string, libtorrent2: boolean) => ({
  sourcePath: form.sourcePath.trim(),
  ...(libtorrent2
    ? { format: form.torrentFormat }
    : { optimizeAlignment: form.optimizeAlignment, paddedFileSizeLimit: form.optimizeAlignment ? form.paddedFileSizeLimit * 1024 : -1 }),
  pieceSize: form.pieceSize,
  ignoreDotfiles: form.ignoreDotfiles,
  private: form.privateTorrent,
  startSeeding: form.startSeeding,
  trackers: urlList(form.trackerURLs),
  urlSeeds: urlList(form.webSeedURLs),
  comment: form.comments || undefined,
  source: form.source.trim() || undefined,
  torrentFilePath: torrentFilePath.trim() || undefined,
})

export const baseName = (path: string) => path.replace(/[/\\]+$/, '').split(/[/\\]/).pop() || path
