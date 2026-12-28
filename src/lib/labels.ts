import type { Torrent } from './types'

export const tagsOf = (t: Pick<Torrent, 'tags'>) => (t.tags ? t.tags.split(', ') : [])

/** Same rule as Session::isValidCategoryName: no backslash, no leading, trailing or double slash. */
export const isValidCategory = (name: string) => /^[^\\/]+(\/[^\\/]+)*$/.test(name)

/** "films/classics" -> "films"; empty for a top-level category. */
export const parentCategory = (name: string) => name.slice(0, Math.max(0, name.lastIndexOf('/')))
