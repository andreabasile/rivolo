export interface Cookie { domain: string; path: string; name: string; value: string; /** unix seconds; absent for session cookies */ expirationDate?: number }

/** The API returns the value's UTF-8 bytes one character each; undo it, or every save would garble it further. */
export function decodeValue(text: string): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(text, (c) => c.charCodeAt(0)))
  } catch {
    return text
  }
}

/** Replies use 0 or less for "no date"; sent back as a date it would mean "expired in 1970". */
export const fromServer = ({ expirationDate, ...cookie }: Cookie): Cookie =>
  ({ ...cookie, value: decodeValue(cookie.value), ...(expirationDate! > 0 && { expirationDate }) })

export const sameCookie = (a: Cookie, b: Cookie) => a.domain === b.domain && a.path === b.path && a.name === b.name

/** Replaces `old` with `next`; either may be missing, for adding and deleting. */
export function replaceCookie(list: Cookie[], old: Cookie | null, next: Cookie | null): Cookie[] {
  const rest = list.filter((c) => !(old && sameCookie(c, old)) && !(next && sameCookie(c, next)))
  return next ? [...rest, next] : rest
}

const pad = (n: number) => String(n).padStart(2, '0')
/** Unix seconds to the local time of a datetime-local input, and back. */
export function toInput(unix?: number): string {
  if (!unix) return ''
  const d = new Date(unix * 1000)
  return `${String(d.getFullYear()).padStart(4, '0')}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}
export const fromInput = (text: string) => (text ? Math.floor(new Date(text).getTime() / 1000) : undefined)
